import test from 'node:test'
import assert from 'node:assert/strict'
import { empty } from '../src/model.ts'
import { earnings, allowances, shiftPay } from '../src/pay.ts'
import { daily, forecast, records, newRecords } from '../beta/insights.ts'

const today = '2026-12-17'
const shift = (date, paidHours = 11) => ({ date, paidHours })
const sale = (date, amountCents = 1000000, items = 2) => ({ date, amountCents, items })

test('Сегодня — 12 равных шагов, продажи сразу, за месяц полная смена', () => {
  const data = { ...empty(), shifts: [shift(today)], sales: [sale(today), sale('2026-12-16')] }
  assert.equal(daily(data, today, 10).net, 26100)
  assert.equal(daily(data, today, 11).net, 51033)
  assert.equal(daily(data, today, 16).net, 175700)
  assert.equal(daily(data, today, 22).net, 325300)
  assert.equal(earnings(data, '2026-12', today).hours, 11)
  assert.equal(daily({ ...data, shifts: [shift(today, 3)] }, today, 10).net, 107700)
  const day = '2027-01-03'
  assert.equal(daily({ ...empty(), shifts: [shift(day)] }, day, 16).net, 299200)
})

test('Прогноз учитывает нулевые продажи, отсечение 8 недель и незавершённую смену', () => {
  const last = '2026-12-31'
  const data = {
    ...empty(),
    shifts: [shift(last), shift('2026-12-12'), shift('2026-11-29'), shift('2026-09-10')],
    sales: [sale(last), sale('2026-12-12'), sale('2026-09-10'), sale('2026-12-07')]
  }
  const current = earnings(data, '2026-12', last)
  const f = forecast(data, last, 16)
  assert.equal(f.historyHours, 22)
  assert.equal(f.shifts, 0)
  assert.equal(f.fees, 6525)
  assert.equal(f.total, current.month.net + 6525)
  assert.equal(forecast(data, last, 22).total, current.month.net)
  assert.equal(forecast(empty(), last, 22).total, 0)
})
test('Прогноз пересчитывает премию после 100 часов и учитывает праздничные дни без повторной оплаты', () => {
  const data = { ...empty(), shifts: [shift(today)] }
  const f = forecast(data, today, 14)
  assert.equal(f.shifts, 7)
  const total = allowances(88, 176)
  assert.equal(f.total, 8 * 299200 + total.travel.net)
  const early = forecast(empty(), '2026-12-01', 9)
  assert.equal(early.total, 16 * 299200 + 435000 + 408900)
  const jan = '2027-01-01'
  const janEstimate = forecast(empty(), jan, 9)
  assert.ok(janEstimate.total > janEstimate.hours * 27200 + 435000 + 408900)
  assert.equal(shiftPay(shift(jan)).net, 598400)
})
test('Рекорды имеют дату, не дублируются и пересчитываются после правок', () => {
  const before = { ...empty(), sales: [sale('2026-11-20')] }
  assert.deepEqual(newRecords(empty(), before, today), [])
  const data = { ...before, sales: [...before.sales, sale(today, 2000000, 4)] }
  assert.deepEqual(
    newRecords(before, data, today).map((b) => b.category),
    ['receipt', 'basket', 'day', 'month']
  )
  assert.deepEqual(
    newRecords(data, { ...data, sales: [...data.sales, sale(today, 2000000, 4)] }, today),
    []
  )
  assert.deepEqual(
    records(before, today).map((r) => r.date),
    ['2026-11-20', '2026-11-20', '2026-11-20', '2026-11']
  )
  assert.equal(records(data, today)[3].value, 52200)
})
