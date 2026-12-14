# ORBIS Web · 前端工程

手写的 Vite 多页工程（不使用脚手架模板）：所有页面结构、请求层、提示/对话框、样式令牌都是本项目自己的代码。

## 技术选型

| 项 | 选择 | 说明 |
| --- | --- | --- |
| 构建 | Vite 5（唯一 devDependency） | 只用它做打包和开发服务器 |
| 语言 | 原生 ES Module | 无框架、无运行时依赖 |
| 样式 | 原生 CSS + 设计令牌 | `src/styles/tokens.css` 统一色板与圆角 |
| 请求 | 自写 `shared/http.js` | 统一 Cookie、超时、`{ok:false}` 错误 |
| 交互 | 自写 `toast` / `modal` / `guard` | 不引第三方 UI 库 |

## 目录

```
frontend/
├── index.html              门户（数据条 + 四个入口）
├── auth.html               登录 / 注册（同一页 tabs，/login 与 /auth 都指向它）
├── admin.html              管理后台（登录视图 + 侧栏后台）
├── vite.config.js          多页入口 + /api 代理 + 产物目录
├── scripts/postbuild.mjs   dist → 后端 static、复制 legacy 与 assets
├── legacy/                 地球主页、图集、data.js（原产品页面，原样保留）
└── src/
    ├── shared/
    │   ├── http.js         fetch 封装与 api 命名空间
    │   ├── toast.js        右上角提示
    │   ├── modal.js        确认框 / 输入框（Promise）
    │   ├── guard.js        管理员会话守卫
    │   ├── format.js       数字、时间、国家名格式化
    │   └── dom.js          $ / $$ / esc / delegate
    ├── styles/
    │   ├── tokens.css      设计令牌
    │   ├── base.css        重置、深空背景、布局工具类
    │   └── components.css  按钮 / 表单 / 卡片 / 表格 / 提示 / 对话框
    └── pages/
        ├── portal/         门户
        ├── auth/           登录注册
        └── admin/          管理后台
```

## 开发

```bash
cd orbis-server/frontend
npm install
npm run dev        # http://localhost:5173 ，/api 自动代理到 127.0.0.1:8081
```

后端默认 8081；若换了端口，改 `vite.config.js` 里的 `server.proxy['/api'].target`。

## 构建与部署

```bash
npm run build
```

`vite build` 产出 `dist/`，随后 `scripts/postbuild.mjs`：

1. 把 `dist` 同步到 `../src/main/resources/static`（覆盖门户、登录、后台与 `web/` 资源）
2. 把 `legacy/orbis.html` 复制为 `static/earth.html`，`legacy/atlas.html`、`data.js` 原样复制
3. `assets` 已存在时跳过；前端图片/字体更新后执行 `FORCE_ASSETS=1 npm run build`

打包后端即可带走整套前端：`mvn -DskipTests package`。

## 约定

- **接口**：一律走 `api.*`，不要页面里直接 `fetch`。成功条件是 HTTP 2xx 且 `body.ok !== false`。
- **未登录**：后端返回 HTTP 200 + `{ok:false,code:401}`，`http.js` 会抛 `ApiError`，`admin` 页捕获后回到登录视图。
- **跳转**：`?next=` 只接受站内路径（`safeNext` 已做同源校验）。
- **hidden**：`base.css` 里 `[hidden]{display:none!important}` 是必需的——否则 `.field{display:flex}` 会覆盖 `hidden`。
- **后台直达**：`/admin.html#users`、`#subs`、`#data` 可刷新后停留在对应面板。
- **legacy**：地球主页与图集体量大（6.5M / 3.3M，含内联脚本与 base64 资源），暂作为静态入口保留；后续可以按页面逐块迁到 `src/pages`。原产品页面已随 `frontend/legacy` 收进本工程，仓库不再保留旧的 `ORBIS/` 目录。
- **assets**：图片/字体在 `frontend/assets`（733 个文件），构建时由 postbuild 复制到后端 `static/assets`；不要直接改 `static/assets`。
