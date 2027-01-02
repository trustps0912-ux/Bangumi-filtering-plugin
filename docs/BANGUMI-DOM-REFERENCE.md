# Bangumi 页面 DOM 对照（v0.2.6 基线；v0.2.7 补充）

本文根据用户提供的 `归档.zip` 中保存的 Bangumi HTML 页面和随附资源核对。它记录页面快照中观察到的结构，不保证 Bangumi 未来模板不变。动态节点在静态 HTML 中不存在时，必须按 fail-open 原则处理。

## 1. URL 上下文边界

三个受支持主机 `bangumi.tv`、`bgm.tv`、`chii.in` 使用相同的 pathname 分类：

| 上下文 | 匹配路径 | 不应匹配 |
|---|---|---|
| 首页 | `/` | `/home`、`/calendar` |
| 作品列表 | `/(anime\|book\|music\|game\|real)/browser` 及子路径 | 媒体根路径、`/subject/<id>` |
| 频道主页 | 精确 `/(anime\|book\|music\|game\|real)`，可有结尾 `/` | `/browser`、`/blog`、`/tag` |
| 作品详情 | 精确 `/subject/<数字ID>`，可有结尾 `/` | `/subject/<id>/reviews` 等子路径 |
| 人物详情 | 精确 `/character/<数字ID>`、`/person/<数字ID>` | `/mono`、`/person/<id>/works` |
| 其他 | 以上之外所有路径 | 不运行页面专属过滤 |

Dock、顶部导航、页脚属于全局设置，不受上述页面类型约束。Manifest 仅负责在三个域名载入内容脚本；每个页面专属模块必须再检查 `classifyPath(location.pathname)`。

## 2. 首页快照

来源：`Bangumi 番组计划.html`。

| 功能 | 观察到的节点 | 处理说明 |
|---|---|---|
| 左主栏 | `#columnHomeA` | 首页主内容区域 |
| 右栏 | `#columnHomeB` | 右侧社区、推广和其他模块；首页右侧识别不得超出此节点 |
| 个人进度卡片 | `#prgManager` | 保留 Bangumi 原始布局；扩展不再修改此组件尺寸 |
| 社区相关 | `#home_grp_tpc`、`#home_subject_tpc` | 两个独立模块 |
| 推广 / 公告 | `#home_announcement` | 页面快照中的推广模块 |
| 日历 | `#home_calendar` | 每日放送 / 日历模块 |
| 社区年鉴 | `#homeWrapped2026`、`#homeWrapped2026Discussion` | 两个同级元素；不能假定共享同一父卡片 |
| 右下角工具栏 | `#dock` | 全部 Dock 子入口隐藏后可隐藏该根容器 |
| 页脚 | `#footer` | 全站通用总开关的目标 |

首页静态 HTML 未包含底部活动时间线的异步目标。随附 `g=js`（Bangumi 页面脚本资源）显示时间线模块使用 `#timelineTabs`、`#SayFrom`、`#tmlContent`，并通过 `#columnTimelineInnerWrapper` 进行滚动定位。因此扩展不得将 `#home_tml`（右栏“在刚才”卡片）误当成底部他人动态，也不得用 `document.body` 兜底扫描。

## 3. 频道主页与作品列表

来源：`动画 _ Bangumi 番组计划.html`、`全部动画 _ Bangumi 番组计划.html`。

| 功能 | 节点 |
|---|---|
| 频道 / 列表左栏 | `#columnSubjectBrowserA` |
| 频道 / 列表右栏 | `#columnSubjectBrowserB` |

二者在保存的频道首页和 `/browser` 页面快照都存在，但专属规则必须通过 pathname 区分：五类媒体根路径才允许执行频道内容和右侧筛选；`/<media>/browser` 仅允许执行作品列表卡片评分、阈值和收藏状态。右侧筛选的分类、来源、类型、时间、标签需按独立标题及对应内容区识别；隐藏“标签”要同时处理“标签汇总 ...more”标题与标签集合。

## 4. 媒体作品详情

来源：`Tom and Jerry _ Bangumi 番组计划.html`（动画）、`スピリットサークル _ Bangumi 番组计划.html`（书籍）、`ぴ _ Bangumi 番组计划.html`（音乐）、`Summer Pockets Sunnyside Stories _ Bangumi 番组计划.html`（游戏）、`Avengers_ Doomsday _ Bangumi 番组计划.html`（三次元）。

| 功能 | 节点 |
|---|---|
| 左侧详细栏根 | `#columnSubjectHomeA` |
| 信息区 | `#bangumiInfo`，其中包含 `#infobox` |
| 推荐目录 | `#subjectPanelIndex` |
| 谁读 / 看 / 听 / 玩 | `#subjectPanelCollect` |
| 分享 | `#panelInterestWrapper .shareBtn` |

动画、书籍、音乐、游戏、三次元页面中的以上稳定结构一致。类别优先从顶栏当前顶级焦点链接的 href 识别，例如 `a.focus[href="https://bangumi.tv/anime"]`。不能只使用 `#headerSubject` 的 schema：归档中动画和三次元都可能是 `v:Movie`。若焦点链接缺失且 schema 是 `v:Movie`，必须 fail-closed，不应用任何媒体类别的左栏规则。

## 5. 人物详情

来源：`水上悟志 _ Bangumi 番组计划.html`、`照井有栖 _ Bangumi 番组计划.html`。

| 功能 | 节点 |
|---|---|
| 人物左侧根 | `#columnCrtA` |
| 人物信息 | `#columnCrtA > .infobox`，字段列表 `#infobox` |
| 推荐目录 | `#subjectPanelIndex` |
| 谁收藏了 | `#crtPanelCollect` |

人物的 `#crtPanelCollect` 不能与媒体详情的 `#subjectPanelCollect` 混用。人物类型保存独立的字段隐藏、顺序和置顶设置。

## 6. 顶部导航与通用区域

来源：所有归档页面中的 header / Dock / footer。

- 顶部导航容器：`#headerNeue2 #navMenuNeue`；顶级菜单为直接子级 `li > a[href]`。
- 当前页面顶级类型使用 `a.focus`；归档中其 class 不一定包含 `.top`。媒体详情应依据这个焦点链接的 href 区分类型。
- 子菜单链接是顶级菜单 `li` 的后代；隐藏设置只匹配直接顶级锚点，不扫描子菜单，否则可能误判并删除 hover 子菜单。
- 搜索：`#headerNeue2 #headerSearchWrapper`，移动紧凑入口为 `#headerNeue2 label.search-menu-compact`。
- 个人头像：`#headerNeue2 .idBadgerNeue > a.avatar[href*="/user/"]`。它与 Dock 的个人入口是两个不同的目标。
- Dock：`#dock`；页脚：`#footer`。

## 7. 归档与验证限制

- 本文的节点名称来自用户保存的静态 HTML 快照和页面关联脚本，不表示当前线上所有用户主题都使用完全一致的 DOM。
- 首页发表框和时间线由 Bangumi 脚本动态加载；静态快照无法完整验证其最终层级。无法找到明确目标或共同容器时必须保持原样，不能扩大到整个主栏或页面 body。
- 推荐 / 谁在看、分享和个人收藏等模块的行为需要用户登录态 Chrome 实机验收；自动化路由和规则测试不能代替视觉回归。


## 8. 未过滤 browser 卡片与收藏标记（v0.2.7 样本）

来源：用户上传的 `归档(1).zip` 中未过滤动画、图书、游戏 `/browser` 页面。

| 功能 | 已核实结构 | 解析规则 |
|---|---|---|
| 列表边界 | `#browserItemList > li.item` | 只处理该列表内的 `li.item`，不扫描整栏或推荐区域 |
| 评分 | `.rateInfo small.fade` | 读取十进制评分 |
| 评分人数 | `.rateInfo .tip_j` | 读取括号内 `人评分` 数值 |
| 已收藏状态 | `.collectBlock .collectModify a.thickbox.l` | 读取“已看过 / 已读过 / 已玩过”等本地文字，按媒体状态标签映射代码 |
| 未收藏状态 | `.collectBlock .collectMenu` | 本地即可判定为未收藏，不请求 API |

过滤第一轮同步解析当前已加载卡片；只有对应卡片缺少本地标记时才调用公开 API 兜底。私有收藏不可访问时 fail-open。页面动态加载出新 `li.item` 时，MutationObserver 只重新处理列表目标。

## 9. 未过滤首页发表包装区与详情社区区（v0.2.7 样本）

- 首页发表框：`form#SayFrom` 位于 `.TsukkmiBox.clearit` 发布容器中，包装区还包含 `#SayInput`、`.tsukkmiToolbar`、`#submitBtnO` / submit input。隐藏发表栏目时应处理发布 wrapper，不能扩大至 `#columnTimelineInnerWrapper` 的时间线兄弟内容。
- 作品详情评论 / 讨论 / 吐槽：在 `#columnSubjectHomeB` 中，每个标题 `h2.subtitle` 与对应内容位于同一个 `.subject_section`。隐藏时应隐藏完整 `.subject_section`，同时隐藏顶部 `ul.navTabs` 对应 tab。
- 音乐 browser 与音乐详情没有独立未过滤 HTML 样本；当前复用动画、图书、游戏及其他媒体详情已验证的通用卡片 / 详情结构。若音乐页面实际结构不同，需要另取未过滤样本后再扩展，不猜测其 DOM。


## 顶部悬停菜单快照（v0.2.11）

- 媒体导航：`#headerNeue2 #navMenuNeue > li > ul`，动画、书籍、音乐、游戏、三次元分别按实际子链接路径匹配。
- 人物 / 小组 / 探索：分别位于顶级导航 `#navMenuNeue` 对应 li 的直接子 ul。
- 我的：顶部头像下拉菜单为 `#headerNeue2 #badgeUserPanel`。
- 扩展设置中的悬停屏蔽开关只对照上述原生子菜单路径隐藏匹配链接 / 列表项；不向页面注入控制面板，也不添加鼠标悬停事件。
