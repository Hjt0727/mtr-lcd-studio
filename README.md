# MTR LCD Studio

面向 Minecraft MTR（Minecraft Transit Railway）建造者的地铁 LCD / PIDS 动态导视屏制作工具。

不用再手动拼几百张序列帧贴图，在可视化界面里编辑线路、站点、换乘与 Logo，一键模拟运行并导出序列帧，同时自动生成 `mtr_convert/` 可直接导入 Minecraft 的 JCM Scripted PIDS 资源包。

[![Release](https://img.shields.io/github/v/release/Hjt0727/mtr-lcd-studio)](https://github.com/Hjt0727/mtr-lcd-studio/releases)
[![License](https://img.shields.io/github/license/Hjt0727/mtr-lcd-studio)](LICENSE)

---

## 功能

- **深铁 / 大地铁风格 LCD 预览**：1024×256 固定画布，左右分栏，实时更新
- **多线路项目管理**：单个 `.mtr-lcd` 工程可保存多条线路，随时新增 / 切换 / 删除
- **线路与站点编辑**：点击 LCD 中的站点即可修改中英文站名、换乘信息
- **多换乘线路**：每个换乘站可添加多条换乘线，单独设置名称与颜色
- **系统与 Logo 自定义**：系统中英文名、线路中英文名、线路色、文字 Logo 或本地 PNG Logo
- **运行模拟**：停站、站间行驶、黄色方向箭头、到站整段平移、下一站 / 终点站胶囊
- **保存 / 读取工程**：`.mtr-lcd` 文件，兼容旧版单线路工程
- **PNG 序列帧导出**：自定义 FPS、时长、停靠时长、行驶时长
- **自动生成 JCM 资源包**：`mtr_convert/` 自带 `pack.mcmeta`、`frames/`、脚本与 `joban_custom_resources.json`，复制到 `resourcepacks` 即可在游戏中使用
- **本地网页预览器**：自动生成 `preview.html`，支持播放 / 暂停 / 拖动进度
- **Windows 分发**：portable 免安装版 + NSIS 安装版

---

## 下载

前往 [Releases](https://github.com/Hjt0727/mtr-lcd-studio/releases) 下载：

- `MTR-LCD-Studio-<version>-portable.exe`：免安装，双击运行
- `MTR-LCD-Studio-<version>-Setup.exe`：安装版，带开始菜单 / 桌面快捷方式

> 当前未配置代码签名，Windows 首次运行可能提示 SmartScreen，选择“仍要运行”即可。

---

## 使用流程

1. 启动程序，默认载入示例线路。
2. 右侧 **线路管理** 可新增 / 切换 / 删除线路。
3. 在 **全局设置** 中修改系统名、线路名、线路色、Logo。
4. 点击 LCD 中任意站点，在 **站点属性** 修改站名、开启换乘、添加多条换乘线路。
5. 点击顶部 **开始运行** 预览动画，**重置** 回到起点。
6. 点击 **保存工程** 保存 `.mtr-lcd`，之后可继续编辑。
7. 点击 **导出序列帧**，设置 FPS、时长、停靠 / 行驶秒数、导出目录。
8. 导出完成后，目录内会自动生成：
   - `frame_0000.png` ... 序列帧
   - `preview.html`
   - `mtr_pack/`
   - `mtr_convert/`（可直接导入 Minecraft）

---

## 在 Minecraft 中使用（JCM Scripted PIDS）

### 环境要求

- Minecraft **1.18.2** + Fabric
- **MTR 4.0.5**
- **JCM 2.3.0 或以上**

### 导入步骤

1. 在工具中导出序列帧，得到 `mtr_convert/` 文件夹。
2. 把整个 `mtr_convert` 文件夹复制到：
   ```
   .minecraft/resourcepacks/
   ```
3. 进入游戏 → 选项 → 资源包，启用 `mtr_convert`。
4. 放置 JCM 的 PIDS 方块，右键打开配置界面。
5. 在预设列表中选择 **线路 LCD**。
6. PIDS 就会按你导出的帧率播放动画。

### `mtr_convert/` 目录结构

```text
mtr_convert/
├── pack.mcmeta
├── README.txt
└── assets/
    └── jsblock/
        ├── joban_custom_resources.json
        ├── scripts/
        │   └── sprite_to_pids.js
        └── textures/
            └── pids/
                └── line1/
                    └── frames/
                        ├── frame_0000.png
                        ├── frame_0001.png
                        └── ...
```

### 注意事项

- Minecraft 资源路径只能包含 `a-z`、`0-9`、`/`、`.`、`_`、`-`，不能包含中文目录名。
- 当前导出固定使用 `line1` 作为纹理目录名；多条线路同时导出到同一目录会互相覆盖，建议每条线路单独导出到不同文件夹。
- 脚本按帧切换纹理，不使用精灵图 UV 切帧（在 JCM 2.3.0 + 1.18.2 + 老显卡上 uv 可能不生效）。
- 如 JCM 报 `FileNotFoundException` 或脚本异常，请确认资源包已启用、路径为纯 ASCII、帧数 `TOTAL` 与实际 `frame_*.png` 数量一致。

---

## 本地预览

在导出目录执行：

```bash
npx serve .
```

浏览器打开：

```text
http://localhost:3000/preview.html
```

> 不要直接用 `file://` 双击打开 `preview.html`，浏览器会拦截 `fetch`。

---

## 开发与运行

环境：Node.js 20+（项目在 Node 24 下开发）

```bash
npm install
npm run electron:dev
```

### 打包 Windows

```cmd
set ELECTRON_BUILDER_BINARIES_MIRROR=https://registry.npmmirror.com/-/binary/electron-builder-binaries/
npm run electron:build
```

产物输出到 `release/`：

- `MTR-LCD-Studio-<version>-portable.exe`
- `MTR-LCD-Studio-<version>-Setup.exe`

---

## 项目结构

```text
mtr-lcd-studio/
├── build/
│   └── icon.ico
├── electron/
│   ├── main.cjs
│   └── preload.js
├── src/
│   ├── components/
│   │   ├── LcdCanvas.tsx
│   │   ├── LcdCanvas.css
│   │   ├── StationBar.tsx
│   │   └── StationBar.css
│   ├── data/
│   │   ├── types.ts
│   │   └── sampleLine.ts
│   ├── utils/
│   │   └── exporter.ts
│   ├── App.tsx
│   ├── App.css
│   ├── main.tsx
│   ├── index.css
│   └── vite-env.d.ts
├── package.json
├── vite.config.ts
└── README.md
```

---

## 常见问题

### 导出后 `mtr_convert` 放进游戏不显示预设？

检查游戏版本、MTR 与 JCM 版本是否匹配（MTR 4.0.5 + JCM 2.3.0+），资源包是否启用，`assets/jsblock/joban_custom_resources.json` 是否存在，纹理路径是否纯 ASCII。

### PIDS 显示黑屏或感叹号？

查看 `latest.log` 里 `[MTR Scripting via JCM]` 的报错。常见原因是纹理路径含中文、帧数 `TOTAL` 与实际帧数不一致、或纹理尺寸超出显卡支持范围。

### 为什么不用精灵图 + UV 切帧？

在 JCM 2.3.0 + 1.18.2 + 老显卡（如 GeForce 210）环境下，`Texture.uv()` 切帧不生效，会整张平铺。逐帧切换纹理是实测可用的方案。

### 打包时下载超时？

在同一个 CMD 窗口先执行：

```cmd
set ELECTRON_BUILDER_BINARIES_MIRROR=https://registry.npmmirror.com/-/binary/electron-builder-binaries/
```

再执行 `npm run electron:build`。

---

## 免责声明

本项目为 Minecraft 社区工具，与 Mojang、MTR、JCM 官方无隶属关系。游戏内贴图与资源包使用请遵守对应平台和模组的许可与规范。

## License

MIT
