// ===== 模板尺寸（取自参照图，单位：设计 px）=====
const CARD_W = 432.76;
const CARD_H = 668.51;
const SMALL_W = 147.09;
const SMALL_H = 225.39;
const SMALL_X = 18.88;
const SMALL_Y = 18.99;

// 圆角（设计 px）
const CARD_RADIUS = 30;
const SMALL_RADIUS = 14;

// 描边宽度（设计 px，按要求）
const BIG_STROKE = 5;
const SMALL_STROKE = 2;

// 导出/渲染倍率（越高越清晰）
const SCALE = 3;

const canvas = document.getElementById("stage");
canvas.width = Math.round(CARD_W * SCALE);
canvas.height = Math.round(CARD_H * SCALE);
const ctx = canvas.getContext("2d");

// 槽位状态：保存已加载的 Image 与自动算出的描边色
const slots = {
  big: { img: null, color: null },
  small: { img: null, color: null },
};

// ===== 工具函数 =====
function roundRectPath(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// 等比裁剪铺满目标框（cover）
function drawCover(c, img, x, y, w, h) {
  const ir = img.width / img.height;
  const br = w / h;
  let sw, sh, sx, sy;
  if (ir > br) {
    sh = img.height;
    sw = sh * br;
    sx = (img.width - sw) / 2;
    sy = 0;
  } else {
    sw = img.width;
    sh = sw / br;
    sx = 0;
    sy = (img.height - sh) / 2;
  }
  c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

// 根据图片自动取描边色：取平均色并适度加深，保证作为描边有辨识度
function autoStrokeColor(img) {
  const s = 32;
  const off = document.createElement("canvas");
  off.width = s;
  off.height = s;
  const oc = off.getContext("2d", { willReadFrequently: true });
  drawCover(oc, img, 0, 0, s, s);
  const data = oc.getImageData(0, 0, s, s).data;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 10) continue; // 跳过透明像素
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    n++;
  }
  if (!n) return "#888888";
  r = r / n;
  g = g / n;
  b = b / n;
  // 加深 ~22%，让描边比图片主色更沉，作为轮廓更清晰
  const k = 0.78;
  r = Math.round(r * k);
  g = Math.round(g * k);
  b = Math.round(b * k);
  return `rgb(${r}, ${g}, ${b})`;
}

// ===== 渲染整张画布 =====
function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // --- 大图 / 背景卡 ---
  const bigStroke = BIG_STROKE * SCALE;
  // 内缩半个描边，保证外描边不被画布裁掉，且卡片铺满画布
  const bx = bigStroke / 2;
  const by = bigStroke / 2;
  const bw = canvas.width - bigStroke;
  const bh = canvas.height - bigStroke;
  const br = CARD_RADIUS * SCALE;

  if (slots.big.img) {
    ctx.save();
    roundRectPath(ctx, bx, by, bw, bh, br);
    ctx.clip();
    drawCover(ctx, slots.big.img, bx, by, bw, bh);
    ctx.restore();

    roundRectPath(ctx, bx, by, bw, bh, br);
    ctx.lineWidth = bigStroke;
    ctx.strokeStyle = slots.big.color;
    ctx.stroke();
  } else {
    drawPlaceholder(bx, by, bw, bh, br, "大图");
  }

  // --- 小图 ---
  const smallStroke = SMALL_STROKE * SCALE;
  const sx = SMALL_X * SCALE;
  const sy = SMALL_Y * SCALE;
  const sw = SMALL_W * SCALE;
  const sh = SMALL_H * SCALE;
  const sr = SMALL_RADIUS * SCALE;

  if (slots.small.img) {
    ctx.save();
    roundRectPath(ctx, sx, sy, sw, sh, sr);
    ctx.clip();
    drawCover(ctx, slots.small.img, sx, sy, sw, sh);
    ctx.restore();

    roundRectPath(ctx, sx, sy, sw, sh, sr);
    ctx.lineWidth = smallStroke;
    ctx.strokeStyle = slots.small.color;
    ctx.stroke();
  } else {
    drawPlaceholder(sx, sy, sw, sh, sr, "小图");
  }
}

function drawPlaceholder(x, y, w, h, r, label) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fill();
  ctx.setLineDash([8 * SCALE, 6 * SCALE]);
  ctx.lineWidth = 1.5 * SCALE;
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.font = `${16 * SCALE}px -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y + h / 2);
  ctx.restore();
}

// ===== 上传处理 =====
function loadFile(slotName, file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    slots[slotName].img = img;
    slots[slotName].color = autoStrokeColor(img);
    URL.revokeObjectURL(url);
    updateThumb(slotName);
    render();
    updateUI();
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    alert("图片加载失败，请换一张试试");
  };
  img.src = url;
}

function removeSlot(slotName) {
  slots[slotName].img = null;
  slots[slotName].color = null;
  updateThumb(slotName);
  render();
  updateUI();
}

function updateThumb(slotName) {
  const thumb = document.getElementById(`thumb-${slotName}`);
  thumb.innerHTML = "";
  if (slots[slotName].img) {
    const im = document.createElement("img");
    im.src = slots[slotName].img.src;
    thumb.appendChild(im);
  } else {
    const span = document.createElement("span");
    span.className = "thumb-empty";
    span.textContent = "未上传";
    thumb.appendChild(span);
  }
}

function updateUI() {
  const bothReady = !!slots.big.img && !!slots.small.img;
  document.getElementById("download").disabled = !bothReady;
  document.getElementById("del-big").disabled = !slots.big.img;
  document.getElementById("del-small").disabled = !slots.small.img;

  const hint = document.getElementById("hint");
  if (bothReady) hint.textContent = "已就绪，可下载 PNG";
  else hint.textContent = "两张图都上传后才可以下载";
}

// ===== 下载 =====
function download() {
  if (!slots.big.img || !slots.small.img) return;
  canvas.toBlob((blob) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `composite_${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, "image/png");
}

// ===== 事件绑定 =====
function bindSlot(slotName) {
  const input = document.getElementById(`file-${slotName}`);
  input.addEventListener("change", (e) => {
    loadFile(slotName, e.target.files[0]);
    input.value = ""; // 允许重复上传同一文件
  });
  document
    .getElementById(`del-${slotName}`)
    .addEventListener("click", () => removeSlot(slotName));
}

bindSlot("big");
bindSlot("small");
document.getElementById("download").addEventListener("click", download);

// 初次渲染（占位）
render();
updateUI();
