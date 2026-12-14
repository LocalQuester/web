import type { CloudPosition } from './cloud';

export type GuestbookMessage = CloudPosition & {
  id: string;
  text: string;
  color: string;
  mine?: boolean;
};

export const PALETTE = ['#ffffff', '#fdb4c1', '#fbeae4', '#bde0f8', '#503942', '#7ed39c', '#f0e2a4', '#b3b3b3'] as const;

const PREVIEW_LENGTH = 30;
export const MAX_LENGTH = 200;

const samples: [string, string][] = [
  ['용산에서 2시간 반 걸렸음', '#bde0f8'],
  ['숀프 다녀갑니당~ 오시온 화이팅! ♡', '#7ed39c'],
  ['룽지도 왔다감!!', '#ffffff'],
  ['엄마 보고싶어요..', '#bde0f8'],
  ['길동이 왔다감!', '#ffffff'],
  ['정현♡원빈♡성찬', '#fbeae4'],
  ['만수무강', '#7ed39c'],
  ['종착역이라 잠들어도 못내릴리가 없음', '#ffffff'],
  ['도보 5분거리에 코롬방제과가 있어서 편했어요.', '#f0e2a4'],
  ['여름에 목포역 앞에서 할머니가 무화과 파시는데 완전 달달.... 꼭 사세요~.~ 가격도 만원!', '#fdb4c1'],
  ['또 올게요!', '#ffffff'],
  ['가족여행 왔어요 ♡', '#fdb4c1'],
  ['다음엔 겨울에!', '#bde0f8'],
  ['여기 사진 맛집', '#f0e2a4'],
  ['목포 최고', '#503942'],
  ['안녕 목포~', '#ffffff'],
];

export function sampleMessages(): GuestbookMessage[] {
  return samples.map(([text, color], index) => ({
    id: `sample-${index}`,
    text,
    color,
    angle: (index * 137.5) % 360,
    radius: 0.65 + (index % 4) * 0.6,
    height: -1.2 + ((index * 0.37) % 1) * 2.9,
  }));
}

export function bubbleColors(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255, g = (value >> 8) & 255, b = value & 255;
  return { background: `rgba(${r}, ${g}, ${b}, .64)`, color: 0.299 * r + 0.587 * g + 0.114 * b < 140 ? '#ffffff' : '#070707' };
}

export function previewText(text: string) {
  const characters = Array.from(text);
  return characters.length > PREVIEW_LENGTH
    ? { text: characters.slice(0, PREVIEW_LENGTH).join(''), truncated: true }
    : { text, truncated: false };
}
