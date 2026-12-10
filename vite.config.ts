import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, Plugin } from 'vite';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// 与线上 functions/_shared/auth.js 相同的 token 格式（Node crypto 实现）：
// base64url(JSON payload).base64url(HMAC-SHA256 签名)，payload 含 sub/iat/exp，有效期 24 小时
function createDevAdminToken(secret: string): string {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const payloadSegment = Buffer.from(JSON.stringify({
    sub: 'admin',
    iat: nowSeconds,
    exp: nowSeconds + 24 * 60 * 60
  }), 'utf-8').toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(payloadSegment).digest('base64url');
  return `${payloadSegment}.${signature}`;
}

function verifyDevAdminToken(token: string, secret: string | undefined): boolean {
  if (!secret || !token) {
    return false;
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return false;
  }
  const [payloadSegment, signatureSegment] = parts;
  try {
    const expected = crypto.createHmac('sha256', secret).update(payloadSegment).digest();
    const actual = Buffer.from(signatureSegment, 'base64url');
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
      return false;
    }
    const payload = JSON.parse(Buffer.from(payloadSegment, 'base64url').toString('utf-8'));
    if (payload.sub !== 'admin') {
      return false;
    }
    const nowSeconds = Math.floor(Date.now() / 1000);
    return typeof payload.exp === 'number' && payload.exp > nowSeconds;
  } catch (_) {
    return false;
  }
}

function devCloudflareApiPlugin(): Plugin {
  let devNavStorage: any = {
    webTitle: '无名の导航站-新一代的安全导航',
    favicon: '/images/icon/favicon.ico',
    enableLoadingScreen: true,
    wallpaper: {
      type: 'default',
      customUrl: ''
    },
    motto: {
      siteTitle: '52wa.top',
      hello: 'Hello World !',
      text: '一个建立于 21 世纪的小站，存活于互联网的边缘'
    },
    footer: {
      startYear: '2012',
      author: '爱云网络科技',
      url: 'https://beian.miit.gov.cn'
    },
    player: {
      enabled: false,
      api: 'https://api.injahow.cn/meting/api',
      server: 'netease',
      type: 'playlist',
      id: '7452421335',
      volume: 0.7,
      autoplay: false
    },
    announcement: {
      enabled: true,
      text: '无名小站已支持 Cloudflare KV 边缘实时后台管理与 9 款专属工具服务！',
      link: '/Apple-ID/'
    },
    socials: [
      { name: "Github", icon: "/images/icon/github.png", tip: "去 Github 看看", url: "https://github.com/" },
      { name: "BiliBili", icon: "/images/icon/bilibili.png", tip: "(゜-゜)つロ 干杯 ~", url: "https://space.bilibili.com/" },
      { name: "QQ", icon: "/images/icon/qq.png", tip: "有什么事吗", url: "https://res.abeim.cn/api/qq/?qq=203535211" },
      { name: "Email", icon: "/images/icon/email.png", tip: "来封 Email ~", url: "mailto:admin@52wa.top" },
      { name: "Twitter", icon: "/images/icon/twitter.png", tip: "你懂的 ~", url: "https://twitter.com/" },
      { name: "Telegram", icon: "/images/icon/telegram.png", tip: "你懂的 ~", url: "https://t.me/" }
    ],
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
    customCss: '',
    customJs: ''
  };

  return {
    name: 'dev-cloudflare-api-mock',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url || '';
        if (url.startsWith('/ping')) {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.statusCode = 200;
          res.end(JSON.stringify({
            code: 0,
            message: 'pong',
            colo: 'LOCAL',
            asOrganization: 'Cloudflare Edge Dev',
            timestamp: Date.now()
          }));
          return;
        }

        if (!url.startsWith('/api/')) {
          return next();
        }

        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        // 1. Auth Endpoint
        if (url === '/api/auth') {
          if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', () => {
              try {
                const json = JSON.parse(body || '{}');
                const expectedPwd = process.env.ADMIN_PASSWORD;
                if (!expectedPwd) {
                  res.statusCode = 503;
                  res.end(JSON.stringify({ success: false, message: '本地开发环境未配置 ADMIN_PASSWORD，后台登录已禁用。请在启动开发服务器前设置环境变量 ADMIN_PASSWORD。' }));
                } else if (json.password === expectedPwd) {
                  res.statusCode = 200;
                  res.end(JSON.stringify({
                    success: true,
                    token: createDevAdminToken(expectedPwd),
                    message: '登录成功',
                    isDefaultPassword: false,
                    isDevServer: true,
                    kvBound: false,
                    bindingName: null,
                    envKeys: ['DEV_SIMULATION', 'NODE_ENV'],
                    tip: '提示：当前为本地开发环境模拟接口'
                  }));
                } else {
                  res.statusCode = 401;
                  res.end(JSON.stringify({ success: false, message: '密码错误，请重试' }));
                }
              } catch (e: any) {
                res.statusCode = 400;
                res.end(JSON.stringify({ success: false, message: '请求解析失败: ' + e.message }));
              }
            });
            return;
          }
          if (req.method === 'GET') {
            const auth = req.headers['authorization'] || '';
            const token = auth.replace(/^Bearer\s+/i, '');
            const isAuth = verifyDevAdminToken(token, process.env.ADMIN_PASSWORD);
            res.statusCode = 200;
            res.end(JSON.stringify({
              authenticated: isAuth,
              isDevServer: true,
              kvBound: false,
              bindingName: null,
              envKeys: ['DEV_SIMULATION', 'NODE_ENV']
            }));
            return;
          }
        }

        // 2. Nav Data Endpoint
        if (url.startsWith('/api/nav')) {
          if (req.method === 'GET') {
            res.setHeader('Cache-Control', 'no-store');
            res.statusCode = 200;
            res.end(JSON.stringify({
              success: true,
              source: 'local_dev',
              kvBound: false,
              isDevServer: true,
              bindingName: null,
              envKeys: ['DEV_SIMULATION', 'NODE_ENV'],
              data: devNavStorage,
              message: devNavStorage ? '已读取本地开发环境存储数据' : '开发环境默认数据'
            }));
            return;
          }
          if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', () => {
              try {
                devNavStorage = JSON.parse(body || '{}');
                res.statusCode = 200;
                res.end(JSON.stringify({
                  success: true,
                  source: 'local_dev',
                  kvBound: false,
                  isDevServer: true,
                  bindingName: null,
                  envKeys: ['DEV_SIMULATION', 'NODE_ENV'],
                  updatedAt: new Date().toISOString(),
                  message: '✅ 数据已在开发环境保存生效！（部署至 Cloudflare Pages 并绑定 KV 或 DB 后将持久化至云端存储）'
                }));
              } catch (e: any) {
                res.statusCode = 400;
                res.end(JSON.stringify({ success: false, message: '保存失败: ' + e.message }));
              }
            });
            return;
          }
        }

        // 3. Weather Endpoint
        if (url.startsWith('/api/weather')) {
          if (req.method === 'GET') {
            handleDevWeather(res);
            return;
          }
        }

        // 4. Music Endpoint (Mock & Proxy for Meting API with Fallback)
        if (url.startsWith('/api/music')) {
          if (req.method === 'GET') {
            const parsedUrl = new URL(url, 'http://localhost:3000');
            const qServer = parsedUrl.searchParams.get('server') || 'netease';
            const qType = parsedUrl.searchParams.get('type') || 'playlist';
            const qId = parsedUrl.searchParams.get('id') || '7452421335';
            const qApi = parsedUrl.searchParams.get('api') || 'https://api.injahow.cn/meting/api';

            const playerConfig = devNavStorage?.player || {
              enabled: true,
              api: qApi,
              server: qServer,
              type: qType,
              id: qId
            };
            if (playerConfig.enabled === false) {
              res.statusCode = 200;
              res.end(JSON.stringify([]));
              return;
            }
            if (playerConfig.customSongs && playerConfig.customSongs.length > 0) {
              res.statusCode = 200;
              res.end(JSON.stringify(playerConfig.customSongs));
              return;
            }

            const fallbackList = [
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
              }
            ];

            // Try fetching from specified Meting API
            const fetchTarget = `${qApi.replace(/\/+$/, '')}?server=${encodeURIComponent(qServer)}&type=${encodeURIComponent(qType)}&id=${encodeURIComponent(qId)}`;
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3500);

            fetch(fetchTarget, { signal: controller.signal })
              .then(r => r.json())
              .then(data => {
                clearTimeout(timeoutId);
                if (Array.isArray(data) && data.length > 0) {
                  res.statusCode = 200;
                  res.end(JSON.stringify(data));
                } else {
                  res.statusCode = 200;
                  res.end(JSON.stringify(fallbackList));
                }
              })
              .catch(() => {
                clearTimeout(timeoutId);
                res.statusCode = 200;
                res.end(JSON.stringify(fallbackList));
              });
            return;
          }
        }

        next();
      });
    }
  };
}

let cachedDevWeather: any = null;
let lastDevWeatherFetch = 0;

const DEV_WMO_MAP: Record<number, string> = {
  0: '晴', 1: '晴间多云', 2: '多云', 3: '阴',
  45: '轻雾', 48: '浓雾', 51: '毛毛雨', 53: '中度毛毛雨', 55: '密集毛毛雨',
  61: '小雨', 63: '中雨', 65: '大雨', 71: '小雪', 73: '中雪', 75: '大雪',
  80: '阵雨', 81: '阵雨', 82: '暴雨', 95: '雷阵雨'
};

function getDevWindDir(deg: number): string {
  deg = ((deg % 360) + 360) % 360;
  if (deg >= 337.5 || deg < 22.5) return '偏北风';
  if (deg >= 22.5 && deg < 67.5) return '东北风';
  if (deg >= 67.5 && deg < 112.5) return '偏东风';
  if (deg >= 112.5 && deg < 157.5) return '东南风';
  if (deg >= 157.5 && deg < 202.5) return '偏南风';
  if (deg >= 202.5 && deg < 247.5) return '西南风';
  if (deg >= 247.5 && deg < 292.5) return '偏西风';
  return '西北风';
}

function getDevWindPower(speed: number): string {
  if (speed < 1) return '0';
  if (speed <= 5) return '1';
  if (speed <= 11) return '2';
  if (speed <= 19) return '3';
  if (speed <= 28) return '4';
  if (speed <= 38) return '5';
  return '6';
}

async function handleDevWeather(res: any) {
  const now = Date.now();
  if (cachedDevWeather && now - lastDevWeatherFetch < 600000) {
    res.statusCode = 200;
    res.end(JSON.stringify(cachedDevWeather));
    return;
  }

  try {
    const ipRes = await fetch('http://ip-api.com/json/?lang=zh-CN', { signal: AbortSignal.timeout(2500) });
    const ipData: any = await ipRes.json();
    const city = ipData.city || '本地';
    const lat = ipData.lat || 39.9;
    const lon = ipData.lon || 116.4;

    const wRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`, { signal: AbortSignal.timeout(2500) });
    const wData: any = await wRes.json();
    const curr = wData.current_weather;

    cachedDevWeather = {
      success: true,
      source: 'open_meteo',
      city: city,
      adcode: '000000',
      weather: (curr && DEV_WMO_MAP[curr.weathercode]) || '晴',
      temperature: curr ? String(Math.round(curr.temperature)) : '24',
      winddirection: curr ? getDevWindDir(curr.winddirection) : '微风',
      windpower: curr ? getDevWindPower(curr.windspeed) : '2',
      humidity: '50'
    };
    lastDevWeatherFetch = now;
    res.statusCode = 200;
    res.end(JSON.stringify(cachedDevWeather));
  } catch {
    const fallback = {
      success: true,
      source: 'safe_fallback',
      city: '本地',
      adcode: '110000',
      weather: '晴',
      temperature: '23',
      winddirection: '微风',
      windpower: '2',
      humidity: '50'
    };
    res.statusCode = 200;
    res.end(JSON.stringify(fallback));
  }
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), devCloudflareApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(currentDir, '.'),
      },
    },
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(currentDir, 'index.html'),
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
