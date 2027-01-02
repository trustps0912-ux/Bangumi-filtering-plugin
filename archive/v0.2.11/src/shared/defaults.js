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
    hideWhoWatching: false,
    hideShare: true,

    // Homepage modules are independent. True means "hide this module".
    // Internal clean-home rule: hide the community yearbook automatically;
    // it is not exposed as a separate UI option.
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
    homeHideOtherActivity: true,

    // Subject-page secondary navigation: only the three community tabs are hidden by default.
    subjectTabHideChapters: false,
    subjectTabHideCharacters: false,
    subjectTabHideStaff: false,
    subjectTabHideRelated: false,
    subjectTabHideComments: true,
    subjectTabHideReviews: true,
    subjectTabHideDiscussion: true,
    subjectQuickTabSyncMigrated: false,
    subjectTabHideLens: false,
    subjectTabHideWiki: false,

    // The footer is controlled as one complete region.
    footerHideAll: true,
    // Legacy keys remain for migration only; the UI no longer exposes them.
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
    navHideExplore: false,
    navHideSearch: false,
    navHideProfile: false,
    hoverMenuLeftSelection: 'anime',
    hoverMenuRightSelection: 'my'
  };

  const subjectLeftFields = [
    ['chineseName', '中文名'], ['episodeCount', '话数'], ['startDate', '放送开始'], ['broadcastDay', '放送星期'],
    ['originalWork', '原作'], ['originalWorkSupport', '原作协力'], ['director', '导演'], ['assistantDirector', '副导演'],
    ['seriesComposition', '系列构成'], ['script', '脚本'], ['storyboard', '分镜'], ['direction', '演出'],
    ['characterDesign', '人物设定'], ['assistantCharacterDesign', '副人物设定'], ['propDesign', '道具设计'], ['setting', '设定'],
    ['chiefAnimationDirector', '总作画监督'], ['animationDirector', '作画监督'], ['propAnimationDirector', '道具作画监督'],
    ['keyAnimation', '原画'], ['secondKeyAnimation', '第二原画'], ['animationCheck', '动画检查'], ['inBetweenAnimation', '补间动画'],
    ['colorDesign', '色彩设计'], ['colorSetting', '色彩指定'], ['colorCheck', '上色检查'], ['effects', '特效'],
    ['artDirector', '美术监督'], ['artDesign', '美术设计'], ['artBoard', '美术板'], ['backgroundArt', '背景美术'],
    ['assistantPhotographyDirector', '摄影监督助理'], ['photography', '摄影'], ['cgDirector', '3DCG导演'], ['cgProducer', 'CG制作人'],
    ['modeling', '建模/模型'], ['cg', '3DCG'], ['twoDDesign', '2D设计'], ['editing', '剪辑'],
    ['assistantEditing', '剪辑助理'], ['onlineEditing', '在线剪辑'], ['soundDirector', '音响监督'], ['sound', '音响'],
    ['soundProduction', '音响制作担当'], ['soundEffects', '音效'], ['recording', '录音'], ['assistantRecording', '录音助理'],
    ['music', '音乐'], ['musicProducer', '音乐制作人'], ['musicProduction', '音乐制作'], ['themeLyrics', '主题歌作词'],
    ['themeComposition', '主题歌作曲'], ['themeArrangement', '主题歌编曲'], ['themePerformance', '主题歌演出'],
    ['opEdStoryboard', 'OP・ED分镜'], ['opEdDirection', 'OP・ED演出'], ['animationProduction', '动画制作'],
    ['productionCooperation', '制作协力'], ['productionManagement', '制作管理'], ['settingProduction', '设定制作'],
    ['assistantSettingProduction', '设定制作助理'], ['productionProgress', '制作进行'], ['productionProgressCooperation', '制作进行协力'],
    ['cgProductionProgress', 'CG制作进行'], ['chiefProducer', '总制片人'], ['producer', '制片人'],
    ['assistantProducer', '助理制片人'], ['promotionProducer', '宣传制片人'], ['promotion', '宣传'], ['planning', '企画'],
    ['production', '製作'], ['aliases', '别名'], ['broadcastStation', '播放电视台'], ['copyright', 'Copyright'],
    ['musicProductionCooperation', '音乐制作协力'], ['links', '链接'], ['officialWebsite', '官方网站']
  ];
  const subjectLeftFieldsByType = {
    anime: subjectLeftFields,
    book: [
      ['chineseName', '中文名'], ['episodeCount', '话数'], ['aliases', '别名'], ['volumeCount', '册数'],
      ['author', '作者'], ['publisher', '出版社'], ['serialMagazine', '连载杂志'], ['releaseDate', '发售日'],
      ['startDate', '开始'], ['endDate', '结束'], ['edition', '版本'], ['links', '链接']
    ],
    music: [
      ['artist', '艺术家'], ['composer', '作曲'], ['lyricist', '作词'], ['arranger', '编曲'],
      ['versionTraits', '版本特性'], ['releaseDate', '发售日期'], ['price', '价格'], ['duration', '播放时长'],
      ['discCount', '碟片数量'], ['label', '厂牌'], ['aliases', '别名'], ['links', '链接']
    ],
    game: [
      ['originalWork', '原作'], ['director', '导演'], ['originalArt', '原画'], ['music', '音乐'],
      ['aliases', '别名'], ['links', '链接'], ['officialWebsite', '官方网站'], ['developer', '开发'],
      ['publisher', '发行'], ['producer', '制作人'], ['platform', '平台'], ['gameType', '游戏类型'],
      ['players', '游玩人数'], ['releaseDate', '发行日期'], ['price', '售价']
    ],
    real: [
      ['chineseName', '中文名'], ['originalWork', '原作'], ['director', '导演'], ['cinematography', '摄影'],
      ['editing', '剪辑'], ['promotion', '宣传'], ['executiveProducer', '执行制片人'], ['producers', '制片人'],
      ['actors', '主演'], ['supportingActors', '配角'], ['episodeCount', '集数'], ['startDate', '开始'],
      ['screenwriter', '编剧'], ['types', '类型'], ['region', '国家/地区'], ['language', '语言'],
      ['platform', '在线播放平台'], ['network', '电视台'], ['imdbId', 'imdb_id'], ['aliases', '别名']
    ],
    person: [
      ['chineseName', '简体中文名'], ['aliases', '别名'], ['gender', '性别'], ['birthday', '生日'],
      ['bloodType', '血型'], ['height', '身高'], ['weight', '体重'], ['links', '链接']
    ]
  };

  const frozenSubjectLeftFieldsByType = Object.freeze(Object.fromEntries(
    Object.entries(subjectLeftFieldsByType).map(([type, fields]) => [
      type,
      Object.freeze(fields.map(([key, label]) => Object.freeze({ key, label })))
    ])
  ));
  globalThis.BangumiCleanSubjectLeftFields = frozenSubjectLeftFieldsByType.anime;
  globalThis.BangumiCleanSubjectLeftFieldsByType = frozenSubjectLeftFieldsByType;

  // Each entity category owns its own infobox hide flags, order and pinned
  // entries. Recommendation and watcher/favorite modules are visible by default
  // and remain after the normal metadata unless the user reorders them.
  defaults.subjectLeftOrder = [...subjectLeftFields.map(([key]) => `subjectLeftHide_${key}`), 'hideSubjectCatalogs', 'hideWhoWatching'];
  defaults.subjectLeftPinned = [];
  for (const [key] of subjectLeftFields) defaults[`subjectLeftHide_${key}`] = false;

  for (const [type, fields] of Object.entries(subjectLeftFieldsByType)) {
    const specialRecommendation = `subjectLeftHide_${type}_recommendation`;
    const specialWho = `subjectLeftHide_${type}_whoWatching`;
    defaults[specialRecommendation] = true;
    defaults[specialWho] = true;
    defaults[`subjectLeftOrder_${type}`] = [
      ...fields.map(([key]) => `subjectLeftHide_${type}_${key}`), specialRecommendation, specialWho
    ];
    defaults[`subjectLeftPinned_${type}`] = [];
    // Default: show every metadata row; hide only recommendation and watcher modules.
    for (const [key] of fields) defaults[`subjectLeftHide_${type}_${key}`] = false;
  }

  const channelDefaults = {
    hideFeatured: false,
    hideCardRatings: true,
    hideLogs: false,
    hideFriends: false,
    hideLatest: true,
    hideDaily: false, // legacy v0.2.x key; no longer exposed as an animation-home control.
    hideClassification: false,
    hideSource: false,
    hideType: false,
    hideTime: false,
    hideTags: false,
    minScore: 0,
    minRatingCount: 0,
    // New installs default to filtering all personal collection states.
    // The customized marker preserves an intentional empty selection on upgrade.
    excludeStatuses: ['1', '2', '3', '4', '5'],
    excludeStatusesCustomized: false,
    excludeStatusesEnabled: true
  };

  for (const type of ['anime', 'book', 'music', 'game', 'real']) {
    defaults[`channel_${type}_onlyCategories`] = false;
    defaults[`channel_${type}_onlyContent`] = false;
    for (const [field, value] of Object.entries(channelDefaults)) {
      defaults[`channel_${type}_${field}`] = Array.isArray(value) ? [...value] : value;
    }
  }

  function migrateStoredSettings(stored = {}) {
    const migrated = { ...defaults, ...(stored || {}) };
    // v0.2.8/v0.2.9 allowed the community section switches and their
    // corresponding subject navigation tabs to drift apart. Normalize once
    // on upgrade so the quick controls do not appear ineffective; the detailed
    // navigation controls remain independently editable after this migration.
    if (stored?.subjectQuickTabSyncMigrated !== true) {
      for (const [quickKey, tabKey] of [
        ['hideComments', 'subjectTabHideComments'],
        ['hideReviews', 'subjectTabHideReviews'],
        ['hideDiscussion', 'subjectTabHideDiscussion']
      ]) {
        if (Object.prototype.hasOwnProperty.call(stored || {}, quickKey)) {
          migrated[tabKey] = Boolean(migrated[quickKey]);
        }
      }
      migrated.subjectQuickTabSyncMigrated = true;
    }

    for (const type of ['anime', 'book', 'music', 'game', 'real']) {
      const statusKey = `channel_${type}_excludeStatuses`;
      const customizedKey = `channel_${type}_excludeStatusesCustomized`;
      const savedStatuses = stored?.[statusKey];
      // v0.2.5/v0.2.6 shipped an empty-array default. Treat that legacy default
      // as the new all-selected default unless the user explicitly customized
      // the selection in this schema and asked to keep it empty.
      if (Array.isArray(savedStatuses) && savedStatuses.length === 0 && stored?.[customizedKey] !== true) {
        migrated[statusKey] = [...defaults[statusKey]];
      }
    }
    return migrated;
  }

  globalThis.BangumiCleanDefaults = Object.freeze(defaults);
  globalThis.BangumiCleanMigrateSettings = Object.freeze({ migrateStoredSettings });
})();
