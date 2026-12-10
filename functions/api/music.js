/**
 * Cloudflare Pages Function - Music Proxy & Fallback Provider
 * 路径: /api/music
 * 智能代理外部 Meting API，提供高可用容灾与本地离线高品质歌单
 */

// ============ 上游 API 域名白名单（SSRF / 开放代理防护） ============
// 背景：/api/music 的 api 参数（以及 KV 中管理员保存的 player.api）可由请求方
// 任意指定，旧逻辑只校验 startsWith('http') 就 fetch 并原样返回响应，等于把
// 本站变成开放代理。现改为：只允许下列域名、且必须 https，其余一律忽略并
// 回退到默认上游（保持本接口“永不报错”的容灾设计）。
// 白名单来源（均为代码与后台预设中实际在用的上游，非猜测）：
//   - api.injahow.cn      默认 Meting 源（本文件默认值、后台预设“injahow 稳定源”、nav.js 保存的默认 player.api）
//   - meting.0000300.xyz  备用 Meting 镜像（本文件备用源、后台预设“0000300 镜像源”）
//   - api.uomg.com        本文件内置的第三备用源（rand.music）
// 注意：后台播放器配置里的“自定义 API”今后只对白名单域名生效；要接入新的
// Meting 实例，需先把其域名加进这里。
// [DUAL] 播放器配置改走双兼容存储层（KV/D1 由绑定决定），不再直读 KV
import { resolveStorage } from '../_shared/storage.js';

const DEFAULT_API = 'https://api.injahow.cn/meting/api';
const ALLOWED_API_HOSTS = ['api.injahow.cn', 'meting.0000300.xyz', 'api.uomg.com'];

// 校验任意来源的上游地址：合法返回规范化 URL 字符串，非法返回 null
function resolveUpstreamApi(raw) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:') return null;
    if (!ALLOWED_API_HOSTS.includes(u.hostname)) return null;
    return u.toString();
  } catch (_) {
    return null;
  }
}

const FALLBACK_PLAYLIST = [
  {
    name: "River Flows in You",
    artist: "Yiruma (李闰珉)",
    url: "https://music.163.com/song/media/outer/url?id=26217144.mp3",
    cover: "https://p1.music.126.net/6y-UleORITEDbvrOLj0QGg==/109951167812543411.jpg",
    lrc: "[00:00.00]纯音乐，请欣赏\n[00:15.00]River Flows in You - Yiruma\n[01:00.00]静谧而温柔的旋律伴你前行"
  },
  {
    name: "Summer (菊次郎的夏天)",
    artist: "久石让 (Joe Hisaishi)",
    url: "https://music.163.com/song/media/outer/url?id=441491828.mp3",
    cover: "https://p1.music.126.net/DqT49u6P48R0k0k10K5V1w==/109951164893701657.jpg",
    lrc: "[00:00.00]Summer - 久石让\n[00:10.00]经典电影《菊次郎的夏天》原声\n[00:30.00]微风拂过的夏日记忆"
  },
  {
    name: "风居住的街道 (Wind Residue)",
    artist: "矶村由纪子 (Yukiko Isomura)",
    url: "https://music.163.com/song/media/outer/url?id=441116287.mp3",
    cover: "https://p2.music.126.net/0tL5X1fH7gG0y6P0_aYx-w==/109951163162788544.jpg",
    lrc: "[00:00.00]风居住的街道 - 钢琴与二胡的对话\n[00:20.00]深情婉转，娓娓道来"
  },
  {
    name: "City of Stars",
    artist: "Justin Hurwitz",
    url: "https://music.163.com/song/media/outer/url?id=448316828.mp3",
    cover: "https://p2.music.126.net/M_m3pC71_B4r61X9qj3f5Q==/18686200115083549.jpg",
    lrc: "[00:00.00]City of stars, are you shining just for me?\n[00:12.00]City of stars, there's so much that I can't see"
  }
];

export async function onRequest(context) {
  const { request, env } = context;

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json'
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(request.url);
  const searchParams = url.searchParams;

  // 读取 KV 中可能自定义的播放器配置
  let playerConfig = {
    enabled: true,
    api: 'https://api.injahow.cn/meting/api',
    server: 'netease',
    type: 'playlist',
    id: '7452421335'
  };

  // [DUAL] 经存储层取 player 板块：兼容全部 KV 绑定名扫描规则，且在 D1/双写模式下
  // 自动读当前主存（此前只认 NAV_DATA/NAV_KV 两个绑定名的历史不一致就此消除）
  try {
    const store = resolveStorage(env);
    const storedPlayer = await store.getSection('player');
    if (storedPlayer && typeof storedPlayer === 'object') {
      playerConfig = { ...playerConfig, ...storedPlayer };
    }
  } catch (_) {}

  // 若播放器已在后台关闭
  if (playerConfig.enabled === false) {
    return new Response(JSON.stringify([]), { headers: corsHeaders });
  }

  // 允许 URL Query 覆盖（兼容前端原有组件的传参）
  const server = searchParams.get('server') || playerConfig.server || 'netease';
  const type = searchParams.get('type') || playerConfig.type || 'playlist';
  const id = searchParams.get('id') || playerConfig.id || '7452421335';
  const customApi = resolveUpstreamApi(searchParams.get('api') || playerConfig.api) || DEFAULT_API;

  // 若配置了自定义静态歌曲，优先使用
  if (playerConfig.customSongs && playerConfig.customSongs.length > 0) {
    return new Response(JSON.stringify(playerConfig.customSongs), { headers: corsHeaders });
  }

  // 尝试从 Meting API 拉取解析
  const targetApis = [
    customApi,
    'https://api.injahow.cn/meting/api',
    'https://meting.0000300.xyz/api',
    'https://api.uomg.com/api/rand.music?sort=热歌榜&format=json'
  ];

  for (const api of targetApis) {
    try {
      const safeApi = resolveUpstreamApi(api);
      if (!safeApi) continue;
      const apiUrl = `${safeApi.replace(/\/+$/, '')}?server=${encodeURIComponent(server)}&type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const resp = await fetch(apiUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      clearTimeout(timeoutId);

      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data) && data.length > 0) {
          return new Response(JSON.stringify(data), {
            headers: {
              ...corsHeaders,
              'Cache-Control': 'public, max-age=1800, s-maxage=3600'
            }
          });
        }
      }
    } catch (_) {
      // 捕获超时或网络断开异常，继续尝试备用源
    }
  }

  // 任何外部 API 均不可达时，优雅回退到内置高可用经典轻音乐列表，确保 100% 成功返回，永不报错
  return new Response(JSON.stringify(FALLBACK_PLAYLIST), {
    headers: {
      ...corsHeaders,
      'Cache-Control': 'public, max-age=3600'
    }
  });
}
