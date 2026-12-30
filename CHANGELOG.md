## v0.2.13

- Unify standalone navigation-hover submenu switches with the shared settings `toggleRow` component.
- Active hover-menu switches now use the same pink track, active background/border, typography, spacing, and switch dimensions as all other standard switches.
- Leave multi-entry chip groups, hover-menu definitions, hidden-state keys, and page-side native menu hiding behavior unchanged.

## v0.2.12

- Move hover-submenu hiding controls into General > Top Navigation, directly below the top navigation settings.
- Remove the injected on-page overlay and all mouse-enter / mouse-leave triggers. Hover settings now only hide matching items in Bangumi's native menus.
- Keep both configuration panels the same width and fixed height, calculated from the largest supported menu, independent of the currently selected menu.
- Remove the pink chevron from individual menu switches and left-align labels, group titles, and panel text.
- Compact collapsed accordion headers and make their titles consistently left-aligned.
- Existing hidden-item settings and selection defaults are preserved.

## v0.2.11

- Removed the homepage fill-card feature completely, including its setting, runtime height logic, and CSS.
- Added individually configurable hover submenu filters for anime, books, music, games, real-life media, people, groups, explore, and the top-right avatar menu.
- Added two equal-width gray settings panels with remembered selections; left defaults to anime and right defaults to My.
- Single submenu entries use switches; multi-entry groups use chips; group labels such as “我看” remain descriptive text.
- Unified left-aligned setting labels and reduced vertical spacing in compact controls and collapsed sections.
- Added a homepage warning that personalized layouts and third-party scripts can prevent reliable element matching.

## v0.2.10

- Rebuilt “铺满卡片” against the supplied real homepage DOM: `#prgManager` fills the remaining vertical viewport height. The layout stays at its original width; the list, selected subject card, episode controls, links, and all inner content keep their original structure and sizing.
- Restored an independent “铺满卡片” switch beside homepage clean mode; it is enabled by default and updates on viewport resize.
- Fixed the subject quick switches for comments, discussions, and reviews: each now updates its matching subject navigation tab at the same time, so switching the quick control off restores both the section and tab.
- Popup switches now immediately reflect the saved active state.
- All unrelated filters, collection-state shortcuts, and navigation settings remain unchanged.

## v0.2.9

- 修复首页发表区定位：允许真实首页的 `#SayFrom` 位于 `#home_tml` 内，隐藏完整 `.TsukkmiBox`，不再因祖先容器排除规则漏掉。
- 频道主页“仅内容 / 仅分类”改为随对应子开关自动同步：右侧所有筛选项均隐藏时自动启用“仅内容”；左侧所有模块均隐藏时自动启用“仅分类”；任一子项重新显示时自动关闭对应模式。
- 删除旧版“铺满卡片”开关、默认项和错误布局 CSS。新布局不再沿用旧选择器；等待实际卡片页面 DOM 确认后重新实现。
- 其他页面过滤和快捷键逻辑保持不变。

## v0.2.8

- 修复总开关键盘快捷键触发后，弹窗开关状态不同步的问题。
- 修复个人收藏状态快捷键在命令事件未携带 tab 参数时不执行的问题，改为查询当前活动标签页。
- 修复首页发表区定位：优先使用 Bangumi 官方 `#SayFrom` 与 `.TsukkmiBox`，完整隐藏输入框、工具栏和发表按钮。
- 扩大标签汇总模块识别范围，兼容缺少传统 sideBlock 类名但包含标签链接的主题结构。

# Changelog

本项目遵循语义化版本。最新版本在最上方。

## [0.2.7] - 2026-12-31

### Fixed
- 作品列表筛选优先使用真实卡片 DOM：严格限定 `#browserItemList`，评分读取 `.rateInfo small.fade` / `.rateInfo .tip_j`，收藏状态读取 `.collectBlock .collectModify`；未收藏卡片通过 `.collectMenu` 即时识别，避免对每张卡片等待用户收藏 API。
- 仅对本地卡片数据缺失的条目触发 API 兜底；收藏私有或 API 无权访问时继续 fail-open，不把未知状态当成未收藏。
- 首页发表栏按真实 `.TsukkmiBox.clearit` 表单包装区定位，包含输入框、工具栏与发表按钮；不扩大隐藏到整个时间线。
- 作品详情正文评论、长评、讨论版与吐槽箱按 `.subject_section > h2.subtitle` 隐藏完整区块，并同步处理对应顶部标签入口。

### Added
- 新增全局扩展快捷键：`Alt+Shift+K`（macOS：`Option+Shift+K`）切换扩展总开关；弹窗主开关下方显示 Chrome 实际分配的快捷键，点击打开 `chrome://extensions/shortcuts`。
- 新增个人收藏状态过滤快捷键：`Alt+Shift+U`（macOS：`Option+Shift+U`），仅在三个支持域名的五类 `/browser` 页面切换当前媒体的状态过滤总开关。快捷键显示实时读取 Chrome 命令配置。
- 个人收藏状态标题旁新增一键屏蔽开关；五种收藏状态默认全部选中且总开关默认开启。
- 弹窗记忆上次一级栏目、媒体类别、详情类别、各栏目滚动位置和折叠区展开状态；仅保存在扩展弹窗本地存储。

### Changed
- 首页“铺满卡片”默认开启：扩展首页进度管理区的横向占用空间，并将右侧内容移至下方，不覆盖或删除右侧区域。
- 作品左侧详细栏默认普通元信息全部显示；“推荐”和对应“谁在看 / 谁在读 / 谁在听 / 谁在玩”（人物为“谁收藏了”）默认屏蔽。
- README 开发准则、DOM 对照、AI 请求记录及 macOS 上传说明更新到 v0.2.7。

### Validation
- `npm test`：50/50 通过。
- 内容、后台、popup、共享模块、脚本和测试 JavaScript 语法检查通过；`bash -n upload-to-github.sh` 通过。
- `npm run build` 构建成功；安装 ZIP 使用 `unzip -t` 检查完整。
- 已使用用户提供的未过滤原始 HTML 样本核对首页、动画/图书/游戏 browser 卡片及多类详情页。未在用户 Mac 登录态 Chrome 完成最终实机验收；当前归档缺少独立音乐 browser 与音乐详情样本。

### Known limitations
- 音乐列表和音乐详情未提供独立原始 HTML 样本，本版沿用其他媒体卡片/详情的已确认共通结构；若用户实机页面 DOM 不一致，需要补充未过滤音乐页面后再专门校准。
- 真实登录态下由站点异步生成的首页时间线与发表区仍需在用户 Chrome 中确认；无法唯一定位时保持 fail-open。

## [0.2.6] - 2026-12-30

### Fixed
- 按用户确认的三个域名（`bangumi.tv`、`bgm.tv`、`chii.in`）统一执行严格 pathname 分流：根首页、五类 `/browser` 列表、五类精确频道主页、`/subject/<id>` 作品详情、`/character/<id>` 与 `/person/<id>` 人物详情互不继承页面专属规则；其他相似路径不启用这些页面规则。
- 媒体详情类型优先从 Bangumi 顶部顶级导航的当前 `.focus` 链接路径识别，不要求 `.top` 类；若焦点链接缺失且 schema 是存在歧义的 `v:Movie`，fail-closed，不套用其他媒体类型的设置。
- 顶部导航隐藏只检查 `#navMenuNeue` 的直接子级锚点，不匹配子菜单链接，不会因为隐藏父级导航项而误伤悬停子菜单。
- 首页右侧模块识别限定在 `#columnHomeB`，不再回退扫描整个 `document.body`；保留动画导航悬停子菜单。
- 首页“他人动态”限定为底部 `#columnTimelineInnerWrapper #tmlContent`（或其保守回退），不把右侧“在刚才”卡片 `#home_tml` 当作底部动态。发表框优先识别 `#SayFrom`，动态标签栏使用 `#timelineTabs`。
- 左侧详细栏按六种实体类别分别处理：动画、书籍、音乐、游戏、三次元和人物；人物单独使用 `#columnCrtA`、`#crtPanelCollect`，媒体作品使用 `#columnSubjectHomeA`、`#subjectPanelCollect`。推荐统一识别 `#subjectPanelIndex`。

### Changed
- 新增 `docs/BANGUMI-DOM-REFERENCE.md`，记录本次用户归档 HTML/CSS/JS 中核实的关键 DOM 结构、页面路径边界与动态时间线限制。
- README 强制开发准则更新为三个域名同一套路由表；页面专属逻辑不得因 URL 含有 `anime`、`subject` 等关键词而扩散到博客、标签、用户页或其他相似路径。
- 左侧详情设置继续按实体类别独立保存，普通信息默认隐藏，推荐与对应的谁在看 / 谁收藏模块默认保留。
- 顶栏通用导航新增“搜索”“个人”独立入口；Dock、顶栏和页脚作为全局规则，不触发任何页面专属过滤。

### Validation
- `npm test`：43 项通过（含三个支持域名统一使用相同路径矩阵的回归测试）。
- 归档 DOM 人工核对：根首页、动画频道、动画 `/browser`、动画/书籍/音乐/游戏/三次元详情和人物详情。
- `node --check`：所有内容脚本、后台脚本、共享模块、弹窗脚本、构建脚本和测试文件通过；`bash -n upload-to-github.sh` 通过；`npm run build` 通过；构建 ZIP `unzip -t` 无错误。
- 未在用户 Mac 的登录态 Chrome 中完成实机视觉回归；动态底部时间线仍需登录态验收。

### Known limitations
- 用户归档中的首页静态 HTML 未包含异步插入的 `#columnTimelineInnerWrapper`、`#timelineTabs`、`#SayFrom` 和 `#tmlContent`；Bangumi 保存的 `g=js` 资源能确认这些 ID 被页面脚本使用，但其最终登录态 DOM 仍需本机验收。无法定位时脚本保持 fail-open，不扩大到 `document.body`。
- 左侧信息排序与隐藏仅对归档中可识别的 `#infobox > li` 和三种直接子模块执行；遇到改版或未识别字段时保留原节点及顺序。

## [0.2.5] - 2026-12-30

### Fixed
- 修正“谁在看”隐藏失效：识别“谁在看 / 谁在读 / 谁在听 / 谁在玩”及带作品名、人数后缀的标题；该模块只保护真正的个人收藏评分表单，不再因为普通模块含有按钮而跳过隐藏。
- 修复右下角“个人”入口：扩大头像图标识别，检查嵌套链接、SVG/图标标识、`img` 的 `src` / `data-src` / `data-original`，并识别 Bangumi 用户头像图片路径；隐藏目标仍限制在个人入口自身，不隐藏整个 Dock。
- 修复首页社区年鉴：不再依赖旧版 `homeHideYearbook` 存储值；只要首页清爽模式所包含的顶部区域与右侧分组均处于隐藏状态，就恢复使用年鉴标题及 `wrapped.bgmstat.us` 链接识别并隐藏年鉴卡片。关闭清爽模式或恢复任一相关分组时，不再单独隐藏年鉴。
- 页脚统一使用 `footerHideAll` 总开关；旧四个栏目键仅用于兼容迁移，不再显示为独立选项。启用时隐藏完整页脚，不再依赖易错的四列选择器。

### Changed
- “仅内容”和“仅分类”共用完全相同的按钮结构及固定网格尺寸，左右等宽、等高、等间距；以“仅分类”样式为统一模板。
- 两种频道模式分别驱动对应下方子选项：仅内容同步右侧分类 / 来源 / 类型 / 时间 / 标签；仅分类同步左侧注目 / 日志 / 好友关注 / 动画讨论。关闭模式会关闭对应组，手动修改任一下方选项会自动解除对应模式；两个模式互斥。
- 频道双模式仍仅作用于 `/anime`、`/book`、`/music`、`/game`、`/real` 直接频道主页，不影响 `/<media>/browser` 作品列表。

### Validation
- `npm test`：38 项通过。
- `node --check`：内容脚本、共享规则、弹窗脚本和测试文件通过。
- `bash -n upload-to-github.sh`：通过。
- `npm run build`：通过；构建包使用 `unzip -t` 检查。
- 未在用户 Mac 的登录态 Chrome 中执行真实 DOM / 视觉回归；个人 Dock、谁在看、社区年鉴和实际页脚仍需用户安装后验收。

### Known limitations
- Dock 的个人入口识别使用头像路径、链接及可访问性标签组合匹配；若当前主题使用完全无标识的纯点击处理器，仍需根据实机 DOM 调整。
- “谁在看”按标题寻找模块容器；若 Bangumi 页面模板将标题和名单拆成无法关联的独立容器，需根据实际页面结构进一步校准。

## [0.2.4] - 2026-12-30

### Fixed
- 频道右侧“标签”现在优先识别完整的独立标签汇总模块，连同“标签汇总 ...more”标题与全部标签链接一起隐藏；只有确认容器只属于标签模块时才隐藏整个容器，避免误删分类、来源、类型或时间。
- 频道首页新增互斥的“仅内容 / 仅分类”两种全宽布局：仅内容保留左侧内容并隐藏右侧整栏；仅分类保留右侧分类与标签汇总并扩展到全宽。两者只作用于五个媒体频道根路径，不作用于 `/browser`。
- 首页右侧取消独立“社区年鉴”设置。首页清爽模式会同时启用顶部内容清理与右侧各组隐藏；当右侧所有已知组关闭时，整栏一起隐藏，避免年鉴外框残留和兄弟组件互相牵连。
- 首页发表栏定位增加编辑框、表单和“写好了 / 发表”按钮的安全容器回溯；只接受明确的发布提示，不把动态回复输入框或时间线一起隐藏。时间线优先按“在刚才”标题及 `#tmlContent #timeline` 定位。
- 右下角 Dock 识别增加嵌套图标的 title / aria-label / data-tooltip / data-action 文本，修复个人入口和当前名为“个性化”的主题入口无法单独命中的情况。
- 全站页脚按单独栏目容器定位；当无法确认某一列只包含一个目标栏目时，保持页面原样，不隐藏共享父容器。

### Changed
- “仅展示分类”重命名为“仅分类”；与“仅内容”左右并排、互斥显示。
- 作品列表提示精简为两行，并将说明栏最大宽度扩至 285px，为“作品列表”标题保留更多空间。
- 右下角工具栏六个独立滑动开关横向平铺为一行；作品左侧“推荐 / 谁在看”默认回到所有详细信息的最底部；左侧隐藏控件统一为圆角滑动开关。
- “屏蔽评分”占据独立一行，说明“不要被作品评分左右你的评分，也不要让评分异化作品，反之亦然，以你的感受为准。”在下一行单独呈现。
- 默认显示好友最近关注的动画，五类媒体的个人收藏状态排除项均为空，即默认不隐藏任何个人收藏状态。
- macOS 上传脚本不再要求全局 Git 作者配置；提交身份优先使用用户配置，否则沿用远端最新提交作者，仅写入临时克隆。

### Validation
- `npm test`：35 项通过。
- `node --check`：内容脚本、弹窗脚本、共享规则检查通过。
- `bash -n upload-to-github.sh`：通过。
- `npm run build`：通过；构建 ZIP 已使用 `unzip -t` 检查。
- 未在本轮执行用户 Chrome 登录态实机视觉回归；需要用户安装 v0.2.4 后验收频道首页、首页、Dock 和页脚。

### Known limitations
- 首页发表栏、他人动态、Dock 和页脚依赖登录态页面实际 DOM；代码按明确标题 / 操作提示进行保守识别，但真实登录态仍需本机验收。
- 左侧详细栏排序只调整当前页面 DOM，不写入 Bangumi 账户；页面结构无法安全识别时保持原顺序。

## [0.2.3] - 2026-12-30

### Fixed
- 将频道首页 `/anime`、`/book`、`/music`、`/game`、`/real` 与 `/<media>/browser` 作品列表的职责进一步隔离。“仅展示分类”只在直接频道首页独立隐藏左侧栏；不会读取四个左侧模块选项的合并状态，也不会误作用于作品列表。
- 频道首页左侧四个信息项与右侧五个筛选项各自独立；“每日放送”不再作为动画频道首页左侧模块。
- 首页的动态标签、发表栏目、他人动态分成三个独立目标；右侧兜底只在已知右侧项目全部关闭时执行。
- 修复右下角工具栏的目标粒度：隐藏通知、邮件或设置时，优先隐藏独立控件，不再把多个入口共用的容器一起删除。
- 全站页脚按独立列定位；避免把整个页脚或多个栏目共同祖先作为隐藏目标。
- 作品详情页顶部九个菜单开关与正文评论、讨论、吐槽开关使用不同设置键；避免误删两个位置中的同名内容。
- 作品左侧信息重排增加顺序变化检测；只有相对顺序确实不同才替换节点，防止 MutationObserver 因重复 DOM 重排形成循环。

### Changed
- 设置界面按用户指定的“条目 / 首页 / 作品 / 通用”重新组织。频道首页明确显示“仅展示分类”，右侧说明与伸缩区标题对齐。
- 主页改名“首页”，“主页净化”改名“首页清爽模式”；新增“他人动态”。
- 作品区将评分开关放到标题右侧并命名“屏蔽评分”；增加顶部菜单九宫格、横向正文快速开关，以及左侧详细栏的搜索、置顶、隐藏、拖动排序。
- 将“底部工具栏”改为“右下角工具栏”；顶部导航拆为两行，第二行更紧凑；外观选项“跟随系统”改为“自动”；恢复默认按钮放到最底部。
- README、变更日志、当前问题和 AI 请求摘要更新到 v0.2.3。
- macOS 上传脚本在临时克隆中精确移除旧版损坏的 `bootstrap/` 源码快照及一次性恢复 workflow，再正常同步本版源码；不对本机项目目录执行删除操作，也不使用 `rsync --delete`。

### Defaults and compatibility
- 保留 v0.2.2 的其余默认设置；新增的频道“仅展示分类”默认关闭。
- 新增的首页他人动态和顶部菜单开关使用独立设置键；v0.2.2 已有的正文评论、讨论、吐槽设置继续保留，不相互迁移或覆盖。
- 用户的收藏、评分、完成度和 Bangumi 服务器数据不作任何写入。

### Validation
- `npm test`：29 项通过（在最后一轮安全检查中重新运行）。
- `node --check`：内容脚本、弹窗脚本、后台脚本、共享规则和脚本文件检查通过。
- `bash -n upload-to-github.sh`：通过。
- `npm run build`：通过；构建 ZIP 使用 `unzip -t` 验证。
- 真实 Bangumi 登录态页面的 DOM / 视觉回归尚需在用户 macOS Chrome 中验收；不将自动化测试描述为已完成实机验收。

### Known limitations
- 被隐藏的作品列表条目仍不会自动请求后续页面补位。
- 左侧详情排序依赖当前 Bangumi 页面 DOM；扩展仅在能够安全识别 `#infobox` 的直接列表项及相关兄弟容器时排序，无法识别时保持原样。
- 频道首页、首页右侧、页脚和右下角工具栏选择器仍需在用户自己的登录态页面验证。

## [0.2.2] - 2026-12-30

### Fixed
- 严格拆分媒体频道首页与 `/browser` 列表上下文；评分门槛、评分人数、作品卡片公开评分、个人收藏状态及右侧分类筛选只在 `/<media>/browser` 路径执行，不再扫描 `/anime` 等频道首页推荐卡片。
- 右侧分类 / 来源 / 类型 / 时间 / 标签汇总改为分别定位标题条和紧邻的选项区域；不再通过宽泛的祖先容器回溯删除整块侧栏。
- 作品列表公开评分改为逐张卡片扫描评分与评分人数所在节点，避免把列表项、标题或封面一起隐藏。
- 作品详情页公开评分图表加入用户提供的 `#panelInterestWrapper > div.SidePanel.png_bg:first-child > div:last-child[rel="v:rating"]` 规则，并保留个人评分、完成度及更新操作的白名单。
- 修正主页右侧模块定位：社区年鉴只影响自己的卡片，不会因为移除顶端年鉴而一并隐藏右侧其他模块。
- 主页活动流与发表栏目改为两个独立过滤目标；仅当两者同时启用且找到共同外层容器时才隐藏组合外框。
- 增加右下角底部工具栏六个入口的独立设置：个人、通知、邮件、设置、主题、召唤。

### Changed
- 通用设置中的底部工具栏、顶部导航栏、全站页脚均改为横向平铺文字按钮，点亮表示隐藏；移除展开 / 收缩与多余说明。频道“分类（右侧）”也改为直接平铺的五个独立按钮。
- “其他”一级栏目更名为“通用”；界面外观仅在通用中显示，默认跟随系统。
- 频道首页的一键屏蔽状态由该媒体所有主页模块选项自动推导；当这些选项全部开启时，在 `/browser` 页隐藏 `#columnSubjectBrowserA`。
- 明确说明当前不自动跨页或向后加载补齐被隐藏的卡片；过滤后当前页可能少于 Bangumi 原始分页数量。
- macOS 上传脚本不再处理 Windows `.cmd` 文件；保留本机 Git 凭据 / 可选 GitHub CLI、测试、构建、普通提交与标签推送流程。

### Defaults
- 根主页净化规则默认全部启用。
- 五类频道主页默认只隐藏“所有该类条目的最新讨论”，其他频道首页模块默认保留。
- 浏览器列表默认隐藏作品卡片公开评分；数值门槛为 0，个人状态排除项默认为空。

### Validation
- `npm test`：26 项通过。
- `bash -n upload-to-github.sh`：通过。
- `node --check`：内容脚本、弹窗脚本、共享规则、默认值、Service Worker、测试和构建脚本检查通过。
- `npm run build` 与安装 ZIP 完整性检查：通过。
- 真实 Chrome / Bangumi 登录态视觉回归仍需用户安装后确认；DOM 结构测试不能替代实际页面验收。

### Known limitations
- 被过滤卡片目前不会自动加载下一页补位；当前页可见数量可能变少。
- 作品卡片评分识别依赖 Bangumi 当前评分元素文本或 class；若某种列表布局把星星、分数和人数拆散且无共同评分容器，需根据实际 DOM 再补规则。
- 底部工具栏、页脚、主页右栏及动态发表区选择器仍需登录态 Chrome 实机复核。
- 私有收藏状态仍遵循官方 API 权限；不可读取时 fail-open。

## [0.1.0] - 2026-12-29

### Added
- Chrome Manifest V3 扩展基础结构。
- 按讨论、吐槽/评论、评分、长评、相关推荐、广告与次级导航分类隐藏页面模块。
- 根据 Bangumi 官方 v0 条目接口的评分与评分人数过滤条目卡片。
- BiliFocus 风格的分组开关弹窗，设置即时保存。
- 官方 API 元数据本地 4 小时缓存，API 失败时 fail-open。
- Node 自动化测试、打包脚本、历史版本归档脚本与 GitHub Release 工作流。
- README 中的产品目标、隐私边界、AI 开发准则和版本发布规则。

### Fixed
- 发布脚本使用带注释的版本标签，确保 `git push --follow-tags` 能触发 GitHub Release 工作流。

### Known limitations
- 尚未对 Bangumi 所有页面模板进行实机视觉回归；模块选择器仍需按真实页面持续校准。
- 官方公开 Subject API 没有提供条目讨论数和吐槽数，本版不支持对这两个数量进行数值阈值筛选。
- 远端 GitHub 仓库尚未同步本地初始文件；需要在远端仓库状态确认后推送。

## [0.2.1] - 2026-12-29

### Fixed
- 扩大主页模块识别：同时匹配模块标题、年鉴外链、App Store 链接、超合金组件链接与 Sumomo Board 标题；活动流结合“在刚才”标题、动态标签栏和活动内容回溯容器。
- 修正全站页脚定位：同时检查多个可能的页脚根节点，并按四组栏目标题定位紧凑的列容器。
- 扩大五类频道页面标题识别与模块容器回溯，兼容“近期注目”等实际标题别名，分别隐藏注目、日志、好友关注、最新讨论、每日放送及右侧筛选区域。
- 作品详情页新增“推荐本条目的目录”和“谁看 / 读 / 听 / 玩这部作品”独立规则；移除“相关推荐”入口。
- 扩大收藏盒公共评分分布图定位，识别 votes 标签和独立图表容器；包含个人评分输入、完成度控件或更新按钮的父容器仍受保护。
- 新增五种媒体类型独立的个人收藏状态过滤按钮；修正官方 API 分页响应 `{ total, limit, offset, data }` 解析，读取可访问的收藏状态，无法读取时 fail-open。

### Changed
- 设置栏调整为“条目 / 主页 / 作品 / 其他”；顶部导航栏与全站页脚移入“其他”。
- 主页过滤分为“社区相关 / 推广 / 其他”；频道“过滤作品”设为首个折叠区，评分与人数并排，状态过滤改为文字按钮。
- 提供 macOS `upload-to-github.sh`：使用本机 Git / GitHub 凭据克隆、同步、测试、构建、检查安装包、提交并推送 main 与版本标签；支持 HTTPS 凭据或 SSH 远端，拒绝 force push 和覆盖已存在标签。

### Validation
- `npm test`：22 项通过（含官方分页收藏响应格式的实际模拟测试）。
- `node --check`：内容脚本、弹窗脚本与 Service Worker 语法检查通过。
- `npm run build` 与 ZIP 完整性检查：通过。
- macOS 上传脚本 `bash -n`：通过；脚本随源码 ZIP 保留可执行权限。
- Chrome 登录态实机回归：需要在用户本机验证；自动化测试不等同于网页 DOM 的视觉验收。

### Known limitations
- 依赖当前 Bangumi DOM 标题和容器结构；站点更新后可能仍需修正选择器。
- 私有收藏数据不可通过公开 API 读取时，个人状态筛选不会隐藏该状态对应的作品。
- 第一次未缓存的评分阈值和个人状态数据需要等待 API 响应，网络/API 失败时保留条目。

## [0.2.0] - 2026-12-29

### Changed
- 将设置窗口改为三个一级栏目：条目、主页、作品；主页固定居中，首次进入默认打开条目并默认选择动画。
- 将频道筛选改为动画、书籍、音乐、游戏、三次元各自独立的模块规则和独立评分阈值。
- 各频道的注目、日志、好友最近关注、最新讨论使用不同的实际标题；动画频道额外支持每日放送。
- 将分类、来源、类型、时间、标签汇总集中为单独的浏览筛选组；其他频道内容模块放在另一组。
- 主页增加右侧年鉴、小组话题、热门讨论、每日放送、Sumomo Board、超合金组件格纳库、官方客户端推广及活动信息流独立开关。
- 增加全站同步页脚设置，以及可选的“其他主页右侧模块”兜底开关。
- 设置弹窗默认采用 Bangumi 风格夜间背景，并提供日间与系统模式。

### Fixed
- 内容脚本改为 `document_start`，按主页、频道、作品、其他页面设置首屏预隐藏，降低公共评分和噪声模块闪现。
- 扩展公共评分隐藏范围，覆盖作品头部与列表卡片的公开平均分、评分人数和收藏盒中的评分分布图。
- 加强个人控件白名单，保护收藏盒里的我的评价、完成度输入、进度编辑和更新按钮。
- 频道模块和作品详情模块按 URL 上下文严格隔离，避免同名 DOM 类把频道规则带进作品页。
- 修正关闭评分阈值后异步旧请求可能再次隐藏卡片的竞态问题。

### Known limitations
- 首次未缓存的 API 评分阈值仍需要异步响应；API 失败时 fail-open。
- 频道和主页模块选择器需要在真实 Chrome 环境完成各类登录态、响应式页面的回归。
- 官方 API 尚无经过验证的讨论数量 / 吐槽数量字段，因此仍不提供数值门槛。
