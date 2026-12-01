# ASUS TUF Gaming GeForce RTX 5070 OC

中文交互式显卡展示，对应华硕零售型号 **TUF-RTX5070-O12G-GAMING**。这个独立项目沿用 Founders Edition 展示的程序化建模与滚动拆解方法，为 TUF 版重新制作了三风扇护罩、贯穿式背板、双段散热器和五口 I/O 挡板。可以转动整卡，也可以沿着散热路径，连续看到风扇、鳍片和 GPU 接触面。

**[在线体验](https://ayasecastorice-maker.github.io/asus-tuf-5070-oc/) · [直接打开 3D 影棚](https://ayasecastorice-maker.github.io/asus-tuf-5070-oc/#studio) · [进入逐层拆解](https://ayasecastorice-maker.github.io/asus-tuf-5070-oc/#explode)**

![网页首屏，三风扇 TUF 显卡与主要规格](previews/overview.webp)

## 看模型

影棚提供一张斜视图和六个**正投影视角**。风扇面与背板适合核对三扇的位置和尾部开孔，供电侧与金手指侧展示 PCB 在卡身中的位置，接口端与尾端则能看清散热器厚度。拖动旋转，滚轮或双指缩放。切到「日光」观察折面的高光，切到「线框」查看叶片的曲率与分段。

![自由影棚的日光预设，从背面观察尾部贯穿风窗、压框与金属背板](previews/studio.webp)

### v1.1 模型近摄

前后两列使用同一相机、光照与裁切。观察风扇轮毂边缘的环形反光、背板风窗里的折叠鳍片，以及接口端斜格栅的透光间隙。进入实时影棚后，可将指针移到细节上滚轮放大，按住鼠标右键拖动取景。[打开细节图鉴](https://ayasecastorice-maker.github.io/asus-tuf-5070-oc/#atlas)

![原版与精修版的同机位对照，包括轴流风扇、背板风窗和接口端护罩](previews/model-refinement.webp)

拆解有五个阶段，依次为**压铸护罩 → 轴流风扇 → 鳍片与热管 → PCB 与核心 → 整卡重组**。滚动可以观察零件连续分离，也可以点击阶段按钮跳转。牵引线跟随当前部件，进入 PCB 阶段后指向裸晶表面。

![逐层拆解，显示散热器、PCB 与核心之间的位置关系和牵引线](previews/explode.webp)

## 十个章节

| 章节 | 可以操作或观察什么 |
| --- | --- |
| 产品概览 · `#overview` | 滚动观察整卡姿态，查看尺寸、槽厚、显存容量与 OC 模式频率。 |
| 自由影棚 · `#studio` | 六面正投影、斜视、旋转、缩放和三种材质预设，支持展开影棚。 |
| 逐层拆解 · `#explode` | 分离护罩与内部组件，沿五阶段牵引线定位当前部件。 |
| 细节图鉴 · `#atlas` | 切换扇叶、背板开孔、供电边缘和显示接口的模型近景。 |
| 散热实验室 · `#thermal` | 调节模拟温度，观察风扇停转、重新启动与中央扇反转，切换红外示意。 |
| 双 BIOS 与频率 · `#bios` | 分别选择硬件 P/Q 风扇策略与软件 Default/OC 预设，查看标称 Boost 频率。 |
| 芯片与显存 · `#architecture` | 在 Blackwell 功能示意图中选择模块，阅读对应的功能与规格。 |
| 接口与多屏 · `#io` | 在三个 DP、两个 HDMI 中试配输出组合，最多同时连接四台显示器。 |
| 装机尺寸校核 · `#fit` | 输入机箱长、高、厚三个方向的净空，逐项计算余量。 |
| 技术规格 · `#specs` | 搜索参数或按类别筛选，并打开官方规格表核对。 |

## 模型如何制作

整卡按 **329 × 140 × 62.5 mm、3.125 槽**建立比例，模型空间的 1 个单位对应 100 mm。护罩的转折、三扇位置、背板开孔和两排显示接口由多角度资料交叉核对。型号尺寸、16 针供电口、3 × DisplayPort 2.1b、2 × HDMI 2.1b 和默认 / OC 频率取自官方规格。[华硕产品图与散热结构](https://www.asus.com/motherboards-components/graphics-cards/tuf-gaming/tuf-rtx5070-o12g-gaming/) · [华硕规格表](https://www.asus.com/motherboards-components/graphics-cards/tuf-gaming/tuf-rtx5070-o12g-gaming/techspec/) · [The FPS Review 样卡多角度实拍](https://www.thefpsreview.com/2025/04/01/asus-tuf-gaming-geforce-rtx-5070-oc-edition-video-card-review/)

- **护罩与风扇**由带倒角的挤出轮廓、环形风道和逐截面扭转的叶片组成。三个轮毂能独立旋转，中央扇旋向与两侧相反。相关实现位于 [front.ts](src/model/front.ts) 和 [axialRotor.ts](src/model/axialRotor.ts)。
- **精修细节**包括轮毂的浅拱盖面和车削镶边、接合叶根与叶尖环的曲面、接口端带斜百叶的 L 形护罩，以及卡尾的分体角盖、内凹字桥和三个安装孔。DP 与 HDMI 分别建出卷边金属壳、绝缘舌片和弯曲触点，可在斜视时观察它们的前后关系。[轮毂表面](src/model/frontFinish.ts) · [显示接口](src/model/io.ts)
- **散热器与背板**包含折边鳍片、曲线热管、冷板、背板贯穿开孔和核心背面的压紧支架。散热孔和接口开口具有实际深度，从侧边转到背面时可以透视后方结构。[内部零件](src/model/internals.ts) · [背板](src/model/backplate.ts) · [I/O 挡板](src/model/io.ts)
- **还原范围**以公开可见的外形、比例和接口为准。局部曲面、散热器内部走管、PCB 元件位置与核心封装为照片参考下的结构重建，未取得制造商 CAD 或工程公差。散热实验室的温度和红外色带用于解释风扇控制，未采集样卡热成像。装机校核只比较整卡外形，供电线弯折和支架需另外预留空间。

## 渲染与交互

React 19 与 TypeScript 负责页面和控件，Vite 7 构建静态站点。GSAP ScrollTrigger 将滚动位置映射为拆解进度，Lenis 处理平滑滚动，Zustand 保存画质选择。GitHub Actions 构建 `dist/`，通过 GitHub Pages 发布。

- **实时 3D** 使用 Three.js、WebGL 2 和 OrbitControls。几何按材质批量合并，叶片等活动部件保留独立分组。金属表面使用棚灯环境反射与 ACES 色调映射，红外视图使用 GLSL 着色器。[场景、相机与材质](src/viewer/rig.ts)
- **Lite** 使用同一场景预先输出的 WebP。首屏序列有 30 帧，拆解有 51 帧，每一帧都保存对应的三维锚点投影，切换画质时可以保留五阶段牵引线。浏览器只缓存有限数量的解码帧，避免整段动画常驻内存。[显示策略](src/viewer/ProductView.tsx) · [投影锚点](src/viewer/anchors.json)
- **自由影棚**在可用时启用实时轨道控制。纯软件渲染环境先展示预烘焙视角，停留在影棚后再加载实时模型。缺少 WebGL 2 时仍可通过三套各 24 个方位的转台观察模型、切换正视图和缩放。

## 本地运行和重新烘焙

推荐 Node.js 22.12 或更新版本。在仓库根目录运行以下命令后，打开 Vite 打印的本地地址。

```sh
npm ci
npm run dev
```

构建会先运行 TypeScript 类型检查。线上使用仓库子路径，本地预览使用根路径即可。

```sh
npm run build
npm run preview
```

完整下载包包含源码、已构建的 `dist/`、模型资源、截图和性能记录。解压后用任意静态 HTTP 服务托管 `dist/` 即可，例如在仓库根目录运行 `python -m http.server 8080 --directory dist`，再打开本机 8080 端口。[下载完整版本](https://github.com/ayasecastorice-maker/asus-tuf-5070-oc/releases/latest)

仓库包含烘焙好的页面素材。修改几何、灯光或拆解姿态后，使用 Playwright 调用本机 Chrome 重建。若尚未安装 Chrome，可先运行 `npx playwright install chrome`。

```sh
# 仅重建静态视角和特写，便于检查模型
node tools/bake.mjs --stills

# 完整重建静态图、动画、转台及拆解锚点，然后构建
node tools/bake.mjs
npm run build

# 对本地生产构建执行桌面及移动端交互检查
node tools/check-showcase.mjs

# 将本地实测画面保存为 README 使用的 WebP 截图
node tools/check-showcase.mjs --screenshots previews
```

烘焙器会自行启动临时 Vite 服务，将图像写入 `public/media/`。完整烘焙还会同步更新 `src/viewer/anchors.json`。模型和锚点应随同一批素材提交。

## Lite 快速滚动基准

先执行生产构建，再运行以下命令。脚本自建本地 HTTP 服务，启动使用 ANGLE / SwiftShader 的无头 Chrome，验证页面实际选中预烘焙渲染。浏览器版本、渲染器名称、构建首页哈希和原始逐帧间隔一并写入 JSON。

```sh
npm run build -- --base /asus-tuf-5070-oc/
node tools/bench-lite.mjs dist 3 benchmarks/precision-after.json
```

每轮新建独立浏览器上下文，在 **1360 × 890、DPR 1** 下，分别从首页顶部和拆解区滚动行程的 38% 处开始，在 **1.5 秒内滚动 983 px**。同一轮内回到起点、等待 550 ms，再滚动一次。每段采样期间均不截图。

| 数据项 | 读法 |
| --- | --- |
| `hero.first` / `explode.first` | 该轮新上下文中，对首屏或拆解区的首次计时滚动。页面已载入并已到达起点，指标不包含首次网络导航用时。 |
| `hero.repeat` / `explode.repeat` | 同一页面、同一起点再次滚动，允许复用已下载和解码的资源。 |
| `trials` / `pooled` | 前者保留三轮各自的原始帧间隔，后者按同一场景和访问次序合并帧样本，用于计算总帧率与 P95。 |
| `fps` / `p95Ms` | 帧率为采样间隔数除以总时间。P95 为按时长排序后的第 95 百分位帧间隔，越低越平稳。60 Hz 屏幕的一次刷新约为 16.7 ms。 |

这些指标记录浏览器 `requestAnimationFrame` 回调的节奏。五个阶段的标签、牵引线落点和连续滚动中实际画出的模型帧另行验证，检查在计时结束后运行。[基准脚本](tools/bench-lite.mjs)

### 模型精修前后同机复测

本次重新测量了 v1.0.0 和 v1.1.0。两次均使用 Chrome 158.0.8127.89、ANGLE SwiftShader 纯软件渲染、同一视口与上述滚动轨迹，每版三轮。

| 场景 | v1.0.0 FPS | v1.1.0 FPS | v1.0.0 P95 | v1.1.0 P95 |
| --- | ---: | ---: | ---: | ---: |
| 首页首次滚动 | 59.77 | 60.00 | 16.8 ms | 16.8 ms |
| 首页重复滚动 | 59.55 | 60.00 | 16.8 ms | 16.7 ms |
| 拆解首次滚动 | 60.00 | 60.00 | 16.8 ms | 16.7 ms |
| 拆解重复滚动 | 60.00 | 60.00 | 16.7 ms | 16.7 ms |

精修版在这次测试的四种场景中均测得约 60 FPS。连续扫过拆解章节时呈现了 49 个不同画面和全部五个标签；五个阶段的浏览器最终截图与对应模型源图的金属采样点匹配率为 98.77%–99.83%。本次数据对应 Lite 滚动，实时影棚的绘制开销随设备而变化。[原版复测数据](benchmarks/precision-before.json) · [精修版复测数据](benchmarks/precision-after.json)

### v1.0 的渲染管线优化记录

下表保留首次发布 v1.0 时的历史记录。同一批次使用同一模型、相同视口和滚动轨迹，对照当时的两种绘制实现。[优化前源码](https://github.com/ayasecastorice-maker/asus-tuf-5070-oc/tree/98d26bde3ac197bbbd8b160512afbf7c8dfbaa17) · [优化前数据](benchmarks/lite-baseline.json) · [v1.0 发布时数据](benchmarks/lite-swiftshader.json)

| 场景 | 优化前 FPS | 发布版 FPS | 优化前 P95 | 发布版 P95 |
| --- | ---: | ---: | ---: | ---: |
| 首页首次滚动 | 15.81 | 52.22 | 200.0 ms | 33.3 ms |
| 首页重复滚动 | 23.25 | 51.55 | 100.1 ms | 33.4 ms |
| 拆解首次滚动 | 24.96 | 52.44 | 83.3 ms | 33.3 ms |
| 拆解重复滚动 | 26.71 | 52.89 | 66.7 ms | 33.3 ms |

Lite 将灯光渐变与地面细线烘焙为背景，在贴合产品的 Canvas 区域内绘制已解码的 `ImageBitmap`，并用局部 SVG 跟随当前零件。首次进入拆解约为 52.4 FPS，P95 仍高于 60 Hz 的 16.7 ms 刷新周期，部分帧会错过一次刷新。[Lite 序列绘制](src/viewer/Film.tsx) · [背景生成](tools/bake-surfaces.mjs)

为确认屏幕上实际画出了模型，脚本把浏览器最终截图与相应 WebP 源帧的金属表面采样点逐一比较。五个拆解阶段的匹配率均超过 98%，另一次扫过 98% 拆解行程时实际观察到 49 个不同画面及全部五个标签。[像素核对实现](tools/check-plate.mjs)
