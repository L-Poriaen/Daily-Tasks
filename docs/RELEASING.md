# 维护者发布流程

每次发布同时提供 GitHub 默认分支中的可编辑源码与 Release APK，源码 ZIP 作为额外下载项保留。应用内更新界面只显示 APK。

1. 同步修改 `preferences.js`、`package.json`、Android 清单及 `MainActivity.versionCode()` 中的版本；内部版本号必须递增。
2. 运行测试，编写发布说明及安装说明（默认分别位于 `work/release_notes.md`、`outputs/安装与使用说明.md`）。
3. 执行 `python android/build.py`，沿用维护者的官方签名。
4. 使用现有已授权凭据运行 `./scripts/publish-github.ps1`。

发布脚本会核验 APK 和签名、检查构建源码清单与 APK 内资源是否匹配，通过文件白名单收集源码并扫描误放的令牌/私钥；随后把源码提交到仓库默认分支，验证提交中的文件哈希，再生成源码 ZIP、上传发布资源、更新客户端清单。新建 Release 时 `target_commitish` 指向对应源码提交；发布说明及 `update.json` 记录该源码提交链接和 SHA。

如果源码提交失败，流程停止，不继续发布 APK；若上传中断，可重跑同一命令。远程分支更新不使用强制覆盖，会保留既有远程文件和历史，遇到并发修改则停止供重试。源码没有变化时不额外创建重复提交。

仅提交当前源码，不改 APK 或版本号：

```powershell
./scripts/publish-github.ps1 -SourceOnly
```

当前仓库凭据存放在维护者本机 `.credentials/`，不会进入源码或发布资源。也可在进程环境中提供 `DAILY_TASKS_GITHUB_TOKEN`，直接运行 `python scripts/publish_github.py --source-only`；不要把令牌写进仓库或命令参数。新的维护环境使用 `scripts/connect-github.ps1` 按本地文件流程连接 GitHub。

旧版公开标签不会被移动。本次首次上传的是 0.3.2 当前源码快照；此前 Release 的标签可能早于源码入库，不据此声称旧标签已包含完整源码。
