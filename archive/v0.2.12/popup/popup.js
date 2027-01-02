(() => {
  'use strict';

  const defaults = globalThis.BangumiCleanDefaults;
  const rules = globalThis.BangumiCleanModuleRules;
  const hoverRules = globalThis.BangumiCleanHoverMenuRules;
  const subjectFieldsByType = globalThis.BangumiCleanSubjectLeftFieldsByType || {};
  const subjectTypes = ['anime', 'book', 'music', 'game', 'real', 'person'];
  const current = { ...defaults };

  const enabledInput = document.querySelector('#enabled');
  const channelTypeInput = document.querySelector('#channelType');
  const moduleSettings = document.querySelector('#channelModuleSettings');
  const filterSettings = document.querySelector('#channelFilterSettings');
  const statusFilters = document.querySelector('#channelStatusFilters');
  const cardRatingSettings = document.querySelector('#channelCardRating');
  const minScoreInput = document.querySelector('#channelMinScore');
  const minCountInput = document.querySelector('#channelMinRatingCount');
  const channelOnlyContent = document.querySelector('#channelOnlyContent');
  const channelHomeMaster = document.querySelector('#channelHomeMaster');
  const channelHomeSummary = document.querySelector('#channelHomeSummary');
  const subjectLeftList = document.querySelector('#subjectLeftList');
  const subjectLeftSearch = document.querySelector('#subjectLeftSearch');
  const subjectLeftTypeInput = document.querySelector('#subjectLeftType');
  const status = document.querySelector('#status');

  const POPUP_STATE_KEY = 'bangumi-clean-popup-ui-state-v1';
  const accordionIds = [
    'channel-list-accordion', 'channel-home-accordion', 'home-bottom-comments-accordion',
    'home-right-accordion', 'subject-top-accordion'
  ];
  const validTabs = ['channel', 'home', 'subject', 'general'];
  const popupUiState = readPopupUiState();
  const restoredTab = popupUiState.activeTab === 'hover' ? 'general' : popupUiState.activeTab;
  let activeTab = validTabs.includes(restoredTab) ? restoredTab : 'channel';
  let activeChannel = rules.channels[popupUiState.activeChannel] ? popupUiState.activeChannel : 'anime';
  let activeSubjectType = subjectTypes.includes(popupUiState.activeSubjectType) ? popupUiState.activeSubjectType : 'anime';
  let saveTimer = null;
  let uiSaveTimer = null;
  let draggedLeftKey = null;
  let activeHoverLeft = ['anime', 'book', 'music', 'game', 'real'].includes(popupUiState.hoverLeftMenu) ? popupUiState.hoverLeftMenu : 'anime';
  let activeHoverRight = ['my', 'people', 'group', 'explore'].includes(popupUiState.hoverRightMenu) ? popupUiState.hoverRightMenu : 'my';

  const CHANNEL_MODULES = [
    ['hideFeatured', (config) => config.featured],
    ['hideLogs', (config) => config.logs],
    ['hideFriends', (config) => config.friends],
    ['hideLatest', () => '动画讨论']
  ];
  const FILTER_FIELDS = [
    ['hideClassification', '分类'],
    ['hideSource', '来源'],
    ['hideType', '类型'],
    ['hideTime', '时间'],
    ['hideTags', '标签']
  ];

  const HOME_COMMUNITY = [
    ['homeHideGroupTopics', '小组话题'],
    ['homeHideHotDiscussions', '热门条目讨论']
  ];
  const HOME_PROMOTION = [
    ['homeHideOfficialClient', '官方客户端推广'],
    ['homeHideSumomoBoard', 'Sumomo Board']
  ];
  const HOME_OTHER = [
    ['homeHideDailyBroadcast', '每日放送'],
    ['homeHideGadgetGarage', '超合金组件格纳库']
  ];
  const HOME_TOP = [
    ['homeHideActivityFeed', '动态 / 吐槽 / 收藏 / 进度 / 日志', '只隐藏顶部标签栏，不隐藏下面他人的动态。'],
    ['homeHidePublishingColumn', '发表栏目', '隐藏发表动态的输入框和发表按钮。'],
    ['homeHideOtherActivity', '他人动态', '隐藏首页下方其他用户的动态列表。']
  ];
  const HOME_ALL_KEYS = [
    ...HOME_COMMUNITY.map(([key]) => key),
    ...HOME_PROMOTION.map(([key]) => key),
    ...HOME_OTHER.map(([key]) => key),
    ...HOME_TOP.map(([key]) => key)
  ];

  const DOCK_ITEMS = [
    ['dockHideProfile', '个人'], ['dockHideNotifications', '通知'], ['dockHideMail', '邮件'],
    ['dockHideSettings', '设置'], ['dockHideTheme', '主题'], ['dockHideSummon', '召唤']
  ];
  const NAV_PRIMARY = [
    ['navHideAnime', '动画'], ['navHideBook', '书籍'], ['navHideMusic', '音乐'],
    ['navHideGame', '游戏'], ['navHideReal', '三次元']
  ];
  const NAV_SECONDARY = [
    ['navHidePeople', '人物'], ['navHideRakuen', '超展开'], ['navHideGroup', '小组'],
    ['navHideExplore', '探索'], ['navHideSearch', '搜索'], ['navHideProfile', '个人']
  ];
  const FOOTER_ITEMS = [
    ['footerHideAll', '屏蔽页脚', '隐藏页面底部的整个 Bangumi 页脚区域。']
  ];
  const SUBJECT_QUICK = [
    ['hideReviews', '评论 / 长评'], ['hideDiscussion', '讨论版'], ['hideComments', '吐槽箱'], ['hideShare', '分享']
  ];
  const SUBJECT_QUICK_TAB_PAIRS = Object.freeze({
    hideComments: 'subjectTabHideComments',
    hideReviews: 'subjectTabHideReviews',
    hideDiscussion: 'subjectTabHideDiscussion'
  });
  const SUBJECT_NAV_ITEMS = [
    ['subjectTabHideChapters', '章节'], ['subjectTabHideCharacters', '角色'], ['subjectTabHideStaff', '制作人员'],
    ['subjectTabHideRelated', '关联'], ['subjectTabHideComments', '吐槽'], ['subjectTabHideReviews', '评论'],
    ['subjectTabHideDiscussion', '讨论版'], ['subjectTabHideLens', '透视'], ['subjectTabHideWiki', 'Wiki']
  ];

  function readPopupUiState() {
    try {
      const raw = localStorage.getItem(POPUP_STATE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function savePopupUiState() {
    try {
      const saved = {
        activeTab,
        activeChannel,
        activeSubjectType,
        hoverLeftMenu: activeHoverLeft,
        hoverRightMenu: activeHoverRight,
        scrollByTab: { ...(popupUiState.scrollByTab || {}), [activeTab]: window.scrollY || document.documentElement.scrollTop || 0 },
        accordions: Object.fromEntries(accordionIds.map((id) => [id, Boolean(document.getElementById(id)?.open)]))
      };
      Object.assign(popupUiState, saved);
      localStorage.setItem(POPUP_STATE_KEY, JSON.stringify(saved));
    } catch { /* Popup state is best-effort and never blocks setting changes. */ }
  }

  function restorePopupUiState() {
    for (const id of accordionIds) {
      if (typeof popupUiState.accordions?.[id] === 'boolean') {
        const element = document.getElementById(id);
        if (element) element.open = popupUiState.accordions[id];
      }
    }
    const savedY = Number(popupUiState.scrollByTab?.[activeTab]);
    requestAnimationFrame(() => window.scrollTo(0, Number.isFinite(savedY) ? Math.max(0, savedY) : 0));
  }

  function schedulePopupUiSave() {
    clearTimeout(uiSaveTimer);
    uiSaveTimer = setTimeout(savePopupUiState, 120);
  }

  function openChromeShortcutSettings(event) {
    event?.preventDefault?.();
    try {
      chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
    } catch { /* Chrome owns the navigation result. */ }
  }

  function refreshShortcutLabels() {
    if (!chrome.commands?.getAll) return;
    const apply = (commands) => {
      const byName = new Map((Array.isArray(commands) ? commands : []).map((item) => [item.name, item.shortcut || '未设置']));
      const extensionShortcut = document.querySelector('#extensionShortcutLink');
      const collectionShortcut = document.querySelector('#collectionShortcutLink');
      if (extensionShortcut) extensionShortcut.textContent = byName.get('toggle-extension') || '未设置';
      if (collectionShortcut) collectionShortcut.textContent = byName.get('toggle-collection-filter') || '未设置';
    };
    try {
      const pending = chrome.commands.getAll(apply);
      if (pending && typeof pending.then === 'function') pending.then(apply).catch(() => {});
    } catch { /* Leave the fallback shortcut label in place. */ }
  }

  function showStatus(message) {
    status.textContent = message;
  }

  function syncChannelModesFromChildSettings(patch) {
    const next = { ...patch };
    for (const type of Object.keys(rules.channels)) {
      const categoryFields = channelModeFlags(type, 'onlyCategories');
      const contentFields = channelModeFlags(type, 'onlyContent');
      const categoryKeys = categoryFields.map((field) => channelKey(type, field));
      const contentKeys = contentFields.map((field) => channelKey(type, field));
      const categoryTouched = categoryKeys.some((key) => Object.hasOwn(next, key));
      const contentTouched = contentKeys.some((key) => Object.hasOwn(next, key));

      if (categoryTouched) {
        const allCategoriesHidden = categoryKeys.every((key) =>
          Boolean(Object.hasOwn(next, key) ? next[key] : current[key]));
        next[channelKey(type, 'onlyCategories')] = allCategoriesHidden;
        if (allCategoriesHidden) next[channelKey(type, 'onlyContent')] = false;
      }
      if (contentTouched) {
        const allContentHidden = contentKeys.every((key) =>
          Boolean(Object.hasOwn(next, key) ? next[key] : current[key]));
        next[channelKey(type, 'onlyContent')] = allContentHidden;
        if (allContentHidden) next[channelKey(type, 'onlyCategories')] = false;
      }
    }
    return next;
  }

  function updateSettingControlStates() {
    for (const button of document.querySelectorAll('button[data-setting]')) {
      const key = button.dataset.setting;
      if (!key || !Object.prototype.hasOwnProperty.call(current, key)) continue;
      const active = Boolean(current[key]);
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
  }

  async function save(patch) {
    patch = syncChannelModesFromChildSettings(patch);
    Object.assign(current, patch);
    showStatus('正在保存…');
    try {
      await chrome.storage.sync.set(patch);
      showStatus('设置已保存');
    } catch {
      showStatus('保存失败，请检查扩展权限');
    }
    populateMasterState();
    updateChannelHomeMaster();
    updateHomeMaster();
    updateSettingControlStates();
    renderStatusFilters();
  }

  function settingChip(settingKey, title, className = 'setting-chip') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.dataset.setting = settingKey;
    button.textContent = title;
    button.setAttribute('aria-pressed', String(Boolean(current[settingKey])));
    button.classList.toggle('active', Boolean(current[settingKey]));
    return button;
  }

  function toggleRow(settingKey, title, detail = '', className = 'toggle-row') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.dataset.setting = settingKey;
    button.setAttribute('aria-pressed', String(Boolean(current[settingKey])));
    button.classList.toggle('active', Boolean(current[settingKey]));
    const copy = document.createElement('span');
    copy.className = 'toggle-copy';
    const strong = document.createElement('strong');
    strong.textContent = title;
    copy.append(strong);
    if (detail) {
      const small = document.createElement('small');
      small.textContent = detail;
      copy.append(small);
    }
    const visual = document.createElement('span');
    visual.className = 'switch-visual';
    visual.setAttribute('aria-hidden', 'true');
    button.append(copy, visual);
    return button;
  }

  function renderRows(target, entries) {
    target.replaceChildren();
    for (const [key, label, detail] of entries) target.append(toggleRow(key, label, detail || ''));
  }

  function channelKey(type, field) {
    return rules.channelSettingKey(type, field);
  }

  function channelHomeKeys(type) {
    return rules.channelHomeFields(type).map((field) => channelKey(type, field));
  }

  function channelModeFlags(type, mode) {
    if (mode === 'onlyCategories') return rules.channelHomeFields(type);
    if (mode === 'onlyContent') return FILTER_FIELDS.map(([field]) => field);
    return [];
  }

  function updateChannelHomeMaster() {
    const categoriesKey = channelKey(activeChannel, 'onlyCategories');
    const contentKey = channelKey(activeChannel, 'onlyContent');
    const categoriesFlagsOn = channelModeFlags(activeChannel, 'onlyCategories')
      .every((field) => Boolean(current[channelKey(activeChannel, field)]));
    const contentFlagsOn = channelModeFlags(activeChannel, 'onlyContent')
      .every((field) => Boolean(current[channelKey(activeChannel, field)]));
    const categoriesActive = Boolean(current[categoriesKey]) && !Boolean(current[contentKey]) && categoriesFlagsOn;
    const contentActive = Boolean(current[contentKey]) && !Boolean(current[categoriesKey]) && contentFlagsOn;
    channelHomeMaster.classList.toggle('active', categoriesActive);
    channelHomeMaster.setAttribute('aria-pressed', String(categoriesActive));
    channelOnlyContent.classList.toggle('active', contentActive);
    channelOnlyContent.setAttribute('aria-pressed', String(contentActive));
  }

  function channelModePatch(type, mode, enabled) {
    const otherMode = mode === 'onlyCategories' ? 'onlyContent' : 'onlyCategories';
    const patch = {
      [channelKey(type, mode)]: enabled,
      [channelKey(type, otherMode)]: false
    };
    for (const field of channelModeFlags(type, mode)) patch[channelKey(type, field)] = enabled;
    return patch;
  }

  function normalizeStoredChannelModes() {
    for (const type of Object.keys(rules.channels)) {
      const categoriesKey = channelKey(type, 'onlyCategories');
      const contentKey = channelKey(type, 'onlyContent');
      if (Boolean(current[categoriesKey]) && Boolean(current[contentKey])) {
        current[categoriesKey] = false;
        current[contentKey] = false;
      } else if (current[categoriesKey]) {
        for (const field of channelModeFlags(type, 'onlyCategories')) current[channelKey(type, field)] = true;
      } else if (current[contentKey]) {
        for (const field of channelModeFlags(type, 'onlyContent')) current[channelKey(type, field)] = true;
      }
    }
  }

  function renderChannel(type) {
    activeChannel = rules.channels[type] ? type : 'anime';
    channelTypeInput.value = activeChannel;
    const config = rules.channels[activeChannel];
    channelHomeSummary.textContent = `${config.label}主页`;

    moduleSettings.replaceChildren();
    for (const [field, getLabel] of CHANNEL_MODULES) {
      const key = channelKey(activeChannel, field);
      moduleSettings.append(toggleRow(key, getLabel(config)));
    }

    filterSettings.replaceChildren();
    for (const [field, label] of FILTER_FIELDS) {
      filterSettings.append(toggleRow(channelKey(activeChannel, field), label));
    }

    cardRatingSettings.replaceChildren(
      toggleRow(channelKey(activeChannel, 'hideCardRatings'), '屏蔽卡片评分')
    );
    minScoreInput.value = Number(current[channelKey(activeChannel, 'minScore')]) || 0;
    minCountInput.value = Number(current[channelKey(activeChannel, 'minRatingCount')]) || 0;
    renderStatusFilters();
    updateChannelHomeMaster();
    updateDisabledState();
  }

  function renderStatusFilters() {
    statusFilters.replaceChildren();
    const config = rules.channels[activeChannel];
    const key = rules.statusFilterKey(activeChannel);
    const enabledKey = rules.statusFilterEnabledKey(activeChannel);
    const selected = new Set((Array.isArray(current[key]) ? current[key] : []).map(String));
    const master = document.querySelector('#channelStatusMaster');
    if (master) {
      const active = current[enabledKey] !== false;
      master.classList.toggle('active', active);
      master.setAttribute('aria-pressed', String(active));
      master.title = active ? '当前会隐藏所选收藏状态的作品卡片' : '当前不按个人收藏状态隐藏作品卡片';
      const visual = master.querySelector('.mini-switch');
      if (visual) visual.setAttribute('aria-hidden', 'true');
    }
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
        const customizedKey = rules.channelSettingKey(activeChannel, 'excludeStatusesCustomized');
        void save({ [key]: [...next].sort((a, b) => Number(a) - Number(b)), [customizedKey]: true });
      });
      statusFilters.append(button);
    }
  }

  function updateHomeMaster() {
    const allHidden = HOME_ALL_KEYS.every((key) => Boolean(current[key]));
    const homeMaster = document.querySelector('#homeMaster');
    homeMaster.replaceChildren(toggleRow('__homeCleanMode', '首页清爽模式', '', 'toggle-row home-master-row'));
    const row = homeMaster.querySelector('[data-setting="__homeCleanMode"]');
    row.removeAttribute('data-setting');
    row.dataset.homeMaster = 'true';
    row.classList.toggle('active', allHidden);
    row.setAttribute('aria-pressed', String(allHidden));

  }

  function renderHome() {
    updateHomeMaster();
    renderRows(document.querySelector('#homeActivityFeed'), [HOME_TOP[0]]);
    renderRows(document.querySelector('#homePublishingColumn'), [HOME_TOP[1]]);
    renderRows(document.querySelector('#homeOtherActivity'), [HOME_TOP[2]]);
    renderRows(document.querySelector('#homeCommunity'), HOME_COMMUNITY);
    document.querySelector('#homePromotion').replaceChildren(...HOME_PROMOTION.map(([key, label]) => settingChip(key, label)));
    renderRows(document.querySelector('#homeOther'), HOME_OTHER);
  }

  function hoverSettingKey(menuKey, itemKey) { return `hoverMenuHide_${menuKey}_${itemKey}`; }

  function renderHoverPanel(target, menuKey) {
    const menu = hoverRules.menus[menuKey];
    target.replaceChildren();
    if (!menu) return;
    for (const section of menu.sections) {
      const group = document.createElement('section');
      group.className = 'hover-setting-group';
      if (section.title && section.title !== '单独入口') {
        const heading = document.createElement('div');
        heading.className = 'hover-group-title';
        heading.textContent = section.title;
        group.append(heading);
      }
      if (section.mode === 'single') {
        for (const entry of section.items) {
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'hover-switch-row';
          row.dataset.setting = hoverSettingKey(menuKey, entry.key);
          row.setAttribute('aria-pressed', String(Boolean(current[row.dataset.setting])));
          const label = document.createElement('span');
          label.className = 'hover-item-label';
          label.textContent = entry.label;
          const sw = document.createElement('span');
          sw.className = 'switch-visual';
          sw.setAttribute('aria-hidden', 'true');
          row.append(label, sw);
          group.append(row);
        }
      } else {
        const chips = document.createElement('div');
        chips.className = 'hover-chip-row';
        for (const entry of section.items) {
          const chip = settingChip(hoverSettingKey(menuKey, entry.key), entry.label, 'setting-chip hover-menu-chip');
          chips.append(chip);
        }
        group.append(chips);
      }
      target.append(group);
    }
  }

  function getHoverMenuContentHeight(menu) {
    let height = 0;
    menu.sections.forEach((section, index) => {
      if (index > 0) height += 12;
      if (section.title && section.title !== '单独入口') height += 17;
      if (section.mode === 'single') height += section.items.length * 27;
      else height += Math.ceil(section.items.length / 2) * 29;
    });
    return height + 12;
  }

  function setFixedHoverPanelHeight() {
    const wrapper = document.querySelector('#hoverSettingsPanels');
    if (!wrapper) return;
    const maxContentHeight = Math.max(...Object.values(hoverRules.menus).map(getHoverMenuContentHeight));
    wrapper.style.setProperty('--hover-panel-content-height', `${Math.ceil(maxContentHeight)}px`);
  }

  function renderHoverMenus() {
    const leftSelect = document.querySelector('#hoverLeftMenu');
    const rightSelect = document.querySelector('#hoverRightMenu');
    leftSelect.value = activeHoverLeft;
    rightSelect.value = activeHoverRight;
    renderHoverPanel(document.querySelector('#hoverLeftItems'), activeHoverLeft);
    renderHoverPanel(document.querySelector('#hoverRightItems'), activeHoverRight);
    setFixedHoverPanelHeight();
  }

  function renderSubject() {
    document.querySelector('#subjectRatingSetting').replaceChildren(
      toggleRow('hideRating', '屏蔽评分')
    );
    const quick = document.querySelector('#subjectQuickSettings');
    quick.replaceChildren(...SUBJECT_QUICK.map(([key, label]) => settingChip(key, label, 'quick-chip')));
    document.querySelector('#subjectNavigationSettings').replaceChildren(
      ...SUBJECT_NAV_ITEMS.map(([key, label]) => settingChip(key, label, 'nine-chip'))
    );
    renderSubjectLeftList();
  }

  function currentSubjectFields() {
    return subjectFieldsByType[activeSubjectType] || subjectFieldsByType.anime || [];
  }

  function subjectLeftOrderKey(type = activeSubjectType) { return `subjectLeftOrder_${type}`; }
  function subjectLeftPinnedKey(type = activeSubjectType) { return `subjectLeftPinned_${type}`; }
  function subjectLeftHideKey(type, field) { return `subjectLeftHide_${type}_${field}`; }

  function normalizedLeftOrder() {
    const type = activeSubjectType;
    const fields = currentSubjectFields();
    const known = [
      ...fields.map((field) => subjectLeftHideKey(type, field.key)),
      `subjectLeftHide_${type}_recommendation`,
      `subjectLeftHide_${type}_whoWatching`
    ];
    const stored = Array.isArray(current[subjectLeftOrderKey(type)]) ? current[subjectLeftOrderKey(type)] : [];
    const filtered = stored.filter((key, index) => known.includes(key) && stored.indexOf(key) === index);
    return [...filtered, ...known.filter((key) => !filtered.includes(key))];
  }

  function renderSubjectLeftList() {
    activeSubjectType = subjectTypes.includes(subjectLeftTypeInput.value) ? subjectLeftTypeInput.value : 'anime';
    subjectLeftTypeInput.value = activeSubjectType;
    const type = activeSubjectType;
    const query = String(subjectLeftSearch.value || '').trim().toLocaleLowerCase();
    const order = normalizedLeftOrder();
    const pinnedKey = subjectLeftPinnedKey(type);
    const pinned = new Set(Array.isArray(current[pinnedKey]) ? current[pinnedKey] : []);
    const fields = currentSubjectFields();
    const fieldMap = new Map(fields.map((field) => [subjectLeftHideKey(type, field.key), field]));
    const recommendationKey = `subjectLeftHide_${type}_recommendation`;
    const whoKey = `subjectLeftHide_${type}_whoWatching`;
    const specialMap = new Map([
      [recommendationKey, { label: '推荐', detail: '推荐本条目的目录。' }],
      [whoKey, { label: type === 'person' ? '谁收藏了' : '谁在看', detail: type === 'person' ? '谁收藏了这个人物。' : '谁在读、看、听或玩。' }]
    ]);
    const sorted = order.sort((a, b) => Number(pinned.has(b)) - Number(pinned.has(a)));
    subjectLeftList.replaceChildren();

    for (const key of sorted) {
      const field = fieldMap.get(key);
      const special = specialMap.get(key);
      const labelText = field?.label || special?.label;
      if (!labelText) continue;
      if (query && !labelText.toLocaleLowerCase().includes(query) && !key.toLocaleLowerCase().includes(query)) continue;

      const row = document.createElement('div');
      row.className = 'subject-left-row';
      row.dataset.leftKey = key;

      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = `pin-button${pinned.has(key) ? ' active' : ''}`;
      pin.title = pinned.has(key) ? '取消置顶' : '置顶';
      pin.setAttribute('aria-label', pin.title);
      pin.textContent = '⌖';
      pin.addEventListener('click', () => {
        const next = new Set(Array.isArray(current[pinnedKey]) ? current[pinnedKey] : []);
        if (next.has(key)) next.delete(key); else next.add(key);
        void save({ [pinnedKey]: [...next] }).then(renderSubjectLeftList);
      });

      const label = document.createElement('span');
      label.className = 'left-row-label';
      label.textContent = labelText;
      if (special?.detail) label.title = special.detail;

      const hide = settingChip(key, '', 'left-hide-switch');
      hide.setAttribute('aria-label', `屏蔽${labelText}`);
      hide.title = `屏蔽${labelText}`;
      hide.innerHTML = '<span aria-hidden="true"></span>';

      const drag = document.createElement('button');
      drag.type = 'button';
      drag.className = 'drag-handle';
      drag.title = '按住拖动排序';
      drag.setAttribute('aria-label', '按住拖动排序');
      drag.draggable = true;
      drag.textContent = '☰';
      drag.addEventListener('dragstart', (event) => {
        draggedLeftKey = key;
        row.classList.add('dragging');
        event.dataTransfer?.setData('text/plain', key);
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      });
      drag.addEventListener('dragend', () => {
        draggedLeftKey = null;
        row.classList.remove('dragging');
        subjectLeftList.querySelectorAll('.subject-left-row').forEach((item) => item.classList.remove('drop-target'));
      });
      row.addEventListener('dragover', (event) => {
        if (!draggedLeftKey || draggedLeftKey === key) return;
        event.preventDefault();
        row.classList.add('drop-target');
      });
      row.addEventListener('dragleave', () => row.classList.remove('drop-target'));
      row.addEventListener('drop', (event) => {
        event.preventDefault();
        row.classList.remove('drop-target');
        const from = draggedLeftKey || event.dataTransfer?.getData('text/plain');
        if (!from || from === key) return;
        const next = normalizedLeftOrder();
        const fromIndex = next.indexOf(from);
        const toIndex = next.indexOf(key);
        if (fromIndex < 0 || toIndex < 0) return;
        next.splice(fromIndex, 1);
        next.splice(toIndex, 0, from);
        draggedLeftKey = null;
        void save({ [subjectLeftOrderKey(type)]: next }).then(renderSubjectLeftList);
      });

      row.append(pin, label, hide, drag);
      subjectLeftList.append(row);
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
      if (input.id !== 'enabled' && input.id !== 'subjectLeftSearch') input.disabled = disabled;
    });
    document.querySelectorAll('.setting-chip, .status-chip, .toggle-row, .hover-switch-row, .status-master-toggle, .left-hide-switch, .pin-button, .drag-handle, .theme-choice').forEach((button) => {
      if (button.id !== 'resetDefaults') button.disabled = disabled;
    });
    document.querySelector('#resetDefaults').disabled = false;
    enabledInput.disabled = false;
  }

  function switchTab(name, options = {}) {
    const next = validTabs.includes(name) ? name : 'channel';
    if (activeTab && activeTab !== next && options.keepScroll !== false) {
      popupUiState.scrollByTab = { ...(popupUiState.scrollByTab || {}), [activeTab]: window.scrollY || 0 };
    }
    activeTab = next;
    document.querySelectorAll('.tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.tab === next));
    document.querySelectorAll('.tab-panel').forEach((panel) => { panel.hidden = panel.id !== `tab-${next}`; });
    if (options.restoreScroll !== false) {
      const savedY = Number(popupUiState.scrollByTab?.[next]);
      requestAnimationFrame(() => window.scrollTo(0, Number.isFinite(savedY) ? Math.max(0, savedY) : 0));
    }
    if (options.persist !== false) schedulePopupUiSave();
  }

  function scheduleNumberSave(key, input, max = Number.MAX_SAFE_INTEGER) {
    const value = Math.min(max, Math.max(0, Number(input.value) || 0));
    input.value = String(value);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void save({ [key]: value }), 220);
  }

  function renderAll() {
    renderChannel(activeChannel);
    renderHome();
    renderSubject();
    renderGeneral();
    populateMasterState();
    updateChannelHomeMaster();
    updateHomeMaster();
    refreshShortcutLabels();
  }

  function renderGeneral() {
    renderRows(document.querySelector('#dockSettings'), DOCK_ITEMS);
    const primary = document.querySelector('#navPrimarySettings');
    const secondary = document.querySelector('#navSecondarySettings');
    primary.replaceChildren(...NAV_PRIMARY.map(([key, label]) => settingChip(key, label, 'nav-chip')));
    secondary.replaceChildren(...NAV_SECONDARY.map(([key, label]) => settingChip(key, label, 'nav-chip secondary-nav-chip')));
    renderHoverMenus();
    renderRows(document.querySelector('#footerSettings'), FOOTER_ITEMS);
  }

  document.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => switchTab(tab.dataset.tab)));

  document.querySelector('#extensionShortcutLink')?.addEventListener('click', openChromeShortcutSettings);
  document.querySelector('#collectionShortcutLink')?.addEventListener('click', openChromeShortcutSettings);
  document.querySelector('#channelStatusMaster')?.addEventListener('click', () => {
    if (!current.enabled) return;
    const key = rules.statusFilterEnabledKey(activeChannel);
    void save({ [key]: current[key] === false });
  });
  enabledInput.addEventListener('change', () => void save({ enabled: enabledInput.checked }));

  document.querySelector('.app').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-setting]');
    if (!button || button.disabled) return;
    const key = button.dataset.setting;
    const patch = { [key]: !Boolean(current[key]) };
    const pairedSubjectTab = SUBJECT_QUICK_TAB_PAIRS[key];
    if (pairedSubjectTab) patch[pairedSubjectTab] = patch[key];
    const channelMatch = key.match(/^channel_(anime|book|music|game|real)_(.+)$/);
    if (channelMatch) {
      const [, type, field] = channelMatch;
      if (channelModeFlags(type, 'onlyCategories').includes(field)) patch[channelKey(type, 'onlyCategories')] = false;
      if (channelModeFlags(type, 'onlyContent').includes(field)) patch[channelKey(type, 'onlyContent')] = false;
    }
    void save(patch);
  });

  channelTypeInput.addEventListener('change', () => { renderChannel(channelTypeInput.value); savePopupUiState(); });
  minScoreInput.addEventListener('change', () => scheduleNumberSave(channelKey(activeChannel, 'minScore'), minScoreInput, 10));
  minCountInput.addEventListener('change', () => scheduleNumberSave(channelKey(activeChannel, 'minRatingCount'), minCountInput));

  channelHomeMaster.addEventListener('click', () => {
    if (!current.enabled) return;
    const active = channelHomeMaster.getAttribute('aria-pressed') === 'true';
    void save(channelModePatch(activeChannel, 'onlyCategories', !active));
  });

  channelOnlyContent.addEventListener('click', () => {
    if (!current.enabled) return;
    const active = channelOnlyContent.getAttribute('aria-pressed') === 'true';
    void save(channelModePatch(activeChannel, 'onlyContent', !active));
  });

  document.querySelector('#homeMaster').addEventListener('click', (event) => {
    const master = event.target.closest('[data-home-master="true"]');
    if (!master || !current.enabled) return;
    const allHidden = HOME_ALL_KEYS.every((key) => Boolean(current[key]));
    void save(Object.fromEntries(HOME_ALL_KEYS.map((key) => [key, !allHidden])));
  });

  subjectLeftSearch.addEventListener('input', renderSubjectLeftList);
  subjectLeftTypeInput.addEventListener('change', () => { renderSubjectLeftList(); savePopupUiState(); });

  document.querySelector('#hoverLeftMenu').addEventListener('change', (event) => {
    activeHoverLeft = event.target.value;
    renderHoverMenus();
    void save({ hoverMenuLeftSelection: activeHoverLeft });
    savePopupUiState();
  });
  document.querySelector('#hoverRightMenu').addEventListener('change', (event) => {
    activeHoverRight = event.target.value;
    renderHoverMenus();
    void save({ hoverMenuRightSelection: activeHoverRight });
    savePopupUiState();
  });

  document.querySelectorAll('[data-theme-choice]').forEach((button) => {
    button.addEventListener('click', () => void save({ theme: button.dataset.themeChoice }));
  });

  document.querySelector('#resetDefaults').addEventListener('click', async () => {
    Object.keys(current).forEach((key) => delete current[key]);
    Object.assign(current, structuredClone(defaults));
    try {
      await chrome.storage.sync.set(defaults);
      renderAll();
      showStatus('已恢复全部默认设置');
    } catch {
      showStatus('恢复失败，请检查扩展权限');
    }
  });

  // Keep the popup controls live when a keyboard command changes settings
  // while the popup remains open. The storage event is the single source of truth.
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'sync') return;
    for (const [key, change] of Object.entries(changes)) {
      if (change.newValue === undefined) delete current[key];
      else current[key] = change.newValue;
    }
    renderAll();
  });

  chrome.storage.sync.get(null).then(async (stored) => {
    const migrated = globalThis.BangumiCleanMigrateSettings?.migrateStoredSettings(stored || {}) || { ...defaults, ...(stored || {}) };
    if (stored?.subjectQuickTabSyncMigrated !== true && migrated.subjectQuickTabSyncMigrated === true) {
      await chrome.storage.sync.set({
        subjectTabHideComments: migrated.subjectTabHideComments,
        subjectTabHideReviews: migrated.subjectTabHideReviews,
        subjectTabHideDiscussion: migrated.subjectTabHideDiscussion,
        subjectQuickTabSyncMigrated: true
      });
    }
    Object.assign(current, defaults, migrated);
    activeHoverLeft = ['anime', 'book', 'music', 'game', 'real'].includes(current.hoverMenuLeftSelection) ? current.hoverMenuLeftSelection : 'anime';
    activeHoverRight = ['my', 'people', 'group', 'explore'].includes(current.hoverMenuRightSelection) ? current.hoverMenuRightSelection : 'my';
    if (!('footerHideAll' in (stored || {}))) current.footerHideAll = Boolean((stored || {}).footerHideAbout ?? defaults.footerHideAll);
    normalizeStoredChannelModes();
    channelTypeInput.value = activeChannel;
    subjectLeftTypeInput.value = activeSubjectType;
    for (const type of subjectTypes) {
      const orderKey = subjectLeftOrderKey(type);
      const pinnedKey = subjectLeftPinnedKey(type);
      if (!Array.isArray(current[orderKey])) current[orderKey] = [...defaults[orderKey]];
      if (!Array.isArray(current[pinnedKey])) current[pinnedKey] = [...defaults[pinnedKey]];
    }
    renderAll();
    switchTab(activeTab, { keepScroll: false, persist: false, restoreScroll: false });
    restorePopupUiState();
  }).catch(() => {
    renderAll();
    switchTab(activeTab, { keepScroll: false, persist: false, restoreScroll: false });
    restorePopupUiState();
    showStatus('无法读取设置');
  });

  document.addEventListener('toggle', (event) => {
    if (event.target instanceof HTMLDetailsElement && accordionIds.includes(event.target.id)) schedulePopupUiSave();
  }, true);
  window.addEventListener('scroll', schedulePopupUiSave, { passive: true });
  window.addEventListener('pagehide', savePopupUiState);
  window.addEventListener('beforeunload', savePopupUiState);
  refreshShortcutLabels();
})();
