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
  const cardRatingSettings = document.querySelector('#channelCardRating');
  const minScoreInput = document.querySelector('#channelMinScore');
  const minCountInput = document.querySelector('#channelMinRatingCount');
  const homeMaster = document.querySelector('#channelHomeMaster');
  const homeSummary = document.querySelector('#channelHomeSummary');
  let current = { ...defaults };
  let activeChannel = 'anime';
  let saveTimer = null;

  const CHANNEL_MODULES = [
    ['hideFeatured', (config) => config.featured],
    ['hideLogs', (config) => config.logs],
    ['hideFriends', (config) => config.friends],
    ['hideLatest', (config) => config.latest],
    ['hideDaily', (config) => config.daily]
  ];
  const FILTER_FIELDS = [
    ['hideClassification', '分类'],
    ['hideSource', '来源'],
    ['hideType', '类型'],
    ['hideTime', '时间'],
    ['hideTags', '标签汇总']
  ];
  const HOME_GROUPS = [
    ['community', 'homeCommunity', [
      ['homeHideGroupTopics', '小组话题'],
      ['homeHideHotDiscussions', '热门条目讨论'],
      ['homeHideActivityFeed', '动态 / 吐槽 / 收藏 / 进度 / 日志'],
      ['homeHidePublishingColumn', '发表栏目']
    ]],
    ['promotion', 'homePromotion', [
      ['homeHideOfficialClient', 'Bangumi 官方客户端推广'],
      ['homeHideSumomoBoard', 'Sumomo Board'],
      ['homeHideYearbook', '社区年鉴']
    ]],
    ['other', 'homeOther', [
      ['homeHideDailyBroadcast', '每日放送'],
      ['homeHideGadgetGarage', '超合金组件格纳库'],
      ['homeHideOtherSidebar', '其他主页右侧模块']
    ]]
  ];
  const DOCK_ITEMS = [
    ['dockHideProfile', '个人'], ['dockHideNotifications', '通知'], ['dockHideMail', '邮件'],
    ['dockHideSettings', '设置'], ['dockHideTheme', '主题'], ['dockHideSummon', '召唤']
  ];
  const NAV_ITEMS = [
    ['navHideAnime', '动画'], ['navHideBook', '书籍'], ['navHideMusic', '音乐'], ['navHideGame', '游戏'],
    ['navHideReal', '三次元'], ['navHidePeople', '人物'], ['navHideRakuen', '超展开'], ['navHideGroup', '小组'], ['navHideExplore', '探索']
  ];
  const FOOTER_ITEMS = [
    ['footerHideAbout', '关于我们'], ['footerHideHelp', '获取帮助'],
    ['footerHideRecommended', '特别推荐'], ['footerHideMore', '更多']
  ];
  const SUBJECT_ITEMS = [
    ['hideDiscussion', '讨论版'], ['hideComments', '吐槽箱'], ['hideRating', '公开评分'],
    ['hideReviews', '评论 / 长评'], ['hideSubjectCatalogs', '推荐本条目的目录'], ['hideWhoWatching', '谁看 / 读 / 听 / 玩']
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
    updateChannelHomeMaster();
    renderStatusFilters();
  }

  function chip(settingKey, title, className = 'setting-chip') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.dataset.setting = settingKey;
    button.textContent = title;
    button.setAttribute('aria-pressed', String(Boolean(current[settingKey])));
    button.classList.toggle('active', Boolean(current[settingKey]));
    return button;
  }

  function renderChipGroup(target, entries) {
    target.replaceChildren();
    for (const [key, label] of entries) target.append(chip(key, label));
  }

  function channelHomeKeys(type) {
    return rules.channelHomeFields(type).map((field) => rules.channelSettingKey(type, field));
  }

  function updateChannelHomeMaster() {
    const keys = channelHomeKeys(activeChannel);
    const allHidden = keys.length > 0 && keys.every((key) => Boolean(current[key]));
    homeMaster.classList.toggle('active', allHidden);
    homeMaster.setAttribute('aria-pressed', String(allHidden));
    homeMaster.textContent = '一键屏蔽';
  }

  function renderChannel(type) {
    activeChannel = rules.channels[type] ? type : 'anime';
    const config = rules.channels[activeChannel];
    moduleSettings.replaceChildren();
    filterSettings.replaceChildren();
    cardRatingSettings.replaceChildren();
    homeSummary.textContent = `${config.label}主页`;

    for (const [field, getLabel] of CHANNEL_MODULES) {
      if (field === 'hideDaily' && !config.daily) continue;
      moduleSettings.append(chip(rules.channelSettingKey(activeChannel, field), getLabel(config)));
    }
    for (const [field, label] of FILTER_FIELDS) {
      filterSettings.append(chip(rules.channelSettingKey(activeChannel, field), label));
    }
    cardRatingSettings.append(chip(rules.channelSettingKey(activeChannel, 'hideCardRatings'), '作品卡片公开评分'));
    minScoreInput.value = Number(current[rules.channelSettingKey(activeChannel, 'minScore')]) || 0;
    minCountInput.value = Number(current[rules.channelSettingKey(activeChannel, 'minRatingCount')]) || 0;
    renderStatusFilters();
    updateChannelHomeMaster();
    updateDisabledState();
  }

  function renderStatusFilters() {
    statusFilters.replaceChildren();
    const config = rules.channels[activeChannel];
    const key = rules.statusFilterKey(activeChannel);
    const selected = new Set((Array.isArray(current[key]) ? current[key] : []).map(String));
    for (const [statusCode, label] of config.statusLabels) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'status-chip';
      button.textContent = label;
      button.dataset.status = statusCode;
      button.setAttribute('aria-pressed', String(selected.has(statusCode)));
      button.classList.toggle('active', selected.has(statusCode));
      button.addEventListener('click', () => {
        const next = new Set((Array.isArray(current[key]) ? current[key] : []).map(String));
        if (next.has(statusCode)) next.delete(statusCode); else next.add(statusCode);
        void save({ [key]: [...next].sort((a, b) => Number(a) - Number(b)) });
      });
      statusFilters.append(button);
    }
  }

  function populateMasterState() {
    enabledInput.checked = Boolean(current.enabled);
    document.querySelectorAll('[data-setting]').forEach((button) => {
      const selected = Boolean(current[button.dataset.setting]);
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    document.querySelectorAll('[data-theme-choice]').forEach((button) => {
      button.classList.toggle('active', button.dataset.themeChoice === (current.theme || 'system'));
    });
    document.body.dataset.theme = current.theme || 'system';
    updateDisabledState();
  }

  function updateDisabledState() {
    const disabled = !current.enabled;
    document.querySelectorAll('.app input, .app select').forEach((input) => {
      input.disabled = disabled || input.id === 'enabled' && false;
    });
    document.querySelectorAll('.setting-chip, .status-chip, .master-chip').forEach((button) => { button.disabled = disabled; });
    document.querySelectorAll('.theme-choice').forEach((button) => { button.disabled = false; });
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

  document.querySelector('.app').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-setting]');
    if (!button || button.disabled) return;
    const key = button.dataset.setting;
    void save({ [key]: !Boolean(current[key]) });
  });

  channelTypeInput.addEventListener('change', () => renderChannel(channelTypeInput.value));
  minScoreInput.addEventListener('change', () => scheduleNumberSave(rules.channelSettingKey(activeChannel, 'minScore'), minScoreInput, 10));
  minCountInput.addEventListener('change', () => scheduleNumberSave(rules.channelSettingKey(activeChannel, 'minRatingCount'), minCountInput));

  homeMaster.addEventListener('click', async () => {
    if (!current.enabled) return;
    const keys = channelHomeKeys(activeChannel);
    const allHidden = keys.length > 0 && keys.every((key) => Boolean(current[key]));
    const patch = Object.fromEntries(keys.map((key) => [key, !allHidden]));
    await save(patch);
    renderChannel(activeChannel);
  });

  document.querySelectorAll('[data-theme-choice]').forEach((button) => {
    button.addEventListener('click', () => void save({ theme: button.dataset.themeChoice }));
  });

  for (const [group, id, items] of HOME_GROUPS) {
    renderChipGroup(document.querySelector(`#${id}`), items);
  }
  renderChipGroup(document.querySelector('#dockSettings'), DOCK_ITEMS);
  renderChipGroup(document.querySelector('#navSettings'), NAV_ITEMS);
  renderChipGroup(document.querySelector('#footerSettings'), FOOTER_ITEMS);
  renderChipGroup(document.querySelector('#subjectSettings'), SUBJECT_ITEMS);

  document.querySelector('#reset').addEventListener('click', async () => {
    current = { ...defaults };
    try {
      await chrome.storage.sync.set(defaults);
      renderChannel(activeChannel);
      populateMasterState();
      for (const [group, id, items] of HOME_GROUPS) renderChipGroup(document.querySelector(`#${id}`), items);
      renderChipGroup(document.querySelector('#dockSettings'), DOCK_ITEMS);
      renderChipGroup(document.querySelector('#navSettings'), NAV_ITEMS);
      renderChipGroup(document.querySelector('#footerSettings'), FOOTER_ITEMS);
      renderChipGroup(document.querySelector('#subjectSettings'), SUBJECT_ITEMS);
      showStatus('已恢复默认设置');
    } catch {
      showStatus('恢复失败，请检查扩展权限');
    }
  });

  chrome.storage.sync.get(null).then((stored) => {
    current = { ...defaults, ...(stored || {}) };
    renderChannel('anime');
    for (const [group, id, items] of HOME_GROUPS) renderChipGroup(document.querySelector(`#${id}`), items);
    renderChipGroup(document.querySelector('#dockSettings'), DOCK_ITEMS);
    renderChipGroup(document.querySelector('#navSettings'), NAV_ITEMS);
    renderChipGroup(document.querySelector('#footerSettings'), FOOTER_ITEMS);
    renderChipGroup(document.querySelector('#subjectSettings'), SUBJECT_ITEMS);
    populateMasterState();
    updateChannelHomeMaster();
  }).catch(() => {
    renderChannel('anime');
    showStatus('无法读取设置');
  });
})();
