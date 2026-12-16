import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dataUrlBytes, profileChanges } from '../features/profile/profile-edit.ts';

test('바뀐 항목만 담고 변경이 없으면 null을 돌려준다', () => {
  assert.equal(profileChanges('여행자', '여행자', null), null);
  assert.deepEqual(profileChanges('여행자', '탐험가', null), { nickname: '탐험가' });
  assert.deepEqual(profileChanges('여행자', '여행자', 'data:image/jpeg;base64,AAAA'), { avatarUrl: 'data:image/jpeg;base64,AAAA' });
});

test('data URL의 디코딩 크기를 계산한다', () => {
  assert.equal(dataUrlBytes('data:image/jpeg;base64,AAAA'), 3);
  assert.equal(dataUrlBytes('data:image/jpeg;base64,AAA='), 2);
  assert.equal(dataUrlBytes('data:image/jpeg;base64,AA=='), 1);
});
