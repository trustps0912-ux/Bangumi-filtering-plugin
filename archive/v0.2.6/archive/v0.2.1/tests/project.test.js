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
  const sandbox = { globalThis: {} };
  vm.runInNewContext(read(path), sandbox);
  return sandbox.globalThis[name];
}

test('manifest and package versions stay in sync', () => {
  assert.equal(manifest.version, packageJson.version);
});

test('manifest is a Chrome Manifest V3 extension with document_start scripts', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.background?.service_worker);
  assert.ok(manifest.permissions.includes('storage'));
  assert.equal(manifest.content_scripts[0].run_at, 'document_start');
});

test('all declared extension icons exist', () => {
  for (const path of Object.values(manifest.icons)) {
    assert.equal(existsSync(resolve(root, path)), true, `missing ${path}`);
  }
});

test('all popup and content-script assets exist', () => {
  assert.equal(existsSync(resolve(root, manifest.action.default_popup)), true);
  assert.equal(existsSync(resolve(root, manifest.background.service_worker)), true);
  for (const script of manifest.content_scripts.flatMap((entry) => entry.js)) {
    assert.equal(existsSync(resolve(root, script)), true, `missing ${script}`);
  }
  for (const stylesheet of manifest.content_scripts.flatMap((entry) => entry.css || [])) {
    assert.equal(existsSync(resolve(root, stylesheet)), true, `missing ${stylesheet}`);
  }
});

test('content scripts are limited to Bangumi domains', () => {
  const matches = manifest.content_scripts.flatMap((entry) => entry.matches);
  assert.deepEqual(matches, ['https://bgm.tv/*', 'https://bangumi.tv/*', 'https://chii.in/*']);
});

test('channel routes stay isolated by media type', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  for (const type of ['anime', 'book', 'music', 'game', 'real']) {
    assert.equal(rules.detectChannelType(`/${type}`), type);
    assert.equal(rules.detectChannelType(`/${type}/list`), type);
  }
  assert.equal(rules.detectChannelType('/subject/1'), null);
  assert.equal(rules.detectChannelType('/'), null);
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
    assert.equal(rules.channelFieldForHeading(type, `${headings[0]} 根据最近 30 日标记`), 'hideFeatured');
    assert.equal(rules.channelFieldForHeading(type, `${headings[1]} ...more`), 'hideLogs');
    assert.equal(rules.channelFieldForHeading(type, '分类'), 'hideClassification');
    assert.equal(rules.channelFieldForHeading(type, '来源'), 'hideSource');
    assert.equal(rules.channelFieldForHeading(type, '类型'), 'hideType');
    assert.equal(rules.channelFieldForHeading(type, '时间'), 'hideTime');
    assert.equal(rules.channelFieldForHeading(type, '标签汇总 ...more'), 'hideTags');
  }
  assert.equal(rules.channelFieldForHeading('anime', '每日放送 2026年12月29日 ...more'), 'hideDaily');
  assert.equal(rules.channelFieldForHeading('book', '每日放送'), null);
});

test('homepage and footer modules have independent keys', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  assert.equal(rules.homeSettingForHeading('社区年鉴'), 'homeHideYearbook');
  assert.equal(rules.homeSettingForHeading('小组话题'), 'homeHideGroupTopics');
  assert.equal(rules.homeSettingForHeading('热门条目讨论'), 'homeHideHotDiscussions');
  assert.equal(rules.homeSettingForHeading('每日放送'), 'homeHideDailyBroadcast');
  assert.equal(rules.homeSettingForHeading('Sumomo Board'), 'homeHideSumomoBoard');
  assert.equal(rules.homeSettingForHeading('超合金组件格纳库'), 'homeHideGadgetGarage');
  assert.equal(rules.homeSettingForHeading('Bangumi 超官方客户端'), 'homeHideOfficialClient');
  assert.ok(rules.homeGroups.community.includes('homeHideActivityFeed'));
  assert.ok(rules.homeGroups.promotion.includes('homeHideYearbook'));
  assert.ok(rules.homeGroups.other.includes('homeHideDailyBroadcast'));
  assert.equal(rules.footerSettingForHeading('关于我们'), 'footerHideAbout');
  assert.equal(rules.footerSettingForHeading('获取帮助'), 'footerHideHelp');
  assert.equal(rules.footerSettingForHeading('特别推荐'), 'footerHideRecommended');
  assert.equal(rules.footerSettingForHeading('更多'), 'footerHideMore');
});

test('subject community labels map independently from personal collection controls', () => {
  const rules = loadGlobalScript('src/shared/module-rules.js', 'BangumiCleanModuleRules');
  assert.equal(rules.subjectSettingForHeading('吐槽箱'), 'hideComments');
  assert.equal(rules.subjectSettingForHeading('讨论版'), 'hideDiscussion');
  assert.equal(rules.subjectSettingForHeading('评论'), 'hideReviews');
  assert.equal(rules.subjectSettingForHeading('推荐本条目的目录'), 'hideSubjectCatalogs');
  assert.equal(rules.subjectSettingForHeading('谁读这本书?'), 'hideWhoWatching');
  assert.equal(rules.subjectSettingForHeading('谁看这部动画?'), 'hideWhoWatching');
  assert.equal(rules.subjectSettingForHeading('收藏盒'), null);
  assert.equal(rules.subjectSettingForHeading('我的评价'), null);
  assert.equal(rules.subjectSettingForHeading('我的完成度'), null);
});

test('first-run defaults match the clean-view behavior but keep all per-channel filter sections configurable', () => {
  const defaults = loadGlobalScript('src/shared/defaults.js', 'BangumiCleanDefaults');
  assert.equal(defaults.enabled, true);
  assert.equal(defaults.theme, 'dark');
  for (const key of ['hideComments', 'hideDiscussion', 'hideRating', 'hideReviews', 'hideSubjectCatalogs', 'hideWhoWatching']) assert.equal(defaults[key], true);
  for (const key of ['homeHideYearbook', 'homeHideGroupTopics', 'homeHideHotDiscussions', 'homeHideDailyBroadcast', 'homeHideSumomoBoard', 'homeHideGadgetGarage', 'homeHideOfficialClient', 'homeHideActivityFeed']) assert.equal(defaults[key], true);
  assert.equal(defaults.homeHideOtherSidebar, true);
  for (const key of ['footerHideAbout', 'footerHideHelp', 'footerHideRecommended', 'footerHideMore']) assert.equal(defaults[key], true);
  for (const type of ['anime', 'book', 'music', 'game', 'real']) {
    assert.equal(defaults[`channel_${type}_hideFeatured`], true);
    assert.equal(defaults[`channel_${type}_hideCardRatings`], true);
    assert.equal(defaults[`channel_${type}_hideLogs`], true);
    assert.equal(defaults[`channel_${type}_hideFriends`], true);
    assert.equal(defaults[`channel_${type}_hideLatest`], true);
    assert.equal(defaults[`channel_${type}_hideClassification`], false);
    assert.equal(defaults[`channel_${type}_minScore`], 0);
    assert.equal(defaults[`channel_${type}_minRatingCount`], 0);
    assert.deepEqual(Array.from(defaults[`channel_${type}_excludeStatuses`]), []);
  }
});

test('popup has four top-level tabs, with channel first and global nav/footer settings under Other', () => {
  const html = read('popup/popup.html');
  const tabs = [...html.matchAll(/data-tab="(channel|home|subject|other)"/g)].map((match) => match[1]);
  assert.deepEqual(tabs, ['channel', 'home', 'subject', 'other']);
  assert.match(html, /class="tab active"[^>]*data-tab="channel"/);
  assert.match(html, /<option value="anime">动画<\/option>/);
  assert.match(html, /data-setting="homeHideOtherSidebar"/);
  assert.match(html, /data-setting="navHideExplore"/);
  assert.match(read('popup/popup.js'), /作品卡片公开评分/);
  assert.match(html, /<summary>过滤作品<\/summary>/);
  assert.match(html, /class="threshold-grid"/);
  assert.match(html, /id="channelStatusFilters"/);
  assert.match(html, /<summary>作品主页<\/summary>/);
  assert.match(html, /<summary>顶部导航栏<\/summary>/);
  assert.match(html, /<summary>全站页脚（底部栏目）<\/summary>/);
  assert.doesNotMatch(html, /相关推荐/);
  assert.match(read('popup/popup.js'), /status-chip/);
  assert.match(read('src/content.js'), /applyChannelCardRatingHides\(context.channel\)/);
});

test('first-paint CSS scopes boot hiding by page type and protects personal controls', () => {
  const css = read('src/content.css');
  assert.match(css, /bgc-kind-subject/);
  assert.match(css, /bgc-kind-channel/);
  assert.match(css, /bgc-kind-home/);
  assert.match(css, /rateInfo:not\(#interest_segs \.rateInfo\)/);
  assert.doesNotMatch(css, /#interest_segs \.my_score\s*\{/);
  assert.doesNotMatch(css, /#interest_segs form\s*\{/);
});

test('content script uses route-specific modules and early DOM observation', () => {
  const source = read('src/content.js');
  assert.match(source, /document\.documentElement\.classList\.add\('bgc-boot', `bgc-kind-\$\{bootKind\}`\)/);
  assert.match(source, /context\.kind === 'home'/);
  assert.match(source, /context\.kind === 'channel'/);
  assert.match(source, /context\.kind === 'subject'/);
  assert.match(source, /new MutationObserver\(\(\) => queueScan\(false\)\)/);
  assert.match(source, /hasPersonalControls\(section\)/);
  assert.match(source, /findFooterRoots\(\)/);
  assert.match(source, /findActivityFeedContainer\(/);
  assert.match(source, /public-rating-votes-chart/);
  assert.match(source, /BANGUMI_CLEAN_GET_USER_STATUS_SUBJECT_IDS/);
  assert.match(source, /hideSubjectCatalogs/);
});

test('macOS uploader is included and refuses destructive remote operations', () => {
  const script = read('upload-to-github.sh');
  assert.match(script, /^#!\/usr\/bin\/env bash/m);
  assert.match(script, /trustps0912-ux\/Bangumi-filtering-plugin/);
  assert.match(script, /npm test/);
  assert.match(script, /npm run build/);
  assert.match(script, /NODE_MAJOR/);
  assert.match(script, /Node\.js 20 or later is required/);
  assert.match(script, /gh auth setup-git/);
  assert.match(script, /git push origin main/);
  assert.match(script, /git push origin "\$TAG"/);
  assert.match(script, /already exists/);
  assert.match(script, /BANGUMI_GIT_REMOTE/);
  assert.doesNotMatch(script, /push --force|push -f|--force/);
  assert.doesNotMatch(script, /rsync -a --delete/);
  assert.doesNotMatch(script, /upload-to-github\.cmd/);
});

test('status filter uses the official API collection status identifiers per media type', () => {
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
    fetch: async (url) => ({
      ok: true,
      json: async () => ({
        total: 2,
        limit: 100,
        offset: 0,
        data: [
          { subject_id: 101, type: 1 },
          { subject_id: 202, type: 1 }
        ]
      })
    }),
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    Promise,
    Map,
    Set,
    Date,
    Number,
    Object,
    Array
  };
  vm.runInNewContext(read('src/background.js'), sandbox);
  const response = await new Promise((resolve) => {
    listener({
      type: 'BANGUMI_CLEAN_GET_USER_STATUS_SUBJECT_IDS',
      username: 'demo-user',
      subjectType: 2,
      statusTypes: [1]
    }, {}, resolve);
  });
  assert.equal(response.available, true);
  assert.deepEqual(Array.from(response.idsByStatus['1']), [101, 202]);
});
