# 144 Docker 自动更新

144 通过 Tailscale 运行在 macOS 上。LaunchAgent 每 60 秒使用默认 Colima profile 从 GHCR 拉取社区镜像 `latest`，从 `org.opencontainers.image.revision` 标签读取完整 Git SHA，再把镜像通过本机 Docker save/load 传到 Colima `yuguanjia` profile。它只在 `yuguanjia` profile 启动应用，并要求原有 `app_yuguanjia_data` 数据卷存在；不会更新默认 profile 里的同名容器或新建空数据卷。GitHub Actions 只在社区仓库 `main` 有新提交时构建并推送镜像；因此只有推送到 `main` 的提交会自动部署，尚未推送的本地提交不会生效。运行时更新无需访问 GitHub API、Git Atom、Git smart HTTP 或源码归档端点。更新后检查 `/health`，并确认 `/runtime` 返回的 SHA 与镜像标签一致；健康检查失败时回滚到上一镜像。

Compose 项目名固定为 `app`，因此继续使用原部署的 `app_yuguanjia_data` 命名卷。代码独立克隆在 `/Users/dsagi/yuguanjia-community-docker/source`，不会覆盖旧的 `app` 目录。更新记录位于 `~/Library/Logs/yuguanjia-community/update.log`。

安装 LaunchAgent（首次设置会从公开仓库获取配置文件）：

```sh
mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs/yuguanjia-community"
ROOT="$HOME/yuguanjia-community-docker/source"
mkdir -p "$ROOT"
curl -L --fail https://codeload.github.com/dishenglee/xianyu-main-system-community/tar.gz/refs/heads/main \
  | tar -xz -C "$ROOT" --strip-components=1
cp "$ROOT/deploy/144/com.yuguanjia.community.autoupdate.plist" "$HOME/Library/LaunchAgents/"
launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/com.yuguanjia.community.autoupdate.plist"
launchctl kickstart -k "gui/$(id -u)/com.yuguanjia.community.autoupdate"
```

需要 Colima、Docker CLI 和 `docker-compose` 已安装并运行。Docker 构建将 `Cargo.toml` 的语义版本和 Git SHA 编入后端；管理页左下角读取 `/runtime`，显示版本与短 SHA。
