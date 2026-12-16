import { render } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { House, CalendarDays, ChartColumn, Settings as Gear } from 'lucide-preact'
import { localDay, monthOf } from './dates.ts'
import type { Data } from './model.ts'
import { load, save, type Snapshot } from './storage.ts'
import type { Sheet } from './ui.tsx'
import { Home } from './Home.tsx'
import { Calendar } from './Calendar.tsx'
import { Sales } from './Sales.tsx'
import { Settings } from './Settings.tsx'
import { Modal } from './Editors.tsx'
import './styles.css'

const tabs = [
  { name: 'Главная', Icon: House },
  { name: 'Календарь', Icon: CalendarDays },
  { name: 'Продажи', Icon: ChartColumn },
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
  const [calendar, setCalendar] = useState('')
  const [sales, setSales] = useState('')
  const [stack, setStack] = useState<Sheet[]>([])
  const [toast, notify] = useState('')
  const [pending, busy] = useState(false)
  const writing = useRef(false)
  const sheet = stack.at(-1)
  const open = (s: Sheet) => {
    fail('')
    setStack([...stack, s])
  }
  function close() {
    if (writing.current) return
    fail('')
    setStack(stack.slice(0, -1))
  }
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
    const timer = setInterval(() => clock(new Date()), 15000)
    window.addEventListener('pageshow', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refresh)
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
      notify(message)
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
          <Home {...view} hour={now.getHours()} />
        ) : tab === 1 ? (
          <Calendar {...view} month={calendar || monthOf(today)} set={setCalendar} />
        ) : tab === 2 ? (
          <Sales {...view} month={sales || monthOf(today)} set={setSales} />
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
              if (tab === i) {
                setCalendar('')
                setSales('')
              }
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
      {toast && (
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
