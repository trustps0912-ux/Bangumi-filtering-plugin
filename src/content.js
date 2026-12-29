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

  function findSubjectSpecialContainer(heading, settingKey) {
    if (!(heading instanceof Element)) return null;
    const roots = [
      document.querySelector('#columnB'), document.querySelector('#columnA'),
      document.querySelector('#columnC'), document.querySelector('#columnRight')
    ].filter(Boolean);
    const stopRoot = roots.find((root) => root.contains(heading)) || document.body;
    let current = heading.parentElement;
    let fallback = null;
    for (let depth = 0; current && current !== stopRoot && depth < 10; depth += 1, current = current.parentElement) {
      if (!(current instanceof HTMLElement) || isLayoutRoot(current)) break;
      const length = sectionTextLength(current);
      const otherSpecialHeading = [...headingElements(current)].some((node) => {
        if (node === heading) return false;
        const mapped = RULES.subjectSettingForHeading(textOf(node));
        return ['hideSubjectCatalogs', 'hideWhoWatching'].includes(mapped) && mapped !== settingKey;
      });
      const protectedCollectionControls = current.matches(PERSONAL_CONTROL_ROOTS) || Boolean(current.querySelector(PERSONAL_CONTROL_ROOTS));
      if (otherSpecialHeading || length > 10000 || protectedCollectionControls) continue;
      if (current.matches('.sideBlock, .sideblock, .sideBlockWrapper, .side-block, .sidebar-module, .box, .block, .section, section, .panel') && length >= 8) {
        return current;
      }
      if (!fallback && current.children.length >= 1 && length >= 8) fallback = current;
    }
    return fallback || findSectionContainer(heading);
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

    const cleanPresetKeys = [
      'homeHideActivityFeed', 'homeHidePublishingColumn', 'homeHideOtherActivity',
      ...Object.values(RULES.homeGroups).flat()
    ];
    const cleanPresetActive = cleanPresetKeys.every((key) => Boolean(settings[key]));

    for (const rule of RULES.homeRules) {
      // The yearbook has no independent control and must never disappear merely
      // because its legacy compatibility key is true. It follows clean mode only.
      if (rule.key === 'homeHideYearbook') continue;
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

    // The yearbook has no independent UI switch. Restore the v0.2.3 title +
    // wrapped.bgmstat.us detection, but only when every visible homepage-clean
    // control is active. This includes the three top controls and all right-side
    // groups, so changing any one setting keeps the yearbook independent.
    if (cleanPresetActive) {
      try {
        (sidebar || document).querySelectorAll('a[href*="wrapped.bgmstat.us"], a[href*="community-yearbook" i], a[href*="yearbook" i]').forEach((anchor) => {
          const section = sidebar && sidebar.contains(anchor)
            ? findHomeSidebarModule(anchor, sidebar)
            : findModuleContainer(anchor, document.body);
          if (section && section !== document.body && section !== sidebar) markHidden(section, 'home:community-yearbook-clean-mode');
        });
      } catch { /* The title-based fallback below remains available. */ }
      for (const heading of headingElements(sidebar || document)) {
        if (!RULES.homeRules.find((rule) => rule.key === 'homeHideYearbook')?.pattern.test(textOf(heading))) continue;
        const section = sidebar && sidebar.contains(heading)
          ? findHomeSidebarModule(heading, sidebar)
          : findModuleContainer(heading, document.body);
        if (section && section !== document.body && section !== sidebar) markHidden(section, 'home:community-yearbook-clean-mode');
      }
    }

    // Keep whole-column removal as a separate fallback only when every actual
    // right-side UI group (excluding the implicit yearbook) is hidden.
    const rightSideKeys = [...new Set(Object.values(RULES.homeGroups).flat())].filter((key) => key !== 'homeHideYearbook');
    const allKnownRightSideHidden = rightSideKeys.length > 0 && rightSideKeys.every((key) => Boolean(settings[key]));
    if (allKnownRightSideHidden && sidebar) markHidden(sidebar, 'home:right-sidebar-clean-mode');

    applyHomeActivityAndPublishing();
  }

  function findPublishColumn() {
    const column = document.querySelector('#columnA') || document.body;
    const direct = column.querySelector(
      '#homePostForm, #home_post_form, #timelineForm, #timeline_form, ' +
      '.homePostForm, .timelinePostForm, .statusPostForm, .homeComposer, .home-composer'
    );
    if (direct instanceof HTMLElement) return direct;

    const fields = column.querySelectorAll('textarea, [contenteditable="true"], input[placeholder]');
    for (const field of fields) {
      const placeholder = `${field.getAttribute('placeholder') || ''} ${field.getAttribute('aria-label') || ''} ${field.getAttribute('data-placeholder') || ''}`;
      // Only accept an explicit publishing composer. A generic textarea can
      // belong to an activity reply and must not cause its parent timeline to
      // disappear when the publishing switch is enabled.
      if (!/说点什么|寫點什麼|写点什么|发表动态|發表動態|发布动态|發布動態|post an update|share a status/i.test(placeholder)) continue;
      const form = field.closest('form');
      if (form && form.closest('#timeline, #tmlContent #timeline, .timeline, .homeTimeline, .home_timeline')) continue;

      // On Bangumi the composer toolbar / icon and its “写好了” submit action
      // can sit just outside the <form>. Walk upward only while the candidate
      // contains this one editor, has a publish action or composer-specific
      // class, and does not contain the activity feed or its tabs.
      let target = form || field;
      let current = target.parentElement;
      for (let depth = 0; current && depth < 5 && current !== column; depth += 1, current = current.parentElement) {
        if (current.matches('#timeline, #tmlContent, .timeline, .homeTimeline, .home_timeline') ||
            current.querySelector('#timeline, #tmlContent #timeline, .timeline, .homeTimeline, .home_timeline')) break;
        const editorCount = current.querySelectorAll('textarea, [contenteditable="true"], input[placeholder]').length;
        const formCount = current.querySelectorAll('form').length;
        const controls = [...current.querySelectorAll('button, input[type="submit"]')];
        const actionText = controls.map(textOf).join(' ');
        const className = typeof current.className === 'string' ? current.className : '';
        const composerClass = /composer|publish|post.?form|status.?form/i.test(`${current.id} ${className}`);
        const publishAction = /写好了|寫好了|发表|發表|发布|發布|post|submit/i.test(actionText);
        if (editorCount > 1 || formCount > 1 || sectionTextLength(current) > 5000) break;
        if (controls.length && (publishAction || composerClass)) target = current;
      }
      return target instanceof HTMLElement ? target : null;
    }
    return null;
  }

  function findHomeActivityTabs() {
    const column = document.querySelector('#columnA') || document.body;
    const selectors = '.idTabs, .tabs, .tab_menu, .tabMenu, [role="tablist"], nav, ul';
    const candidates = [...column.querySelectorAll(selectors)]
      .filter((node) => node instanceof HTMLElement)
      .map((node) => ({ node, text: textOf(node) }))
      .filter(({ node, text }) => {
        const signals = ['动态', '動態', '吐槽', '收藏', '进度', '進度', '日志', '日誌']
          .filter((token) => text.includes(token)).length;
        return signals >= 4 && text.length <= 500 && node.querySelectorAll('a, button').length >= 3;
      })
      .sort((a, b) => a.text.length - b.text.length);
    return candidates[0]?.node || null;
  }

  function findHomeOtherActivity() {
    const column = document.querySelector('#columnA') || document.body;
    const heading = [...headingElements(column)].find((node) => /^(?:在刚才.*|在剛才.*|刚刚|最近动态|最近動態|最新动态|最新動態)$/i.test(textOf(node)));
    const tabs = findHomeActivityTabs();
    const publishing = findPublishColumn();
    if (heading) {
      let current = heading.parentElement;
      let fallback = null;
      for (let depth = 0; current && depth < 9 && current !== column; depth += 1, current = current.parentElement) {
        if (!(current instanceof HTMLElement)) continue;
        if (tabs && current.contains(tabs)) break;
        if (publishing && current.contains(publishing)) break;
        const textLength = sectionTextLength(current);
        const headingCount = current.querySelectorAll(HEADING_SELECTOR).length;
        const hasEntries = current.querySelectorAll('li, article, blockquote, .item, .status, .row, .topic').length >= 2;
        if (current.matches('#tmlContent #timeline, #timeline, #timeline_home, .timeline, .homeTimeline, .home_timeline, .blogList, .blog_list') && textLength > 40 && textLength < 30000) return current;
        if (!fallback && hasEntries && headingCount <= 2 && textLength > 50 && textLength < 20000) fallback = current;
        if (current.matches(MODULE_CONTAINER_SELECTOR) && hasEntries && headingCount <= 2 && textLength < 20000) return current;
      }
      if (fallback) return fallback;
    }

    // Bangumi's timeline markup is nested in #tmlContent on current layouts.
    // Use it only when it is separate from the tabs and publishing composer.
    const direct = column.querySelector('#tmlContent #timeline, #timeline_home, #homeTimeline, #home_activity, #recent_activity');
    if (direct instanceof HTMLElement && (!tabs || !direct.contains(tabs)) && (!publishing || !direct.contains(publishing))) return direct;
    return null;
  }

  function applyHomeActivityAndPublishing() {
    if (settings.homeHideActivityFeed) {
      const tabs = findHomeActivityTabs();
      if (tabs) markHidden(tabs, 'home:activity-tabs');
    }

    if (settings.homeHidePublishingColumn) {
      const publishing = findPublishColumn();
      if (publishing) markHidden(publishing, 'home:publishing-column');
    }

    if (settings.homeHideOtherActivity) {
      const feed = findHomeOtherActivity();
      if (feed) markHidden(feed, 'home:other-activity');
    }
  }

  function findFooterRoots() {
    const candidates = [...document.querySelectorAll('#footer, #footerNeue, #footerNeue2, footer, .siteFooter, .site-footer, .footer-container, .footer')]
      .filter((root) => root.querySelector('a, li, h1, h2, h3, h4, h5, h6, strong, span'));
    return candidates.filter((root) => !candidates.some((other) => other !== root && other.contains(root)));
  }

  function applyFooterModules() {
    if (!settings.footerHideAll) return;
    for (const footerRoot of findFooterRoots()) {
      if (footerRoot instanceof HTMLElement) markHidden(footerRoot, 'footer:all');
    }
  }

  function findDockRoots() {
    return document.querySelectorAll('#dock, #dockNeue, #dockBar, #dock-bar, .dock, .dockBar, .dock-bar, #dockContainer, .dock-container, #dock_toolbar, .dockToolbar, #dockRight, [id^="dock" i], [class*="dock" i]');
  }

  function normalizeDockHref(href) {
    if (!href) return '';
    try { return new URL(href, location.href).pathname || ''; }
    catch { return String(href).split(/[?#]/, 1)[0]; }
  }

  function applyDockHides() {
    const controls = new Set();
    const interactiveSelector = 'a, button, [role="button"], [tabindex="0"]';
    for (const root of findDockRoots()) {
      // Never treat an entire dock wrapper as one shortcut when it contains
      // several buttons; only include a root that is itself a leaf control.
      if (root.matches(interactiveSelector) && root.querySelectorAll(interactiveSelector).length === 0) controls.add(root);
      root.querySelectorAll(interactiveSelector).forEach((control) => controls.add(control));
    }
    // Some Bangumi themes mount the profile item as a named dock child rather
    // than as a normal /user/ anchor. Collect only profile-shaped descendants,
    // not the complete dock container.
    document.querySelectorAll(
      'a[href*="/user/"], [data-href*="/user/"], [data-url*="/user/"], ' +
      '[id*="dock" i][id*="user" i], [class*="dock" i][class*="user" i], ' +
      '[id*="profile" i], [class*="profile" i], [data-action*="user" i], [data-testid*="account" i]'
    ).forEach((control) => {
      if (control.closest('[id*="dock" i], [class*="dock" i]')) controls.add(control);
    });

    for (const control of controls) {
      const iconNodes = [control, ...control.querySelectorAll('*')];
      const hrefCandidates = iconNodes.flatMap((node) => [
        node.getAttribute?.('href'), node.getAttribute?.('xlink:href'), node.getAttribute?.('data-href'),
        node.getAttribute?.('data-url'), node.getAttribute?.('data-link'), node.getAttribute?.('data-target')
      ]).filter(Boolean).map(normalizeDockHref);
      const href = hrefCandidates.join(' ');
      const descendantLabels = iconNodes.map((node) => {
        const labelledBy = (node.getAttribute?.('aria-labelledby') || '').split(/\s+/).filter(Boolean)
          .map((id) => document.getElementById(id)?.textContent || '').join(' ');
        return [
          node.getAttribute?.('aria-label'), node.getAttribute?.('title'), node.getAttribute?.('data-title'),
          node.getAttribute?.('data-tooltip'), node.getAttribute?.('data-tooltip-content'),
          node.getAttribute?.('data-original-title'), node.getAttribute?.('data-bs-original-title'),
          node.getAttribute?.('data-tippy-content'), node.getAttribute?.('data-bs-title'),
          node.getAttribute?.('data-tooltip-text'), node.getAttribute?.('data-action'),
          node.getAttribute?.('alt'), node.getAttribute?.('name'), node.getAttribute?.('data-icon-name'), labelledBy
        ].filter(Boolean).join(' ');
      }).join(' ');
      const label = [
        control.getAttribute('title'), control.getAttribute('aria-label'), control.getAttribute('data-title'),
        control.getAttribute('data-tooltip'), control.getAttribute('data-tooltip-content'),
        control.getAttribute('data-original-title'), control.getAttribute('data-bs-original-title'),
        control.getAttribute('data-tippy-content'), control.getAttribute('data-bs-title'),
        control.getAttribute('data-tooltip-text'), control.getAttribute('data-action'),
        control.getAttribute('data-testid'), control.getAttribute('alt'), control.getAttribute('name'),
        textOf(control), descendantLabels
      ].filter(Boolean).join(' ');
      const iconClass = iconNodes.map((node) => [
        node.getAttribute?.('class'), node.getAttribute?.('id'), node.getAttribute?.('data-icon'),
        node.getAttribute?.('data-lucide'), node.getAttribute?.('data-testid'),
        node.getAttribute?.('data-icon-name'), node.getAttribute?.('aria-label'), node.getAttribute?.('alt'),
        node.getAttribute?.('src'), node.getAttribute?.('data-src'), node.getAttribute?.('data-original')
      ].filter(Boolean).join(' ')).join(' ');
      const rule = RULES.dockRules.find((item) => item.text.test(label) || item.href.test(href) || item.icon.test(iconClass));
      if (!rule || !settings[rule.key]) continue;
      const wrapper = control.closest(
        '.dock-item, .dockItem, .dock_button, .dockButton, .dockEntry, .dock-entry, ' +
        '[id*="dock" i][id*="user" i], [class*="dock" i][class*="user" i], ' +
        '[id*="profile" i], [class*="profile" i]'
      );
      const listItem = control.closest('li');
      const candidate = wrapper || listItem;
      const interactiveCount = candidate ? candidate.querySelectorAll('a, button, [role="button"], [tabindex="0"]').length : 0;
      const item = candidate && interactiveCount <= 1 ? candidate : control;
      markHidden(item, `dock:${rule.key}`);
    }
  }

  function applyChannelModules(channel) {
    const onlyCategoriesKey = RULES.channelSettingKey(channel, 'onlyCategories');
    const onlyContentKey = RULES.channelSettingKey(channel, 'onlyContent');
    const onlyCategories = Boolean(settings[onlyCategoriesKey]);
    const onlyContent = Boolean(settings[onlyContentKey]);
    const leftColumn = document.querySelector('#columnA, #columnLeft, .columnA');
    const rightColumn = document.querySelector('#columnB, #columnRight, .columnB');

    // The two channel-home display modes are mutually exclusive. If corrupted
    // or synced settings enable both, leave the page unchanged rather than
    // hiding both columns. This function runs only for direct channel homes.
    if (onlyCategories && !onlyContent && leftColumn && leftColumn !== rightColumn && !leftColumn.contains(rightColumn)) {
      markHidden(leftColumn, `channel-home:${channel}:only-categories`);
    } else if (onlyContent && !onlyCategories && rightColumn && rightColumn !== leftColumn && !rightColumn.contains(leftColumn)) {
      markHidden(rightColumn, `channel-home:${channel}:only-content`);
    }

    const selectorGroups = [
      ['hideFeatured', ['#columnA .focus', '#columnA .focusList', '#columnA .focus_list', '#columnA .featured_subjects', '#columnA [class*="featured"]']],
      ['hideLogs', ['#columnA .blog_list', '#columnA .blogList', '#columnA .channel_blog_list', '#columnA .blogListContainer', '#columnA [class*="blogList"]']],
      ['hideFriends', ['#columnA .friends', '#columnA .friendList', '#columnA .friends_recent_subjects', '#columnA .friendsRecentSubjects', '#columnA [class*="friends"]']],
      ['hideLatest', ['#columnA .topic_list', '#columnA .discussion_list', '#columnA .latest_discussions', '#columnA .latestTopics', '#columnA [class*="latestDiscussion"]']]
    ];
    for (const [field, selectors] of selectorGroups) {
      markBySelectors(RULES.channelSettingKey(channel, field), selectors, `channel-home:${channel}:${field}`);
    }

    for (const heading of headingElements()) {
      const field = RULES.channelFieldForHeading(channel, textOf(heading));
      if (!field || !['hideFeatured', 'hideLogs', 'hideFriends', 'hideLatest'].includes(field)) continue;
      const key = RULES.channelSettingKey(channel, field);
      if (!settings[key]) continue;
      const section = findSectionContainer(heading);
      if (section && !hasPersonalControls(section)) markHidden(section, `channel-home:${channel}:${field}`);
    }
  }

  function updateChannelLayoutClasses(context, enabled = true) {
    const root = document.documentElement;
    if (!root) return;
    root.classList.remove('bgc-channel-only-content', 'bgc-channel-only-categories');
    if (!enabled || context.kind !== 'channelHome') return;
    const onlyContent = Boolean(settings[RULES.channelSettingKey(context.channel, 'onlyContent')]);
    const onlyCategories = Boolean(settings[RULES.channelSettingKey(context.channel, 'onlyCategories')]);
    if (onlyContent && !onlyCategories) root.classList.add('bgc-channel-only-content');
    else if (onlyCategories && !onlyContent) root.classList.add('bgc-channel-only-categories');
  }

  function findFilterHeadingPair(heading) {
    const headingNode = heading.matches('.sideT, .side_t, .sideBlockHeader, .panel-heading, .block-header, h2, h3, h4, legend')
      ? heading
      : heading.closest('.sideT, .side_t, .sideBlockHeader, .panel-heading, .block-header, h2, h3, h4, legend') || heading;
    const header = headingNode.parentElement && headingNode.parentElement.matches('.sideBlockHeader, .panel-heading, .block-header')
      ? headingNode.parentElement : headingNode;
    const candidates = [
      header.nextElementSibling,
      headingNode.nextElementSibling,
      headingNode.parentElement?.nextElementSibling
    ]
      .filter((node, index, list) => node instanceof HTMLElement && list.indexOf(node) === index);
    const content = candidates.find((node) => !node.matches('h1, h2, h3, h4, h5, h6') && node.textContent.trim().length > 0 && node.querySelectorAll(HEADING_SELECTOR).length <= 1 && sectionTextLength(node) < 12000);
    return [header, content].filter((node, index, list) => node && list.indexOf(node) === index);
  }

  function findTagSummaryModule(heading, rightColumn, channel) {
    let current = heading;
    for (let depth = 0; current && current !== rightColumn && depth < 9; depth += 1, current = current.parentElement) {
      if (!(current instanceof HTMLElement) || current === document.body || current === document.documentElement) continue;
      const isModule = current.matches('.sideBlock, .sideblock, .sideBlockWrapper, .side-block, .sidebar-module, .box, .block, section, .column_box');
      if (!isModule) continue;
      const mappedHeadings = [...headingElements(current)].map((node) => ({
        node,
        field: RULES.channelFieldForHeading(channel, textOf(node))
      })).filter(({ field }) => ['hideClassification', 'hideSource', 'hideType', 'hideTime', 'hideTags'].includes(field));
      const mappedFields = new Set(mappedHeadings.map(({ field }) => field));
      // A whole container is safe only when every recognized filter heading
      // inside it is the tag-summary heading. Duplicate title wrappers are
      // common in Bangumi's legacy markup, so compare unique fields rather
      // than requiring exactly one matching DOM node.
      if (mappedFields.size === 1 && mappedFields.has('hideTags') &&
          mappedHeadings.some(({ node }) => node === heading || node.contains(heading) || heading.contains(node)) &&
          sectionTextLength(current) < 14000) return current;
    }
    return null;
  }

  function applyChannelHomeFilters(channel) {
    const allowed = new Set(['hideClassification', 'hideSource', 'hideType', 'hideTime', 'hideTags']);
    const rightColumn = document.querySelector('#columnB, #columnRight, .columnB') || document;
    for (const heading of headingElements(rightColumn)) {
      const field = RULES.channelFieldForHeading(channel, textOf(heading));
      if (!field || !allowed.has(field)) continue;
      const key = RULES.channelSettingKey(channel, field);
      if (!settings[key]) continue;
      const tagModule = field === 'hideTags' ? findTagSummaryModule(heading, rightColumn, channel) : null;
      const targets = tagModule ? [tagModule] : findFilterHeadingPair(heading);
      for (const node of targets) {
        const isVerifiedTagModule = field === 'hideTags' && node === tagModule;
        if (node !== document.body && node !== document.documentElement &&
            (isVerifiedTagModule || node.querySelectorAll(HEADING_SELECTOR).length <= 1)) {
          markHidden(node, `channel-home-filter:${channel}:${field}`);
        }
      }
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

  function applySubjectNavigationHides() {
    const subjectMatch = location.pathname.match(/^\/subject\/(\d+)(?:\/|$)/);
    if (!subjectMatch) return;
    const subjectBase = `/subject/${subjectMatch[1]}`;
    const roots = document.querySelectorAll('#navMenuSubject, #subjectNav, #headerSubject, #navMenu, #headerNeue2, #headerNeue, #header');
    const visited = new Set();
    for (const root of roots) {
      for (const anchor of root.querySelectorAll('a[href]')) visited.add(anchor);
    }
    // Some Bangumi themes place the subject tabs outside a named navigation root.
    // Matching the exact subject id prevents unrelated site-wide links from being hidden.
    for (const anchor of document.querySelectorAll('a[href*="/subject/"]')) visited.add(anchor);

    for (const anchor of visited) {
      let url;
      try { url = new URL(anchor.getAttribute('href') || '', location.origin); } catch { continue; }
      if (!url.pathname.startsWith(`${subjectBase}/`)) continue;
      const label = textOf(anchor).replace(/[（(]\s*\d+\s*[）)]$/, '').trim();
      const rule = RULES.subjectNavigationRules.find((item) => item.text.test(label) || item.path?.test(url.pathname.slice(subjectBase.length)));
      if (!rule || !settings[rule.key]) continue;
      const listItem = anchor.closest('li');
      const item = listItem && listItem.querySelectorAll('a').length === 1 ? listItem : anchor;
      if (item instanceof HTMLElement) markHidden(item, `subject-navigation:${rule.key}`);
    }
  }

  function subjectInfoLabel(item) {
    if (!(item instanceof HTMLElement)) return '';
    const labelNode = item.querySelector('.tip, .label, strong, b, .l');
    let label = labelNode ? textOf(labelNode) : '';
    if (!label) label = textOf(item).split(/[：:]/, 1)[0];
    return RULES.normalizeHeading(label).replace(/[：:]+$/g, '').trim();
  }

  function subjectLeftFieldByLabel(label) {
    const normalized = String(label || '').replace(/[：:]/g, '').replace(/\s+/g, '').toLocaleLowerCase();
    const fields = globalThis.BangumiCleanSubjectLeftFields || [];
    const aliases = new Map([
      ['放送开始', 'startDate'], ['播出开始', 'startDate'], ['放送開始', 'startDate'],
      ['放送星期', 'broadcastDay'], ['播放星期', 'broadcastDay'], ['总作画监督', 'chiefAnimationDirector'],
      ['道具设计', 'propDesign'], ['人设', 'characterDesign'], ['人物设定', 'characterDesign'],
      ['官方网站', 'officialWebsite'], ['官网', 'officialWebsite'], ['播放电视台', 'broadcastStation']
    ]);
    const alias = aliases.get(normalized);
    if (alias) return fields.find((field) => field.key === alias) || null;
    return fields.find((field) => field.label.replace(/[：:]/g, '').replace(/\s+/g, '').toLocaleLowerCase() === normalized) || null;
  }

  function applySubjectLeftInfo() {
    const infoBox = document.querySelector('#infobox');
    if (!(infoBox instanceof HTMLElement)) return;
    const items = [...infoBox.children].filter((node) => node instanceof HTMLElement && node.tagName.toLowerCase() === 'li');
    if (!items.length) return;

    const mapped = items.map((node, index) => ({
      node,
      index,
      field: subjectLeftFieldByLabel(subjectInfoLabel(node))
    }));
    for (const entry of mapped) {
      if (!entry.field) continue;
      const key = `subjectLeftHide_${entry.field.key}`;
      if (settings[key]) markHidden(entry.node, `subject-left:${entry.field.key}`);
    }

    const order = Array.isArray(settings.subjectLeftOrder) ? settings.subjectLeftOrder : DEFAULTS.subjectLeftOrder;
    const rank = new Map(order.map((key, index) => [key, index]));
    const pinned = new Set(Array.isArray(settings.subjectLeftPinned) ? settings.subjectLeftPinned : []);
    const desired = [...mapped].sort((a, b) => {
      const keyA = a.field ? `subjectLeftHide_${a.field.key}` : null;
      const keyB = b.field ? `subjectLeftHide_${b.field.key}` : null;
      const pinA = keyA && pinned.has(keyA) ? 0 : 1;
      const pinB = keyB && pinned.has(keyB) ? 0 : 1;
      if (pinA !== pinB) return pinA - pinB;
      const rankA = keyA && rank.has(keyA) ? rank.get(keyA) : Number.MAX_SAFE_INTEGER;
      const rankB = keyB && rank.has(keyB) ? rank.get(keyB) : Number.MAX_SAFE_INTEGER;
      return rankA - rankB || a.index - b.index;
    });

    // Only reorder if enough Bangumi infobox rows are recognized. Unknown rows
    // remain stable at the end; no external/server-side information is changed.
    if (mapped.filter((entry) => entry.field).length < 2) return;
    const currentLis = [...infoBox.children].filter((node) => node instanceof HTMLElement && node.tagName.toLowerCase() === 'li');
    const desiredLis = desired.map((entry) => entry.node);
    if (!currentLis.every((node, index) => node === desiredLis[index])) {
      // The common Bangumi infobox is a list. Only move direct <li> children;
      // if a theme mixes other element types into #infobox, leave its order alone.
      if ([...infoBox.children].every((node) => node instanceof HTMLElement && node.tagName.toLowerCase() === 'li')) {
        const fragment = document.createDocumentFragment();
        desiredLis.forEach((node) => fragment.appendChild(node));
        infoBox.appendChild(fragment);
      }
    }

    const specialUnits = [];
    for (const heading of headingElements()) {
      const key = RULES.subjectSettingForHeading(textOf(heading));
      if (!['hideSubjectCatalogs', 'hideWhoWatching'].includes(key)) continue;
      const section = findSubjectSpecialContainer(heading, key);
      if (section && section !== infoBox && !specialUnits.some((unit) => unit.element === section)) {
        specialUnits.push({ key, element: section });
      }
    }
    if (specialUnits.length === 2) {
      const parent = specialUnits[0].element.parentElement;
      if (parent && parent === specialUnits[1].element.parentElement && parent === infoBox.parentElement && !isLayoutRoot(parent)) {
        const units = [...specialUnits, { key: 'subjectInfoBox', element: infoBox }];
        const unitRank = new Map(order.map((key, index) => [key, index]));
        units.sort((a, b) => {
          const keyA = a.key === 'subjectInfoBox' ? (order[2] || 'subjectInfoBox') : a.key;
          const keyB = b.key === 'subjectInfoBox' ? (order[2] || 'subjectInfoBox') : b.key;
          const pinA = pinned.has(a.key) ? 0 : 1;
          const pinB = pinned.has(b.key) ? 0 : 1;
          if (pinA !== pinB) return pinA - pinB;
          return (unitRank.get(keyA) ?? Number.MAX_SAFE_INTEGER) - (unitRank.get(keyB) ?? Number.MAX_SAFE_INTEGER);
        });
        const desiredElements = units.map((unit) => unit.element);
        const currentElements = [...parent.children].filter((element) => desiredElements.includes(element));
        const alreadyOrdered = currentElements.length === desiredElements.length
          && currentElements.every((element, index) => element === desiredElements[index]);
        if (!alreadyOrdered) {
          // Preserve each module's slot and all unrelated siblings. The order
          // comparison above prevents MutationObserver from re-running a
          // no-op reorder forever after the new order has been applied.
          const original = [...desiredElements].sort((a, b) => {
            if (a === b) return 0;
            return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
          });
          const markers = original.map(() => document.createComment('bgc-left-order'));
          original.forEach((element, index) => parent.replaceChild(markers[index], element));
          desiredElements.forEach((element, index) => parent.replaceChild(element, markers[index]));
        }
      }
    }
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
      const isSpecial = settingKey === 'hideSubjectCatalogs' || settingKey === 'hideWhoWatching';
      const section = isSpecial ? findSubjectSpecialContainer(heading, settingKey) : findSectionContainer(heading);
      if (!section || section === document.body || section === document.documentElement) continue;
      const protectedPersonalControls = isSpecial
        ? (section.matches(PERSONAL_CONTROL_ROOTS) || Boolean(section.querySelector(PERSONAL_CONTROL_ROOTS)))
        : (hasPersonalControls(section) || section.matches(PERSONAL_CONTROL_ROOTS));
      if (protectedPersonalControls) continue;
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
    const context = pageContext();
    updateChannelLayoutClasses(context, Boolean(settings.enabled));
    if (!settings.enabled) {
      filterRunId += 1;
      return;
    }

    applyNavigationHides();
    applyDockHides();
    applyFooterModules();

    if (context.kind === 'home') {
      applyHomeModules();
    } else if (context.kind === 'channelHome') {
      applyChannelModules(context.channel);
      applyChannelHomeFilters(context.channel);
    } else if (context.kind === 'browser') {
      applyChannelCardRatingHides(context.channel);
      void filterChannelCards(context.channel);
    } else if (context.kind === 'subject') {
      applySubjectNavigationHides();
      applyPublicRatingHides();
      applySubjectModules();
      applySubjectLeftInfo();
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
    if (!('footerHideAll' in stored)) migrated.footerHideAll = Boolean(stored.footerHideAbout ?? DEFAULTS.footerHideAll);
    for (const channel of ['anime', 'book', 'music', 'game', 'real']) {
      const modeCategories = RULES.channelSettingKey(channel, 'onlyCategories');
      const modeContent = RULES.channelSettingKey(channel, 'onlyContent');
      if (migrated[modeCategories] && migrated[modeContent]) {
        migrated[modeCategories] = false;
        migrated[modeContent] = false;
      } else if (migrated[modeCategories]) {
        for (const field of RULES.channelHomeFields(channel)) migrated[RULES.channelSettingKey(channel, field)] = true;
      } else if (migrated[modeContent]) {
        for (const field of ['hideClassification', 'hideSource', 'hideType', 'hideTime', 'hideTags']) migrated[RULES.channelSettingKey(channel, field)] = true;
      }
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
