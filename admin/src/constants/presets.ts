// 常量提取自 home2026 旧后台 public/js/admin-main.js（Ted 自有项目）
// DEFAULT_DATA 与旧代码逐字一致（恢复出厂 / 导入补齐都依赖它）
export const DEFAULT_DATA = {
  links: [
    { icon: "LaptopCode", name: "网络面板", link: "https://net.52wa.top/" },
    { icon: "Cloud", name: "无名网盘", link: "https://wp.52wa.top/" },
    { icon: "CompactDisc", name: "音乐", link: "https://music.52wa.top/" },
    { icon: "Tv", name: "云朵TV", link: "https://tv.52wa.top/" },
    { icon: "Book", name: "爱云图床", link: "https://tg.52wa.top/" },
    { icon: "Blog", name: "API", link: "https://api.52wa.top/" },
    { icon: "Fire", name: "Komari", link: "https://tz.52wa.top/" },
    { icon: "Vimeo", name: "在线抠图", link: "/koutu.html" },
    { icon: "CreativeCommonsShare", name: "在线笔记", link: "https://zxbj.52wa.top/" },
    { icon: "DAndD", name: "青龙面板", link: "https://jd.52wa.top/" },
    { icon: "Bitcoin", name: "比特币", link: "https://www.52wa.top/" },
    { icon: "Grav", name: "太空主题", link: "https://www.52wa.top/" }
  ],
  socials: [
    { name: "Github", icon: "/images/icon/github.png", tip: "去 Github 看看", url: "https://github.com/" },
    { name: "BiliBili", icon: "/images/icon/bilibili.png", tip: "(゜-゜)つロ 干杯 ~", url: "https://space.bilibili.com/" },
    { name: "QQ", icon: "/images/icon/qq.png", tip: "有什么事吗", url: "https://res.abeim.cn/api/qq/?qq=203535211" },
    { name: "Email", icon: "/images/icon/email.png", tip: "来封 Email ~", url: "mailto:admin@52wa.top" },
    { name: "Twitter", icon: "/images/icon/twitter.png", tip: "你懂的 ~", url: "https://twitter.com/" },
    { name: "Telegram", icon: "/images/icon/telegram.png", tip: "你懂的 ~", url: "https://t.me/" }
  ],
  motto: {
    hello: 'Hello World !',
    text: '一个建立于 21 世纪的小站，存活于互联网的边缘',
    siteTitle: '52wa.top'
  },
  footer: { startYear: '2012', author: '爱云网络科技', url: 'https://beian.miit.gov.cn' },
  player: {
    enabled: false, dock: true, style: 'classic', mode: 'order', api: 'https://api.injahow.cn/meting/',
    server: 'netease', type: 'playlist', id: '7452421335', volume: 0.7, autoplay: false
  },
  announcement: {
    enabled: true,
    text: '无名小站已支持 Cloudflare KV 边缘实时后台管理与 9 款专属工具服务！',
    link: '/Apple-ID/'
  },
  settings: { siteTitle: '无名导航', siteSubtitle: '极客效率导航与实用工具集' },
  categories: [
    { id: 'wuming', title: '52wa 专属服务', englishTitle: 'Exclusive Services' },
    { id: 'tools', title: '效率实用工具', englishTitle: 'Utility Tools' }
  ],
  sites: [
    { id: 's1', title: 'Apple ID 共享系统', url: '/Apple-ID/', category: 'wuming', description: '美区免费共享苹果账号多源聚合', isPinned: true },
    { id: 's2', title: 'Cloudflare 额度探针', url: '/monitor/', category: 'wuming', description: '多账号 Workers/Pages 配额实时监控', isPinned: true }
  ],
  wallpaper: { type: 'default', customUrl: '' },
  customCss: '',
  customJs: '',
  webTitle: '无名导航',
  favicon: '/images/icon/favicon.ico',
  enableLoadingScreen: true
}

export const MOTTO_QUOTES_POOL = [
  { hello: "Hello World !", text: "一个建立于 21 世纪的小站，存活于互联网的边缘" },
  { hello: "Stay Hungry, Stay Foolish.", text: "代码即艺术，在数字旷野中寻找属于自己的秩序与自由。" },
  { hello: "你好，陌生旅人", text: "生活明朗，万物可爱。愿你历经千帆，归来仍是少年。" },
  { hello: "To The Stars !", text: "山高路远，看世界，也找自己。存活于互联网的浪漫边缘。" },
  { hello: "心之所向，素履以往", text: "生如逆旅，一苇以航。即使单枪匹马，也能勇敢向前。" },
  { hello: "热爱漫无边际", text: "在喧嚣与浮躁的时代里，葆有一颗纯粹且专注的心。" },
  { hello: "风物长宜放眼量", text: "不驰于空想，不骛于虚声，一步一个脚印踏向远方。" },
  { hello: "晨曦破晓，追光而遇", text: "每一个不曾起舞的日子，都是对生命的辜负。" },
  { hello: "数字游民，云端漫步", text: "屏幕连接世界，灵感跨越山海，用技术雕刻时光。" },
  { hello: "满地都是六便士", text: "他却抬头看见了月亮。愿你在现实的土壤里开出理想的花。" },
  { hello: "行你所行，爱你所爱", text: "听从你心，无问西东。愿你历经人间冷暖，依然心向光明。" },
  { hello: "Stay Curious, Keep Hacking", text: "世界很大，未知很奇妙，保持探索是极客永远的特权。" },
  { hello: "落霞与孤鹜齐飞", text: "秋水共长天一色。在浩瀚网海中，为您留下一片静谧港湾。" },
  { hello: "凡是过往，皆为序章", text: "愿你所有的努力都不被辜负，所有的坚持都有回响。" },
  { hello: "山海自有归期", text: "风雨自有相逢，意难平终将和解，万事尽可期待。" },
  { hello: "静水流深，沧笙踏歌", text: "如微风拂过山岗，如月光洒向深谷，恬淡安宁。" },
  { hello: "自由与浪漫永不落幕", text: "做自己生活的主角，不被定义，勇敢奔赴热爱。" },
  { hello: "万物皆有裂痕", text: "那是光照进来的地方。拥抱不完美，方得大从容。" },
  { hello: "Keep Calm and Carry On", text: "沉淀浮躁，专注当下，所有的美好都会如期而至。" },
  { hello: "星河璀璨，步履不停", text: "跨越比特与字节的银河，为你点亮一盏温暖的夜灯。" }
]

// 寄语模板预设（旧 applyMottoPreset）
export const MOTTO_PRESETS = {
  default: { siteTitle: '52wa.top', hello: 'Hello World !', text: '一个建立于 21 世纪的小站，存活于互联网的边缘' },
  stars: { siteTitle: '52wa.top', hello: 'To The Stars !', text: '山高路远，看世界，也找自己。存活于互联网的浪漫边缘。' }
}

export const ICON_PRESETS = [
  { name: 'LaptopCode', label: '网络面板', emoji: '💻' },
  { name: 'Cloud', label: '无名网盘', emoji: '☁️' },
  { name: 'CompactDisc', label: '音乐唱片', emoji: '💿' },
  { name: 'Tv', label: '云朵TV', emoji: '📺' },
  { name: 'Book', label: '爱云图床', emoji: '📖' },
  { name: 'Blog', label: 'API/博客', emoji: '📝' },
  { name: 'Fire', label: 'Komari/热点', emoji: '🔥' },
  { name: 'Vimeo', label: '在线抠图', emoji: '✂️' },
  { name: 'CreativeCommonsShare', label: '在线笔记', emoji: '📄' },
  { name: 'DAndD', label: '青龙面板', emoji: '🐲' },
  { name: 'Bitcoin', label: '比特币', emoji: '🪙' },
  { name: 'Grav', label: '太空主题', emoji: '🪐' },
  { name: 'Compass', label: '指南针/导航', emoji: '🧭' },
  { name: 'BattleNet', label: '战网娱乐', emoji: '🎮' },
  { name: 'Qq', label: 'QQ服务', emoji: '🐧' },
  { name: 'Apple', label: '苹果/账号', emoji: '🍎' },
  { name: 'AppStore', label: '应用商店', emoji: '📦' }
]
export function getCardEmoji(iconName) {
  const m = ICON_PRESETS.find(p => p.name.toLowerCase() === String(iconName || '').toLowerCase())
  return m ? m.emoji : '🔗'
}

export const SOCIAL_PRESETS = {
  Github: { name: 'Github', icon: '/images/icon/github.png', tip: '去 Github 看看', url: 'https://github.com/' },
  BiliBili: { name: 'BiliBili', icon: '/images/icon/bilibili.png', tip: '(゜-゜)つロ 干杯 ~', url: 'https://space.bilibili.com/' },
  QQ: { name: 'QQ', icon: '/images/icon/qq.png', tip: '有什么事吗', url: 'https://res.abeim.cn/api/qq/?qq=203535211' },
  Email: { name: 'Email', icon: '/images/icon/email.png', tip: '来封 Email ~', url: 'mailto:admin@52wa.top' },
  Twitter: { name: 'Twitter', icon: '/images/icon/twitter.png', tip: '你懂的 ~', url: 'https://twitter.com/' },
  Telegram: { name: 'Telegram', icon: '/images/icon/telegram.png', tip: '你懂的 ~', url: 'https://t.me/' },
  WeChat: { name: 'WeChat', icon: '/images/icon/wechat.png', tip: '微信扫码联系', url: '#' }
}

export const WP_TYPES = {
  default: { text: '默认随机壁纸', desc: '内置 11 张高清艺术质感壁纸，每次访问随机轮播', preview: '/images/background1.webp' },
  bing: { text: '微软必应每日美图', desc: '每天同步微软 Bing 官方超清风光摄影大片', preview: 'https://bing.biturl.top/?resolution=1920&format=image&index=0&mkt=zh-CN' },
  views: { text: '自然风景随机壁纸', desc: '52wa.top 专属自然风景摄影大片，每次访问随机呈现', preview: 'https://api-img.52wa.top/api?id=fengjing' },
  acg: { text: '二次元 ACG 插画', desc: '52wa.top 专属高画质二次元动漫插画，每次访问随机呈现', preview: 'https://api-img.52wa.top/api?id=ACG' },
  custom: { text: '自定义站长壁纸外链', desc: '使用站长专属填写的 4K 超清外链壁纸', preview: '' }
}

export const PLAYER_API_PRESETS = [
  { label: '本站安全代理源', url: '/api/music' },
  { label: 'injahow 源', url: 'https://api.injahow.cn/meting/' },
  { label: 'qijieya 镜像源', url: 'https://api.qijieya.cn/meting/' }
]
export const SONG_PRESETS = {
  piano: { server: 'netease', type: 'playlist', id: '7452421335', name: '经典治愈钢琴（网易云）' },
  pop: { server: 'netease', type: 'playlist', id: '3778678', name: '华语经典热歌（网易云）' },
  focus: { server: 'netease', type: 'playlist', id: '2829883282', name: '精选流行热歌（网易云）' },
  acg: { server: 'netease', type: 'playlist', id: '19723756', name: 'ACG 动漫精选（网易云）' },
  qqhot: { server: 'tencent', type: 'playlist', id: '8264497296', name: 'QQ 音乐热歌精选（QQ）' }
}
export const MUSIC_SERVERS = { netease: '网易云音乐', tencent: 'QQ 音乐' }
export const MUSIC_TYPES = { playlist: '歌单', song: '单曲' }

export const DEFAULT_FAVICON = '/images/icon/favicon.ico'
