# Chrome Web Store 提交说明与数据披露核对

本文件用于帮助项目维护者填写 Chrome Web Store 商品详情页中的隐私与数据使用披露。请在每次提交新版本前，对照实际构建包再次核实；本文件不是 Google 的审核批准或法律意见。

## 产品用途（Single Purpose）

Bangumi 清爽计划根据用户在扩展中配置的选项，整理 Bangumi 页面显示内容：在本地识别页面类型和页面元素，并隐藏用户明确选择的模块、作品条目或 Bangumi 原生导航子菜单。扩展不修改用户的 Bangumi 收藏、评分或观看进度。

## 数据流核对

| 类别 | 是否涉及 | 用途 / 说明 |
| --- | --- | --- |
| 用户配置 | 是 | 通过 Chrome Storage Sync 保存屏蔽选项和筛选条件；由 Chrome 同步服务按用户设置同步。 |
| 页面信息 | 是（本地读取） | 读取当前 Bangumi 页面的路径、条目 ID、评分文字、菜单文字和必要 DOM 信息，用于应用过滤规则。 |
| 公开 Bangumi 用户名 | 有条件涉及 | 当用户启用个人收藏状态过滤，且页面没有提供足够状态信息时，可能读取当前页面公开显示的用户名，以查询该用户的公开收藏状态。 |
| 条目编号与公开收藏状态 | 有条件涉及 | 直接向 `api.bgm.tv` 请求当前页面条目对应的公开收藏信息，用于判断是否隐藏当前作品卡片。 |
| 公开条目资料 | 可能涉及 | 根据公开条目编号请求公开条目元数据，供过滤与页面显示使用。 |
| 密码、Cookie、访问令牌、私信 | 不收集、不读取 | 扩展不需要这些信息。 |
| 广告标识、跨站浏览历史、分析数据 | 不收集 | 扩展不包含广告或跨站追踪分析功能。 |

## 第三方服务

1. **Bangumi 公共 API（api.bgm.tv）**：浏览器可能直接请求公开条目资料和公开收藏状态。Bangumi API 运营方可能处理请求所需的常规网络连接信息。请求不经过项目维护者的服务器。
2. **Chrome Storage Sync**：用户启用 Chrome 同步时，扩展配置可能由 Chrome 同步服务在设备间同步。
3. **GitHub Pages**：仅用于托管项目主页和隐私政策。网站访客访问网站时，GitHub 可能处理正常托管所需的技术日志。

## 数据用途与承诺

- 数据仅用于扩展的单一用途：按照用户设置过滤 Bangumi 页面内容。
- 不出售用户数据，不用于广告定向、信用评估、数据经纪或与扩展功能无关的用途。
- 项目维护者不运营收集这些扩展数据的服务器。
- 用户可以在扩展中关闭对应过滤功能、重置设置或卸载扩展。
- 关闭个人收藏状态过滤后，不会为该过滤功能继续发起新的收藏状态查询。

## 商品详情页建议披露

提交时应确保商品详情页的“单一用途”与上方用途说明一致，并根据 Chrome Web Store 当前控制台的实际数据类型选项披露：
- 扩展设置 / 用户生成的偏好；
- 当前页面公开信息（尤其是为了查询公开收藏状态而使用的用户名和条目编号）；
- 向 Bangumi API 的传输；
- Chrome Storage Sync 的同步行为。

不要选择“完全不处理任何用户数据”或“数据不会离开设备”的声明，因为个人收藏状态过滤可能向 Bangumi API 发送当前页面上公开可见的用户名和条目编号。

## Data collection checkboxes（按当前代码审查）

Google 的 User Data FAQ 明确说明，即使数据只在设备本地处理或存储，也需要披露。以下勾选建议根据当前 `manifest.json`、`src/content.js`、`src/background.js`、`src/shared/defaults.js` 和 `popup/popup.js` 的实现整理；若后续代码改变，必须重新核对。

| Chrome Web Store 数据类型 | 建议 | 当前项目对应的数据与用途 |
| --- | --- | --- |
| Personally identifiable information（个人身份信息） | **Yes** | 从 Bangumi 页面公开显示的用户链接读取用户名；在个人收藏状态过滤需要 API 兜底时，将用户名用于 Bangumi 公共 API 请求路径。用户名属于可识别账户标识。 |
| Web browsing activity / Web history（网页浏览活动 / 浏览历史） | **Yes** | 读取当前 Bangumi 页面路径，并在用户触发快捷键时读取活动标签页 URL，用于识别当前页面类型及快捷键适用范围。不保存完整历史记录，也不向项目维护者发送浏览历史。 |
| User activity（用户活动） | **Yes** | 在用户启用个人收藏状态过滤时，查询与页面公开用户名对应的公开收藏状态，并仅提取作品编号用于当前列表过滤；本地缓存约 30 分钟。不是点击、鼠标、滚动或键盘行为跟踪。 |
| Website content（网站内容） | **Yes** | 内容脚本在当前 Bangumi 页面读取必要 DOM 信息，包括页面路径、作品编号、可见评分、作品卡片、菜单和模块标题等，以确定要显示或隐藏的页面元素。页面内容在浏览器本地处理，不会整体上传给项目维护者。 |
| Health information（健康信息） | No | 未读取或处理。 |
| Financial and payment information（财务与支付信息） | No | 未读取或处理。 |
| Authentication information（认证信息） | No | 不读取密码、登录凭据、Cookie 或访问令牌；API 请求不需要把 Bangumi 登录凭据交给项目维护者。 |
| Personal communications（个人通信） | No | 不读取或传输私信、邮件或聊天内容。 |
| Location（位置信息） | No | 不读取 GPS、精确位置或设备位置。 |
| Form data（表单数据，如该项出现在当前表单） | No | 不读取或上传用户填写的表单内容。 |
| User-generated content（用户生成内容，如该项出现在当前表单） | No | 不收集或上传用户撰写的评论、长评、讨论或帖子正文；页面模块仅作为显示目标被识别和隐藏。 |

**重要说明：** 以上四项 Yes 是对当前代码所处理数据类型的保守披露，不表示项目维护者会收到全部这些数据。当前页面 DOM、路径和筛选设置主要在浏览器内使用；个人收藏过滤所需的用户名、作品类型、选定收藏状态和分页参数会由浏览器直接发送至 Bangumi 公共 API。项目维护者不运营接收这些内容的服务器。

## Default-on collection-status filtering（保留默认开启）

当前代码将 `excludeStatusesEnabled` 默认设为 `true)，并默认选中五类收藏状态。项目可以保留这一产品设计；Chrome Web Store 政策没有把“功能默认开启”本身列为一律禁止的行为。

但该功能可能从当前 Bangumi 页面公开显示的用户链接读取用户名，并在页面缺少收藏状态标记时，由浏览器直接向 Bangumi 公共 API 查询公开收藏状态。提交前必须在 Chrome Web Store 商品详情页的显著位置、用户安装之前，清楚说明：

- 个人收藏状态过滤默认开启；
- 扩展会读取当前 Bangumi 页面公开显示的用户名及作品编号；
- 当页面没有足够的收藏状态信息时，浏览器会将用户名、作品类型、选定状态和分页参数发送至 `api.bgm.tv`；
- 请求用于判断当前已加载作品卡片是否符合用户的过滤条件；请求不经过项目维护者服务器；
- 用户可以在扩展弹窗中关闭该功能。

Google 的审核排错说明明确指出，**在 Chrome Web Store 商品详情页显著披露数据收集方式，可以满足显著披露要求**；如果某项数据处理未在商店详情页显著披露，则必须在该处理开始前于产品界面告知用户并取得同意。因此，保留默认开启的前提是：商店详情页在安装前充分披露上述默认行为和数据流，并确保用户能够在弹窗中方便地关闭。不要只把说明藏在隐私政策深处。

建议将以下内容放在商店商品详情页的主要描述中，靠近开头，而不是只放在页面底部。可同时提供中文和英文版本，确保两种语言披露一致：

### 中文版本

> **个人收藏状态过滤默认开启。** 为筛选当前 Bangumi 作品列表，扩展可能读取当前页面公开显示的 Bangumi 用户名和作品编号。当页面没有提供足够的收藏状态信息时，浏览器会通过 HTTPS 直接向 Bangumi 官方公共 API（api.bgm.tv）查询公开收藏状态。请求可能包含用户名、作品类型、你选择过滤的收藏状态以及分页参数。请求不会经过本扩展维护者的服务器。查询结果仅用于判断当前作品列表中哪些条目符合你的过滤设置。你可以随时在扩展弹窗中关闭此功能。

### English version

> **Personal Collection Status Filtering (Enabled by Default).** To filter the current Bangumi subject list, the extension may read the publicly displayed Bangumi username and subject IDs from the current page. When collection status information is not available on the page, the browser sends the username, subject type, selected collection statuses, and pagination parameters directly to the official Bangumi public API (api.bgm.tv) over HTTPS. These requests do not pass through servers operated by the extension developer. The results are used only to determine which subjects in the current list match your filtering preferences. You can disable this feature at any time in the extension popup.


## 发布前检查清单

- [ ] 在 Chrome Web Store 商品详情页填写与本说明一致的单一用途。
- [ ] 将隐私政策 URL 设置为公开可访问的 `/privacy.html`。
- [ ] 在隐私披露问卷中如实描述公开用户名和条目编号发往 Bangumi API 的情况。
- [ ] 检查当前版本的实际网络请求，确认没有新增未披露的数据传输。
- [ ] 若后续引入遥测、错误报告、账号登录或其他第三方服务，先更新隐私政策和商店披露。
- [ ] 在真实 Chrome 环境中测试每一类页面规则和用户关闭开关后的行为。

**重要：** 隐私政策有助于透明披露，但不能保证通过 Chrome Web Store 审核。Google 会按提交包中的实际代码、权限、数据行为和控制台披露独立审核。
