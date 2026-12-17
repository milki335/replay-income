import { addDays, monthDays, monthOf } from '../src/dates.ts'
import { type Data, paidHoursFor, planned } from '../src/model.ts'
import { allowances, commission, earnings, shiftPay } from '../src/pay.ts'

// A 10–22 shift has twelve clock hours and eleven paid hours.
const elapsed = (hour: number) => Math.min(12, Math.max(0, Math.floor(hour) - 10))
export function daily(data: Data, day: string, hour: number) {
  const shifts = data.shifts.filter((s) => s.date === day)
  const ticks = elapsed(hour)
  let wage = 0,
    sales = 0,
    fees = 0,
    count = 0,
    items = 0
  for (const shift of shifts) {
    const paidHours = shift.paidHours === 11 ? paidHoursFor(ticks) : shift.paidHours
    wage += shiftPay({ date: day, paidHours }).net
  }
  for (const s of data.sales) {
    if (s.date !== day) continue
    count++
    items += s.items
    sales += s.amountCents
    fees += commission(s.amountCents, s.items).net
  }
  return { wage, sales, fees, count, items, net: wage + fees, shift: shifts[0], ticks }
}

export function forecast(data: Data, today: string, hour: number) {
  const month = monthOf(today)
  const current = earnings(data, month, today)
  const end = hour >= 22 ? today : addDays(today, -1)
  const start = addDays(end, -55)
  const completed = data.shifts.filter((s) => s.date >= start && s.date <= end)
  const dates = new Set(completed.map((s) => s.date))
  const historyHours = completed.reduce((sum, s) => sum + s.paidHours, 0)
  let historyFees = 0
  for (const s of data.sales) {
    if (dates.has(s.date)) historyFees += commission(s.amountCents, s.items).net
  }
  const pace = historyHours ? historyFees / historyHours : 0
  const logged = data.shifts.find((s) => s.date === today)
  const future = monthDays(month).filter(
    (d) => (d > today || (d === today && !logged && hour < 22)) && planned(d, data.settings.scheduleRules)
  )
  const hours = future.length * 11
  const wages = future.reduce((sum, date) => sum + shiftPay({ date, paidHours: 11 }).net, 0)
  const projected = allowances(current.hours + hours, current.plan)
  const extras = projected.travel.net + projected.bonus.net - current.travel.net - current.bonus.net
  // Today's full wage is already included for a logged shift. Project only remaining sales.
  const part = 11 - paidHoursFor(elapsed(hour))
  const remaining = hours + (logged?.paidHours === 11 ? part : future.includes(today) ? part - 11 : 0)
  const fees = Math.round(pace * remaining)
  return {
    total: current.month.net + wages + extras + fees,
    hours,
    shifts: future.length,
    fees,
    historyHours
  }
}

export type Category = 'receipt' | 'basket' | 'day' | 'month'
export const recordNames = {
  receipt: 'Рекордный чек',
  basket: 'Больше всего вещей',
  day: 'Лучший день продаж',
  month: 'Лучший месяц'
}
export type Best = { category: Category; date: string; value: number }
export type Win = Best & { previous: number }

export function records(data: Data, today: string) {
  const results: Best[] = (Object.keys(recordNames) as Category[]).map((category) => ({
    category,
    date: '',
    value: 0
  }))
  const days = new Map<string, number>()
  const groups = new Map<string, Data>()
  function group(date: string) {
    const key = monthOf(date)
    if (!groups.has(key)) groups.set(key, { ...data, sales: [], shifts: [] })
    return groups.get(key)!
  }
  function consider(index: number, date: string, value: number) {
    const best = results[index]
    if (value > best.value || (value === best.value && date < best.date)) {
      best.date = date
      best.value = value
    }
  }
  for (const s of data.sales) {
    if (s.date > today) continue
    group(s.date).sales.push(s)
    consider(0, s.date, s.amountCents)
    consider(1, s.date, s.items)
    days.set(s.date, (days.get(s.date) ?? 0) + s.amountCents)
  }
  for (const s of data.shifts) if (s.date <= today) group(s.date).shifts.push(s)
  for (const [date, value] of days) consider(2, date, value)
  for (const [month, entries] of groups) consider(3, month, earnings(entries, month, today).month.net)
  return results
}

export function newRecords(before: Data, after: Data, today: string): Win[] {
  const old = records(before, today)
  return records(after, today).flatMap((b, i) => {
    const previous = old[i].value
    // First observations set a baseline. A winning day/month only celebrates once.
    if (!previous || b.value <= previous || (i >= 2 && b.date === old[i].date)) return []
    return [{ ...b, previous }]
  })
}
