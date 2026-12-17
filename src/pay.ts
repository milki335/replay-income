import { dayOf, holiday, monthDays, monthOf, moveMonth, ordinal, payday } from './dates.ts'
import { planned, type Data, type Shift } from './model.ts'

export type Mode = 'month' | 'advance' | 'salary'
export type Payment = Exclude<Mode, 'month'>
export interface Money {
  gross: number
  net: number
}
const zero = (): Money => ({ gross: 0, net: 0 })
const add = (a: Money, b: Money) => ({ gross: a.gross + b.gross, net: a.net + b.net })
// Nonnegative kopecks. Round half up once for each gross component, then for its net value.
function ratio(cents: number, n: number, d: number) {
  if (d <= 0) return 0
  return Number((BigInt(cents) * BigInt(n) + BigInt(d) / 2n) / BigInt(d))
}
const taxed = (gross: number): Money => ({ gross, net: ratio(gross, 87, 100) })
export const rate = (items: number) => (items === 1 ? 1 : 3)
export const commission = (cents: number, items: number) => taxed(ratio(cents, rate(items), 100))
export const formatHours = (hours: number) => String(hours).replace('.', ',')
export function shiftPay(shift: Pick<Shift, 'date' | 'paidHours'>): Money {
  const hours = shift.paidHours * (holiday(shift.date) ? 2 : 1)
  return { gross: hours * 31200, net: hours * 27200 }
}
export function allowances(hours: number, plan: number) {
  // Keep the proportion exact in half-hour units for BigInt arithmetic.
  const paidUnits = Math.min(hours, plan) * 2
  const planUnits = plan * 2
  return {
    travel: taxed(ratio(500000, paidUnits, planUnits)),
    bonus: hours >= 100 ? taxed(ratio(470000, paidUnits, planUnits)) : zero()
  }
}
export function monthlyShifts(data: Data, month: string, today: string) {
  const cutoff = month.endsWith('-12') ? 21 : 15
  const shifts = data.shifts.filter((s) => monthOf(s.date) === month && s.date <= today)
  let hours = 0,
    firstHours = 0,
    advance = zero(),
    second = zero()
  for (const shift of shifts) {
    hours += shift.paidHours
    if (dayOf(shift.date) <= cutoff) {
      firstHours += shift.paidHours
      advance = add(advance, shiftPay(shift))
    } else second = add(second, shiftPay(shift))
  }
  return { shifts, cutoff, hours, firstHours, secondHours: hours - firstHours, advance, second }
}

export function earnings(data: Data, month: string, today: string) {
  const { cutoff, hours, firstHours, secondHours, advance, second } = monthlyShifts(data, month, today)
  const plan = monthDays(month).filter((d) => planned(d, data.settings.scheduleRules)).length * 11
  let sales = zero()
  for (const sale of data.sales) {
    if (sale.date <= today && monthOf(sale.date) === month)
      sales = add(sales, commission(sale.amountCents, sale.items))
  }
  const { travel, bonus } = allowances(hours, plan)
  const salary = [sales, travel, bonus].reduce(add, second)
  return {
    advance,
    salary,
    month: add(advance, salary),
    plan,
    cutoff,
    hours,
    firstHours,
    secondHours,
    travel,
    bonus,
    sales,
    second
  }
}
export function paymentForPeriod(kind: Payment, period: string, today: string) {
  const nominal = kind === 'advance' ? period + '-28' : moveMonth(period, 1) + '-13'
  const date = payday(nominal)
  return {
    kind,
    nominal,
    date,
    days: date ? ordinal(date) - ordinal(today) : null,
    period
  }
}
export function nextPayment(kind: Payment, today: string) {
  const period = kind === 'advance' ? monthOf(today) : moveMonth(monthOf(today), -1)
  const payment = paymentForPeriod(kind, period, today)
  return (payment.date ?? payment.nominal) < today
    ? paymentForPeriod(kind, moveMonth(period, 1), today)
    : payment
}
export function parsePrice(value: string) {
  const m = /^(\d{1,12})(?:[.,](\d{0,2}))?$/.exec(value.replace(/\s/g, ''))
  return m ? Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0')) : 0
}
export function priceInput(cents: number) {
  const k = cents % 100
  return String((cents - k) / 100) + (k ? ',' + String(k).padStart(2, '0') : '')
}
export function rub(cents: number) {
  const [r, k] = priceInput(cents).split(',')
  return r.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') + (k ? ',' + k : '') + ' ₽'
}
