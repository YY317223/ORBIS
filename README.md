# ORBIS · 从太空看地球

一个 Three.js 3D 地球数据可视化（前端） + 纯标准库 Python 数据服务（后端）的项目。
代码已按 **前端 / 后端分离** 组织，前端成品可直接双击查看，后端提供 HTTP API 并托管前端页面。

## 访问权限

访客可浏览地球、各级地图、基础指标和排行榜。国家详情、快照、对比、数据订阅、洞察工作台和时空探索需要登录，普通账号即可使用。选择访客模式不会使用已保存的登录会话。邮件里的专属退订链接仍可直接使用。

## v1.5 · 时空探索

登录后，从首页进入「时空探索」。拖动分界线对照两个年份，从出生年份回放人口与经济变化，或切换进出口查看主要贸易伙伴。点击伙伴可锁定单条流向，按 H 进入专注模式，按 Esc 返回。

[完整更新记录](CHANGELOG.md) · [探索模式、数据来源与本地预览](frontend/VISUALS.md#时空探索)

## 前端视觉升级

[代码提交 `1ad4061`](https://github.com/YY317223/ORBIS/commit/1ad406101c7583de02a0e7079f2d7ea64b7e010f) 主要调整了地球渲染和地图布局，未修改后端接口或数据库。

| 界面 | 本次改动 |
| --- | --- |
| 大洲地图 | 增加地形明暗、经纬网和位置小地图，优化地名避让。宽屏下展示 GDP 趋势，支持悬停查看国家排名指标。 |
| 国家详情 | 将国家概况和文化图集移入侧栏，减少对城市标注的遮挡。 |
| 右下角 ⚡ | 点击可循环切换高清、光影、流畅三档，浏览器会记住选择。高清突出地形、反射和云影，光影展示晨昏线与城市夜灯，流畅降低渲染开销。 |
| 卫星视图 | 云层贴图从 1K 升至 2K，细化云层漂移、动态投影、地表起伏、海面反光和大气边缘光。 |
| 星空 | 增加银河星带，让星点的大小、亮度、冷暖色和光晕随层次变化。 |

本地启动后，可按[画质与本地预览](frontend/VISUALS.md#画质与本地预览)中的链接查看卫星光影、高清洲别和亚洲地图。夜灯采用 NASA 2016 年影像，日照与星空为模拟效果，均不随数据时间轴更新。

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
│   ├── dataset.example.json  #   数据目录配置示例（真实 dataset.json 不入库）
│   ├── datapath.py           #   运行时数据目录解析（默认 backend/data，可用配置外置）
│   ├── start.sh              #   macOS / Linux 一键启动
│   └── data/                 #   默认数据目录（仅未配置 ORBIS_DATA_DIR / dataset.json 时使用）
└── deploy-config/            # 部署配置
    ├── orbis.service         #   systemd 单元（WorkingDirectory=/opt/orbis/backend）
    └── orbis.conf            #   nginx：80 端口反代到本地 8080
```

> 设计说明：`backend/app.py` 用 `FRONTEND = <项目根>/frontend/dist` 统一定位前端页面与静态资源，
> 前端构建脚本 `frontend/build_globe.py` 同样从 `dist/` 读 `data.js`、写回 `dist/orbis.html`。
> `/api/atlas` 登录后提供国家快照、文化名片、历史和贸易数据。首页内联基础地图与公开指标。

## 前端

- **直接看效果**：双击 `frontend/dist/orbis.html` 即可（可离线浏览基础地图，完整功能需连接后端）。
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

### 数据目录（项目与数据分离）

所有运行时数据（`users.db`、`subs.db`、`admin.db`、`admin.json`、`wb.json`、`trade.json`、
`fx.json`、`owid.json`、`dbnomics.json`、`staging/`、`backups/`、`trade_cache/` 等）统一放在
一个数据目录里，不再写进项目代码目录。解析优先级：

1. 环境变量 `ORBIS_DATA_DIR`（绝对路径，或相对项目根的路径）
2. `backend/dataset.json` 中的 `data_dir`（相对项目根）
3. 默认 `backend/data`（兼容旧布局）

本地示例：`backend/dataset.json` 写 `{"data_dir": "../ORBIS_数据集"}`；
部署示例：`ORBIS_DATA_DIR=/opt/orbis-dataset`。

### 邮件
- 不配 `config.json`：订阅确认信 / 提醒信会写进 `<数据目录>/outbox/*.eml`，不会真发出去。
- 配了 SMTP：通过 `config.json` 里的 `smtp` 字段发送，并自动带上 `List-Unsubscribe` 标准退订头。

### 数据更新（管理员控制台 → 爬虫）

管理后台 `/admin` 的「爬虫」页提供两种模式：

| 模式 | 行为 | 是否审核 |
|---|---|---|
| 每月自动更新 | 到点抓世行 + 汇率，直接合并进 `data.js` 并重建 `orbis.html` | 否，用户刷新即可见 |
| 实时更新 | 抓取结果只进 `<数据目录>/staging/` 待审区 | 是，需在「数据审核」页通过 |

实现在 `backend/crawler.py`（调度 + 两种模式）与 `backend/page_data.py`（合并数据、重建页面）。
发布前会自动把旧 `data.js` 备份到 `<数据目录>/backups/`。

## 部署（systemd + nginx）

参考 `deploy-config/`：
- `orbis.service` 的 `WorkingDirectory` 与 `ExecStart` 指向 `backend/`；
- `orbis.conf` 把 80 端口反代到后端 8080，`/assets/` 设置 7 天缓存。
- 部署目录建议保持与本仓库一致（如 `/opt/orbis/backend`、`/opt/orbis/frontend/dist`）。
- 请同时更新前后端，并保留 `frontend/pcard.json`、`frontend/culture.json`、`frontend/globe_assets/history.json` 和 `frontend/globe_assets/bilateral.json`。这四个文件由后端读取，请勿放到公开静态目录。更新这些文件后需重启后端。
- 数据目录建议放在代码仓库之外（如 `/opt/orbis-dataset`），在 systemd 单元里用
  `Environment=ORBIS_DATA_DIR=/opt/orbis-dataset` 指定，并确保运行用户有读写权限。

## 访问权限测试

在仓库根目录运行 `python -m unittest discover -s tests -v`。测试使用临时数据库并模拟发信。浏览器测试需安装 Playwright 和 Chromium，可将 `ORBIS_TEST_BROWSER` 设为 `chrome` 来使用已安装的 Chrome。

## 备注
- 后端每 12 小时检查一次世界银行数据；也可 `python3 app.py --once` 挂系统计划任务。
- 当前线上实例：http://8.137.183.172:8080 。
- 真实 `backend/config.json` 含 SMTP 凭据，已通过 `.gitignore` 排除，不会进入仓库。
