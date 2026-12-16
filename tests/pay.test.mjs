import test from 'node:test'
import assert from 'node:assert/strict'
import {
  allowances,
  commission,
  earnings,
  nextPayment,
  parsePrice,
  priceInput,
  rub,
  shiftPay
} from '../src/pay.ts'
import { localDay, addDays, greeting, holiday, monthDays, payday, validDay, workday } from '../src/dates.ts'
import { empty, changeStart, planned, restore, backup, upsert, without } from '../src/model.ts'

function entry(date) {
  return { id: crypto.randomUUID(), date, createdAt: '2026-12-16T01:02:03.456Z' }
}
const shift = (date, paidHours = 11) => ({ ...entry(date), paidHours })
const sale = (date, items = 1, amountCents = 1_000_000) => ({ ...entry(date), items, amountCents })

test('Один чек, одна вещь', () => assert.deepEqual(commission(1000000, 1), { gross: 10000, net: 8700 }))
test('Один чек, две и более вещи', () => {
  for (const n of [2, 3, 100]) assert.deepEqual(commission(1000000, n), { gross: 30000, net: 26100 })
})
test('Целые копейки и округление половин вверх', () => {
  assert.equal(parsePrice('10 000,09'), 1000009)
  assert.equal(parsePrice('9.9'), 990)
  for (const s of ['-1', '1,001', '1e6', 'abc', '1.2.3', '']) assert.equal(parsePrice(s), 0)
  assert.deepEqual(commission(50, 1), { gross: 1, net: 1 })
  assert.deepEqual(commission(5000, 1), { gross: 50, net: 44 })
  assert.equal(priceInput(1310), '13,10')
  assert.equal(rub(100001), '1\u202f000,01 ₽')
})
test('Полная смена, выходной и перенесённый выходной', () => {
  for (const day of ['2026-12-17', '2026-12-20', '2026-01-09', '2026-03-09', '2025-06-13', '2026-12-31'])
    assert.deepEqual(shiftPay(shift(day)), { net: 299200, gross: 343200 })
})
test('Праздники и неполная смена вне графика', () => {
  for (const d of ['2026-01-08', '2027-05-09', '2026-11-04'])
    assert.deepEqual(shiftPay(shift(d)), { net: 598400, gross: 686400 })
  assert.deepEqual(shiftPay(shift('2026-03-08', 3)), { net: 163200, gross: 187200 })
  assert.equal(holiday('2026-05-11'), false)
})
test('Проезд с первого часа, премия со 100 часов за всю выработку, обе доплаты ограничены планом', () => {
  assert.deepEqual(allowances(0, 165), { travel: { gross: 0, net: 0 }, bonus: { gross: 0, net: 0 } })
  assert.deepEqual(allowances(1, 165).travel, { gross: 3030, net: 2636 })
  assert.deepEqual(allowances(99, 160).bonus, { gross: 0, net: 0 })
  assert.deepEqual(allowances(100, 160).bonus, { gross: 293750, net: 255563 })
  assert.deepEqual(allowances(120, 160).bonus, { gross: 352500, net: 306675 })
  assert.deepEqual(allowances(160, 160).bonus, { gross: 470000, net: 408900 })
  assert.deepEqual(allowances(170, 165), {
    travel: { gross: 500000, net: 435000 },
    bonus: { gross: 470000, net: 408900 }
  })
})
test('В ноябре и январе аванс заканчивается 15-го, каждый декабрь — 21-го', () => {
  for (const [month, end] of [
    ['2026-11', 15],
    ['2026-12', 21],
    ['2027-01', 15],
    ['2027-12', 21]
  ]) {
    const data = empty()
    data.shifts = [shift(month + '-' + end, 3), shift(month + '-' + (end + 1), 2)]
    const e = earnings(data, month, '2028-01-13')
    assert.equal(e.firstHours, 3)
    assert.equal(e.secondHours, 2)
    assert.equal(e.advance.net, 3 * 27200)
    assert.equal(e.salary.net, 2 * 27200 + e.travel.net)
    assert.equal(e.month.net, 5 * 27200 + e.travel.net)
  }
})
test('Декабрьский аванс, отсечение будущих и соседних месяцев', () => {
  const data = empty()
  data.shifts = [
    shift('2026-11-30'),
    shift('2026-12-01', 1),
    shift('2026-12-15'),
    shift('2026-12-16', 2),
    shift('2026-12-31'),
    shift('2027-01-01')
  ]
  data.sales = [
    sale('2026-11-30'),
    sale('2026-12-01'),
    sale('2026-12-16', 2),
    sale('2026-12-17'),
    sale('2027-01-01')
  ]
  const e = earnings(data, '2026-12', '2026-12-16')
  assert.equal(e.hours, 14)
  assert.equal(e.plan, 176)
  assert.deepEqual(e.advance, { net: 14 * 27200, gross: 14 * 31200 })
  assert.equal(e.secondHours, 0)
  assert.equal(e.salary.net, 34800 + e.travel.net)
  assert.equal(e.salary.gross, 40000 + e.travel.gross)
  assert.equal(e.month.net, e.advance.net + e.salary.net)
  assert.equal(earnings(data, '2026-12', '2027-01-13').hours, 25)
  assert.deepEqual(earnings(data, '2027-01', '2026-12-31').month, { net: 0, gross: 0 })
})
test('Субботы, цепочка праздников и исключения федерального календаря', () => {
  assert.equal(payday('2024-12-28'), '2024-12-28')
  assert.equal(payday('2024-12-31'), '2024-12-28')
  assert.equal(payday('2025-11-03'), '2025-11-01')
  assert.equal(payday('2026-06-13'), '2026-06-11')
  assert.equal(payday('2026-12-13'), '2026-12-11')
  assert.equal(payday('2027-02-23'), '2027-02-20')
  assert.equal(payday('2027-05-10'), '2027-05-07')
  assert.equal(payday('2027-06-14'), '2027-06-11')
  assert.equal(payday('2027-01-10'), '2026-12-30')
  assert.equal(payday('2028-01-13'), null)
  assert.equal(nextPayment('salary', '2027-12-31').date, null)
})
test('Полный год по пятидневному календарю', () => {
  for (const [year, expected] of [
    [2024, 248],
    [2025, 247],
    [2026, 247],
    [2027, 247]
  ]) {
    const yearDays = Array.from({ length: 12 }, (_, i) =>
      monthDays(year + '-' + String(i + 1).padStart(2, '0'))
    ).flat()
    assert.equal(yearDays.filter(workday).length, expected)
    assert.equal(yearDays.filter(holiday).length, 14)
  }
})
test('Сегодня, после досрочной выплаты и переход года', () => {
  assert.equal(nextPayment('salary', '2026-12-11').days, 0)
  assert.deepEqual(nextPayment('salary', '2026-12-12'), {
    kind: 'salary',
    nominal: '2027-01-13',
    date: '2027-01-13',
    period: '2026-12',
    days: 32
  })
  assert.equal(nextPayment('advance', '2026-02-26').date, '2026-02-27')
  assert.equal(nextPayment('advance', '2026-02-28').period, '2026-03')
  assert.equal(nextPayment('advance', '2026-12-29').period, '2027-01')
  assert.equal(nextPayment('salary', '2026-01-01').period, '2025-12')
})
test('Смена начала цикла сохраняет прошлые периоды и факты', () => {
  let a = empty()
  a.shifts = [shift('2026-11-25'), shift('2026-12-16')]
  a.sales = [sale('2026-11-12')]
  const b = changeStart(a, '2026-12-19', '2026-12-16')
  assert.equal(planned('2026-12-17', a.settings.scheduleRules), true)
  assert.equal(planned('2026-12-17', b.settings.scheduleRules), false)
  assert.equal(planned('2026-12-19', b.settings.scheduleRules), true)
  assert.equal(planned('2026-12-20', b.settings.scheduleRules), true)
  assert.equal(planned('2026-12-21', b.settings.scheduleRules), false)
  for (const day of monthDays('2026-12').slice(0, 16))
    assert.equal(planned(day, b.settings.scheduleRules), planned(day, a.settings.scheduleRules))
  assert.deepEqual(earnings(a, '2026-11', '2026-12-16'), earnings(b, '2026-11', '2026-12-16'))
  assert.deepEqual(a.sales, b.sales)
  assert.deepEqual(a.shifts, b.shifts)
  assert.equal(changeStart(b, '2026-12-20', '2026-12-16').settings.scheduleRules.length, 2)
  assert.equal(changeStart(b, '2026-12-20', '2026-12-17').settings.scheduleRules.length, 3)
  assert.deepEqual(restore(backup(b)), b)
})
test('Изменение, удаление, перенос JSON и отбраковка повреждённых данных', () => {
  const a = empty()
  for (const [name, item, key] of [
    ['sales', sale('2026-12-14'), 'items'],
    ['shifts', shift('2026-12-15'), 'paidHours']
  ]) {
    a[name] = upsert([], item)
    a[name] = upsert(a[name], { ...item, [key]: 3 })
    assert.equal(a[name].length, 1)
    assert.equal(a[name][0][key], 3)
    assert.deepEqual(without(a[name], item.id), [])
  }
  assert.deepEqual(restore(backup(a)), a)
  for (const broken of [
    { version: 2 },
    { sales: [sale('2026-02-29')] },
    { shifts: [shift('2026-12-16', 12)] },
    { sales: [sale('2026-01-01', 0)] },
    { sales: [...a.sales, ...a.sales] },
    { settings: { ...a.settings, scheduleRules: [] } }
  ])
    assert.throws(() => restore(JSON.stringify({ ...a, ...broken })))
  assert.throws(() => restore('{'))
})
test('Местные даты, границы суток и приветствие', () => {
  assert.equal(localDay(new Date(2026, 11, 17, 0, 1)), '2026-12-17')
  assert.equal(addDays('2024-02-28', 1), '2024-02-29')
  assert.equal(validDay('2026-04-31'), false)
  assert.deepEqual([4, 5, 12, 18, 23].map(greeting), [
    'Доброй ночи',
    'Доброе утро',
    'Добрый день',
    'Добрый вечер',
    'Доброй ночи'
  ])
})
