// 本地 mock /api：按 PLAN 1.3 契约实现，仅供本地开发与验证，不是生产代码
// 密码：环境变量 MOCK_PASSWORD，默认 test123（仅本地）
import http from 'node:http'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_DATA = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/constants/defaultData.json'), 'utf8')
)

const clone = (o) => JSON.parse(JSON.stringify(o))
let stored = { ...clone(DEFAULT_DATA), updatedAt: new Date().toISOString() }
export let lastPostBody = null

function send(res, code, obj) {
  const body = JSON.stringify(obj)
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(body)
}
function readBody(req) {
  return new Promise((resolve) => {
    let s = ''
    req.on('data', (c) => (s += c))
    req.on('end', () => { try { resolve(JSON.parse(s || '{}')) } catch { resolve({}) } })
  })
}

export function createMockServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const authed = (req.headers.authorization || '').startsWith('Bearer mock-token-')
    if (url.pathname === '/api/auth' && req.method === 'POST') {
      const { password } = await readBody(req)
      if (password === (process.env.MOCK_PASSWORD || 'test123')) {
        return send(res, 200, { success: true, token: 'mock-token-' + Date.now(), kvBound: true, bindingName: 'NAV_DATA', envKeys: ['ADMIN_PASSWORD', 'NAV_DATA'], isDefaultPassword: false, tip: null })
      }
      return send(res, 401, { success: false, message: '密码错误' })
    }
    if (url.pathname === '/api/auth' && req.method === 'GET') {
      return send(res, 200, { authenticated: authed, kvBound: true, bindingName: 'NAV_DATA', envKeys: ['ADMIN_PASSWORD', 'NAV_DATA'] })
    }
    if (url.pathname === '/api/nav' && req.method === 'GET') {
      return send(res, 200, { success: true, source: 'cloudflare_kv', kvBound: true, ...(authed ? { bindingName: 'NAV_DATA', envKeys: ['ADMIN_PASSWORD', 'NAV_DATA'] } : {}), data: clone(stored) })
    }
    if (url.pathname === '/api/nav' && req.method === 'POST') {
      if (!authed) return send(res, 401, { success: false, message: '未授权' })
      const body = await readBody(req)
      lastPostBody = body
      if (body.baseUpdatedAt && body.baseUpdatedAt !== stored.updatedAt) {
        return send(res, 409, { success: false, conflict: true, currentUpdatedAt: stored.updatedAt })
      }
      const { baseUpdatedAt, ...rest } = body
      stored = { ...rest, updatedAt: new Date().toISOString() }
      return send(res, 200, { success: true, source: 'cloudflare_kv', kvBound: true, bindingName: 'NAV_DATA', updatedAt: stored.updatedAt, message: 'ok' })
    }
    if (url.pathname === '/api/music' && req.method === 'GET') {
      return send(res, 200, [
        { name: 'Mock Song A', author: 'Mock Artist', url: 'https://example.com/a.mp3', pic: '', lrc: '' },
        { name: 'Mock Song B', author: 'Mock Artist 2', url: 'https://example.com/b.mp3', pic: '', lrc: '' }
      ])
    }
    if (url.pathname === '/__debug/last-post') return send(res, 200, lastPostBody || {})
    return send(res, 404, { success: false, message: 'not found' })
  })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = process.env.MOCK_PORT || 8788
  createMockServer().listen(port, () => console.log(`mock api on http://localhost:${port} (password: MOCK_PASSWORD or test123)`))
}
