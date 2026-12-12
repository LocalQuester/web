// 주민증 그림 만들기·저장·공유, 갤러리 사진 맞추기. 모두 이 기기 안에서만 한다 (서버로 보내지 않는다).
// 화면의 주민증(받침판 + 카드)을 같은 좌표로 <canvas>에 직접 그린다. Figma 좌표는 resident-card-view.module.css 와 같다.
import { photoRect, relativeAspect, type PhotoFrame } from '../receipt/photo-frame';
import { GALLERY_MAX_SIZE, PORTRAIT_ASPECT, cssGradientLine, type CardCharacter } from './resident-card-character';
import { formatCardDate } from './resident-card-data';

const ASSETS = '/figma/collection/resident-card';

/** 그림에 들어가는 내용 */
export type CardImageData = {
  regionName: string;
  nickname: string;
  issuedAt: string;
  lastVisit: string | null;
  character: CardCharacter;
  /** 화면과 같은 글꼴 (getComputedStyle(...).fontFamily) */
  fontFamily: string;
};

// 받침판(354 × 320)과 둘레 여백, 해상도 배율
const PLATE = { width: 354, height: 320, radius: 40 };
const PAD = 24;
const SCALE = 3;

// ── 그리기 도구 ──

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

/** CSS box-shadow 한 겹. 캔버스 그림자 크기는 확대(scale)의 영향을 받지 않아 배율을 곱한다 */
function withShadow(ctx: CanvasRenderingContext2D, color: string, offsetY: number, blur: number, draw: () => void) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = offsetY * SCALE;
  ctx.shadowBlur = blur * SCALE;
  draw();
  ctx.restore();
}

/** object-fit: cover / contain 으로 그리기 */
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

/** CSS line-height 안에 글자를 놓을 때의 기준선(y) */
function baselineIn(ctx: CanvasRenderingContext2D, text: string, top: number, size: number, lineHeight: number | null) {
  const metrics = ctx.measureText(text || '가');
  const ascent = metrics.fontBoundingBoxAscent || size * 0.93;
  const descent = metrics.fontBoundingBoxDescent || size * 0.24;
  const box = lineHeight ?? ascent + descent;
  return top + (box - (ascent + descent)) / 2 + ascent;
}

function setLetterSpacing(ctx: CanvasRenderingContext2D, value: string) {
  // Chrome 99+, Safari 17+. 없으면 그냥 넘어간다
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = value;
}

async function loadImage(src: string) {
  const image = new Image();
  image.decoding = 'async';
  image.src = src;
  await image.decode();
  return image;
}

/** 쓰는 글꼴 굵기를 미리 불러 둔다 (안 그러면 첫 그림이 기본 글꼴로 그려질 수 있다) */
async function loadFonts(fontFamily: string, sample: string) {
  if (!('fonts' in document)) return;
  await Promise.all(['200 12px', '700 14.4px', '400 10.8px'].map(font => document.fonts.load(`${font} ${fontFamily}`, sample).catch(() => [])));
  await document.fonts.ready;
}

// ── 주민증 그리기 ──

/** 주민증을 PNG로 그린다. 화면에 보이는 받침판·카드·캐릭터·이름·지역·날짜를 같은 자리에 그린다 (연필 버튼은 빼고) */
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

  // 바탕
  ctx.fillStyle = '#f3f8f4';
  ctx.fillRect(0, 0, width, height);

  // 받침판 (734:1801): 흰 판 + 그림자 두 겹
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

  // 카드 (734:1802): 314 × 268, 받침판 안 (20, 26)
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

  // 카드 안쪽은 카드 모양으로 잘라 낸다 (overflow: hidden)
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.clip();

  // 안쪽 좌표는 테두리(1.2) 안쪽 기준
  const ox = cardX + 1.2;
  const oy = cardY + 1.2;

  // 오른쪽 위 초록 빛 (radial-gradient 443.15 × 347.93 at 282.6 0)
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

  // DIGITAL RESIDENT ID 알약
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

  // 캐릭터 칸 (128.757 × 164.3, 채우기 없음). 갤러리 사진은 칸을 채우고, 나머지는 캐릭터 자리(104.85 × 150.759)에 맞춘다
  const px = ox + 12.8;
  const py = oy + 73.8;
  if (character.kind === 'photo') {
    ctx.save();
    roundRectPath(ctx, px, py, 128.757, 164.3, 27.6);
    ctx.clip();
    drawFitted(ctx, characterImage, px, py, 128.757, 164.3, 'cover');
    ctx.restore();
  } else {
    // 도트 그림은 흐리지 않게 (image-rendering: pixelated 와 같게)
    ctx.save();
    ctx.imageSmoothingEnabled = character.kind !== 'quester';
    drawFitted(ctx, characterImage, px + 12.09, py + 6.77, 104.85, 150.759, 'contain');
    ctx.restore();
  }

  // 제목 위 새싹
  drawFitted(ctx, sprout, ox + 153.6, oy + 75.62, 24.986, 13.2, 'cover');


  // 제목: ○○군 / 디지털 주민증 (두 줄, 줄 높이 17.28)
  ctx.font = `700 14.4px ${fontFamily}`;
  setLetterSpacing(ctx, '0.24px');
  ctx.fillStyle = '#365243';
  title.forEach((line, index) => ctx.fillText(line, ox + 155.4, baselineIn(ctx, line, oy + 94.95 + index * 17.28, 14.4, 17.28)));
  setLetterSpacing(ctx, '0px');

  // 이름 · 발급일 · 최근 방문일 (10.8px, 줄 높이 1.65, 사이 5)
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

  // 카드 테두리 (1.2, 안쪽)
  roundRectPath(ctx, cardX + 0.6, cardY + 0.6, cardW - 1.2, cardH - 1.2, 23.4);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#c5e0cf';
  ctx.stroke();

  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('encode-failed'))), 'image/png'));
}

// ── 저장 · 공유 ──

/** iPhone·iPad (iPadOS는 Mac처럼 보여서 터치 지점 수로 가린다) */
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

/** <a download> + Blob 주소로 내려받는다 (안드로이드·PC: 다운로드 폴더 / 갤러리) */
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
  // 바로 지우면 내려받기가 끊기는 브라우저가 있어 잠시 뒤에 지운다
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export type SaveOutcome = 'downloaded' | 'shared' | 'cancelled';

/**
 * 이미지 저장. iOS는 <a download>가 사진 앱이 아니라 '파일' 앱으로 가서, 공유 시트(사진에 저장)를 먼저 연다.
 * 공유 시트를 못 쓰면 내려받기로 대신한다
 */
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

/** 공유하기. 파일 공유를 못 쓰는 브라우저(대부분의 PC)는 내려받기로 대신한다 */
export async function shareCardImage(file: File, title: string): Promise<SaveOutcome> {
  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (error) {
      if (isAbort(error)) return 'cancelled';
      // NotAllowedError 등: 아래 내려받기로 대신한다
    }
  }
  downloadFile(file);
  return 'downloaded';
}

// ── 갤러리 사진 맞추기 ──

/** 시트에서 맞춘 배치(frame) 그대로 캐릭터 칸 비율(높이 512px)로 그려 data URL로. PNG는 투명도를 지키려고 PNG, 나머지는 JPEG */
export async function renderFramedPhoto(src: string, frame: PhotoFrame, png: boolean): Promise<string> {
  const image = await loadImage(src);
  const canvas = document.createElement('canvas');
  canvas.height = GALLERY_MAX_SIZE;
  canvas.width = Math.round(GALLERY_MAX_SIZE * PORTRAIT_ASPECT);
  const ctx = canvas.getContext('2d');
  if (!ctx || !image.naturalWidth) throw new Error('unreadable-image');
  // JPEG는 투명한 곳이 검게 나와서 흰 바탕을 먼저 깐다
  if (!png) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = 'high';
  const r = photoRect(frame, relativeAspect(image.naturalWidth, image.naturalHeight, PORTRAIT_ASPECT));
  ctx.drawImage(image, r.left * canvas.width, r.top * canvas.height, r.w * canvas.width, r.h * canvas.height);
  return png ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.86);
}
