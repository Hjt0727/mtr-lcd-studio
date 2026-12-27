# MTR LCD Studio

面向 Minecraft MTR（Minecraft Transit Railway）建造者的地铁 LCD / PIDS 制作工具。

## 功能

- 深铁/大地铁风格 1024×256 LCD 预览
- 线路、站点、换乘站、多换乘线路编辑
- 支持多条线路项目管理（单个 `.mtr-lcd` 工程）
- 自定义系统名、线路名、线路色、Logo 文字或 PNG 图片
- 运行模拟：停站、区间行驶、黄色方向箭头、到站整段平移
- 保存 / 读取 `.mtr-lcd` 工程
- 导出 PNG 序列帧
- 导出精灵图（Sprite Sheet）+ `playback.json`
- 自动整理 `mtr_pack/` 资源包目录与 `README.txt`、`pack_info.json`
- 生成 `preview.html` 本地网页预览器
- 生成 `mtr_convert/` JCM Scripted PIDS 转换目录（脚本 + 资源注册 + 说明）
- Windows portable / NSIS 安装包分发

## 开发运行

环境：Node.js 20+（本项目在 Node 24 下开发）

```bash
npm install
npm run electron:dev