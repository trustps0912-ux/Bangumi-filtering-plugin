import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/shared/filter-engine.js', import.meta.url), 'utf8');
const sandbox = { globalThis: {} };
vm.runInNewContext(source, sandbox);
const engine = sandbox.globalThis.BangumiCleanFilterEngine;

test('no metadata means fail-open', () => {
  assert.equal(engine.shouldHideSubject(null, { minScore: 8 }), false);
  assert.equal(engine.shouldHideSubject(undefined, { minRatingCount: 100 }), false);
});

test('score below the configured minimum is hidden', () => {
  assert.equal(engine.shouldHideSubject({ rating: { score: 7.9, total: 900 } }, { minScore: 8 }), true);
  assert.equal(engine.shouldHideSubject({ rating: { score: 8.0, total: 900 } }, { minScore: 8 }), false);
});

test('rating count below the configured minimum is hidden', () => {
  assert.equal(engine.shouldHideSubject({ rating: { score: 8.7, total: 199 } }, { minRatingCount: 200 }), true);
  assert.equal(engine.shouldHideSubject({ rating: { score: 8.7, total: 200 } }, { minRatingCount: 200 }), false);
});

test('zero thresholds disable numeric filtering', () => {
  assert.equal(engine.shouldHideSubject({ rating: { score: 1.0, total: 1 } }, { minScore: 0, minRatingCount: 0 }), false);
});

test('invalid values are normalized and clamped', () => {
  const filters = engine.normalizeFilters({ minScore: 12, minRatingCount: -2 });
  assert.equal(filters.minScore, 10);
  assert.equal(filters.minRatingCount, 0);
  assert.equal(engine.shouldHideSubject({ rating: { score: 9.5, total: 500 } }, { minScore: 'not-a-number' }), false);
});

test('missing rating fields fail open even when thresholds are active', () => {
  assert.equal(engine.shouldHideSubject({ id: 123 }, { minScore: 7, minRatingCount: 50 }), false);
  assert.equal(engine.shouldHideSubject({ rating: { score: 8.5 } }, { minRatingCount: 50 }), false);
});
