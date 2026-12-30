(() => {
  'use strict';

  function parseRating(scoreText, voteText) {
    const scoreMatch = String(scoreText || '').match(/^\s*(\d{1,2}(?:\.\d+)?)\s*$/);
    const voteMatch = String(voteText || '').match(/[（(]\s*([\d,]+)\s*(?:人评分|人評分|votes?)\s*[）)]/i) ||
      String(voteText || '').match(/([\d,]+)\s*(?:人评分|人評分|votes?)/i);
    const score = scoreMatch ? Number(scoreMatch[1]) : NaN;
    const total = voteMatch ? Number(voteMatch[1].replace(/,/g, '')) : NaN;
    if (!Number.isFinite(score) && !Number.isFinite(total)) return null;
    return {
      score: Number.isFinite(score) ? score : undefined,
      total: Number.isFinite(total) ? total : undefined
    };
  }

  function parseCollectionStatus(labelText, statusLabels) {
    const label = String(labelText || '')
      .replace(/^(?:已|已經|已经|正在|目前)\s*/u, '')
      .replace(/\s+/g, '')
      .trim();
    if (!label) return { known: false, status: null };
    const match = (Array.isArray(statusLabels) ? statusLabels : []).find(([code, statusLabel]) => {
      const normalized = String(statusLabel || '').replace(/\s+/g, '');
      return label === normalized || label.startsWith(normalized);
    });
    return match ? { known: true, status: String(match[0]) } : { known: false, status: null };
  }

  globalThis.BangumiCleanBrowserCardData = Object.freeze({ parseRating, parseCollectionStatus });
})();
