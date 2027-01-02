(() => {
  'use strict';

  const item = (key, label, path, extra = {}) => Object.freeze({ key, label, path, ...extra });
  const media = (type, label, browseLabel, statusLabel, daily = false) => Object.freeze({
    label,
    sections: Object.freeze([
      Object.freeze({ title: '导航入口', mode: 'group', items: Object.freeze([
        item('trending', '近期注目', `^/${type}/browser/?$`, { search: 'sort=trends' }),
        item('ranking', '排行榜', `^/${type}/chart/?$`),
        item('browser', browseLabel, `^/${type}/browser/?$`, { search: '' }),
        item('tags', `${label === '书籍' ? '图书' : label}标签`, `^/${type}/tag/?$`)
      ]) }),
      ...(daily ? [Object.freeze({ title: '单独入口', mode: 'single', items: Object.freeze([item('daily', '每日放送', '^/calendar/?$')]) })] : []),
      Object.freeze({ title: '单独入口', mode: 'single', items: Object.freeze([item('logs', `${label}日志`, `^/${type}/blog/?$`)]) }),
      Object.freeze({ title: statusLabel, mode: 'group', items: Object.freeze([
        item('doing', label === '书籍' ? '在读' : label === '音乐' ? '在听' : label === '游戏' ? '在玩' : '在看', `^/${type}/list/[^/]+/do/?$`),
        item('wish', label === '书籍' ? '想读' : label === '音乐' ? '想听' : label === '游戏' ? '想玩' : '想看', `^/${type}/list/[^/]+/wish/?$`),
        item('collect', label === '书籍' ? '读过' : label === '音乐' ? '听过' : label === '游戏' ? '玩过' : '看过', `^/${type}/list/[^/]+/collect/?$`),
        item('hold', '搁置', `^/${type}/list/[^/]+/on_hold/?$`),
        item('dropped', '抛弃', `^/${type}/list/[^/]+/dropped/?$`)
      ]) })
    ])
  });

  const menus = Object.freeze({
    anime: media('anime', '动画', '分类浏览', '我看', true),
    book: media('book', '书籍', '分类浏览', '我读'),
    music: media('music', '音乐', '浏览全部', '我听'),
    game: media('game', '游戏', '平台浏览', '我玩'),
    real: media('real', '三次元', '分类浏览', '我看'),
    people: Object.freeze({ label: '人物', sections: Object.freeze([
      Object.freeze({ title: '人物入口', mode: 'single', items: Object.freeze([
        item('characters', '虚构角色', '^/character/?$'), item('persons', '现实人物', '^/person/?$')
      ]) }),
      Object.freeze({ title: '我', mode: 'group', items: Object.freeze([
        item('updates', '关注人物更新', '^/mono/update/?$'),
        item('favCharacters', '收藏的角色', '^/user/[^/]+/mono/character/?$'),
        item('favPersons', '收藏的人物', '^/user/[^/]+/mono/person/?$')
      ]) })
    ]) }),
    group: Object.freeze({ label: '小组', sections: Object.freeze([
      Object.freeze({ title: '小组入口', mode: 'single', items: Object.freeze([
        item('discover', '随便看看', '^/group/discover/?$'), item('all', '所有小组', '^/group/all/?$')
      ]) }),
      Object.freeze({ title: '我', mode: 'group', items: Object.freeze([
        item('topics', '发表的话题', '^/group/my_topic/?$'), item('replies', '回复的话题', '^/group/my_reply/?$'), item('joined', '参加的小组', '^/group/mine/?$')
      ]) })
    ]) }),
    explore: Object.freeze({ label: '探索', sections: Object.freeze([
      Object.freeze({ title: '单独入口', mode: 'single', items: Object.freeze([
        item('timeline', '时空管理局', '^/timeline/?$'), item('developer', '开发者平台', '^/dev/?$'), item('alliance', '天窗联盟', '^/?$', { hostname: '^doujin\\.bangumi\\.tv$' })
      ]) }),
      Object.freeze({ title: '目录与社区', mode: 'group', items: Object.freeze([
        item('blogs', '日志', '^/blog/?$'), item('catalog', '目录', '^/index/?$'), item('wiki', '维基人', '^/wiki/?$'), item('magi', 'MAGI 问答', '^/magi/?$'), item('dollars', 'Dollars', '^/dollars/?$')
      ]) }),
      Object.freeze({ title: '客户端', mode: 'group', items: Object.freeze([
        item('onair', 'onAir', '^/onair/?$'), item('mobile', 'Mobile', '^/group/topic/5155/?$')
      ]) })
    ]) }),
    my: Object.freeze({ label: '我的', sections: Object.freeze([
      Object.freeze({ title: '单独入口', mode: 'single', items: Object.freeze([item('home', '我的时光机', '^/user/[^/]+/?$', { hostname: '^(?:bgm\\.tv|bangumi\\.tv|chii\\.in)$' })]) }),
      Object.freeze({ title: '个人栏目', mode: 'group', items: Object.freeze([
        item('capsule', '时间胶囊', '^/user/[^/]+/timeline/?$', { hostname: '^(?:bgm\\.tv|bangumi\\.tv|chii\\.in)$' }), item('logs', '日志', '^/user/[^/]+/blog/?$', { hostname: '^(?:bgm\\.tv|bangumi\\.tv|chii\\.in)$' }),
        item('people', '人物', '^/user/[^/]+/mono/?$', { hostname: '^(?:bgm\\.tv|bangumi\\.tv|chii\\.in)$' }), item('catalog', '目录', '^/user/[^/]+/index/?$', { hostname: '^(?:bgm\\.tv|bangumi\\.tv|chii\\.in)$' }),
        item('groups', '小组', '^/user/[^/]+/groups/?$', { hostname: '^(?:bgm\\.tv|bangumi\\.tv|chii\\.in)$' }), item('friends', '好友', '^/user/[^/]+/friends/?$', { hostname: '^(?:bgm\\.tv|bangumi\\.tv|chii\\.in)$' }),
        item('wiki', '维基', '^/user/[^/]+/wiki/?$', { hostname: '^(?:bgm\\.tv|bangumi\\.tv|chii\\.in)$' })
      ]) }),
      Object.freeze({ title: '单独入口', mode: 'single', items: Object.freeze([item('doujin', '天窗专页', '^/user/[^/]+/?$', { hostname: '^doujin\\.bangumi\\.tv$' })]) }),
      Object.freeze({ title: '账户工具', mode: 'group', items: Object.freeze([
        item('notifications', '提醒', '^/notify/all/?$'), item('mail', '短信', '^/pm/?$'), item('settings', '设置', '^/settings/?$')
      ]) }),
      Object.freeze({ title: '单独入口', mode: 'single', items: Object.freeze([
        item('customize', '个性化', '^/__customize__/?$', { selector: 'a.toggle-customize' }), item('logout', '登出', '^/logout(?:/.*)?$')
      ]) })
    ]) })
  });

  globalThis.BangumiCleanHoverMenuRules = Object.freeze({ menus });
  const defaults = globalThis.BangumiCleanDefaults;
  if (defaults) {
    for (const [menuKey, menu] of Object.entries(menus)) {
      for (const section of menu.sections) {
        for (const entry of section.items) defaults[`hoverMenuHide_${menuKey}_${entry.key}`] = false;
      }
    }
  }
})();
