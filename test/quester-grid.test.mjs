import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellFromPoint, cellsOnLine, createGrid, isGridEmpty, paintCells } from '../features/quester/pixel-grid.ts';

test('화면 좌표를 모눈 칸으로 바꾸고 판 밖은 무시한다', () => {
  assert.deepEqual(cellFromPoint(15.9, 10, 320, 320, 32), { x: 1, y: 1 });
  assert.deepEqual(cellFromPoint(319.99, 319.99, 320, 320, 32), { x: 31, y: 31 });
  assert.equal(cellFromPoint(-1, 10, 320, 320, 32), null);
  assert.equal(cellFromPoint(320, 10, 320, 320, 32), null);
});

test('빠른 드래그도 칸이 끊기지 않게 두 칸 사이를 모두 채운다', () => {
  const line = cellsOnLine({ x: 0, y: 0 }, { x: 5, y: 2 });
  assert.deepEqual([line[0], line.at(-1)], [{ x: 0, y: 0 }, { x: 5, y: 2 }]);
  for (let i = 1; i < line.length; i += 1) {
    assert.ok(Math.abs(line[i].x - line[i - 1].x) <= 1 && Math.abs(line[i].y - line[i - 1].y) <= 1);
  }
});

test('칸을 칠하고 대칭 모드에서는 좌우 반대 칸도 칠한다', () => {
  const grid = createGrid(8);
  const painted = paintCells(grid, [{ x: 1, y: 2 }], '#503942');
  assert.equal(painted.cells[2 * 8 + 1], '#503942');
  assert.ok(isGridEmpty(grid), '원래 모눈은 바뀌지 않는다');
  const mirrored = paintCells(grid, [{ x: 1, y: 2 }], '#fdb4c1', true);
  assert.equal(mirrored.cells[2 * 8 + 6], '#fdb4c1');
  assert.equal(mirrored.cells.filter(Boolean).length, 2);
  assert.equal(paintCells(grid, [{ x: 8, y: 0 }], '#ffffff'), grid, '판 밖은 무시');
});

test('같은 색으로 다시 칠해도 칸은 지워지지 않는다', () => {
  const painted = paintCells(createGrid(4), [{ x: 0, y: 0 }], '#503942');
  const repainted = paintCells(painted, [{ x: 0, y: 0 }], '#503942');
  assert.equal(repainted, painted, '바뀐 칸이 없으면 같은 객체');
  assert.equal(repainted.cells[0], '#503942');
});

test('지우개(null)로 칠하면 칸이 비고 대칭도 적용된다', () => {
  const painted = paintCells(createGrid(4), [{ x: 0, y: 1 }], '#503942', true);
  assert.ok(isGridEmpty(paintCells(painted, [{ x: 0, y: 1 }], null, true)));
});
