# Bangumi 清爽计划

> **当前工作基线：v0.2.15（由项目维护者指定）**  
> 仓库目前的 `manifest.json` 和 `package.json` 版本字段仍为 `0.2.13`。本次整理只处理说明文件和历史归档，不改版本字段、功能源码、构建配置及页面资源。不得把仓库中可见的 0.2.13 字段误认作 0.2.15 的完整基线。

一款基于 Chrome Manifest V3 的 Bangumi 页面整理扩展。

**Chrome 111+ · Windows / macOS / Linux**

[项目介绍](https://trustps0912-ux.github.io/Bangumi-filtering-plugin/) · [GitHub Releases](https://github.com/trustps0912-ux/Bangumi-filtering-plugin/releases) · [隐私政策](https://trustps0912-ux.github.io/Bangumi-filtering-plugin/privacy.html) · [问题反馈](https://github.com/trustps0912-ux/Bangumi-filtering-plugin/issues)

本项目由社区用户独立维护，与 Bangumi 官方无隶属、赞助或背书关系。

## 功能概览

- **作品列表**：按媒体类别设置评分、评分人数和个人收藏状态过滤。只处理当前已加载的条目，不自动补位或加载下一页。
- **首页**：独立管理首页模块、发表区域与时间线。
- **作品 / 人物详情**：管理公开评分、评论、长评、讨论、吐槽、分享及详细信息字段。
- **导航 / 通用区域**：管理顶部导航、Bangumi 原生悬停菜单、右下角工具栏与页脚。
- **快捷键**：`Alt/Option + Shift + K` 切换扩展总开关；`Alt/Option + Shift + U` 切换当前作品列表的个人收藏状态过滤。

## 安装

1. 从 [GitHub Releases](https://github.com/trustps0912-ux/Bangumi-filtering-plugin/releases) 下载并解压扩展 ZIP。
2. 在 Chrome 打开 `chrome://extensions`，启用开发者模式。
3. 点击“加载已解压的扩展程序”，选择包含 `manifest.json` 的目录。

## 界面截图

<table>
  <tr>
    <td align="center" width="50%"><img src="website/assets/screenshots/01.png" alt="扩展设置" width="280"></td>
    <td align="center" width="50%"><img src="website/assets/screenshots/02.png" alt="作品列表设置" width="280"></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="website/assets/screenshots/03.png" alt="首页设置" width="280"></td>
    <td align="center" width="50%"><img src="website/assets/screenshots/04.png" alt="作品详情设置" width="280"></td>
  </tr>
</table>

## 隐私与权限

页面规则和页面元素主要在浏览器本地处理。启用个人收藏状态过滤时，如果页面缺少足够的收藏状态信息，浏览器可能直接向 Bangumi 公共 API（`api.bgm.tv`）查询公开收藏状态或作品资料；请求不经过项目维护者服务器。

扩展不读取 Bangumi 密码、Cookie、访问令牌或私信，不包含广告或跨站追踪。

| 权限 | 用途 |
| --- | --- |
| `storage` | 保存用户设置和必要缓存 |
| `tabs` | 用户触发快捷键时识别活动标签页 |
| `https://api.bgm.tv/*` | 查询公开作品资料和收藏状态 |

完整隐私政策保留在 `PRIVACY_POLICY.md` 与 `website/privacy.html`。

## 开发手册（人类与 AI 共用）

本 README 是本项目唯一的维护说明入口。开始工作前必须先阅读本节，再检查当前源码。不要依赖旧版 README、过时的 AI 请求记录或历史变更日志推断当前行为。

### 1. 当前基线与版本事实

- 当前工作基线：**v0.2.15**，由项目维护者明确指定。
- 本次读取的 GitHub `main` 中，`manifest.json` 与 `package.json` 都显示 `0.2.13`。这是仓库当前可见的版本字段，不等于已验证 0.2.15 内容。
- 在没有可核实的 v0.2.15 正式源码快照之前，不得擅自把当前 0.2.13 代码改名成 0.2.15，也不得改写版本字段来掩盖差异。
- 当前功能事实以维护者指定的 v0.2.15 基线为准；旧版本只用于追溯历史。
- 每个旧版本独立放在 `archive/vX.Y.Z/`，归档只读。不得在历史目录里修复当前功能。

### 2. 开发原则

1. 最小变更：只做任务明确要求的事项，不顺手重构、不改变未提及的默认值与交互。
2. 路由隔离：三个受支持域名 `bangumi.tv`、`bgm.tv`、`chii.in` 使用同一套 pathname 分类。
3. 页面专属规则边界：
   - 首页：精确根路径 `/`。
   - 作品列表：`/(anime|book|music|game|real)/browser` 及其明确支持的子路径。
   - 频道主页：`/anime`、`/book`、`/music`、`/game`、`/real` 精确根路径。
   - 作品详情：`/subject/<数字ID>`。
   - 人物详情：`/character/<数字ID>`、`/person/<数字ID>`。
   - 其他相似路径不继承任何页面专属规则。
4. Dock、顶部导航、页脚属于全局规则；不得仅凭 URL 关键词或全页面扫描触发页面专属过滤。
5. Fail-open：目标不唯一、DOM 结构不匹配、API 失败、私有收藏不可访问时保留原内容，不扩大选择器隐藏共享祖先。
6. 不绕过权限，不读取密码、Cookie、访问令牌或私信，不修改用户 Bangumi 账户数据。
7. 作品列表过滤仅处理已加载条目；隐藏后不补位、不自动翻页。
8. 自动化测试通过不代表真实登录态 Chrome 实机验收。报告必须区分代码检查、单元测试、构建和人工验证。
9. 改动前检查对应源码和测试；改动后运行 `npm test`、`npm run build`，并执行所涉及文件的语法检查。
10. 不 force push、不重写 Git 历史、不覆盖已有版本标签；不使用危险的全量删除同步命令。

### 3. 页面结构与 DOM 安全边界

| 页面 | 已知结构 / 识别边界 |
| --- | --- |
| 首页 | 主内容 `#columnHomeA`，右栏 `#columnHomeB`，进度区 `#prgManager`，右下 Dock `#dock`，页脚 `#footer` |
| 频道 / browser | `#columnSubjectBrowserA` 与 `#columnSubjectBrowserB`；两种页面必须靠 pathname 区分 |
| 列表卡片 | 只处理 `#browserItemList > li.item`；评分与评分人数从卡片内对应评分节点读取 |
| 媒体详情 | `#columnSubjectHomeA`、`#bangumiInfo`、`#subjectPanelIndex`、`#subjectPanelCollect` |
| 人物详情 | `#columnCrtA`、`#subjectPanelIndex`、`#crtPanelCollect`；不能套用媒体作品收藏容器 |
| 顶部导航 | `#headerNeue2 #navMenuNeue`；只匹配顶级菜单直接子项，不误伤原生悬停子菜单 |
| 异步时间线 | `#timelineTabs`、`#SayFrom`、`#tmlContent` 可能动态生成；缺少明确目标时不扩大到整个主栏或 `document.body` |

- 媒体详情类型优先根据顶部当前焦点链接的 href 路径识别，不能只凭可能有歧义的 schema（例如 `v:Movie`）推断动画或三次元。
- 隐藏发表区域时只允许隐藏可确定的发表表单包装，不得连带隐藏时间线或回复框。
- 频道右侧标签隐藏必须同时定位标签标题与标签集合；不得误删分类、来源、类型、时间。
- 隐藏详情评论、讨论等区域时，只处理对应的完整区块与相关导航入口。
- DOM 说明来自历史页面样本，不保证 Bangumi 未来模板不变；页面结构变化时优先 fail-open。

### 4. API 与隐私边界

- 已知公开 Subject 资料包含评分 `rating.score`、评分人数 `rating.total` 和星级分布 `rating.count`；新增字段前必须重新查证官方 API 定义。
- 不得把收藏数量、讨论统计或其他对象的字段错当成 Subject 评论 / 讨论数。
- 只有页面已提供 subject ID 时才可查询对应公开资料；不得批量爬取站点。
- 对接口超时、限流、字段缺失和网络异常均 fail-open；请求限制、缓存和并发必须以当前基线代码为准。
- 个人收藏状态只使用官方公开接口可访问的数据。私有收藏需要令牌时不得读取、提取或绕过；不可访问就保留作品。
- 浏览器可能将当前页面公开用户名、条目编号、媒体类别、选定状态与分页参数直接发往 `api.bgm.tv`；请求不经过项目维护者服务器。
- Chrome Web Store 披露必须与实际版本代码和请求一致。不能声称“完全不处理用户数据”或“所有数据只留在设备”，而忽略公开 API 请求。
- 不读取 Bangumi 密码、Cookie、认证令牌、私信、用户评论正文；不加入遥测或广告而不更新披露。

### 5. 自动化测试与实机验收

```bash
npm test
npm run build
```

- 检查所有受支持域名的相同 pathname 路由。
- 检查首页、频道主页、browser、作品详情、人物详情之间的规则隔离。
- 检查列表隐藏后不补位、不自动加载下一页。
- 检查 API 分页响应、失败处理、缓存和 fail-open。
- 检查开关相互独立、设置持久化和默认值。
- 登录态 Chrome、动态时间线、自定义主题、第三方脚本与各媒体页面需要单独实机验收；没有实际运行就必须标记为“未验收”。

### 6. 目录职责

```text
.
├── README.md                 # 唯一项目 / AI 说明入口
├── manifest.json             # 扩展入口、权限与资源路径
├── package.json              # 测试、构建、归档与发布命令
├── src/                      # 内容脚本、后台与共享规则
├── popup/                    # 扩展弹窗 UI
├── icons/                    # 扩展图标
├── tests/                    # 自动化测试与固定样本
├── scripts/                  # 构建、版本、归档、发布脚本
├── website/                  # 项目介绍及公开隐私网页
├── .github/workflows/        # CI、Pages、Release
├── archive/vX.Y.Z/           # 按版本保存的只读快照
├── LICENSE                   # 源码许可
├── PRIVACY_POLICY.md         # 完整隐私政策
└── ASSET-NOTICE.md           # 图标素材权利说明
```

### 7. 版本归档与发布

- 新版本归档路径：`archive/vX.Y.Z/`。
- 归档前确认 `manifest.json` 与 `package.json` 版本相同、目标目录未被占用、版本标签不存在。
- `scripts/archive-current-version.mjs` 从 `manifest.json` 读取版本号；当前版本字段为 0.2.13，与指定基线 0.2.15 不一致，校准前不得运行该脚本。
- 发布前运行测试、构建并检查 ZIP；复核商店隐私披露。
- 只用普通 fast-forward 推送，不覆盖标签、不 force push。

### 8. 最近已记录的功能演进

以下是仓库历史记录的简要索引，并非当前基线的完整规格：

- **v0.2.7**：作品卡片优先读取本地 DOM 收藏标记；完善发表区、详情社区区与快捷键。
- **v0.2.8–v0.2.10**：修复快捷键状态、发表区识别、频道模式联动和进度卡片布局。
- **v0.2.11**：移除首页铺满卡片；新增原生顶部悬停子菜单过滤。
- **v0.2.12**：将悬停菜单控制收纳到通用设置，移除页面注入式悬停面板。
- **v0.2.13**：统一单项悬停菜单开关与普通设置开关的视觉表现。
- 本次仓库读取未证明 v0.2.14、v0.2.15 的逐版源码快照；不得自行推测两版内容。

### 9. 仍需独立保留的必要文件

- `LICENSE`：源码许可。
- `PRIVACY_POLICY.md`：隐私政策正文。
- `ASSET-NOTICE.md`：素材版权和非官方声明。

其余维护说明、AI 协作准则、DOM/API 参考、商店披露摘要、上传说明、当前问题记录和变更记录集中在本 README；逐版历史资料放入对应归档快照。

---

© Bangumi 清爽计划维护者。Bangumi 及其相关标识归其各自权利人所有。
