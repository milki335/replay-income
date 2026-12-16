// Calendar arithmetic uses civil day numbers. Only the device clock supplies "today".
const pad = (n: number) => String(n).padStart(2, '0')
export function localDay(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export const monthOf = (d: string) => d.slice(0, 7)
export const dayOf = (d: string) => Number(d.slice(8))
const DAY = 86400000
export const ordinal = (d: string) => Date.parse(d + 'T00:00:00Z') / DAY
export const addDays = (d: string, n: number) => new Date((ordinal(d) + n) * DAY).toISOString().slice(0, 10)
export function validDay(d: unknown): d is string {
  return (
    typeof d === 'string' &&
    /^(19|20|21)\d\d-\d\d-\d\d$/.test(d) &&
    Number.isFinite(ordinal(d)) &&
    addDays(d, 0) === d
  )
}
export function moveMonth(month: string, n: number) {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7)
}
export const monthEnd = (month: string) => addDays(moveMonth(month, 1) + '-01', -1)
export function monthDays(month: string) {
  return Array.from({ length: dayOf(monthEnd(month)) }, (_, i) => month + '-' + pad(i + 1))
}

export const mondayIndex = (day: string) => (((ordinal(day) + 3) % 7) + 7) % 7
export const months = [
  'январь',
  'февраль',
  'март',
  'апрель',
  'май',
  'июнь',
  'июль',
  'август',
  'сентябрь',
  'октябрь',
  'ноябрь',
  'декабрь'
]
const genitive = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря'
]
const monthIdx = (s: string) => Number(s.slice(5, 7)) - 1
export const monthName = (m: string) => months[monthIdx(m)] + ' ' + m.slice(0, 4)
export const dateName = (d: string, year = false) =>
  dayOf(d) + ' ' + genitive[monthIdx(d)] + (year ? ' ' + d.slice(0, 4) : '')
export const titleCase = (s: string) => s[0].toUpperCase() + s.slice(1)
export const greeting = (hour: number) =>
  hour < 5 || hour >= 23
    ? 'Доброй ночи'
    : hour < 12
      ? 'Доброе утро'
      : hour < 18
        ? 'Добрый день'
        : 'Добрый вечер'
export function plural(n: number, one: string, few: string, many: string) {
  return n % 100 >= 11 && n % 100 <= 14
    ? many
    : n % 10 === 1
      ? one
      : n % 10 >= 2 && n % 10 <= 4
        ? few
        : many
}
export const daysLeft = (n: number) =>
  n === 0 ? 'Сегодня' : n === 1 ? 'Завтра' : `Через ${n} ${plural(n, 'день', 'дня', 'дней')}`

// Art. 112 of the Labour Code. Transferred rest days never double the hourly rate.
const holidays = new Set([
  '01-01',
  '01-02',
  '01-03',
  '01-04',
  '01-05',
  '01-06',
  '01-07',
  '01-08',
  '02-23',
  '03-08',
  '05-01',
  '05-09',
  '06-12',
  '11-04'
])
export const holiday = (d: string) => holidays.has(d.slice(5))

// Federal five-day calendar. Includes ordinary shifts of coincident holidays.
const exceptions: Record<string, { off: string[]; work: string[] }> = {
  '2024': { off: ['04-29', '04-30', '05-10', '12-30', '12-31'], work: ['04-27', '11-02', '12-28'] }, // № 1314
  '2025': { off: ['05-02', '05-08', '06-13', '11-03', '12-31'], work: ['11-01'] }, // № 1335
  '2026': { off: ['01-09', '03-09', '05-11', '12-31'], work: [] }, // № 1466
  '2027': { off: ['02-22', '05-03', '05-10', '06-14', '11-05', '12-31'], work: ['02-20'] } // № 1187
}
export const coverage = '2024–2027'
export function workday(d: string): boolean | null {
  const year = exceptions[d.slice(0, 4)]
  if (!year) return null
  const md = d.slice(5)
  return year.work.includes(md) || (mondayIndex(d) < 5 && !holiday(d) && !year.off.includes(md))
}
export function payday(nominal: string) {
  let current = nominal
  while (workday(current) === false) current = addDays(current, -1)
  return workday(current) ? current : null
}
