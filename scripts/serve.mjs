import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const types = {
  png: 'image/png',
  html: 'text/html;charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  webmanifest: 'application/manifest+json'
}
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname
    if (!path.startsWith('/replay-income/')) throw Error()
    const file = path.slice('/replay-income/'.length) + (path.endsWith('/') ? 'index.html' : '')
    if (!/^[a-zA-Z0-9./_-]+$/.test(file) || file.includes('..')) throw Error()
    let body = await readFile('docs/' + file)
    if (req.url === '/replay-income/sw.js?upgrade')
      body = body.toString().replace('const version = prefix +', "const version = prefix + 'upgrade-' +")
    res.writeHead(200, { 'Content-Type': types[file.split('.').at(-1)], 'Cache-Control': 'no-cache' })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end()
  }
}).listen(4195, '127.0.0.1')
