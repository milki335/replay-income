import { empty, restore, validate, type Data } from './model.ts'

const store = 'ledger'
const legacy = 'kirill-income-local-v1'
export interface Snapshot {
  data: Data
  revision: number
}

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('replay-income' + new URL('.', location.href).pathname, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(store)
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error('Закройте другие вкладки REPLAY и повторите попытку.'))
    req.onsuccess = () => resolve(req.result)
  })
}

// One read-modify-write transaction. Abort stale writes from other tabs or an old editor.
async function transact(next?: Snapshot) {
  const db = await open()
  try {
    return await new Promise<Snapshot>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite')
      const bucket = tx.objectStore(store)
      const read = bucket.get('current')
      let result: Snapshot
      let error: unknown
      let migrated = false
      read.onsuccess = () => {
        try {
          const current = read.result as Snapshot | undefined
          const revision = current?.revision ?? 0
          if (next && revision !== next.revision)
            throw new Error('Записи изменились в другой вкладке. Закройте форму и повторите действие.')
          if (next) {
            result = { revision: revision + 1, data: validate(next.data) }
          } else if (current) {
            result = { revision, data: validate(current.data) }
            return
          } else {
            const saved = import.meta.env.MODE === 'beta' ? null : localStorage.getItem(legacy)
            result = { revision, data: saved ? restore(saved) : empty() }
            migrated = !!saved
          }
          bucket.put(result, 'current')
        } catch (e) {
          error = e
          tx.abort()
        }
      }
      tx.oncomplete = () => {
        if (migrated) {
          try {
            localStorage.removeItem(legacy)
          } catch {
            /* IndexedDB is authoritative */
          }
        }
        resolve(result)
      }
      tx.onabort = () => reject(error || tx.error)
    })
  } finally {
    db.close()
  }
}
export const load = () => transact()
export const save = (data: Data, revision: number) => transact({ data, revision })
export function download(content: string, day: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = (import.meta.env.MODE === 'beta' ? 'replay-beta-' : 'replay-') + day + '.json'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
