# Changelog

本项目遵循语义化版本。最新版本在最上方。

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
