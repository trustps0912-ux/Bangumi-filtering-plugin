# Bangumi 清爽计划｜隐私政策 / Privacy Policy

**生效日期 / Effective date：2026-12-31**  
**产品 / Product：** Bangumi 清爽计划 Chrome 扩展  
**联系 / Contact：** [GitHub Issues](https://github.com/trustps0912-ux/Bangumi-filtering-plugin/issues)  
**在线政策 / Online policy：** https://trustps0912-ux.github.io/Bangumi-filtering-plugin/privacy.html

## 中文

### 1. 扩展用途
Bangumi 清爽计划根据用户主动选择的设置，在浏览器中整理 Bangumi 页面显示内容，包括首页模块、作品列表、作品详情区域和导航菜单。扩展由社区用户独立维护，与 Bangumi 官方无隶属、赞助或背书关系；不会代表用户修改 Bangumi 账户资料、收藏、评分或观看进度。

### 2. 处理的信息
- **扩展设置：** 用户选择的开关、筛选条件、媒体分类偏好和界面状态通过 Chrome Storage Sync（`chrome.storage.sync`）保存。用户启用 Chrome 同步时，这些设置可能由 Chrome/Google 同步到该用户的其他设备。
- **当前页面信息：** 扩展在受支持的 Bangumi 页面中读取过滤所需的信息，例如页面路径、作品编号、评分文字、卡片和菜单文字，以及页面公开显示的用户名链接。这些信息在用户浏览器中处理。用户触发相关键盘快捷键时，扩展使用 Chrome Tabs 权限识别当前活动标签页，以判断快捷键是否适用于 Bangumi 作品列表。
- **Bangumi 公共 API：** 用户启用个人收藏状态过滤时，扩展先尝试使用页面已显示的收藏状态；信息不足时，浏览器可能直接向 `https://api.bgm.tv` 请求公开收藏信息。请求可能包含页面公开显示的 Bangumi 用户名、作品类型、收藏状态筛选条件和分页参数。扩展也可能按作品编号请求公开作品元数据。

这些 API 请求由用户浏览器通过 HTTPS 直接发送给 Bangumi，不经过项目维护者运营的服务器。Bangumi 可能按其自身政策处理请求及常规网络信息，例如 IP 地址、请求时间和技术请求信息。扩展不读取 Bangumi 密码、Cookie、访问令牌、私信或非公开账户资料，也不会将页面内容或扩展设置上传给项目维护者。

### 3. 本地存储与保留
用户设置保存在 Chrome 扩展存储中。扩展还可能在浏览器本地缓存公开作品元数据（约 4 小时）和公开收藏作品编号（约 30 分钟），以减少重复 API 请求。缓存保存在 `chrome.storage.local`，不会发送给项目维护者。用户可通过清除扩展数据或卸载扩展删除本地数据；Chrome 同步数据由用户的 Chrome/Google 账户设置管理。

### 4. 用途与共享
信息仅用于按用户设置过滤 Bangumi 页面，不用于广告定向、跨站追踪、信用评估、数据经纪或其他无关目的。项目维护者不运营收集扩展页面信息或用户设置的服务器。启用相关功能时，浏览器可能直接向 Bangumi API 请求公开作品资料或公开收藏状态；Chrome Sync 可能同步用户设置。项目网站由 GitHub Pages 托管，GitHub 可能处理网站正常运行所需的技术请求日志，这与扩展页面过滤数据相互独立。

扩展不出售用户数据，不为广告或无关目的共享用户数据，也不包含广告或跨站分析追踪功能。

### Chrome Web Store Limited Use 承诺
本扩展对用户数据的访问、使用和传输仅限于提供 Bangumi 页面整理与筛选这一单一用途及其直接相关功能。数据不会出售，不会用于个性化广告或无关目的，也不会允许项目维护者人员阅读用户数据。向 Bangumi 公共 API 传输的必要信息仅用于完成用户启用的公开收藏状态或作品资料查询。上述做法遵守 Chrome Web Store User Data Policy 及其 Limited Use 要求。

### 5. 用户控制
用户可以在扩展弹窗关闭总开关或单独关闭功能、修改或重置设置、关闭个人收藏状态过滤、通过 Chrome 卸载扩展，以及在 Chrome/Google 账户设置中管理同步。关闭功能后，扩展不会为该功能继续发起新的请求；已发送给 Bangumi API 的请求及其服务端日志不受扩展控制。

### 6. 安全、儿童与政策变更
扩展尽量在浏览器本地处理页面信息，并通过 HTTPS 连接 Bangumi 公共 API。本扩展不是面向儿童设计或营销的服务，也不主动收集儿童个人资料。如数据处理方式发生重要变化，本政策将更新并修改生效日期。

## English

### 1. Extension Purpose
Bangumi Clean uses settings chosen by the user to adjust displayed content on Bangumi pages, including homepage modules, subject lists, subject detail sections, and navigation menus. It is independently maintained by a community developer and is not affiliated with, sponsored by, or endorsed by Bangumi. It does not modify the user's Bangumi profile, collections, ratings, or watching progress.

### 2. Information Processed
- **Extension settings:** User-selected toggles, filtering criteria, media-category preferences, and interface settings are stored using Chrome Storage Sync (`chrome.storage.sync`). If the user enables Chrome Sync, these settings may be synchronized across that user's Chrome devices.
- **Current page information:** On supported Bangumi pages, the extension reads information needed for filtering, such as the page path, subject IDs, visible rating text, card and menu text, and publicly displayed username links. This information is processed in the user's browser. When a relevant keyboard shortcut is invoked, the Chrome Tabs permission is used to identify the active tab and determine whether the shortcut applies to a Bangumi subject-list page.
- **Public Bangumi API:** When personal collection-status filtering is enabled, the extension first tries to use collection status already displayed on the page. If insufficient, the browser may directly request public collection information from `https://api.bgm.tv`. Requests may include the publicly displayed Bangumi username, subject type, selected collection-status filters, and pagination parameters. The extension may also request public subject metadata by subject ID.

These API requests are sent directly from the user's browser to Bangumi over HTTPS and do not pass through a server operated by the maintainer. Bangumi may process requests and ordinary network information, such as IP address, request time, and technical request data, under its own policies. The extension does not read Bangumi passwords, cookies, access tokens, private messages, or non-public account information, and does not upload page content or extension settings to the maintainer.

### 3. Local Storage and Retention
Settings are stored in Chrome extension storage. The extension may also cache public subject metadata locally for approximately 4 hours and public collection subject IDs for approximately 30 minutes to reduce repeated API requests. These caches are stored in `chrome.storage.local` and are not sent to the maintainer. Users can remove local data by clearing extension data or uninstalling the extension. Chrome Sync data is managed through the user's Chrome/Google account settings.

### 4. Use and Sharing
Information is used only to apply the user's Bangumi display-filtering settings, not for targeted advertising, cross-site tracking, credit evaluation, data brokerage, or unrelated purposes. The maintainer does not operate a server that collects extension page information or user settings. When relevant features are enabled, the browser may directly request public subject information or public collection status from the Bangumi API; Chrome Sync may synchronize settings. The project website is hosted by GitHub Pages, which may process technical request logs needed to operate the website. This is separate from the extension's page filtering.

The extension does not sell user data, share it for advertising or unrelated purposes, or include advertising or cross-site analytics tracking.

### 5. User Controls
Users can turn off the extension globally or disable individual filters, modify or reset settings, disable personal collection-status filtering, uninstall the extension through Chrome, and manage Chrome Sync through their Chrome/Google account settings. When a feature is disabled, the extension will not make new requests for that feature. Requests already sent to the Bangumi API and logs held by that service are outside the extension's control.

### 6. Security, Children, and Policy Changes
The extension processes page information locally wherever possible and uses HTTPS to connect to the Bangumi public API. It is not designed or marketed for children and does not knowingly collect children's personal information. If the extension's data practices materially change, this policy will be updated and its effective date revised.

---

This policy describes the extension's current declared permissions and implementation. It does not guarantee approval by the Chrome Web Store; store disclosures must also accurately match the exact package submitted for review.
