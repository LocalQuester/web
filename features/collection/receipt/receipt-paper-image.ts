// 완료 화면의 영수증(receipt-paper)을 같은 배치로 <canvas>에 그려 PNG로. 이 기기 안에서만 그린다
import type { ReceiptInfo } from './receipt-api';
import { photoRect, relativeAspect, SLOT_ASPECT, type PhotoFrame } from './photo-frame';

const W = 300;            // 영수증 폭
const PAD = 22;           // 좌우 안쪽 여백
const INNER = W - PAD * 2;
const GAP = 10;
const TOOTH = { w: 10, h: 7 };
const MARGIN = 20;        // 그림 둘레 여백
const SCALE = 3;
const INK = '#27312b';

type Ctx = CanvasRenderingContext2D;

async function loadImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

/** max 폭에 맞게 줄을 나눈다. 띄어쓰기에서 먼저 끊고, 한 낱말이 너무 길면 글자에서 끊는다 */
function wrap(ctx: Ctx, text: string, max: number) {
  const lines = [''];
  for (const char of text) {
    const line = lines[lines.length - 1];
    if (ctx.measureText(line + char).width <= max || !line) { lines[lines.length - 1] = line + char; continue; }
    const cut = line.lastIndexOf(' ');
    if (cut > 0) lines.splice(-1, 1, line.slice(0, cut), (line.slice(cut + 1) + char).trimStart());
    else lines.push(char.trimStart());
  }
  return lines;
}

/** 위아래 톱니 모양 종이 */
function paperPath(ctx: Ctx, height: number) {
  ctx.beginPath();
  ctx.moveTo(0, TOOTH.h);
  for (let x = 0; x < W; x += TOOTH.w) { ctx.lineTo(x + TOOTH.w / 2, 0); ctx.lineTo(x + TOOTH.w, TOOTH.h); }
  ctx.lineTo(W, height - TOOTH.h);
  for (let x = W; x > 0; x -= TOOTH.w) { ctx.lineTo(x - TOOTH.w / 2, height); ctx.lineTo(x - TOOTH.w, height - TOOTH.h); }
  ctx.closePath();
}

/** 내용을 위에서부터 놓는다. draw가 false면 높이만 잰다 */
function layout(ctx: Ctx, receipt: ReceiptInfo, photo: HTMLImageElement | null, frame: PhotoFrame, font: string, draw: boolean) {
  const { storeName, items, total, tax, bizNum, address } = receipt;
  let y = 21;
  const text = (left: string, right: string | undefined, size: number, bold = false, spacing = 0) => {
    ctx.font = `${bold ? 700 : 400} ${size}px ${font}`;
    if ('letterSpacing' in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${spacing}px`;
    const lh = size * 1.4;
    const rightLines = right ? wrap(ctx, right, Math.max(INNER - ctx.measureText(left).width - 12, INNER / 2)) : [];
    const rightWidth = Math.max(0, ...rightLines.map(line => ctx.measureText(line).width));
    const leftLines = wrap(ctx, left, right ? INNER - rightWidth - 12 : INNER);
    if (draw) {
      ctx.fillStyle = INK;
      ctx.textBaseline = 'middle';
      ctx.textAlign = right ? 'left' : 'center';
      leftLines.forEach((line, i) => ctx.fillText(line, right ? PAD : W / 2, y + lh * (i + 0.5)));
      ctx.textAlign = 'right';
      rightLines.forEach((line, i) => ctx.fillText(line, W - PAD, y + lh * (i + 0.5)));
    }
    y += Math.max(leftLines.length, rightLines.length) * lh + GAP;
  };
  // 점선: 지름 3.5 점, 8 간격
  const dots = () => {
    if (draw) {
      ctx.fillStyle = INK;
      for (let x = PAD + 4; x < W - PAD; x += 8) { ctx.beginPath(); ctx.arc(x, y + 1.75, 1.75, 0, Math.PI * 2); ctx.fill(); }
    }
    y += 3.5 + GAP;
  };

  text('RECEIPT', undefined, 22, true, 4);
  dots();
  // 사진 칸 (4:3). 사진은 화면에서 맞춘 배치(frame) 그대로. 사진이 없으면 빈 칸
  const ph = INNER / SLOT_ASPECT;
  if (draw) {
    ctx.fillStyle = '#eef2ef';
    ctx.fillRect(PAD, y, INNER, ph);
    if (photo) {
      const r = photoRect(frame, relativeAspect(photo.naturalWidth, photo.naturalHeight));
      ctx.save();
      ctx.beginPath();
      ctx.rect(PAD, y, INNER, ph);
      ctx.clip();
      ctx.drawImage(photo, PAD + r.left * INNER, y + r.top * ph, r.w * INNER, r.h * ph);
      ctx.restore();
    }
  }
  y += ph + GAP;
  dots();
  if (storeName) text(storeName, undefined, 16, true);
  items.forEach(item => text(item.name, item.price ?? '', 13));
  if (tax || total) dots();
  if (tax) text('부가세', tax, 13);
  if (total) text('합계', total, 15, true);
  if (bizNum || address) dots();
  if (bizNum) text('사업자번호', bizNum, 12);
  if (address) text('주소', address, 12);
  dots();
  text('##########', undefined, 24, true, 2);
  return y - GAP + 25;
}

/** 영수증을 PNG로. photo는 사진 칸에 넣은 사진 주소, frame은 그 배치, font는 화면과 같은 글꼴 */
export async function renderReceiptPng(receipt: ReceiptInfo, photo: string | null, frame: PhotoFrame, font: string): Promise<Blob> {
  const image = photo ? await loadImage(photo) : null;
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas-unavailable');
  const height = layout(ctx, receipt, image, frame, font, false);
  canvas.width = (W + MARGIN * 2) * SCALE;
  canvas.height = (height + MARGIN * 2) * SCALE;
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = '#f3f8f4';
  ctx.fillRect(0, 0, W + MARGIN * 2, height + MARGIN * 2);
  ctx.translate(MARGIN, MARGIN);
  // 종이 + 그림자 (drop-shadow 0 4 8)
  ctx.save();
  ctx.shadowColor = 'rgb(23 33 28 / 12%)';
  ctx.shadowOffsetY = 4 * SCALE;
  ctx.shadowBlur = 8 * SCALE;
  paperPath(ctx, height);
  ctx.fillStyle = '#fefefe';
  ctx.fill();
  ctx.restore();
  layout(ctx, receipt, image, frame, font, true);
  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('encode-failed'))), 'image/png'));
}
