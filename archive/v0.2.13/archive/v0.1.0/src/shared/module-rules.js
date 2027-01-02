(() => {
  const headingPatterns = Object.freeze({
    comments: /^(吐槽(箱|区|區|列表)?|短评|短評|留言(区|區|列表)?)$/i,
    discussion: /^(讨论(版|区|區|列表)?|討論(版|區|列表)?|话题(区|區|列表)?|話題(區|列表)?)$/i,
    rating: /^(评分|評分|评分统计|評分統計|收藏盒|收藏夾|rating)$/i,
    reviews: /^(评论(区|區|列表)?|評論(區|列表)?|长评|長評|评论文章|評論文章|评测|測評)$/i,
    recommendations: /^(相关推荐|相關推薦|猜你喜欢|猜你想看|相似条目)$/i
  });

  function categoryForHeading(label) {
    const normalized = String(label || '').replace(/[：:]$/, '').trim();
    for (const [category, pattern] of Object.entries(headingPatterns)) {
      if (pattern.test(normalized)) return category;
    }
    return null;
  }

  globalThis.BangumiCleanModuleRules = Object.freeze({ categoryForHeading });
})();
