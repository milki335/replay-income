import { CalendarDays, Download, Upload, Trash2, ChevronRight } from 'lucide-preact'
import { useRef, useState } from 'preact/hooks'
import { backup, restore, empty } from './model.ts'
import { download } from './storage.ts'
import { coverage } from './dates.ts'
import { Heading, type View } from './ui.tsx'
import { beta } from './edition.ts'

export function Settings({ data, today, open }: View) {
  const file = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  async function read(f?: File) {
    if (!f) return
    setError('')
    try {
      if (f.size > 50 * 1024 * 1024) throw new Error('Размер файла превышает 50 МБ.')
      const replacement = restore(await f.text())
      open({
        type: 'confirm',
        title: 'Заменить все данные?',
        text: `В копии смен — ${replacement.shifts.length}, чеков — ${replacement.sales.length}. Все текущие записи, имя и история графика будут заменены. Отменить действие нельзя.`,
        replacement,
        action: 'Заменить данные',
        message: 'Копия восстановлена'
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось открыть файл.')
    }
  }
  return (
    <>
      <Heading title="Настройки" />
      <button class="card setting profile" onClick={() => open({ type: 'name' })}>
        <img src="./icons/apple-touch-icon.png" alt="" />
        <strong>{data.settings.name}</strong>
        <ChevronRight />
      </button>
      {!beta && (
        <>
          <h3>График</h3>
          <button class="card setting" onClick={() => open({ type: 'start' })}>
            <CalendarDays />
            <span>
              Старт графика<small>{data.settings.cycleStartDate.split('-').reverse().join('.')}</small>
            </span>
            <ChevronRight />
          </button>
          <p class="hint">
            Фактические смены и прошлые расчёты сохранятся. Перестроятся только будущие плановые смены.
          </p>
        </>
      )}
      <h3>Данные</h3>
      {beta && (
        <p class="hint">
          Replay BETA хранит записи отдельно. Чтобы перенести смены и чеки, экспортируйте копию в основном
          REPLAY и импортируйте её здесь.
        </p>
      )}
      <section class="card">
        <button class="setting" onClick={() => download(backup(data), today)}>
          <Download />
          <span>
            Экспорт данных<small>Резервная копия (JSON)</small>
          </span>
          <ChevronRight />
        </button>
        <button class="setting" onClick={() => file.current?.click()}>
          <Upload />
          <span>
            Импорт данных<small>Заменить текущие записи</small>
          </span>
          <ChevronRight />
        </button>
        <input
          type="file"
          hidden
          ref={file}
          accept=".json,application/json"
          onChange={(e) => {
            void read(e.currentTarget.files?.[0])
            e.currentTarget.value = ''
          }}
        />
      </section>
      {error && <p role="alert">{error}</p>}
      <button
        class="card setting danger erase"
        onClick={() =>
          open({
            type: 'confirm',
            title: 'Очистить все данные?',
            text: 'Все смены и продажи на этом устройстве будут удалены, имя и график сброшены. Восстановление возможно только из резервной копии.',
            replacement: empty(),
            action: 'Очистить всё',
            message: 'Данные очищены'
          })
        }
      >
        <Trash2 />
        <span>
          Очистить все данные<small>Это действие нельзя отменить</small>
        </span>
      </button>
      <p class="hint">
        Записи хранятся только на этом устройстве. Перед удалением приложения или очисткой Safari сохраните
        резервную копию.
      </p>
      <p class="hint">
        Производственный календарь РФ с переносами выплат — {coverage} гг. Для других лет точные даты выплат
        не указаны.
      </p>
    </>
  )
}
