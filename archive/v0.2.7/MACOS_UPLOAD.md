# macOS 一键上传 GitHub（v0.2.7）

假设完整源码 ZIP 下载到 `~/Downloads` 并解压为 `~/Downloads/Bangumi-filtering-plugin-v0.2.7`。打开终端，一次性复制执行：

```bash
cd "$HOME/Downloads/Bangumi-filtering-plugin-v0.2.7" && chmod +x ./upload-to-github.sh && ./upload-to-github.sh
```

## 脚本行为

1. 检查 Git、Node.js 20+、npm、rsync、zip 和 unzip。
2. 使用 Mac 当前 GitHub HTTPS 凭据、macOS Keychain、SSH，或已认证的 GitHub CLI；不把 token 写入脚本。
3. 验证仓库 `main` 可读取、`package.json` 与 `manifest.json` 版本一致，且远端不存在 `v0.2.7` 标签。
4. 在系统临时目录克隆远端 `main`，只对临时克隆移除旧版损坏的 `bootstrap/` 和一次性 `bootstrap-source.yml`。
5. 从下载目录同步当前源码（不使用 `rsync --delete`），运行 `npm test`、`npm run build` 和 ZIP 完整性检查。
6. 普通提交并以 fast-forward 规则推送 `main`，再创建并推送注释标签 `v0.2.7`。

脚本不要求预先设置 Git 全局作者身份：若全局身份不存在，则只在临时克隆中使用远端最新提交作者身份。脚本不 force push、不覆盖已有 tag、不删除本机下载目录。只有看到 `[SUCCESS]` 才代表 `main` 与版本标签均已推送。

完成后查看：
- Actions：<https://github.com/trustps0912-ux/Bangumi-filtering-plugin/actions>
- Release：<https://github.com/trustps0912-ux/Bangumi-filtering-plugin/releases/tag/v0.2.7>

若报错，请把终端从 `[INFO]` 到 `[ERROR]` 的完整输出发回；不要手动删除或重命名仓库文件。
