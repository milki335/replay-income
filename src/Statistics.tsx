import { useState } from 'preact/hooks'
import {
  TrendingUp,
  Ticket,
  Layers,
  ShoppingBag,
  ChevronDown,
  Pencil,
  Plus,
  Clock3,
  Timer
} from 'lucide-preact'
import { dayOf, dateName, monthDays, monthOf, holiday } from './dates.ts'
import { latest, planned, type Shift } from './model.ts'
import { formatHours, monthlyShifts, rub, shiftPay } from './pay.ts'
import { Heading, MonthArrows, Receipt, Delete, deleteEntry, type View } from './ui.tsx'
import { beta } from './edition.ts'
import { Highlights } from '../beta/Records.tsx'

function ShiftRow({ data, open, shift }: Pick<View, 'data' | 'open'> & { shift: Shift }) {
  return (
    <div class="receipt">
      <button class="edit" aria-label="Изменить смену" onClick={() => open({ type: 'shift', shift })}>
        <span>
          <small>
            {dateName(shift.date)}
            {holiday(shift.date) && ' · ×2'}
          </small>
          <b>{formatHours(shift.paidHours)} ч</b>
        </span>
        <span>
          <small>
            {shift.paidHours === 11 ? 'Полная' : 'Неполная'}
            {!planned(shift.date, data.settings.scheduleRules) && ' · вне плана'}
          </small>
          <strong>{rub(shiftPay(shift).net)}</strong>
        </span>
        <Pencil size={16} />
      </button>
      <Delete label="Удалить смену" onClick={() => deleteEntry(data, shift, open)} />
    </div>
  )
}

const metrics = ['Продажи', 'Чеки', 'Вещи']
export function Statistics({
  data,
  today,
  open,
  month,
  set
}: View & { month: string; set: (m: string) => void }) {
  const [metric, choose] = useState(0)
  const [focus, mark] = useState('')
  const list = data.sales.filter((s) => monthOf(s.date) === month && s.date <= today).sort(latest)
  const days = monthDays(month)
  const { shifts, hours, firstHours, secondHours, cutoff } = monthlyShifts(data, month, today)
  shifts.sort(latest)
  const end = month + '-' + cutoff
  const first = today <= end
  const range = first ? '1–' + dateName(end) : cutoff + 1 + '–' + dateName(days[days.length - 1])
  const byDay = days.map(() => [0, 0, 0])
  let sum = 0,
    items = 0
  for (const s of list) {
    const v = byDay[dayOf(s.date) - 1]
    v[0] += s.amountCents
    v[1]++
    v[2] += s.items
    sum += s.amountCents
    items += s.items
  }
  const stats = [
    { Icon: TrendingUp, label: metrics[0], value: rub(sum) },
    { Icon: Ticket, label: metrics[1], value: String(list.length) },
    { Icon: ShoppingBag, label: metrics[2], value: String(items) },
    {
      Icon: Layers,
      label: 'UPT',
      value: (list.length ? items / list.length : 0).toFixed(2).replace('.', ',')
    },
    { Icon: Timer, label: range, value: formatHours(first ? firstHours : secondHours) + ' ч' },
    { Icon: Clock3, label: 'За месяц', value: formatHours(hours) + ' ч' }
  ]
  const values = byDay.map((v) => v[metric])
  const max = Math.max(...values)
  const selected = days.indexOf(focus)
  const formatted = (n: number) => (metric === 0 ? rub(n) : String(n))
  return (
    <>
      <Heading title="Статистика" label="Записать продажу" add={() => open({ type: 'sale' })} />
      <MonthArrows month={month} set={set} />
      <div class="cards stats">
        {stats.map(({ Icon, label, value }) => (
          <div class="card" key={label}>
            <span>
              <Icon size={20} />
              {label}
            </span>
            <b style={{ fontSize: `min(${Math.min(19, 160 / value.length)}cqi, 28px)` }}>{value}</b>
          </div>
        ))}
      </div>
      {beta && <Highlights data={data} today={today} month={month} key={month} />}
      <details class="card shifts">
        <summary class="row">
          Смены за месяц · {shifts.length}
          <ChevronDown size={20} />
        </summary>
        {shifts.map((shift) => (
          <ShiftRow key={shift.id} data={data} open={open} shift={shift} />
        ))}
        <button class="secondary" onClick={() => open({ type: 'shift' })}>
          <Plus size={19} /> Записать смену
        </button>
      </details>
      <div class="segment">
        {metrics.map((label, i) => (
          <button key={i} aria-pressed={metric === i} onClick={() => choose(i)}>
            {label}
          </button>
        ))}
      </div>
      <div class="chart">
        <div class="row">
          <span>{selected < 0 ? metrics[metric] + ' по дням' : dateName(focus)}</span>
          <strong>{selected < 0 ? 'Макс. ' + formatted(max) : formatted(values[selected])}</strong>
        </div>
        <div class="bars">
          {values.map((n, i) => (
            <button
              key={i}
              class={selected === i ? 'lit' : ''}
              aria-label={dateName(days[i]) + ', ' + formatted(n)}
              onClick={() => mark(selected === i ? '' : days[i])}
            >
              <span style={{ height: n ? Math.max(2, (100 * n) / max) + '%' : '0%' }} />
              {(i === 0 || (i + 1) % 5 === 0) && <small>{i + 1}</small>}
            </button>
          ))}
        </div>
      </div>
      <h2>Чеки за месяц</h2>
      {list.length ? (
        <section class="card receipts">
          {list.map((s) => (
            <Receipt data={data} sale={s} open={open} key={s.id} />
          ))}
        </section>
      ) : (
        <p class="empty">
          За этот месяц продаж пока нет.
          <br />
          Добавьте чек кнопкой «+».
        </p>
      )}
    </>
  )
}
