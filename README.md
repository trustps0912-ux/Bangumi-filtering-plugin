# Bangumi 清爽计划

Bangumi 清爽计划是一个面向 Bangumi（`bgm.tv`、`bangumi.tv`、`chii.in`）的 Chrome 扩展。它通过用户可配置的规则整理 Bangumi 页面，减少不需要的模块，同时尽量保留作品浏览、收藏、评分和进度操作。

- **项目主页**：[Bangumi 清爽计划介绍网站](https://trustps0912-ux.github.io/Bangumi-filtering-plugin/)
- **隐私政策**：[PRIVACY_POLICY.md](PRIVACY_POLICY.md) · [在线隐私政策](https://trustps0912-ux.github.io/Bangumi-filtering-plugin/privacy.html)
- **问题反馈**：[GitHub Issues](https://github.com/trustps0912-ux/Bangumi-filtering-plugin/issues)
- **适用平台**：Chrome 111+（Manifest V3）

> 本项目由社区用户独立维护，与 Bangumi 官方无隶属、赞助或背书关系。

## 界面实拍

以下均为实际扩展界面截图，不使用模拟页面或生成式界面图片。

### 作品列表
![作品列表设置](website/assets/screenshots/01-item-list.webp)

### 首页
![首页设置](website/assets/screenshots/02-home.webp)

### 作品详情
![作品详情设置](website/assets/screenshots/03-subject.webp)

### 通用设置
![通用设置](website/assets/screenshots/04-general.webp)

## 功能用途

### 1. 作品列表
针对动画、书籍、音乐、游戏和三次元列表分别设置过滤条件，例如最低评分、评分人数、卡片评分显示和个人收藏状态。列表过滤只处理页面当前加载的条目，不会为了填补隐藏项目而自动请求下一页。

### 2. 首页
提供首页清爽模式，并可分别控制首页动态标签、发表栏目、他人动态及右侧模块。频道主页和作品详情页不套用首页专属规则。

### 3. 作品详情
分别管理评论/长评、讨论版、吐槽箱、分享等页面区域，以及作品详情页的栏目显示。各媒体类型的设置可分别配置。

### 4. 通用
管理顶部导航栏、右下角工具栏、页脚及 Bangumi 原生悬停子菜单。悬停菜单功能只隐藏用户指定的原生菜单项目，不注入替代菜单，不改变 Bangumi 的原生展开方式。

### 5. 快捷键
- `Option + Shift + K`（macOS）/ `Alt + Shift + K`：切换扩展总开关。
- `Option + Shift + U`（macOS）/ `Alt + Shift + U`：切换当前作品列表的个人收藏状态过滤。

快捷键可在 Chrome 扩展程序的快捷键页面修改。

## 安装方式

1. 从 [GitHub Releases](https://github.com/trustps0912-ux/Bangumi-filtering-plugin/releases) 下载扩展 ZIP。
2. 解压到一个固定文件夹。
3. 在 Chrome 地址栏打开 `chrome://extensions`。
4. 开启右上角“开发者模式”。
5. 点击“加载已解压的扩展程序”，选择包含 `manifest.json` 的解压文件夹。
6. 打开 Bangumi 页面，点击扩展图标进行设置。

## 隐私与数据使用

扩展的主要用途是在用户浏览 Bangumi 时，依照用户设置隐藏页面内容。扩展不会把浏览记录发送给项目维护者，也不运行广告或跨站追踪代码。

**需要特别说明的网络请求：** 当用户启用作品列表的个人收藏状态过滤时，如果当前页面 DOM 没有直接提供某条目的收藏状态，扩展可能读取当前 Bangumi 页面上公开显示的账户用户名及条目编号，并直接向 Bangumi 官方公开 API（`api.bgm.tv`）请求该用户对应的公开收藏状态。该请求用于判断当前列表卡片是否符合用户设定的屏蔽条件。扩展不通过项目维护者服务器中转这些请求。

扩展设置通过 Chrome Storage Sync 保存；如果用户启用了 Chrome 同步，设置可能由 Chrome 在用户的设备间同步。页面临时状态保存在浏览器本地。扩展不收集或上传密码、登录凭据、Cookie、私信、评论内容或非公开个人资料。

详细的数据类别、用途、处理方式、保留方式和用户控制方法请阅读[完整隐私政策](PRIVACY_POLICY.md)。

## 权限说明

| 权限 / 访问范围 | 用途 |
| --- | --- |
| `storage` | 保存用户配置和必要的本地缓存；配置使用 Chrome Storage Sync。 |
| `tabs` | 在用户触发当前列表快捷键时识别活动标签页的 Bangumi 路径，以确定对应媒体分类。 |
| `https://api.bgm.tv/*` | 查询公开条目元数据及用户公开收藏状态，供页面过滤规则使用。 |
| Bangumi 页面内容脚本 | 读取当前页面 DOM 并按用户设置隐藏指定页面元素。 |

## 使用边界

- 本扩展只调整浏览器中的显示，不修改 Bangumi 账户中的收藏、评分、观看进度或其他记录。
- 经过个人 CSS、第三方脚本或其他扩展重新排版后，Bangumi 页面 DOM 可能变化，部分屏蔽规则可能无法正确识别或隐藏。
- 自动化测试不等于对所有 Bangumi 页面主题、账号状态和第三方脚本组合的实机覆盖。欢迎通过 Issues 提供脱敏后的未过滤 HTML 样本及复现步骤。

## 隐私政策与审核材料

- [隐私政策（Markdown）](PRIVACY_POLICY.md)
- [隐私政策（在线网页）](https://trustps0912-ux.github.io/Bangumi-filtering-plugin/privacy.html)
- [Chrome Web Store 提交与数据披露说明](docs/CHROME_WEB_STORE_SUBMISSION.md)

---

© Bangumi 清爽计划维护者。Bangumi 及其相关标识归其各自权利人所有。
