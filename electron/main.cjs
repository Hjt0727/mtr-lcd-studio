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

ipcMain.handle('select-export-folder', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: '选择导出文件夹',
    properties: ['openDirectory', 'createDirectory']
  })
  if (canceled || filePaths.length === 0) return { success: false, canceled: true }
  return { success: true, folderPath: filePaths[0] }
})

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

ipcMain.handle('organize-export-folder', async (event, { folderPath }) => {
  try {
    if (!folderPath || !fs.existsSync(folderPath)) {
      return { success: false, error: '导出目录不存在' }
    }

    const files = fs.readdirSync(folderPath)
    const frameFiles = files.filter((f) => /^frame_\d+\.png$/i.test(f)).sort()
    if (frameFiles.length === 0) {
      return { success: false, error: '没有找到序列帧 frame_*.png' }
    }

    const frameW = 1024
    const frameH = 256
    const totalFrames = frameFiles.length

    const packDir = path.join(folderPath, 'mtr_pack')
    const texturesDir = path.join(packDir, 'textures')
    fs.mkdirSync(texturesDir, { recursive: true })
    for (const f of frameFiles) {
      fs.copyFileSync(path.join(folderPath, f), path.join(texturesDir, f))
    }

    const packInfo = {
      name: 'MTR LCD',
      fps: 10,
      frameWidth: frameW,
      frameHeight: frameH,
      totalFrames,
      totalDuration: totalFrames / 10,
      generatedAt: new Date().toISOString()
    }
    fs.writeFileSync(path.join(packDir, 'pack_info.json'), JSON.stringify(packInfo, null, 2), 'utf-8')

    const previewHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>MTR LCD Preview</title>
<style>
  body { margin:0; background:#111; color:#fff; font-family:sans-serif; display:flex; flex-direction:column; align-items:center; padding:24px; gap:16px; }
  canvas { display:block; width:1024px; height:256px; background:#fff; border-radius:4px; }
  .controls { display:flex; gap:12px; align-items:center; }
  button { background:#2d2d2d; color:#fff; border:1px solid #555; border-radius:6px; padding:6px 14px; cursor:pointer; }
  input[type="range"] { width:320px; }
</style>
</head>
<body>
  <h1 id="title">MTR LCD Preview</h1>
  <canvas id="canvas" width="${frameW}" height="${frameH}"></canvas>
  <div class="controls">
    <button id="playBtn">暂停</button>
    <input id="slider" type="range" min="0" max="${totalFrames - 1}" value="0" />
    <span id="info"></span>
  </div>
<script>
(async function () {
  const images = []
  for (let i = 0; i < ${totalFrames}; i++) {
    const img = new Image()
    img.src = './frame_' + String(i).padStart(4, '0') + '.png'
    await img.decode()
    images.push(img)
  }
  const canvas = document.getElementById('canvas')
  const ctx = canvas.getContext('2d')
  const slider = document.getElementById('slider')
  let frame = 0, playing = true
  function draw(f) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(images[f], 0, 0, canvas.width, canvas.height)
    document.getElementById('info').textContent = '帧 ' + (f + 1) + '/' + images.length
    slider.value = String(f)
  }
  let last = performance.now(), acc = 0
  function loop(now) {
    const dt = now - last; last = now
    if (playing) {
      acc += dt
      const ft = 1000 / ${packInfo.fps}
      while (acc >= ft) { acc -= ft; frame = (frame + 1) % images.length }
      draw(frame)
    }
    requestAnimationFrame(loop)
  }
  document.getElementById('playBtn').onclick = () => { playing = !playing; document.getElementById('playBtn').textContent = playing ? '暂停' : '播放' }
  slider.oninput = () => { frame = Number(slider.value) || 0; acc = 0; draw(frame) }
  draw(0); requestAnimationFrame(loop)
})().catch(err => { document.body.innerHTML += '<pre style="color:#ff6b6b;padding:20px">' + err.stack + '</pre>' })
</script>
</body>
</html>`

    fs.writeFileSync(path.join(folderPath, 'preview.html'), previewHtml, 'utf-8')
    fs.writeFileSync(path.join(packDir, 'preview.html'), previewHtml, 'utf-8')

    // mtr_convert：直接可用的资源包
    const safeAscii = 'line1'
    const convertDir = path.join(folderPath, 'mtr_convert')
    const convertAssetsDir = path.join(convertDir, 'assets', 'jsblock')
    const framesDir = path.join(convertAssetsDir, 'textures', 'pids', safeAscii, 'frames')
    const convertScriptsDir = path.join(convertAssetsDir, 'scripts')
    fs.mkdirSync(framesDir, { recursive: true })
    fs.mkdirSync(convertScriptsDir, { recursive: true })

    for (const f of frameFiles) {
      fs.copyFileSync(path.join(folderPath, f), path.join(framesDir, f))
    }

    // 自动生成 pack.mcmeta，使 mtr_convert 直接成为可识别资源包
    const packMcmeta = {
      pack: {
        pack_format: 8,
        description: "MTR LCD Studio " + (packInfo.name || 'LCD') + " 资源包"
      }
    }
    fs.writeFileSync(
      path.join(convertDir, 'pack.mcmeta'),
      JSON.stringify(packMcmeta, null, 2),
      'utf-8'
    )

    const fps = packInfo.fps
    const total = totalFrames

    const scriptContent = `// Auto-generated by MTR LCD Studio
// JCM 2.x Scripted PIDS renderer (sequence frame mode)

var startTime = -1;
var FPS = ${fps};
var TOTAL = ${total};
var BASE = "jsblock:textures/pids/${safeAscii}/frames/";

function create(ctx, state, pids) {
  startTime = -1;
}

function render(ctx, state, pids) {
  if (startTime < 0) startTime = Date.now();

  var frame = Math.floor((Date.now() - startTime) / 1000 * FPS) % TOTAL;
  var name = BASE + "frame_" + ("0000" + frame).slice(-4) + ".png";

  Texture.create("frame")
    .texture(name)
    .pos(0, 0)
    .size(${frameW}, ${frameH})
    .draw(ctx);
}

function dispose(ctx, state, pids) {
}
`
    fs.writeFileSync(path.join(convertScriptsDir, 'sprite_to_pids.js'), scriptContent, 'utf-8')

    const customResources = {
      pids_images: [
        {
          id: "mtr_lcd_" + safeAscii,
          name: "线路 LCD",
          scriptFiles: ["jsblock:scripts/sprite_to_pids.js"]
        }
      ]
    }
    fs.writeFileSync(
      path.join(convertAssetsDir, 'joban_custom_resources.json'),
      JSON.stringify(customResources, null, 2),
      'utf-8'
    )

    const convertReadme = `MTR JCM Scripted PIDS 转换结果（序列帧版）
========================================

目录结构:
- pack.mcmeta                              资源包描述文件（已自动生成）
- assets/jsblock/textures/pids/${safeAscii}/frames/frame_XXXX.png
- assets/jsblock/scripts/sprite_to_pids.js
- assets/jsblock/joban_custom_resources.json

使用步骤:
1. 把整个 mtr_convert 文件夹复制到 .minecraft/resourcepacks/；
2. 游戏内启用资源包并按 F3 + T；
3. 放置 JCM PIDS 方块，右键选择“线路 LCD”。

注意:
- Minecraft 资源路径只能包含 a-z、0-9、/、.、_、-，不能有中文；
- 当前脚本逐帧切换纹理，不使用 uv 切精灵图。
`
    fs.writeFileSync(path.join(convertDir, 'README.txt'), convertReadme, 'utf-8')

    return { success: true, packDir }
  } catch (error) {
    return { success: false, error: error.message }
  }
})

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