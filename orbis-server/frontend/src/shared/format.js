/** 展示格式化：数字、金额、百分比、时间 */

export function num(value, digits = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** 大数字缩写：1.2 万 / 3.4 亿 */
export function shortNum(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  const abs = Math.abs(n);
  if (abs >= 1e8) return `${(n / 1e8).toFixed(2)} 亿`;
  if (abs >= 1e4) return `${(n / 1e4).toFixed(2)} 万`;
  return num(n);
}

export function pct(value, digits = 1) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return `${(n * 100).toFixed(digits)}%`;
}

/** ISO 时间 → 2026-12-14 19:30 */
export function dateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 相对时间：3 小时前 */
export function relative(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const diff = Date.now() - d.getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour} 小时前`;
  const day = Math.floor(hour / 24);
  return `${day} 天前`;
}

/** 常用国家中文名（后台订阅、列表兜底展示） */
const COUNTRY_NAMES = {
  CHN: '中国', USA: '美国', JPN: '日本', DEU: '德国', GBR: '英国', FRA: '法国',
  IND: '印度', BRA: '巴西', RUS: '俄罗斯', CAN: '加拿大', AUS: '澳大利亚',
  KOR: '韩国', ITA: '意大利', ESP: '西班牙', MEX: '墨西哥', IDN: '印度尼西亚',
};

export function countryName(iso) {
  if (!iso) return '—';
  return COUNTRY_NAMES[iso] || iso;
}

export function countryList(codes) {
  if (!codes) return '—';
  return String(codes)
    .split(',')
    .filter(Boolean)
    .map((c) => `${countryName(c.trim())} ${c.trim()}`)
    .join(' · ');
}
