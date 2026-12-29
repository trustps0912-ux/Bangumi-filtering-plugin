import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.json'), 'utf8'));
const packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));

test('manifest and package versions stay in sync', () => {
  assert.equal(manifest.version, packageJson.version);
});

test('manifest is a Chrome Manifest V3 extension', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.background?.service_worker);
  assert.ok(manifest.permissions.includes('storage'));
});

test('all declared extension icons exist', () => {
  for (const path of Object.values(manifest.icons)) {
    assert.equal(existsSync(resolve(root, path)), true, `missing ${path}`);
  }
});

test('all popup and service worker assets exist', () => {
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
  assert.deepEqual(matches, [
    'https://bgm.tv/*',
    'https://bangumi.tv/*',
    'https://chii.in/*'
  ]);
});


test('Bangumi subject section labels map to the intended categories', async (t) => {
  const vm = await import('node:vm');
  const source = readFileSync(resolve(root, 'src/shared/module-rules.js'), 'utf8');
  const sandbox = { globalThis: {} };
  vm.runInNewContext(source, sandbox);
  const rules = sandbox.globalThis.BangumiCleanModuleRules;

  assert.equal(rules.categoryForHeading('吐槽箱'), 'comments');
  assert.equal(rules.categoryForHeading('讨论版'), 'discussion');
  assert.equal(rules.categoryForHeading('收藏盒'), 'rating');
  assert.equal(rules.categoryForHeading('评论'), 'reviews');
  assert.equal(rules.categoryForHeading('相似条目'), 'recommendations');
  assert.equal(rules.categoryForHeading('条目基本信息'), null);
});


test('the first-run defaults hide the four core community modules', async () => {
  const vm = await import('node:vm');
  const source = readFileSync(resolve(root, 'src/shared/defaults.js'), 'utf8');
  const sandbox = { globalThis: {} };
  vm.runInNewContext(source, sandbox);
  const defaults = sandbox.globalThis.BangumiCleanDefaults;

  assert.equal(defaults.enabled, true);
  assert.equal(defaults.hideComments, true);
  assert.equal(defaults.hideDiscussion, true);
  assert.equal(defaults.hideRating, true);
  assert.equal(defaults.hideReviews, true);
  assert.equal(defaults.minScore, 0);
  assert.equal(defaults.minRatingCount, 0);
});
