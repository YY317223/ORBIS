# ORBIS 前端视觉说明

## 画质与本地预览

右下角的闪电按钮在高清、光影与流畅之间切换，浏览器会记住手动选择的档位。高清显示地形、反射和云影。光影采用低角度照明，展示晨昏交界处的城市灯光。流畅减少星点和采样，跳过法线、动态云影和夜灯计算。

服务启动后可直接查看 [卫星光影](http://127.0.0.1:8765/?view=satellite&quality=cinematic)、[高清洲别](http://127.0.0.1:8765/?view=regions&quality=hd) 和 [亚洲地图](http://127.0.0.1:8765/#/k/AS)。修改前端后重新构建，在浏览器中强制刷新。

云层采样使用 [Solar System Scope · Earth Clouds](https://www.solarsystemscope.com/textures/) 的 2K 贴图，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名使用。原图用于着色器中计算云层透明度、漂移及阴影。城市灯光使用 [NASA Earth Observatory · Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) 全球灰度影像，通过着色器着色。日照随视角变化，星空为程序生成，均用于视觉展示，不表示实时观测或时间轴所选年份。
