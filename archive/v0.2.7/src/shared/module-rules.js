(() => {
  'use strict';

  const channels = Object.freeze({
    anime: Object.freeze({
      label: '动画', itemName: '动画', subjectType: 2,
      statusLabels: Object.freeze([
        ['1', '想看'], ['2', '看过'], ['3', '在看'], ['4', '搁置'], ['5', '抛弃']
      ]),
      featured: '注目动画', logs: '动画日志', friends: '好友最近关注的动画', latest: '所有动画的最新讨论', daily: '每日放送',
      watcherHeading: /谁看这部动画|谁在看这部动画|谁收藏了这部动画/
    }),
    book: Object.freeze({
      label: '书籍', itemName: '书籍', subjectType: 1,
      statusLabels: Object.freeze([
        ['1', '想读'], ['2', '读过'], ['3', '在读'], ['4', '搁置'], ['5', '抛弃']
      ]),
      featured: '注目图书', logs: '图书日志', friends: '好友最近关注的书籍', latest: '所有书籍的最新讨论',
      watcherHeading: /谁读这本书|谁在读这本书|谁收藏了这本书/
    }),
    music: Object.freeze({
      label: '音乐', itemName: '音乐', subjectType: 3,
      statusLabels: Object.freeze([
        ['1', '想听'], ['2', '听过'], ['3', '在听'], ['4', '搁置'], ['5', '抛弃']
      ]),
      featured: '注目音乐', logs: '音乐日志', friends: '好友最近关注的音乐', latest: '所有音乐的最新讨论',
      watcherHeading: /谁听这张专辑|谁在听这张专辑|谁收藏了这张专辑/
    }),
    game: Object.freeze({
      label: '游戏', itemName: '游戏', subjectType: 4,
      statusLabels: Object.freeze([
        ['1', '想玩'], ['2', '玩过'], ['3', '在玩'], ['4', '搁置'], ['5', '抛弃']
      ]),
      featured: '注目游戏', logs: '游戏日志', friends: '好友最近关注的游戏', latest: '所有游戏的最新讨论',
      watcherHeading: /谁玩这款游戏|谁在玩这款游戏|谁收藏了这款游戏/
    }),
    real: Object.freeze({
      label: '三次元', itemName: '三次元', subjectType: 6,
      statusLabels: Object.freeze([
        ['1', '想看'], ['2', '看过'], ['3', '在看'], ['4', '搁置'], ['5', '抛弃']
      ]),
      featured: '注目三次元', logs: '三次元日志', friends: '好友最近关注的三次元', latest: '所有三次元的最新讨论',
      watcherHeading: /谁看这部作品|谁看这部剧|谁收藏了这部作品/
    })
  });

  const homeGroups = Object.freeze({
    community: Object.freeze(['homeHideGroupTopics', 'homeHideHotDiscussions']),
    // Yearbook remains an implicit clean-home-only item; it is not exposed as a separate toggle.
    promotion: Object.freeze(['homeHideOfficialClient', 'homeHideSumomoBoard']),
    other: Object.freeze(['homeHideDailyBroadcast', 'homeHideGadgetGarage'])
  });

  const subjectNavigationRules = Object.freeze([
    { key: 'subjectTabHideChapters', text: /^(章节|章節)$/i, path: /\/ep(?:\/|$)/i },
    { key: 'subjectTabHideCharacters', text: /^角色$/i, path: /\/characters?(?:\/|$)/i },
    { key: 'subjectTabHideStaff', text: /^(制作人员|製作人員)$/i, path: /\/(?:persons?|staff)(?:\/|$)/i },
    { key: 'subjectTabHideRelated', text: /^关联$/i, path: /\/(?:relations?|subjects?)(?:\/|$)/i },
    { key: 'subjectTabHideComments', text: /^吐槽$/i, path: /\/comments?(?:\/|$)/i },
    { key: 'subjectTabHideReviews', text: /^评论$/i, path: /\/reviews?(?:\/|$)/i },
    { key: 'subjectTabHideDiscussion', text: /^讨论版$/i, path: /\/(?:board|topic)(?:\/|$)/i },
    { key: 'subjectTabHideLens', text: /^透视$/i, path: /\/(?:chart|stats|lens)(?:\/|$)/i },
    { key: 'subjectTabHideWiki', text: /^wiki$/i, path: /\/wiki(?:\/|$)/i }
  ]);

  const homeRules = Object.freeze([
    { key: 'homeHideYearbook', pattern: /(?:20\d{2}\s*)?社区年鉴|社區年鑑|community\s*yearbook|wrapped\.bgmstat\.us/i },
    { key: 'homeHideGroupTopics', pattern: /小组话题|小組話題|group\s*topics/i },
    { key: 'homeHideHotDiscussions', pattern: /热门条目讨论|熱門條目討論|热门讨论|hot\s*(?:subject\s*)?discussions/i },
    { key: 'homeHideDailyBroadcast', pattern: /每日放送|daily\s*broadcast/i },
    { key: 'homeHideSumomoBoard', pattern: /sumomo\s*board/i },
    { key: 'homeHideGadgetGarage', pattern: /超合金组件格纳库|超合金組件格納庫|super\s*gadget\s*garage/i },
    { key: 'homeHideOfficialClient', pattern: /bangumi.{0,24}(?:超)?官方客户端|bangumi.{0,24}官方客戶端|app\s*store\s*免费下载|app\s*store\s*免費下載/i }
  ]);

  const dockRules = Object.freeze([
    { key: 'dockHideProfile', text: /个人|個人|个人面板|个人中心|我的主页|我的帳戶|用户|用戶|profile|account|avatar|user|person/i, href: /\/user(?:\/|$)/i, icon: /user|profile|avatar|person|account|member|personal|pic\/user|userpic/i },
    { key: 'dockHideNotifications', text: /通知|提醒|notification|notify|bell/i, href: /notify|notification/i, icon: /bell|notify/i },
    { key: 'dockHideMail', text: /邮件|私信|消息|mail|message|inbox/i, href: /mail|message|pm/i, icon: /mail|envelope/i },
    { key: 'dockHideSettings', text: /设置|设定|settings|setting|config/i, href: /settings|setting|config/i, icon: /gear|cog|setting/i },
    // The current Bangumi Dock calls this entry “个性化”, not “主题”.
    { key: 'dockHideTheme', text: /主题|夜间|亮度|模式|个性化|個性化|外观|外觀|theme|dark|light|mode|appearance|personalization/i, href: /theme|mode|dark|light|personal|appearance/i, icon: /sun|moon|theme|brightness|adjust|contrast|palette|magic|wand|personal|appearance/i },
    { key: 'dockHideSummon', text: /召唤|召喚|summon/i, href: /summon|rakuen/i, icon: /lightning|bolt|summon/i }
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
    { key: 'hideReviews', pattern: /^(评论|評論|评论区|評論區|长评|長評|评测|測評|评论文章)$/i },
    { key: 'hideSubjectCatalogs', pattern: /^推荐本条目的目录$|^推薦本條目的目錄$/i },
{ key: 'hideWhoWatching', pattern: /^(?:谁|誰)(?:(?:在)?看(?:(?:这部|這部)(?:动画|動畫|作品|剧|劇|影视|影視))?|(?:在)?读(?:(?:这本|這本)(?:书|書)|(?:这个|這個)系列)?|(?:在)?听(?:(?:这张|這張)(?:专辑|專輯|唱片))?|(?:在)?玩(?:(?:这部|這部|这款|這款)(?:游戏|遊戲))?)$|^(?:谁|誰)收藏了.+$/i }
  ]);

  function normalizeHeading(value) {
    return String(value || '').replace(/[：:：\s]+$/g, '').replace(/\s+/g, ' ').trim();
  }

  function detectChannelType(pathname) {
    const path = String(pathname || '/').split(/[?#]/, 1)[0].replace(/\/{2,}/g, '/').replace(/\/$/, '') || '/';
    const match = path.match(/^\/(anime|book|music|game|real)(?:\/|$)/i);
    return match ? match[1].toLowerCase() : null;
  }

  function isBrowserPath(pathname) {
    const path = String(pathname || '/').split(/[?#]/, 1)[0];
    return /^\/(anime|book|music|game|real)\/browser(?:\/|$)/i.test(path);
  }

  function isChannelHomePath(pathname) {
    const path = String(pathname || '/').split(/[?#]/, 1)[0].replace(/\/{2,}/g, '/');
    return /^\/(anime|book|music|game|real)\/?$/i.test(path);
  }

  function classifyPath(pathname) {
    const path = String(pathname || '/').split(/[?#]/, 1)[0].replace(/\/{2,}/g, '/');
    if (path === '/') return Object.freeze({ kind: 'home', channel: null });
    const channel = detectChannelType(path);
    if (channel && isBrowserPath(path)) return Object.freeze({ kind: 'browser', channel });
    if (channel && isChannelHomePath(path)) return Object.freeze({ kind: 'channelHome', channel });
    if (/^\/subject\/\d+\/?$/i.test(path)) return Object.freeze({ kind: 'subject', channel: null });
    if (/^\/(?:character|person)\/\d+\/?$/i.test(path)) {
      return Object.freeze({ kind: 'person', channel: null, entityType: path.startsWith('/character/') ? 'character' : 'person' });
    }
    return Object.freeze({ kind: 'other', channel: null });
  }

  function isSupportedHost(hostname) {
    return /^(?:bgm\.tv|bangumi\.tv|chii\.in)$/i.test(String(hostname || '').replace(/:\d+$/, ''));
  }

  function subjectKindFromSchema(schemaType) {
    const value = String(schemaType || '').toLowerCase().replace(/^v:/, '');
    if (value === 'book') return 'book';
    if (value === 'music') return 'music';
    if (value === 'game') return 'game';
    // Bangumi uses v:Movie for both anime and real-life subjects; ambiguous schema must fail closed.
    if (value === 'movie') return null;
    if (value === 'tvseries' || value === 'tvepisode' || value === 'tv' || value === 'anime') return 'anime';
    return null;
  }

  function subjectKindFromNavigationHref(href) {
    const value = String(href || '').trim();
    if (!value) return null;
    try {
      const parsed = new URL(value, 'https://bangumi.tv');
      return detectChannelType(parsed.pathname);
    } catch {
      return detectChannelType(value.split(/[?#]/, 1)[0]);
    }
  }

  function subjectKindFromWatcherHeading(heading) {
    const text = normalizeHeading(heading).replace(/[?？]+$/, '').trim();
    if (/^(?:谁|誰)(?:读|讀)(?:这个系列|這個系列|这本书|這本書)/.test(text)) return 'book';
    if (/^(?:谁|誰)(?:听|聽)(?:这张唱片|這張唱片|这张专辑|這張專輯)/.test(text)) return 'music';
    if (/^(?:谁|誰)(?:玩)(?:这部游戏|這部遊戲|这款游戏|這款遊戲)/.test(text)) return 'game';
    if (/^(?:谁|誰)(?:看)(?:这部影视|這部影視|这部作品|這部作品|这部剧|這部劇)/.test(text)) return 'real';
    if (/^(?:谁|誰)(?:看)(?:这部动画|這部動畫)/.test(text)) return 'anime';
    return null;
  }

  function channelHomeFields(type) {
    if (!channels[type]) return [];
    return ['hideFeatured', 'hideLogs', 'hideFriends', 'hideLatest'];
  }

  function channelSettingKey(type, field) {
    if (!channels[type]) throw new Error(`Unknown channel type: ${type}`);
    return `channel_${type}_${field}`;
  }

  function channelFieldForHeading(type, heading) {
    if (!channels[type]) return null;
    const text = normalizeHeading(heading);
    const config = channels[type];

    // Real headings often append helper text, dates or a trailing "...more" link.
    if (/^(分类|分類|分类浏览|分類瀏覽)/.test(text)) return 'hideClassification';
    if (/^(来源|來源)/.test(text)) return 'hideSource';
    if (/^(类型|類型)/.test(text)) return 'hideType';
    if (/^(时间|時間)/.test(text)) return 'hideTime';
    if (/^标签汇总(?:\s*(?:\.{2,}|…)+\s*more)?/i.test(text)) return 'hideTags';
    if (text.startsWith(config.featured) || text.startsWith('近期注目')) return 'hideFeatured';
    if (config.daily && text.startsWith(config.daily)) return 'hideDaily';
    if (text.startsWith(config.logs)) return 'hideLogs';
    if (/^(好友最近关注|好友最近關注)/.test(text)) return 'hideFriends';
    if (/^所有.+最新讨论|^所有.+最新討論|^最新讨论|^最新討論/.test(text)) return 'hideLatest';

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
    const text = normalizeHeading(heading)
      .replace(/\s*[（(]\s*\d+\s*(?:人|位|users?)?\s*[）)]\s*$/i, '')
      .replace(/\s*\d+\s*(?:人|位|users?)\s*$/i, '')
      .replace(/[?？…]+\s*$/, '')
      .trim();
    return subjectHeadingRules.find((rule) => rule.pattern.test(text))?.key || null;
  }

  function statusFilterKey(type) {
    return channelSettingKey(type, 'excludeStatuses');
  }

  function statusFilterEnabledKey(type) {
    return channelSettingKey(type, 'excludeStatusesEnabled');
  }

  globalThis.BangumiCleanModuleRules = Object.freeze({
    channels,
    homeGroups,
    homeRules,
    footerRules,
    dockRules,
    subjectHeadingRules,
    subjectNavigationRules,
    normalizeHeading,
    detectChannelType,
    isBrowserPath,
    isChannelHomePath,
    classifyPath,
    isSupportedHost,
    subjectKindFromSchema,
    subjectKindFromNavigationHref,
    subjectKindFromWatcherHeading,
    channelHomeFields,
    channelSettingKey,
    channelFieldForHeading,
    homeSettingForHeading,
    footerSettingForHeading,
    subjectSettingForHeading,
    statusFilterKey,
    statusFilterEnabledKey
  });
})();
