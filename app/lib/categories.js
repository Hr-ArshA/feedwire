const NAMES = {
  technology: ['Technology', 'فناوری'],
  security: ['Security', 'امنیت'],
  science: ['Science', 'علم'],
  business: ['Business', 'کسب‌وکار'],
  world: ['World', 'جهان'],
  culture: ['Culture', 'فرهنگ'],
  health: ['Health', 'سلامت'],
  design: ['Design', 'طراحی'],
  gaming: ['Gaming', 'بازی'],
  other: ['Other', 'سایر'],
};

const NEUTRAL_DOT = 'bg-muted-foreground/45';

export function categoryLabel(id, locale = 'en') {
  const entry = NAMES[id];
  if (!entry) return id ?? '';
  return locale === 'fa' ? entry[1] : entry[0];
}

export function categoryDot(id) {
  return id && id !== 'other' ? 'bg-foreground/35' : NEUTRAL_DOT;
}
