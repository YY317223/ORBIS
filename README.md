# ORBIS · 从太空看地球

一个 Three.js 3D 地球数据可视化（前端） + 纯标准库 Python 数据服务（后端）的项目。
代码已按 **前端 / 后端分离** 组织，前端成品可直接双击查看，后端提供 HTTP API 并托管前端页面。

## 目录结构

```
ORBIS/
├── README.md                 # 本说明
├── .gitignore
├── frontend/                 # ===== 前端 =====
│   ├── dist/                 #   前端成品（可直接部署的静态文件）
│   │   ├── orbis.html          #     主页面：3D 地球（单文件，内联 three.js/数据/贴图）
│   │   ├── admin.html          #     管理后台页面
│   │   ├── atlas.html / auth.html / login.html / demo.html
│   │   ├── data.js             #     指标数据（页面与后端邮件中文名共用）
│   │   └── assets/culture/     #     各国文化图片（735 张）
│   ├── globe_template.html   #   手写前端源码（Three.js 全部逻辑）
│   ├── build_globe.py        #   构建脚本：模板 + three.js + 贴图 + 数据 → orbis.html
│   └── globe_assets/         #   three.min.js 与地球贴图
├── backend/                  # ===== 后端（纯标准库，无第三方依赖）=====
│   ├── app.py                #   主服务：HTTP / gzip / 状态灯 / 订阅退订 / 数据推送 / 托管前端
│   ├── admin_api.py / admin_auth.py / auth.py
│   ├── crawler.py / page_data.py / predict.py
│   ├── fetch_wb.py / fetch_fx.py / trade.py / trade_fetch.py
│   ├── mailer.py             #   邮件发送（无 SMTP 则落 outbox/*.eml）
│   ├── config.example.json   #   SMTP 配置示例（真实 config.json 不入库）
│   ├── start.sh              #   macOS / Linux 一键启动
│   └── data/                 #   运行时数据目录（wb.json / subs.db，自动生成，不入库）
└── deploy-config/            # 部署配置
    ├── orbis.service         #   systemd 单元（WorkingDirectory=/opt/orbis/backend）
    └── orbis.conf            #   nginx：80 端口反代到本地 8080
```

> 设计说明：`backend/app.py` 用 `FRONTEND = <项目根>/frontend/dist` 统一定位前端页面与静态资源，
> 前端构建脚本 `frontend/build_globe.py` 同样从 `dist/` 读 `data.js`、写回 `dist/orbis.html`。
> 前端、后端各自独立成目录，仅通过明确约定的路径与 HTTP API 联动。

## 前端

- **直接看效果**：双击 `frontend/dist/orbis.html` 即可（已内联 three.js、数据、贴图）。
- **改源码后重新打包**：
  ```bash
  cd frontend
  python3 build_globe.py        # 读 globe_template.html + globe_assets + dist/data.js
                                # 输出到 dist/orbis.html
  ```
  想用 8K 极致贴图：`ORBIS_TEX=8k python3 build_globe.py`（页面体积会变大）。

## 后端

```bash
cd backend
cp config.example.json config.json   # 可选：填入 SMTP 信息才真发邮件

# 本地运行（自动起抓取线程 + 开浏览器）
./start.sh                            # macOS / Linux

# 公网部署
HOST=0.0.0.0 PORT=8080 python3 app.py
```

启动后访问 `http://127.0.0.1:8765`（本地）或 `http://<服务器IP>:8080`（公网）。
后端会把 `frontend/dist/orbis.html` 作为首页发出去，托管 `/assets/` 静态资源，并提供：
`/api/status`（状态灯）、`/api/wb`（最新数据）、`/api/subscribe`、`/api/unsubscribe`、`/admin`（管理后台）。

### 邮件
- 不配 `config.json`：订阅确认信 / 提醒信会写进 `backend/data/outbox/*.eml`，不会真发出去。
- 配了 SMTP：通过 `config.json` 里的 `smtp` 字段发送，并自动带上 `List-Unsubscribe` 标准退订头。

### 数据更新（管理员控制台 → 爬虫）

管理后台 `/admin` 的「爬虫」页提供两种模式：

| 模式 | 行为 | 是否审核 |
|---|---|---|
| 每月自动更新 | 到点抓世行 + 汇率，直接合并进 `data.js` 并重建 `orbis.html` | 否，用户刷新即可见 |
| 实时更新 | 抓取结果只进 `data/staging/` 待审区 | 是，需在「数据审核」页通过 |

实现在 `backend/crawler.py`（调度 + 两种模式）与 `backend/page_data.py`（合并数据、重建页面）。
发布前会自动把旧 `data.js` 备份到 `backend/data/backups/`。

## 部署（systemd + nginx）

参考 `deploy-config/`：
- `orbis.service` 的 `WorkingDirectory` 与 `ExecStart` 指向 `backend/`；
- `orbis.conf` 把 80 端口反代到后端 8080，`/assets/` 设置 7 天缓存。
- 部署目录建议保持与本仓库一致（如 `/opt/orbis/backend`、`/opt/orbis/frontend/dist`）。

## 备注
- 后端每 12 小时检查一次世界银行数据；也可 `python3 app.py --once` 挂系统计划任务。
- 当前线上实例：http://8.137.183.172:8080 。
- 真实 `backend/config.json` 含 SMTP 凭据，已通过 `.gitignore` 排除，不会进入仓库。
