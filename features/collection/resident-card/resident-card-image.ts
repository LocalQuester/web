import { photoRect, relativeAspect, type PhotoFrame } from '../receipt/photo-frame';
import { GALLERY_MAX_SIZE, PORTRAIT_ASPECT, cssGradientLine, type CardCharacter } from './resident-card-character';
import { formatCardDate } from './resident-card-data';

const ASSETS = '/figma/collection/resident-card';

export type CardImageData = {
  regionName: string;
  nickname: string;
  issuedAt: string;
  lastVisit: string | null;
  character: CardCharacter;
  fontFamily: string;
};

const PLATE = { width: 354, height: 320, radius: 40 };
const PAD = 24;
const SCALE = 3;


function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function withShadow(ctx: CanvasRenderingContext2D, color: string, offsetY: number, blur: number, draw: () => void) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = offsetY * SCALE;
  ctx.shadowBlur = blur * SCALE;
  draw();
  ctx.restore();
}

function drawFitted(ctx: CanvasRenderingContext2D, image: CanvasImageSource & { width: number; height: number }, x: number, y: number, width: number, height: number, fit: 'cover' | 'contain') {
  const iw = image.width;
  const ih = image.height;
  if (!iw || !ih) return;
  const scale = fit === 'cover' ? Math.max(width / iw, height / ih) : Math.min(width / iw, height / ih);
  if (fit === 'cover') {
    const sw = width / scale;
    const sh = height / scale;
    ctx.drawImage(image, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, width, height);
  } else {
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(image, x + (width - dw) / 2, y + (height - dh) / 2, dw, dh);
  }
}

function baselineIn(ctx: CanvasRenderingContext2D, text: string, top: number, size: number, lineHeight: number | null) {
  const metrics = ctx.measureText(text || '가');
  const ascent = metrics.fontBoundingBoxAscent || size * 0.93;
  const descent = metrics.fontBoundingBoxDescent || size * 0.24;
  const box = lineHeight ?? ascent + descent;
  return top + (box - (ascent + descent)) / 2 + ascent;
}

function setLetterSpacing(ctx: CanvasRenderingContext2D, value: string) {
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = value;
}

async function loadImage(src: string) {
  const image = new Image();
  image.decoding = 'async';
  image.src = src;
  await image.decode();
  return image;
}

async function loadFonts(fontFamily: string, sample: string) {
  if (!('fonts' in document)) return;
  await Promise.all(['200 12px', '700 14.4px', '400 10.8px'].map(font => document.fonts.load(`${font} ${fontFamily}`, sample).catch(() => [])));
  await document.fonts.ready;
}


export async function renderResidentCardPng(data: CardImageData): Promise<Blob> {
  const { regionName, nickname, issuedAt, lastVisit, character, fontFamily } = data;
  const title = [regionName, '디지털 주민증'];
  const rows: Array<[string, string]> = [
    ['이름', nickname || '닉네임 없음'],
    ['발급일', formatCardDate(issuedAt)],
    ['최근 방문일', lastVisit ? formatCardDate(lastVisit) : '-'],
  ];

  const [characterImage, sprout] = await Promise.all([
    loadImage(character.src),
    loadImage(`${ASSETS}/sprout-small.png`),
    loadFonts(fontFamily, `DIGITAL RESIDENT ID ${title.join(' ')} ${rows.flat().join(' ')}`),
  ]);

  const width = PLATE.width + PAD * 2;
  const height = PLATE.height + PAD * 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas-unavailable');
  ctx.scale(SCALE, SCALE);
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = '#f3f8f4';
  ctx.fillRect(0, 0, width, height);

  const plateX = PAD;
  const plateY = PAD;
  withShadow(ctx, 'rgb(46 125 79 / 10%)', 14, 30, () => {
    roundRectPath(ctx, plateX, plateY, PLATE.width, PLATE.height, PLATE.radius);
    ctx.fillStyle = '#fff';
    ctx.fill();
  });
  withShadow(ctx, 'rgb(0 0 0 / 25%)', 4, 4, () => {
    roundRectPath(ctx, plateX, plateY, PLATE.width, PLATE.height, PLATE.radius);
    ctx.fillStyle = '#fff';
    ctx.fill();
  });

  const cardX = plateX + 20;
  const cardY = plateY + 26;
  const cardW = 314;
  const cardH = 268;
  const line = cssGradientLine(167.12, cardX, cardY, cardW, cardH);
  const linear = ctx.createLinearGradient(line.x0, line.y0, line.x1, line.y1);
  linear.addColorStop(0.07735, '#fff');
  linear.addColorStop(0.92265, '#f2fbf4');
  withShadow(ctx, 'rgb(67 100 80 / 12%)', 12, 26.4, () => {
    roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.fillStyle = linear;
    ctx.fill();
  });

  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.clip();

  const ox = cardX + 1.2;
  const oy = cardY + 1.2;

  ctx.save();
  ctx.translate(ox + 282.6, oy);
  ctx.scale(1, 347.93 / 443.15);
  const radial = ctx.createRadialGradient(0, 0, 0, 0, 0, 443.15);
  radial.addColorStop(0, 'rgb(173 223 183 / 25%)');
  radial.addColorStop(0.21, 'rgb(87 112 92 / 12.5%)');
  radial.addColorStop(0.42, 'rgb(0 0 0 / 0%)');
  ctx.fillStyle = radial;
  ctx.fillRect(-600, -10, 1200, 1200);
  ctx.restore();

  roundRectPath(ctx, ox + 86.8, oy + 29.8, 138, 30, 15);
  ctx.fillStyle = '#f6fcf8';
  ctx.fill();
  roundRectPath(ctx, ox + 87.4, oy + 30.4, 136.8, 28.8, 14.4);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#d4e4da';
  ctx.stroke();
  ctx.font = `200 12px ${fontFamily}`;
  ctx.fillStyle = '#426152';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('DIGITAL RESIDENT ID', ox + 86.8 + 69, baselineIn(ctx, 'DIGITAL RESIDENT ID', oy + 29.8, 12, 30));
  ctx.textAlign = 'left';

  const px = ox + 12.8;
  const py = oy + 73.8;
  if (character.kind === 'photo') {
    ctx.save();
    roundRectPath(ctx, px, py, 128.757, 164.3, 27.6);
    ctx.clip();
    drawFitted(ctx, characterImage, px, py, 128.757, 164.3, 'cover');
    ctx.restore();
  } else {
    ctx.save();
    ctx.imageSmoothingEnabled = character.kind !== 'quester';
    drawFitted(ctx, characterImage, px + 12.09, py + 6.77, 104.85, 150.759, 'contain');
    ctx.restore();
  }

  drawFitted(ctx, sprout, ox + 153.6, oy + 75.62, 24.986, 13.2, 'cover');


  ctx.font = `700 14.4px ${fontFamily}`;
  setLetterSpacing(ctx, '0.24px');
  ctx.fillStyle = '#365243';
  title.forEach((line, index) => ctx.fillText(line, ox + 155.4, baselineIn(ctx, line, oy + 94.95 + index * 17.28, 14.4, 17.28)));
  setLetterSpacing(ctx, '0px');

  ctx.font = `400 10.8px ${fontFamily}`;
  rows.forEach(([label, value], index) => {
    const top = oy + 130.83 + index * 10.8 * 1.65;
    const baseline = baselineIn(ctx, label + value, top, 10.8, 10.8 * 1.65);
    ctx.fillStyle = '#5f6c63';
    ctx.fillText(label, ox + 155.4, baseline);
    ctx.fillStyle = '#68766d';
    ctx.fillText(value, ox + 155.4 + ctx.measureText(label).width + 5, baseline);
  });

  ctx.restore();

  roundRectPath(ctx, cardX + 0.6, cardY + 0.6, cardW - 1.2, cardH - 1.2, 23.4);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#c5e0cf';
  ctx.stroke();

  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('encode-failed'))), 'image/png'));
}


function isIOS() {
  const { userAgent, maxTouchPoints } = navigator;
  return /iP(hone|ad|od)/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

function canShareFile(file: File) {
  try {
    return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

function isAbort(error: unknown) {
  return error instanceof DOMException && error.name === 'AbortError';
}

function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export type SaveOutcome = 'downloaded' | 'shared' | 'cancelled';

export async function saveCardImage(file: File): Promise<SaveOutcome> {
  if (isIOS() && canShareFile(file)) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (isAbort(error)) return 'cancelled';
    }
  }
  downloadFile(file);
  return 'downloaded';
}

export async function shareCardImage(file: File, title: string): Promise<SaveOutcome> {
  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (error) {
      if (isAbort(error)) return 'cancelled';
    }
  }
  downloadFile(file);
  return 'downloaded';
}


export async function renderFramedPhoto(src: string, frame: PhotoFrame, png: boolean): Promise<string> {
  const image = await loadImage(src);
  const canvas = document.createElement('canvas');
  canvas.height = GALLERY_MAX_SIZE;
  canvas.width = Math.round(GALLERY_MAX_SIZE * PORTRAIT_ASPECT);
  const ctx = canvas.getContext('2d');
  if (!ctx || !image.naturalWidth) throw new Error('unreadable-image');
  if (!png) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = 'high';
  const r = photoRect(frame, relativeAspect(image.naturalWidth, image.naturalHeight, PORTRAIT_ASPECT));
  ctx.drawImage(image, r.left * canvas.width, r.top * canvas.height, r.w * canvas.width, r.h * canvas.height);
  return png ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.86);
}
