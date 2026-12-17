import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Trophy,
  X,
  Sparkles,
  ReceiptText,
  ShoppingBag,
  TrendingUp,
  CalendarDays
} from 'lucide-preact'
import { dateName, monthName, monthOf, titleCase, moveMonth } from '../src/dates.ts'
import { earnings, formatHours, rub } from '../src/pay.ts'
import type { Data } from '../src/model.ts'
import { itemCount } from '../src/ui.tsx'
import { records, recordNames, type Best, type Win } from './insights.ts'

const recordIcons = { receipt: ReceiptText, basket: ShoppingBag, day: TrendingUp, month: CalendarDays }
const value = (b: Best, number = b.value) => (b.category === 'basket' ? itemCount(number) : rub(number))
const when = (b: Best) => (b.category === 'month' ? titleCase(monthName(b.date)) : dateName(b.date, true))

function usePopup() {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
    }
  }, [])
  return ref
}

export function Celebration({ wins, close }: { wins: Win[]; close: () => void }) {
  const ref = usePopup()
  return (
    <dialog class="prize" ref={ref} aria-label="Новый рекорд" onCancel={close} onClick={close}>
      <Trophy size={58} strokeWidth={1.2} />
      <h2>{wins.length === 1 ? 'Новый рекорд' : 'Новые рекорды'}</h2>
      {wins.map((b) => (
        <div key={b.category} class="winner">
          <span>{recordNames[b.category]}</span>
          <strong>{value(b)}</strong>
          <small>
            Было {value(b, b.previous)} · <b>+{value(b, b.value - b.previous)}</b>
          </small>
          <small>{when(b)}</small>
        </div>
      ))}
      <button class="primary">Готово</button>
    </dialog>
  )
}

type Props = { data: Data; month: string; today: string }
export function Highlights({ data, today, month }: Props) {
  const best = useMemo(() => records(data, today), [data, today])
  const info = earnings(data, month, today)
  const [report, show] = useState(false)
  const shifts = data.shifts.filter((s) => monthOf(s.date) === month && s.date <= today).length
  return (
    <>
      <div class="averages card">
        <small>За смену на руки</small>
        <b>{shifts ? rub(Math.round(info.month.net / shifts)) : '—'}</b>
      </div>
      {info.month.net > 0 && (
        <button class="recap" onClick={() => show(true)}>
          <Sparkles size={20} />
          Итоги месяца
          <ChevronRight size={20} />
        </button>
      )}
      {report && <Report data={data} today={today} month={month} close={() => show(false)} />}
      <details class="card shifts records">
        <summary class="row">
          <Trophy size={19} />
          Личные рекорды<span>За всё время</span>
          <ChevronRight size={17} />
        </summary>
        {best.map((b) => {
          const Icon = recordIcons[b.category]
          const result = b.category === 'basket' ? b.value + ' в.' : rub(b.value)
          return (
            <div class="row" key={b.category}>
              <Icon size={18} aria-hidden="true" />
              <span>
                {recordNames[b.category]}
                <small>{b.value ? when(b) : 'Пока нет записей'}</small>
              </span>
              <b>{b.value ? result : '—'}</b>
            </div>
          )
        })}
      </details>
    </>
  )
}

function Report({ data, today, month, close }: Props & { close: () => void }) {
  const ref = usePopup()
  const [page, go] = useState(0)
  const touch = useRef<number>()
  const entries = {
    ...data,
    sales: data.sales.filter((s) => monthOf(s.date) === month && s.date <= today),
    shifts: data.shifts.filter((s) => monthOf(s.date) === month && s.date <= today)
  }
  const total = earnings(entries, month, today)
  const previous = earnings(data, moveMonth(month, -1), today)
  const [receipt, basket, day] = records(entries, today)
  const earned = records(data, today).filter((b) => b.value && monthOf(b.date) === month)
  const diff = total.month.net - previous.month.net
  const sales = entries.sales.reduce((sum, s) => sum + s.amountCents, 0)
  const items = entries.sales.reduce((sum, s) => sum + s.items, 0)
  const pages = [
    [
      'Доход на руки',
      rub(total.month.net),
      `Смены — ${entries.shifts.length} · Часы — ${formatHours(total.hours)}`,
      previous.month.net ? `К прошлому полному месяцу  ${diff < 0 ? '−' : '+'}${rub(Math.abs(diff))}` : ''
    ],
    [
      'Продажи',
      rub(sales),
      `Чеки — ${entries.sales.length} · Вещи — ${items}`,
      'Комиссия на руки  ' + rub(total.sales.net)
    ],
    ...(sales
      ? [
          ['Лучший день продаж', value(day), when(day), 'Самый дорогой чек  ' + value(receipt)],
          [
            'Больше всего вещей в чеке',
            value(basket),
            when(basket),
            'Средний чек  ' + rub(Math.round(sales / entries.sales.length))
          ]
        ]
      : []),
    ...(earned.length
      ? [
          [
            'Личные рекорды',
            String(earned.length) + ' из 4',
            earned.map((b) => recordNames[b.category]).join(' · '),
            'За всё время'
          ]
        ]
      : [])
  ]
  const [label, number, detail, extra] = pages[page]
  const step = (direction: number) => go(Math.max(0, Math.min(pages.length - 1, page + direction)))
  return (
    <dialog
      ref={ref}
      class="prize story"
      aria-label="Итоги месяца"
      onCancel={close}
      onTouchStart={(e) => {
        touch.current = e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        const delta = (touch.current ?? 0) - e.changedTouches[0].clientX
        if (Math.abs(delta) > 50) step(Math.sign(delta))
      }}
    >
      <div class="row">
        <b>{titleCase(monthName(month))}</b>
        <button aria-label="Закрыть" onClick={close}>
          <X />
        </button>
      </div>
      <div class="winner" key={page}>
        <Award size={46} />
        <h2>{label}</h2>
        <strong>{number}</strong>
        <p>{detail}</p>
        <p>{extra}</p>
      </div>
      <div class="row">
        <button aria-label="Назад" onClick={() => step(-1)} disabled={!page}>
          <ChevronLeft />
        </button>
        {page + 1} / {pages.length}
        <button aria-label="Далее" onClick={() => step(1)} disabled={page === pages.length - 1}>
          <ChevronRight />
        </button>
      </div>
    </dialog>
  )
}
