// 验证：对 mock 按 PLAN 契约走 登录→加载→整表保存→冲突，并做源码静态检查
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createMockServer } from './mock-api.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`) }

const server = createMockServer()
await new Promise((r) => server.listen(8899, r))
const B = 'http://localhost:8899'
const j = async (path, opts = {}) => { const res = await fetch(B + path, opts); let body = null; try { body = await res.json() } catch {} return { status: res.status, body } }
const H = (token) => ({ 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) })

// 1. 登录流程代码路径（经 mock 契约验证）
let r = await j('/api/auth', { method: 'POST', headers: H(), body: JSON.stringify({ username: 'admin', password: 'wrong' }) })
check('登录-错误密码返回 401', r.status === 401)
r = await j('/api/auth', { method: 'POST', headers: H(), body: JSON.stringify({ username: '任意用户名', password: 'test123' }) })
check('登录-只验 password 成功拿 token', r.status === 200 && r.body.success && !!r.body.token)
const token = r.body.token
r = await j('/api/auth', { headers: H(token) })
check('GET /api/auth 静默验活', r.body.authenticated === true)

// 2. GET /api/nav 加载
r = await j('/api/nav', { headers: H(token) })
const dataKeys = Object.keys(r.body.data).sort()
check('GET /api/nav 返回整表 data', r.body.success && Array.isArray(r.body.data.links) && Array.isArray(r.body.data.sites) && Array.isArray(r.body.data.categories), 'keys=' + dataKeys.join(','))
const updatedAt = r.body.data.updatedAt

// 3. 整表 POST：字段不增不减（除 baseUpdatedAt）
const postBody = { ...r.body.data, baseUpdatedAt: updatedAt }
r = await j('/api/nav', { method: 'POST', headers: H(token), body: JSON.stringify(postBody) })
check('POST /api/nav 整表保存成功并回 updatedAt', r.status === 200 && r.body.success && !!r.body.updatedAt)
const last = await j('/__debug/last-post')
const sentKeys = Object.keys(last.body).sort()
const expectKeys = [...dataKeys, 'baseUpdatedAt'].sort()
check('POST 体字段集合 = GET data 字段 + baseUpdatedAt', JSON.stringify(sentKeys) === JSON.stringify(expectKeys), 'sent=' + sentKeys.join(','))

// 4. 乐观锁冲突
r = await j('/api/nav', { method: 'POST', headers: H(token), body: JSON.stringify(postBody) })
check('过期 baseUpdatedAt 返回 409 + conflict:true', r.status === 409 && r.body.conflict === true)

// 5. music 测试接口
r = await j('/api/music?server=netease&type=playlist&id=7452421335&api=/api/music')
check('GET /api/music 返回歌单数组', Array.isArray(r.body) && r.body.length > 0)

// 6. 源码静态检查
function walk(dir) { return readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p] }) }
const src = walk(join(root, 'src')).filter((f) => /\.(vue|ts|js)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n')
for (const [name, needle] of [
  ['源码含 POST /api/auth 登录路径', "req('/api/auth'"],
  ['源码含 /api/nav 整表读写', "'/api/nav'"],
  ['token 键 wuming_admin_token', 'wuming_admin_token'],
  ['保存带 baseUpdatedAt', 'baseUpdatedAt'],
  ['409 冲突处理', '409'],
  ['本地缓存 wuming_cached_', 'wuming_cached_'],
  ['快照键 wuming_config_snapshots', 'wuming_config_snapshots'],
  ['主题键 admin_theme', 'admin_theme']
]) check(name, src.includes(needle))
check('源码无上游业务接口路径残留（/api/v1、/api/admin、payment、channels 等）', !(/\/api\/v1|\/api\/admin|channelMonitor|stripe|airwallex/i.test(src)))

server.close()
const failed = results.filter((x) => !x.ok)
console.log(`\n共 ${results.length} 项，失败 ${failed.length} 项`)
process.exit(failed.length ? 1 : 0)
