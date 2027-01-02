import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';

const root = resolve(new URL('..', import.meta.url).pathname);
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const packageJson = JSON.parse(read('package.json'));

function loadGlobalScript(path, name) {
  const sandbox = { globalThis: {}, URL };
  vm.runInNewContext(read(path), sandbox);
  return sandbox.globalThis[name];
}

test('manifest and package versions stay in sync', () => {
  assert.equal(manifest.version, packageJson.version);
  assert.equal(packageJson.version, '0.2.13');
});

test('manifest is a Chrome Manifest V3 extension with document_start scripts', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.background?.service_worker);
  assert.ok(manifest.permissions.includes('storage'));
  assert.equal(manifest.content_scripts[0].run_at, 'document_start');
});

test('all declared extension icons and assets exist', () => {
  for (const path of Object.values(manifest.icons)) assert.equal(existsSync(resolve(root, path)), true, `missing ${path}`);
  assert.equal(existsSync(resolve(root, manifest.action.default_popup)), true);
  assert.equal(existsSync(resolve(root, manifest.background.service_worker)), true);
  for (const script of manifest.content_scripts.flatMap((entry) => entry.js)) assert.equal(existsSync(resolve(root, script)), true, `missing ${script}`);
  for (const stylesheet of manifest.content_scripts.flatMap((entry) => entry.css || [])) assert.equal(existsSync(resolve(root, stylesheet)), true, `missing ${stylesheet}`);
});

test('content scripts are limited to Bangumi domains', () => {
  const matches = manifest.content_scripts.flatMap((entry) => entry.matches);
  assert.deepEqual(matches, ['https://bgm.tv/*', 'https://bangumi.tv/*', 'https://chii.in/*']);
});

test('media landing pages and /browser listing pages are separate route contexts', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  for (const type of ['anime', 'book', 'music', 'game', 'real']) {
    assert.equal(rules.detectChannelType(`/${type}`), type);
    assert.equal(rules.isChannelHomePath(`/${type}`), true);
    assert.equal(rules.isBrowserPath(`/${type}/browser?sort=rank`), true);
    assert.equal(rules.isBrowserPath(`/${type}/browser`), true);
    assert.equal(rules.isBrowserPath(`/${type}`), false);
    assert.equal(rules.isBrowserPath(`/${type}/blog`), false);
    assert.equal(rules.isChannelHomePath(`/${type}/browser`), false);
  }
  assert.equal(rules.detectChannelType('/subject/1'), null);
  assert.equal(rules.isBrowserPath('/subject/1'), false);
  assert.equal(rules.isChannelHomePath('/'), false);
});

test('strict path classification keeps homepage, channel, browser, subject and person pages isolated', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  assert.deepEqual({ ...rules.classifyPath('/') }, { kind: 'home', channel: null });
  assert.deepEqual({ ...rules.classifyPath('/anime?from=top') }, { kind: 'channelHome', channel: 'anime' });
  assert.deepEqual({ ...rules.classifyPath('/book/browser?sort=rank') }, { kind: 'browser', channel: 'book' });
  assert.deepEqual({ ...rules.classifyPath('/subject/554779') }, { kind: 'subject', channel: null });
  assert.deepEqual({ ...rules.classifyPath('/character/133206') }, { kind: 'person', channel: null, entityType: 'character' });
  assert.deepEqual({ ...rules.classifyPath('/person/7768') }, { kind: 'person', channel: null, entityType: 'person' });
  for (const path of ['/anime/blog', '/anime/tag', '/subject/554779/reviews', '/user/620182', '/calendar', '/mono/']) {
    assert.equal(rules.classifyPath(path).kind, 'other', `${path} must not inherit another page type`);
  }
  for (const host of ['bangumi.tv', 'bgm.tv', 'chii.in']) assert.equal(rules.isSupportedHost(host), true);
  for (const host of ['example.com', 'm.bangumi.tv', 'notbangumi.tv']) assert.equal(rules.isSupportedHost(host), false);
});


test('all supported hosts share the exact same page-path policy', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  const routes = [
    ['/', 'home'],
    ['/anime/', 'channelHome'],
    ['/book/browser', 'browser'],
    ['/music/browser/page/2', 'browser'],
    ['/game', 'channelHome'],
    ['/real/browser?sort=rank#list', 'browser'],
    ['/subject/554779/', 'subject'],
    ['/character/133206', 'person'],
    ['/person/7768?view=collections', 'person']
  ];
  for (const host of ['bangumi.tv', 'bgm.tv', 'chii.in']) {
    assert.equal(rules.isSupportedHost(host), true);
    for (const [path, expected] of routes) {
      assert.equal(rules.classifyPath(path).kind, expected, `${host}${path}`);
    }
  }
  for (const path of [
    '/anime/blog', '/anime/tag', '/anime/browser-extra', '/book/browserXYZ',
    '/subject/554779/reviews', '/subject/not-a-number', '/character/133206/works',
    '/person/7768/blog', '/calendar', '/user/demo', '/mono'
  ]) {
    assert.equal(rules.classifyPath(path).kind, 'other', path);
  }
  for (const host of ['m.bangumi.tv', 'notbangumi.tv', 'example.com']) {
    assert.equal(rules.isSupportedHost(host), false, host);
  }
});

test('subject detail type and top navigation use Bangumi active focus links without requiring the top class', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  const archivedActiveHrefs = {
    anime: 'https://bangumi.tv/anime',
    book: 'https://bangumi.tv/book',
    music: 'https://bangumi.tv/music',
    game: 'https://bangumi.tv/game',
    real: 'https://bangumi.tv/real'
  };
  for (const [type, href] of Object.entries(archivedActiveHrefs)) {
    assert.equal(rules.subjectKindFromNavigationHref(href), type, `${type} active navigation`);
  }
  assert.equal(rules.subjectKindFromNavigationHref('https://bangumi.tv/anime?from=subject'), 'anime');
  assert.equal(rules.subjectKindFromNavigationHref('javascript:void(0);'), null);
  assert.equal(rules.subjectKindFromSchema('v:Movie'), null, 'ambiguous movie schema must not guess anime vs real');
  const source = read('src/content.js');
  assert.match(source, /#headerNeue2 #navMenuNeue > li > a\.focus\[href\]/);
  assert.match(source, /navRoot\.querySelectorAll\(':scope > li > a\[href\]'\)/);
  assert.doesNotMatch(source, /#navMenuNeue > li > a\.top\.focus/);
  assert.match(source, /if \(schemaType === 'movie'\) return null/);
  assert.match(source, /subjectKindFromSchema\(schemaType\)/);
});

test('archived Bangumi watcher headings distinguish the six subject categories', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  const headings = {
    book: '谁读这个系列?',
    music: '谁听这张唱片?',
    game: '谁玩这部游戏?',
    anime: '谁看这部动画?',
    real: '谁看这部影视?',
  };
  for (const [type, heading] of Object.entries(headings)) {
    assert.equal(rules.subjectKindFromWatcherHeading(heading), type, heading);
    assert.equal(rules.subjectSettingForHeading(heading), 'hideWhoWatching', heading);
  }
  assert.equal(rules.subjectSettingForHeading('谁收藏了照井有栖?'), 'hideWhoWatching');
  assert.equal(rules.subjectKindFromWatcherHeading('谁收藏了照井有栖?'), null);
});

test('all five channel heading vocabularies map to independent settings', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  const expected = {
    anime: ['注目动画', '动画日志', '好友最近关注的动画', '所有动画的最新讨论'],
    book: ['注目图书', '图书日志', '好友最近关注的书籍', '所有书籍的最新讨论'],
    music: ['注目音乐', '音乐日志', '好友最近关注的音乐', '所有音乐的最新讨论'],
    game: ['注目游戏', '游戏日志', '好友最近关注的游戏', '所有游戏的最新讨论'],
    real: ['注目三次元', '三次元日志', '好友最近关注的三次元', '所有三次元的最新讨论']
  };
  for (const [type, headings] of Object.entries(expected)) {
    for (const [index, field] of ['hideFeatured', 'hideLogs', 'hideFriends', 'hideLatest'].entries()) {
      assert.equal(rules.channelFieldForHeading(type, headings[index]), field, `${type}: ${headings[index]}`);
    }
    assert.equal(rules.channelFieldForHeading(type, '近期注目 根据最近 30 日标记'), 'hideFeatured');
    assert.equal(rules.channelFieldForHeading(type, `${headings[1]} ...more`), 'hideLogs');
    assert.equal(rules.channelFieldForHeading(type, '分类'), 'hideClassification');
    assert.equal(rules.channelFieldForHeading(type, '来源'), 'hideSource');
    assert.equal(rules.channelFieldForHeading(type, '类型'), 'hideType');
    assert.equal(rules.channelFieldForHeading(type, '时间'), 'hideTime');
    assert.equal(rules.channelFieldForHeading(type, '标签汇总 ...more'), 'hideTags');
  }
  assert.equal(rules.channelFieldForHeading('anime', '每日放送 2026年12月29日 ...more'), 'hideDaily');
  assert.equal(rules.channelFieldForHeading('book', '每日放送'), null);
  assert.deepEqual(Array.from(rules.channelHomeFields('anime')), ['hideFeatured', 'hideLogs', 'hideFriends', 'hideLatest']);
  assert.deepEqual(Array.from(rules.channelHomeFields('book')), ['hideFeatured', 'hideLogs', 'hideFriends', 'hideLatest']);
});

test('homepage yearbook remains hidden only through the all-controls clean preset, with no independent UI option', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  const source = read('src/content.js');
  const popup = read('popup/popup.js');
  assert.equal(rules.homeSettingForHeading('2026社区年鉴'), 'homeHideYearbook');
  assert.equal(rules.homeSettingForHeading('小组话题'), 'homeHideGroupTopics');
  assert.equal(rules.homeSettingForHeading('热门条目讨论'), 'homeHideHotDiscussions');
  assert.equal(rules.homeSettingForHeading('每日放送'), 'homeHideDailyBroadcast');
  assert.equal(rules.homeSettingForHeading('Sumomo Board'), 'homeHideSumomoBoard');
  assert.equal(rules.homeSettingForHeading('超合金组件格纳库'), 'homeHideGadgetGarage');
  assert.equal(rules.homeSettingForHeading('Bangumi 超官方客户端'), 'homeHideOfficialClient');
  assert.ok(!rules.homeGroups.promotion.includes('homeHideYearbook'));
  assert.ok(rules.homeGroups.other.includes('homeHideDailyBroadcast'));
  assert.match(source, /if \(rule\.key === 'homeHideYearbook' \|\| !settings\[rule\.key\]\) continue/);
  assert.match(source, /const cleanPresetActive = cleanPresetKeys\.every/);
  assert.match(source, /if \(cleanPresetActive\)/);
  assert.doesNotMatch(source, /cleanPresetActive && settings\.homeHideYearbook/);
  assert.match(source, /a\[href\*="wrapped\.bgmstat\.us"\]/);
  assert.doesNotMatch(popup, /\['homeHideYearbook',/);
});

test('footer exposes one whole-footer switch while dock shortcuts remain independently controllable', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  const defaults = loadGlobalScript('src/shared/defaults.js', 'BangumiCleanDefaults');
  const popup = read('popup/popup.js');
  const content = read('src/content.js');
  assert.equal(defaults.footerHideAll, true);
  const match = popup.match(/const FOOTER_ITEMS = \[(.*?)\];/s);
  assert.ok(match);
  assert.deepEqual([...match[1].matchAll(/\['([^']+)'/g)].map((item) => item[1]), ['footerHideAll']);
  assert.match(content, /function applyFooterModules\(\)[\s\S]*?if \(!settings\.footerHideAll\) return/);
  assert.match(content, /markHidden\(footerRoot, 'footer:all'\)/);
  assert.deepEqual(Array.from(rules.dockRules, (rule) => rule.key), [
    'dockHideProfile', 'dockHideNotifications', 'dockHideMail', 'dockHideSettings', 'dockHideTheme', 'dockHideSummon'
  ]);
  assert.equal(rules.dockRules.find((rule) => rule.key === 'dockHideTheme').text.test('个性化'), true);
  assert.equal(rules.dockRules.find((rule) => rule.key === 'dockHideProfile').text.test('个人面板'), true);
  assert.equal(rules.dockRules.find((rule) => rule.key === 'dockHideProfile').href.test('/user/demo'), true);
  assert.equal(rules.dockRules.find((rule) => rule.key === 'dockHideProfile').icon.test('/pic/user/l/123.jpg'), true);
  assert.match(read('src/content.js'), /getAttribute\?\.\('src'\)/);
});

test('subject community labels map separately from personal collection controls', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  assert.equal(rules.subjectSettingForHeading('吐槽箱'), 'hideComments');
  assert.equal(rules.subjectSettingForHeading('讨论版'), 'hideDiscussion');
  assert.equal(rules.subjectSettingForHeading('评论'), 'hideReviews');
  assert.equal(rules.subjectSettingForHeading('推荐本条目的目录'), 'hideSubjectCatalogs');
  assert.equal(rules.subjectSettingForHeading('谁读这本书?'), 'hideWhoWatching');
  assert.equal(rules.subjectSettingForHeading('谁看这部动画?'), 'hideWhoWatching');
  assert.equal(rules.subjectSettingForHeading('谁在看'), 'hideWhoWatching');
  assert.equal(rules.subjectSettingForHeading('谁在看这部动画？'), 'hideWhoWatching');
  assert.equal(rules.subjectSettingForHeading('谁在看（12人）'), 'hideWhoWatching');
  assert.equal(rules.subjectSettingForHeading('谁在看（12人）'), 'hideWhoWatching');
  assert.equal(rules.subjectSettingForHeading('收藏盒'), null);
  assert.equal(rules.subjectSettingForHeading('我的评价'), null);
  assert.equal(rules.subjectSettingForHeading('我的完成度'), null);
});

test('channel homepage display modes auto-sync when every matching child switch is enabled', () => {
  const source = read('src/content.js');
  assert.match(source, /const onlyCategoriesKey = RULES\.channelSettingKey\(channel, 'onlyCategories'\)/);
  assert.match(source, /settings\[onlyCategoriesKey\]/);
  assert.match(source, /channel-home:\$\{channel\}:only-categories/);
  assert.match(source, /const onlyContentKey = RULES\.channelSettingKey\(channel, 'onlyContent'\)/);
  assert.match(source, /channel-home:\$\{channel\}:only-content/);
  assert.match(source, /function updateChannelLayoutClasses/);
  assert.match(source, /if \(onlyCategories && !onlyContent/);
  assert.match(source, /else if \(onlyContent && !onlyCategories/);
  const popup = read('popup/popup.js');
  assert.match(popup, /function syncChannelModesFromChildSettings/);
  assert.match(popup, /allCategoriesHidden/);
  assert.match(popup, /allContentHidden/);
  assert.match(popup, /next\[channelKey\(type, 'onlyCategories'\)\] = allCategoriesHidden/);
  assert.match(popup, /next\[channelKey\(type, 'onlyContent'\)\] = allContentHidden/);
  assert.match(source, /context\.kind === 'channelHome'[\s\S]*?applyChannelModules\(context\.channel\)[\s\S]*?applyChannelHomeFilters\(context\.channel\)/);
  assert.match(source, /context\.kind === 'browser'[\s\S]*?applyChannelCardRatingHides\(context\.channel\)/);
});

test('subject top navigation tabs use keys independent from main-page section switches', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  const defaults = loadGlobalScript('src/shared/defaults.js', 'BangumiCleanDefaults');
  const keys = Array.from(rules.subjectNavigationRules, (rule) => rule.key);
  assert.deepEqual(keys, [
    'subjectTabHideChapters', 'subjectTabHideCharacters', 'subjectTabHideStaff', 'subjectTabHideRelated',
    'subjectTabHideComments', 'subjectTabHideReviews', 'subjectTabHideDiscussion', 'subjectTabHideLens', 'subjectTabHideWiki'
  ]);
  for (const key of ['subjectTabHideComments', 'subjectTabHideReviews', 'subjectTabHideDiscussion']) assert.equal(defaults[key], true);
  for (const key of ['subjectTabHideChapters', 'subjectTabHideCharacters', 'subjectTabHideStaff', 'subjectTabHideRelated', 'subjectTabHideLens', 'subjectTabHideWiki']) assert.equal(defaults[key], false);
  assert.equal(rules.subjectSettingForHeading('吐槽箱'), 'hideComments');
  assert.match(read('src/content.js'), /function applySubjectNavigationHides/);
  assert.match(read('src/content.js'), /subject-navigation:\$\{rule\.key\}/);
});

test('subject left information settings are separate for each real Bangumi entity type', () => {
  const defaults = loadGlobalScript('src/shared/defaults.js', 'BangumiCleanDefaults');
  const source = read('src/content.js');
  const byType = globalThis.__unused || loadGlobalScript('src/shared/defaults.js', 'BangumiCleanSubjectLeftFieldsByType');
  assert.ok(defaults.subjectLeftOrder.length >= 70);
  assert.deepEqual(Array.from(defaults.subjectLeftPinned), []);
  for (const type of ['anime', 'book', 'music', 'game', 'real', 'person']) {
    assert.ok(Array.isArray(defaults[`subjectLeftOrder_${type}`]), `${type} order exists`);
    assert.equal(defaults[`subjectLeftOrder_${type}`].at(-2), `subjectLeftHide_${type}_recommendation`);
    assert.equal(defaults[`subjectLeftOrder_${type}`].at(-1), `subjectLeftHide_${type}_whoWatching`);
    assert.deepEqual(Array.from(defaults[`subjectLeftPinned_${type}`]), []);
  }
  assert.ok(byType.book.some((field) => field.key === 'volumeCount'));
  assert.ok(byType.music.some((field) => field.key === 'discCount'));
  assert.ok(byType.game.some((field) => field.key === 'platform'));
  assert.ok(byType.real.some((field) => field.key === 'imdbId'));
  assert.ok(byType.person.some((field) => field.key === 'gender'));
  assert.match(source, /function applySubjectLeftInfo/);
  assert.match(source, /function subjectLeftInfoRoot\(type\)/);
  assert.match(source, /root\.querySelector\('#infobox'\)/);
  assert.match(source, /subjectLeftSettingKey\(type, entry\.field\.key\)/);
  assert.match(source, /document\.createDocumentFragment\(\)/);
  assert.match(source, /currentOrder\.every\(\(node, index\) => node === desiredUnits\[index\]\.element\)/);
  assert.match(source, /:scope > #subjectPanelIndex/);
  assert.match(source, /:scope > #subjectPanelCollect/);
  assert.match(source, /:scope > #crtPanelCollect/);
  assert.doesNotMatch(source, /fetch\([^\n]*(?:sort|order)/i);
});

test('first-run defaults are explicit per page and enable all personal collection status filters', () => {
  const defaults = loadGlobalScript('src/shared/defaults.js', 'BangumiCleanDefaults');
  assert.equal(defaults.enabled, true);
  assert.equal(defaults.theme, 'system');
  for (const key of ['hideComments', 'hideDiscussion', 'hideRating', 'hideReviews', 'hideSubjectCatalogs']) assert.equal(defaults[key], true);
  assert.equal(defaults.hideWhoWatching, false);
  assert.equal(defaults.hideShare, true);
  for (const key of ['homeHideGroupTopics', 'homeHideHotDiscussions', 'homeHideDailyBroadcast', 'homeHideSumomoBoard', 'homeHideGadgetGarage', 'homeHideOfficialClient', 'homeHideActivityFeed', 'homeHidePublishingColumn', 'homeHideOtherActivity']) assert.equal(defaults[key], true);
  assert.equal(defaults.footerHideAll, true);
  const fieldsByType = loadGlobalScript('src/shared/defaults.js', 'BangumiCleanSubjectLeftFieldsByType');
  for (const type of ['anime', 'book', 'music', 'game', 'real', 'person']) {
    assert.equal(defaults[`subjectLeftHide_${type}_recommendation`], true, `${type}.recommendation hidden by default`);
    assert.equal(defaults[`subjectLeftHide_${type}_whoWatching`], true, `${type}.whoWatching hidden by default`);
    for (const field of fieldsByType[type]) assert.equal(defaults[`subjectLeftHide_${type}_${field.key}`], false, `${type}.${field.key} visible by default`);
  }
  for (const key of ['dockHideProfile', 'dockHideNotifications', 'dockHideMail', 'dockHideSettings', 'dockHideTheme', 'dockHideSummon']) assert.equal(defaults[key], false);
  for (const type of ['anime', 'book', 'music', 'game', 'real']) {
    assert.equal(defaults[`channel_${type}_hideFeatured`], false);
    assert.equal(defaults[`channel_${type}_hideCardRatings`], true);
    assert.equal(defaults[`channel_${type}_hideLogs`], false);
    assert.equal(defaults[`channel_${type}_hideFriends`], false);
    assert.equal(defaults[`channel_${type}_onlyContent`], false);
    assert.equal(defaults[`channel_${type}_onlyCategories`], false);
    assert.equal(defaults[`channel_${type}_hideLatest`], true);
    assert.equal(defaults[`channel_${type}_hideClassification`], false);
    assert.equal(defaults[`channel_${type}_minScore`], 0);
    assert.equal(defaults[`channel_${type}_minRatingCount`], 0);
    assert.deepEqual(Array.from(defaults[`channel_${type}_excludeStatuses`]), ['1', '2', '3', '4', '5']);
    assert.equal(defaults[`channel_${type}_excludeStatusesCustomized`], false);
    assert.equal(defaults[`channel_${type}_excludeStatusesEnabled`], true);
  }
});

test('legacy v0.2.6 empty collection defaults migrate to all statuses unless explicitly customized', () => {
  const defaults = loadGlobalScript('src/shared/defaults.js', 'BangumiCleanDefaults');
  const migrations = loadGlobalScript('src/shared/defaults.js', 'BangumiCleanMigrateSettings');
  const legacy = { ...defaults, channel_anime_excludeStatuses: [], channel_book_excludeStatuses: [] };
  const migrated = migrations.migrateStoredSettings(legacy);
  assert.deepEqual(Array.from(migrated.channel_anime_excludeStatuses), ['1', '2', '3', '4', '5']);
  assert.deepEqual(Array.from(migrated.channel_book_excludeStatuses), ['1', '2', '3', '4', '5']);
  const intentionalEmpty = migrations.migrateStoredSettings({
    ...legacy,
    channel_anime_excludeStatusesCustomized: true
  });
  assert.deepEqual(Array.from(intentionalEmpty.channel_anime_excludeStatuses), []);
  assert.deepEqual(Array.from(intentionalEmpty.channel_book_excludeStatuses), ['1', '2', '3', '4', '5']);
});

test('popup reflects the redesigned channel, home, subject and general settings', () => {
  const html = read('popup/popup.html');
  const tabs = [...html.matchAll(/data-tab="(channel|home|subject|general)"/g)].map((match) => match[1]);
  assert.deepEqual(tabs, ['channel', 'home', 'subject', 'general']);
  assert.match(html, /class="tab active"[^>]*data-tab="channel"/);
  assert.match(html, /<h1>条目类型<\/h1>/);
  assert.match(html, /<option value="anime">动画<\/option>/);
  assert.match(html, /<summary class="summary-with-hint">\s*<span class="summary-title">作品列表/);
  assert.match(read('popup/popup.js'), /屏蔽卡片评分/);
  assert.match(html, /仅作用于 \/browser 作品列表。<br>隐藏项目不补位、不加载下一页。/);
  assert.match(html, /id="channelHomeMaster"/);
  assert.match(html, /id="channelOnlyContent"/);
  assert.match(html, /仅内容/);
  assert.match(html, /仅分类/);
  assert.doesNotMatch(html, /仅展示分类/);
  assert.match(html, /分类（右侧）/);
  assert.match(read('popup/popup.js'), /首页清爽模式/);
  assert.match(html, /首页右侧/);
  assert.match(html, /社区相关/);
  assert.match(html, /推广/);
  assert.match(read('popup/popup.js'), /他人动态/);
  assert.match(read('popup/popup.js'), /屏蔽评分/);
  assert.match(html, /不要被作品评分左右你的评分/);
  assert.match(html, /id="subjectRatingSetting" class="subject-rating-setting"><\/div>/);
  assert.match(html, /id="dockSettings" class="dock-settings-row"/);
  assert.match(read('popup/popup.css'), /nav-secondary-row \{ display: grid; grid-template-columns: repeat\(6, minmax\(0, 1fr\)\)/);
  assert.match(read('popup/popup.css'), /\.filter-works > summary \.summary-hint[\s\S]*?285px/);
  assert.match(html, /顶部屏蔽/);
  assert.match(html, /左侧详细栏目/);
  assert.match(html, /右下角工具栏/);
  assert.match(html, /恢复默认/);
  assert.match(html, /Bangumi-filtering-plugin/);
  const popupJs = read('popup/popup.js');
  assert.match(html, /仅分类/);
  assert.match(popupJs, /homeHideOtherActivity/);
  assert.match(popupJs, /subjectTabHideComments/);
  assert.match(popupJs, /subjectLeftOrder/);
  assert.match(popupJs, /dragstart/);
  assert.doesNotMatch(popupJs, /一键屏蔽/);
});

test('accordion arrows, four-column subject quick controls and six equal secondary nav controls are present', () => {
  const css = read('popup/popup.css');
  const html = read('popup/popup.html');
  const source = read('src/content.js');
  assert.match(css, /\.accordion summary::before[\s\S]*?content: '▶'/);
  assert.match(css, /\.accordion\[open\] > summary::before/);
  assert.match(css, /\.subject-quick-row \{ display: grid; grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.nav-secondary-row \{ display: grid; grid-template-columns: repeat\(6, minmax\(0, 1fr\)\)/);
  assert.match(source, /#headerNeue2 #headerSearchWrapper, #headerNeue2 label\.search-menu-compact/);
  assert.match(source, /#headerNeue2 \.idBadgerNeue > a\.avatar\[href\*=\"\/user\/\"\]/);
  assert.match(html, /id=\"navSecondarySettings\"/);
});

test('browser-only filtering is enforced by exact route context and first-paint styles', () => {
  const source = read('src/content.js');
  const css = read('src/content.css');
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  for (const host of ['bangumi.tv', 'bgm.tv', 'chii.in']) assert.equal(rules.isSupportedHost(host), true);
  for (const host of ['example.com', 'm.bangumi.tv', 'notbangumi.tv']) assert.equal(rules.isSupportedHost(host), false);
  assert.match(source, /const bootContext = RULES\.classifyPath/);
  assert.match(source, /context\.kind === 'browser'/);
  assert.match(source, /pageContext\(\)\.kind !== 'browser'/);
  assert.match(source, /applyChannelCardRatingHides\(context\.channel\)/);
  assert.match(css, /bgc-kind-browser #columnA \.rateInfo/);
  assert.doesNotMatch(css, /bgc-kind-channel #columnA/);
});

test('right-side filters hide heading and adjacent options independently, not the shared sidebar', () => {
  const source = read('src/content.js');
  assert.match(source, /function findFilterHeadingPair/);
  assert.match(source, /function applyChannelHomeFilters/);
  assert.match(source, /channel-home-filter:\$\{channel\}:\$\{field\}/);
  assert.match(source, /const rightColumn = document\.querySelector\('#columnSubjectBrowserB, #columnB, #columnRight, \.columnB'\)/);
  assert.doesNotMatch(source, /function applyChannelBrowserFilters/);
  assert.doesNotMatch(source, /markHidden\(findModuleContainer\(heading/);
});

test('home clean mode hides the full right column; individual modules remain independent outside clean mode', () => {
  const source = read('src/content.js');
  assert.match(source, /function findHomeSidebarModule/);
  assert.match(source, /section && section !== sidebar/);
  assert.match(source, /allKnownRightSideHidden/);
  assert.match(source, /markHidden\(sidebar, 'home:right-sidebar-clean-mode'\)/);
  assert.match(source, /if \(cleanPresetActive\)/);
  assert.match(source, /function findHomeActivityTabs/);
  assert.match(source, /function findHomeOtherActivity/);
  assert.match(source, /function findPublishColumn/);
  assert.match(source, /timelineRoot\.querySelector\('#tmlContent'\)/);
  assert.match(source, /home:activity-tabs/);
  assert.match(source, /home:publishing-column/);
  assert.match(source, /home:other-activity/);
  assert.doesNotMatch(source, /home:activity-and-publishing/);
});

test('subject public rating filtering includes the supplied rating panel rule but protects personal controls', () => {
  const source = read('src/content.js');
  const css = read('src/content.css');
  assert.match(source, /#panelInterestWrapper > div\.SidePanel\.png_bg:first-child > div:last-child/);
  assert.match(source, /function isInsidePersonalControl/);
  assert.match(source, /hasPersonalControls\(section\)/);
  assert.match(source, /我的评价\|我的評價\|我的评分\|我的評分\|我的完成度/);
  assert.match(css, /bgc-kind-subject #panelInterestWrapper/);
  assert.doesNotMatch(css, /#interest_segs \.my_score\s*\{/);
  assert.doesNotMatch(css, /#interest_segs form\s*\{/);
});

test('channel card ratings are scanned per subject card and filter cards use browser result roots', () => {
  const source = read('src/content.js');
  assert.match(source, /function looksLikePublicCardRating/);
  assert.match(source, /const cards = getSubjectCards\(\)/);
  assert.match(source, /document\.querySelector\('#browserItemList'\)/);
  assert.match(source, /: \[\.\.\.document\.querySelectorAll\('#browserItemListA, #browserList, #columnSubjectBrowserA'\)\]/);
  assert.doesNotMatch(source.match(/function getSubjectCards\(\)[\s\S]*?function requestSubjectMeta/)[0], /#columnA/);
  assert.match(source, /channel:\$\{channel\}:card-rating/);
  assert.match(source, /#columnSubjectBrowserA/);
});

test('content script starts at document_start and observes inserted modules', () => {
  const source = read('src/content.js');
  assert.match(source, /document\.documentElement\.classList\.add\('bgc-boot', `bgc-kind-\$\{bootContext\.kind/);
  assert.match(source, /new MutationObserver\(\(\) => queueScan\(false\)\)/);
  assert.match(source, /BANGUMI_CLEAN_GET_USER_STATUS_SUBJECT_IDS/);
  assert.match(source, /hideSubjectCatalogs/);
  assert.match(source, /applyDockHides\(\)/);
});


test('browser-card data parser matches the real unfiltered Bangumi anime and book card excerpts', () => {
  const parser = loadGlobalScript('src/shared/browser-card-data.js', 'BangumiCleanBrowserCardData');
  const animeFixture = read('tests/fixtures/browser-anime-card.html');
  const bookFixture = read('tests/fixtures/browser-book-uncollected.html');
  assert.match(animeFixture, /#?collectBlock_554779/);
  assert.match(animeFixture, /<small class="fade">7\.8<\/small>/);
  assert.match(animeFixture, /<span class="tip_j">\(7492人评分\)<\/span>/);
  assert.match(bookFixture, /class="collectMenu"/);
  const rating = parser.parseRating('7.8', '(7492人评分)');
  assert.deepEqual(JSON.parse(JSON.stringify(rating)), { score: 7.8, total: 7492 });
  assert.deepEqual(JSON.parse(JSON.stringify(parser.parseRating('9.4', '(1,932人评分)'))), { score: 9.4, total: 1932 });
  const animeStatuses = [['1', '想看'], ['2', '看过'], ['3', '在看'], ['4', '搁置'], ['5', '抛弃']];
  const bookStatuses = [['1', '想读'], ['2', '读过'], ['3', '在读'], ['4', '搁置'], ['5', '抛弃']];
  const gameStatuses = [['1', '想玩'], ['2', '玩过'], ['3', '在玩'], ['4', '搁置'], ['5', '抛弃']];
  assert.deepEqual(JSON.parse(JSON.stringify(parser.parseCollectionStatus('已看过', animeStatuses))), { known: true, status: '2' });
  assert.deepEqual(JSON.parse(JSON.stringify(parser.parseCollectionStatus('已读过', bookStatuses))), { known: true, status: '2' });
  assert.deepEqual(JSON.parse(JSON.stringify(parser.parseCollectionStatus('已玩过', gameStatuses))), { known: true, status: '2' });
  assert.equal(parser.parseCollectionStatus('未知状态', animeStatuses).known, false);
});

test('browser card filtering is synchronous and uses only official list cards before API fallback', () => {
  const source = read('src/content.js');
  const getCards = source.match(/function getSubjectCards\(\)[\s\S]*?function requestSubjectMeta/)[0];
  const filterCards = source.match(/function filterChannelCards\(channel\)[\s\S]*?function applySettings/)[0];
  assert.match(getCards, /document\.querySelector\('#browserItemList'\)/);
  assert.match(getCards, /li\.item a\[href\*="\/subject\/"\]/);
  assert.doesNotMatch(getCards, /#columnA/);
  assert.match(filterCards, /First pass is fully synchronous/);
  assert.match(filterCards, /parseRatingFromBrowserCard\(firstCard\)/);
  assert.match(filterCards, /parseCollectionStatusFromBrowserCard\(firstCard, channel\)/);
  assert.match(filterCards, /requestSubjectMeta/);
  assert.match(filterCards, /requestUserStatusIds/);
  assert.doesNotMatch(filterCards, /setTimeout\([^\n]*filter/i);
});

test('collection status master switch and its Chrome command share the same per-channel storage key', () => {
  const manifest = JSON.parse(read('manifest.json'));
  const background = read('src/background.js');
  const popup = read('popup/popup.js');
  assert.equal(manifest.commands['toggle-collection-filter'].suggested_key.default, 'Alt+Shift+U');
  assert.equal(manifest.commands['toggle-extension'].suggested_key.default, 'Alt+Shift+K');
  assert.match(background, /chrome\.commands\.onCommand\.addListener/);
  assert.match(background, /channel_\$\{channel\}_excludeStatusesEnabled/);
  assert.match(popup, /rules\.statusFilterEnabledKey\(activeChannel\)/);
  assert.match(popup, /#channelStatusMaster/);
  assert.match(popup, /toggle-collection-filter/);
  assert.match(popup, /chrome:\/\/extensions\/shortcuts/);
});

test('popup dynamically displays Chrome-assigned shortcuts and remembers tabs, selectors, accordion state and scroll', () => {
  const popup = read('popup/popup.js');
  const html = read('popup/popup.html');
  assert.match(popup, /chrome\.commands\.getAll/);
  assert.match(popup, /extensionShortcutLink/);
  assert.match(popup, /collectionShortcutLink/);
  assert.match(popup, /localStorage\.getItem\(POPUP_STATE_KEY\)/);
  assert.match(popup, /localStorage\.setItem\(POPUP_STATE_KEY/);
  assert.match(popup, /scrollByTab/);
  assert.match(popup, /document\.addEventListener\('toggle'/);
  assert.match(popup, /window\.addEventListener\('pagehide'/);
  for (const id of ['channel-list-accordion', 'channel-home-accordion', 'home-bottom-comments-accordion', 'home-right-accordion', 'subject-top-accordion']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /id="extensionShortcutLink"/);
  assert.match(html, /id="collectionShortcutLink"/);
});

test('home composer filtering targets the complete actual TsukkmiBox wrapper from the unfiltered homepage', () => {
  const fixture = read('tests/fixtures/homepage-composer.html');
  const source = read('src/content.js');
  assert.match(fixture, /id="columnTimelineInnerWrapper"/);
  assert.match(fixture, /class="TsukkmiBox clearit"/);
  assert.match(fixture, /id="SayFrom"/);
  assert.match(fixture, /id="submitBtnO"/);
  assert.match(source, /directMatch\.closest\('\.TsukkmiBox'\)/);
  assert.match(source, /timelineRoot\?\.contains\(composer\)/);
  assert.match(source, /!canonicalForm\.closest\('#prgManager, #headerNeue2'\)/);
  assert.doesNotMatch(source, /!canonicalForm\.closest\('#prgManager, #home_tml, #headerNeue2'\)/);
  assert.match(source, /function findHomeActivityTabs\(\)[\s\S]*?#timelineTabs/);
  assert.match(source, /function findHomeOtherActivity\(\)[\s\S]*?#tmlContent/);
});

test('subject quick controls synchronize each complete community module with its tab and reflect the active state', () => {
  const fixture = read('tests/fixtures/subject-community-sections.html');
  const source = read('src/content.js');
  assert.match(fixture, /class="subject_section"><h2 class="subtitle">评论/);
  assert.match(fixture, /class="subject_section"><h2 class="subtitle">讨论版/);
  assert.match(fixture, /class="subject_section"><h2 class="subtitle">吐槽箱/);
  assert.match(source, /const section = heading\.closest\('\.subject_section'\)/);
  assert.match(source, /if \(!settings\[rule\.key\]\) continue/);
  assert.doesNotMatch(source, /pairedMainKey && settings\[pairedMainKey\]/);
  const popup = read('popup/popup.js');
  assert.match(popup, /hideComments: 'subjectTabHideComments'/);
  assert.match(popup, /hideReviews: 'subjectTabHideReviews'/);
  assert.match(popup, /hideDiscussion: 'subjectTabHideDiscussion'/);
  assert.match(popup, /const pairedSubjectTab = SUBJECT_QUICK_TAB_PAIRS\[key\]/);
  assert.match(popup, /if \(pairedSubjectTab\) patch\[pairedSubjectTab\] = patch\[key\]/);
  assert.match(popup, /function updateSettingControlStates\(\)/);
  assert.match(popup, /updateSettingControlStates\(\);/);
  assert.match(source, /stored\?\.subjectQuickTabSyncMigrated !== true/);
  const defaultsSource = read('src/shared/defaults.js');
  assert.match(defaultsSource, /subjectQuickTabSyncMigrated !== true/);
  assert.match(defaultsSource, /migrated\[tabKey\] = Boolean\(migrated\[quickKey\]\)/);
  assert.match(source, /subjectQuickTabSyncMigrated: true/);
});

test('legacy homepage fill-card feature is fully removed from the current UI and content styles', () => {
  const content = read('src/content.js');
  const css = read('src/content.css');
  const popup = read('popup/popup.js');
  const html = read('popup/popup.html');
  const defaults = loadGlobalScript('src/shared/defaults.js', 'BangumiCleanDefaults');
  assert.equal(Object.hasOwn(defaults, 'homeFillProgressCards'), false);
  assert.doesNotMatch(content, /updateHomeProgressManagerHeight|bgc-home-fill-progress/);
  assert.doesNotMatch(css, /bgc-home-fill-progress|prgManagerMain/);
  assert.doesNotMatch(popup, /homeFillProgressCards|homeFillCards/);
  assert.doesNotMatch(html, /homeFillCards|铺满卡片/);
});

test('hover navigation rules cover five media menus plus people, groups, explore and the avatar menu', () => {
  const rules = loadGlobalScript('src/shared/hover-menu-rules.js', 'BangumiCleanHoverMenuRules');
  const menus = rules.menus;
  for (const key of ['anime', 'book', 'music', 'game', 'real', 'people', 'group', 'explore', 'my']) {
    assert.ok(menus[key], `missing hover menu ${key}`);
    assert.ok(menus[key].sections.length > 0);
  }
  assert.deepEqual(Array.from(menus.anime.sections[0].items, (item) => item.label), ['近期注目', '排行榜', '分类浏览', '动画标签']);
  assert.equal(menus.anime.sections.at(-1).title, '我看');
  assert.deepEqual(Array.from(menus.anime.sections.at(-1).items, (item) => item.label), ['在看', '想看', '看过', '搁置', '抛弃']);
  assert.equal(menus.book.sections.at(-1).title, '我读');
  assert.equal(menus.music.sections.at(-1).title, '我听');
  assert.equal(menus.game.sections.at(-1).title, '我玩');
  assert.equal(menus.real.sections.at(-1).title, '我看');
  assert.ok(menus.my.sections.flatMap((section) => section.items).some((item) => item.label === '个性化'));
  const source = read('src/content.js');
  assert.match(source, /function applyHoverMenuHides\(\)/);
  assert.match(source, /#badgeUserPanel/);
  assert.match(source, /hoverMenuHide_\$\{menuKey\}_\$\{entry\.key\}/);
  assert.match(source, /applyHoverMenuHides\(\);/);
  assert.doesNotMatch(source, /ensureHoverMenuOverlay|renderHoverMenuOverlay|positionHoverMenuOverlay/);
  assert.doesNotMatch(source, /mouseenter|mouseleave|document\.body\.append\(panel\)/);
  assert.doesNotMatch(read('src/content.css'), /bgc-hover-overlay|bgc-hover-panel/);
});

test('hover hiding controls live under General top navigation with fixed equal panels and no on-page hover UI', () => {
  const html = read('popup/popup.html');
  const popup = read('popup/popup.js');
  const css = read('popup/popup.css');
  assert.doesNotMatch(html, /data-tab="hover"|id="tab-hover"/);
  assert.match(html, /data-tab="general"/);
  assert.ok(html.indexOf('id="navSecondarySettings"') < html.indexOf('id="hoverSettingsPanels"'));
  assert.ok(html.indexOf('id="hoverSettingsPanels"') < html.indexOf('id="footerSettings"'));
  assert.match(html, /id="hoverLeftMenu"/);
  assert.match(html, /id="hoverRightMenu"/);
  assert.match(html, /option value="anime"/);
  assert.match(html, /option value="my"/);
  assert.match(popup, /popupUiState\.activeTab === 'hover' \? 'general'/);
  assert.match(popup, /activeHoverLeft[\s\S]*?: 'anime'/);
  assert.match(popup, /activeHoverRight[\s\S]*?: 'my'/);
  assert.match(popup, /'toggle-row hover-switch-row'/);
  assert.match(popup, /const row = toggleRow\([\s\S]*?entry\.label[\s\S]*?'toggle-row hover-switch-row'/);
  assert.doesNotMatch(popup, /hover-item-label|className = 'hover-switch-row'/);
  assert.match(css, /\.toggle-row\.active \.switch-visual \{ background: var\(--pink-strong\); \}/);
  assert.doesNotMatch(css, /\.hover-switch-row\.active/);
  assert.doesNotMatch(popup, /hover-item-icon|textContent = '›'/);
  assert.match(popup, /Math\.max\(\.\.\.Object\.values\(hoverRules\.menus\)\.map\(getHoverMenuContentHeight\)\)/);
  assert.match(popup, /setFixedHoverPanelHeight\(\)/);
  assert.match(popup, /renderHoverMenus\(\);[\s\S]*?renderRows\(document\.querySelector\('#footerSettings'\)/);
  assert.match(css, /\.hover-panels \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.hover-panel \{[^}]*height: calc\(var\(--hover-panel-content-height/);
  assert.match(css, /\.hover-panel-content \{[^}]*height: var\(--hover-panel-content-height/);
  assert.match(css, /\.accordion:not\(\[open\]\) > summary \{ min-height: 29px/);
  assert.match(css, /\.summary-title[^}]*text-align: left/);
  assert.match(html, /经过个人喜好或第三方脚本重新排版后/);
});

test('macOS uploader is executable source material and refuses destructive remote operations', () => {
  const script = read('upload-to-github.sh');
  assert.match(script, /^#!\/usr\/bin\/env bash/m);
  assert.match(script, /trustps0912-ux\/Bangumi-filtering-plugin/);
  assert.match(script, /npm test/);
  assert.match(script, /npm run build/);
  assert.match(script, /NODE_MAJOR/);
  assert.match(script, /Node\.js 20 or later is required/);
  assert.match(script, /git config user\.name/);
  assert.match(script, /git config user\.email/);
  assert.doesNotMatch(script, /Configure your Git author name first/);
  assert.match(script, /gh auth setup-git/);
  assert.match(script, /git push origin main/);
  assert.match(script, /git push origin "\$TAG"/);
  assert.match(script, /rm -rf -- "\$WORK_DIR\/bootstrap"/);
  assert.match(script, /rm -f -- "\$WORK_DIR\/\.github\/workflows\/bootstrap-source\.yml"/);
  assert.match(script, /never use rsync --delete/);
  assert.match(script, /already exists/);
  assert.match(script, /BANGUMI_GIT_REMOTE/);
  assert.doesNotMatch(script, /push --force|push -f|--force/);
  assert.doesNotMatch(script, /rsync -a --delete/);
});

test('channel tag summary hides its entire safe module and recognizes the live Bangumi heading wording', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  const source = read('src/content.js');
  assert.equal(rules.channelFieldForHeading('anime', '标签汇总 ...more'), 'hideTags');
  assert.equal(rules.channelFieldForHeading('anime', '标签汇总 … more'), 'hideTags');
  assert.match(source, /function findTagSummaryModule/);
  assert.match(source, /const tagModule = field === 'hideTags'/);
});

test('tag modules tolerate duplicate title wrappers but never swallow neighboring filter types', () => {
  const source = read('src/content.js');
  assert.match(source, /const mappedFields = new Set\(mappedHeadings\.map\(\(\{ field \}\) => field\)\)/);
  assert.match(source, /mappedFields\.size === 1 && mappedFields\.has\('hideTags'\)/);
  assert.match(source, /isVerifiedTagModule \|\| node\.querySelectorAll\(HEADING_SELECTOR\)\.length <= 1/);
});

test('homepage composer expands only around a single explicit editor and keeps timeline replies separate', () => {
  const source = read('src/content.js');
  assert.match(source, /function findPublishColumn/);
  assert.match(source, /说点什么\|寫點什麼\|写点什么/);
  assert.match(source, /editorCount > 1 \|\| formCount > 1/);
  assert.match(source, /publishAction \|\| composerClass/);
  assert.match(source, /current\.querySelector\('#timeline, #tmlContent #timeline/);
});

test('dock matching includes nested tooltip text for current Bangumi icon-only entries', () => {
  const source = read('src/content.js');
  assert.match(source, /const descendantLabels = iconNodes\.map/);
  assert.match(source, /control\.getAttribute\('data-tooltip'\).*descendantLabels/s);
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  assert.equal(rules.dockRules.find((rule) => rule.key === 'dockHideTheme').text.test('个性化'), true);
});

test('channel display modes stretch the selected column and are scoped to direct channel-home routes', () => {
  const css = read('src/content.css');
  const source = read('src/content.js');
  assert.match(css, /html\.bgc-channel-only-content #columnB[\s\S]*?display: none/);
  assert.match(css, /html\.bgc-channel-only-categories #columnB[\s\S]*?width: 100%/);
  assert.match(source, /updateChannelLayoutClasses\(context, Boolean\(settings\.enabled\)\)/);
  assert.match(source, /context\.kind !== 'channelHome'/);
});

test('subject recommendation and watcher blocks default to the end and use switch visuals', () => {
  const defaults = loadGlobalScript('src/shared/defaults.js', 'BangumiCleanDefaults');
  const popup = read('popup/popup.js');
  const css = read('popup/popup.css');
  assert.equal(defaults.subjectLeftOrder.at(-2), 'hideSubjectCatalogs');
  assert.equal(defaults.subjectLeftOrder.at(-1), 'hideWhoWatching');
  assert.match(popup, /left-hide-switch/);
  assert.match(css, /\.left-hide-switch\.active span/);
  assert.doesNotMatch(css, /\.left-hide-button/);
});

test('status filter uses official API collection status identifiers per media type', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  const expected = { anime: 2, book: 1, music: 3, game: 4, real: 6 };
  for (const [type, subjectType] of Object.entries(expected)) {
    assert.equal(rules.channels[type].subjectType, subjectType);
    assert.equal(rules.channels[type].statusLabels.length, 5);
    assert.equal(rules.statusFilterKey(type), `channel_${type}_excludeStatuses`);
  }
  const background = read('src/background.js');
  assert.match(background, /\/v0\/users\/\$\{encodeURIComponent\(username\)\}\/collections/);
  assert.match(background, /return \{ available: false, ids: \[\] \}/);
});

test('channel mode cards are identical and selecting either mode drives its matching lower controls', () => {
  const html = read('popup/popup.html');
  const css = read('popup/popup.css');
  const popup = read('popup/popup.js');
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  const defaults = loadGlobalScript('src/shared/defaults.js', 'BangumiCleanDefaults');
  const content = read('src/content.js');
  const buttonClasses = [...html.matchAll(/<button id="channel(?:OnlyContent|HomeMaster)" class="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(buttonClasses.length, 2);
  assert.equal(buttonClasses[0], buttonClasses[1]);
  assert.match(css, /grid-template-rows: 68px/);
  assert.match(css, /height: 68px/);
  assert.match(popup, /function channelModeFlags\(type, mode\)/);
  assert.match(popup, /function channelModePatch\(type, mode, enabled\)/);
  assert.match(popup, /for \(const field of channelModeFlags\(type, mode\)\) patch\[channelKey\(type, field\)\] = enabled/);
  assert.deepEqual(Array.from(rules.channelHomeFields('anime')), ['hideFeatured', 'hideLogs', 'hideFriends', 'hideLatest']);
  for (const field of ['hideClassification', 'hideSource', 'hideType', 'hideTime', 'hideTags']) {
    assert.equal(defaults[`channel_anime_${field}`], false);
  }
  assert.match(content, /if \(onlyCategories && !onlyContent[\s\S]*?markHidden\(leftColumn/);
  assert.match(content, /else if \(onlyContent && !onlyCategories[\s\S]*?markHidden\(rightColumn/);
});

test('profile dock detection scans root controls, nested hrefs, alternate text and profile-shaped wrappers', () => {
  const source = read('src/content.js');
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  assert.match(source, /if \(root\.matches\(interactiveSelector\) && root\.querySelectorAll\(interactiveSelector\)\.length === 0\) controls\.add\(root\)/);
  assert.match(source, /node\.getAttribute\?\.\('data-href'\)/);
  assert.match(source, /node\.getAttribute\?\.\('alt'\)/);
  assert.match(source, /\[class\*="dock" i\]\[class\*="user" i\]/);
  assert.equal(rules.dockRules.find((rule) => rule.key === 'dockHideProfile').href.test('/user/demo'), true);
  assert.equal(rules.dockRules.find((rule) => rule.key === 'dockHideProfile').icon.test('/pic/user/l/123.jpg'), true);
  assert.match(read('src/content.js'), /getAttribute\?\.\('src'\)/);
});

test('who-watches module hiding ignores harmless module buttons but still protects personal collection forms', () => {
  const source = read('src/content.js');
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  assert.equal(rules.subjectSettingForHeading('谁在看'), 'hideWhoWatching');
  assert.equal(rules.subjectSettingForHeading('谁在看这部动画？'), 'hideWhoWatching');
  assert.equal(rules.subjectSettingForHeading('谁在看（12人）'), 'hideWhoWatching');
  assert.match(source, /const protectedCollectionControls = current\.matches\(PERSONAL_CONTROL_ROOTS\) \|\| Boolean\(current\.querySelector\(PERSONAL_CONTROL_ROOTS\)\)/);
  assert.match(source, /if \(otherSpecialHeading \|\| length > 10000 \|\| protectedCollectionControls\) continue/);
  assert.match(source, /markHidden\(unit\.element, `subject-left:\$\{type\}:\$\{unit\.key\}`\)/);
});

test('user collection status parser accepts Bangumi paged response data', async () => {
  let listener;
  const storage = new Map();
  const sandbox = {
    importScripts: () => {},
    chrome: {
      storage: {
        local: {
          get: async (key) => Object.fromEntries([key].filter((k) => storage.has(k)).map((k) => [k, storage.get(k)])),
          set: async (items) => { for (const [key, value] of Object.entries(items)) storage.set(key, value); }
        }
      },
      runtime: { onMessage: { addListener: (callback) => { listener = callback; } } }
    },
    fetch: async () => ({
      ok: true,
      json: async () => ({
        total: 2, limit: 100, offset: 0,
        data: [{ subject_id: 101, type: 1 }, { subject_id: 202, type: 1 }]
      })
    }),
    URL, AbortController, setTimeout, clearTimeout, Promise, Map, Set, Date, Number, Object, Array
  };
  vm.runInNewContext(read('src/background.js'), sandbox);
  const response = await new Promise((resolve) => {
    listener({ type: 'BANGUMI_CLEAN_GET_USER_STATUS_SUBJECT_IDS', username: 'demo-user', subjectType: 2, statusTypes: [1] }, {}, resolve);
  });
  assert.equal(response.available, true);
  assert.deepEqual(Array.from(response.idsByStatus['1']), [101, 202]);
});

test('v0.2.15 popup UI uses compact hints and naturally sized native hover-menu panels', () => {
  const html = read('popup/popup.html');
  const css = read('popup/popup.css');
  assert.match(html, /trustps0912-ux\.github\.io\/Bangumi-filtering-plugin/);
  assert.doesNotMatch(html, /仅作用于 \/browser 作品列表/);
  assert.doesNotMatch(html, /只隐藏鼠标悬停后展开的原生子菜单项目/);
  assert.doesNotMatch(html, /hover-panel-note/);
  assert.match(css, /grid-template-columns: 9px max-content minmax\(0, 1fr\)/);
  assert.match(css, /\.hover-panel \{[^}]*height: auto/);
  assert.match(css, /\.hover-panel-content \{[^}]*height: auto; overflow: visible/);
  assert.doesNotMatch(css, /\.hover-panel-content[^}]*overflow-y: auto/);
});
