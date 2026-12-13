import Image from 'next/image';
import { useRef, useState, type Dispatch, type Ref, type SetStateAction } from 'react';
import type { ReceiptInfo } from './receipt-api';
import { photoRect, relativeAspect, type PhotoFrame } from './photo-frame';
import { usePhotoFrameGestures } from './use-photo-frame-gestures';
import styles from './receipt-paper.module.css';

type Props = {
  receipt: ReceiptInfo; photo: string | null; frame: PhotoFrame;
  onPhoto: (file: File) => void; onFrame: Dispatch<SetStateAction<PhotoFrame>>; ref?: Ref<HTMLElement>;
};

export function ReceiptPaper({ receipt, photo, frame, onPhoto, onFrame, ref }: Props) {
  const { storeName, items, total, tax, bizNum, address } = receipt;
  const [aspect, setAspect] = useState(1);
  const slotRef = useRef<HTMLDivElement>(null);
  const rect = photoRect(frame, aspect);
  const gestures = usePhotoFrameGestures(slotRef, !!photo, aspect, onFrame);

  return <div className={styles.shadow}><article ref={ref} className={styles.paper} aria-label="스캔한 영수증">
    <h2 className={styles.heading}>RECEIPT</h2>
    <hr className={styles.dots} />
    <div ref={slotRef} className={`${styles.photo} ${photo ? styles.adjust : styles.empty}`} {...gestures}>
      {photo && <span className={styles.frame} style={{ left: `${rect.left * 100}%`, top: `${rect.top * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }}>
        <Image src={photo} alt="넣은 사진" fill unoptimized draggable={false}
          onLoad={event => setAspect(relativeAspect(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight))} />
      </span>}
      <label className={photo ? styles.change : styles.pick}>
        {!photo && <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m21 16-5-5-9 8" />
        </svg>}
        {photo ? '사진 변경' : '사진 추가'}
        <input type="file" accept="image/*" className={styles.file} onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onPhoto(file);
        }} />
      </label>
    </div>
    <hr className={styles.dots} />
    {storeName && <p className={styles.store}>{storeName}</p>}
    {items.map((item, index) => <p key={index} className={styles.row}><span>{item.name}</span><span>{item.price}</span></p>)}
    {(tax || total) && <hr className={styles.dots} />}
    {tax && <p className={styles.row}><span>부가세</span><span>{tax}</span></p>}
    {total && <p className={`${styles.row} ${styles.total}`}><span>합계</span><span>{total}</span></p>}
    {(bizNum || address) && <hr className={styles.dots} />}
    {bizNum && <p className={`${styles.row} ${styles.small}`}><span>사업자번호</span><span>{bizNum}</span></p>}
    {address && <p className={`${styles.row} ${styles.small}`}><span>주소</span><span>{address}</span></p>}
    <hr className={styles.dots} />
    <p className={styles.code} aria-hidden="true">##########</p>
  </article></div>;
}
