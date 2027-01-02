(() => {
  'use strict';

  const DEFAULTS = globalThis.BangumiCleanDefaults;
  const ENGINE = globalThis.BangumiCleanFilterEngine;
  const RULES = globalThis.BangumiCleanModuleRules;
  const BROWSER_CARD_DATA = globalThis.BangumiCleanBrowserCardData;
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
  let hoverMenuOverlay = null;
  let hoverMenuHideTimer = null;
  let hoverOverlayLeft = 'anime';
  let hoverOverlayRight = 'my';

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
    { key: 'navHidePeople', text: /^人物$/, path: /^\/mono\/?$/ },
    { key: 'navHideRakuen', text: /^超展开$/, path: /^\/rakuen\/?$/ },
    { key: 'navHideGroup', text: /^小组$/, path: /^\/group\/?$/ },
    { key: 'navHideExplore', text: /^探索$/, path: null }
  ];

  function isBangumiHost() {
    return RULES.isSupportedHost(location.hostname);
  }

  if (!isBangumiHost()) return;
  if (document.documentElement) {
    const bootContext = RULES.classifyPath(location.pathname || '/');
    document.documentElement.classList.add('bgc-boot', `bgc-kind-${bootContext.kind.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`);
  }

  function pageContext() {
    return RULES.classifyPath(location.pathname || '/');
  }

  function subjectPageType(context = pageContext()) {
    if (context.kind === 'person') return 'person';
    if (context.kind !== 'subject') return null;

    // Bangumi marks the current top-level media section with .focus. This is
    // more reliable than schema type alone because TV/movie labels overlap
    // between anime and real-life entries in the archived pages.
    const activeLink = document.querySelector('#headerNeue2 #navMenuNeue > li > a.focus[href]');
    if (activeLink) {
      try {
        const activeType = RULES.subjectKindFromNavigationHref(activeLink.getAttribute('href'));
        if (activeType) return activeType;
      } catch { /* Fall through to schema metadata. */ }
    }

    const header = document.querySelector('#headerSubject');
    const schemaType = String(header?.getAttribute('typeof') || '').toLowerCase().replace(/^v:/, '');
    // Bangumi may use v:Movie for both anime and real-life subjects. If the
    // active top-level navigation link is unavailable, do not guess a type
    // and accidentally apply another entity's left-sidebar settings.
    if (schemaType === 'movie') return null;
    return RULES.subjectKindFromSchema(schemaType);
  }

  function subjectLeftSettingKey(type, field) {
    return `subjectLeftHide_${type}_${field}`;
  }

  function subjectSpecialSettingKey(type, special) {
    return `subjectLeftHide_${type}_${special}`;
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
      element.matches('main, #columnA, #columnB, #columnC, #columnHomeA, #columnHomeB, #columnSubjectBrowserA, #columnSubjectBrowserB, #columnSubjectHomeA, #columnCrtA, #columnSubjectHomeB, #columnSubjectInHomeB, #footer, #footerNeue, #headerNeue, #headerNeue2, #header, #menu, #navMenu, .columns, .container, #main');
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

  function homeColumns() {
    return {
      left: document.querySelector('#columnHomeA, #columnA'),
      right: document.querySelector('#columnHomeB, #columnB, #columnRight, .columnB')
    };
  }

  function applyHomeModules() {
    const { right: sidebar } = homeColumns();
    // Do not fall back to document.body here. Bangumi's top navigation also
    // contains links such as “每日放送”; scanning the whole page used to hide
    // the animation hover submenu as if it were a homepage sidebar card.
    if (!(sidebar instanceof HTMLElement)) {
      applyHomeActivityAndPublishing();
      return;
    }

    const cleanPresetKeys = [
      'homeHideActivityFeed', 'homeHidePublishingColumn', 'homeHideOtherActivity',
      ...Object.values(RULES.homeGroups).flat()
    ];
    const cleanPresetActive = cleanPresetKeys.every((key) => Boolean(settings[key]));

    const exactTargets = [
      ['homeHideGroupTopics', '#home_grp_tpc'],
      ['homeHideHotDiscussions', '#home_subject_tpc'],
      ['homeHideSumomoBoard', '#home_announcement'],
      ['homeHideDailyBroadcast', '#home_calendar, #home_daily_broadcast, #homeDailyBroadcast'],
      ['homeHideGadgetGarage', '#home_gadget_garage, #homeGadgetGarage'],
      ['homeHideOfficialClient', '#home_official_client, #homeOfficialClient']
    ];
    for (const [key, selector] of exactTargets) {
      if (!settings[key]) continue;
      sidebar.querySelectorAll(selector).forEach((element) => markHidden(element, `home:${key}:exact`));
    }

    // Text and link matching is confined to the right column. It may refine
    // legacy themes that lack the stable IDs above, but never sees the header.
    const candidateSelector = 'h1, h2, h3, h4, h5, h6, .title, .subtitle, .section_title, .sectionTitle, .sideBlockHeader, .panel-heading, .block-header, a, strong, b';
    for (const rule of RULES.homeRules) {
      if (rule.key === 'homeHideYearbook' || !settings[rule.key]) continue;
      for (const candidate of sidebar.querySelectorAll(candidateSelector)) {
        if (candidate.closest('[data-bgc-hidden="true"]')) continue;
        const label = textOf(candidate);
        const href = candidate instanceof HTMLAnchorElement ? (candidate.getAttribute('href') || '') : '';
        if (!rule.pattern.test(label) && !rule.pattern.test(href)) continue;
        const section = findHomeSidebarModule(candidate, sidebar);
        if (section && section !== sidebar) markHidden(section, `home:${rule.key}:heading`);
      }
    }

    const linkRules = [
      ['homeHideOfficialClient', 'a[href*="itunes.apple.com"], a[href*="apps.apple.com"]'],
      ['homeHideGadgetGarage', 'a[href*="gadget" i]']
    ];
    for (const [key, selector] of linkRules) {
      if (!settings[key]) continue;
      sidebar.querySelectorAll(selector).forEach((anchor) => {
        const section = findHomeSidebarModule(anchor, sidebar);
        if (section && section !== sidebar) markHidden(section, `home:${key}:link`);
      });
    }

    // The community yearbook is an implicit member of the complete clean-home
    // preset. In the archived Bangumi DOM its banner and discussion link are
    // siblings directly under #columnHomeB, not one shared card wrapper.
    if (cleanPresetActive) {
      sidebar.querySelectorAll(
        '#homeWrapped2026, #homeWrapped2026Discussion, ' +
        'a[href*="wrapped.bgmstat.us"], a[href*="community-yearbook" i], a[href*="yearbook" i]'
      ).forEach((element) => markHidden(element, 'home:community-yearbook-clean-mode'));
    }

    // If every configurable right-side module is disabled, remove the whole
    // sidebar wrapper as well, including decorative/unknown leftover shells.
    const rightSideKeys = [...new Set(Object.values(RULES.homeGroups).flat())];
    const allKnownRightSideHidden = rightSideKeys.length > 0 && rightSideKeys.every((key) => Boolean(settings[key]));
    if (allKnownRightSideHidden) markHidden(sidebar, 'home:right-sidebar-clean-mode');

    applyHomeActivityAndPublishing();
  }

  function findPublishColumn() {
    const { left, right } = homeColumns();
    const timelineRoot = document.querySelector('#columnTimelineInnerWrapper');
    // Bangumi's canonical homepage composer has a stable ID. Resolve it first
    // and hide its complete visual wrapper even when a customized layout moves
    // it outside the usual left/right column containers.
    const canonicalForm = document.querySelector('#SayFrom');
    if (canonicalForm instanceof HTMLElement &&
        !canonicalForm.closest('#prgManager, #headerNeue2')) {
      const wrapper = canonicalForm.closest('.TsukkmiBox');
      const target = wrapper instanceof HTMLElement ? wrapper : canonicalForm;
      if (!timelineRoot || timelineRoot.contains(target) || pageContext().kind === 'home') return target;
    }
    const scopes = [timelineRoot, left, right].filter((node) => node instanceof HTMLElement);
    const direct = scopes.flatMap((column) => [...column.querySelectorAll(
      '#homePostForm, #home_post_form, #timelineForm, #timeline_form, #SayFrom, ' +
      '.homePostForm, .timelinePostForm, .statusPostForm, .homeComposer, .home-composer'
    )]);
    const directMatch = direct.find((node) => node instanceof HTMLElement && !node.closest('#prgManager, #home_tml, #headerNeue2'));
    if (directMatch) {
      // The live Bangumi homepage wraps the complete composer (textarea, emoji
      // controls and the “写好了” action) in .TsukkmiBox around #SayFrom.
      // Hide that wrapper, not just the form, so no empty toolbar shell remains.
      const composer = directMatch.closest('.TsukkmiBox');
      return composer instanceof HTMLElement && timelineRoot?.contains(composer) ? composer : directMatch;
    }

    const fields = scopes.flatMap((column) => [...column.querySelectorAll('textarea, [contenteditable="true"], input[placeholder]')]);
    for (const field of fields) {
      const placeholder = `${field.getAttribute('placeholder') || ''} ${field.getAttribute('aria-label') || ''} ${field.getAttribute('data-placeholder') || ''}`;
      // Only accept an explicit publishing composer. A generic textarea can
      // belong to an activity reply and must not cause its parent timeline to
      // disappear when the publishing switch is enabled.
      if (!/说点什么|寫點什麼|写点什么|发表动态|發表動態|发布动态|發布動態|post an update|share a status/i.test(placeholder)) continue;
      const form = field.closest('form');
      if (field.closest('#prgManager, #home_tml, #headerNeue2') ||
          (form && form.closest('#timeline, #tmlContent #timeline, .timeline, .homeTimeline, .home_timeline'))) continue;
      const column = scopes.find((scope) => scope.contains(field));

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
    // Bangumi's timeline JS binds its activity-type navigation to #timelineTabs.
    // Keep this exact selector first; do not search the global header nav.
    const timelineRoot = document.querySelector('#columnTimelineInnerWrapper');
    const exact = timelineRoot?.querySelector('#timelineTabs');
    if (exact instanceof HTMLElement) return exact;
    if (!(timelineRoot instanceof HTMLElement)) return null;

    const scopes = [timelineRoot];
    const selectors = '.idTabs, .tabs, .tab_menu, .tabMenu, [role="tablist"]';
    const candidates = scopes.flatMap((scope) => [...scope.querySelectorAll(selectors)])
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
    // The lower homepage activity stream is populated asynchronously by
    // Bangumi's timeline module. #home_tml is a separate right-hand sidebar
    // (“在刚才”) and must never be treated as the bottom feed.
    const timelineRoot = document.querySelector('#columnTimelineInnerWrapper');
    if (!(timelineRoot instanceof HTMLElement)) return [];

    const exact = timelineRoot.querySelector('#tmlContent');
    if (exact instanceof HTMLElement) return [exact];

    // Conservative fallback: only inspect the official timeline wrapper, and
    // accept a feed-shaped child. Never fall back to #home_tml or document.body.
    const fallback = timelineRoot.querySelector('#timeline, .timeline, .homeTimeline, .home_timeline');
    if (fallback instanceof HTMLElement &&
        !fallback.matches('#timelineTabs, #SayFrom') &&
        !fallback.querySelector('#timelineTabs, #SayFrom')) return [fallback];
    return [];
  }

  function applyHomeActivityAndPublishing() {
    const tabs = findHomeActivityTabs();
    const publishing = findPublishColumn();
    const feeds = findHomeOtherActivity();

    if (settings.homeHideActivityFeed && tabs) markHidden(tabs, 'home:activity-tabs');
    if (settings.homeHidePublishingColumn && publishing) markHidden(publishing, 'home:publishing-column');
    if (settings.homeHideOtherActivity) {
      feeds.forEach((feed) => markHidden(feed, 'home:other-activity'));
    }

    // If all three timeline controls are hidden, remove the timeline wrapper
    // only when the wrapper actually contains the known components. This avoids
    // leaving a blank timeline shell while never swallowing unrelated homepage
    // cards or the header navigation.
    const allBottomCommentsHidden = ['homeHideActivityFeed', 'homeHidePublishingColumn', 'homeHideOtherActivity']
      .every((key) => Boolean(settings[key]));
    const timelineRoot = document.querySelector('#columnTimelineInnerWrapper');
    const allTargetsResolved = tabs instanceof HTMLElement && publishing instanceof HTMLElement &&
      feeds.length > 0 && feeds.every((feed) => feed instanceof HTMLElement);
    const allTargetsInsideTimeline = allTargetsResolved && [tabs, publishing, ...feeds]
      .every((target) => timelineRoot instanceof HTMLElement && timelineRoot.contains(target));
    if (allBottomCommentsHidden && allTargetsInsideTimeline) {
      // Only remove the wrapper after all three intended child modules have
      // been positively found inside it. Do not hide an unrelated timeline
      // shell if Bangumi moves the composer to another region.
      markHidden(timelineRoot, 'home:bottom-comments-all-hidden');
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
    const dockKeys = ['dockHideProfile', 'dockHideNotifications', 'dockHideMail', 'dockHideSettings', 'dockHideTheme', 'dockHideSummon'];
    const dockRoot = document.querySelector('#dock');
    if (dockRoot instanceof HTMLElement && dockKeys.every((key) => Boolean(settings[key]))) {
      markHidden(dockRoot, 'dock:all-items-hidden');
      return;
    }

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
    const leftColumn = document.querySelector('#columnSubjectBrowserA, #columnA, #columnLeft, .columnA');
    const rightColumn = document.querySelector('#columnSubjectBrowserB, #columnB, #columnRight, .columnB');

    // The two channel-home display modes are mutually exclusive. If corrupted
    // or synced settings enable both, leave the page unchanged rather than
    // hiding both columns. This function runs only for direct channel homes.
    if (onlyCategories && !onlyContent && leftColumn && leftColumn !== rightColumn && !leftColumn.contains(rightColumn)) {
      markHidden(leftColumn, `channel-home:${channel}:only-categories`);
    } else if (onlyContent && !onlyCategories && rightColumn && rightColumn !== leftColumn && !rightColumn.contains(leftColumn)) {
      markHidden(rightColumn, `channel-home:${channel}:only-content`);
    }

    const selectorGroups = [
      ['hideFeatured', ['#columnSubjectBrowserA .focus', '#columnSubjectBrowserA .focusList', '#columnSubjectBrowserA .focus_list', '#columnSubjectBrowserA .featured_subjects', '#columnSubjectBrowserA [class*="featured"]', '#columnA .focus', '#columnA .focusList', '#columnA .focus_list', '#columnA .featured_subjects', '#columnA [class*="featured"]']],
      ['hideLogs', ['#columnSubjectBrowserA .blog_list', '#columnSubjectBrowserA .blogList', '#columnSubjectBrowserA .channel_blog_list', '#columnSubjectBrowserA .blogListContainer', '#columnSubjectBrowserA [class*="blogList"]', '#columnA .blog_list', '#columnA .blogList', '#columnA .channel_blog_list', '#columnA .blogListContainer', '#columnA [class*="blogList"]']],
      ['hideFriends', ['#columnSubjectBrowserA .friends', '#columnSubjectBrowserA .friendList', '#columnSubjectBrowserA .friends_recent_subjects', '#columnSubjectBrowserA .friendsRecentSubjects', '#columnSubjectBrowserA [class*="friends"]', '#columnA .friends', '#columnA .friendList', '#columnA .friends_recent_subjects', '#columnA .friendsRecentSubjects', '#columnA [class*="friends"]']],
      ['hideLatest', ['#columnSubjectBrowserA .topic_list', '#columnSubjectBrowserA .discussion_list', '#columnSubjectBrowserA .latest_discussions', '#columnSubjectBrowserA .latestTopics', '#columnSubjectBrowserA [class*="latestDiscussion"]', '#columnA .topic_list', '#columnA .discussion_list', '#columnA .latest_discussions', '#columnA .latestTopics', '#columnA [class*="latestDiscussion"]']]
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
      const isKnownModule = current.matches('.sideBlock, .sideblock, .sideBlockWrapper, .side-block, .sidebar-module, .box, .block, section, .column_box');
      const hasTagLinks = current.querySelector('a[href*="/tag/"], a[href*="/tag?"]');
      // Some Bangumi themes split the tag title and tag cloud into nested
      // wrappers without the legacy sideBlock class. Accept that structure
      // only when tag links are present and this ancestor has no other filter
      // section heading, so neighboring filters are never hidden with it.
      if (!isKnownModule && !hasTagLinks) continue;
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
    const rightColumn = document.querySelector('#columnSubjectBrowserB, #columnB, #columnRight, .columnB');
    if (!(rightColumn instanceof HTMLElement)) return;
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
    // Bangumi's saved pages use absolute profile URLs (https://bangumi.tv/user/<name>),
    // while some live themes use relative URLs. Normalize both before parsing.
    const anchors = document.querySelectorAll(
      '#dock a[href*="/user/"], #headerNeue2 a[href*="/user/"], #headerNeue a[href*="/user/"], ' +
      '#header a[href*="/user/"], a.avatar[href*="/user/"], .userPanel a[href*="/user/"]'
    );
    for (const anchor of anchors) {
      let pathname = '';
      try { pathname = new URL(anchor.getAttribute('href') || '', location.href).pathname; }
      catch { continue; }
      const match = pathname.match(/^\/user\/([\w.-]+)(?:\/|$)/i);
      if (match && !['collections', 'friends', 'groups', 'characters'].includes(match[1].toLowerCase())) return match[1];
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
      if (!rule) continue;
      // The dedicated navigation switches are now authoritative for tabs.
      // Quick module switches update their paired tab key when clicked, but
      // the tab controls can still be customized independently afterward.
      if (!settings[rule.key]) continue;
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

  function subjectLeftFieldByLabel(label, type) {
    const normalized = String(label || '').replace(/[：:]/g, '').replace(/\s+/g, '').toLocaleLowerCase();
    const byType = globalThis.BangumiCleanSubjectLeftFieldsByType || {};
    const fields = byType[type] || [];
    const aliasesByType = {
      anime: new Map([
        ['放送开始', 'startDate'], ['播出开始', 'startDate'], ['放送開始', 'startDate'],
        ['放送星期', 'broadcastDay'], ['播放星期', 'broadcastDay'], ['总作画监督', 'chiefAnimationDirector'],
        ['道具设计', 'propDesign'], ['人设', 'characterDesign'], ['人物设定', 'characterDesign'],
        ['官方网站', 'officialWebsite'], ['官网', 'officialWebsite'], ['播放电视台', 'broadcastStation']
      ]),
      book: new Map([['出版日期', 'releaseDate'], ['发售日期', 'releaseDate'], ['开始日期', 'startDate'], ['结束日期', 'endDate']]),
      music: new Map([['发售日', 'releaseDate'], ['发行日期', 'releaseDate'], ['作曲者', 'composer'], ['作词者', 'lyricist']]),
      game: new Map([['开发商', 'developer'], ['发行商', 'publisher'], ['开发', 'developer'], ['发行', 'publisher']]),
      real: new Map([['上映日期', 'releaseDate'], ['首播', 'startDate'], ['放送开始', 'startDate'], ['制片国家/地区', 'region'], ['国家地区', 'region'], ['平台', 'platform']]),
      person: new Map([['中文名', 'chineseName'], ['日文名', 'aliases']])
    };
    const alias = aliasesByType[type]?.get(normalized);
    if (alias) return fields.find((field) => field.key === alias) || null;
    return fields.find((field) => field.label.replace(/[：:]/g, '').replace(/\s+/g, '').toLocaleLowerCase() === normalized) || null;
  }

  function subjectLeftInfoRoot(type) {
    return type === 'person'
      ? document.querySelector('#columnCrtA')
      : document.querySelector('#columnSubjectHomeA');
  }

  function applySubjectLeftInfo() {
    const type = subjectPageType();
    if (!type) return;
    const root = subjectLeftInfoRoot(type);
    if (!(root instanceof HTMLElement)) return;
    const infoBox = root.querySelector('#infobox');
    if (!(infoBox instanceof HTMLElement)) return;
    const items = [...infoBox.children].filter((node) => node instanceof HTMLElement && node.tagName.toLowerCase() === 'li');
    if (!items.length) return;

    const mapped = items.map((node, index) => ({
      node,
      index,
      field: subjectLeftFieldByLabel(subjectInfoLabel(node), type)
    }));
    const orderKey = `subjectLeftOrder_${type}`;
    const pinnedKey = `subjectLeftPinned_${type}`;
    const order = Array.isArray(settings[orderKey]) ? settings[orderKey] : DEFAULTS[orderKey];
    const rank = new Map((Array.isArray(order) ? order : []).map((key, index) => [key, index]));
    const pinned = new Set(Array.isArray(settings[pinnedKey]) ? settings[pinnedKey] : []);

    for (const entry of mapped) {
      if (!entry.field) continue;
      const key = subjectLeftSettingKey(type, entry.field.key);
      if (settings[key]) markHidden(entry.node, `subject-left:${type}:${entry.field.key}`);
    }

    const desired = [...mapped].sort((a, b) => {
      const keyA = a.field ? subjectLeftSettingKey(type, a.field.key) : null;
      const keyB = b.field ? subjectLeftSettingKey(type, b.field.key) : null;
      const pinA = keyA && pinned.has(keyA) ? 0 : 1;
      const pinB = keyB && pinned.has(keyB) ? 0 : 1;
      if (pinA !== pinB) return pinA - pinB;
      const rankA = keyA && rank.has(keyA) ? rank.get(keyA) : Number.MAX_SAFE_INTEGER;
      const rankB = keyB && rank.has(keyB) ? rank.get(keyB) : Number.MAX_SAFE_INTEGER;
      return rankA - rankB || a.index - b.index;
    });

    // Unknown rows stay in the infobox and retain their relative order at the
    // end. Reorder only if the page has enough positively identified fields.
    if (mapped.filter((entry) => entry.field).length >= 2 &&
        [...infoBox.children].every((node) => node instanceof HTMLElement && node.tagName.toLowerCase() === 'li')) {
      const desiredLis = desired.map((entry) => entry.node);
      const currentLis = [...infoBox.children];
      if (!currentLis.every((node, index) => node === desiredLis[index])) {
        const fragment = document.createDocumentFragment();
        desiredLis.forEach((node) => fragment.appendChild(node));
        infoBox.appendChild(fragment);
      }
    }

    // Bangumi's actual archived structure uses three direct sibling modules:
    // metadata, recommendation and collection/watchers. The person page uses
    // #crtPanelCollect; media pages use #subjectPanelCollect. Only these three
    // direct children are eligible for ordering, preserving all other siblings.
    const infoUnit = type === 'person'
      ? root.querySelector(':scope > .infobox')
      : root.querySelector(':scope > #bangumiInfo');
    const recommendation = root.querySelector(':scope > #subjectPanelIndex');
    const who = type === 'person'
      ? root.querySelector(':scope > #crtPanelCollect')
      : root.querySelector(':scope > #subjectPanelCollect');
    const specialUnits = [
      { key: subjectSpecialSettingKey(type, 'recommendation'), element: recommendation },
      { key: subjectSpecialSettingKey(type, 'whoWatching'), element: who }
    ];
    for (const unit of specialUnits) {
      if (unit.element instanceof HTMLElement && settings[unit.key]) markHidden(unit.element, `subject-left:${type}:${unit.key}`);
    }

    const movable = [
      { key: subjectLeftSettingKey(type, mapped.find((entry) => entry.field)?.field?.key || 'information'), element: infoUnit },
      ...specialUnits
    ].filter((unit) => unit.element instanceof HTMLElement && unit.element.parentElement === root);
    if (movable.length < 2) return;
    const desiredUnits = [...movable].sort((a, b) => {
      const pinA = pinned.has(a.key) ? 0 : 1;
      const pinB = pinned.has(b.key) ? 0 : 1;
      if (pinA !== pinB) return pinA - pinB;
      return (rank.get(a.key) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.key) ?? Number.MAX_SAFE_INTEGER);
    });
    const original = [...movable].sort((a, b) => {
      if (a.element === b.element) return 0;
      return a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    const currentOrder = [...root.children].filter((child) => original.some((unit) => unit.element === child));
    if (currentOrder.length === desiredUnits.length && currentOrder.every((node, index) => node === desiredUnits[index].element)) return;
    const markers = original.map(() => document.createComment('bgc-subject-left-order'));
    original.forEach((unit, index) => root.replaceChild(markers[index], unit.element));
    desiredUnits.forEach((unit, index) => root.replaceChild(unit.element, markers[index]));
  }

  function applySubjectModules() {
    const root = document.querySelector('#columnSubjectHomeB');
    const headingRules = [
      { key: 'hideComments', heading: /^(吐槽箱|吐槽区|吐槽列表)$/ },
      { key: 'hideDiscussion', heading: /^(讨论版|讨论区|討論版|討論區)$/ },
      { key: 'hideReviews', heading: /^(评论|評論|评论区|評論區|长评|長評)$/ }
    ];

    // Real archived subject pages place each module title and its content in
    // one .subject_section. Hiding only #comment_box / .topic_list / #entry_list
    // leaves the title and action button behind; resolve the complete section.
    if (root instanceof HTMLElement) {
      for (const heading of root.querySelectorAll('.subject_section > h2.subtitle, .subject_section > h2')) {
        const label = textOf(heading).replace(/[（(]\s*\d+\s*[）)]$/, '').trim();
        const rule = headingRules.find((item) => item.heading.test(label));
        if (!rule || !settings[rule.key]) continue;
        const section = heading.closest('.subject_section');
        if (section instanceof HTMLElement && section.parentElement === root) {
          markHidden(section, `subject:${rule.key}:whole-section`);
        }
      }
    }

    // Narrow fallbacks cover alternate themes without broad text-based parent
    // hiding. The exact archived .subject_section path above wins on Bangumi.
    for (const [category, selectors] of Object.entries(SUBJECT_MODULE_SELECTORS)) {
      const settingKey = category === 'comments' ? 'hideComments'
        : category === 'discussion' ? 'hideDiscussion' : 'hideReviews';
      if (!settings[settingKey]) continue;
      const fallbackSelectors = selectors.filter((selector) => selector !== '#comment_box' && selector !== '.topic_list' && selector !== '#entry_list');
      markBySelectors(settingKey, fallbackSelectors, `subject:${category}:fallback`);
    }

    // Recommendation and who-reads/watches/listens/plays are managed by the
    // per-entity left-sidebar settings, not by the global community switches.
  }

  function applySubjectShareHide() {
    if (!settings.hideShare) return;
    document.querySelectorAll('#panelInterestWrapper .shareBtn').forEach((element) => {
      if (element instanceof HTMLElement) markHidden(element, 'subject:share');
    });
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

  function findTopNavigationItem(menuKey) {
    const root = document.querySelector('#headerNeue2 #navMenuNeue');
    if (!(root instanceof HTMLElement)) return null;
    const paths = { anime: '/anime', book: '/book', music: '/music', game: '/game', real: '/real', people: '/mono', group: '/group', explore: '/rakuen' };
    if (menuKey === 'my') return document.querySelector('#headerNeue2 #badgeUserPanel');
    const target = paths[menuKey];
    if (!target) return null;
    const li = [...root.querySelectorAll(':scope > li')].find((candidate) => {
      const anchor = candidate.querySelector(':scope > a[href]');
      if (!anchor) return false;
      if (menuKey === 'explore' && /探索/.test(textOf(anchor))) return true;
      try { return new URL(anchor.getAttribute('href'), location.origin).pathname.replace(/\/$/, '') === target; }
      catch { return false; }
    });
    return li?.querySelector(':scope > ul') || null;
  }

  function hoverEntryMatches(anchor, entry) {
    if (!(anchor instanceof HTMLAnchorElement)) return false;
    if (entry.selector && anchor.matches(entry.selector)) return true;
    let url;
    try { url = new URL(anchor.getAttribute('href') || '', location.href); } catch { return false; }
    if (entry.hostname && !(new RegExp(entry.hostname, 'i')).test(url.hostname)) return false;
    if (!new RegExp(entry.path, 'i').test(url.pathname)) return false;
    if (entry.search === 'sort=trends' && url.searchParams.get('sort') !== 'trends') return false;
    if (entry.search === '' && url.searchParams.get('sort') === 'trends') return false;
    return true;
  }

  function hoverMenuSettingKey(menuKey, itemKey) {
    return `hoverMenuHide_${menuKey}_${itemKey}`;
  }

  function renderHoverOverlayColumn(target, menuKey) {
    const menu = globalThis.BangumiCleanHoverMenuRules?.menus?.[menuKey];
    if (!menu) return;
    target.replaceChildren();
    for (const section of menu.sections) {
      const group = document.createElement('section');
      group.className = 'bgc-hover-group';
      if (section.title && section.title !== '单独入口') {
        const heading = document.createElement('div');
        heading.className = 'bgc-hover-group-title';
        heading.textContent = section.title;
        group.append(heading);
      }
      if (section.mode === 'single') {
        for (const entry of section.items) {
          const key = hoverMenuSettingKey(menuKey, entry.key);
          const row = document.createElement('button');
          row.type = 'button';
          row.className = `bgc-hover-switch${settings[key] ? ' active' : ''}`;
          row.dataset.hoverSetting = key;
          row.setAttribute('aria-pressed', String(Boolean(settings[key])));
          const icon = document.createElement('span');
          icon.className = 'bgc-hover-icon';
          icon.textContent = '›';
          icon.setAttribute('aria-hidden', 'true');
          const label = document.createElement('span');
          label.className = 'bgc-hover-label';
          label.textContent = entry.label;
          const sw = document.createElement('span');
          sw.className = 'bgc-hover-switch-track';
          sw.setAttribute('aria-hidden', 'true');
          row.append(icon, label, sw);
          group.append(row);
        }
      } else {
        const chips = document.createElement('div');
        chips.className = 'bgc-hover-chips';
        for (const entry of section.items) {
          const key = hoverMenuSettingKey(menuKey, entry.key);
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = `bgc-hover-chip${settings[key] ? ' active' : ''}`;
          chip.dataset.hoverSetting = key;
          chip.setAttribute('aria-pressed', String(Boolean(settings[key])));
          chip.textContent = entry.label;
          chips.append(chip);
        }
        group.append(chips);
      }
      target.append(group);
    }
  }

  function renderHoverMenuOverlay() {
    if (!(hoverMenuOverlay instanceof HTMLElement)) return;
    const leftSelect = hoverMenuOverlay.querySelector('[data-hover-side="left"]');
    const rightSelect = hoverMenuOverlay.querySelector('[data-hover-side="right"]');
    if (leftSelect) leftSelect.value = hoverOverlayLeft;
    if (rightSelect) rightSelect.value = hoverOverlayRight;
    renderHoverOverlayColumn(hoverMenuOverlay.querySelector('.bgc-hover-left-content'), hoverOverlayLeft);
    renderHoverOverlayColumn(hoverMenuOverlay.querySelector('.bgc-hover-right-content'), hoverOverlayRight);
  }

  function positionHoverMenuOverlay() {
    if (!(hoverMenuOverlay instanceof HTMLElement)) return;
    const header = document.querySelector('#headerNeue2');
    if (!(header instanceof HTMLElement)) return;
    const rect = header.getBoundingClientRect();
    const width = Math.min(860, Math.max(320, window.innerWidth - 20));
    hoverMenuOverlay.style.width = `${width}px`;
    hoverMenuOverlay.style.left = `${Math.max(10, (window.innerWidth - width) / 2)}px`;
    hoverMenuOverlay.style.top = `${Math.max(0, rect.bottom + 2)}px`;
  }

  function showHoverMenuOverlay() {
    if (!(hoverMenuOverlay instanceof HTMLElement)) return;
    clearTimeout(hoverMenuHideTimer);
    positionHoverMenuOverlay();
    hoverMenuOverlay.hidden = false;
  }

  function scheduleHideHoverMenuOverlay() {
    clearTimeout(hoverMenuHideTimer);
    hoverMenuHideTimer = setTimeout(() => {
      if (!(hoverMenuOverlay instanceof HTMLElement)) return;
      if (hoverMenuOverlay.matches(':hover')) return;
      const nav = document.querySelector('#headerNeue2 #navMenuNeue');
      const avatar = document.querySelector('#headerNeue2 .idBadgerNeue');
      if (nav?.matches(':hover') || avatar?.matches(':hover')) return;
      hoverMenuOverlay.hidden = true;
    }, 280);
  }

  function ensureHoverMenuOverlay() {
    if (hoverMenuOverlay?.isConnected) return;
    const nav = document.querySelector('#headerNeue2 #navMenuNeue');
    const avatar = document.querySelector('#headerNeue2 .idBadgerNeue');
    if (!(nav instanceof HTMLElement)) return;
    const panel = document.createElement('div');
    panel.className = 'bgc-hover-overlay';
    panel.hidden = true;
    panel.setAttribute('aria-label', 'Bangumi 顶部悬停菜单屏蔽设置');

    const makeColumn = (side, title, options, selected) => {
      const column = document.createElement('section');
      column.className = 'bgc-hover-panel';
      const heading = document.createElement('div');
      heading.className = 'bgc-hover-panel-heading';
      const name = document.createElement('strong');
      name.textContent = title;
      const select = document.createElement('select');
      select.dataset.hoverSide = side;
      select.setAttribute('aria-label', `选择${title}`);
      for (const [value, label] of options) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        select.append(option);
      }
      select.value = selected;
      heading.append(name, select);
      const content = document.createElement('div');
      content.className = side === 'left' ? 'bgc-hover-panel-content bgc-hover-left-content' : 'bgc-hover-panel-content bgc-hover-right-content';
      column.append(heading, content);
      return column;
    };

    panel.append(
      makeColumn('left', '导航菜单', [['anime', '动画'], ['book', '书籍'], ['music', '音乐'], ['game', '游戏'], ['real', '三次元']], hoverOverlayLeft),
      makeColumn('right', '其他菜单', [['my', '我的'], ['people', '人物'], ['group', '小组'], ['explore', '探索']], hoverOverlayRight)
    );
    panel.addEventListener('mouseenter', () => clearTimeout(hoverMenuHideTimer));
    panel.addEventListener('mouseleave', scheduleHideHoverMenuOverlay);
    panel.addEventListener('click', (event) => {
      const button = event.target.closest('[data-hover-setting]');
      if (!button || button.disabled) return;
      const key = button.dataset.hoverSetting;
      const next = !Boolean(settings[key]);
      settings[key] = next;
      renderHoverMenuOverlay();
      chrome.storage.sync.set({ [key]: next }).catch(() => {});
    });
    panel.addEventListener('change', (event) => {
      const select = event.target.closest('select[data-hover-side]');
      if (!select) return;
      if (select.dataset.hoverSide === 'left') {
        hoverOverlayLeft = select.value;
        settings.hoverMenuLeftSelection = hoverOverlayLeft;
        chrome.storage.sync.set({ hoverMenuLeftSelection: hoverOverlayLeft }).catch(() => {});
      } else {
        hoverOverlayRight = select.value;
        settings.hoverMenuRightSelection = hoverOverlayRight;
        chrome.storage.sync.set({ hoverMenuRightSelection: hoverOverlayRight }).catch(() => {});
      }
      renderHoverMenuOverlay();
    });
    document.body.append(panel);
    hoverMenuOverlay = panel;
    renderHoverMenuOverlay();
    nav.addEventListener('mouseenter', showHoverMenuOverlay);
    nav.addEventListener('mouseleave', scheduleHideHoverMenuOverlay);
    avatar?.addEventListener('mouseenter', showHoverMenuOverlay);
    avatar?.addEventListener('mouseleave', scheduleHideHoverMenuOverlay);
    window.addEventListener('resize', positionHoverMenuOverlay, { passive: true });
    window.addEventListener('scroll', () => {
      if (hoverMenuOverlay && !hoverMenuOverlay.hidden) positionHoverMenuOverlay();
    }, { passive: true });
  }

  function applyHoverMenuHides() {
    ensureHoverMenuOverlay();
    const definitions = globalThis.BangumiCleanHoverMenuRules?.menus;
    if (!definitions) return;
    for (const [menuKey, menu] of Object.entries(definitions)) {
      const root = findTopNavigationItem(menuKey);
      if (!(root instanceof HTMLElement)) continue;
      for (const section of menu.sections) {
        for (const entry of section.items) {
          const settingKey = `hoverMenuHide_${menuKey}_${entry.key}`;
          if (!settings[settingKey]) continue;
          const anchors = [...root.querySelectorAll('a[href]')].filter((anchor) => hoverEntryMatches(anchor, entry));
          for (const anchor of anchors) {
            if (section.mode === 'single') {
              const row = anchor.closest('li');
              if (row instanceof HTMLElement && root.contains(row)) markHidden(row, `hover-menu:${settingKey}`);
            } else {
              markHidden(anchor, `hover-menu:${settingKey}`);
            }
          }
        }
        if (section.mode === 'group') {
          const matchedAnchors = section.items.flatMap((entry) => [...root.querySelectorAll('a[href]')].filter((anchor) => hoverEntryMatches(anchor, entry)));
          const rows = new Set(matchedAnchors.map((anchor) => anchor.closest('li')).filter((row) => row instanceof HTMLElement));
          for (const row of rows) {
            const rowAnchors = [...row.querySelectorAll('a[href]')];
            if (rowAnchors.length && rowAnchors.every((anchor) => anchor.dataset.bgcHidden === 'true')) {
              markHidden(row, `hover-menu:${menuKey}:empty-group`);
            }
          }
        }
      }
    }
  }

  function applyNavigationHides() {
    applyHoverMenuHides();
    const navRoot = document.querySelector('#headerNeue2 #navMenuNeue');
    if (navRoot instanceof HTMLElement) {
      // Match only the top-level anchors. Child submenu links must not resolve
      // to their parent's setting, otherwise a category's hover menu can vanish.
      navRoot.querySelectorAll(':scope > li > a[href]').forEach((anchor) => {
        let url;
        try { url = new URL(anchor.getAttribute('href') || '', location.origin); } catch { return; }
        const path = url.pathname;
        const label = textOf(anchor).replace(/[›»>]+$/, '').trim();
        const rule = NAV_ITEMS.find((item) => item.path?.test(path) || item.text.test(label));
        if (!rule || !settings[rule.key]) return;
        const item = anchor.closest(':scope > li') || anchor.parentElement;
        if (item instanceof HTMLElement && item.parentElement === navRoot) {
          markHidden(item, `nav:${rule.key}`);
        }
      });
    }

    if (settings.navHideSearch) {
      const searchNodes = document.querySelectorAll('#headerNeue2 #headerSearchWrapper, #headerNeue2 label.search-menu-compact');
      searchNodes.forEach((search) => { if (search instanceof HTMLElement) markHidden(search, 'nav:search'); });
    }
    if (settings.navHideProfile) {
      // The actual Bangumi header avatar is inside .idBadgerNeue. Hide only
      // its avatar link, not the complete account menu or the Dock profile.
      const avatar = document.querySelector('#headerNeue2 .idBadgerNeue > a.avatar[href*="/user/"]');
      if (avatar instanceof HTMLElement) markHidden(avatar, 'nav:profile');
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
    // The unfiltered Bangumi snapshots show the canonical listing as
    // #browserItemList > li.item. Prefer it exclusively so sidebar links,
    // recommendation widgets and duplicate subject links cannot be counted
    // as listing cards. Alternate roots are used only on older page templates.
    const exactList = document.querySelector('#browserItemList');
    const browserRoots = exactList
      ? [exactList]
      : [...document.querySelectorAll('#browserItemListA, #browserList, #columnSubjectBrowserA')];
    const anchors = new Set();
    browserRoots.forEach((root) => root.querySelectorAll('li.item a[href*="/subject/"], a.subjectCover[href*="/subject/"], a[href*="/subject/"]').forEach((anchor) => anchors.add(anchor)));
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

  function parseRatingFromBrowserCard(card) {
    const rateInfo = card.querySelector('.rateInfo, .rate_info, .ratingInfo, .rating_info');
    if (!(rateInfo instanceof HTMLElement)) return null;
    const scoreNode = rateInfo.querySelector('small.fade, [data-score], .fade');
    const voteNode = rateInfo.querySelector('.tip_j');
    const rating = BROWSER_CARD_DATA.parseRating(
      scoreNode?.getAttribute('data-score') || textOf(scoreNode),
      textOf(voteNode || rateInfo)
    );
    if (!rating) return null;
    return {
      id: subjectIdFromHref(card.querySelector('a[href*="/subject/"]')?.getAttribute('href')),
      rating
    };
  }

  function parseCollectionStatusFromBrowserCard(card, channel) {
    const block = card.querySelector('.collectBlock[data-subject-id], .collectBlock[id^="collectBlock_"]');
    if (!(block instanceof HTMLElement)) return { known: false, status: null };

    // An uncollected card has the official collect dropdown; it is known not to
    // match any existing personal collection state and should not need an API call.
    if (block.querySelector('.collectMenu')) return { known: true, status: null };

    const statusLink = block.querySelector('.collectModify a.thickbox.l, .collectModify a[href*="/update/"]');
    return BROWSER_CARD_DATA.parseCollectionStatus(textOf(statusLink), RULES.channels[channel]?.statusLabels || []);
  }

  function applyBrowserCardFilterState(cardSet, { minScore, minRatingCount, statusTypes, statusFilterEnabled, statusIds, fallbackMeta }) {
    for (const card of cardSet) {
      const rating = parseRatingFromBrowserCard(card) || fallbackMeta || null;
      const hideByThreshold = Boolean((minScore > 0 || minRatingCount > 0) && rating &&
        ENGINE.shouldHideSubject(rating, { minScore, minRatingCount }));
      const localStatus = parseCollectionStatusFromBrowserCard(card, card.dataset.bgcChannel || 'anime');
      const hideByLocalStatus = statusFilterEnabled && localStatus.known && localStatus.status && statusTypes.includes(Number(localStatus.status));
      const hideByApiStatus = statusFilterEnabled && !localStatus.known && statusIds instanceof Set &&
        statusIds.has(Number(card.dataset.subjectId || subjectIdFromHref(card.querySelector('a[href*="/subject/"]')?.getAttribute('href'))));
      const reasons = [];
      if (hideByThreshold) reasons.push('rating-threshold');
      if (hideByLocalStatus || hideByApiStatus) reasons.push('user-status-filter');
      if (reasons.length) {
        card.dataset.bgcHidden = 'true';
        card.dataset.bgcReason = reasons.join(' ');
      } else if (card.dataset.bgcReason?.split(/\s+/).some((reason) => ['rating-threshold', 'user-status-filter'].includes(reason))) {
        card.removeAttribute('data-bgc-hidden');
        card.removeAttribute('data-bgc-reason');
      }
    }
  }

  function clearBrowserCardFilters() {
    document.querySelectorAll('[data-bgc-reason]').forEach((element) => {
      const reasons = String(element.dataset.bgcReason || '').split(/\s+/).filter(Boolean);
      const remaining = reasons.filter((reason) => !['rating-threshold', 'user-status-filter'].includes(reason));
      if (remaining.length) element.dataset.bgcReason = remaining.join(' ');
      else if (reasons.some((reason) => ['rating-threshold', 'user-status-filter'].includes(reason))) {
        element.removeAttribute('data-bgc-hidden');
        element.removeAttribute('data-bgc-reason');
      }
    });
  }

  function filterChannelCards(channel) {
    const minScore = Number(settings[RULES.channelSettingKey(channel, 'minScore')]) || 0;
    const minRatingCount = Number(settings[RULES.channelSettingKey(channel, 'minRatingCount')]) || 0;
    const selectedStatuses = settings[RULES.channelSettingKey(channel, 'excludeStatuses')];
    const statusTypes = Array.isArray(selectedStatuses) ? selectedStatuses.map(Number).filter((value) => value >= 1 && value <= 5) : [];
    const statusEnabledKey = RULES.statusFilterEnabledKey(channel);
    const statusFilterEnabled = settings[statusEnabledKey] !== false && statusTypes.length > 0;
    const thresholdActive = minScore > 0 || minRatingCount > 0;
    const statusFilterActive = statusFilterEnabled;

    if (!settings.enabled || pageContext().kind !== 'browser' || pageContext().channel !== channel || (!thresholdActive && !statusFilterActive)) {
      filterRunId += 1;
      clearBrowserCardFilters();
      return;
    }

    const runId = ++filterRunId;
    const cards = getSubjectCards();
    const entries = [...cards.entries()];
    const unresolvedMeta = [];
    const unresolvedStatus = [];

    // First pass is fully synchronous and reads the exact information Bangumi
    // already rendered in each card. No API request is allowed to delay this pass.
    for (const [id, cardSet] of entries) {
      for (const card of cardSet) {
        card.dataset.subjectId = String(id);
        card.dataset.bgcChannel = channel;
      }
      const firstCard = cardSet.values().next().value;
      const localMeta = firstCard ? parseRatingFromBrowserCard(firstCard) : null;
      const localStatus = firstCard ? parseCollectionStatusFromBrowserCard(firstCard, channel) : { known: false, status: null };
      if (thresholdActive && !localMeta) unresolvedMeta.push([id, cardSet]);
      if (statusFilterActive && !localStatus.known) unresolvedStatus.push([id, cardSet]);
      applyBrowserCardFilterState(cardSet, {
        minScore, minRatingCount, statusTypes, statusFilterEnabled,
        statusIds: null, fallbackMeta: localMeta
      });
    }

    // API is only a fallback for cards whose saved HTML/live DOM lacks rating
    // or collection markers. It never blocks the synchronous local filtering.
    const fallbackJobs = [];
    if (thresholdActive && unresolvedMeta.length) {
      fallbackJobs.push(Promise.all(unresolvedMeta.map(([id]) => requestSubjectMeta(id).then((meta) => [id, meta]))).then((results) => {
        if (runId !== filterRunId || !settings.enabled || pageContext().kind !== 'browser' || pageContext().channel !== channel) return;
        const fetched = new Map(results);
        for (const [id, cardSet] of unresolvedMeta) {
          const local = cardSet.values().next().value ? parseRatingFromBrowserCard(cardSet.values().next().value) : null;
          applyBrowserCardFilterState(cardSet, {
            minScore, minRatingCount, statusTypes, statusFilterEnabled,
            statusIds: null, fallbackMeta: local || fetched.get(id)
          });
        }
      }));
    }
    if (statusFilterActive && unresolvedStatus.length) {
      fallbackJobs.push(requestUserStatusIds(channel, statusTypes).then((statusIds) => {
        if (runId !== filterRunId || !settings.enabled || pageContext().kind !== 'browser' || pageContext().channel !== channel || !(statusIds instanceof Set)) return;
        for (const [, cardSet] of unresolvedStatus) {
          applyBrowserCardFilterState(cardSet, {
            minScore, minRatingCount, statusTypes, statusFilterEnabled,
            statusIds, fallbackMeta: null
          });
        }
      }));
    }
    if (fallbackJobs.length) void Promise.allSettled(fallbackJobs);
  }

  function applySettings(resetOwnedMarks = false) {
    if (!isBangumiHost()) return;
    if (resetOwnedMarks) clearOwnedMarks();
    const context = pageContext();
    updateChannelLayoutClasses(context, Boolean(settings.enabled));
    if (!settings.enabled) {
      filterRunId += 1;
      if (hoverMenuOverlay) hoverMenuOverlay.hidden = true;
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
      applySubjectShareHide();
      applySubjectLeftInfo();
    } else if (context.kind === 'person') {
      applySubjectLeftInfo();
    } else {
      filterRunId += 1;
      clearBrowserCardFilters();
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
    document.documentElement?.classList.remove('bgc-boot', 'bgc-kind-home', 'bgc-kind-browser', 'bgc-kind-channel-home', 'bgc-kind-subject', 'bgc-kind-person', 'bgc-kind-other');
  }

  function migrateLegacySettings(stored) {
    const migrated = globalThis.BangumiCleanMigrateSettings?.migrateStoredSettings(stored) || { ...DEFAULTS, ...stored };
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
      if (stored?.subjectQuickTabSyncMigrated !== true && settings.subjectQuickTabSyncMigrated === true) {
        await chrome.storage.sync.set({
          subjectTabHideComments: settings.subjectTabHideComments,
          subjectTabHideReviews: settings.subjectTabHideReviews,
          subjectTabHideDiscussion: settings.subjectTabHideDiscussion,
          subjectQuickTabSyncMigrated: true
        });
      }
    } catch {
      settings = { ...DEFAULTS };
    }
    hoverOverlayLeft = ['anime', 'book', 'music', 'game', 'real'].includes(settings.hoverMenuLeftSelection) ? settings.hoverMenuLeftSelection : 'anime';
    hoverOverlayRight = ['my', 'people', 'group', 'explore'].includes(settings.hoverMenuRightSelection) ? settings.hoverMenuRightSelection : 'my';
    settingsLoaded = true;
    queueScan(true);
    releaseBootIfReady();
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'sync') return;
    for (const [key, change] of Object.entries(changes)) settings[key] = change.newValue;
    if (Object.keys(changes).some((key) => key.startsWith('hoverMenuHide_') || key.startsWith('hoverMenu') && key.endsWith('Selection'))) {
      hoverOverlayLeft = settings.hoverMenuLeftSelection || 'anime';
      hoverOverlayRight = settings.hoverMenuRightSelection || 'my';
      renderHoverMenuOverlay();
    }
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
