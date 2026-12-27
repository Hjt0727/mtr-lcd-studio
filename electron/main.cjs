const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const path = require('path')
const fs = require('fs')

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    backgroundColor: '#1a1a1a',
    icon: path.join(__dirname, '../build/icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  const devUrl = process.env.VITE_DEV_SERVER_URL
  if (devUrl) {
    win.loadURL(devUrl)
    win.webContents.openDevTools({ mode: 'detach' })
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

// 选择导出文件夹
ipcMain.handle('select-export-folder', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: '选择导出文件夹',
    properties: ['openDirectory', 'createDirectory']
  })
  if (canceled || filePaths.length === 0) return { success: false, canceled: true }
  return { success: true, folderPath: filePaths[0] }
})

// 选择本地 Logo 图片
ipcMain.handle('select-logo-image', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: '选择 Logo 图片 (PNG)',
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'svg', 'webp'] }],
    properties: ['openFile']
  })
  if (canceled || filePaths.length === 0) return { success: false, canceled: true }
  try {
    const filePath = filePaths[0]
    const ext = path.extname(filePath).toLowerCase().replace('.', '') || 'png'
    const mime = ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`
    const base64 = fs.readFileSync(filePath).toString('base64')
    return { success: true, dataUrl: `data:${mime};base64,${base64}` }
  } catch (error) {
    return { success: false, error: error.message }
  }
})

// 保存图片到路径
ipcMain.handle('save-image-to-path', async (event, { base64Data, fileName, folderPath }) => {
  try {
    if (!fs.existsSync(folderPath)) fs.mkdirSync(folderPath, { recursive: true })
    const filePath = path.join(folderPath, fileName)
    const base64Image = base64Data.replace(/^data:image\/png;base64,/, "")
    fs.writeFileSync(filePath, base64Image, 'base64')
    return { success: true, filePath }
  } catch (error) {
    return { success: false, error: error.message }
  }
})

// 保存文本到路径
ipcMain.handle('save-text-to-path', async (event, { content, fileName, folderPath }) => {
  try {
    if (!fs.existsSync(folderPath)) fs.mkdirSync(folderPath, { recursive: true })
    const filePath = path.join(folderPath, fileName)
    fs.writeFileSync(filePath, content, 'utf-8')
    return { success: true, filePath }
  } catch (error) {
    return { success: false, error: error.message }
  }
})

// 导出前清空旧文件
ipcMain.handle('clear-export-folder', async (event, { folderPath }) => {
  try {
    if (!folderPath || !fs.existsSync(folderPath)) return { success: true }
    const files = fs.readdirSync(folderPath)
    for (const file of files) {
      const isSprite = /^sprite_sheet_\d+\.png$/i.test(file)
      const isPlayback = file.toLowerCase() === 'playback.json'
      const isFrame = /^frame_\d+\.png$/i.test(file)
      const isPreview = file.toLowerCase() === 'preview.html'
      if (isSprite || isPlayback || isFrame || isPreview) {
        fs.unlinkSync(path.join(folderPath, file))
      }
    }
    return { success: true }
  } catch (error) {
    return { success: false, error: error.message }
  }
})

// 导出后整理资源包 + preview.html + mtr_convert
ipcMain.handle('organize-export-folder', async (event, { folderPath }) => {
  try {
    if (!folderPath || !fs.existsSync(folderPath)) {
      return { success: false, error: '导出目录不存在' }
    }

    const files = fs.readdirSync(folderPath)
    const spriteFiles = files.filter((f) => /^sprite_sheet_\d+\.png$/i.test(f))
    const playbackPath = path.join(folderPath, 'playback.json')
    if (spriteFiles.length === 0 || !fs.existsSync(playbackPath)) {
      return { success: false, error: '没有找到精灵图或 playback.json' }
    }

    const packDir = path.join(folderPath, 'mtr_pack')
    const texturesDir = path.join(packDir, 'textures')
    fs.mkdirSync(texturesDir, { recursive: true })

    for (const f of spriteFiles) {
      fs.copyFileSync(path.join(folderPath, f), path.join(texturesDir, f))
    }

    const playbackText = fs.readFileSync(playbackPath, 'utf-8')
    fs.writeFileSync(path.join(packDir, 'playback.json'), playbackText, 'utf-8')

    let playback = {}
    try { playback = JSON.parse(playbackText) } catch (e) {}

    const packInfo = {
      name: playback.name || 'MTR LCD',
      fps: playback.fps || 10,
      frameWidth: playback.frameWidth || 1024,
      frameHeight: playback.frameHeight || 256,
      totalFrames: playback.totalFrames || 0,
      totalDuration: playback.totalDuration || 0,
      sheets: playback.sheets || [],
      generatedAt: playback.generatedAt || new Date().toISOString()
    }

    fs.writeFileSync(
      path.join(packDir, 'pack_info.json'),
      JSON.stringify(packInfo, null, 2),
      'utf-8'
    )

    const previewHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>MTR LCD Preview</title>
<style>
  :root { color-scheme: dark; }
  body { margin:0; background:#111; color:#fff; font-family:"Microsoft YaHei","PingFang SC",Arial,sans-serif; display:flex; flex-direction:column; align-items:center; padding:24px; gap:16px; }
  h1 { font-size:18px; margin:0; font-weight:600; }
  .stage { background:#000; border:2px solid #333; border-radius:10px; padding:12px; box-shadow:0 12px 40px rgba(0,0,0,.6); }
  canvas { display:block; width:1024px; height:256px; background:#fff; border-radius:4px; }
  .controls { display:flex; gap:12px; align-items:center; flex-wrap:wrap; justify-content:center; }
  button { background:#2d2d2d; color:#fff; border:1px solid #555; border-radius:6px; padding:6px 14px; cursor:pointer; }
  button:hover { background:#3d3d3d; }
  input[type="range"] { width:320px; }
  .info { font-size:13px; color:#aaa; }
</style>
</head>
<body>
  <h1 id="title">MTR LCD Preview</h1>
  <div class="stage"><canvas id="canvas" width="1024" height="256"></canvas></div>
  <div class="controls">
    <button id="playBtn">暂停</button>
    <button id="restartBtn">重头播放</button>
    <input id="slider" type="range" min="0" max="0" value="0" />
    <span id="info" class="info"></span>
  </div>
<script>
(async function () {
  const config = await (await fetch('./playback.json')).json()
  document.getElementById('title').textContent = (config.name || 'MTR LCD') + ' - Preview'
  const images = []
  for (const s of config.sheets) {
    const img = new Image()
    img.src = './' + s.file
    await img.decode()
    images.push(img)
  }
  const canvas = document.getElementById('canvas')
  canvas.width = config.frameWidth
  canvas.height = config.frameHeight
  const ctx = canvas.getContext('2d')
  const slider = document.getElementById('slider')
  slider.max = String(Math.max(0, config.totalFrames - 1))
  let frame = 0, playing = true
  function findSheet(f) {
    const idx = config.sheets.findIndex(s => f >= s.startFrame && f < s.startFrame + s.frameCount)
    return idx < 0 ? null : { sheet: config.sheets[idx], image: images[idx] }
  }
  function drawFrame(f) {
    const found = findSheet(f); if (!found) return
    const { sheet, image } = found
    const local = f - sheet.startFrame
    const col = local % sheet.columns, row = Math.floor(local / sheet.columns)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, col * config.frameWidth, row * config.frameHeight, config.frameWidth, config.frameHeight, 0, 0, config.frameWidth, config.frameHeight)
    document.getElementById('info').textContent = '帧 ' + (f + 1) + '/' + config.totalFrames + ' | FPS ' + config.fps + ' | ' + config.frameWidth + '×' + config.frameHeight
    slider.value = String(f)
  }
  let last = performance.now(), acc = 0
  function loop(now) {
    const dt = now - last; last = now
    if (playing) {
      acc += dt; const ft = 1000 / config.fps
      while (acc >= ft) { acc -= ft; frame = (frame + 1) % config.totalFrames }
      drawFrame(frame)
    }
    requestAnimationFrame(loop)
  }
  document.getElementById('playBtn').onclick = () => { playing = !playing; document.getElementById('playBtn').textContent = playing ? '暂停' : '播放' }
  document.getElementById('restartBtn').onclick = () => { frame = 0; acc = 0; drawFrame(0) }
  slider.oninput = () => { frame = Number(slider.value) || 0; acc = 0; drawFrame(frame) }
  drawFrame(0); requestAnimationFrame(loop)
})().catch(err => { document.body.innerHTML += '<pre style="color:#ff6b6b;padding:20px">' + err.stack + '</pre>' })
</script>
</body>
</html>`

    fs.writeFileSync(path.join(folderPath, 'preview.html'), previewHtml, 'utf-8')
    fs.writeFileSync(path.join(packDir, 'preview.html'), previewHtml, 'utf-8')

    const readme = `MTR LCD Studio 导出资源包
========================================

线路名称: ${packInfo.name}
导出帧率: ${packInfo.fps} FPS
单帧尺寸: ${packInfo.frameWidth} x ${packInfo.frameHeight}
总帧数: ${packInfo.totalFrames}
总时长: ${packInfo.totalDuration} 秒
生成时间: ${packInfo.generatedAt}

目录说明:
- textures/        精灵图图片（sprite_sheet_*.png）
- playback.json    播放配置（帧率、帧尺寸、每张图帧数与切帧信息）
- pack_info.json   简要资源包元信息
- preview.html     本地网页预览器（同目录起本地服务后打开）

使用方法:
1. 预览：在导出目录运行 npx serve .，然后浏览器打开 /preview.html。
2. 资源包：将 textures/ 中的图片与 playback.json 放入资源包对应位置。
3. 按 playback.json 中的 fps、frameWidth、frameHeight、sheets 切帧播放。

注意:
- 精灵图每帧已包含屏幕边框，宽高以 playback.json 为准。
- 如重新导出，请以最新的 playback.json 为准。
`
    fs.writeFileSync(path.join(packDir, 'README.txt'), readme, 'utf-8')
    fs.writeFileSync(path.join(folderPath, 'README.txt'), readme, 'utf-8')

    // ====== mtr_convert：JCM Scripted PIDS 转换目录 ======
    const safeName = packInfo.name.replace(/[^a-zA-Z0-9_\u4e00-\u9fa5]/g, '_')
    const convertDir = path.join(folderPath, 'mtr_convert')
    const convertAssetsDir = path.join(convertDir, 'assets', 'jsblock')
    const convertTexturesDir = path.join(convertAssetsDir, 'textures', 'pids', safeName)
    const convertScriptsDir = path.join(convertAssetsDir, 'scripts')
    fs.mkdirSync(convertTexturesDir, { recursive: true })
    fs.mkdirSync(convertScriptsDir, { recursive: true })

    for (const f of spriteFiles) {
      fs.copyFileSync(path.join(folderPath, f), path.join(convertTexturesDir, f))
    }

    const scriptContent = `// Auto-generated by MTR LCD Studio
// JCM Scripted PIDS renderer for sprite sheet playback

var CONFIG = ${JSON.stringify({
  fps: packInfo.fps,
  frameWidth: packInfo.frameWidth,
  frameHeight: packInfo.frameHeight,
  totalFrames: packInfo.totalFrames,
  sheets: packInfo.sheets
}, null, 2)};

var images = [];
var startTime = -1;

function init() {
  for (var i = 0; i < CONFIG.sheets.length; i++) {
    var s = CONFIG.sheets[i];
    var img = Resources.readBufferedImage("jsblock:textures/pids/${safeName}/" + s.file);
    images.push(img);
  }
}

function render(ctx, width, height) {
  if (images.length === 0) init();
  if (startTime < 0) startTime = Date.now();

  var elapsed = (Date.now() - startTime) / 1000;
  var frame = Math.floor(elapsed * CONFIG.fps) % CONFIG.totalFrames;

  var sheetIdx = 0;
  for (var i = 0; i < CONFIG.sheets.length; i++) {
    var s = CONFIG.sheets[i];
    if (frame >= s.startFrame && frame < s.startFrame + s.frameCount) {
      sheetIdx = i;
      break;
    }
  }

  var sheet = CONFIG.sheets[sheetIdx];
  var img = images[sheetIdx];
  var localFrame = frame - sheet.startFrame;
  var col = localFrame % sheet.columns;
  var row = Math.floor(localFrame / sheet.columns);

  var sx = col * CONFIG.frameWidth;
  var sy = row * CONFIG.frameHeight;

  ctx.drawImage(img, sx, sy, CONFIG.frameWidth, CONFIG.frameHeight, 0, 0, width, height);
}
`
    fs.writeFileSync(path.join(convertScriptsDir, 'sprite_to_pids.js'), scriptContent, 'utf-8')

    const customResources = {
      pids_images: [],
      pids_script: [
        {
          id: "mtr_lcd_" + safeName,
          name: packInfo.name + " LCD",
          script: "jsblock:scripts/sprite_to_pids.js"
        }
      ]
    }
    fs.writeFileSync(
      path.join(convertAssetsDir, 'joban_custom_resources.json'),
      JSON.stringify(customResources, null, 2),
      'utf-8'
    )

    const convertReadme = `MTR JCM Scripted PIDS 转换结果
========================================

本目录由 MTR LCD Studio 自动生成，用于将精灵图转换为 JCM Scripted PIDS。

目录结构:
- assets/jsblock/textures/pids/${safeName}/  : 精灵图图片
- assets/jsblock/scripts/sprite_to_pids.js   : JCM 渲染脚本
- assets/jsblock/joban_custom_resources.json : 预设注册（参考）

使用方法:
1. 将 mtr_convert/assets 合并到你的 Minecraft 资源包中。
2. 在游戏中放置 JCM PIDS 方块，右键打开配置界面。
3. 在“自定义 PIDS 格式”中选择“${packInfo.name} LCD”。
4. 若脚本未生效，请确认 JCM 版本支持 Scripted PIDS。

注意:
- 不同 JCM 版本脚本 API 可能有差异，请参考 JCM 官方文档调整。
- 精灵图每帧尺寸: ${packInfo.frameWidth}x${packInfo.frameHeight}
- 帧率: ${packInfo.fps} FPS
`
    fs.writeFileSync(path.join(convertDir, 'README.txt'), convertReadme, 'utf-8')

    return { success: true, packDir }
  } catch (error) {
    return { success: false, error: error.message }
  }
})

// 工程读写
ipcMain.handle('save-project', async (event, projectData) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: '保存工程',
    defaultPath: 'my_line.mtr-lcd',
    filters: [{ name: 'MTR LCD Project', extensions: ['mtr-lcd'] }]
  })
  if (canceled || !filePath) return { success: false, canceled: true }
  try {
    fs.writeFileSync(filePath, JSON.stringify(projectData, null, 2), 'utf-8')
    return { success: true, filePath }
  } catch (error) {
    return { success: false, error: error.message }
  }
})

ipcMain.handle('open-project', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: '打开工程',
    filters: [{ name: 'MTR LCD Project', extensions: ['mtr-lcd', 'json'] }],
    properties: ['openFile']
  })
  if (canceled || filePaths.length === 0) return { success: false, canceled: true }
  try {
    const data = fs.readFileSync(filePaths[0], 'utf-8')
    return { success: true, data: JSON.parse(data) }
  } catch (error) {
    return { success: false, error: error.message }
  }
})

app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})