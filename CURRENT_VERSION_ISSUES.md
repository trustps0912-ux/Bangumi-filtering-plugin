# 当前版本问题记录：v0.2.15

## v0.2.11 historical changes
- 完全移除首页“铺满卡片”功能：移除设置项、页面高度脚本、样式与 UI 控件，不再改变首页进度管理组件布局。
- 新增原生顶部导航悬停子菜单屏蔽配置：动画、书籍、音乐、游戏、三次元、人物、小组、探索，以及右上角头像“我的”菜单。
- 悬停屏蔽仅隐藏 Bangumi 原生子菜单中的选定项目，不在网页上注入任何控制面板，也不添加鼠标悬停事件。
- 设置位于“通用 > 顶部导航栏”下方，使用左右两张等宽、等高灰色面板；固定高度按所有可选菜单中内容最多者计算。
- 左侧默认动画，右侧默认我的；两个选择分别记住。单独入口使用开关，同组多个入口使用标签。
- 移除单项开关左侧的粉色箭头，统一标题、说明和选项文字左对齐，并压缩折叠标题的垂直空间。
- 首页明确提示：个性化或第三方脚本重新排版可能导致屏蔽规则无法正确识别。

## Validation
- Automated tests cover menu rule mapping and the removal of the old fill-card behavior.
- Manual verification on a logged-in Chrome session remains the final check for custom themes and third-party DOM changes.


## v0.2.12 scope
- Hover submenu controls are part of General > Top Navigation, not a separate settings tab or an on-page overlay.
- Content script hides only matching anchors/rows in Bangumi's original hover menus; it does not listen for pointer hover or inject UI.
- Both panels use a fixed equal height derived from the largest menu definition, independent of the current selection.
- Old popup UI state pointing at the removed Hover tab is redirected to General.


## v0.2.13 scope
- Navigation-hover single-item controls now use the shared `toggleRow` renderer and active-state CSS, so the switch track and row highlight turn pink exactly like other standard settings switches.
- Multi-item chip controls and page-side native submenu filtering are unchanged.


## v0.2.15
- All accordion title hints now use one shared three-column grid and right-align the hint. Nested module descriptions and toggle-row descriptions retain their original left alignment.
- Hover-menu settings panels have no inner scrollbar and fully expand to show all options; the two panels remain equal-height based on the longest menu and may grow naturally if content exceeds the estimate.

- Removed the popup tagline text “点击标题打开 GitHub” without changing unrelated module labels or descriptions.
