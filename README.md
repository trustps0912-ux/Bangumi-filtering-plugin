# Bangumi 清爽计划

一款用于整理 Bangumi 页面显示内容的 Chrome 扩展。按照个人偏好管理首页、作品列表、作品详情和导航菜单，让常用内容保持清晰。

**Chrome 111+ · Manifest V3**

[项目介绍网站](https://trustps0912-ux.github.io/Bangumi-filtering-plugin/) ·
[获取扩展（GitHub Releases）](https://github.com/trustps0912-ux/Bangumi-filtering-plugin/releases) ·
[隐私政策](https://trustps0912-ux.github.io/Bangumi-filtering-plugin/privacy.html) ·
[问题反馈](https://github.com/trustps0912-ux/Bangumi-filtering-plugin/issues)

> 本项目由社区用户独立维护，与 Bangumi 官方无隶属、赞助或背书关系。

## 界面截图

<table>
  <tr>
    <td align="center" width="50%"><img src="website/assets/screenshots/01.png" alt="Bangumi 清爽计划扩展设置界面" width="280"></td>
    <td align="center" width="50%"><img src="website/assets/screenshots/02.png" alt="Bangumi 清爽计划作品列表设置界面" width="280"></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img src="website/assets/screenshots/03.png" alt="Bangumi 清爽计划首页设置界面" width="280"></td>
    <td align="center" width="50%"><img src="website/assets/screenshots/04.png" alt="Bangumi 清爽计划作品详情设置界面" width="280"></td>
  </tr>
</table>

## 主要功能

- **作品列表筛选**：按媒体分类设置最低评分、评分人数、卡片评分显示和个人收藏状态过滤。只处理当前已加载的条目，不会为了补齐列表自动加载下一页。
- **首页整理**：管理首页动态、发表栏目、他人动态及左右侧模块。
- **作品详情管理**：控制评论、长评、讨论版、吐槽箱、分享及详情资料字段。
- **导航与通用设置**：管理顶部导航、原生悬停子菜单、页面工具栏和其他通用区域。
- **快捷键**：快速切换扩展总开关，或切换当前作品列表的个人收藏状态过滤。

各板块设置相互独立，可按需启用或关闭。

## 安装

1. 从 [GitHub Releases](https://github.com/trustps0912-ux/Bangumi-filtering-plugin/releases) 下载扩展 ZIP 并解压。
2. 在 Chrome 地址栏打开 `chrome://extensions`。
3. 开启右上角的「开发者模式」。
4. 点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的文件夹。
5. 打开 Bangumi 页面，点击扩展图标进行设置。

## 快捷键

| 操作 | Windows / Linux | macOS |
| --- | --- | --- |
| 切换扩展总开关 | `Alt + Shift + K` | `Option + Shift + K` |
| 切换当前列表的个人收藏过滤 | `Alt + Shift + U` | `Option + Shift + U` |

可在 Chrome 扩展程序的「键盘快捷键」页面修改。

## 隐私与权限

扩展设置保存在 Chrome Storage Sync；页面筛选所需的信息主要在浏览器本地处理。启用个人收藏状态过滤时，如果页面未提供足够信息，浏览器可能直接向 Bangumi 公共 API（`api.bgm.tv`）请求公开收藏状态或作品资料。请求不经过项目维护者的服务器。

扩展不读取 Bangumi 密码、Cookie、访问令牌或私信，也不包含广告或跨站追踪功能。Chrome Sync 是否同步设置由用户的 Chrome 同步设置决定。

- [中英文完整隐私政策](https://trustps0912-ux.github.io/Bangumi-filtering-plugin/privacy.html)
- [Chrome Web Store 数据披露说明](docs/CHROME_WEB_STORE_SUBMISSION.md)

## 权限用途

| 权限 | 用途 |
| --- | --- |
| `storage` | 保存用户设置和必要的本地缓存。 |
| `tabs` | 用户触发快捷键时识别当前活动标签页。 |
| `https://api.bgm.tv/*` | 查询公开作品资料和公开收藏状态。 |

---

© Bangumi 清爽计划维护者。Bangumi 及其相关标识归其各自权利人所有。
