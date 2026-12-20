export const AVATAR_SIZE = 256;
const AVATAR_MAX_BYTES = 150 * 1024;

export function dataUrlBytes(dataUrl: string): number {
  const payload = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return Math.floor(payload.length * 3 / 4) - (payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0);
}

export function profileChanges(current: string, nickname: string, avatar: string | null) {
  const changes: { nickname?: string; avatarUrl?: string } = {};
  if (nickname.normalize('NFC') !== current.normalize('NFC')) changes.nickname = nickname.normalize('NFC');
  if (avatar) changes.avatarUrl = avatar;
  return Object.keys(changes).length ? changes : null;
}

export function renderAvatar(image: HTMLImageElement, crop: { x: number; y: number; size: number }): string {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = AVATAR_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  context.drawImage(image, crop.x, crop.y, crop.size, crop.size, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  let quality = 0.85;
  let url = canvas.toDataURL('image/jpeg', quality);
  while (dataUrlBytes(url) > AVATAR_MAX_BYTES && quality > 0.3) url = canvas.toDataURL('image/jpeg', quality -= 0.1);
  return url;
}
