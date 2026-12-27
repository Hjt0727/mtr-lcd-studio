# MTR LCD Studio

面向 Minecraft MTR（Minecraft Transit Railway）建造者的地铁 LCD / PIDS 动态导视屏制作工具。

不用再手动拼几百张序列帧贴图，在可视化界面里编辑线路、站点、换乘与 Logo，一键模拟运行并导出精灵图 + `playback.json`，同时自动生成资源包目录、本地网页预览器和 JCM Scripted PIDS 转换参考。

[![Release](https://img.shields.io/github/v/release/Hjt0727/mtr-lcd-studio)](https://github.com/Hjt0727/mtr-lcd-studio/releases)
[![License](https://img.shields.io/github/license/Hjt0727/mtr-lcd-studio)](LICENSE)

---

## 界面预览

> 可替换为仓库内截图路径，例如 `docs/screenshot-main.png`

![主界面](docs/screenshot-main.png)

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
- **精灵图导出**：Sprite Sheet + `playback.json`，自动分片、自动清理旧文件
- **资源包整理**：自动生成 `mtr_pack/`、`README.txt`、`pack_info.json`
- **本地网页预览器**：自动生成 `preview.html`，支持播放 / 暂停 / 拖动进度
- **JCM 转换参考**：自动生成 `mtr_convert/`，包含纹理、渲染脚本与资源注册参考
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
7. 点击 **导出序列帧**，选择导出模式、FPS、时长、停靠 / 行驶秒数、每行帧数、导出目录。
8. 导出完成后，目录内会自动生成精灵图、`playback.json`、`preview.html`、`mtr_pack/`、`mtr_convert/`、`README.txt`。

---

## 导出目录结构

```text
导出目录/
├── sprite_sheet_1.png
├── sprite_sheet_2.png
├── playback.json
├── preview.html
├── README.txt
├── mtr_pack/
│   ├── textures/
│   │   ├── sprite_sheet_1.png
│   │   └── ...
│   ├── playback.json
│   ├── pack_info.json
│   ├── preview.html
│   └── README.txt
└── mtr_convert/
    ├── assets/
    │   └── jsblock/
    │       ├── textures/pids/<线路名>/...
    │       ├── scripts/sprite_to_pids.js
    │       └── joban_custom_resources.json
    └── README.txt
```

### 本地预览

在导出目录执行：

```bash
npx serve .
```

浏览器打开：

```text
http://localhost:3000/preview.html
```

> 不要直接用 `file://` 双击打开 `preview.html`，浏览器会拦截 `fetch('./playback.json')`。

---

## playback.json 字段说明

```json
{
  "name": "1号线",
  "fps": 10,
  "loop": true,
  "frameWidth": 1024,
  "frameHeight": 256,
  "totalFrames": 450,
  "totalDuration": 45,
  "columns": 10,
  "travelSeconds": 4,
  "dwellSeconds": 2,
  "generatedAt": "2026-12-26T09:06:04.134Z",
  "sheets": [
    {
      "file": "sprite_sheet_1.png",
      "startFrame": 0,
      "frameCount": 320,
      "columns": 10,
      "rows": 32
    }
  ]
}
```

| 字段 | 说明 |
|---|---|
| `name` | 线路名称 |
| `fps` | 播放帧率 |
| `loop` | 是否循环 |
| `frameWidth` / `frameHeight` | 单帧像素尺寸（含屏幕边框） |
| `totalFrames` / `totalDuration` | 总帧数 / 总时长（秒） |
| `columns` | 每张精灵图列数 |
| `travelSeconds` / `dwellSeconds` | 站间行驶 / 停靠时长 |
| `sheets` | 每张精灵图的文件名、起始帧、帧数、列数、行数 |

---

## JCM Scripted PIDS 转换参考

导出目录中的 `mtr_convert/` 包含：

- 复制后的精灵图纹理
- `sprite_to_pids.js` 渲染脚本（按 `playback.json` 切帧绘制）
- `joban_custom_resources.json` 预设注册参考
- `README.txt` 使用说明

> 不同 JCM 版本脚本 API 可能有差异，需要根据实际使用的 JCM 版本调整脚本与资源注册。当前内容为转换参考，不保证所有版本开箱即用。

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

### 技术栈

- Electron 45
- React 19 + TypeScript
- Vite 8
- html2canvas
- electron-builder 26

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

### 为什么 `preview.html` 打开报 `Failed to fetch`？

浏览器在 `file://` 下禁止 `fetch` 本地 JSON。请在导出目录执行 `npx serve .`，访问 `http://localhost:3000/preview.html`。

### 导出动画为什么后面很多重复帧？

导出时间按“停靠 + 行驶”周期计算。若线路只有 2 站且导出时长很长，剩余时间会停在终点。建议导出时长 ≈ `(站数 - 1) × (停靠 + 行驶) + 1`。

### 打包时下载超时怎么办？

在同一个 CMD 窗口先执行：

```cmd
set ELECTRON_BUILDER_BINARIES_MIRROR=https://registry.npmmirror.com/-/binary/electron-builder-binaries/
```

再执行 `npm run electron:build`。

### 为什么图标没变？

确认 `build/icon.ico` 存在，`package.json` 中 `build.win.icon` 和 `electron/main.cjs` 的 `BrowserWindow.icon` 都指向它，重新打包即可。

---

## 免责声明

本项目为 Minecraft 社区工具，与 Mojang、MTR、JCM 官方无隶属关系。游戏内贴图与资源包使用请遵守对应平台和模组的许可与规范。

## License

MIT
