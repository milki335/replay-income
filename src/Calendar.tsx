import { CalendarDays, Clock3, Pencil, Plus } from 'lucide-preact'
import { addDays, dateName, dayOf, holiday, mondayIndex, monthDays, monthOf, monthEnd } from './dates.ts'
import { planned, latest } from './model.ts'
import { earnings, shiftPay, rub } from './pay.ts'
import { Heading, MonthArrows, Receipt, Delete, deleteEntry, type View } from './ui.tsx'

interface GridProps extends View {
  month: string
  set: (month: string) => void
  selected?: string[]
  toggle?: (d: string) => void
}
export function Grid({ data, today, open, month, set, selected, toggle }: GridProps) {
  const start = month + '-01'
  const offset = mondayIndex(start)
  const count = Math.ceil((monthDays(month).length + offset) / 7) * 7
  const shifts = new Map(data.shifts.map((s) => [s.date, s]))
  const sales = new Set(data.sales.map((s) => s.date))
  return (
    <>
      <MonthArrows month={month} set={set} />
      <div class="week">
        {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div class="grid">
        {Array.from({ length: count }, (_, i) => {
          const day = addDays(start, i - offset)
          if (monthOf(day) !== month) return <span key={day}>{dayOf(day)}</span>
          const plan = planned(day, data.settings.scheduleRules)
          const shift = shifts.get(day)
          const fact = shift && day <= today
          const extra = fact && !plan
          const partial = fact && shift.paidHours < 11
          const checked = selected?.includes(day)
          const desc = [
            dateName(day, true),
            plan && 'Работа 12 часов',
            fact && 'Добавлено ' + shift.paidHours + ' ч',
            extra && 'Вне плана',
            sales.has(day) && 'Продажи'
          ]
            .filter(Boolean)
            .join(', ')
          return (
            <button
              type="button"
              key={day}
              aria-label={desc}
              aria-pressed={checked}
              disabled={!!toggle && (day > today || !!shift)}
              class={[
                day < today ? 'past' : '',
                day === today ? 'today' : '',
                checked ? 'chosen' : ''
              ].join(' ')}
              onClick={() => (toggle ? toggle(day) : open({ type: 'day', date: day }))}
            >
              {dayOf(day)}
              <span class="dots">
                {plan && <i />}
                {fact && <i class={partial ? 'partial' : 'actual'} />}
                {extra && <i class="extra" />}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}
export function Calendar(props: GridProps) {
  const { data, today, open } = props
  const now = monthOf(today)
  const { hours, firstHours, secondHours } = earnings(data, now, today)
  const first = dayOf(today) <= 15
  return (
    <>
      <Heading title="Календарь" label="Записать смену" add={() => open({ type: 'shift' })} />
      <Grid {...props} />
      <div class="cards counters">
        <div class="card">
          <Clock3 />
          <span>Отработано</span>
          <b>{first ? firstHours : secondHours} ч</b>
          <small>
            {first ? '1–15' : '16–' + dayOf(monthEnd(now))} {dateName(today).split(' ')[1]}
          </small>
        </div>
        <div class="card">
          <CalendarDays />
          <span>Текущий месяц</span>
          <b>{hours} ч</b>
          <small>Оплачиваемые часы</small>
        </div>
      </div>
      <div class="legend">
        <span>
          <i />
          Работа 12 часов
        </span>
        <span>
          <i class="actual" />
          Полная
        </span>
        <span>
          <i class="partial" />
          Неполная
        </span>
        <span>
          <i class="extra" />
          Вне плана
        </span>
      </div>
    </>
  )
}

export function Day({ data, today, open, date }: View & { date: string }) {
  const shifts = data.shifts.filter((s) => s.date === date)
  const sales = data.sales.filter((s) => s.date === date).sort(latest)
  const plan = planned(date, data.settings.scheduleRules)
  return (
    <div class="day">
      <p>{plan ? 'Работа 12 часов · 10:00–22:00' : 'Выходной по графику'}</p>
      {plan && <small>11 оплачиваемых часов, 1 час обеда</small>}
      {holiday(date) && <p class="accent">Праздничный день · двойная ставка</p>}
      <h3>Смены</h3>
      {shifts.length ? (
        shifts.map((s) => (
          <div key={s.id} class="receipt">
            <button
              class="edit"
              aria-label="Изменить смену"
              onClick={() => open({ type: 'shift', shift: s })}
            >
              <span>
                <small>
                  {s.paidHours === 11 ? 'Полная' : 'Неполная'}
                  {!plan ? ' · вне плана' : ''}
                </small>
                <b>
                  {s.paidHours} ч · {rub(shiftPay(s).net)}
                </b>
              </span>
              <Pencil size={17} />
            </button>
            <Delete label="Удалить смену" onClick={() => deleteEntry(data, s, open)} />
          </div>
        ))
      ) : (
        <p class="hint">Смен пока нет</p>
      )}
      {date <= today && !shifts.length && (
        <button class="secondary" onClick={() => open({ type: 'shift', date })}>
          <Plus />
          Записать смену
        </button>
      )}
      <h3>Продажи</h3>
      {sales.length ? (
        sales.map((s) => <Receipt key={s.id} data={data} open={open} sale={s} />)
      ) : (
        <p class="hint">Продаж пока нет</p>
      )}
      {date <= today && (
        <button class="secondary" onClick={() => open({ type: 'sale', date })}>
          <Plus />
          Записать продажу
        </button>
      )}
      {date > today && <p class="hint">Запись откроется в день смены.</p>}
    </div>
  )
}
