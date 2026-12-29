(() => {
  function normalizeFilters(input = {}) {
    const toNumber = (value, fallback = 0) => {
      const number = Number(value);
      return Number.isFinite(number) ? number : fallback;
    };

    return {
      minScore: Math.min(10, Math.max(0, toNumber(input.minScore))),
      minRatingCount: Math.max(0, Math.floor(toNumber(input.minRatingCount)))
    };
  }

  /**
   * Fail-open policy: when metadata is missing or incomplete, never hide an item.
   * This prevents API outages or schema changes from making Bangumi content vanish.
   */
  function shouldHideSubject(meta, rawFilters = {}) {
    if (!meta || typeof meta !== 'object') return false;

    const filters = normalizeFilters(rawFilters);
    const score = Number(meta.rating?.score);
    const ratingCount = Number(meta.rating?.total);

    if (filters.minScore > 0 && Number.isFinite(score) && score < filters.minScore) {
      return true;
    }

    if (filters.minRatingCount > 0 && Number.isFinite(ratingCount) && ratingCount < filters.minRatingCount) {
      return true;
    }

    return false;
  }

  globalThis.BangumiCleanFilterEngine = Object.freeze({
    normalizeFilters,
    shouldHideSubject
  });
})();
