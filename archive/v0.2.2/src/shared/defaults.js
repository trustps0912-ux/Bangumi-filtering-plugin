(() => {
  'use strict';

  const defaults = {
    enabled: true,
    theme: 'system',

    // Subject pages: public community data is hidden, personal controls are protected.
    hideComments: true,
    hideDiscussion: true,
    hideRating: true,
    hideReviews: true,
    hideSubjectCatalogs: true,
    hideWhoWatching: true,

    // Homepage modules are independent. True means "hide this module".
    homeHideYearbook: true,
    homeHideGroupTopics: true,
    homeHideHotDiscussions: true,
    homeHideDailyBroadcast: true,
    homeHideSumomoBoard: true,
    homeHideGadgetGarage: true,
    homeHideOfficialClient: true,
    homeHideOtherSidebar: true,

    // Bottom dock entries are individual global controls; false means keep visible.
    dockHideProfile: false,
    dockHideNotifications: false,
    dockHideMail: false,
    dockHideSettings: false,
    dockHideTheme: false,
    dockHideSummon: false,
    homeHideActivityFeed: true,
    homeHidePublishingColumn: true,

    // Shared footer columns.
    footerHideAbout: true,
    footerHideHelp: true,
    footerHideRecommended: true,
    footerHideMore: true,

    // Header navigation entries are separately controlled in the "通用" tab.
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
    hideLogs: false,
    hideFriends: false,
    hideLatest: true,
    hideDaily: false,
    hideClassification: false,
    hideSource: false,
    hideType: false,
    hideTime: false,
    hideTags: false,
    minScore: 0,
    minRatingCount: 0,
    excludeStatuses: []
  };

  for (const type of ['anime', 'book', 'music', 'game', 'real']) {
    for (const [field, value] of Object.entries(channelDefaults)) {
      defaults[`channel_${type}_${field}`] = Array.isArray(value) ? [...value] : value;
    }
  }

  globalThis.BangumiCleanDefaults = Object.freeze(defaults);
})();
