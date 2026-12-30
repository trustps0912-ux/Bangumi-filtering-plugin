importScripts('./shared/defaults.js', './shared/filter-engine.js');

const CACHE_TTL_MS = 4 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8000;
const USER_COLLECTION_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_COLLECTION_PAGES_PER_STATUS = 10;
const COLLECTION_PAGE_SIZE = 100;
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



async function getCachedUserStatusIds(username, subjectType, statusType) {
  const key = `userStatus:${username}:${subjectType}:${statusType}`;
  const stored = await chrome.storage.local.get(key);
  const entry = stored[key];
  if (entry && entry.savedAt && Date.now() - entry.savedAt < USER_COLLECTION_CACHE_TTL_MS && Array.isArray(entry.ids)) {
    return entry.ids;
  }
  return null;
}

async function fetchUserStatusIds(username, subjectType, statusType) {
  const cacheKey = `userStatus:${username}:${subjectType}:${statusType}`;
  const cached = await getCachedUserStatusIds(username, subjectType, statusType);
  if (cached) return { available: true, ids: cached };

  const ids = new Set();
  for (let page = 0; page < MAX_COLLECTION_PAGES_PER_STATUS; page += 1) {
    const offset = page * COLLECTION_PAGE_SIZE;
    const url = new URL(`https://api.bgm.tv/v0/users/${encodeURIComponent(username)}/collections`);
    url.searchParams.set('subject_type', String(subjectType));
    url.searchParams.set('type', String(statusType));
    url.searchParams.set('limit', String(COLLECTION_PAGE_SIZE));
    url.searchParams.set('offset', String(offset));

    const batch = await runWithRequestLimit(async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
          cache: 'no-store'
        });
        // A private collection or unavailable profile must fail open. Never attempt to bypass it.
        if (!response.ok) return { available: false, records: [] };
        const payload = await response.json();
        // Bangumi returns a paged object: { total, limit, offset, data: [...] }.
        // Accept the raw-array shape too, so the parser remains tolerant of API mirrors.
        const records = Array.isArray(payload) ? payload
          : Array.isArray(payload?.data) ? payload.data
            : null;
        if (!records) return { available: false, records: [] };
        return { available: true, records };
      } catch {
        return { available: false, records: [] };
      } finally {
        clearTimeout(timeout);
      }
    });

    if (!batch.available) return { available: false, ids: [] };
    for (const record of batch.records) {
      const id = Number(record?.subject_id ?? record?.subject?.id);
      if (Number.isSafeInteger(id) && id > 0) ids.add(id);
    }
    if (batch.records.length < COLLECTION_PAGE_SIZE) break;
  }

  const result = [...ids];
  await chrome.storage.local.set({ [cacheKey]: { savedAt: Date.now(), ids: result } });
  return { available: true, ids: result };
}

async function getUserStatusSubjectIds(username, subjectType, statusTypes) {
  if (typeof username !== 'string' || !/^[\w.-]{1,64}$/.test(username)) return { available: false, idsByStatus: {} };
  const type = Number(subjectType);
  if (![1, 2, 3, 4, 6].includes(type)) return { available: false, idsByStatus: {} };
  const statuses = [...new Set((Array.isArray(statusTypes) ? statusTypes : [])
    .map(Number).filter((value) => Number.isInteger(value) && value >= 1 && value <= 5))];
  if (!statuses.length) return { available: true, idsByStatus: {} };

  const entries = await Promise.all(statuses.map(async (status) => {
    const result = await fetchUserStatusIds(username, type, status);
    return [String(status), result];
  }));
  const idsByStatus = {};
  for (const [status, result] of entries) {
    if (!result.available) return { available: false, idsByStatus: {} };
    idsByStatus[status] = result.ids;
  }
  return { available: true, idsByStatus };
}



function channelFromBrowserUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    if (!/^(?:bangumi\.tv|bgm\.tv|chii\.in)$/i.test(url.hostname)) return null;
    const match = url.pathname.match(/^\/(anime|book|music|game|real)\/browser(?:\/|$)/i);
    return match ? match[1].toLowerCase() : null;
  } catch {
    return null;
  }
}

if (chrome.commands?.onCommand?.addListener) {
  chrome.commands.onCommand.addListener(async (command, tab) => {
    try {
      if (command === 'toggle-extension') {
        const stored = await chrome.storage.sync.get('enabled');
        const enabled = stored.enabled === undefined ? true : Boolean(stored.enabled);
        await chrome.storage.sync.set({ enabled: !enabled });
        return;
      }

      if (command === 'toggle-collection-filter') {
        // The optional tab argument is not consistently supplied for commands
        // on every Chromium build. Resolve the active tab explicitly instead
        // of silently doing nothing when it is absent.
        let activeTab = tab;
        if (!activeTab?.url && chrome.tabs?.query) {
          const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
          activeTab = tabs?.[0] || null;
        }
        const channel = channelFromBrowserUrl(activeTab?.url);
        if (!channel) return;
        const key = `channel_${channel}_excludeStatusesEnabled`;
        const stored = await chrome.storage.sync.get(key);
        const enabled = stored[key] === undefined ? true : Boolean(stored[key]);
        await chrome.storage.sync.set({ [key]: !enabled });
      }
    } catch {
      // Do not interrupt the user's current page if a shortcut cannot be saved.
    }
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message) return false;

  if (message.type === 'BANGUMI_CLEAN_GET_USER_STATUS_SUBJECT_IDS') {
    getUserStatusSubjectIds(message.username, message.subjectType, message.statusTypes)
      .then((result) => sendResponse(result))
      .catch(() => sendResponse({ available: false, idsByStatus: {} }));
    return true;
  }

  if (message.type !== 'BANGUMI_CLEAN_GET_SUBJECT_META') return false;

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
