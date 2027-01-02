(() => {
  const defaults = {
    enabled: true,
    hideComments: true,
    hideDiscussion: true,
    hideRating: true,
    hideReviews: true,
    hideRecommendations: false,
    hideAds: false,
    hideSecondaryNav: false,
    minScore: 0,
    minRatingCount: 0
  };

  globalThis.BangumiCleanDefaults = Object.freeze(defaults);
})();
