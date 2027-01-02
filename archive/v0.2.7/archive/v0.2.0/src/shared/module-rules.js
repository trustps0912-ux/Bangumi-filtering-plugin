(() => {
  'use strict';

  const channels = Object.freeze({
    anime: Object.freeze({
      label: '动画', itemName: '动画',
      featured: '注目动画', logs: '动画日志', friends: '好友最近关注的动画', latest: '所有动画的最新讨论', daily: '每日放送'
    }),
    book: Object.freeze({
      label: '书籍', itemName: '图书',
      featured: '注目图书', logs: '图书日志', friends: '好友最近关注的书籍', latest: '所有书籍的最新讨论'
    }),
    music: Object.freeze({
      label: '音乐', itemName: '音乐',
      featured: '注目音乐', logs: '音乐日志', friends: '好友最近关注的音乐', latest: '所有音乐的最新讨论'
    }),
    game: Object.freeze({
      label: '游戏', itemName: '游戏',
      featured: '注目游戏', logs: '游戏日志', friends: '好友最近关注的游戏', latest: '所有游戏的最新讨论'
    }),
    real: Object.freeze({
      label: '三次元', itemName: '三次元',
      featured: '注目三次元', logs: '三次元日志', friends: '好友最近关注的三次元', latest: '所有三次元的最新讨论'
    })
  });

  const homeRules = Object.freeze([
    { key: 'homeHideYearbook', pattern: /(?:20\d{2}\s*)?社区年鉴|community\s*yearbook/i },
    { key: 'homeHideGroupTopics', pattern: /小组话题|小組話題|group\s*topics/i },
    { key: 'homeHideHotDiscussions', pattern: /热门条目讨论|熱門條目討論|热门讨论|hot\s*(?:subject\s*)?discussions/i },
    { key: 'homeHideDailyBroadcast', pattern: /每日放送|daily\s*broadcast/i },
    { key: 'homeHideSumomoBoard', pattern: /sumomo\s*board/i },
    { key: 'homeHideGadgetGarage', pattern: /超合金组件格纳库|超合金組件格納庫|super\s*gadget\s*garage/i },
    { key: 'homeHideOfficialClient', pattern: /bangumi.{0,12}(?:超)?官方客户端|bangumi.{0,12}官方客戶端|app\s*store\s*免费下载/i }
  ]);

  const footerRules = Object.freeze([
    { key: 'footerHideAbout', pattern: /^关于我们$|^關於我們$/ },
    { key: 'footerHideHelp', pattern: /^获取帮助$|^獲取幫助$/ },
    { key: 'footerHideRecommended', pattern: /^特别推荐$|^特別推薦$/ },
    { key: 'footerHideMore', pattern: /^更多$/ }
  ]);

  const subjectHeadingRules = Object.freeze([
    { key: 'hideComments', pattern: /^(吐槽箱|吐槽区|吐槽列表|短评|短評|留言区|留言列表)$/i },
    { key: 'hideDiscussion', pattern: /^(讨论版|讨论区|討論版|討論區|话题区|話題區)$/i },
    { key: 'hideReviews', pattern: /^(评论|評論|评论区|評論區|长评|長評|评测|測評|评论文章)$/i }
  ]);

  function normalizeHeading(value) {
    return String(value || '').replace(/[：:：\s]+$/g, '').replace(/\s+/g, ' ').trim();
  }

  function detectChannelType(pathname) {
    const path = String(pathname || '/');
    const match = path.match(/^\/(anime|book|music|game|real)(?:\/|$)/i);
    return match ? match[1].toLowerCase() : null;
  }

  function channelSettingKey(type, field) {
    if (!channels[type]) throw new Error(`Unknown channel type: ${type}`);
    return `channel_${type}_${field}`;
  }

  function channelFieldForHeading(type, heading) {
    if (!channels[type]) return null;
    const text = normalizeHeading(heading);
    const config = channels[type];

    if (/^(分类|分類|分类浏览|分類瀏覽)$/.test(text)) return 'hideClassification';
    if (/^来源$/.test(text)) return 'hideSource';
    if (/^类型$/.test(text)) return 'hideType';
    if (/^时间$/.test(text)) return 'hideTime';
    if (/^标签汇总(?:\s*\.\.\.more|\s*…more)?$/i.test(text)) return 'hideTags';
    if (new RegExp(`^(?:${config.featured}|近期注目)$`).test(text)) return 'hideFeatured';
    if (config.daily && new RegExp(`^${config.daily}$`).test(text)) return 'hideDaily';
    if (new RegExp(`^(?:${config.logs})$`).test(text)) return 'hideLogs';
    if (new RegExp(`^(?:好友最近关注的?${config.itemName}|好友最近关注.*${config.itemName})$`).test(text)) return 'hideFriends';
    if (new RegExp(`^(?:所有${config.itemName}的?最新讨论|所有${config.itemName}的最新討論|最新讨论|最新討論)$`).test(text)) return 'hideLatest';

    // The site sometimes shortens the heading or omits the item name.
    if (/^好友最近关注|^好友最近關注/.test(text)) return 'hideFriends';
    if (/^所有.+最新讨论|^所有.+最新討論/.test(text)) return 'hideLatest';
    return null;
  }

  function homeSettingForHeading(heading) {
    const text = normalizeHeading(heading);
    return homeRules.find((rule) => rule.pattern.test(text))?.key || null;
  }

  function footerSettingForHeading(heading) {
    const text = normalizeHeading(heading);
    return footerRules.find((rule) => rule.pattern.test(text))?.key || null;
  }

  function subjectSettingForHeading(heading) {
    const text = normalizeHeading(heading);
    return subjectHeadingRules.find((rule) => rule.pattern.test(text))?.key || null;
  }

  globalThis.BangumiCleanModuleRules = Object.freeze({
    channels,
    homeRules,
    footerRules,
    normalizeHeading,
    detectChannelType,
    channelSettingKey,
    channelFieldForHeading,
    homeSettingForHeading,
    footerSettingForHeading,
    subjectSettingForHeading
  });
})();
