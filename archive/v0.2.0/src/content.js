(() => {
  'use strict';

  const DEFAULTS = globalThis.BangumiCleanDefaults;
  const ENGINE = globalThis.BangumiCleanFilterEngine;
  const RULES = globalThis.BangumiCleanModuleRules;
  const subjectMetaCache = new Map();
  const pendingMetaRequests = new Map();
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
    '#interest_segs .rating_chart', '#interest_segs .ratingDistribution',
    '#interest_segs .rating_distribution', '#interest_segs .scoreChart',
    '#interest_segs .score_chart', '#subjectPanelCollectBox .horizontalChart',
    '#subjectPanelCollectBox .ratingChart', '#subjectPanelCollectBox .rating_chart',
    '#subjectPanelCollectBox .ratingDistribution', '#subjectPanelCollectBox .rating_distribution'
  ];

  const SUBJECT_MODULE_SELECTORS = {
    comments: ['#comment_list', '#commentList', '.comment_list', '.commentList', '#comment_box', '.subject_comment', '.subject_comments', '#subject_comments', '.subjectCommentList'],
    discussion: ['#topic_list', '#topicList', '.topic_list', '.topicList', '#discussion', '.discussion_list', '.subject_discussion', '#board', '.board_list', '#subject_board', '.subject_board'],
    reviews: ['#review_list', '#reviews', '.review_list', '.reviewList', '.subject_review', '.long_review', '.blog_list', '#subject_reviews', '.reviewListContainer'],
    recommendations: ['#recommendations', '.recommendations', '.subject_related', '.related_subjects', '.subject_recommend', '#subject_recommendations']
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
      : RULES.detectChannelType(path) ? 'channel'
        : /^\/subject\/\d+(?:\/|$)/.test(path) ? 'subject' : 'other';
    document.documentElement.classList.add('bgc-boot', `bgc-kind-${bootKind}`);
  }

  function pageContext() {
    const path = location.pathname || '/';
    if (/^\/$/.test(path)) return { kind: 'home', channel: null };
    const channel = RULES.detectChannelType(path);
    if (channel) return { kind: 'channel', channel };
    if (/^\/subject\/\d+(?:\/|$)/.test(path)) return { kind: 'subject', channel: null };
    return { kind: 'other', channel: null };
  }

  function textOf(element) {
    return RULES.normalizeHeading(element?.innerText || element?.textContent || '');
  }

  function isLayoutRoot(element) {
    return !element || element === document.body || element === document.documentElement ||
      element.matches('main, #columnA, #columnB, #columnC, #footer, #headerNeue, #headerNeue2, #header, #menu, #navMenu, .columns, .container');
  }

  function findSectionContainer(heading) {
    let current = heading?.parentElement || null;
    let fallback = null;
    for (let depth = 0; current && depth < 8; depth += 1, current = current.parentElement) {
      if (isLayoutRoot(current)) break;
      if (current.matches('section, .sideBlock, .subject_section, .subjectSection, .module, .homeBox, .box, .block, .subBlock, .panel, .browserList, .clearit')) {
        return current;
      }
      const textLength = (current.innerText || current.textContent || '').trim().length;
      const headingCount = current.querySelectorAll('h1, h2, h3, h4, .subtitle, .section_title, .sideBlockHeader').length;
      if (!fallback && current.children.length >= 2 && textLength >= 50 && textLength <= 12000 && headingCount <= 1) {
        fallback = current;
      }
    }
    return fallback;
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

  function markBySelectors(settingKey, selectors, reason) {
    if (!settings[settingKey]) return;
    for (const selector of selectors) {
      try {
        document.querySelectorAll(selector).forEach((element) => markHidden(element, reason));
      } catch {
        // A stale selector must not interrupt filtering of other modules.
      }
    }
  }

  function headingElements() {
    return document.querySelectorAll('h1, h2, h3, h4, .subtitle, .section_title, .sideBlockHeader, #columnB .title');
  }

  function applyHomeModules() {
    for (const heading of headingElements()) {
      const key = RULES.homeSettingForHeading(textOf(heading));
      if (key && settings[key]) {
        const section = findSectionContainer(heading);
        if (section) markHidden(section, `home:${key}`);
      }
    }

    if (settings.homeHideOtherSidebar) {
      document.querySelectorAll('#columnB .sideBlock, #columnB .sideblock, #columnB .sidebar-module').forEach((section) => {
        if (section instanceof HTMLElement) markHidden(section, 'home:other-sidebar');
      });
    }

    if (settings.homeHideActivityFeed) {
      const tabCandidates = document.querySelectorAll('#columnA .idTabs, #columnA .tabs, #columnA .tab_menu, #columnA nav, #columnA ul');
      tabCandidates.forEach((tabs) => {
        const label = textOf(tabs);
        if (!/(动态|動態)/.test(label) || !/(吐槽|收藏)/.test(label) || !/(进度|進度)/.test(label) || !/日志|日誌/.test(label)) return;
        const section = findSectionContainer(tabs);
        if (section) markHidden(section, 'home:activity-feed');
      });
      markBySelectors('homeHideActivityFeed', ['#home_activity', '#homeActivity', '#timeline_home', '.home_timeline', '#home .timeline'], 'home:activity-feed');
    }
  }

  function applyFooterModules() {
    const footerRoot = document.querySelector('#footer, footer, .siteFooter, #footerNeue');
    if (!footerRoot) return;

    const headings = footerRoot.querySelectorAll('h1, h2, h3, h4, .title, .subtitle, strong, b');
    for (const heading of headings) {
      const key = RULES.footerSettingForHeading(textOf(heading));
      if (!key || !settings[key]) continue;
      let section = heading.closest('.col, .column, .footer_column, .footerColumn, .footer-section, section, li');
      if (!section || section === footerRoot) section = findSectionContainer(heading);
      if (section && footerRoot.contains(section)) markHidden(section, `footer:${key}`);
    }
  }

  function applyChannelModules(channel) {
    const selectorGroups = [
      ['hideFeatured', ['#columnA .focus, #columnA .focusList, #columnA .focus_list, .featured_subjects']],
      ['hideLogs', ['#columnA .blog_list, #columnA .blogList, #columnA .channel_blog_list, #columnA .blogListContainer']],
      ['hideFriends', ['#columnA .friends, #columnA .friendList, #columnA .friends_recent_subjects, #columnA .friendsRecentSubjects']],
      ['hideLatest', ['#columnA .topic_list, #columnA .discussion_list, #columnA .latest_discussions, #columnA .latestTopics']],
      ['hideDaily', ['#columnA .calendar, #columnA #calendar, .daily_broadcast, #columnA .dailyBroadcast']]
    ];
    for (const [field, selectors] of selectorGroups) {
      markBySelectors(RULES.channelSettingKey(channel, field), selectors, `channel:${channel}:${field}`);
    }

    for (const heading of headingElements()) {
      const field = RULES.channelFieldForHeading(channel, textOf(heading));
      if (!field) continue;
      const key = RULES.channelSettingKey(channel, field);
      if (!settings[key]) continue;
      const section = findSectionContainer(heading);
      if (section) markHidden(section, `channel:${channel}:${field}`);
    }
  }

  function applySubjectModules() {
    for (const [category, selectors] of Object.entries(SUBJECT_MODULE_SELECTORS)) {
      const settingKey = category === 'comments' ? 'hideComments'
        : category === 'discussion' ? 'hideDiscussion'
          : category === 'reviews' ? 'hideReviews' : 'hideRecommendations';
      markBySelectors(settingKey, selectors, `subject:${category}`);
    }

    for (const heading of headingElements()) {
      const settingKey = RULES.subjectSettingForHeading(textOf(heading));
      if (!settingKey || !settings[settingKey]) continue;
      const section = findSectionContainer(heading);
      if (!section) continue;
      // A heading-based fallback is not allowed to remove personal mark controls.
      if (hasPersonalControls(section)) continue;
      markHidden(section, `subject:${settingKey}`);
    }
  }

  function isInsidePersonalControl(element) {
    if (!(element instanceof Element)) return false;
    if (element.matches('input, select, textarea, button, form')) return true;
    if (element.closest(PERSONAL_CONTROL_ROOTS)) return true;
    if (element.matches('.rateInfo, .ratingInfo, .star-rating, .my_score, .my_rating, .myRate') && element.closest('#interest_segs, #subjectPanelCollectBox')) return true;
    return Boolean(element.closest('#interest_segs .my_score, #interest_segs .my_rating, #subjectPanelCollectBox .my_score, #subjectPanelCollectBox .my_rating'));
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

    // The rating histogram lives below personal stars/progress on some subject pages.
    // Hide only chart-like descendants, never the collection panel or its inputs.
    for (const rootSelector of ['#interest_segs', '#subjectPanelCollectBox']) {
      const root = document.querySelector(rootSelector);
      if (!root) continue;
      root.querySelectorAll('[class*="chart"], [id*="chart"], [class*="histogram"], [class*="distribution"], [class*="rateGraph"], [class*="rate_graph"], [class*="scoreGraph"], [class*="score_graph"], .horizontalChart, .rateDistribution, .rate_distribution, canvas, svg').forEach((element) => {
        if (isPublicRatingCandidate(element)) markHidden(element, 'public-rating-chart');
      });
      root.querySelectorAll('*').forEach((element) => {
        if (element.children.length !== 0) return;
        const text = textOf(element);
        if (!/\b\d[\d,]*\s*votes\b|\d[\d,]*\s*人评分/.test(text)) return;
        const target = element.parentElement;
        if (target && target !== root && isPublicRatingCandidate(target)) markHidden(target, 'public-rating-count');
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

  function applyChannelCardRatingHides(channel) {
    const key = RULES.channelSettingKey(channel, 'hideCardRatings');
    if (!settings[key]) return;

    const ratingSelectors = '.rateInfo, .ratingInfo, .global_score, .rating_value, .ratingInfo, .rate_info, .subject_score';
    document.querySelectorAll('#columnA a[href*="/subject/"]').forEach((anchor) => {
      const card = cardForSubjectLink(anchor);
      if (!(card instanceof HTMLElement) || card === anchor || !card.contains(anchor)) return;
      card.querySelectorAll(ratingSelectors).forEach((element) => {
        if (isPublicRatingCandidate(element)) markHidden(element, `channel:${channel}:card-rating`);
      });

      // Some compact layouts render the score as text without a dedicated class.
      // Hide only the smallest inline node that looks like a public aggregate score.
      card.querySelectorAll('small, span, div, p').forEach((element) => {
        if (element.children.length > 2 || !isPublicRatingCandidate(element)) return;
        const text = textOf(element);
        if (!/(?:★|☆|⭐|星).{0,12}\d(?:\.\d)?\s*(?:\(|（)?\d[\d,]*\s*(?:人评分|人評分|评分|評分)/.test(text)) return;
        if (text.length > 100) return;
        markHidden(element, `channel:${channel}:card-rating`);
      });
    });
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
    return anchor.closest('li, article, .subject, .subjectItem, .subject_item, .item, .browserList, .gridItem, .cover, .subject-card') || anchor;
  }

  function getSubjectCards() {
    const cards = new Map();
    document.querySelectorAll('a[href*="/subject/"]').forEach((anchor) => {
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
    if (!settings.enabled || (!minScore && !minRatingCount)) {
      filterRunId += 1;
      document.querySelectorAll('[data-bgc-reason="rating-threshold"]').forEach((element) => {
        element.removeAttribute('data-bgc-hidden');
        element.removeAttribute('data-bgc-reason');
      });
      return;
    }

    const runId = ++filterRunId;
    const cards = getSubjectCards();
    const entries = [...cards.entries()].slice(0, 120);
    const pending = entries.map(([id]) => requestSubjectMeta(id).then((meta) => [id, meta]));
    const resolved = await Promise.all(pending);
    if (runId !== filterRunId || !settings.enabled || pageContext().channel !== channel) return;
    const fetched = new Map(resolved);

    for (const [id, cardSet] of entries) {
      const meta = fetched.get(id) || subjectMetaCache.get(id);
      if (!meta) continue; // Fail open if the API has no metadata or is unavailable.
      const shouldHide = ENGINE.shouldHideSubject(meta, { minScore, minRatingCount });
      for (const card of cardSet) {
        if (shouldHide) {
          card.dataset.bgcHidden = 'true';
          card.dataset.bgcReason = 'rating-threshold';
        } else if (card.dataset.bgcReason === 'rating-threshold') {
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
    applyFooterModules();

    if (context.kind === 'home') {
      applyHomeModules();
    } else if (context.kind === 'channel') {
      applyChannelModules(context.channel);
      applyChannelCardRatingHides(context.channel);
      void filterChannelCards(context.channel);
    } else if (context.kind === 'subject') {
      applyPublicRatingHides();
      applySubjectModules();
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
    document.documentElement?.classList.remove('bgc-boot', 'bgc-kind-home', 'bgc-kind-channel', 'bgc-kind-subject', 'bgc-kind-other');
  }

  function migrateLegacySettings(stored) {
    const migrated = { ...DEFAULTS, ...stored };
    const legacyMap = {
      hideComments: 'hideComments',
      hideDiscussion: 'hideDiscussion',
      hideRating: 'hideRating',
      hideReviews: 'hideReviews',
      hideRecommendations: 'hideRecommendations'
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
