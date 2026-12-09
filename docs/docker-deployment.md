# Docker 部署

此部署以单个容器同时提供 React 管理页面和 Axum API，浏览器与 API 使用同源地址；闲鱼账号数据保存在 Docker 命名卷中。

Docker Web 构建不启用依赖 Web Crypto 的前端协议字符串封装，以兼容通过 HTTP 内网地址访问的浏览器。桌面发行包仍单独执行该构建处理；Web 管理页不能将协议名称视为保密信息。

## 启动

需要安装 Docker Engine 和 Docker Compose v2：

```sh
docker compose up -d --build
docker compose ps
```

默认访问地址为 `http://服务器地址:3000`。可在启动前通过 `WEB_PORT=8080 docker compose up -d --build` 修改宿主机端口。前置反向代理时，将代理目标指向容器映射端口并启用 HTTPS；WebSocket 路径 `/api/live/ws` 也需要转发 Upgrade 请求头。

## 数据和维护

- SQLite 数据库、账号 Cookie 与业务状态保存在 `yuguanjia_data` 命名卷。
- 更新代码后运行 `docker compose up -d --build` 重建并替换容器；命名卷不会被重建。
- 停止服务运行 `docker compose down`。这不会删除命名卷。
- 删除账号数据库的操作是 `docker compose down -v`，执行前请先备份；该命令会永久删除卷内数据。
- 可使用 `docker run --rm -v <compose项目名>_yuguanjia_data:/data -v "$PWD:/backup" alpine tar czf /backup/yuguanjia-data.tar.gz -C /data .` 导出卷备份。

## 访问边界

社区版没有产品登录、设备授权或用户隔离。容器内 API 固定身份具有完整管理权限，因此任何能够访问 Web 地址的人都可以读取和操作该实例中的所有闲鱼账号及其数据。Compose 默认将端口发布到所有宿主机网卡，公网部署即代表公开开放；仅在你明确接受此风险时使用，并至少通过防火墙/反向代理限制来源、启用 HTTPS。不要把数据库卷或端口暴露给不受信任的网络。

Docker Compose 使用 `APP_ALLOW_PUBLIC_BIND=true` 显式允许容器监听 `0.0.0.0`。普通本机运行不设置该变量时仍只允许 loopback 监听。
