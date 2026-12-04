const minute = 60;
const hour = 60 * minute;
const day = 24 * hour;
const timeUnits = [
  ['year', 365 * day],
  ['month', 30 * day],
  ['week', 7 * day],
  ['day', day],
  ['hour', hour],
  ['minute', minute],
] as const;
const format = new Intl.RelativeTimeFormat('sv-SE', { numeric: 'always' });

export function elapsedTime(date: Date, now: number) {
  const seconds = Math.max(0, Math.floor((now - date.getTime()) / 1000));
  const unit = timeUnits.find(([, size]) => seconds >= size);
  if (!unit) return 'Nyss';
  return format.format(-Math.floor(seconds / unit[1]), unit[0]);
}
