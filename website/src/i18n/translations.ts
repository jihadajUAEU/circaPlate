export type Lang = 'en' | 'ar';

export function localePath(lang: Lang, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (lang === 'ar') {
    return clean === '/' ? '/ar/' : `/ar${clean}`;
  }
  return clean;
}

export function alternateLangPath(currentPath: string, targetLang: Lang): string {
  let base = currentPath.replace(/^\/ar(?=\/|$)/, '') || '/';
  if (!base.startsWith('/')) base = `/${base}`;
  // Legal/transcript pages exist at EN root for now
  if (['/privacy', '/terms', '/film'].includes(base.replace(/\/$/, ''))) {
    return base;
  }
  return localePath(targetLang, base);
}

export const navItems: Record<Lang, Array<{ label: string; path: string }>> = {
  en: [
    { label: 'Product', path: '/product' },
    { label: 'Solutions', path: '/solutions' },
    { label: 'Partners', path: '/partners' },
    { label: 'Safety', path: '/safety' },
    { label: 'Impact', path: '/impact' },
    { label: 'Pricing', path: '/pricing' },
    { label: 'About', path: '/about' },
  ],
  ar: [
    { label: 'المنتج', path: '/product' },
    { label: 'الحلول', path: '/solutions' },
    { label: 'الشركاء', path: '/partners' },
    { label: 'السلامة', path: '/safety' },
    { label: 'الأثر', path: '/impact' },
    { label: 'الأسعار', path: '/pricing' },
    { label: 'من نحن', path: '/about' },
  ],
};

export const commonCopy = {
  en: {
    siteName: 'SaveEveryBite',
    tagline: 'Surplus food, rescued properly.',
    skipToContent: 'Skip to content',
    bookPilot: 'Book a pilot',
    tryDemo: 'Try the demo',
    watchFilm: 'Watch with sound',
    watchFilmShort: 'Watch the 80-sec film',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close menu',
    switchLang: 'عربي',
    switchLangAria: 'Switch language to Arabic',
    pilotStageBadge: 'Pilot stage · Built in the UAE for kitchens worldwide',
    copyright: '© 2027 SaveEveryBite · Every bite counts.',
    privacy: 'Privacy',
    terms: 'Terms',
    transcript: 'Film transcript',
    signIn: 'Pilot sign-in',
    footerDesc:
      'AI food-rescue operations for commercial kitchens worldwide. People first, compost last — every kilogram checked and accounted for.',
    footerCols: {
      platform: 'Platform',
      audiences: 'Who it is for',
      company: 'Company',
    },
  },
  ar: {
    siteName: 'SaveEveryBite',
    tagline: 'إنقاذ فائض الطعام كما يجب.',
    skipToContent: 'انتقل إلى المحتوى',
    bookPilot: 'احجز تجربة',
    tryDemo: 'جرّب العرض',
    watchFilm: 'شاهد بالصوت',
    watchFilmShort: 'شاهد فيلم ٨٠ ثانية',
    openMenu: 'افتح القائمة',
    closeMenu: 'إغلاق القائمة',
    switchLang: 'EN',
    switchLangAria: 'Switch language to English',
    pilotStageBadge: 'مرحلة التجربة · انطلق من الإمارات لمطابخ العالم',
    copyright: '© 2027 SaveEveryBite · كل قضمة تُحتسب.',
    privacy: 'الخصوصية',
    terms: 'الشروط',
    transcript: 'نص الفيلم',
    signIn: 'دخول الشركاء',
    footerDesc:
      'منصة ذكية لإدارة إنقاذ فائض الطعام للمطابخ التجارية حول العالم. الإنسان أولاً والسماد أخيراً — كل كيلوغرام مفحوص وموثّق.',
    footerCols: {
      platform: 'المنصة',
      audiences: 'لمن صُممت',
      company: 'الشركة',
    },
  },
} as const;
