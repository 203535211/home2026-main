// [MPA] 入口生成器：按 src/pages.ts 的 PAGES 注册表（唯一来源）生成每页的
//   - HTML 入口：概览 → 根 index.html；其余 → <slug>/index.html；登录 → login/index.html
//   - 入口脚本：src/entries/<name>.ts（受保护页走 bootPage，登录页走 bootLogin）
// HTML 内含：首屏前主题内联脚本（防闪烁）+ data-boot-placeholder 启动占位
// （与 FIX-3 视觉同色的框架骨架：侧边栏/顶栏/卡片轮廓，Vue 挂载后即被替换）。
// 用法：node scripts/gen-entries.mjs —— 页面增减先改 src/pages.ts，再跑本脚本，最后 npm run build。
// 注意：本脚本只生成入口文件，不改任何视图/组件；重复运行幂等覆盖。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

// 从 pages.ts 解析 PAGES（slug/title）+ 登录标题，避免双处维护清单
const pagesSrc = readFileSync(join(ROOT, 'src/pages.ts'), 'utf8')
const pages = [...pagesSrc.matchAll(/\{\s*slug:\s*'([^']*)',\s*title:\s*'([^']*)'\s*\}/g)]
  .map((m) => ({ slug: m[1], title: m[2] }))
if (!pages.length) throw new Error('未能从 src/pages.ts 解析出 PAGES，请检查格式')

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const entryName = (slug) => (slug === '' ? 'overview' : slug)
// 现行 slug 均为单词，可由 cap 直接推导视图名；若将来出现连字符 slug，在此加显式映射
const VIEW_OVERRIDES = {}
const viewName = (slug) => VIEW_OVERRIDES[slug] || `${cap(entryName(slug))}View`

// [FIX-12] 主题默认浅色：无存储偏好时用 'light'（不跟随系统）。一次性迁移——版本标记
// admin_theme_default_v=2 不存在时，先清掉两个旧主题键（旧默认深色，本机多半已存 dark 值）
// 再落标记；标记存在后不再清，用户手动切换的偏好正常持久。判断口径与 src/stores/app.ts 一致。
const THEME_SCRIPT = `<script>try{if(!localStorage.getItem('admin_theme_default_v')){localStorage.removeItem('admin_theme');localStorage.removeItem('wuming_admin_theme');localStorage.setItem('admin_theme_default_v','2')}var t=localStorage.getItem('admin_theme')||localStorage.getItem('wuming_admin_theme')||'light';if(t==='dark')document.documentElement.classList.add('dark')}catch(e){}</script>`

// [FIX-6] 寄语页 1:1 预览的原版字体引入：与旧后台 admin/index.html 第 9–11 行逐字相同
// （Google Fonts：Plus Jakarta Sans 400–800 + JetBrains Mono 400–600），仅寄语页加载，其余页面不带。
const HEAD_EXTRA = {
  motto: `
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />`
}

// 启动占位样式：颜色与 style.css [FIX-3] 段一致（浅色 #edf1f6 点阵底 / 深色 #020617）
const BOOT_CSS = `
.mpa-boot{position:fixed;inset:0;background-color:#edf1f6;background-image:radial-gradient(rgba(100,116,139,.16) 1px,transparent 1.3px);background-size:22px 22px;font-family:system-ui,-apple-system,'Segoe UI',sans-serif}
.dark .mpa-boot{background-color:#020617;background-image:radial-gradient(rgba(148,163,184,.09) 1px,transparent 1.3px)}
.mpa-boot-side{position:absolute;left:0;top:0;bottom:0;width:256px;background:rgba(255,255,255,.75);border-right:1px solid rgba(226,232,240,.9);padding:20px 16px;box-sizing:border-box}
.dark .mpa-boot-side{background:rgba(15,23,42,.6);border-right-color:rgba(51,65,85,.6)}
.mpa-boot-logo{width:36px;height:36px;border-radius:12px;background:#0ea5e9;opacity:.85}
.mpa-boot-line{height:12px;border-radius:6px;background:rgba(100,116,139,.22);margin:14px 0}
.dark .mpa-boot-line{background:rgba(148,163,184,.22)}
.mpa-boot-main{position:absolute;left:256px;right:0;top:0;bottom:0}
@media (max-width:1023px){.mpa-boot-side{display:none}.mpa-boot-main{left:0}}
.mpa-boot-head{height:64px;border-bottom:1px solid rgba(226,232,240,.9);background:rgba(255,255,255,.55)}
.dark .mpa-boot-head{border-bottom-color:rgba(51,65,85,.6);background:rgba(15,23,42,.4)}
.mpa-boot-card{margin:24px;background:rgba(255,255,255,.85);border:1px solid rgba(226,232,240,.9);border-radius:16px;height:180px}
.dark .mpa-boot-card{background:rgba(15,23,42,.55);border-color:rgba(51,65,85,.6)}
.mpa-boot-login{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}
.mpa-boot-login-card{width:min(380px,88vw);background:rgba(255,255,255,.88);border:1px solid rgba(226,232,240,.9);border-radius:20px;padding:36px 32px;box-sizing:border-box}
.dark .mpa-boot-login-card{background:rgba(15,23,42,.6);border-color:rgba(51,65,85,.6)}
.mpa-boot-pulse{animation:mpa-pulse 1.4s ease-in-out infinite}
@keyframes mpa-pulse{0%,100%{opacity:1}50%{opacity:.55}}
`.trim()

function bootPlaceholder(variant) {
  if (variant === 'login') {
    return `<div class="mpa-boot" data-boot-placeholder aria-hidden="true"><div class="mpa-boot-login"><div class="mpa-boot-login-card mpa-boot-pulse"><div class="mpa-boot-logo" style="margin:0 auto"></div><div class="mpa-boot-line" style="width:55%;margin-left:auto;margin-right:auto"></div><div class="mpa-boot-line"></div><div class="mpa-boot-line"></div><div class="mpa-boot-line" style="width:100%;height:38px;border-radius:10px;background:#0ea5e9;opacity:.5"></div></div></div></div>`
  }
  const lines = Array.from({ length: 8 }, (_, i) => `<div class="mpa-boot-line" style="width:${88 - (i % 3) * 14}%"></div>`).join('')
  return `<div class="mpa-boot" data-boot-placeholder aria-hidden="true"><div class="mpa-boot-side"><div class="mpa-boot-logo"></div><div class="mpa-boot-pulse">${lines}</div></div><div class="mpa-boot-main"><div class="mpa-boot-head"></div><div class="mpa-boot-card mpa-boot-pulse"></div></div></div>`
}

// [FIX-25] 标签页图标改三件套（顺序固定）：前台现成 favicon.ico 兜底（Safari 与部分
// 安卓浏览器不认 SVG favicon）→ SVG 新时钟（现代浏览器优先）→ apple-touch-icon（苹果）。
function htmlFor({ slug, title }) {
  const name = entryName(slug)
  const variant = slug === 'login' ? 'login' : 'app'
  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" href="/images/icon/favicon.ico" sizes="any" />
    <link rel="icon" type="image/svg+xml" href="/admin/logo.svg" />
    <link rel="apple-touch-icon" href="/images/icon/apple-touch-icon.png" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title} - 无名导航站管理后台</title>
    ${THEME_SCRIPT}${HEAD_EXTRA[slug] || ''}
    <style>${BOOT_CSS}</style>
  </head>
  <body>
    <div id="app">${bootPlaceholder(variant)}</div>
    <script type="module" src="/src/entries/${name}.ts"></script>
  </body>
</html>
`
}

function entryFor({ slug }) {
  const name = entryName(slug)
  const view = viewName(slug)
  if (slug === 'login') {
    return `// [MPA] 登录页入口（独立页 /admin/login/）：已登录则先回跳，再挂载登录视图。
import LoginView from '@/views/LoginView.vue'
import { bootLogin } from '@/lib/boot'
import { redirectIfAuthed } from '@/lib/guard'

if (!redirectIfAuthed()) bootLogin(LoginView)
`
  }
  return `// [MPA] 「${name}」页入口：守卫与挂载走共享 boot（见 src/lib/boot.ts）。
import ${view} from '@/views/${view}.vue'
import { bootPage } from '@/lib/boot'

bootPage(${view})
`
}

const all = [...pages, { slug: 'login', title: '登录' }]
mkdirSync(join(ROOT, 'src/entries'), { recursive: true })
for (const pg of all) {
  const htmlPath = pg.slug === '' ? join(ROOT, 'index.html') : join(ROOT, pg.slug, 'index.html')
  mkdirSync(dirname(htmlPath), { recursive: true })
  writeFileSync(htmlPath, htmlFor(pg))
  writeFileSync(join(ROOT, 'src/entries', `${entryName(pg.slug)}.ts`), entryFor(pg))
  console.log('generated', htmlPath.replace(ROOT + '/', ''), '+ src/entries/' + entryName(pg.slug) + '.ts')
}
console.log(`共 ${all.length} 个入口（${pages.length} 菜单页 + 登录页）`)
