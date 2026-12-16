# ORBIS 前端视觉说明

## 画质与本地预览

右下角的闪电按钮在高清、光影与流畅之间切换，浏览器会记住手动选择的档位。高清显示地形、反射和云影。光影采用低角度照明，展示晨昏交界处的城市灯光。流畅减少星点和采样，跳过法线、动态云影和夜灯计算。

服务启动后可直接查看 [卫星光影](http://127.0.0.1:8765/?view=satellite&quality=cinematic)、[高清洲别](http://127.0.0.1:8765/?view=regions&quality=hd) 和 [亚洲地图](http://127.0.0.1:8765/#/k/AS)。修改前端后重新构建，在浏览器中强制刷新。

云层采样使用 [Solar System Scope · Earth Clouds](https://www.solarsystemscope.com/textures/) 的 2K 贴图，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名使用。原图用于着色器中计算云层透明度、漂移及阴影。城市灯光使用 [NASA Earth Observatory · Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) 全球灰度影像，通过着色器着色。日照随视角变化，星空为程序生成，均用于视觉展示，不表示实时观测或时间轴所选年份。

## 国家图志

国家地图共用地球日间底图，并根据视野按需读取 `dist/assets/relief/` 下的 30° 地形阴影分幅。数据来自 [NOAA ETOPO2v2c](https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2/ETOPO2v2-2006/ETOPO2v2c/raw_binary/)，间隔为 2 角分。极小区域放大时降低阴影权重。地形和水系是静态地理参考，不随经济统计年份变化。

水系按钮切换 Natural Earth 1:1000 万比例尺的[河流](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/)和[湖泊](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-lakes/)。图层按比例尺简化，仅显示部分主要水系。城市索引优先列出首都、省级中心，各组内按人口降序，条形长度相对本国列表最大人口值计算。

分幅和水系文件随前端分发，日常构建无需重新生成。如要重新生成，请从仓库根目录执行下列命令。分幅脚本使用 Node.js、playwright-core 和本机 Edge，水系脚本需要 Python 和 pyshp。先解压 NOAA 原始文件，并将 Natural Earth 对应的压缩包存为 data/rivers_lake_centerlines.zip 和 data/lakes.zip。

```sh
node frontend/tools/build_relief.cjs data/ETOPO2v2c_i2_LSB.bin
python frontend/tools/build_water.py data
```
