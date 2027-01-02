# macOS 上传 GitHub（v0.2.3）

这个脚本把本源码文件夹同步到 `trustps0912-ux/Bangumi-filtering-plugin` 的 `main`，并推送 `v0.2.3` 版本标签。它会先运行测试、构建和 ZIP 完整性检查；任何一步失败都会停止，不会推送。

## 1. 准备

- 解压完整源码 ZIP。
- 安装 Git、Node.js 20+、npm、rsync、zip、unzip。
- 确认 GitHub 账号对目标仓库有写权限，并已配置 Git 凭据（HTTPS Credential Helper / macOS Keychain / SSH 均可）。
- 首次使用时设置 Git 提交身份：

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

## 2. 执行

在「终端」里进入解压后的项目目录，然后运行：

```bash
chmod +x ./upload-to-github.sh
./upload-to-github.sh
```

如使用 SSH 远端：

```bash
BANGUMI_GIT_REMOTE="git@github.com:trustps0912-ux/Bangumi-filtering-plugin.git" ./upload-to-github.sh
```

## 3. 脚本会做什么

1. 检查 Git、Node.js、npm、rsync、zip、unzip 和 Git 身份。
2. 检查仓库 `main` 可读取，并确认 `v0.2.3` 标签尚不存在。
3. 在系统临时目录克隆远端 `main`。
4. 只在这个临时克隆中删除旧版损坏快照 `bootstrap/` 和一次性 `.github/workflows/bootstrap-source.yml`；不会修改解压后的本机源文件。
5. 将本源码文件夹同步到临时克隆（不使用 `rsync --delete`）。
6. 运行 `npm test`、`npm run build` 和安装 ZIP 完整性检查。
7. 通过普通 fast-forward 方式推送 `main`，再推送注释标签 `v0.2.3`。

脚本不会 force push，不会覆盖已有标签，不会自动修改 Bangumi 用户数据。GitHub Actions 随后根据仓库工作流运行 CI 并创建 Release。

## 4. 检查结果

- Actions：<https://github.com/trustps0912-ux/Bangumi-filtering-plugin/actions>
- Release：<https://github.com/trustps0912-ux/Bangumi-filtering-plugin/releases/tag/v0.2.3>

只有脚本最后出现 `[SUCCESS]`，才表示 Git 推送和标签推送都已成功。Release 仍以 GitHub Actions 页面显示为准。
