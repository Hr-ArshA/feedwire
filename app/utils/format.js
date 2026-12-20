function intlLocale(locale) {
  return locale === 'fa' ? 'fa-IR' : 'en-US';
}

export function formatNumber(value, locale = 'en') {
  const number = Number(value);
  if (!Number.isFinite(number)) return '';
  try {
    return new Intl.NumberFormat(intlLocale(locale)).format(number);
  } catch {
    return String(number);
  }
}

export function formatDate(value, locale = 'en') {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(intlLocale(locale), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

export function formatDateTime(value, locale = 'en') {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(intlLocale(locale), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '';
  }
}

export function formatDay(value, locale = 'en') {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(intlLocale(locale), {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

export function formatLongDate(value, locale = 'en') {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(intlLocale(locale), {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

export function timeAgo(value, locale = 'en') {
  if (!value) return '';
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return '';
  const seconds = Math.round((Date.now() - timestamp) / 1000);
  const n = (count) => formatNumber(count, locale);

  if (seconds < 60) return locale === 'fa' ? 'الان' : 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return locale === 'fa' ? `${n(minutes)} دقیقه پیش` : `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return locale === 'fa' ? `${n(hours)} ساعت پیش` : `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return locale === 'fa' ? `${n(days)} روز پیش` : `${days}d ago`;
  const months = Math.round(days / 30);
  if (months < 12) return locale === 'fa' ? `${n(months)} ماه پیش` : `${months}mo ago`;
  const years = Math.round(months / 12);
  return locale === 'fa' ? `${n(years)} سال پیش` : `${years}y ago`;
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function intervalLabel(minutes, locale = 'en') {
  const value = Number(minutes);
  if (!value) return locale === 'fa' ? 'متوقف' : 'paused';
  const n = (count) => formatNumber(count, locale);
  if (value < 60) return locale === 'fa' ? `${n(value)} دقیقه` : `${value}m`;
  if (value < 1440) {
    const hours = Math.round(value / 60);
    return locale === 'fa' ? `${n(hours)} ساعت` : `${hours}h`;
  }
  const days = Math.round(value / 1440);
  return locale === 'fa' ? `${n(days)} روز` : `${days}d`;
}

export function deviceLabel(userAgent, locale = 'en') {
  const ua = String(userAgent ?? '');
  if (!ua) return locale === 'fa' ? 'دستگاه نامشخص' : 'Unknown device';

  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/i.test(ua)
      ? 'Opera'
      : /Firefox\//i.test(ua)
        ? 'Firefox'
        : /Chrome\/|CriOS/i.test(ua)
          ? 'Chrome'
          : /Safari\//i.test(ua)
            ? 'Safari'
            : 'Browser';

  const platform = /iPhone|iPod/i.test(ua)
    ? 'iPhone'
    : /iPad/i.test(ua)
      ? 'iPad'
      : /Android/i.test(ua)
        ? 'Android'
        : /Windows/i.test(ua)
          ? 'Windows'
          : /Macintosh|Mac OS X/i.test(ua)
            ? 'macOS'
            : /Linux/i.test(ua)
              ? 'Linux'
              : '';

  if (!platform) return browser;
  return locale === 'fa' ? `${browser} روی ${platform}` : `${browser} on ${platform}`;
}
