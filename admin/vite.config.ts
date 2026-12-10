// Vite 配置：基于 Sub2API 上游 vite.config.ts 适配 ——
// 保留 @ 别名与 vue-i18n runtime 别名、manualChunks 分包思路；
// 删除上游 injectPublicSettings 插件（它拉上游业务接口 /api/v1/settings/public）与 vue-tsc checker；
// base 改为 /admin/，outDir 为本地 dist，dev 时 /api 代理到本地 mock（8788）。
// [MPA] 多入口脚手架：入口不再写死清单，而是扫描项目根目录自动发现 ——
// 根 index.html（概览）+ 一级子目录下的 index.html（login/ 与各菜单页目录）。
// 页面增减只需增删对应目录（由 scripts/gen-entries.mjs 按 src/pages.ts 生成），无需改本文件。
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'
import { readdirSync, existsSync } from 'fs'

const SKIP_DIRS = new Set(['node_modules', 'dist', 'public', 'src', 'mock', 'scripts'])
function discoverInputs(): Record<string, string> {
  const inputs: Record<string, string> = { main: resolve(__dirname, 'index.html') }
  for (const ent of readdirSync(__dirname, { withFileTypes: true })) {
    if (!ent.isDirectory() || SKIP_DIRS.has(ent.name) || ent.name.startsWith('.')) continue
    const p = resolve(__dirname, ent.name, 'index.html')
    if (existsSync(p)) inputs[ent.name] = p
  }
  return inputs
}

export default defineConfig({
  base: '/admin/',
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      'vue-i18n': 'vue-i18n/dist/vue-i18n.runtime.esm-bundler.js'
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: discoverInputs(),
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules')) {
            if (
              id.includes('/vue/') ||
              id.includes('/vue-router/') ||
              id.includes('/pinia/') ||
              id.includes('/@vue/')
            ) {
              return 'vendor-vue'
            }
            if (id.includes('/vue-i18n/') || id.includes('/@intlify/')) {
              return 'vendor-i18n'
            }
            return 'vendor-misc'
          }
        }
      }
    }
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_DEV_PROXY_TARGET || 'http://localhost:8788',
        changeOrigin: true
      }
    }
  }
})
