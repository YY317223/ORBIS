# ORBIS Server

ORBIS 星球数据平台的后端服务：Spring Boot 2.7 + MyBatis-Plus + MySQL，前端页面同源托管。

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
├── frontend/                            前端工程（Vite 多页，自写共享层，见 frontend/README.md）
│   ├── index.html / auth.html / admin.html
│   ├── src/{shared,styles,pages}        请求层、提示框、设计令牌、三个页面
│   └── legacy/                          地球主页、图集（原产品页面）
└── src/main/
    ├── java/com/orbis/
    │   ├── OrbisApplication.java        启动类
    │   ├── common/                      统一异常出口
    │   ├── config/                      MyBatis-Plus、密码器、Web 路由/CORS、管理员初始化
    │   ├── controller/                  认证 / 订阅 / 数据 / 管理后台
    │   ├── service/                     业务实现
    │   ├── mapper/                      MyBatis-Plus Mapper
    │   ├── pojo/entity/                 5 张表对应实体
    │   └── util/                        JSON 数据缓存、Cookie/时间/token 工具
    └── resources/
        ├── application.yml              主配置（dev / prod 分包）
        ├── application-dev.yml          本地数据源（root/root，xh 库）
        ├── application-prod.yml         生产配置（环境变量注入）
        ├── db/schema.sql                建表脚本
        ├── data/                        wb.json / fx.json / trade.json（地球指标原始数据）
        └── static/                      前端构建产物（由 npm run build 生成，勿手改）
```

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

4. 前端（可选，仓库里已带构建产物）：

```bash
cd frontend
npm install
npm run dev        # 开发：http://localhost:5173 ，/api 代理到 8081
npm run build      # 构建：产物同步到 src/main/resources/static
```

5. 访问：

| 地址 | 页面 |
| --- | --- |
| `http://localhost:8081/` | 门户（数据条 + 四个入口） |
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
- `static/` 是 `frontend` 的构建产物（`npm run build` 自动同步），不要直接改；页面改动请改 `frontend/src` 或 `frontend/legacy`。
- 前端请求统一走 `frontend/src/shared/http.js`，成功条件是 HTTP 2xx 且 `body.ok !== false`。
