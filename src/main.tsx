import { render } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { House, ChartColumn, Settings as Gear } from 'lucide-preact'
import { localDay, monthOf } from './dates.ts'
import { without, type Data, type Sale } from './model.ts'
import { beta } from './edition.ts'
import { newRecords, type Win } from '../beta/insights.ts'
import { Celebration } from '../beta/Records.tsx'
import { commission, rub } from './pay.ts'
import { load, save, type Snapshot } from './storage.ts'
import type { Sheet } from './ui.tsx'
import { Home } from './Home.tsx'
import { Statistics } from './Statistics.tsx'
import { Settings } from './Settings.tsx'
import { Modal } from './Editors.tsx'
import './styles.css'

const tabs = [
  { name: 'Главная', Icon: House },
  { name: 'Статистика', Icon: ChartColumn },
  { name: 'Настройки', Icon: Gear }
]
const issue = (e: unknown) =>
  e instanceof Error && !(e instanceof DOMException)
    ? e.message
    : 'Нет доступа к хранилищу. Проверьте свободное место и разрешение на хранение данных.'

function App() {
  const [snapshot, update] = useState<Snapshot>()
  const [error, fail] = useState('')
  const [tab, select] = useState(0)
  const [now, clock] = useState(new Date())
  const today = localDay(now)
  const [statsMonth, setStatsMonth] = useState('')
  const [stack, setStack] = useState<Sheet[]>([])
  const [toast, notify] = useState('')
  const [wins, celebrate] = useState<Win[]>([])
  const [recent, remember] = useState<{ sale: Sale; revision: number }>()
  const sale = recent?.revision === snapshot?.revision ? recent?.sale : undefined
  const [pending, busy] = useState(false)
  const writing = useRef(false)
  const sheet = stack.at(-1)
  const open = (s: Sheet) => {
    fail('')
    remember(undefined)
    notify('')
    setStack([...stack, s])
  }
  function close() {
    if (writing.current) return
    fail('')
    setStack(stack.slice(0, -1))
  }
  useEffect(() => {
    if (!sale || wins.length) return
    const timer = setTimeout(() => remember(undefined), 5500)
    return () => clearTimeout(timer)
  }, [sale, wins])
  useEffect(() => {
    const refresh = () => {
      clock(new Date())
      if (!sheet && !writing.current)
        load()
          .then((next) => {
            update((prev) => (prev && prev.revision >= next.revision ? prev : next))
          })
          .catch((e) => fail(issue(e)))
    }
    refresh()
    let timer: number
    const tick = () => {
      const current = new Date()
      clock(current)
      const next = new Date(current)
      next.setHours(current.getHours() + 1, 0, 0, 0)
      timer = window.setTimeout(tick, Math.max(100, next.getTime() - current.getTime()))
    }
    tick()
    window.addEventListener('pageshow', refresh)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [!!sheet])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => notify(''), 2200)
    return () => clearTimeout(t)
  }, [toast])
  async function commit(data: Data, message: string) {
    if (writing.current || !snapshot) return
    writing.current = true
    busy(true)
    try {
      const saved = await save(data, snapshot.revision)
      update(saved)
      setStack([])
      fail('')
      const addedSale = beta && sheet?.type === 'sale' && !sheet.sale ? saved.data.sales.at(-1) : undefined
      if (beta && (addedSale || (sheet?.type === 'shift' && !sheet.shift))) {
        celebrate(newRecords(snapshot.data, saved.data, today))
      }
      remember(addedSale ? { sale: addedSale, revision: saved.revision } : undefined)
      notify(addedSale ? '' : message)
      if (sheet?.type === 'shift' || sheet?.type === 'sale')
        void navigator.storage?.persist?.().catch(() => false)
    } catch (e) {
      fail(issue(e))
    } finally {
      writing.current = false
      busy(false)
    }
  }
  if (!snapshot)
    return (
      <main>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button class="secondary" onClick={() => location.reload()}>
              Повторить
            </button>
          </>
        ) : (
          <span class="logo">REPLAY</span>
        )}
      </main>
    )
  const view = { data: snapshot.data, today, open }
  return (
    <>
      <main key={tab}>
        {tab === 0 ? (
          <Home {...view} hour={now.getHours()} recent={sale} />
        ) : tab === 1 ? (
          <Statistics {...view} month={statsMonth || monthOf(today)} set={setStatsMonth} />
        ) : (
          <Settings {...view} />
        )}
        {!sheet && error && <p role="alert">{error}</p>}
      </main>
      <nav aria-label="Навигация">
        {tabs.map(({ name, Icon }, i) => (
          <button
            key={i}
            aria-current={tab === i ? 'page' : undefined}
            onClick={() => {
              if (tab === i) setStatsMonth('')
              select(i)
              window.scrollTo(0, 0)
            }}
          >
            <Icon size={24} fill={tab === 0 && i === 0 ? 'currentColor' : 'none'} />
            {name}
          </button>
        ))}
      </nav>
      {sheet && (
        <Modal
          key={stack.length}
          {...view}
          sheet={sheet}
          error={error}
          pending={pending}
          commit={commit}
          close={close}
        />
      )}
      {beta && wins.length > 0 && <Celebration wins={wins} close={() => celebrate([])} />}
      {beta && sale && !wins.length && !sheet && (
        <div class="toast undo" role="status">
          +{rub(commission(sale.amountCents, sale.items).net)}
          <button
            disabled={pending}
            onClick={() =>
              commit({ ...view.data, sales: without(view.data.sales, sale.id) }, 'Продажа отменена')
            }
          >
            Отменить
          </button>
        </div>
      )}
      {toast && !wins.length && (
        <div class="toast" role="status">
          {toast}
        </div>
      )}
    </>
  )
}
render(<App />, document.getElementById('app')!)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('./sw.js', { updateViaCache: 'none' })
    .then((registration) => {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && navigator.onLine) void registration.update().catch(() => {})
      })
    })
    .catch(() => {
      const warning = document.createElement('p')
      warning.className = 'toast'
      warning.textContent = 'Офлайн-режим недоступен. Откройте приложение снова при наличии сети.'
      document.body.append(warning)
    })
}
