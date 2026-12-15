export type PixelColor = string | null;
export type PixelGrid = { size: number; cells: readonly PixelColor[] };
export type Cell = { x: number; y: number };

export function createGrid(size = 32): PixelGrid {
  return { size, cells: Array<PixelColor>(size * size).fill(null) };
}

export function isGridEmpty(grid: PixelGrid) {
  return grid.cells.every(cell => cell === null);
}

export function cellFromPoint(x: number, y: number, width: number, height: number, size: number): Cell | null {
  if (x < 0 || y < 0 || x >= width || y >= height) return null;
  return { x: Math.floor(x / width * size), y: Math.floor(y / height * size) };
}

export function cellsOnLine(from: Cell, to: Cell): Cell[] {
  const cells: Cell[] = [];
  const dx = Math.abs(to.x - from.x), dy = -Math.abs(to.y - from.y);
  const sx = from.x < to.x ? 1 : -1, sy = from.y < to.y ? 1 : -1;
  let error = dx + dy;
  let { x, y } = from;
  for (;;) {
    cells.push({ x, y });
    if (x === to.x && y === to.y) return cells;
    const doubled = error * 2;
    if (doubled >= dy) { error += dy; x += sx; }
    if (doubled <= dx) { error += dx; y += sy; }
  }
}

export function paintCells(grid: PixelGrid, cells: readonly Cell[], color: PixelColor, mirror = false): PixelGrid {
  const next = grid.cells.slice();
  let changed = false;
  for (const { x, y } of mirror ? cells.flatMap(c => [c, { x: grid.size - 1 - c.x, y: c.y }]) : cells) {
    const index = y * grid.size + x;
    if (x < 0 || y < 0 || x >= grid.size || y >= grid.size || next[index] === color) continue;
    next[index] = color;
    changed = true;
  }
  return changed ? { size: grid.size, cells: next } : grid;
}

export function drawGrid(context: CanvasRenderingContext2D, grid: PixelGrid, scale: number) {
  context.clearRect(0, 0, grid.size * scale, grid.size * scale);
  grid.cells.forEach((color, i) => {
    if (!color) return;
    context.fillStyle = color;
    context.fillRect((i % grid.size) * scale, Math.floor(i / grid.size) * scale, scale, scale);
  });
}

export function gridToPng(grid: PixelGrid) {
  const scale = Math.max(1, Math.floor(512 / grid.size));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = grid.size * scale;
  drawGrid(canvas.getContext('2d')!, grid, scale);
  return canvas.toDataURL('image/png');
}
