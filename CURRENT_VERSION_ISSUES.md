# 当前版本问题记录：v0.2.7

基线：GitHub `main` 中的 v0.2.6（提交 `2f85d74f8a67c5b67bd46da02c5e82e544f3f203`）。本轮读取并检查了仓库源码、README、manifest、测试、版本归档、上传脚本，以及用户提供的未过滤 `归档(1).zip` 原始 Bangumi HTML 页面。三个域名 `bangumi.tv`、`bgm.tv`、`chii.in` 均保留，页面专属逻辑严格按 pathname 隔离。

## 本轮需求与实现

1. **通用快捷键**
   - `toggle-extension`：默认 `Alt+Shift+K`；macOS 默认 `Option+Shift+K`，切换全局启用。
   - `toggle-collection-filter`：默认 `Alt+Shift+U`；macOS 默认 `Option+Shift+U`，只在受支持域名的 `/(anime|book|music|game|real)/browser` 路径切换当前媒体的个人收藏状态过滤。
   - 弹窗通过 `chrome.commands.getAll()` 显示当前浏览器实际分配的快捷键；点击文字打开 `chrome://extensions/shortcuts`。

2. **弹窗位置与折叠状态**
   - 本地记忆上次一级栏目、媒体类别、作品左栏类别、每个一级栏目的滚动位置和 `<details>` 展开状态。
   - 状态只存放在扩展弹窗自己的 localStorage，不上传、不写入 Bangumi 账户。

3. **作品列表核心过滤**
   - `getSubjectCards()` 首选严格的 `#browserItemList`，按 `li.item` 卡片边界处理。
   - 评分从 `.rateInfo small.fade` 与 `.rateInfo .tip_j` 同步解析；收藏状态从 `.collectBlock .collectModify` / `.collectMenu` 同步解析。
   - 已能从 DOM 判断的卡片立即过滤；只对本地状态缺失的卡片请求官方 API 兜底。私有收藏/API 未授权时 fail-open。
   - 五种收藏状态默认全部选中，一键状态过滤默认开启；一键开关与单项状态互相独立。v0.2.6 的空数组默认值会升级迁移为全选；用户在 v0.2.7 主动修改的选择会标记为自定义并保留。

4. **首页**
   - 发表栏通过 `#SayFrom` 与其 `.TsukkmiBox.clearit` 发布包装区定位，目标覆盖编辑框、工具栏及发表按钮；找不到明确容器时保持原样。
   - “铺满卡片”默认开启，只扩展 `#prgManager` 的横向空间，右侧内容排至下方，不覆盖或删除右侧模块。
   - 首页清爽模式和铺满卡片在弹窗同一行、左右等宽。

5. **作品详情**
   - 评论、长评、讨论版、吐槽箱按 `.subject_section > h2.subtitle` 关联完整内容区，并同步隐藏对应顶部 tab。
   - 普通左栏元信息默认显示；“推荐”和“谁在看 / 谁在读 / 谁在听 / 谁在玩”及人物“谁收藏了”默认屏蔽。类型配置仍分别保存。
   - 左侧搜索框放在栏目标题与类别选择之间，靠近右侧；移除左栏底部提示说明文字。

## 原始网页核实

- 动画列表卡片：`#browserItemList > li.item`，评分位于 `.rateInfo small.fade` 与 `.rateInfo .tip_j`，已收藏状态为 `.collectBlock .collectModify a.thickbox.l`。
- 图书未收藏卡片：`.collectBlock .collectMenu` 存在，可立即确认当前卡片无收藏状态。
- 首页发表框：`form#SayFrom` 外层为 `.TsukkmiBox.clearit`，该 wrapper 包含输入、toolbar 与 submit 区域。
- 作品详情社区模块：`#columnSubjectHomeB .subject_section > h2.subtitle`，标题与其内容同属 `.subject_section`。
- 原始归档包含动画、图书、游戏 browser 样本；含动画、图书、游戏、三次元及人物详情样本。没有独立音乐 browser 与音乐详情 HTML。

## 验证

- `npm test`：50/50 通过。
- 所有项目 JavaScript `node --check`：通过。
- `bash -n upload-to-github.sh`：通过。
- `npm run build`：通过；构建 ZIP `unzip -t`：通过。
- 尚未在用户 Mac 登录态 Chrome 进行真实视觉 / 交互回归。尤其首页发表区和动态区可能由登录态脚本异步插入；若页面节点与归档不同，优先请用户提供该页面的未过滤 HTML / DevTools DOM，不进行猜测性扩大隐藏。

## 安全边界

- 不修改 Bangumi 收藏、评分、完成度或服务器数据。
- 不绕过私有收藏权限；API 无权访问时 fail-open。
- 页面结构无法唯一识别时保持原状；不扩大到 `document.body` 或共享大父容器。
- 上传脚本只在临时克隆中精确清理旧损坏 bootstrap 文件；不使用 `rsync --delete`、force push 或覆盖 tag，不删除用户本机源码。
