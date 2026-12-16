import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2 } from 'lucide-preact'
import { without, type Data, type Sale, type Shift } from './model.ts'
import { titleCase, monthName, moveMonth, plural, dateName } from './dates.ts'
import { rub, rate, commission } from './pay.ts'

export type Sheet =
  | { type: 'sale'; sale?: Sale; date?: string }
  | { type: 'shift'; shift?: Shift; date?: string }
  | { type: 'day'; date: string }
  | { type: 'name' | 'start' }
  | { type: 'confirm'; title: string; text: string; action: string; replacement: Data; message: string }
export type Open = (s: Sheet) => void
export interface View {
  data: Data
  today: string
  open: Open
}
export function MonthArrows({ month, set }: { month: string; set: (month: string) => void }) {
  return (
    <div class="switch">
      <button
        type="button"
        aria-label="Предыдущий месяц"
        disabled={month === '1900-01'}
        onClick={() => set(moveMonth(month, -1))}
      >
        <ChevronLeft />
      </button>
      <strong>{titleCase(monthName(month))}</strong>
      <button
        type="button"
        aria-label="Следующий месяц"
        disabled={month === '2199-12'}
        onClick={() => set(moveMonth(month, 1))}
      >
        <ChevronRight />
      </button>
    </div>
  )
}
export function Heading({ title, add, label }: { title: string; add?: () => void; label?: string }) {
  return (
    <header>
      <h1>{title}</h1>
      {add && (
        <button class="add" aria-label={label} onClick={add}>
          <Plus />
        </button>
      )}
    </header>
  )
}
export const itemCount = (n: number) => n + ' ' + plural(n, 'вещь', 'вещи', 'вещей')
export function Delete({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" class="danger delete" aria-label={label} onClick={onClick}>
      <Trash2 size={19} />
    </button>
  )
}
export function deleteEntry(data: Data, item: Sale | Shift, open: Open) {
  const sale = 'items' in item
  const replacement = sale
    ? { ...data, sales: without(data.sales, item.id) }
    : { ...data, shifts: without(data.shifts, item.id) }
  const value = sale ? rub(item.amountCents) : item.paidHours + ' ч'
  open({
    type: 'confirm',
    title: sale ? 'Удалить продажу?' : 'Удалить смену?',
    text: dateName(item.date, true) + ' · ' + value + '. Отменить удаление нельзя.',
    action: 'Удалить',
    replacement,
    message: sale ? 'Продажа удалена' : 'Смена удалена'
  })
}
export function Receipt({ data, sale, open }: { data: Data; sale: Sale; open: Open }) {
  return (
    <div class="receipt">
      <button class="edit" aria-label="Изменить продажу" onClick={() => open({ type: 'sale', sale })}>
        <span>
          <small>{dateName(sale.date)}</small>
          <b>{rub(sale.amountCents)}</b>
        </span>
        <span>
          <small>
            {itemCount(sale.items)} · {rate(sale.items)}%
          </small>
          <strong>+{rub(commission(sale.amountCents, sale.items).net)}</strong>
        </span>
        <Pencil size={16} />
      </button>
      <Delete label="Удалить продажу" onClick={() => deleteEntry(data, sale, open)} />
    </div>
  )
}
