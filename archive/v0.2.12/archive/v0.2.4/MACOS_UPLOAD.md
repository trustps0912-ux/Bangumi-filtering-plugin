# macOS 上传 GitHub（v0.2.4）

本源码包已包含 `upload-to-github.sh`。假设 ZIP 解压到 `~/Downloads`，并生成目录 `~/Downloads/Bangumi-filtering-plugin`，在终端一次性执行下面整行命令：

```bash
cd "$HOME/Downloads/Bangumi-filtering-plugin-v0.2.4" && chmod +x ./upload-to-github.sh && ./upload-to-github.sh
```

## 脚本行为

1. 检查 Git、Node.js 20+、npm、rsync、zip 和 unzip。
2. 使用当前 Mac 已有的 GitHub HTTPS 凭据、macOS Keychain、SSH，或已登录的 GitHub CLI。
3. 检查仓库 `main` 可读取，并确认远端不存在 `v0.2.4` 标签。
4. 在系统临时目录克隆远端 `main`。
5. 只在临时克隆中移除已确认损坏的旧 `bootstrap/` 和一次性 `bootstrap-source.yml`；不会修改下载目录中的本地源码。
6. 同步本版源码，运行 `npm test`、`npm run build` 与 ZIP 完整性检查。
7. 普通提交并 fast-forward 推送 `main`，最后推送注释标签 `v0.2.4`。

脚本不要求预先设置全局 `git config user.name` / `user.email`。它优先使用全局身份；如果没有，则沿用远端最新提交作者身份，并且只写入本次临时克隆。因此不需要先执行 `git config --global user.name` 或 `git config --global user.email`。

脚本不会 force push，不会覆盖已有标签，不会使用 `rsync --delete`，也不会删除本地下载目录。若出现 `[SUCCESS]`，代表 Git 推送和标签推送均已成功；随后请查看 GitHub Actions / Releases：

- Actions：<https://github.com/trustps0912-ux/Bangumi-filtering-plugin/actions>
- Release：<https://github.com/trustps0912-ux/Bangumi-filtering-plugin/releases/tag/v0.2.4>

若上传失败，请把终端从 `[INFO]` 到 `[ERROR]` 的完整输出发回，不要手动删除或重命名仓库中的文件。
