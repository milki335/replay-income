import { useLayoutEffect, useRef } from 'preact/hooks'
import { BadgePercent, Clock3, Award, TrendingUp, ChevronDown } from 'lucide-preact'
import { dateName, plural } from '../src/dates.ts'
import type { Data, Sale } from '../src/model.ts'
import { commission, earnings, rub } from '../src/pay.ts'
import { daily, forecast } from './insights.ts'

type DayProps = { data: Data; today: string; hour: number }
export function Today({ data, today, hour, recent }: DayProps & { recent?: Sale }) {
  const d = daily(data, today, hour)
  const amount = useRef<HTMLDivElement>(null)
  const animated = useRef<string>()
  const gain = recent?.date === today ? commission(recent.amountCents, recent.items).net : 0
  useLayoutEffect(() => {
    const el = amount.current!
    if (
      !gain ||
      !recent ||
      animated.current === recent.id ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    animated.current = recent.id
    const start = performance.now()
    let handle: number
    function step(time: number) {
      const t = Math.max(0, Math.min(1, (time - start) / 820))
      el.textContent = rub(d.net - Math.round(gain * (1 - t) ** 3))
      if (t < 1) handle = requestAnimationFrame(step)
    }
    step(start)
    return () => {
      cancelAnimationFrame(handle)
      el.textContent = rub(d.net)
    }
  }, [recent?.id, d.net])
  const full = d.shift?.paidHours === 11
  const status = !d.shift
    ? 'Нет смены'
    : !full
      ? d.shift.paidHours + ' ч'
      : hour >= 22
        ? 'Завершена'
        : hour < 10
          ? 'С 10:00'
          : 'До 22:00'
  return (
    <section class="hero card live">
      <div class="row">
        <h2>Сегодня на руки</h2>
        <span class="live-status">{status}</span>
      </div>
      <div
        class="figure"
        ref={amount}
        style={{ fontSize: `min(${Math.min(18, 166 / rub(d.net).length)}cqi,64px)` }}
      >
        {rub(d.net)}
      </div>
      <div class="sales-now">
        Продажи <b>{rub(d.sales)}</b>
      </div>
      <div class="timeline" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} class={full && i < d.ticks ? 'done' : ''} />
        ))}
      </div>
      <dl class="breakdown">
        <div>
          <dt>
            <Clock3 size={16} />
            Оплата за часы
          </dt>
          <dd>{rub(d.wage)}</dd>
        </div>
        <div>
          <dt>
            <BadgePercent size={16} />
            Комиссия
          </dt>
          <dd>{rub(d.fees)}</dd>
        </div>
      </dl>
      {full && hour < 22 && <small>Почасовой расчёт · обновление в {Math.max(hour + 1, 11)}:00</small>}
      {gain > 0 && (
        <div key={recent!.id} class="reward" aria-hidden="true">
          <b>+{rub(gain)}</b>
        </div>
      )}
    </section>
  )
}

export function Bonus({ info }: { info: ReturnType<typeof earnings> }) {
  const unlocked = info.hours >= 100
  return (
    <section class="card panel bonus">
      <div class="row">
        <h2>
          <Award size={19} />
          Премия продавца
        </h2>
        <b>{unlocked ? rub(info.bonus.net) : info.hours + ' / 100 ч'}</b>
      </div>
      <progress max={unlocked ? info.plan : 100} value={info.hours} aria-label="Часы для премии" />
      <small>
        {unlocked
          ? `На руки · ${info.hours} ч из ${info.plan} ч по плану`
          : info.hours
            ? `До премии ещё ${100 - info.hours} ч · с учётом всей смены`
            : 'Начисляется со 100-го часа за весь месяц'}
      </small>
    </section>
  )
}

export function Projection({ data, today, hour }: DayProps) {
  const f = forecast(data, today, hour)
  return (
    <section class="card panel projection">
      <h2>
        <TrendingUp size={21} />
        Прогноз на месяц
      </h2>
      <strong>≈ {rub(Math.round(f.total / 100) * 100)}</strong>
      <div class="row">
        <span>Ещё по графику</span>
        <b>
          {f.shifts} {plural(f.shifts, 'смена', 'смены', 'смен')} · {f.hours} ч
        </b>
      </div>
      <div class="row">
        <span>Ещё с продаж</span>
        <b>{f.historyHours ? '≈ ' + rub(f.fees) : '—'}</b>
      </div>
      <small>
        {f.historyHours
          ? 'На руки с учётом графика 2/2 и доплат. Темп продаж рассчитан по завершённым сменам за последние 8 недель.'
          : 'Пока без будущих комиссий. Для оценки нужна хотя бы одна завершённая смена за последние 8 недель.'}
      </small>
    </section>
  )
}

export function DailySummary({ data, today, hour }: DayProps) {
  const d = daily(data, today, hour)
  if (!d.count && !d.shift) return null
  return (
    <details class="card shifts daily" key={today + String(hour >= 22)} open={hour >= 22}>
      <summary class="row">
        Итоги дня · {dateName(today)}
        <ChevronDown size={18} />
      </summary>
      <div class="row">
        <span>Чеки / вещи</span>
        <b>
          {d.count} / {d.items}
        </b>
      </div>
      <div class="row">
        <span>Средний чек</span>
        <b>{d.count ? rub(Math.round(d.sales / d.count)) : '—'}</b>
      </div>
      <div class="row">
        <span>UPT</span>
        <b>{d.count ? (d.items / d.count).toFixed(2).replace('.', ',') : '—'}</b>
      </div>
    </details>
  )
}
