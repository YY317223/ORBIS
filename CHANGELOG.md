# ORBIS 更新记录

## ORBIS v1.3 · 离线数据补充与贸易抓取优化

- 新增 DBnomics 备用数据通道（`backend/fetch_dbnomics.py`）：沿用世界银行 WDI 口径，在世行 API 限流或不可用时提供备用快照，并写入 `backend/data/dbnomics.json` 作为离线底库。
- 新增 OWID 预期寿命离线数据集（`backend/fetch_owid.py`）：补齐世行未收录国家/地区的预期寿命数据，例如西撒哈拉、安圭拉、库克群岛；生成 `backend/data/owid/life-expectancy.csv` 与 `backend/data/owid.json`。
- 新增离线数据合并模块（`backend/supplement.py`），按 `wb.json` > DBnomics > OWID 的优先级合并数据；仅在缺失时补入，不覆盖世界银行已有数值；在生成页面数据和按需快照时自动应用。
- 按需数据获取增加兜底：世界银行接口失败时自动退回离线底库（`wb.json` + DBnomics/OWID 补充），断网也能使用已有数据。
- 修复前后端分离布局下的数据路径：数据差异、页面数据和按需补丁统一指向 `frontend/dist`。
- 优化 UN Comtrade 贸易数据抓取：一次请求多个报告国（默认每批 10 国），批量失败时自动降级为逐国抓取；无数据国家缓存 7 天，避免重复消耗配额；先抓进口再抓出口；回退年份减少为 2024、2023 两年；配额用尽时停止并记录状态，下一轮自动续抓。
- 更新前端数据文件 `frontend/dist/data.js` 与 `frontend/dist/orbis.html`。

[查看 v1.2 至 v1.3 的代码变化](https://github.com/YY317223/ORBIS/compare/v1.2...v1.3)

## ORBIS v1.2 · 自然地貌地图与管理后台改版

- 大洲地图采用自然地貌底图，细化山脉阴影、海岸线、经纬网和双语标注，保留按统计指标着色的功能。
- 国家地图按视野加载地形阴影，增加可开关的主要河流与湖泊图层。地形与水系是静态参考，不随统计年份变化。
- 城市索引列出已收录的全部城市，显示人口对比，支持悬停高亮、点击定位与一键还原。手机端可横向滑动索引。
- 管理后台重做登录页、导航和运行总览，增加按年份和指标查看数据覆盖情况的图表，优化窄屏布局。

本次更新仅涉及前端和配套文档，沿用原有后端接口，无需迁移数据库。

地形与水系数据来源、精度和构建方法见[前端视觉说明](frontend/VISUALS.md)。

[查看 v1.1 至 v1.2 的代码变化](https://github.com/YY317223/ORBIS/compare/v1.1...v1.2)
