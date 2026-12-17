import { addDays, ordinal, validDay } from './dates.ts'

export interface Entry {
  id: string
  date: string
  createdAt: string
}
export interface Shift extends Entry {
  paidHours: number
  durationHours?: number
}
export function paidHoursFor(durationHours: number) {
  return durationHours - Math.min(2, Math.floor(durationHours / 4)) / 2
}
export interface Sale extends Entry {
  amountCents: number
  items: number
}
export interface Rule {
  effectiveFrom: string
  startDate: string
}
export interface Data {
  version: 1
  settings: { name: string; cycleStartDate: string; scheduleRules: Rule[] }
  shifts: Shift[]
  sales: Sale[]
}
export const firstDay = '1900-01-01'
const initialStart = '2026-12-17'
export const empty = (): Data => ({
  version: 1,
  settings: {
    name: 'Кирилл',
    cycleStartDate: initialStart,
    scheduleRules: [{ effectiveFrom: firstDay, startDate: initialStart }]
  },
  sales: [],
  shifts: []
})
export function changeStart(data: Data, startDate: string, today: string): Data {
  if (startDate === data.settings.cycleStartDate) return data
  const effectiveFrom = addDays(today, 1)
  const scheduleRules = data.settings.scheduleRules.filter((r) => r.effectiveFrom < effectiveFrom)
  scheduleRules.push({ effectiveFrom, startDate })
  return { ...data, settings: { ...data.settings, cycleStartDate: startDate, scheduleRules } }
}
export function planned(d: string, rules: Rule[]) {
  let i = rules.length - 1
  while (i > 0 && rules[i].effectiveFrom > d) i--
  const diff = ordinal(d) - ordinal(rules[i].startDate)
  return ((diff % 4) + 4) % 4 < 2
}
export function newEntry(date: string): Entry {
  return { date, id: crypto.randomUUID(), createdAt: new Date().toISOString() }
}
export function upsert<T extends Entry>(list: T[], item: T) {
  return list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [...list, item]
}
export const without = <T extends Entry>(list: T[], id: string) => list.filter((x) => x.id !== id)
export const latest = (a: Entry, b: Entry) =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)

function requireValid(condition: unknown): asserts condition {
  if (!condition) throw new Error('Данные не прошли проверку. Нужна резервная копия REPLAY в формате JSON.')
}
export function validName(s: unknown): s is string {
  return typeof s === 'string' && !!s.trim() && s.length <= 50 && !/[\u0000-\u001F]/.test(s)
}
const positive = (v: number, limit: number) => Number.isSafeInteger(v) && v > 0 && v <= limit
// Reconstruct the schema instead of merging untrusted keys into live objects.
export function validate(input: unknown): Data {
  const d = input as Data
  requireValid(d?.version === 1 && Array.isArray(d.sales) && Array.isArray(d.shifts))
  const s = d.settings
  requireValid(
    validName(s?.name) &&
      validDay(s.cycleStartDate) &&
      Array.isArray(s.scheduleRules) &&
      s.scheduleRules.length
  )
  const scheduleRules = s.scheduleRules.map((r, i) => {
    requireValid(validDay(r?.effectiveFrom) && validDay(r.startDate))
    requireValid(i ? r.effectiveFrom > s.scheduleRules[i - 1].effectiveFrom : r.effectiveFrom === firstDay)
    return { effectiveFrom: r.effectiveFrom, startDate: r.startDate }
  })
  requireValid(scheduleRules.at(-1)?.startDate === s.cycleStartDate)
  const ids = new Set<string>()
  function entry(e: Entry) {
    requireValid(
      validDay(e?.date) && typeof e.id === 'string' && /^[\w-]{1,100}$/.test(e.id) && !ids.has(e.id)
    )
    requireValid(
      typeof e.createdAt === 'string' &&
        /^\d{4}-\d\d-\d\dT/.test(e.createdAt) &&
        Number.isFinite(Date.parse(e.createdAt))
    )
    ids.add(e.id)
    return { id: e.id, date: e.date, createdAt: e.createdAt }
  }
  let total = 0
  const sales = d.sales.map((sale) => {
    requireValid(positive(sale?.amountCents, 99_999_999_999_999) && positive(sale.items, 999_999))
    total += sale.amountCents
    requireValid(Number.isSafeInteger(total))
    return { ...entry(sale), amountCents: sale.amountCents, items: sale.items }
  })
  const shifts = d.shifts.map((shift) => {
    if (shift?.durationHours !== undefined) {
      const { durationHours, paidHours } = shift
      requireValid(positive(durationHours, 12) && paidHours === paidHoursFor(durationHours))
      return { ...entry(shift), durationHours, paidHours }
    }
    // Older entries already store paid hours. Do not recalculate them on import.
    requireValid(positive(shift?.paidHours, 11))
    return { ...entry(shift), paidHours: shift.paidHours }
  })
  return {
    version: 1,
    settings: { name: s.name.trim(), cycleStartDate: s.cycleStartDate, scheduleRules },
    sales,
    shifts
  }
}
export const backup = (data: Data) => JSON.stringify(data, null, 2)
export function restore(text: string) {
  try {
    return validate(JSON.parse(text))
  } catch {
    throw new Error(
      'Не удалось прочитать копию REPLAY. Проверьте формат JSON и содержимое файла. Записи не изменены.'
    )
  }
}
