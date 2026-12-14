# ORBIS · 从太空看地球

3D 地球数据可视化平台。前后端**完全分离**，各自独立构建、独立部署：

```
项目二2/
├── orbis-web/        前端（Vite 多页，产出 dist/ 由 nginx 托管）
├── orbis-server/     后端（Spring Boot，只提供 /api）
├── build.sh          一键构建（也可只构建单端）
└── build.bat         Windows 版一键构建
```

## 为什么这样分

| 关注点 | 前端 orbis-web | 后端 orbis-server |
|---|---|---|
| 职责 | 页面、3D 地球、交互、分享图 | 数据、鉴权、订阅、抓取管线、预测 |
| 技术栈 | Vite 5 + 原生 ES Module + 原生 CSS | JDK 11 + Spring Boot 2.7 + MyBatis-Plus + MySQL 8 |
| 产物 | `dist/`（约 35 MB，含 3D 贴图与图集） | 可执行 jar |
| 部署 | nginx 静态托管 | 独立进程，监听 8081 |
| 依赖 | 无运行时框架 | 无前端资源依赖 |

后端**不再托管任何页面**。`/api` 之外的请求一律 404，这是刻意的边界。

## 开发

两个终端各起一个：

```bash
# 1) 后端（先起，前端要代理到它）
cd orbis-server && mvn spring-boot:run        # → http://127.0.0.1:8081

# 2) 前端（Vite 开发服务器）
cd orbis-web && npm install && npm run dev    # → http://127.0.0.1:5173
```

Vite 已配 `/api` 代理到 `8081`，开发期同源，Cookie 鉴权可直接用。

## 构建

```bash
./build.sh            # 前端 + 后端
./build.sh web        # 只构建前端
./build.sh server     # 只构建后端
```

Windows 用 `build.bat`，参数相同。

产物：
- 前端 `orbis-web/dist/`（`index.html` `auth.html` `admin.html` `earth.html` `atlas.html` `data.js` + `assets/` + `web/`）
- 后端 `orbis-server/target/*.jar`

## 部署（同源，推荐）

nginx 托管 `dist` 并把 `/api` 反代到 Spring Boot。完整模板见 `orbis-web/nginx.conf.example`：

```nginx
root /var/www/orbis/dist;
location /api/ { proxy_pass http://127.0.0.1:8081; }
location = /login { return 302 /auth.html; }   # 原后端的页面短路由
location / { try_files $uri $uri/ /index.html; }
```

同源部署意味着 Cookie（`orbis_sid` / `orbis_admin`，`SameSite=Lax`）**无需任何改动**。

> 若将来前端改用独立域名，必须同步改三处：Cookie 加 `Secure` + `SameSite=None`、全站 HTTPS、后端 CORS 白名单。当前 CORS 只放行 `localhost:*`，仅供本地开发。

## 文档

- 前端：`orbis-web/README.md`
- 后端：`orbis-server/README.md`
- 数据源与抓取管线：`orbis-server/docs/数据源与管线.md`
- 部署模板：`orbis-web/nginx.conf.example`
