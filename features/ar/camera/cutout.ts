export type Pixels = { data: Uint8ClampedArray; width: number; height: number };
export type Point = [number, number];
type Rgb = [number, number, number];

const GALLERY_MAX_BYTES = 20 * 1024 * 1024;
const GALLERY_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'image/avif']);

export function checkGalleryFile(file: { type: string; size: number }) {
  if (file.type && !GALLERY_IMAGE_TYPES.has(file.type)) return 'JPG, PNG, WEBP, GIF, HEIC 이미지만 불러올 수 있어요.';
  if (file.size > GALLERY_MAX_BYTES) return `${GALLERY_MAX_BYTES / 1024 / 1024}MB보다 작은 이미지를 골라 주세요.`;
  return '';
}

const distance = ([r1, g1, b1]: Rgb, [r2, g2, b2]: Rgb) => Math.hypot(r1 - r2, g1 - g2, b1 - b2);
const rgbAt = (data: Uint8ClampedArray, index: number): Rgb => [data[index * 4], data[index * 4 + 1], data[index * 4 + 2]];

function forEachBorder(width: number, height: number, visit: (index: number) => void) {
  for (let x = 0; x < width; x++) { visit(x); visit((height - 1) * width + x); }
  for (let y = 1; y < height - 1; y++) { visit(y * width); visit(y * width + width - 1); }
}

function flood(width: number, height: number, queue: Int32Array, tail: number, visit: (index: number) => boolean) {
  let head = 0;
  while (head < tail) {
    const index = queue[head++];
    const x = index % width;
    for (const next of [x > 0 ? index - 1 : -1, x < width - 1 ? index + 1 : -1, index - width, index < width * (height - 1) ? index + width : -1])
      if (next >= 0 && visit(next)) queue[tail++] = next;
  }
  return tail;
}

export function hasTransparentBackground({ data, width, height }: Pixels) {
  let border = 0, transparent = 0;
  forEachBorder(width, height, (index) => { border++; if (data[index * 4 + 3] < 16) transparent++; });
  return transparent / border > 0.6;
}

export function findUniformBackgroundColor({ data, width, height }: Pixels): Rgb | null {
  const samples: Rgb[] = [];
  const step = Math.max(1, Math.floor((width + height) / 400));
  for (let x = 0; x < width; x += step) samples.push(rgbAt(data, x), rgbAt(data, (height - 1) * width + x));
  for (let y = 0; y < height; y += step) samples.push(rgbAt(data, y * width), rgbAt(data, y * width + width - 1));
  const median = [0, 1, 2].map((c) => samples.map((rgb) => rgb[c]).sort((a, b) => a - b)[samples.length >> 1]) as Rgb;
  return samples.filter((rgb) => distance(rgb, median) < 40).length / samples.length >= 0.85 ? median : null;
}

export function removeUniformBackground({ data, width, height }: Pixels, background: Rgb) {
  const tolerance = 48;
  const isBackground = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  const visit = (index: number) => {
    if (isBackground[index] || distance(rgbAt(data, index), background) >= tolerance) return false;
    isBackground[index] = 1;
    return true;
  };
  let tail = 0;
  forEachBorder(width, height, (index) => { if (visit(index)) queue[tail++] = index; });
  flood(width, height, queue, tail, visit);
  for (let index = 0; index < width * height; index++) {
    if (isBackground[index]) { data[index * 4 + 3] = 0; continue; }
    const x = index % width;
    const touches = (x > 0 && isBackground[index - 1]) || (x < width - 1 && isBackground[index + 1]) ||
      (index >= width && isBackground[index - width]) || (index < width * (height - 1) && isBackground[index + width]);
    if (touches) data[index * 4 + 3] = Math.round(data[index * 4 + 3] * Math.min(1, distance(rgbAt(data, index), background) / (tolerance * 2)));
  }
}

export function sharpenAlpha({ data }: Pixels) {
  for (let i = 3; i < data.length; i += 4) data[i] = Math.round(Math.max(0, Math.min(1, (data[i] / 255 - 0.25) / 0.5)) * 255);
}

export function fillEnclosedHoles({ data, width, height }: Pixels, source: Uint8ClampedArray) {
  const total = width * height;
  const transparent = (index: number) => data[index * 4 + 3] < 128;
  const label = new Uint8Array(total);
  const queue = new Int32Array(total);
  let opaque = 0;
  for (let index = 0; index < total; index++) if (!transparent(index)) opaque++;
  const fill = (start: number, mark: number) => {
    label[start] = mark;
    queue[0] = start;
    return flood(width, height, queue, 1, (next) => !label[next] && transparent(next) && (label[next] = mark) > 0);
  };
  forEachBorder(width, height, (index) => { if (transparent(index) && !label[index]) fill(index, 1); });
  for (let index = 0; index < total; index++) {
    if (!transparent(index) || label[index]) continue;
    const size = fill(index, 2);
    if (size >= opaque * 0.25) continue;
    for (let k = 0; k < size; k++) {
      const p = queue[k] * 4;
      data.set(source.subarray(p, p + 3), p);
      data[p + 3] = 255;
    }
  }
}

export function opaqueFraction({ data, width, height }: Pixels) {
  let opaque = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 128) opaque++;
  return opaque / (width * height);
}

export function opaqueBounds({ data, width, height }: Pixels) {
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 24) continue;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
  }
  if (maxX < 0) return null;
  const left = Math.max(0, minX - 2), top = Math.max(0, minY - 2);
  return { left, top, width: Math.min(width - 1, maxX + 2) - left + 1, height: Math.min(height - 1, maxY + 2) - top + 1 };
}

export function polygonCrop(polygon: Point[], width: number, height: number) {
  const xs = polygon.map(([x]) => x), ys = polygon.map(([, y]) => y);
  const left = Math.max(0, Math.floor(Math.min(...xs)) - 4);
  const top = Math.max(0, Math.floor(Math.min(...ys)) - 4);
  return {
    left, top,
    width: Math.max(1, Math.min(width, Math.ceil(Math.max(...xs)) + 4) - left),
    height: Math.max(1, Math.min(height, Math.ceil(Math.max(...ys)) + 4) - top),
    polygon: polygon.map(([x, y]): Point => [x - left, y - top]),
  };
}
