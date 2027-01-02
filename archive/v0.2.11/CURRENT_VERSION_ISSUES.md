# 当前版本问题记录：v0.2.11

## v0.2.11 changes
- 完全移除首页“铺满卡片”功能：移除设置项、页面高度脚本、样式与 UI 控件，不再改变首页进度管理组件布局。
- 新增顶部导航悬停菜单屏蔽：动画、书籍、音乐、游戏、三次元、人物、小组、探索，以及右上角头像“我的”菜单。
- 悬停菜单设置以左右两张等宽灰色面板呈现；左侧默认动画，右侧默认我的；两个下拉选择分别记住上次选择。
- 单独入口使用开关，同组多个入口使用点按标签；“我看 / 我读 / 我听 / 我玩”等组名仅作为文字说明。
- 统一开关行文字左对齐、图标后文字起始位置，压缩设置行和折叠标题的垂直占用。
- 首页明确提示：个性化或第三方脚本重新排版可能导致屏蔽规则无法正确识别。

## Validation
- Automated tests cover menu rule mapping and the removal of the old fill-card behavior.
- Manual verification on a logged-in Chrome session remains the final check for custom themes and third-party DOM changes.
