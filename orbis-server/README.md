# ORBIS Server

ORBIS 星球数据平台的后端服务：Spring Boot 2.7 + MyBatis-Plus + MySQL。

**前后端分离**：本服务只提供 `/api`，不托管任何页面或静态资源（`/api` 之外的请求返回 404）。
前端工程在平级的 `orbis-web/`，独立构建出 `dist/` 后由 nginx 托管，`/api` 反代到本服务。

原 Python 后端（Scrypt + SQLite 版）已按「接口路径与返回结构保持一致」的原则重写为 Java，
前端只把 API 基址指向同源即可，业务字段无需改动。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 运行环境 | JDK 11、Maven 3.8+ |
| Web | Spring Boot 2.7.18（spring-boot-starter-web） |
| ORM | MyBatis-Plus 3.5.3.1 |
| 数据库 | MySQL 8（库名 `xh`，utf8mb4） |
| 密码 | BCrypt（spring-security-crypto） |
| 会话 | HttpOnly Cookie：`orbis_sid`（用户）/ `orbis_admin`（管理员） |

## 目录结构

```
orbis-server/
├── pom.xml
├── src/main/
│   ├── java/com/orbis/
│   │   ├── OrbisApplication.java        启动类
│   │   ├── common/                      统一异常出口
│   │   ├── config/                      MyBatis-Plus、密码器、CORS、管理员初始化、管线配置
│   │   ├── controller/                  认证 / 订阅 / 数据 / 管理后台
│   │   ├── pipeline/                    数据抓取管线（抓取 → 校验 → 原子落盘 → 刷新缓存）
│   │   ├── service/                     业务实现
│   │   ├── mapper/                      MyBatis-Plus Mapper
│   │   ├── pojo/entity/                 5 张表对应实体
│   │   └── util/                        JSON 数据缓存、Cookie/时间/token 工具
│   └── resources/
│       ├── application.yml              主配置（dev / prod 分包）
│       ├── application-dev.yml          本地数据源（root/root，xh 库）
│       ├── application-prod.yml         生产配置（环境变量注入）
│       ├── db/schema.sql                建表脚本
│       └── data/                        wb.json / fx.json / trade.json（基线数据 + sources 元数据）
└── docs/                                数据源与管线说明
```

> 前端产物不在本工程内。需要页面时请构建 `../orbis-web` 并用 nginx 托管。

## 快速开始

1. 建库并导入表结构（管理员账号由程序启动时自动写入）：

```bash
mysql -uroot -p -e "CREATE DATABASE IF NOT EXISTS xh DEFAULT CHARSET utf8mb4"
mysql -uroot -p xh < src/main/resources/db/schema.sql
```

2. 按本机情况修改 `application-dev.yml` 的数据库账号密码。

3. 启动：

```bash
mvn spring-boot:run
# 或打包后运行
mvn -DskipTests package
java -jar target/orbis-server.jar --server.port=8081
```

4. 前端（独立工程，不在本目录）：

```bash
cd ../orbis-web
npm install
npm run dev        # 开发：http://localhost:5173 ，/api 代理到 8081
npm run build      # 构建：产出 dist/，交给 nginx 托管
```

5. 访问：

后端本身没有页面，只有接口。开发期打开 Vite 的 `http://localhost:5173`；
生产由 nginx 提供页面。

| 地址（前端） | 页面 |
| --- | --- |
| `/` | 门户（数据条 + 四个入口） |
| `/earth.html` | 地球主页 |
| `/login`、`/auth` | 登录 / 注册（同一页 tabs） |
| `/atlas` | 数据图集 |
| `/admin` | 管理后台 |

默认管理员：`admin / orbis2026`（首次启动自动创建，`is_default` 语义见登录返回的 `default_password`）。

## 接口一览

### 用户 / 订阅

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/auth/register` | 邮箱注册，成功后直接下发 `orbis_sid` |
| POST | `/api/auth/login` | 登录 |
| POST | `/api/auth/logout` | 退出并清 Cookie |
| GET | `/api/auth/me` | 当前用户（含 coins / member） |
| POST | `/api/auth/buy` | 会员购买（虚拟币结算） |
| POST | `/api/subscribe` | 按国家 ISO3 订阅数据变化 |
| POST | `/api/unsubscribe` | 退订（token） |
| GET | `/api/subscriptions` | 订阅列表 |

### 数据展示

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/status` | 数据源状态、更新时效、覆盖国家数 |
| GET | `/api/wb` | 世界银行指标全集 |
| GET | `/api/fx` | 汇率数据 |
| GET | `/api/country?iso=CHN` | 单国指标序列 |
| GET | `/api/country/detail?iso=CHN` | 单国详情聚合 |
| GET | `/api/country/status?iso=CHN` | 单国数据完整度 |
| GET | `/api/predict?iso=CHN` | 指标预测（趋势外推） |

### 管理后台（除 login 外均需 `orbis_admin` Cookie）

`POST /api/admin/login`、`POST /api/admin/logout`、`GET /api/admin/login`（登录态）、
`GET /api/admin/overview`、`/api/admin/users`、`/api/admin/subscriptions`、
`/api/admin/data/status`、`/api/admin/events`、`/api/admin/settings`。

## 约定

- 所有接口返回 `{ "ok": true|false, ... }`；未登录时 HTTP 200 + `{"ok":false,"code":401}`，前端按 `ok` 判断。
- 地球指标数据仍以 `resources/data/*.json` 为准，由 `JsonData` 缓存读取；账号、会话、订阅落 MySQL。
- 生产环境用 `--spring.profiles.active=prod`，数据库账号从 `ORBIS_DB_URL` / `ORBIS_DB_USER` / `ORBIS_DB_PASSWORD` 注入。
- **本服务不托管前端**：`spring.web.resources.add-mappings=false`，`/api` 之外一律 404；页面部署见 `../orbis-web/nginx.conf.example`。
- **CORS 仅用于本地开发**：只放行 `localhost:*`。生产同源由 nginx 反代，不走 CORS。
- 页面短路由（`/login` `/auth` `/admin` `/atlas` `/earth`）已从 `WebConfig` 移除，改由 nginx 302。
- 数据抓取管线默认关闭（`orbis.pipeline.enabled=false`），详见 `docs/数据源与管线.md`。
