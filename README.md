# Bangumi 清爽计划

**最新正式发布版本：v0.2.17** · Chrome Manifest V3 · Chrome 111+

Bangumi 清爽计划是一款用于整理 Bangumi 页面显示内容的 Chrome 浏览器扩展。动画、书籍、音乐、游戏与三次元作品列表分别设置筛选条件；Bangumi 首页、媒体频道首页、作品详情和通用导航也可独立整理。扩展只调整页面显示，不代替用户修改收藏、评分或观看进度。\n\n**v0.2.17 更新**：弹窗左上角图标、名称与副标题统一链接到项目官网；右下角入口改为 GitHub 仓库链接，并移除旧版本号和旧更改说明。个人收藏状态过滤以 Bangumi 收藏编辑表单保存成功为准：未保存、取消或保存失败时，不会提前隐藏作品。

[项目介绍网站](https://trustps0912-ux.github.io/Bangumi-filtering-plugin/) ·
[下载 v0.2.15](https://github.com/trustps0912-ux/Bangumi-filtering-plugin/releases/tag/v0.2.17) ·
[隐私政策（中英文）](https://trustps0912-ux.github.io/Bangumi-filtering-plugin/privacy.html) ·
[问题反馈](https://github.com/trustps0912-ux/Bangumi-filtering-plugin/issues)

> 本项目由社区用户独立维护，与 Bangumi 官方无隶属、赞助或背书关系。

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

## 功能

- **作品列表**：按媒体类型分别设置最低评分、最低评分人数、卡片评分显示和个人收藏状态过滤。只处理当前已加载的条目；隐藏后不补位、不自动加载下一页。
- **频道首页**：分别整理各媒体频道的首页模块和右侧分类区域。
- **Bangumi 首页**：独立管理首页动态、发表区域、他人动态和右侧模块。
- **作品详情**：管理公开评分、评论、长评、讨论版、吐槽箱、分享及详细信息栏目。
- **通用区域**：管理右下角工具栏、顶部导航、原生悬停子菜单和全站页脚。
- **快捷键**：`Alt/Option + Shift + K` 切换扩展总开关；`Alt/Option + Shift + U` 切换当前作品列表的个人收藏状态过滤。

## 安装

1. 从 [GitHub Releases](https://github.com/trustps0912-ux/Bangumi-filtering-plugin/releases/tag/v0.2.17) 下载扩展 ZIP 并解压。
2. 在 Chrome 地址栏打开 `chrome://extensions`。
3. 开启右上角的「开发者模式」。
4. 点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的目录。

## 隐私与权限

扩展设置通过 Chrome Storage Sync 保存。页面过滤所需的信息主要在浏览器本地处理。个人收藏状态过滤启用时，如果页面没有提供足够的状态标记，浏览器可能直接向 Bangumi 公共 API（`api.bgm.tv`）请求公开收藏状态或作品资料；请求不经过项目维护者的服务器。

扩展不读取 Bangumi 密码、Cookie、访问令牌或私信，不包含广告或跨站追踪。完整的数据处理范围、保留期限及第三方服务说明请查看[中英文隐私政策](https://trustps0912-ux.github.io/Bangumi-filtering-plugin/privacy.html)。

| 权限 | 用途 |
| --- | --- |
| `storage` | 保存用户设置和必要的本地缓存 |
| `tabs` | 用户触发快捷键时识别当前活动标签页 |
| `https://api.bgm.tv/*` | 查询公开作品资料和公开收藏状态 |

## 开发与测试

需要 Node.js 20 或更新版本。

```bash
npm test
npm run build
```

构建结果位于 `dist/（文件名依据 manifest.json 中的版本号生成）`。提交前应运行自动化测试并检查 ZIP 内容；自动化测试不能替代真实登录态 Chrome 实机验收。

## 项目结构

```text
.
├── manifest.json
├── package.json
├── popup/                 # 扩展弹窗
├── src/                   # 内容脚本、后台与共享规则
├── icons/                 # 扩展图标
├── tests/                 # 自动化测试与页面样本
├── scripts/               # 构建、版本、归档和发布脚本
├── docs/                  # API 边界、DOM 参考与协作说明
├── website/               # 项目网站和截图
├── archive/vX.Y.Z/        # 逐版本只读源码快照
├── PRIVACY_POLICY.md
├── ASSET-NOTICE.md
└── LICENSE
```

归档只保留 `archive/vX.Y.Z/` 这一层，不在版本快照内嵌套另一套 `archive/`。当前仓库没有可核实的 v0.2.8–v0.2.10、v0.2.14 独立源码快照；不会从相邻版本复制伪造。

## 许可与素材

源码按仓库中的 MIT License 提供。扩展图标素材另受 `ASSET-NOTICE.md` 所述权利条件约束，不属于 MIT 源码许可。项目不是 Bangumi 官方产品。
