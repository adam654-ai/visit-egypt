/** Read a localized column such as name_en / name_ar. A third language only needs name_xx columns. */
export function loc(row: object | null | undefined, field: string, lang: string): string {
  if (!row) return '';
  const r = row as Record<string, unknown>;
  const v = r[`${field}_${lang}`];
  if (typeof v === 'string' && v) return v;
  const en = r[`${field}_en`];
  return typeof en === 'string' ? en : '';
}
export function formatMoney(n: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
}
export function formatNumber(n: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(n);
}
