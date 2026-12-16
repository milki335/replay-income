import { useState } from 'preact/hooks'
import { TrendingUp, Ticket, Layers, ShoppingBag } from 'lucide-preact'
import { dayOf, dateName, monthDays, monthOf } from './dates.ts'
import { latest } from './model.ts'
import { rub } from './pay.ts'
import { Heading, MonthArrows, Receipt, type View } from './ui.tsx'

const metrics = ['Продажи', 'Чеки', 'Вещи']
const icons = [TrendingUp, Ticket, ShoppingBag, Layers]
export function Sales({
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
    rub(sum),
    String(list.length),
    String(items),
    (list.length ? items / list.length : 0).toFixed(2).replace('.', ',')
  ]
  const values = byDay.map((v) => v[metric])
  const max = Math.max(...values)
  const selected = days.indexOf(focus)
  const formatted = (n: number) => (metric === 0 ? rub(n) : String(n))
  return (
    <>
      <Heading title="Продажи" label="Записать продажу" add={() => open({ type: 'sale' })} />
      <MonthArrows month={month} set={set} />
      <div class="cards stats">
        {stats.map((v, i) => {
          const Icon = icons[i]
          return (
            <div class="card" key={i}>
              <span>
                <Icon size={20} />
                {metrics[i] || 'UPT'}
              </span>
              <b style={{ fontSize: `min(${Math.min(19, 160 / v.length)}cqi, 28px)` }}>{v}</b>
            </div>
          )
        })}
      </div>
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
