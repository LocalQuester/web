import { useEffect, useRef, type Dispatch, type PointerEvent, type RefObject, type SetStateAction } from 'react';
import { clampFrame, type PhotoFrame } from './photo-frame';

/**
 * 사진 칸(slotRef)에서 사진 배치 바꾸기. 한 손가락: 옮기기 / 두 손가락: 벌리고 오므려 확대·축소 / 마우스 휠: 확대·축소.
 * 돌려준 핸들러를 칸에 펼쳐 단다. 칸 안의 label·button을 누른 건 무시한다
 */
export function usePhotoFrameGestures(slotRef: RefObject<HTMLElement | null>, enabled: boolean, aspect: number, onFrame: Dispatch<SetStateAction<PhotoFrame>>) {
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  /** 칸 가운데를 기준으로 zoom배 키우고 (dx, dy)만큼 옮긴다 (칸 비율) */
  const adjust = (zoom: number, dx = 0, dy = 0) =>
    onFrame(f => clampFrame({ scale: f.scale * zoom, x: f.x * zoom + dx, y: f.y * zoom + dy }, aspect));

  // 페이지가 같이 스크롤되지 않게 passive가 아닌 리스너로 단다
  useEffect(() => {
    const slot = slotRef.current;
    if (!enabled || !slot) return;
    const wheel = (event: WheelEvent) => { event.preventDefault(); adjust(Math.exp(-event.deltaY * 0.002)); };
    slot.addEventListener('wheel', wheel, { passive: false });
    return () => slot.removeEventListener('wheel', wheel);
  });

  if (!enabled) return {};
  const release = (event: PointerEvent<HTMLElement>) => { pointers.current.delete(event.pointerId); };
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if ((event.target as Element).closest('label, button')) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const prev = pointers.current.get(event.pointerId);
      if (!prev) return;
      const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const box = event.currentTarget.getBoundingClientRect();
      const count = pointers.current.size;
      // 두 손가락: 사이 거리가 변한 만큼 확대, 가운데가 움직인 만큼 옮기기
      const zoom = other ? Math.hypot(event.clientX - other.x, event.clientY - other.y) / Math.hypot(prev.x - other.x, prev.y - other.y) || 1 : 1;
      adjust(zoom, (event.clientX - prev.x) / box.width / count, (event.clientY - prev.y) / box.height / count);
    },
    onPointerUp: release,
    onPointerCancel: release,
  };
}
