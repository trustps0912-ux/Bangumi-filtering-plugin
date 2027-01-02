(() => {
  const defaults = globalThis.BangumiCleanDefaults;
  const enabledInput = document.querySelector('#enabled');
  const settingInputs = [...document.querySelectorAll('[data-setting]')];
  const minScoreInput = document.querySelector('#minScore');
  const minRatingCountInput = document.querySelector('#minRatingCount');
  const status = document.querySelector('#status');
  let current = { ...defaults };
  let saveTimer = null;

  function showSavedState(message = '设置已保存') {
    status.textContent = message;
  }

  async function save(patch) {
    current = { ...current, ...patch };
    showSavedState('正在保存…');
    try {
      await chrome.storage.sync.set(patch);
      showSavedState();
    } catch {
      showSavedState('保存失败，请检查扩展权限');
    }
  }

  function populate() {
    enabledInput.checked = Boolean(current.enabled);
    for (const input of settingInputs) {
      input.checked = Boolean(current[input.dataset.setting]);
    }
    minScoreInput.value = Number(current.minScore) || 0;
    minRatingCountInput.value = Number(current.minRatingCount) || 0;
    document.querySelectorAll('.app input').forEach((input) => {
      input.disabled = input.id !== 'enabled' && !current.enabled;
    });
  }

  function scheduleNumberSave(key, input, max = Number.MAX_SAFE_INTEGER) {
    const value = Math.min(max, Math.max(0, Number(input.value) || 0));
    input.value = String(value);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void save({ [key]: value }), 250);
  }

  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((item) => item.classList.toggle('active', item === tab));
      document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.hidden = panel.id !== `tab-${tab.dataset.tab}`;
      });
    });
  });

  enabledInput.addEventListener('change', () => {
    void save({ enabled: enabledInput.checked }).then(populate);
  });

  settingInputs.forEach((input) => {
    input.addEventListener('change', () => {
      void save({ [input.dataset.setting]: input.checked });
    });
  });

  minScoreInput.addEventListener('change', () => scheduleNumberSave('minScore', minScoreInput, 10));
  minRatingCountInput.addEventListener('change', () => scheduleNumberSave('minRatingCount', minRatingCountInput));

  document.querySelector('#reset').addEventListener('click', async () => {
    await save({ ...defaults });
    populate();
  });

  chrome.storage.sync.get(defaults).then((stored) => {
    current = { ...defaults, ...stored };
    populate();
  }).catch(() => {
    populate();
    showSavedState('无法读取设置');
  });
})();
