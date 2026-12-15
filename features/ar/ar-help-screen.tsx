import Image from 'next/image';
import Link from 'next/link';
import menuStyles from './ar-menu.module.css';
import styles from './ar-help.module.css';

const sections: { title: string; lines: string[] }[] = [
  {
    title: 'AR 퀘스터 촬영',
    lines: [
      'AR 퀘스터 촬영은 ‘퀘스터’를 실제 배경과 함께 촬영할 수 있는 기능입니다.',
      '‘AR 퀘스터 촬영’에서 갤러리의 이미지를 불러오거나,',
      '‘퀘스터 그리기’의 메인 퀘스터 설정을 통해 퀘스터를',
      '등장 시킬 수 있습니다.',
      '메인 퀘스터를 지정하지 않으면 기본 퀘스터가 등장합니다.',
      '화면을 한 번 터치하면 퀘스터가 등장합니다.',
      'iOS 에서는 \'동작 및 방향 접근\'을 허용해 주세요',
    ],
  },
  {
    title: '퀘스터 그리기',
    lines: [
      '퀘스터 그리기는 직접 원하는 형태의 퀘스터를 그려 사용할 수 있는 기능입니다.',
      '최대 5개의 퀘스터를 생성할 수 있습니다.',
      '퀘스터 생성 후 ★ 활성화시 메인 퀘스터로 사용됩니다.',
    ],
  },
  {
    title: 'AR 방명록',
    lines: [
      'AR 방명록은 여행지의 NFC 카드를 찾아 태깅하여 방명록을 작성할 수 있는 기능입니다.',
      'NFC를 태깅을 통해서만 방명록을 작성할 수 있고 태깅하지 않은 경우 둘러보기만 가능합니다.',
    ],
  },
];

export function ArHelpScreen() {
  return <main className={`mobile-shell ${menuStyles.screen}`}>
    <header className={menuStyles.header}>
      <Link className={menuStyles.back} href="/ar" aria-label="AR 메뉴로 돌아가기">
        <Image src="/figma/ar/back.svg" alt="" width={28} height={28} unoptimized />
      </Link>
      <h1 className={menuStyles.headerTitle}>AR</h1>
      <span className={menuStyles.help} aria-hidden="true">
        <Image src="/figma/ar/help-circle.svg" alt="" width={28} height={28} unoptimized />
        <span>?</span>
      </span>
    </header>
    <div className={styles.content}>
      {sections.map(section => <section key={section.title}>
        <h2 className={styles.title}>{section.title}</h2>
        {section.lines.map(line => <p key={line} className={styles.line}>{line}</p>)}
      </section>)}
      <a className={styles.source} href="https://github.com/LocalQuester/web" target="_blank" rel="noreferrer">
        오픈소스 라이선스(AGPL-3.0) · 소스 코드 보기
      </a>
    </div>
  </main>;
}
