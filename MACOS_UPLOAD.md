# macOS 一键上传 GitHub（v0.2.11）

将完整源码 ZIP 下载到 `~/Downloads` 并解压为 `~/Downloads/Bangumi-filtering-plugin-v0.2.11`。打开终端，执行：

```bash
cd "$HOME/Downloads/Bangumi-filtering-plugin-v0.2.11" && chmod +x ./upload-to-github.sh && ./upload-to-github.sh
```

脚本会检查 Git、Node.js 20+、npm、rsync、zip 和 unzip，运行自动化测试、构建扩展、检查 ZIP，并按普通 fast-forward 规则推送 `main` 和版本标签 `v0.2.11`。不会 force push、覆盖已有标签或删除下载目录。只有看到 `[SUCCESS]` 才代表源码与标签均已推送。

如需指定 SSH remote，可在命令前设置 `BANGUMI_GIT_REMOTE`。如果上传失败，请把终端从 `[INFO]` 到 `[ERROR]` 的完整输出发回，不要手动删除仓库文件。

- Actions：<https://github.com/trustps0912-ux/Bangumi-filtering-plugin/actions>
- Release：<https://github.com/trustps0912-ux/Bangumi-filtering-plugin/releases/tag/v0.2.11>
