importScripts('./shared/defaults.js', './shared/filter-engine.js');

const CACHE_TTL_MS = 4 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;
const pendingRequests = new Map();
const requestSlots = [Promise.resolve(), Promise.resolve(), Promise.resolve()];
let nextRequestSlot = 0;

function runWithRequestLimit(task) {
  const slot = nextRequestSlot % requestSlots.length;
  nextRequestSlot += 1;
  const run = requestSlots[slot].then(task);
  requestSlots[slot] = run.catch(() => null);
  return run;
}

async function getCachedSubjectMeta(subjectId) {
  const key = `subjectMeta:${subjectId}`;
  const stored = await chrome.storage.local.get(key);
  const entry = stored[key];

  if (entry && entry.savedAt && Date.now() - entry.savedAt < CACHE_TTL_MS) {
    return entry.data;
  }
  return null;
}

async function fetchSubjectMeta(subjectId) {
  const cacheKey = `subjectMeta:${subjectId}`;
  const cached = await getCachedSubjectMeta(subjectId);
  if (cached) return cached;

  if (pendingRequests.has(subjectId)) {
    return pendingRequests.get(subjectId);
  }

  const request = runWithRequestLimit(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(`https://api.bgm.tv/v0/subjects/${subjectId}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
        cache: 'no-store'
      });

      if (!response.ok) {
        return null;
      }

      const subject = await response.json();
      const rawScore = subject.rating?.score;
      const rawTotal = subject.rating?.total;
      if (typeof rawScore !== 'number' || typeof rawTotal !== 'number' ||
          !Number.isFinite(rawScore) || !Number.isFinite(rawTotal)) {
        return null;
      }

      const meta = {
        id: subject.id,
        rating: { score: rawScore, total: rawTotal }
      };


      await chrome.storage.local.set({
        [cacheKey]: { savedAt: Date.now(), data: meta }
      });
      return meta;
    } catch (error) {
      // A failed metadata lookup must not break the page or hide content.
      return null;
    } finally {
      clearTimeout(timeout);
      pendingRequests.delete(subjectId);
    }
  });

  pendingRequests.set(subjectId, request);
  return request;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== 'BANGUMI_CLEAN_GET_SUBJECT_META') return false;

  const subjectId = Number(message.subjectId);
  if (!Number.isSafeInteger(subjectId) || subjectId <= 0) {
    sendResponse({ ok: false, meta: null });
    return false;
  }

  fetchSubjectMeta(subjectId)
    .then((meta) => sendResponse({ ok: Boolean(meta), meta }))
    .catch(() => sendResponse({ ok: false, meta: null }));

  return true;
});
