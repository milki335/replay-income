import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const worker = readFileSync('scripts/worker.js', 'utf8')
const root = process.argv[2] === 'beta' ? 'docs/beta/' : 'docs/'
const files = readdirSync(root.slice(0, -1), { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => (e.parentPath + '/' + e.name).replaceAll('\\', '/').slice(root.length))
  .filter((path) => !['sw.js', '.nojekyll'].includes(path) && !path.startsWith('beta/'))
  .sort()
const hash = createHash('sha256').update(worker)
for (const file of files) hash.update(file).update(readFileSync(root + file))
writeFileSync(
  root + 'sw.js',
  worker.replace('__FILES__', JSON.stringify(files)).replace('__HASH__', hash.digest('hex').slice(0, 20))
)
if (root === 'docs/') writeFileSync('docs/.nojekyll', '')
