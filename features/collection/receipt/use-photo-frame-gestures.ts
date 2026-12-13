import { useEffect, useRef, type Dispatch, type PointerEvent, type RefObject, type SetStateAction } from 'react';
import { clampFrame, type PhotoFrame } from './photo-frame';

export function usePhotoFrameGestures(slotRef: RefObject<HTMLElement | null>, enabled: boolean, aspect: number, onFrame: Dispatch<SetStateAction<PhotoFrame>>) {
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const adjust = (zoom: number, dx = 0, dy = 0) =>
    onFrame(f => clampFrame({ scale: f.scale * zoom, x: f.x * zoom + dx, y: f.y * zoom + dy }, aspect));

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
      const zoom = other ? Math.hypot(event.clientX - other.x, event.clientY - other.y) / Math.hypot(prev.x - other.x, prev.y - other.y) || 1 : 1;
      adjust(zoom, (event.clientX - prev.x) / box.width / count, (event.clientY - prev.y) / box.height / count);
    },
    onPointerUp: release,
    onPointerCancel: release,
  };
}
