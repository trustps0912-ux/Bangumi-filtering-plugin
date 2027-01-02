(() => {
  'use strict';

  const defaults = {
    enabled: true,
    theme: 'dark',

    // Work/subject pages: public community data is hidden, personal controls are not.
    hideComments: true,
    hideDiscussion: true,
    hideRating: true,
    hideReviews: true,
    hideRecommendations: false,
    minScore: 0,
    minRatingCount: 0,

    // Homepage modules (independent toggles).
    homeHideYearbook: true,
    homeHideGroupTopics: true,
    homeHideHotDiscussions: true,
    homeHideDailyBroadcast: true,
    homeHideSumomoBoard: true,
    homeHideGadgetGarage: true,
    homeHideOfficialClient: true,
    homeHideOtherSidebar: false,
    homeHideActivityFeed: true,

    // Footer columns are global, so the same choices apply on every Bangumi page.
    footerHideAbout: true,
    footerHideHelp: true,
    footerHideRecommended: true,
    footerHideMore: true,

    // Main navigation entries are opt-in hides; each can be controlled separately.
    navHideAnime: false,
    navHideBook: false,
    navHideMusic: false,
    navHideGame: false,
    navHideReal: false,
    navHidePeople: false,
    navHideRakuen: false,
    navHideGroup: false,
    navHideExplore: false
  };

  const channelDefaults = {
    hideFeatured: false,
    hideCardRatings: true,
    hideLogs: true,
    hideFriends: true,
    hideLatest: true,
    hideDaily: false,
    hideClassification: false,
    hideSource: false,
    hideType: false,
    hideTime: false,
    hideTags: false,
    minScore: 0,
    minRatingCount: 0
  };

  for (const type of ['anime', 'book', 'music', 'game', 'real']) {
    for (const [field, value] of Object.entries(channelDefaults)) {
      defaults[`channel_${type}_${field}`] = value;
    }
  }

  globalThis.BangumiCleanDefaults = Object.freeze(defaults);
})();
