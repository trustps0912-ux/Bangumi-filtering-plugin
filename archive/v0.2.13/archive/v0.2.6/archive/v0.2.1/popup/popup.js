(() => {
  'use strict';

  const defaults = globalThis.BangumiCleanDefaults;
  const rules = globalThis.BangumiCleanModuleRules;
  const enabledInput = document.querySelector('#enabled');
  const status = document.querySelector('#status');
  const channelTypeInput = document.querySelector('#channelType');
  const moduleSettings = document.querySelector('#channelModuleSettings');
  const filterSettings = document.querySelector('#channelFilterSettings');
  const statusFilters = document.querySelector('#channelStatusFilters');
  const minScoreInput = document.querySelector('#channelMinScore');
  const minCountInput = document.querySelector('#channelMinRatingCount');
  let current = { ...defaults };
  let activeChannel = 'anime';
  let saveTimer = null;

  const MODULE_FIELDS = [
    ['hideFeatured', '注目作品', '隐藏根据最近 30 日标记生成的注目作品列表'],
    ['hideCardRatings', '作品卡片公开评分', '隐藏卡片平均分、评分人数和星级，不影响个人标记'],
    ['hideLogs', '频道日志', '隐藏当前频道的用户日志与文章列表'],
    ['hideFriends', '好友最近关注', '隐藏好友最近收藏 / 关注的当前类别作品'],
    ['hideLatest', '最新讨论', '隐藏当前类别作品的最新讨论列表'],
    ['hideDaily', '每日放送', '仅动画频道提供此模块']
  ];
  const FILTER_FIELDS = [
    ['hideClassification', '分类', '隐藏分类浏览区域'],
    ['hideSource', '来源', '隐藏作品来源筛选区域'],
    ['hideType', '类型', '隐藏作品类型筛选区域'],
    ['hideTime', '时间', '隐藏年份与时间筛选区域'],
    ['hideTags', '标签汇总', '隐藏标签汇总与标签云']
  ];

  function showStatus(message) { status.textContent = message; }

  async function save(patch) {
    current = { ...current, ...patch };
    showStatus('正在保存…');
    try {
      await chrome.storage.sync.set(patch);
      showStatus('设置已保存');
    } catch {
      showStatus('保存失败，请检查扩展权限');
    }
    populateMasterState();
    renderStatusFilters();
  }

  function row(settingKey, title, description) {
    const label = document.createElement('label');
    label.className = 'setting-row';
    const copy = document.createElement('span');
    const strong = document.createElement('strong');
    const small = document.createElement('small');
    const input = document.createElement('input');
    const switchMark = document.createElement('i');
    strong.textContent = title;
    small.textContent = description;
    input.type = 'checkbox';
    input.dataset.setting = settingKey;
    input.checked = Boolean(current[settingKey]);
    copy.append(strong, small);
    label.append(copy, input, switchMark);
    return label;
  }

  function renderChannel(type) {
    activeChannel = rules.channels[type] ? type : 'anime';
    const config = rules.channels[activeChannel];
    moduleSettings.replaceChildren();
    filterSettings.replaceChildren();

    for (const [field, title, description] of MODULE_FIELDS) {
      if (field === 'hideDaily' && !config.daily) continue;
      const label = title === '注目作品' ? config.featured
        : title === '作品卡片公开评分' ? title
          : title === '频道日志' ? config.logs
          : title === '好友最近关注' ? config.friends
            : title === '最新讨论' ? config.latest
              : config.daily;
      moduleSettings.append(row(rules.channelSettingKey(activeChannel, field), label, description));
    }

    for (const [field, title, description] of FILTER_FIELDS) {
      filterSettings.append(row(rules.channelSettingKey(activeChannel, field), title, description));
    }

    minScoreInput.value = Number(current[rules.channelSettingKey(activeChannel, 'minScore')]) || 0;
    minCountInput.value = Number(current[rules.channelSettingKey(activeChannel, 'minRatingCount')]) || 0;
    renderStatusFilters();
    updateDisabledState();
  }

  function renderStatusFilters() {
    if (!statusFilters) return;
    statusFilters.replaceChildren();
    const config = rules.channels[activeChannel];
    const key = rules.statusFilterKey(activeChannel);
    const selected = new Set((Array.isArray(current[key]) ? current[key] : []).map(String));
    for (const [status, label] of config.statusLabels) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'status-chip';
      button.textContent = label;
      button.dataset.status = status;
      button.setAttribute('aria-pressed', String(selected.has(status)));
      button.classList.toggle('active', selected.has(status));
      button.title = '选中后隐藏个人收藏处于此状态的作品';
      button.addEventListener('click', () => {
        const next = new Set((Array.isArray(current[key]) ? current[key] : []).map(String));
        if (next.has(status)) next.delete(status); else next.add(status);
        void save({ [key]: [...next].sort((a, b) => Number(a) - Number(b)) });
      });
      statusFilters.append(button);
    }
  }

  function populateMasterState() {
    enabledInput.checked = Boolean(current.enabled);
    document.querySelectorAll('[data-setting]').forEach((input) => {
      input.checked = Boolean(current[input.dataset.setting]);
    });
    document.querySelectorAll('[data-theme-choice]').forEach((button) => {
      button.classList.toggle('active', button.dataset.themeChoice === (current.theme || 'dark'));
    });
    document.body.dataset.theme = current.theme || 'dark';
    updateDisabledState();
  }

  function updateDisabledState() {
    const disabled = !current.enabled;
    document.querySelectorAll('.app input, .app select').forEach((input) => {
      input.disabled = disabled || input.id === 'enabled' && false;
    });
    document.querySelectorAll('.theme-choice').forEach((button) => { button.disabled = false; });
    document.querySelectorAll('.status-chip').forEach((button) => { button.disabled = disabled; });
    enabledInput.disabled = false;
  }

  function switchTab(name) {
    document.querySelectorAll('.tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.tab === name));
    document.querySelectorAll('.tab-panel').forEach((panel) => { panel.hidden = panel.id !== `tab-${name}`; });
  }

  function scheduleNumberSave(key, input, max = Number.MAX_SAFE_INTEGER) {
    const value = Math.min(max, Math.max(0, Number(input.value) || 0));
    input.value = String(value);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void save({ [key]: value }), 220);
  }

  document.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => switchTab(tab.dataset.tab)));

  enabledInput.addEventListener('change', () => void save({ enabled: enabledInput.checked }));

  document.querySelector('.app').addEventListener('change', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.dataset.setting) return;
    void save({ [input.dataset.setting]: input.checked });
  });

  channelTypeInput.addEventListener('change', () => renderChannel(channelTypeInput.value));
  minScoreInput.addEventListener('change', () => scheduleNumberSave(rules.channelSettingKey(activeChannel, 'minScore'), minScoreInput, 10));
  minCountInput.addEventListener('change', () => scheduleNumberSave(rules.channelSettingKey(activeChannel, 'minRatingCount'), minCountInput));

  document.querySelectorAll('[data-theme-choice]').forEach((button) => {
    button.addEventListener('click', () => void save({ theme: button.dataset.themeChoice }));
  });

  document.querySelector('#reset').addEventListener('click', async () => {
    current = { ...defaults };
    try {
      await chrome.storage.sync.set(defaults);
      renderChannel(activeChannel);
      populateMasterState();
      showStatus('已恢复默认设置');
    } catch {
      showStatus('恢复失败，请检查扩展权限');
    }
  });

  chrome.storage.sync.get(null).then((stored) => {
    current = { ...defaults, ...(stored || {}) };
    renderChannel('anime');
    populateMasterState();
  }).catch(() => {
    renderChannel('anime');
    populateMasterState();
    showStatus('无法读取设置');
  });
})();
