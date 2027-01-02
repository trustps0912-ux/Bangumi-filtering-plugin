(() => {
  'use strict';

  const DEFAULTS = globalThis.BangumiCleanDefaults;
  const ENGINE = globalThis.BangumiCleanFilterEngine;
  const RULES = globalThis.BangumiCleanModuleRules;
  const subjectMetaCache = new Map();
  const pendingMetaRequests = new Map();
  const userStatusCache = new Map();
  const pendingUserStatusRequests = new Map();
  let settings = { ...DEFAULTS };
  let scanQueued = false;
  let resetMarksQueued = false;
  let settingsLoaded = false;
  let domReady = document.readyState !== 'loading';
  let filterRunId = 0;
  let mutationObserver = null;

  const PERSONAL_CONTROL_ROOTS = [
    '#interest_segs .my_score', '#interest_segs .my_rating', '#interest_segs .myRate', '#interest_segs .star-rating',
    '#subjectPanelCollectBox .my_score', '#subjectPanelCollectBox .my_rating', '#subjectPanelCollectBox .myRate', '#subjectPanelCollectBox .star-rating',
    '#interest_segs form', '#subjectPanelCollectBox form'
  ].join(',');

  const PUBLIC_RATING_SELECTORS = [
    '.global_score', '#global_score', '.rateInfo', '.ratingInfo', '.subject_score',
    '.ratingChart', '.rating_chart', '.scoreChart', '.score_chart',
    '.ratingDistribution', '.rating_distribution', '#rating_chart',
    '.ratingBars', '.rating_bars', '.rateGraph', '.rate_graph', '.scoreGraph', '.score_graph',
    '#subject_detail .rateInfo', '#subject_detail .rating_value', '#headerSubject .rateInfo', '#headerSubject .global_score',
    '#interest_segs .horizontalChart', '#interest_segs .ratingChart',
    '#panelInterestWrapper > div.SidePanel.png_bg:first-child > div:last-child[rel=\"v:rating\"]',
    '#panelInterestWrapper > div.SidePanel.png_bg:first-child > div:last-child:has([rel=\"v:rating\"])',
    '#interest_segs .rating_chart', '#interest_segs .ratingDistribution',
    '#interest_segs .rating_distribution', '#interest_segs .scoreChart',
    '#interest_segs .score_chart', '#subjectPanelCollectBox .horizontalChart',
    '#subjectPanelCollectBox .ratingChart', '#subjectPanelCollectBox .rating_chart',
    '#subjectPanelCollectBox .ratingDistribution', '#subjectPanelCollectBox .rating_distribution'
  ];

  const SUBJECT_MODULE_SELECTORS = {
    comments: ['#comment_list', '#commentList', '.comment_list', '.commentList', '#comment_box', '.subject_comment', '.subject_comments', '#subject_comments', '.subjectCommentList'],
    discussion: ['#topic_list', '#topicList', '.topic_list', '.topicList', '#discussion', '.discussion_list', '.subject_discussion', '#board', '.board_list', '#subject_board', '.subject_board'],
    reviews: ['#review_list', '#reviews', '.review_list', '.reviewList', '.subject_review', '.long_review', '.blog_list', '#subject_reviews', '.reviewListContainer']
  };

  const NAV_ITEMS = [
    { key: 'navHideAnime', text: /^动画$/, path: /^\/anime\/?$/ },
    { key: 'navHideBook', text: /^(书籍|阅读)$/, path: /^\/book\/?$/ },
    { key: 'navHideMusic', text: /^音乐$/, path: /^\/music\/?$/ },
    { key: 'navHideGame', text: /^游戏$/, path: /^\/game\/?$/ },
    { key: 'navHideReal', text: /^三次元$/, path: /^\/real\/?$/ },
    { key: 'navHidePeople', text: /^人物$/, path: /^\/(character|person)\/?$/ },
    { key: 'navHideRakuen', text: /^超展开$/, path: /^\/rakuen\/?$/ },
    { key: 'navHideGroup', text: /^小组$/, path: /^\/group\/?$/ },
    { key: 'navHideExplore', text: /^探索$/, path: null }
  ];

  function isBangumiHost() {
    return /(^|\.)((bgm|bangumi)\.tv|chii\.in)$/i.test(location.hostname);
  }

  if (!isBangumiHost()) return;
  if (document.documentElement) {
    const path = location.pathname || '/';
    const bootKind = path === '/' ? 'home'
      : RULES.isBrowserPath(path) ? 'browser'
        : RULES.isChannelHomePath(path) ? 'channel-home'
          : /^\/subject\/\d+(?:\/|$)/.test(path) ? 'subject' : 'other';
    document.documentElement.classList.add('bgc-boot', `bgc-kind-${bootKind}`);
  }

  function pageContext() {
    const path = location.pathname || '/';
    if (/^\/$/.test(path)) return { kind: 'home', channel: null };
    const channel = RULES.detectChannelType(path);
    if (channel && RULES.isBrowserPath(path)) return { kind: 'browser', channel };
    if (channel && RULES.isChannelHomePath(path)) return { kind: 'channelHome', channel };
    if (/^\/subject\/\d+(?:\/|$)/.test(path)) return { kind: 'subject', channel: null };
    return { kind: 'other', channel: null };
  }

  function textOf(element) {
    return RULES.normalizeHeading(element?.innerText || element?.textContent || '');
  }

  const MODULE_CONTAINER_SELECTOR = [
    'section', 'article', '.sideBlock', '.sideblock', '.sideBlockWrapper', '.subject_section', '.subjectSection',
    '.module', '.homeBox', '.home_box', '.box', '.block', '.subBlock', '.panel', '.browserList', '.clearit',
    '.clearfix', '.mainBlock', '.main_block', '.column_box', '.sidebar-module', '.widget', '.gridItem',
    '.section', '.sectionBox', '.sideT', '.side_t', '.topicBox', '.topic_box', '.focusBox', '.focus_box',
    '.timeline', '.homeTimeline', '.home_timeline', '.blogList', '.blog_list', '.friendList', '.friends',
    '.topic_list', '.discussion_list', '.calendar', '.footerColumn', '.footer_column', '.footer-col',
    '.footer-section', '[class*="grid_"]', '[class*="column_"]'
  ].join(',');
  const HEADING_SELECTOR = [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', '.subtitle', '.section_title', '.sectionTitle',
    '.sideBlockHeader', '.panel-heading', '.block-header', '.header', '.sideT', '.side_t',
    '.title', '.header_title', '.sectionHeader', '.section-header', 'legend'
  ].join(',');

  function isLayoutRoot(element) {
    return !element || element === document.body || element === document.documentElement ||
      element.matches('main, #columnA, #columnB, #columnC, #footer, #footerNeue, #headerNeue, #headerNeue2, #header, #menu, #navMenu, .columns, .container, #main');
  }

  function sectionTextLength(element) {
    return String(element?.innerText || element?.textContent || '').trim().length;
  }

  function findSectionContainer(heading) {
    if (!(heading instanceof Element)) return null;
    let current = heading.parentElement;
    let fallback = null;
    for (let depth = 0; current && depth < 10; depth += 1, current = current.parentElement) {
      if (isLayoutRoot(current)) break;
      const textLength = sectionTextLength(current);
      const headingCount = current.querySelectorAll(HEADING_SELECTOR).length;
      if (current.matches(MODULE_CONTAINER_SELECTOR) && textLength >= 8 && textLength <= 18000 && headingCount <= 2) {
        return current;
      }
      if (!fallback && current.children.length >= 2 && textLength >= 24 && textLength <= 12000 && headingCount <= 2) {
        fallback = current;
      }
    }
    return fallback || heading.parentElement;
  }

  function findModuleContainer(element, scope = document.body) {
    if (!(element instanceof Element)) return null;
    let current = element;
    let fallback = null;
    for (let depth = 0; current && depth < 9 && current !== scope; depth += 1, current = current.parentElement) {
      if (isLayoutRoot(current)) break;
      const textLength = sectionTextLength(current);
      const headingCount = current.querySelectorAll(HEADING_SELECTOR).length;
      if (current.matches(MODULE_CONTAINER_SELECTOR) && textLength >= 12 && textLength <= 10000 && headingCount <= 2) return current;
      if (!fallback && current.children.length >= 2 && textLength >= 24 && textLength <= 8000 && headingCount <= 2) fallback = current;
    }
    return fallback || element.parentElement;
  }

  function markHidden(element, reason) {
    if (!(element instanceof HTMLElement)) return;
    if (element.dataset.bgcHidden === 'true') return;
    element.dataset.bgcHidden = 'true';
    element.dataset.bgcReason = reason;
  }

  function clearOwnedMarks() {
    document.querySelectorAll('[data-bgc-hidden="true"]').forEach((element) => {
      element.removeAttribute('data-bgc-hidden');
      element.removeAttribute('data-bgc-reason');
    });
  }

  function markBySelectors(settingKey, selectors, reason, scope = document) {
    if (!settings[settingKey]) return;
    for (const selector of selectors) {
      try {
        scope.querySelectorAll(selector).forEach((element) => markHidden(element, reason));
      } catch {
        // A stale selector must not interrupt filtering of other modules.
      }
    }
  }

  function headingElements(root = document) {
    return root.querySelectorAll(HEADING_SELECTOR);
  }

  function findActivityFeedContainer(element) {
    const column = document.querySelector('#columnA') || document.body;
    let current = element instanceof Element ? element : null;
    let fallback = null;
    for (let depth = 0; current && depth < 12 && current !== column; depth += 1, current = current.parentElement) {
      const text = textOf(current);
      const hasTabs = current.querySelector('.idTabs, .tabs, .tab_menu, [role="tablist"]');
      const hasActivityText = /吐槽|收藏|进度|日志|回复|看过|在看/.test(text);
      if (current.matches('#timeline, #timeline_home, .timeline, .homeTimeline, .home_timeline, .box, .homeBox, .home_box, .clearit, .clearfix') && text.length > 40 && text.length < 30000) return current;
      if (!fallback && hasActivityText && (hasTabs || current.children.length > 2) && text.length > 80 && text.length < 30000) fallback = current;
    }
    return fallback || findModuleContainer(element, column);
  }

  function findHomeSidebarModule(element, column) {
    if (!(element instanceof Element) || !(column instanceof Element) || !column.contains(element)) return null;
    let current = element;
    let fallback = null;
    for (let depth = 0; current && current !== column && depth < 10; depth += 1, current = current.parentElement) {
      const textLength = sectionTextLength(current);
      const headings = current.querySelectorAll(HEADING_SELECTOR).length + (current.matches(HEADING_SELECTOR) ? 1 : 0);
      const linkCount = current.querySelectorAll('a').length;
      if (current.matches('.sideBlock, .sideblock, .sideBlockWrapper, .sidebar-module, .side-block, section.widget') && headings <= 1 && textLength < 9000) return current;
      if (!fallback && headings <= 1 && linkCount >= 1 && textLength >= 8 && textLength < 7000 && current.children.length >= 1) fallback = current;
    }
    return fallback;
  }

  function applyHomeModules() {
    const sidebar = document.querySelector('#columnB, #columnRight, .columnB');
    const knownHomeModules = new Set();
    const candidateSelector = 'h1, h2, h3, h4, h5, h6, .title, .subtitle, .section_title, .sectionTitle, .sideBlockHeader, .panel-heading, .block-header, a, strong, b';

    for (const rule of RULES.homeRules) {
      const scopes = sidebar ? [sidebar] : [document.body];
      for (const scope of scopes) {
        for (const candidate of scope.querySelectorAll(candidateSelector)) {
          const label = textOf(candidate);
          const href = candidate instanceof HTMLAnchorElement ? (candidate.getAttribute('href') || '') : '';
          if (!rule.pattern.test(label) && !rule.pattern.test(href)) continue;
          const section = sidebar && sidebar.contains(candidate)
            ? findHomeSidebarModule(candidate, sidebar)
            : findModuleContainer(candidate, document.body);
          if (!section || section === document.body || section === sidebar) continue;
          knownHomeModules.add(section);
          if (settings[rule.key]) markHidden(section, `home:${rule.key}`);
        }
      }
    }

    const linkRules = [
      ['homeHideYearbook', 'a[href*="wrapped.bgmstat.us"]'],
      ['homeHideOfficialClient', 'a[href*="itunes.apple.com"], a[href*="apps.apple.com"]'],
      ['homeHideGadgetGarage', 'a[href*="gadget" i]']
    ];
    for (const [key, selector] of linkRules) {
      try {
        (sidebar || document).querySelectorAll(selector).forEach((anchor) => {
          const section = sidebar && sidebar.contains(anchor)
            ? findHomeSidebarModule(anchor, sidebar)
            : findModuleContainer(anchor, document.body);
          if (!section || section === document.body || section === sidebar) return;
          knownHomeModules.add(section);
          if (settings[key]) markHidden(section, `home:${key}:link`);
        });
      } catch { /* Link text rules remain active if a selector is unsupported. */ }
    }

    // The fallback is intentionally conservative: only hide isolated sidebar cards,
    // never a wrapper that contains multiple independent modules such as the yearbook.
    if (settings.homeHideOtherSidebar && sidebar) {
      sidebar.querySelectorAll(':scope > .sideBlock, :scope > .sideblock, :scope > .sideBlockWrapper, :scope > .sidebar-module, :scope > section.widget').forEach((section) => {
        if (!(section instanceof HTMLElement)) return;
        const isKnown = [...knownHomeModules].some((known) => known === section || known.contains(section) || section.contains(known));
        const headingCount = section.querySelectorAll(HEADING_SELECTOR).length;
        if (!isKnown && headingCount <= 1 && section.textContent.trim().length < 9000) markHidden(section, 'home:other-sidebar');
      });
    }

    applyHomeActivityAndPublishing();
  }

  function findPublishColumn() {
    const fields = document.querySelectorAll('#columnA textarea, #columnA [contenteditable="true"], #columnA textarea[placeholder], #columnA input[placeholder]');
    for (const field of fields) {
      const placeholder = `${field.getAttribute('placeholder') || ''} ${field.getAttribute('aria-label') || ''}`;
      const form = field.closest('form') || field.parentElement;
      if (!form || !(/说点什么|发表|发布|post|share|status/i.test(placeholder) || form.querySelector('button, input[type="submit"]'))) continue;
      let current = form;
      for (let depth = 0; current && depth < 6 && current !== document.querySelector('#columnA'); depth += 1, current = current.parentElement) {
        if (current.querySelector('textarea, [contenteditable="true"]') && current.querySelector('button, input[type="submit"]')) return current;
      }
      return form;
    }
    return null;
  }

  function findHomeActivityParts() {
    const column = document.querySelector('#columnA') || document.body;
    const parts = [];
    const tabCandidates = column.querySelectorAll('.idTabs, .tabs, .tab_menu, .tabMenu, nav, ul, [role="tablist"]');
    let tabs = null;
    for (const candidate of tabCandidates) {
      const label = textOf(candidate);
      if (!/动态|動態/.test(label)) continue;
      const signals = ['吐槽', '收藏', '进度', '進度', '日志', '日誌'].filter((token) => label.includes(token)).length;
      if (signals >= 2) { tabs = candidate; break; }
    }
    if (tabs) parts.push(tabs);

    const feedSelectors = [
      '#home_activity', '#homeActivity', '#timeline_home', '#homeTimeline', '#timeline',
      '.home_timeline', '.homeTimeline', '.homeActivity', '.home_activity', '.homepage_activity'
    ];
    for (const selector of feedSelectors) {
      column.querySelectorAll(selector).forEach((node) => {
        if (node.querySelector('textarea, [contenteditable="true"]')) return;
        if (/吐槽|收藏|进度|日志|回复|看过|在看/.test(textOf(node))) parts.push(node);
      });
    }

    const heading = [...headingElements(column)].find((node) => /^(?:在刚才.*|刚刚|最近动态|最新动态|动态)$/i.test(textOf(node)));
    if (heading) {
      const section = findModuleContainer(heading, column);
      if (section && !section.querySelector('textarea, [contenteditable="true"]')) parts.push(section);
    }
    return [...new Set(parts)].filter((node) => node instanceof HTMLElement);
  }

  function commonHomeContainer(nodes, column) {
    if (!nodes.length) return null;
    let ancestor = nodes[0];
    while (ancestor && ancestor !== column && !nodes.every((node) => ancestor.contains(node))) ancestor = ancestor.parentElement;
    return ancestor && ancestor !== column && ancestor !== document.body ? ancestor : null;
  }

  function applyHomeActivityAndPublishing() {
    const hideActivity = Boolean(settings.homeHideActivityFeed);
    const hidePublishing = Boolean(settings.homeHidePublishingColumn);
    const activityParts = hideActivity ? findHomeActivityParts() : [];
    const publishing = hidePublishing ? findPublishColumn() : null;
    const combinedNodes = [...activityParts, ...(publishing ? [publishing] : [])];
    const column = document.querySelector('#columnA');

    if (hideActivity && hidePublishing && activityParts.length && publishing) {
      const wrapper = commonHomeContainer(combinedNodes, column);
      if (wrapper) {
        markHidden(wrapper, 'home:activity-and-publishing');
        return;
      }
    }
    if (hideActivity) activityParts.forEach((part) => markHidden(part, 'home:activity-feed'));
    if (publishing) markHidden(publishing, 'home:publishing-column');
  }

  function findFooterRoots() {
    const candidates = [...document.querySelectorAll('#footer, #footerNeue, #footerNeue2, footer, .siteFooter, .site-footer, .footer-container, .footer')]
      .filter((root) => root.querySelector('a, li, h1, h2, h3, h4, h5, h6, strong, span'));
    return candidates.filter((root) => !candidates.some((other) => other !== root && other.contains(root)));
  }

  function footerHeadingCount(element) {
    return [...element.querySelectorAll('h1, h2, h3, h4, h5, h6, .title, .subtitle, strong, b')]
      .filter((node) => RULES.footerSettingForHeading(textOf(node))).length;
  }

  function findFooterColumn(element, footerRoot) {
    let current = element;
    let fallback = null;
    for (let depth = 0; current && depth < 10 && current !== footerRoot; depth += 1, current = current.parentElement) {
      const length = sectionTextLength(current);
      const links = current.querySelectorAll('a').length;
      const className = typeof current.className === 'string' ? current.className : '';
      const columns = footerHeadingCount(current);
      if (columns > 1) continue;
      if (current.matches('.col, .column, .footer_column, .footerColumn, .footer-section, .footer-col, .footerColumnItem, .grid > div, .row > div, [class*="grid_"], [class*="column_"]') || /footer.*(col|column|item|section)/i.test(className)) return current;
      if (!fallback && links >= 2 && length >= 12 && length <= 4200) fallback = current;
    }
    return fallback || (element.closest('li') && element.closest('li') !== footerRoot ? element.closest('li') : null);
  }

  function applyFooterModules() {
    for (const footerRoot of findFooterRoots()) {
      const nodes = footerRoot.querySelectorAll('h1, h2, h3, h4, h5, h6, .title, .subtitle, .sideT, strong, b, li, a, span');
      const handled = new Set();
      for (const node of nodes) {
        const key = RULES.footerSettingForHeading(textOf(node));
        if (!key || !settings[key]) continue;
        const column = findFooterColumn(node, footerRoot);
        if (!column || column === footerRoot || handled.has(column)) continue;
        handled.add(column);
        markHidden(column, `footer:${key}`);
      }
    }
  }

  function findDockRoots() {
    return document.querySelectorAll('#dock, #dockBar, #dock-bar, .dock, .dockBar, .dock-bar, #dockContainer, .dock-container, #dock_toolbar, .dockToolbar');
  }

  function applyDockHides() {
    const roots = findDockRoots();
    for (const root of roots) {
      root.querySelectorAll('a, button, [role="button"]').forEach((control) => {
        const href = control.getAttribute('href') || '';
        const label = `${control.getAttribute('title') || ''} ${control.getAttribute('aria-label') || ''} ${textOf(control)}`;
        const iconClass = [...control.querySelectorAll('[class], i')].map((node) => String(node.className || '')).join(' ');
        const rule = RULES.dockRules.find((item) => item.text.test(label) || item.href.test(href) || item.icon.test(iconClass));
        if (!rule || !settings[rule.key]) return;
        const item = control.closest('li, .dock-item, .dockItem, .dock_button, .dockButton') || control;
        if (item !== root) markHidden(item, `dock:${rule.key}`);
      });
    }
  }

  function applyChannelModules(channel) {
    const selectorGroups = [
      ['hideFeatured', ['#columnA .focus', '#columnA .focusList', '#columnA .focus_list', '#columnA .featured_subjects', '#columnA [class*="featured"]']],
      ['hideLogs', ['#columnA .blog_list', '#columnA .blogList', '#columnA .channel_blog_list', '#columnA .blogListContainer', '#columnA [class*="blogList"]']],
      ['hideFriends', ['#columnA .friends', '#columnA .friendList', '#columnA .friends_recent_subjects', '#columnA .friendsRecentSubjects', '#columnA [class*="friends"]']],
      ['hideLatest', ['#columnA .topic_list', '#columnA .discussion_list', '#columnA .latest_discussions', '#columnA .latestTopics', '#columnA [class*="latestDiscussion"]']],
      ['hideDaily', ['#columnA .calendar', '#columnA #calendar', '.daily_broadcast', '#columnA .dailyBroadcast']]
    ];
    for (const [field, selectors] of selectorGroups) {
      markBySelectors(RULES.channelSettingKey(channel, field), selectors, `channel-home:${channel}:${field}`);
    }

    for (const heading of headingElements()) {
      const field = RULES.channelFieldForHeading(channel, textOf(heading));
      if (!field || !['hideFeatured', 'hideLogs', 'hideFriends', 'hideLatest', 'hideDaily'].includes(field)) continue;
      const key = RULES.channelSettingKey(channel, field);
      if (!settings[key]) continue;
      const section = findSectionContainer(heading);
      if (section && !hasPersonalControls(section)) markHidden(section, `channel-home:${channel}:${field}`);
    }
  }

  function findFilterHeadingPair(heading) {
    const headingNode = heading.matches('.sideT, .side_t, .sideBlockHeader, .panel-heading, .block-header, h2, h3, h4, legend')
      ? heading
      : heading.closest('.sideT, .side_t, .sideBlockHeader, .panel-heading, .block-header, h2, h3, h4, legend') || heading;
    const header = headingNode.parentElement && headingNode.parentElement.matches('.sideBlockHeader, .panel-heading, .block-header')
      ? headingNode.parentElement : headingNode;
    const candidates = [header.nextElementSibling, headingNode.nextElementSibling]
      .filter((node, index, list) => node instanceof HTMLElement && list.indexOf(node) === index);
    const content = candidates.find((node) => !node.matches('h1, h2, h3, h4, h5, h6') && node.textContent.trim().length > 0 && node.querySelectorAll(HEADING_SELECTOR).length <= 1 && sectionTextLength(node) < 7000);
    return [header, content].filter((node, index, list) => node && list.indexOf(node) === index);
  }

  function applyChannelBrowserFilters(channel) {
    const allowed = new Set(['hideClassification', 'hideSource', 'hideType', 'hideTime', 'hideTags']);
    for (const heading of headingElements()) {
      const field = RULES.channelFieldForHeading(channel, textOf(heading));
      if (!field || !allowed.has(field)) continue;
      const key = RULES.channelSettingKey(channel, field);
      if (!settings[key]) continue;
      for (const node of findFilterHeadingPair(heading)) {
        // Never hide a shared parent with multiple filter headings; only the heading
        // bar and its corresponding options row are marked independently.
        if (node !== document.body && node !== document.documentElement && node.querySelectorAll(HEADING_SELECTOR).length <= 1) {
          markHidden(node, `browser-filter:${channel}:${field}`);
        }
      }
    }

    const homeFields = RULES.channelHomeFields(channel).map((field) => RULES.channelSettingKey(channel, field));
    if (homeFields.length && homeFields.every((key) => Boolean(settings[key]))) {
      const leftBrowser = document.querySelector('#columnSubjectBrowserA');
      if (leftBrowser) markHidden(leftBrowser, `browser-filter:${channel}:one-click-all`);
    }
  }

  function findCurrentUsername() {
    const anchors = document.querySelectorAll(
      '#dock a[href^="/user/"], #headerNeue2 a[href^="/user/"], #headerNeue a[href^="/user/"], ' +
      '#header a[href^="/user/"], a.avatar[href^="/user/"], .userPanel a[href^="/user/"]'
    );
    for (const anchor of anchors) {
      const match = anchor.getAttribute('href')?.match(/^\/user\/([\w.-]+)(?:\/|$)/);
      if (match && !['collections', 'friends', 'groups', 'characters'].includes(match[1])) return match[1];
    }
    return null;
  }

  function requestUserStatusIds(channel, statusTypes) {
    const username = findCurrentUsername();
    const config = RULES.channels[channel];
    if (!username || !config || !Array.isArray(statusTypes) || !statusTypes.length) return Promise.resolve(null);
    const cacheKey = `${username}:${channel}:${[...statusTypes].sort().join(',')}`;
    if (userStatusCache.has(cacheKey)) return Promise.resolve(userStatusCache.get(cacheKey));
    if (pendingUserStatusRequests.has(cacheKey)) return pendingUserStatusRequests.get(cacheKey);
    const request = new Promise((resolve) => {
      chrome.runtime.sendMessage({
        type: 'BANGUMI_CLEAN_GET_USER_STATUS_SUBJECT_IDS',
        username,
        subjectType: config.subjectType,
        statusTypes
      }, (response) => {
        if (chrome.runtime.lastError || !response?.available || !response.idsByStatus) {
          resolve(null);
          return;
        }
        const ids = new Set(Object.values(response.idsByStatus).flat().map(Number).filter(Number.isSafeInteger));
        userStatusCache.set(cacheKey, ids);
        resolve(ids);
      });
    }).finally(() => pendingUserStatusRequests.delete(cacheKey));
    pendingUserStatusRequests.set(cacheKey, request);
    return request;
  }

  function applySubjectModules() {
    for (const [category, selectors] of Object.entries(SUBJECT_MODULE_SELECTORS)) {
      const settingKey = category === 'comments' ? 'hideComments'
        : category === 'discussion' ? 'hideDiscussion' : 'hideReviews';
      markBySelectors(settingKey, selectors, `subject:${category}`);
    }

    for (const heading of headingElements()) {
      const settingKey = RULES.subjectSettingForHeading(textOf(heading));
      if (!settingKey || !settings[settingKey]) continue;
      const section = findSectionContainer(heading);
      if (!section) continue;
      if (hasPersonalControls(section) || section.matches(PERSONAL_CONTROL_ROOTS)) continue;
      markHidden(section, `subject:${settingKey}`);
    }
  }

  function isInsidePersonalControl(element) {
    if (!(element instanceof Element)) return false;
    if (element.matches('input, select, textarea, button, form')) return true;
    if (element.closest(PERSONAL_CONTROL_ROOTS)) return true;
    if (element.closest('#interest_segs form, #subjectPanelCollectBox form')) return true;
    if (element.closest('#interest_segs .my_score, #interest_segs .my_rating, #interest_segs .myRate, #subjectPanelCollectBox .my_score, #subjectPanelCollectBox .my_rating, #subjectPanelCollectBox .myRate')) return true;
    return false;
  }

  function hasPersonalControls(element) {
    return Boolean(element?.querySelector('input, select, textarea, button, form'));
  }

  function isPublicRatingCandidate(element) {
    if (!(element instanceof HTMLElement)) return false;
    if (isInsidePersonalControl(element)) return false;
    if (hasPersonalControls(element)) return false;
    const text = textOf(element);
    if (/我的评价|我的評價|我的评分|我的評分|我的完成度/.test(text)) return false;
    return true;
  }

  function isVotesLabel(element) {
    if (!(element instanceof HTMLElement) || element.children.length !== 0) return false;
    const text = textOf(element);
    return /^\s*\d[\d,]*\s*votes?\s*$/i.test(text) || /^\s*\d[\d,]*\s*人评分\s*$/.test(text);
  }

  function findVotesChartContainer(label) {
    let current = label?.parentElement || null;
    let fallback = null;
    for (let depth = 0; current && depth < 9; depth += 1, current = current.parentElement) {
      if (current.matches('#interest_segs, #subjectPanelCollectBox, .collectBox, #panelInterestWrapper, #columnA, #columnB, #columnC, main, body')) break;
      if (!isPublicRatingCandidate(current)) continue;
      const text = textOf(current);
      if (!/\b\d[\d,]*\s*votes?\b|\d[\d,]*\s*人评分/.test(text)) continue;
      const visualCount = current.querySelectorAll('img, canvas, svg, [class*="bar"], [class*="Bar"], [style*="height"]').length;
      const descendantCount = current.querySelectorAll('*').length;
      const chartClass = /chart|histogram|distribution|rate.?graph|score.?graph/i.test(`${current.id} ${current.className}`);
      if (chartClass || visualCount >= 5 || (visualCount >= 1 && descendantCount >= 10)) return current;
      if (!fallback && descendantCount >= 10 && current.children.length >= 2) fallback = current;
    }
    return fallback;
  }

  function applyPublicRatingHides() {
    if (!settings.hideRating) return;

    for (const selector of PUBLIC_RATING_SELECTORS) {
      try {
        document.querySelectorAll(selector).forEach((element) => {
          if (isPublicRatingCandidate(element)) markHidden(element, 'public-rating');
        });
      } catch {
        // Ignore selector incompatibilities and keep the rest of the page working.
      }
    }

    // The score histogram is a separate public chart block. Detect its votes label
    // and walk up only as far as the visual graph container, never the personal form.
    const votesCandidates = document.querySelectorAll(
      '#interest_segs span, #interest_segs small, #interest_segs strong, #interest_segs b, #interest_segs div, ' +
      '#subjectPanelCollectBox span, #subjectPanelCollectBox small, #subjectPanelCollectBox strong, #subjectPanelCollectBox b, #subjectPanelCollectBox div, ' +
      '.collectBox span, .collectBox small, .collectBox strong, .collectBox b, .collectBox div, ' +
      '#panelInterestWrapper span, #panelInterestWrapper small, #panelInterestWrapper strong, #panelInterestWrapper b, #panelInterestWrapper div, ' +
      '#columnA span, #columnA small, #columnA strong, #columnA b, #columnA div, ' +
      '#columnB span, #columnB small, #columnB strong, #columnB b, #columnB div'
    );
    for (const candidate of votesCandidates) {
      if (!isVotesLabel(candidate)) continue;
      const chart = findVotesChartContainer(candidate);
      if (chart) markHidden(chart, 'public-rating-votes-chart');
    }

    for (const rootSelector of ['#interest_segs', '#subjectPanelCollectBox', '.collectBox', '#panelInterestWrapper']) {
      const root = document.querySelector(rootSelector);
      if (!root) continue;
      root.querySelectorAll('[class*="chart"], [id*="chart"], [class*="histogram"], [class*="distribution"], [class*="rateGraph"], [class*="rate_graph"], [class*="scoreGraph"], [class*="score_graph"], .horizontalChart, .rateDistribution, .rate_distribution, canvas, svg').forEach((element) => {
        if (isPublicRatingCandidate(element)) markHidden(element, 'public-rating-chart');
      });
    }
  }

  function applyNavigationHides() {
    const navRoots = document.querySelectorAll('#headerNeue2, #headerNeue, #header, #menu, #navMenu, nav.siteNav, .mainNav');
    if (!navRoots.length) return;
    for (const root of navRoots) {
      root.querySelectorAll('a').forEach((anchor) => {
        let url;
        try { url = new URL(anchor.getAttribute('href') || '', location.origin); } catch { return; }
        const path = url.pathname;
        const label = textOf(anchor).replace(/[›»>]+$/, '').trim();
        const rule = NAV_ITEMS.find((item) => item.path?.test(path) || (!item.path && item.text.test(label)) || item.text.test(label));
        if (!rule || !settings[rule.key]) return;
        const item = anchor.closest('li') || anchor.parentElement;
        if (item && root.contains(item)) markHidden(item, `nav:${rule.key}`);
      });
    }
  }

  function looksLikePublicCardRating(element) {
    if (!(element instanceof HTMLElement) || isInsidePersonalControl(element)) return false;
    const text = textOf(element);
    if (!text || text.length > 180 || /我的评价|我的評價|我的评分|我的評分|我的完成度/.test(text)) return false;
    const hasVotes = /(?:\(|（)?\s*\d[\d,]*\s*(?:人评分|人評分|votes?)\s*(?:\)|）)?/i.test(text);
    const hasScore = /(?:^|\s)\d(?:\.\d)?(?:\s|$)/.test(text) || /★|☆|⭐|sstars?|star/i.test(`${text} ${element.className}`);
    const classLooksRated = /rateInfo|rate_info|rating|global_score|subject_score/i.test(`${element.className} ${element.id}`);
    return hasVotes && (hasScore || classLooksRated);
  }

  function applyChannelCardRatingHides(channel) {
    const key = RULES.channelSettingKey(channel, 'hideCardRatings');
    if (!settings[key]) return;
    const cards = getSubjectCards();
    for (const cardSet of cards.values()) {
      for (const card of cardSet) {
        const candidates = [...card.querySelectorAll('.rateInfo, .rate_info, .ratingInfo, .rating_info, .global_score, .rating_value, .subject_score, .sstars, [class*="rate"], [class*="rating"], [class*="score"]')];
        candidates.push(...card.querySelectorAll('small, span, p, div'));
        const matched = candidates.filter((element) => looksLikePublicCardRating(element));
        const explicit = matched.filter((element) => /rateInfo|rate_info|ratingInfo|rating_info|global_score|subject_score/i.test(`${element.className} ${element.id}`));
        if (explicit.length) {
          for (const element of explicit) {
            const nestedExplicit = explicit.some((other) => other !== element && element.contains(other));
            if (!nestedExplicit) markHidden(element, `channel:${channel}:card-rating`);
          }
        } else if (matched.length) {
          // With text-only layouts, hide the smallest node that contains the complete
          // aggregate score-and-votes string, not a sibling star or the whole card.
          const complete = matched.filter((element) => /(?:★|☆|⭐|人评分|人評分|votes?)/i.test(`${textOf(element)} ${element.className}`));
          const target = complete.sort((left, right) => textOf(left).length - textOf(right).length)[0];
          if (target) markHidden(target, `channel:${channel}:card-rating`);
        }
      }
    }
  }

  function subjectIdFromHref(href) {
    if (!href) return null;
    try {
      const url = new URL(href, location.origin);
      if (!/(^|\.)((bgm|bangumi)\.tv|chii\.in)$/i.test(url.hostname)) return null;
      const match = url.pathname.match(/^\/subject\/(\d+)(?:\/|$)/);
      return match ? Number(match[1]) : null;
    } catch {
      return null;
    }
  }

  function cardForSubjectLink(anchor) {
    return anchor.closest('#browserItemList > li, #browserItemList li, #browserList > li, .browserList > li, li.item, li.subject, article, .subjectItem, .subject_item, .item, .gridItem, .cover, .subject-card, .subjectListItem, .subject-item, .line_list > li, .coversSmall > li') || anchor.parentElement || anchor;
  }

  function getSubjectCards() {
    const cards = new Map();
    const browserRoots = document.querySelectorAll('#browserItemList, #browserItemListA, #browserList, #columnSubjectBrowserA, #columnA');
    const anchors = new Set();
    browserRoots.forEach((root) => root.querySelectorAll('a[href*="/subject/"]').forEach((anchor) => anchors.add(anchor)));
    anchors.forEach((anchor) => {
      const id = subjectIdFromHref(anchor.getAttribute('href'));
      if (!id) return;
      const card = cardForSubjectLink(anchor);
      if (!(card instanceof HTMLElement) || card === document.body) return;
      if (!cards.has(id)) cards.set(id, new Set());
      cards.get(id).add(card);
    });
    return cards;
  }

  function requestSubjectMeta(subjectId) {
    if (subjectMetaCache.has(subjectId)) return Promise.resolve(subjectMetaCache.get(subjectId));
    if (pendingMetaRequests.has(subjectId)) return pendingMetaRequests.get(subjectId);
    if (!globalThis.chrome?.runtime?.sendMessage) return Promise.resolve(null);
    const request = new Promise((resolve) => {
      globalThis.chrome.runtime.sendMessage({ type: 'BANGUMI_CLEAN_GET_SUBJECT_META', subjectId }, (response) => {
        if (globalThis.chrome.runtime.lastError || !response?.meta) {
          resolve(null);
          return;
        }
        subjectMetaCache.set(subjectId, response.meta);
        resolve(response.meta);
      });
    }).finally(() => pendingMetaRequests.delete(subjectId));
    pendingMetaRequests.set(subjectId, request);
    return request;
  }

  async function filterChannelCards(channel) {
    const minScore = Number(settings[RULES.channelSettingKey(channel, 'minScore')]) || 0;
    const minRatingCount = Number(settings[RULES.channelSettingKey(channel, 'minRatingCount')]) || 0;
    const selectedStatuses = settings[RULES.channelSettingKey(channel, 'excludeStatuses')];
    const statusTypes = Array.isArray(selectedStatuses) ? selectedStatuses.map(Number).filter((value) => value >= 1 && value <= 5) : [];
    const thresholdActive = minScore > 0 || minRatingCount > 0;
    const statusFilterActive = statusTypes.length > 0;

    if (!settings.enabled || pageContext().kind !== 'browser' || pageContext().channel !== channel || (!thresholdActive && !statusFilterActive)) {
      filterRunId += 1;
      document.querySelectorAll('[data-bgc-reason="rating-threshold"], [data-bgc-reason="user-status-filter"]').forEach((element) => {
        element.removeAttribute('data-bgc-hidden');
        element.removeAttribute('data-bgc-reason');
      });
      return;
    }

    const runId = ++filterRunId;
    const cards = getSubjectCards();
    const entries = [...cards.entries()].slice(0, 120);
    const metaPromise = thresholdActive
      ? Promise.all(entries.map(([id]) => requestSubjectMeta(id).then((meta) => [id, meta])))
      : Promise.resolve([]);
    const statusPromise = statusFilterActive ? requestUserStatusIds(channel, statusTypes) : Promise.resolve(null);
    const [resolvedMeta, statusIds] = await Promise.all([metaPromise, statusPromise]);
    if (runId !== filterRunId || !settings.enabled || pageContext().kind !== 'browser' || pageContext().channel !== channel) return;
    const fetched = new Map(resolvedMeta);

    for (const [id, cardSet] of entries) {
      const meta = fetched.get(id) || subjectMetaCache.get(id);
      const hideByThreshold = thresholdActive && meta
        ? ENGINE.shouldHideSubject(meta, { minScore, minRatingCount }) : false;
      const hideByStatus = Boolean(statusFilterActive && statusIds?.has(id));
      for (const card of cardSet) {
        if (hideByThreshold) {
          card.dataset.bgcHidden = 'true';
          card.dataset.bgcReason = 'rating-threshold';
        } else if (hideByStatus) {
          card.dataset.bgcHidden = 'true';
          card.dataset.bgcReason = 'user-status-filter';
        } else if (['rating-threshold', 'user-status-filter'].includes(card.dataset.bgcReason)) {
          card.removeAttribute('data-bgc-hidden');
          card.removeAttribute('data-bgc-reason');
        }
      }
    }
  }

  function applySettings(resetOwnedMarks = false) {
    if (!isBangumiHost()) return;
    if (resetOwnedMarks) clearOwnedMarks();
    if (!settings.enabled) {
      filterRunId += 1;
      return;
    }

    const context = pageContext();
    applyNavigationHides();
    applyDockHides();
    applyFooterModules();

    if (context.kind === 'home') {
      applyHomeModules();
    } else if (context.kind === 'channelHome') {
      applyChannelModules(context.channel);
    } else if (context.kind === 'browser') {
      applyChannelBrowserFilters(context.channel);
      applyChannelCardRatingHides(context.channel);
      void filterChannelCards(context.channel);
    } else if (context.kind === 'subject') {
      applyPublicRatingHides();
      applySubjectModules();
    } else {
      filterRunId += 1;
      document.querySelectorAll('[data-bgc-reason="rating-threshold"], [data-bgc-reason="user-status-filter"]').forEach((element) => {
        element.removeAttribute('data-bgc-hidden');
        element.removeAttribute('data-bgc-reason');
      });
    }
  }

  function queueScan(resetOwnedMarks = false) {
    resetMarksQueued = resetMarksQueued || resetOwnedMarks;
    if (scanQueued) return;
    scanQueued = true;
    queueMicrotask(() => {
      scanQueued = false;
      const shouldReset = resetMarksQueued;
      resetMarksQueued = false;
      applySettings(shouldReset);
    });
  }

  function releaseBootIfReady() {
    if (!settingsLoaded || !domReady) return;
    applySettings(true);
    document.documentElement?.classList.remove('bgc-boot', 'bgc-kind-home', 'bgc-kind-browser', 'bgc-kind-channel-home', 'bgc-kind-subject', 'bgc-kind-other');
  }

  function migrateLegacySettings(stored) {
    const migrated = { ...DEFAULTS, ...stored };
    const legacyMap = {
      hideComments: 'hideComments',
      hideDiscussion: 'hideDiscussion',
      hideRating: 'hideRating',
      hideReviews: 'hideReviews',
      hideSubjectCatalogs: 'hideSubjectCatalogs',
      hideWhoWatching: 'hideWhoWatching'
    };
    for (const [oldKey, newKey] of Object.entries(legacyMap)) {
      if (!(newKey in stored) && oldKey in stored) migrated[newKey] = stored[oldKey];
    }
    // The old global thresholds are copied to each channel only on first migration.
    for (const channel of ['anime', 'book', 'music', 'game', 'real']) {
      const scoreKey = RULES.channelSettingKey(channel, 'minScore');
      const countKey = RULES.channelSettingKey(channel, 'minRatingCount');
      if (!(scoreKey in stored) && Number(stored.minScore) > 0) migrated[scoreKey] = stored.minScore;
      if (!(countKey in stored) && Number(stored.minRatingCount) > 0) migrated[countKey] = stored.minRatingCount;
    }
    return migrated;
  }

  async function loadSettings() {
    try {
      const stored = await chrome.storage.sync.get(null);
      settings = migrateLegacySettings(stored || {});
    } catch {
      settings = { ...DEFAULTS };
    }
    settingsLoaded = true;
    queueScan(true);
    releaseBootIfReady();
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'sync') return;
    for (const [key, change] of Object.entries(changes)) settings[key] = change.newValue;
    queueScan(true);
  });

  mutationObserver = new MutationObserver(() => queueScan(false));
  if (document.documentElement) mutationObserver.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => {
    domReady = true;
    releaseBootIfReady();
  }, { once: true });
  window.addEventListener('popstate', () => queueScan(true));
  window.addEventListener('hashchange', () => queueScan(true));
  void loadSettings();
})();
