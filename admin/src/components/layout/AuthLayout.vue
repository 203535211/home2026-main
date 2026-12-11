<template>
  <!-- [FIX-26] 登录页改 B 款左右分栏（Ted 从 4 款设计稿中选定 B）：
       左侧深绿品牌栏恒为深色、不随主题变化；右侧表单区跟随深浅主题。
       [FIX-31] 手机端改用 Ted 选定的 F 波浪分层版式（设计稿 login-mobile-F）：
       品牌栏变深绿英雄区（时钟+站名+标语居中），底部通边波浪过渡到表单区；
       桌面端（lg+）保持 FIX-26/29 定版一字不动。
       [FIX-32] 手机端改用 100dvh + 两档 max-height 收缩，保证矮屏一屏装下
       （根因与数值见 style 的 FIX-32 段注释）；桌面端仍一字不动。
       本布局仅 LoginView 使用，登录逻辑/字段/校验均在 LoginView，未动。 -->
  <!-- [FIX-32] 根容器带 login-root 类：手机端在 scoped 样式里把 min-height 改为
       100dvh（见 style 的 FIX-32 段）——真机浏览器 100vh 按含浏览器栏的大视口
       算，比可视区高，版权会被顶到可视区外；min-h-screen 类保留作 vh 回退。 -->
  <div class="login-root flex min-h-screen flex-col lg:flex-row">
    <!-- Brand Bar（深绿品牌栏；手机端为 F 稿英雄区） -->
    <aside
      class="login-brand relative flex flex-col items-center overflow-hidden px-[26px] pt-12 text-center text-white lg:w-[44%] lg:max-w-[560px] lg:justify-center lg:px-10 lg:py-12"
    >
      <!-- [FIX-31] 手机端主题按钮按 F 稿落在绿区右上（白色图标、半透明圆底）；
           桌面端仍用表单区右上的 FIX-27 按钮（见 main 内 .theme-btn-form），
           两者共用 appStore.toggleTheme，显隐由 scoped 媒体查询切换。 -->
      <button
        type="button"
        @click="appStore.toggleTheme()"
        class="theme-btn-hero absolute right-4 top-4 z-20 flex h-[38px] w-[38px] items-center justify-center rounded-full bg-[rgba(255,255,255,0.08)] text-white"
        :title="isDark ? '切换浅色模式' : '切换深色模式'"
        :aria-label="isDark ? '切换浅色模式' : '切换深色模式'"
      >
        <Icon :name="isDark ? 'sun' : 'moon'" size="md" />
      </button>
      <img
        :src="logoSrc"
        alt="Logo"
        class="login-brand-logo relative z-10 h-[86px] w-[86px] shrink-0 lg:h-[168px] lg:w-[168px]"
      />
      <div class="relative z-10 min-w-0">
        <h1 class="mt-3.5 truncate text-[23px] font-bold tracking-[2px] lg:mt-7 lg:text-[34px] lg:font-extrabold lg:tracking-[3px]">
          {{ siteName }}
        </h1>
        <!-- 副标题（管理后台）F 稿手机英雄区不展示，仅桌面品牌栏保留 -->
        <p class="mt-[3px] hidden text-[11px] tracking-[1.5px] text-white/55 lg:mt-2.5 lg:block lg:text-[13px] lg:tracking-[3px]">
          {{ siteSubtitle }}
        </p>
        <p class="login-slogan mt-2 text-xs tracking-[3px] text-white/60 lg:mt-[34px] lg:text-[15.5px] lg:leading-normal lg:tracking-[2px] lg:text-white/85">
          时间有序 · 导航无界
        </p>
      </div>

      <!-- [FIX-31] F 稿波浪：通边曲线，填充取表单区背景色——path 用 currentColor，
           svg 文字色 = 白 / dark-950，与 main 的 bg-white / dark:bg-dark-950 同值，
           两种主题下都严丝合缝（不要写死 fill 白色，深色会露缝）。仅手机端（lg:hidden）。 -->
      <svg
        class="login-wave relative z-10 -ml-[26px] mt-[30px] block h-14 w-[calc(100%+52px)] shrink-0 self-start text-white dark:text-dark-950 lg:hidden"
        viewBox="0 0 390 56"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0,30 C70,58 150,4 235,22 C305,37 355,14 390,26 L390,56 L0,56 Z" fill="currentColor" />
      </svg>
    </aside>

    <!-- Form Side（右侧表单区，跟随主题） -->
    <main class="relative flex flex-1 flex-col bg-white dark:bg-dark-950">
      <!-- [FIX-27 修正版] 登录页深浅切换改为太阳/月亮图标按钮（Ted 定）：与登录后顶栏
           FIX-21 同款写法（appStore.toggleTheme + btn-ghost btn-icon + Icon sun/moon），
           放在表单面板右上角；手机端即品牌横条下方表单区右上。与顶栏不同，这里手机端
           也要显示，故不带 hidden lg:block。原 LoginView 内的文字版「切换深色/切换浅色」
           链接已删除。按钮放在 AuthLayout 而非 LoginView，是因为位置锚点是表单面板
           本身的右上角（LoginView 的 slot 内容只是居中 392px 表单列）。
           [FIX-31] 手机端 F 版式下本按钮隐藏（scoped 媒体查询 .theme-btn-form），
           改由绿区内的 .theme-btn-hero 承担（位置按 F 稿）；桌面端不变。 -->
      <button
        type="button"
        @click="appStore.toggleTheme()"
        class="btn-ghost btn-icon theme-btn-form absolute right-4 top-4 z-10 flex-shrink-0 lg:right-6 lg:top-6"
        :title="isDark ? '切换浅色模式' : '切换深色模式'"
        :aria-label="isDark ? '切换浅色模式' : '切换深色模式'"
      >
        <Icon :name="isDark ? 'sun' : 'moon'" size="md" />
      </button>
      <!-- [FIX-31] 手机端按 F 稿：表单区左右 26px、顶部紧贴波浪（pt 2px）；
           flex-1 恢复全端撑高，版权落到表单区最底部（取代 FIX-29 修订的
           手机「版权跟表单」排法）；桌面端 lg 覆盖值与此前一致，未变。 -->
      <div
        class="login-form-wrap flex flex-1 items-start justify-center px-[26px] pb-2 pt-0.5 lg:items-center lg:px-6 lg:py-10"
      >
        <div class="w-full max-w-[392px]">
          <slot />

          <!-- Footer Links -->
          <div class="login-footer-slot mt-6 text-center text-sm">
            <slot name="footer" />
          </div>
        </div>
      </div>

      <!-- Copyright：[FIX-26] 照前台页脚原文 —— 前台 Footer 组件以页脚数据
           （startYear=2012、author=爱云网络科技、url=beian.miit.gov.cn）渲染为
           「Copyright © 2012 - {当前年份} Powered by 爱云网络科技」，
           其中作者名链接到备案站；此处逐字照搬（年份取当前年，与前台同口径）。
           [FIX-29] 位置改钉页面最底部（Ted 定，像网站页脚）：从表单列内移到
           <main> 末尾——main 为 flex-col 且内容区 flex-1，版权行自然落底居中。
           居中范围选表单区而非全页：桌面品牌栏占左 44%（上限 560px），全页居中会
           让这行约 310px 宽的文字横跨左右两栏接缝，前段压在深绿底上、观感破碎；
           表单区桌面占满全高、手机占满品牌条以下高度，落点仍是页面最底部，
           且整行落在同一底色上。文字与链接一字未动。
           [FIX-29 修订] Ted 看手机截图反馈「底部版权距离太远」：手机上表单结束在
           屏幕中段、版权贴视口最底，中间空一大截。故手机端内容区不再撑高
           （flex-1 仅 lg 保留），版权改为跟在表单下方：间距 = footer 槽位区
           mt-6 的 24px + 内容区 pb-2 的 8px，版权行顶距登录按钮 32px（文字再
           加版权行自身 pt-2，距按钮 40px）；桌面端保持贴底居中不变。
           [FIX-31] 手机端改 F 版式后上述排法被取代：内容区恢复 flex-1 撑高，
           版权重新落到表单区最底部贴底（上下内边距按 F 稿 30/26）；桌面不变。 -->
      <div class="login-copyright shrink-0 px-4 pb-[26px] pt-[30px] text-center text-xs text-[#c3c8cf] dark:text-dark-500 lg:pb-6 lg:pt-2">
        Copyright &copy; 2012 - {{ currentYear }} Powered by
        <a
          href="https://beian.miit.gov.cn"
          target="_blank"
          rel="noopener noreferrer"
          class="hover:underline"
        >爱云网络科技</a>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
// Sub2API 上游 AuthLayout 改造；[home2026 适配] 站点名固定、副标题为管理后台，不再拉上游公开设置。
// [FIX-26] 版式由居中卡片改为 B 款左右分栏（见模板注释），品牌/Logo 取数口径不变。
import { computed } from 'vue'
import { useAppStore } from '@/stores'
import Icon from '@/components/icons/Icon.vue'
import { sanitizeUrl } from '@/utils/url'

const appStore = useAppStore()

// [FIX-27 修正版] 与顶栏 FIX-21 同口径：当前主题是否为深色（决定图标按钮显示太阳还是月亮）
const isDark = computed(() => appStore.theme === 'dark')

const siteName = computed(() => appStore.siteName || '无名导航站')
const siteLogo = computed(() => sanitizeUrl(appStore.siteLogo || '', { allowRelative: true, allowDataUrl: true }))
// [FIX-18] 默认 Logo 与侧边栏同口径：BASE_URL 拼 logo.svg（即 /admin/logo.svg）；
// 原写死 '/logo.svg' 指向根路径下不存在的文件，登录页 Logo 一直破图。
// [FIX-18 SVG 转向] logo.svg 内容已由上游 S 图标替换为新时钟矢量图（PNG 二进制无法经
// GitHub 快照通道推送，故定版图改以 SVG 形式落地，路径与引用保持不变）。
const logoSrc = computed(() => siteLogo.value || `${import.meta.env.BASE_URL}logo.svg`)
const siteSubtitle = computed(() => '无名导航站 · 管理后台')

const currentYear = computed(() => new Date().getFullYear())
</script>

<style scoped>
/* [FIX-26] 品牌栏深绿渐变与两团径向光晕（照设计稿 B 数值），恒深色不随主题变 */
.login-brand {
  background: linear-gradient(160deg, #0a2e29 0%, #0d3b33 45%, #102a26 100%);
}
.login-brand::before {
  content: '';
  position: absolute;
  width: 420px;
  height: 420px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(16, 185, 129, 0.35), transparent 65%);
  top: -140px;
  left: -120px;
}
.login-brand::after {
  content: '';
  position: absolute;
  width: 380px;
  height: 380px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(52, 211, 153, 0.22), transparent 65%);
  bottom: -150px;
  right: -110px;
}
.login-brand-logo {
  filter: drop-shadow(0 18px 34px rgba(0, 0, 0, 0.45));
}
/* 标语两侧短横线（设计稿 B） */
.login-slogan::before,
.login-slogan::after {
  content: '';
  display: inline-block;
  width: 26px;
  height: 1px;
  background: rgba(52, 211, 153, 0.6);
  vertical-align: middle;
  margin: 0 12px;
}
/* [FIX-31] 手机端（lg 以下）F 波浪版式数值：渐变/光晕/Logo 阴影照 F 稿，
   标语两侧短线隐藏；主题按钮切换为绿区内的 .theme-btn-hero，
   表单区右上的 .theme-btn-form 隐藏。桌面端（lg+）全部不生效，保持定版。
   注意：标语手机端用 text-xs（命名尺寸自带 line-height:1rem），桌面必须
   lg:leading-normal 把行高还原为旧版的 1.5（23.25px），否则品牌栏整叠
   矮 7.25px、居中位置偏移（实测教训，勿删）。 */
@media (max-width: 1023.5px) {
  .login-brand {
    background: linear-gradient(165deg, #0a2e29 0%, #0d3b33 55%, #123f36 100%);
  }
  .login-brand::before {
    width: 320px;
    height: 320px;
    top: -190px;
    left: -110px;
  }
  .login-brand::after {
    display: none;
  }
  .login-brand-logo {
    filter: drop-shadow(0 10px 20px rgba(0, 0, 0, 0.38));
  }
  .login-slogan::before,
  .login-slogan::after {
    display: none;
  }
  .theme-btn-form {
    display: none;
  }
}
@media (min-width: 1024px) {
  .theme-btn-hero {
    display: none;
  }
}
/* [FIX-32] 手机端一屏装下（Ted K40 真机反馈：英雄区+表单+版权总高超出浏览器
   可视高度，要滚动才看得到版权，滚下去月亮按钮又被顶出屏幕）。
   改前实测（390 宽）：页面自然总高恒 774px——英雄区 292.5（pt48+Logo86+
   站名块 72.5+波浪 mt30/h56）+ 表单列 399.5 + 版权块 72（内边距占 56）；
   844 恰好装下、740 溢出 34、660 溢出 114。且根容器 min-h-screen=100vh，
   真机按含浏览器栏的大视口算，比可视区更高，进一步放大溢出。
   修法（仅 lg 以下，桌面一字不动）：① 根容器改 100dvh（类上的 min-h-screen
   即 vh 回退，scoped 规则靠 [data-v] 属性选择器提权覆盖）；② 两档 max-height
   分档收缩：≤800 档收约 94px（自然高约 680），≤699 档再收约 70px（约 610），
   高屏（844）不触发任何一档、保持 F 稿观感。波浪靠 preserveAspectRatio=none
   随高度压扁，currentColor 同色机制不变。 */
@media (max-width: 1023.5px) {
  .login-root {
    min-height: 100dvh;
  }
}
@media (max-width: 1023.5px) and (max-height: 800px) {
  .login-brand {
    padding-top: 26px;
  }
  .login-brand-logo {
    width: 74px;
    height: 74px;
  }
  .login-brand h1 {
    margin-top: 10px;
  }
  .login-wave {
    margin-top: 16px;
    height: 48px;
  }
  .login-form-wrap {
    padding-top: 0;
    padding-bottom: 4px;
  }
  .login-footer-slot {
    margin-top: 16px;
  }
  .login-copyright {
    padding-top: 18px;
    padding-bottom: 18px;
  }
}
@media (max-width: 1023.5px) and (max-height: 699px) {
  .login-brand {
    padding-top: 16px;
  }
  .login-brand-logo {
    width: 62px;
    height: 62px;
  }
  .login-brand h1 {
    margin-top: 6px;
    font-size: 20px;
  }
  .login-slogan {
    margin-top: 4px;
  }
  .login-wave {
    margin-top: 10px;
    height: 38px;
  }
  .login-footer-slot {
    margin-top: 10px;
  }
  .login-copyright {
    padding-top: 12px;
    padding-bottom: 12px;
  }
}
</style>
