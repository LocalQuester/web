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
