export const previewHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>MTR LCD Preview</title>
<style>
  :root { color-scheme: dark; }
  body {
    margin: 0;
    background: #111;
    color: #fff;
    font-family: "Microsoft YaHei", "PingFang SC", Arial, sans-serif;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 24px;
    gap: 16px;
  }
  h1 { font-size: 18px; margin: 0; font-weight: 600; }
  .stage {
    background: #000;
    border: 2px solid #333;
    border-radius: 10px;
    padding: 12px;
    box-shadow: 0 12px 40px rgba(0,0,0,0.6);
  }
  canvas {
    display: block;
    width: 1024px;
    height: 256px;
    background: #fff;
    border-radius: 4px;
  }
  .controls {
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
    justify-content: center;
  }
  button {
    background: #2d2d2d;
    color: #fff;
    border: 1px solid #555;
    border-radius: 6px;
    padding: 6px 14px;
    cursor: pointer;
  }
  button:hover { background: #3d3d3d; }
  input[type="range"] { width: 320px; }
  .info { font-size: 13px; color: #aaa; }
</style>
</head>
<body>
  <h1 id="title">MTR LCD Preview</h1>
  <div class="stage">
    <canvas id="canvas" width="1024" height="256"></canvas>
  </div>
  <div class="controls">
    <button id="playBtn">暂停</button>
    <button id="restartBtn">重头播放</button>
    <input id="slider" type="range" min="0" max="0" value="0" />
    <span id="info" class="info"></span>
  </div>
<script>
(async function () {
  const res = await fetch('./playback.json')
  const config = await res.json()

  document.getElementById('title').textContent =
    (config.name || 'MTR LCD') + ' - Preview'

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

  let frame = 0
  let playing = true

  function findSheet(globalFrame) {
    const idx = config.sheets.findIndex(
      (s) => globalFrame >= s.startFrame && globalFrame < s.startFrame + s.frameCount
    )
    if (idx < 0) return null
    return { sheet: config.sheets[idx], image: images[idx] }
  }

  function drawFrame(globalFrame) {
    const found = findSheet(globalFrame)
    if (!found) return
    const { sheet, image } = found
    const localFrame = globalFrame - sheet.startFrame
    const col = localFrame % sheet.columns
    const row = Math.floor(localFrame / sheet.columns)

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(
      image,
      col * config.frameWidth,
      row * config.frameHeight,
      config.frameWidth,
      config.frameHeight,
      0,
      0,
      config.frameWidth,
      config.frameHeight
    )

    document.getElementById('info').textContent =
      '帧 ' + (globalFrame + 1) + '/' + config.totalFrames +
      ' | FPS ' + config.fps +
      ' | ' + config.frameWidth + '×' + config.frameHeight
    slider.value = String(globalFrame)
  }

  let last = performance.now()
  let acc = 0

  function loop(now) {
    const dt = now - last
    last = now
    if (playing) {
      acc += dt
      const frameTime = 1000 / config.fps
      while (acc >= frameTime) {
        acc -= frameTime
        frame = (frame + 1) % config.totalFrames
      }
      drawFrame(frame)
    }
    requestAnimationFrame(loop)
  }

  document.getElementById('playBtn').onclick = () => {
    playing = !playing
    document.getElementById('playBtn').textContent = playing ? '暂停' : '播放'
  }

  document.getElementById('restartBtn').onclick = () => {
    frame = 0
    acc = 0
    drawFrame(0)
  }

  slider.oninput = () => {
    frame = Number(slider.value) || 0
    acc = 0
    drawFrame(frame)
  }

  drawFrame(0)
  requestAnimationFrame(loop)
})().catch((err) => {
  document.body.innerHTML += '<pre style="color:#ff6b6b;padding:20px">' + err.stack + '</pre>'
})
</script>
</body>
</html>`