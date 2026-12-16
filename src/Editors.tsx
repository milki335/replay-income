import { useEffect, useRef, useState } from 'preact/hooks'
import { CalendarDays, Minus, Plus, X, Trash2 } from 'lucide-preact'
import type { ComponentChildren } from 'preact'
import {
  newEntry,
  upsert,
  changeStart,
  validName,
  firstDay,
  type Data,
  type Sale,
  type Shift
} from './model.ts'
import { dateName, monthOf, holiday, validDay } from './dates.ts'
import { commission, rate, rub, priceInput, parsePrice, shiftPay } from './pay.ts'
import { Day, Grid } from './Calendar.tsx'
import { deleteEntry, type View, type Sheet } from './ui.tsx'

type Editor = View & { commit: (data: Data, message: string) => void }
function Counter({
  name,
  value,
  set,
  max
}: {
  name: string
  value: number
  set: (n: number) => void
  max: number
}) {
  return (
    <div>
      <span class="label">{name}</span>
      <div class="counter">
        <button type="button" aria-label="Уменьшить" disabled={value <= 1} onClick={() => set(value - 1)}>
          <Minus size={20} />
        </button>
        <b>{value}</b>
        <button type="button" aria-label="Увеличить" disabled={value >= max} onClick={() => set(value + 1)}>
          <Plus size={20} />
        </button>
      </div>
    </div>
  )
}
function DateField({
  value,
  set,
  max,
  label = 'Дата'
}: {
  value: string
  set: (s: string) => void
  max?: string
  label?: string
}) {
  return (
    <label>
      {label}
      <span class="date-field">
        <CalendarDays size={19} />
        <span aria-hidden="true">{value ? value.split('-').reverse().join('.') : 'Выберите дату'}</span>
        <input
          type="date"
          min={firstDay}
          max={max || '2199-12-31'}
          required
          value={value}
          onInput={(e) => set(e.currentTarget.value)}
        />
      </span>
    </label>
  )
}
function Submit({
  disabled,
  children = 'Сохранить'
}: {
  disabled?: boolean
  children?: ComponentChildren
}) {
  return (
    <button class="primary" disabled={disabled} type="submit">
      {children}
    </button>
  )
}
function SaleForm({
  data,
  today,
  sale,
  initial,
  open,
  commit
}: Editor & { sale?: Sale; initial?: string }) {
  const [date, setDate] = useState(sale?.date ?? initial ?? today)
  const [price, setPrice] = useState(sale ? priceInput(sale.amountCents) : '')
  const [items, setCount] = useState(sale?.items ?? 1)
  const amountCents = parsePrice(price)
  const enabled = validDay(date) && date <= today && amountCents > 0
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (enabled)
          commit(
            {
              ...data,
              sales: upsert(data.sales, { ...(sale ?? newEntry(date)), date, amountCents, items })
            },
            sale ? 'Продажа изменена' : 'Продажа записана'
          )
      }}
    >
      <DateField value={date} set={setDate} max={today} />
      <label>
        Сумма чека, ₽
        <input
          inputMode="decimal"
          placeholder="0,00"
          required
          value={price}
          onInput={(e) => setPrice(e.currentTarget.value)}
          autoComplete="off"
        />
      </label>
      {price && !amountCents && (
        <small role="alert">Введите сумму больше нуля, до двух знаков после запятой.</small>
      )}
      <Counter name="Количество вещей" value={items} set={setCount} max={999999} />
      <div class="summary row">
        Комиссия {rate(items)}% на руки <b>{rub(commission(amountCents, items).net)}</b>
      </div>
      <Submit disabled={!enabled} />
      {sale && (
        <button type="button" class="danger remove" onClick={() => deleteEntry(data, sale, open)}>
          <Trash2 />
          Удалить продажу
        </button>
      )}
    </form>
  )
}
function ShiftForm(props: Editor & { shift?: Shift; initial?: string }) {
  const { today, data, commit, shift, initial, open } = props
  const [date, setDate] = useState(shift?.date ?? initial ?? today)
  const [month, setMonth] = useState(monthOf(date))
  const [mode, choose] = useState(shift && shift.paidHours < 11 ? 1 : 0)
  const [hours, setHours] = useState(shift?.paidHours ?? 5)
  const [days, setDays] = useState<string[]>([])
  const paidHours = mode === 0 ? 11 : hours
  const busy = data.shifts.some((s) => s.date === date && s.id !== shift?.id && date !== shift?.date)
  const multi = mode === 2
  const enabled = multi ? days.length > 0 : validDay(date) && date <= today && !busy
  const toggle = (d: string) => setDays(days.includes(d) ? days.filter((day) => day !== d) : [...days, d])
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!enabled) return
        const shifts = multi
          ? [...data.shifts, ...days.map((d) => ({ ...newEntry(d), paidHours: 11 }))]
          : upsert(data.shifts, { ...(shift ?? newEntry(date)), date, paidHours })
        commit({ ...data, shifts }, multi ? 'Смены добавлены' : shift ? 'Смена изменена' : 'Смена записана')
      }}
    >
      <div>
        <span class="label">Тип смены</span>
        <div class="segment">
          {['Полная', 'Неполная', 'Несколько'].slice(0, shift ? 2 : 3).map((s, i) => (
            <button type="button" key={i} aria-pressed={mode === i} onClick={() => choose(i)}>
              {s}
            </button>
          ))}
        </div>
      </div>
      {multi ? (
        <div class="multi">
          <p class="hint">
            Выберите даты полных смен по 11 оплачиваемых часов. График не изменится. Дни с записями смен
            недоступны.
          </p>
          <Grid {...props} month={month} set={setMonth} selected={days} toggle={toggle} />
          <p>Выбрано дней — {days.length}</p>
        </div>
      ) : (
        <>
          <DateField value={date} set={setDate} max={today} />
          {mode === 1 ? (
            <Counter name="Оплачиваемые часы" value={hours} set={setHours} max={11} />
          ) : (
            <p class="hint">10:00–22:00 · 11 оплачиваемых часов, 1 час обеда</p>
          )}
          {busy ? (
            <p role="alert">На эту дату уже есть смена. Её можно изменить в календаре.</p>
          ) : (
            <div class="summary row">
              <span>За часы на руки{holiday(date) && <small>Праздник · ставка ×2</small>}</span>
              <b>{rub(shiftPay({ date, paidHours }).net)}</b>
            </div>
          )}
        </>
      )}
      <Submit disabled={!enabled}>{multi ? 'Добавить смены' : 'Сохранить'}</Submit>
      {shift && (
        <button type="button" class="danger remove" onClick={() => deleteEntry(data, shift, open)}>
          <Trash2 />
          Удалить смену
        </button>
      )}
    </form>
  )
}
function ProfileForm({ data, today, commit, name }: Editor & { name: boolean }) {
  const [value, set] = useState(name ? data.settings.name : data.settings.cycleStartDate)
  const ok = name ? validName(value) : validDay(value)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (ok)
          commit(
            name
              ? { ...data, settings: { ...data.settings, name: value.trim() } }
              : changeStart(data, value, today),
            'Настройки сохранены'
          )
      }}
    >
      {name ? (
        <label>
          Имя
          <input value={value} required maxLength={50} onInput={(e) => set(e.currentTarget.value)} />
        </label>
      ) : (
        <>
          <DateField label="Первый день цикла 2/2" value={value} set={set} />
          <p class="hint">
            Фактические смены и прошлые расчёты сохранятся. Перестроятся только будущие плановые смены.
          </p>
        </>
      )}
      <Submit disabled={!ok} />
    </form>
  )
}
export function Modal(
  props: Editor & { sheet: Sheet; close: () => void; error: string; pending: boolean }
) {
  const ref = useRef<HTMLDialogElement>(null)
  const { sheet: s, close, error, pending, commit } = props
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = ''
    }
  }, [])
  const title =
    s.type === 'sale'
      ? s.sale
        ? 'Изменить продажу'
        : 'Запись продажи'
      : s.type === 'shift'
        ? s.shift
          ? 'Изменить смену'
          : 'Запись смены'
        : s.type === 'confirm'
          ? s.title
          : s.type === 'day'
            ? dateName(s.date, true)
            : s.type === 'name'
              ? 'Имя'
              : 'Старт графика'
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-labelledby="sheet-title"
      onClick={(e) => {
        if (e.target === ref.current && e.clientY < ref.current!.getBoundingClientRect().top) close()
      }}
    >
      <div class="sheet">
        <div class="sheet-head">
          <button aria-label="Закрыть" disabled={pending} onClick={close}>
            <X />
          </button>
          <h2 id="sheet-title">{title}</h2>
        </div>
        <fieldset disabled={pending}>
          {s.type === 'sale' ? (
            <SaleForm {...props} sale={s.sale} initial={s.date} />
          ) : s.type === 'shift' ? (
            <ShiftForm {...props} shift={s.shift} initial={s.date} />
          ) : s.type === 'day' ? (
            <Day {...props} date={s.date} />
          ) : s.type === 'confirm' ? (
            <div class="confirm">
              <p>{s.text}</p>
              <button class="primary" onClick={() => commit(s.replacement, s.message)}>
                {s.action}
              </button>
              <button class="secondary" onClick={close}>
                Отмена
              </button>
            </div>
          ) : (
            <ProfileForm {...props} name={s.type === 'name'} />
          )}
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </div>
    </dialog>
  )
}
