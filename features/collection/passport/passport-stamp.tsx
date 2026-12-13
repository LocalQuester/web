import Image from 'next/image';
import styles from './passport-stamp.module.css';

const ASSETS = '/figma/passport/inner/stamps';
const SIZE = 149.895;

const IMAGES = [
  { src: 'diamond-outer', left: 0.89, top: 0.89, width: 148.118, height: 148.118 },
  { src: 'diamond-inner', left: 10.5, top: 10.5, width: 128.886, height: 128.886 },
  { src: 'diamond-tick-top', left: 72.8, top: 16.05, width: 4.28272, height: 8.56545 },
  { src: 'diamond-tick-bottom', left: 72.8, top: 125.27, width: 4.28272, height: 8.56545 },
  { src: 'diamond-tick-left', left: 16.05, top: 72.8, width: 8.56545, height: 4.28272 },
  { src: 'diamond-tick-right', left: 125.27, top: 72.8, width: 8.56545, height: 4.28272 },
];

export function PassportStamp({ name, date, center, className = '' }: {
  name: string;
  date: string;
  center: { x: number; y: number; rotate: number; opacity: number };
  className?: string;
}) {
  const texts: [string, string, number][] = [
    [name, '41.9% 6.67% 46.67% 8.57%', Math.min(18, 120 / name.length)],
    ['KOREA', '59.4% 35.24% 34.88% 35.24%', 8.4],
    ['ARRIVAL', '68.57% 36.19% 26.67% 36.19%', 6],
    [`DATE: ${date}`, '72.83% 31.47% 21.81% 31.39%', 4.8],
  ];

  return <div className={`${styles.stamp} ${className}`} style={{
    width: SIZE, height: SIZE, left: center.x - SIZE / 2, top: center.y - SIZE / 2, rotate: `${center.rotate}deg`, opacity: center.opacity,
  }} aria-hidden>
    {IMAGES.map(({ src, ...box }) =>
      <Image key={src} src={`${ASSETS}/${src}.svg`} alt="" width={box.width} height={box.height} unoptimized style={box} />)}
    {texts.map(([text, inset, fontSize]) => <span key={inset} style={{ inset, fontSize }}>{text}</span>)}
  </div>;
}
