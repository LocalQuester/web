// 사진 칸 안에서 사진의 배치 (영수증 사진 칸, 주민증 캐릭터 칸). 크기·위치는 칸 크기에 대한 비율이라 화면과 PNG에 그대로 쓴다

/** scale: 칸을 꽉 채우는 크기(cover)의 몇 배인지 / x·y: 사진 가운데가 칸 가운데에서 떨어진 거리(칸 폭·높이 비율) */
export type PhotoFrame = { scale: number; x: number; y: number };

export const INITIAL_FRAME: PhotoFrame = { scale: 1, x: 0, y: 0 };
export const MAX_SCALE = 4;
/** 영수증 사진 칸 가로세로비 (4:3) */
export const SLOT_ASPECT = 4 / 3;

/** photoRect·clampFrame에 넘기는 aspect: 사진 가로세로비 ÷ 칸 가로세로비 */
export const relativeAspect = (width: number, height: number, slotAspect = SLOT_ASPECT) => width / height / slotAspect;

/** 칸 안 사진의 자리(칸 비율). aspect = 사진 가로세로비 ÷ 칸 가로세로비 */
export function photoRect({ scale, x, y }: PhotoFrame, aspect: number) {
  const w = scale * Math.max(aspect, 1);
  const h = scale * Math.max(1 / aspect, 1);
  return { left: 0.5 + x - w / 2, top: 0.5 + y - h / 2, w, h };
}

/** 사진이 늘 칸을 덮도록(빈틈 없이) 크기 1~MAX_SCALE, 위치는 사진 가장자리가 칸 안으로 들어오지 않게 */
export function clampFrame(frame: PhotoFrame, aspect: number): PhotoFrame {
  const scale = Math.min(Math.max(frame.scale, 1), MAX_SCALE);
  const { w, h } = photoRect({ scale, x: 0, y: 0 }, aspect);
  const clamp = (value: number, limit: number) => Math.min(Math.max(value, -limit), limit);
  return { scale, x: clamp(frame.x, (w - 1) / 2), y: clamp(frame.y, (h - 1) / 2) };
}
