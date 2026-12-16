import assert from 'node:assert/strict';
import { test } from 'node:test';
import { captureFileName, captureSize } from '../features/ar/camera/capture.ts';

test('사진은 원본 크기, 영상은 너비 720px 이하로 줄이고 둘 다 짝수 크기로 맞춘다', () => {
  assert.deepEqual(captureSize(1081, 1921, false), { width: 1080, height: 1920 });
  assert.deepEqual(captureSize(1440, 2560, true), { width: 1080, height: 1920 });
  assert.deepEqual(captureSize(481, 853, true), { width: 480, height: 852 });
});

test('촬영 파일 이름에 시각과 형식별 확장자를 붙인다', () => {
  const date = new Date('2026-12-11T09:08:07Z');
  assert.equal(captureFileName('image/jpeg', date), 'localquester-20261211-090807.jpg');
  assert.equal(captureFileName('video/mp4;codecs=avc1', date), 'localquester-20261211-090807.mp4');
  assert.equal(captureFileName('video/webm', date), 'localquester-20261211-090807.webm');
});
