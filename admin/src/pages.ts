// [MPA] 后台页面注册表：SPA → 多页改造后，8 个菜单页 + 登录页各是一个独立 HTML 入口。
// [MPA-定稿] Ted 最终确认版：侧边栏 8 项；「概览」扩为六字「全站数据概览」与他项对齐；
// 顶部动态广播、全局代码注入不再单独成页，分别作为「全站基础设置」页内的两个小节
// （SettingsView 内嵌 AnnouncementView / InjectView，字段/校验/保存逻辑原样复用）。
// 本表是 slug / 目录 URL / 标题的唯一来源：vite 多入口、侧边栏菜单、顶栏标题、
// public/_redirects 的旧地址 301 清单都应与此保持一致（新增页面时先改这里）。
// slug '' = 全站数据概览（/admin/ 本身）；其余页面 URL 为 /admin/<slug>/（目录式，index.html 真实存在）。
export interface PageDef {
  slug: string
  title: string
}

export const ADMIN_BASE = '/admin/'
export const LOGIN_PATH = '/admin/login/'

export const PAGES: PageDef[] = [
  { slug: '', title: '全站数据概览' },
  { slug: 'links', title: '网站列表管理' },
  { slug: 'socials', title: '标语社交图标' },
  { slug: 'motto', title: '时钟个性寄语' },
  { slug: 'player', title: '背景音乐播放' },
  { slug: 'wallpaper', title: '全站壁纸外观' },
  { slug: 'settings', title: '全站基础设置' },
  { slug: 'backup', title: '数据备份迁移' }
]

export function pageHref(slug: string): string {
  return slug ? `${ADMIN_BASE}${slug}/` : ADMIN_BASE
}

// 当前页面的 slug：按 location.pathname 判断（目录 URL 去掉 /admin/ 前缀与尾斜杠）。
// 登录页返回 'login'；未知路径回退为 ''（概览高亮），不抛错。
export function currentSlug(pathname: string = location.pathname): string {
  const p = pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  if (p === '/admin' || p === '') return ''
  if (p.startsWith(ADMIN_BASE)) return p.slice(ADMIN_BASE.length).split('/')[0] || ''
  return ''
}

export function currentPage(pathname: string = location.pathname): PageDef {
  const slug = currentSlug(pathname)
  return PAGES.find((pg) => pg.slug === slug) || PAGES[0]
}
