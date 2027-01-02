# 当前版本问题记录：v0.2.6

基线：GitHub `main` 中 v0.2.5 完整源码。开发前已读取仓库完整目录、README、manifest、近期提交、测试及 `archive/v0.2.5/`，并检查用户上传的 `归档.zip` 中十个 Bangumi 页面及其随附 CSS / JS 资源。三个支持域名经用户确认全部保留，页面功能按 pathname 严格隔离。

## 本轮需求与处理

1. **页面路径隔离（强制规则）**
   - `/` 仅首页。
   - `/(anime|book|music|game|real)/browser` 及其子路径仅作品列表。
   - 精确 `/(anime|book|music|game|real)` 或带结尾 `/` 仅频道主页。
   - 精确 `/subject/<数字ID>` 仅作品详情。
   - 精确 `/character/<数字ID>` 与 `/person/<数字ID>` 仅人物详情。
   - 其余路径均不启用这些页面专属逻辑。该规则在 `bangumi.tv`、`bgm.tv`、`chii.in` 三个域名一致。通用 Dock、顶部导航、页脚仍可全局启用。

2. **展开结构 UI**
   - 所有弹窗可展开区域的 `<summary>` 左侧使用简洁白色三角符号；展开状态旋转，不使用 emoji。

3. **频道主页与作品列表**
   - 媒体详情类型识别依据顶部导航直接子项中的 `.focus` 链接路径；不能仅依据 `v:Movie`，因为动画与三次元的 schema 可能重叠。焦点链接缺失且 schema 存在歧义时不应用类别设置。
   - 分类筛选仍分别定位分类、来源、类型、时间、标签模块；标签标题与内容作为完整模块处理。
   - 左侧和右侧模式、列表过滤保留独立设置键，不跨路径共享页面效果。

4. **首页**
   - 首页右侧扫描限定 `#columnHomeB`，不使用整页兜底，保护顶部动画悬停子菜单。
   - 首页底部的动态标签、发表框、他人动态分别优先定位 `#timelineTabs`、`#SayFrom`、`#tmlContent`，且不误认右侧 `#home_tml`。
   - “铺满卡片”只调整 `#prgManager`，不依赖或改变首页清爽模式。

5. **作品详情左栏与分享**
   - 动画、书籍、音乐、游戏、三次元和人物分别存储左栏隐藏、排序、置顶设置。
   - 媒体详情的推荐与收藏模块为 `#subjectPanelIndex`、`#subjectPanelCollect`；人物页为 `#subjectPanelIndex`、`#crtPanelCollect`。
   - 分享位于 `#panelInterestWrapper .shareBtn`，仅作品详情页可执行分享隐藏规则。
   - 默认保留推荐与对应的谁在看 / 谁收藏；普通元信息默认隐藏。

6. **通用导航**
   - 搜索隐藏只定位 `#headerSearchWrapper` 与移动布局对应的搜索入口；个人隐藏只定位顶栏头像，不隐藏 Dock 个人入口。
   - 导航匹配仅使用 `#navMenuNeue` 的直接顶级链接，避免子菜单参与父级开关判断。

## 验证状态

- 已在归档 HTML 中核对首页、动画频道、动画作品列表、动画 / 书籍 / 音乐 / 游戏 / 三次元详情、两个人物页的稳定容器。
- 已核对保存页面关联的 Bangumi `g=js` 资源，确认底部时间线由 `#tmlContent`、`#timelineTabs`、`#SayFrom` 与 `#columnTimelineInnerWrapper` 动态管理。静态首页快照没有这些异步节点，所以代码定位失败时必须 fail-open。
- `npm test`：43/43 通过；全部 JavaScript `node --check` 通过；`bash -n upload-to-github.sh` 通过；`npm run build` 成功；`unzip -t dist/bangumi-clean-0.2.6.zip` 完整性通过。
- 尚未在用户 Mac 的真实登录态 Chrome 中进行视觉与交互验收；尤其是异步底部动态、发表表单、Dock 图标和人物页左栏。

## 安全边界

- 过滤只改变本地显示，不修改 Bangumi 收藏、评分、完成度或服务器内容。
- 不调用未经证实的 Bangumi“官方排序 API”；左侧排序只在本地重排页面 DOM。
- 目标结构不能唯一识别时，保持页面原样，不扩大隐藏祖先容器。
- 上传脚本只在临时克隆中精确清理旧损坏 bootstrap 文件，不使用 `rsync --delete`、force push 或标签覆盖，不删除本地源码。
