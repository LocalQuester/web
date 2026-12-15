import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkGalleryFile, fillEnclosedHoles, findUniformBackgroundColor, hasTransparentBackground, opaqueBounds,
  opaqueFraction, polygonCrop, removeUniformBackground, sharpenAlpha,
} from '../features/ar/camera/cutout.ts';

function pixels(rows) {
  const width = rows[0].length, height = rows.length;
  const data = new Uint8ClampedArray(width * height * 4);
  rows.join('').split('').forEach((c, i) => data.set(c === 'W' ? [255, 255, 255, 255] : c === 'K' ? [0, 0, 0, 255] : [0, 0, 0, 0], i * 4));
  return { data, width, height };
}
const alphaRows = ({ data, width, height }) =>
  Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => (data[(y * width + x) * 4 + 3] ? '#' : '.')).join(''));

test('그린 범위를 4px 여유를 둔 사각형으로 자르고 다각형을 그 기준으로 옮긴다', () => {
  const crop = polygonCrop([[10, 20], [30.5, 20], [20, 40.2]], 100, 42);
  assert.deepEqual({ ...crop, polygon: undefined }, { left: 6, top: 16, width: 29, height: 26, polygon: undefined });
  assert.deepEqual(crop.polygon, [[4, 4], [24.5, 4], [14, 24.200000000000003]]);
  assert.deepEqual(polygonCrop([[0, 0], [5, 0], [5, 5]], 6, 6), { left: 0, top: 0, width: 6, height: 6, polygon: [[0, 0], [5, 0], [5, 5]] });
});

test('단순 배경은 테두리와 이어진 배경색만 지우고 선 안쪽은 남긴다', () => {
  const image = pixels(['WWWWWWW', 'WKKKKKW', 'WKWWWKW', 'WKKKKKW', 'WWWWWWW']);
  assert.deepEqual(findUniformBackgroundColor(image), [255, 255, 255]);
  assert.equal(hasTransparentBackground(image), false);
  removeUniformBackground(image, [255, 255, 255]);
  assert.deepEqual(alphaRows(image), ['.......', '.#####.', '.#####.', '.#####.', '.......']);
  assert.equal(hasTransparentBackground(image), true);
  assert.deepEqual(opaqueBounds(image), { left: 0, top: 0, width: 7, height: 5 });
  assert.equal(findUniformBackgroundColor(pixels(['WKWK', 'K..W', 'W..K', 'KWKW'])), null);
});

test('알파 대비를 높이고 캐릭터 안의 작은 구멍만 원래 색으로 메운다', () => {
  const sharpened = { data: new Uint8ClampedArray([0, 0, 0, 64, 0, 0, 0, 128, 0, 0, 0, 191]), width: 3, height: 1 };
  sharpenAlpha(sharpened);
  assert.deepEqual([sharpened.data[3], sharpened.data[7], sharpened.data[11]], [0, 129, 255]);

  const source = pixels(['.........', '.KKKKKKK.', '.KKKKKKK.', '.KKKKKKK.', '.KKKKKKK.', '.KKKKKKK.', '.KKKKKKK.', '.........']);
  const cut = pixels(['.........', '.KKKKKKK.', '.KK.KKKK.', '.KKKKKKK.', '.K.....K.', '.K.....K.', '.KKKKKKK.', '.........']);
  fillEnclosedHoles(cut, source.data);
  assert.deepEqual(alphaRows(cut), ['.........', '.#######.', '.#######.', '.#######.', '.#.....#.', '.#.....#.', '.#######.', '.........']);
  assert.equal(opaqueFraction(cut), 32 / 72);
  assert.equal(opaqueBounds(pixels(['...', '...'])), null);
});

test('갤러리 파일 형식과 크기를 확인한다', () => {
  assert.equal(checkGalleryFile({ type: 'image/png', size: 1000 }), '');
  assert.equal(checkGalleryFile({ type: '', size: 1000 }), '');
  assert.match(checkGalleryFile({ type: 'image/svg+xml', size: 1000 }), /JPG/);
  assert.match(checkGalleryFile({ type: 'image/jpeg', size: 21 * 1024 * 1024 }), /20MB/);
});
