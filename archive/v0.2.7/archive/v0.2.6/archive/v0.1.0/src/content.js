(() => {
  'use strict';

  const DEFAULTS = globalThis.BangumiCleanDefaults;
  const FILTER_ENGINE = globalThis.BangumiCleanFilterEngine;
  const MODULE_RULES = globalThis.BangumiCleanModuleRules;
  const subjectMetaCache = new Map();
  const requestedIds = new Set();
  let settings = { ...DEFAULTS };
  let observer = null;
  let scanQueued = false;
  let active = true;

  const moduleSelectors = {
    comments: [
      '#comment_list', '#commentList', '.comment_list', '.commentList',
      '#comment_box', '.subject_comment', '.subject_comments', '.comment-container'
    ],
    discussion: [
      '#topic_list', '#topicList', '.topic_list', '.topicList',
      '#discussion', '.discussion_list', '.subject_discussion', '#board', '.board_list'
    ],
    rating: [
      '#subject_rating', '#rating', '.global_score', '.subject_score',
      '.rating_wrap', '.ratingChart', '.scoreChart', '#rating_chart'
    ],
    reviews: [
      '#review_list', '#reviews', '.review_list', '.reviewList',
      '.subject_review', '.long_review', '.blog_list'
    ],
    recommendations: [
      '#recommendations', '.recommendations', '.subject_related',
      '.related_subjects', '.subject_recommend'
    ],
    ads: [
      '[id^="ad_"]', '[id*="_ad_"]', '[class*="ad-banner"]',
      '[class*="advertisement"]', 'iframe[src*="ad"]'
    ]
  };



  function isBangumiPage() {
    return /(^|\.)((bgm|bangumi)\.tv|chii\.in)$/i.test(location.hostname);
  }

  function markHidden(element, reason) {
    if (!(element instanceof HTMLElement)) return;
    if (element.dataset.bangumiCleanHidden === 'subject' && reason === 'module') return;
    element.dataset.bangumiCleanHidden = reason;
  }

  function clearOurMarks() {
    document.querySelectorAll('[data-bangumi-clean-hidden]').forEach((element) => {
      element.removeAttribute('data-bangumi-clean-hidden');
      element.removeAttribute('data-bangumi-clean-reason');
    });
  }

  function sectionForHeading(heading) {
    const preferred = heading.closest('section, .subject_section, .subjectSection, .module, .sideBlock, .box, .subjectModule');
    if (preferred && preferred !== document.body && preferred !== document.documentElement) return preferred;

    // Unknown markup is handled conservatively: hide a very small heading wrapper,
    // never an entire column or article that may contain unrelated subject details.
    const parent = heading.parentElement;
    if (parent && parent.children.length <= 2 && (parent.innerText || '').trim().length < 1800) {
      return parent;
    }
    return null;
  }

  function hideModulesByHeading() {
    const headingSelectors = 'h1, h2, h3, h4, .subtitle, .section_title, .title';
    document.querySelectorAll(headingSelectors).forEach((heading) => {
      const label = heading.innerText || heading.textContent || '';
      const category = MODULE_RULES.categoryForHeading(label);
      if (!category) return;
      const settingKey = `hide${category[0].toUpperCase()}${category.slice(1)}`;
      if (!settings[settingKey]) return;
      const section = sectionForHeading(heading);
      if (section) markHidden(section, 'module');
    });
  }

  function hideModulesBySelector() {
    const selectorGroups = [
      ['hideComments', moduleSelectors.comments],
      ['hideDiscussion', moduleSelectors.discussion],
      ['hideRating', moduleSelectors.rating],
      ['hideReviews', moduleSelectors.reviews],
      ['hideRecommendations', moduleSelectors.recommendations],
      ['hideAds', moduleSelectors.ads]
    ];

    for (const [settingKey, selectors] of selectorGroups) {
      if (!settings[settingKey]) continue;
      for (const selector of selectors) {
        document.querySelectorAll(selector).forEach((element) => markHidden(element, 'module'));
      }
    }

    if (settings.hideSecondaryNav) {
      document.querySelectorAll('#headerNeue2, #navSubWrapper, .navSub, .secondary_nav, .subNav').forEach((element) => {
        markHidden(element, 'module');
      });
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
    return anchor.closest('li, article, .subject, .subjectItem, .subject_item, .item, .browserList, .gridItem, .cover, .subject-card') || anchor;
  }

  function currentSubjectPage() {
    return /^\/subject\/\d+\/?$/.test(location.pathname);
  }

  function getSubjectCards() {
    if (currentSubjectPage()) return new Map();

    const cards = new Map();
    document.querySelectorAll('a[href*="/subject/"]').forEach((anchor) => {
      const id = subjectIdFromHref(anchor.getAttribute('href'));
      if (!id) return;
      const card = cardForSubjectLink(anchor);
      if (!cards.has(id)) cards.set(id, new Set());
      cards.get(id).add(card);
    });
    return cards;
  }

  function requestSubjectMeta(subjectId) {
    if (subjectMetaCache.has(subjectId)) return Promise.resolve(subjectMetaCache.get(subjectId));
    if (!globalThis.chrome?.runtime?.sendMessage) return Promise.resolve(null);

    return new Promise((resolve) => {
      globalThis.chrome.runtime.sendMessage(
        { type: 'BANGUMI_CLEAN_GET_SUBJECT_META', subjectId },
        (response) => {
          if (globalThis.chrome.runtime.lastError || !response?.meta) {
            requestedIds.delete(subjectId); // allow a later page mutation to retry a transient failure
            resolve(null);
            return;
          }
          subjectMetaCache.set(subjectId, response.meta);
          resolve(response.meta);
        }
      );
    });
  }

  async function filterSubjectCards() {
    const hasNumericFilters = Number(settings.minScore) > 0 || Number(settings.minRatingCount) > 0;
    if (!active || !settings.enabled || !hasNumericFilters) {
      document.querySelectorAll('[data-bangumi-clean-hidden="subject"]').forEach((element) => {
        element.removeAttribute('data-bangumi-clean-hidden');
        element.removeAttribute('data-bangumi-clean-reason');
      });
      return;
    }

    const cards = getSubjectCards();
    const entries = [...cards.entries()].slice(0, 40);
    const pending = entries
      .filter(([id]) => !requestedIds.has(id))
      .map(([id]) => {
        requestedIds.add(id);
        return requestSubjectMeta(id).then((meta) => [id, meta]);
      });

    const resolved = await Promise.all(pending);
    if (!active || !settings.enabled) return; // do not apply stale results after the master switch is turned off
    const metadataById = new Map(resolved);

    for (const [id, cardSet] of entries) {
      const meta = metadataById.get(id) || subjectMetaCache.get(id);
      if (!meta) continue; // fail open while API data is unavailable
      const shouldHide = FILTER_ENGINE.shouldHideSubject(meta, settings);
      for (const card of cardSet) {
        if (!(card instanceof HTMLElement)) continue;
        if (shouldHide) {
          card.dataset.bangumiCleanHidden = 'subject';
          card.dataset.bangumiCleanReason = 'rating-threshold';
        } else if (card.dataset.bangumiCleanHidden === 'subject') {
          card.removeAttribute('data-bangumi-clean-hidden');
          card.removeAttribute('data-bangumi-clean-reason');
        }
      }
    }
  }

  function applySettings() {
    if (!isBangumiPage()) return;
    active = Boolean(settings.enabled);
    clearOurMarks();
    if (!active) return;

    // Keep Bangumi's quick-entry links visible; only hide the matching content modules.
    hideModulesBySelector();
    hideModulesByHeading();
    void filterSubjectCards();
  }

  function queueScan() {
    if (scanQueued) return;
    scanQueued = true;
    requestAnimationFrame(() => {
      scanQueued = false;
      applySettings();
    });
  }

  async function loadSettings() {
    try {
      const stored = await chrome.storage.sync.get(DEFAULTS);
      settings = { ...DEFAULTS, ...stored };
    } catch {
      settings = { ...DEFAULTS };
    }
    applySettings();
  }

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'sync') return;
    for (const [key, change] of Object.entries(changes)) {
      settings[key] = change.newValue;
    }
    applySettings();
  });

  if (isBangumiPage()) {
    observer = new MutationObserver(queueScan);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    void loadSettings();
  }
})();
