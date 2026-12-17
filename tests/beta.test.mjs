import test from 'node:test'
import assert from 'node:assert/strict'
import { backup, empty, paidHoursFor, restore } from '../src/model.ts'
import { earnings, allowances, shiftPay } from '../src/pay.ts'
import { daily, forecast, records, newRecords } from '../beta/insights.ts'

const today = '2026-12-17'
const shift = (date, paidHours = 11) => ({ date, paidHours })
const sale = (date, amountCents = 1000000, items = 2) => ({ date, amountCents, items })

test('Длительность смены от 1 до 12 часов и границы 4 и 8 часов', () => {
  assert.deepEqual(
    Array.from({ length: 13 }, (_, i) => paidHoursFor(i)),
    [0, 1, 2, 3, 3.5, 4.5, 5.5, 6.5, 7, 8, 9, 10, 11]
  )
  assert.deepEqual(shiftPay(shift(today, paidHoursFor(5))), { gross: 140400, net: 122400 })
  assert.deepEqual(shiftPay(shift('2027-01-03', paidHoursFor(5))), { gross: 280800, net: 244800 })
})

test('Половины часа учитываются в выплатах, проезде и пороге премии', () => {
  const data = empty()
  data.shifts = [shift('2026-12-21', 4.5), shift('2026-12-22', 3.5)]
  const result = earnings(data, '2026-12', '2026-12-31')
  assert.equal(result.firstHours, 4.5)
  assert.equal(result.secondHours, 3.5)
  assert.equal(result.advance.net, 122400)
  assert.equal(result.second.net, 95200)
  assert.equal(result.hours, 8)
  assert.deepEqual(allowances(4.5, 176).travel, { gross: 12784, net: 11122 })
  assert.deepEqual(allowances(99.5, 176).bonus, { gross: 0, net: 0 })
  assert.deepEqual(allowances(100.5, 176).bonus, { gross: 268381, net: 233491 })
})

test('Копия сохраняет исходную длительность и старые смены без пересчёта', () => {
  const data = empty()
  const createdAt = '2026-12-17T10:00:00.000Z'
  data.shifts = [
    { ...shift('2026-12-16', 5), id: 'old', createdAt },
    { ...shift(today, 4.5), durationHours: 5, id: 'new', createdAt }
  ]
  const saved = restore(backup(data))
  assert.deepEqual(saved, data)
  assert.equal(earnings(saved, '2026-12', today).hours, 9.5)
  for (const changes of [
    { durationHours: 4 },
    { paidHours: 4.25 },
    { durationHours: 13, paidHours: 12 },
    { durationHours: 5.5, paidHours: 5 }
  ]) {
    assert.throws(() => restore(backup({ ...data, shifts: [{ ...data.shifts[1], ...changes }] })))
  }
})

test('Сегодня — оплата по завершённым часам, продажи сразу, за месяц полная смена', () => {
  const data = { ...empty(), shifts: [shift(today)], sales: [sale(today), sale('2026-12-16')] }
  assert.equal(daily(data, today, 10).net, 26100)
  assert.equal(daily(data, today, 11).net, 53300)
  assert.equal(daily(data, today, 15).wage, 122400)
  assert.equal(daily(data, today, 18).wage, 190400)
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
  assert.equal(forecast(data, last, 15).fees, Math.round((26100 / 22) * 6.5))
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
