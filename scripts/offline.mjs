import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const worker = readFileSync('scripts/worker.js', 'utf8')
const files = readdirSync('docs', { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => (e.parentPath + '/' + e.name).replaceAll('\\', '/').replace(/^docs\//, ''))
  .filter((path) => !['sw.js', '.nojekyll'].includes(path))
  .sort()
const hash = createHash('sha256').update(worker)
for (const file of files) hash.update(file).update(readFileSync('docs/' + file))
writeFileSync(
  'docs/sw.js',
  worker.replace('__FILES__', JSON.stringify(files)).replace('__HASH__', hash.digest('hex').slice(0, 20))
)
writeFileSync('docs/.nojekyll', '')
