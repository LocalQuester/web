'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';

const items = [
  { label: '홈', href: '/home', icon: 'home' },
  { label: '지도', href: '/map', icon: 'map' },
  { label: 'AR', icon: 'ar' },
  { label: '수집', icon: 'collection' },
  { label: '프로필', icon: 'profile' },
];

export function BottomNav() {
  const pathname = usePathname();

  return <nav className="bottom-nav" aria-label="하단 내비게이션">
    {items.map((item) => {
      const active = pathname === item.href;
      const icon = item.icon === 'ar' ? 'ar.svg' : `${item.icon}-${active ? 'active' : 'inactive'}.svg`;
      const content = <><span className={`bottom-nav-icon${item.icon === 'ar' ? ' bottom-nav-ar' : ''}`}><Image src={`/figma/icons/${icon}`} alt="" width={item.icon === 'ar' ? 32 : 24} height={item.icon === 'ar' ? 32 : 24} unoptimized /></span><span>{item.label}</span></>;
      if (!item.href) return <span className="bottom-nav-item bottom-nav-disabled" key={item.label} aria-disabled="true">{content}</span>;
      return <Link className={`bottom-nav-item${active ? ' bottom-nav-active' : ''}`} href={item.href} key={item.label} aria-current={active ? 'page' : undefined}>{content}</Link>;
    })}
  </nav>;
}
