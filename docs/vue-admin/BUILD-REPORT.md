# BUILD-REPORT — home2026 新 Vue 后台（方案 B，本地构建阶段）

> 日期：2026-11-24 ｜ 阶段：本地构建与验证完成，**未推送 GitHub、未部署、未改动 home2026 仓库任何文件**
> 本地暂存：`~/workspace/home2026-admin/`（`admin-vue/`、`scripts/` 与仓库根相对路径一一对应，推送清单见同目录 `PUSH-LIST.md`）
> 目标分支：`feat/vue-admin`（从 main @ `54219c013308cc3221a05eadd05abe3044e3e908`）；备份分支 `backup/2026-11-24-pre-vue-admin` 未动

---

## 1. 做了什么

新建独立子工程 `admin-vue/`（Vue 3.5 + Vite 6 + TailwindCSS 3.4 + Pinia 2 + Vue Router 4，JS），base=`/admin/`：

- **全局**：AppLayout（可折叠侧边栏 + 顶栏 + KV 状态徽标 + 深/浅主题，主题键 `admin_theme`，兼容旧键 `wuming_admin_theme`，默认深色）、Toast、KV 诊断弹窗（bindingName/envKeys + 三步绑定指引 + 重新探测）
- **状态层**：`navStore` 持有整份 `currentData` + `updatedAt`；`saveAll()` 整表 POST，含 409 冲突提示、保存成功后复刻旧后台的 `wuming_cached_*` 等本地缓存写入 + `wuming_config_snapshots` 快照（最近 5 份）；`authStore` 管 token
- **登录页**：`POST /api/auth`（只验 password，username 任意/展示用），token 键 `wuming_admin_token`，记住我→localStorage、否则 sessionStorage；已有 token 静默 `GET /api/auth` 验活（路由守卫首访执行），退出清双处 token
- **13 个页面**（路由均在 `/admin/` 下）：概览（统计卡 + KV 状态 + 简化 ping）、公告、书签 links（增删改弹窗 + 图标选择器 + 上下移）、社交 socials（增删改 + 预设 + 排序）、寄语 motto（预设池 + 随机 + 实时预览）、播放器 player（表单 + `GET /api/music` 在线测试试听）、壁纸 wallpaper、基础设置 settings（favicon 预览/恢复默认、页脚、加载屏，顶层与 settings 双写与旧后台一致）、代码注入 inject（customCss/customJs 原文保存不转义）、备份 backup（导出/导入校验须含 links 或 sites/恢复出厂用旧 DEFAULT_DATA/本地快照回滚）、**新增分类 categories、站点 sites**（整表模型，未改接口）
- **常量**：DEFAULT_DATA、社交预设、寄语池/模板、图标预设、壁纸类型、播放器预设均从 Ted 自有旧代码 `public/js/admin-main.js` 提取（本地副本 /tmp/home2026 核对）
- **mock 与验证**：`admin-vue/mock/mock-api.mjs` 按 PLAN 契约实现本地 /api（密码 test123 或 MOCK_PASSWORD）；`mock/verify.mjs` 契约+静态验证；`scripts/build-admin.sh` 部署构建脚本（见第 5 节）

## 2. LICENSE 结论（Sub2API）

- 核查：Wei-Shaw/sub2api 根 LICENSE 为 **LGPL-3.0**（核查时 main HEAD commit `0f6671457132425d1b84f3d80536b53e02942424`）。
- 决定：为避免把 LGPL 代码直接拷贝/改作并入私有项目带来的组合作品义务不确定性，**未拷贝 Sub2API 任何源代码**；布局、侧边栏、StatCard/DataTable/Modal/ConfirmDialog/Toast 等是按其公开页面版式与通用后台设计规范**自行实现的等价骨架**。结论与来源已写入 `admin-vue/NOTICE.md`。

## 3. Build 结果

- `npm install` 成功（package-lock.json 已生成）；`npm run build` **成功**：55 个模块，主包 `index-*.js` 128.7 KB（gzip 50.6 KB），CSS 20.7 KB，13 个页面均为独立懒加载 chunk；产物在 `admin-vue/dist/`（共 244 KB）
- 产物 `dist/index.html` 资源引用为 `/admin/assets/index-*.js|css`，**base 路径正确**

## 4. 验证结果

1. **契约验证 `npm run verify`：17 项全部 PASS**，包括：
   - 登录：错误密码 401；只验 password 成功发 token；`GET /api/auth` 验活
   - `GET /api/nav` 返回整表 data（16 个顶层字段）
   - **整表 POST 体字段集合 = GET data 字段 + `baseUpdatedAt`，不增不减**（注：data 中的 `updatedAt` 为服务端字段，原样透传、服务端会重新生成，与旧后台整对象提交行为一致）
   - 过期 `baseUpdatedAt` → 409 + `conflict:true`
   - `GET /api/music` 返回歌单数组
   - 源码静态检查：token 键、409 处理、`wuming_cached_*`、快照键、主题键齐全；无 Sub2API 业务代码
2. **开发服务器冒烟**：mock（8788）+ `vite dev`（5173）实测：`/admin/` 页面可达，经 dev proxy 的 `GET /api/nav`、`POST /api/auth` 均按契约返回
3. **零改动确认**：本阶段全程只在 `~/workspace/home2026-admin/` 下写文件，未对 home2026 仓库做任何读写之外的操作（未推送、未建 PR、未改分支）

未做：真实 Cloudflare 环境（真 KV、真 ADMIN_PASSWORD）的端到端验证 — 留待 feat/vue-admin 分支预览部署后由 Ted 实测。

## 5. 部署阶段待办

### 5.1 scripts/build-admin.sh 用法
```bash
bash scripts/build-admin.sh                  # 前台 npm run build → 构建 admin-vue → 清空 dist/admin/ 并拷入新产物
SKIP_ADMIN=1 bash scripts/build-admin.sh     # 跳过开关：只建前台、保留旧后台（回滚用）
bash scripts/build-admin.sh --skip-frontend  # 只重建后台并替换 dist/admin/（dist 须已存在）
```

### 5.2 Cloudflare Pages 分支预览（feat/vue-admin，先只动预览、不动生产 main）
Ted 计划自行从 `feat/vue-admin` 分支构建发布验证，两种方式任选：
- **方式 A（推荐，零改线上设置）**：本地在分支检出后跑 `bash scripts/build-admin.sh`，再 `npx wrangler pages deploy dist --branch feat-vue-admin` 发布为该分支的预览部署；生产 main 的 Pages 设置完全不碰。
- **方式 B（Git 集成预览）**：若要用 Pages 的分支预览自动构建，构建命令填 `bash scripts/build-admin.sh`、输出目录填 `dist`、根目录留空。**注意：Pages 的构建命令是项目级设置，改了会影响生产部署**——所以此方式要么等预览验证通过、正式切换时再改，要么改后给 main 的部署加 `SKIP_ADMIN=1` 环境变量兜底。不要在验证阶段直接改生产配置。

### 5.3 其他待办
- 推送：按 `PUSH-LIST.md` 由主会话走审批把 `admin-vue/`、`scripts/build-admin.sh` 推到 `feat/vue-admin`（node_modules/dist 不推，admin-vue/.gitignore 已备好）
- 旧 admin 文件（根 `admin/index.html`、`public/admin/index.html`、`public/js/admin-main.js`）**先不删**，靠构建脚本在 dist 阶段替换；删除必须与根 `vite.config.ts` 的 `admin` 入口删除**同批进行**（否则前台构建报错），留待 Ted 预览验证通过后另行决定
- 预览验证清单：用真 ADMIN_PASSWORD 登录、逐页改一项并保存、回前台确认生效、双开页面测 409 冲突提示、导入一份旧备份 JSON

## 6. 与旧后台行为的差异清单

| 项 | 差异 | 性质 |
|---|---|---|
| 概览仿首页实时预览 | 已按批准砍掉，后续可补 | 已批准 |
| ping 小部件 | 简化为对本站 `/api/nav` 的单点往返耗时 + 状态徽标，不再多节点测速 | 已批准 |
| 分类/站点管理页 | 新增（旧后台没有，仅透传） | 已批准 |
| 保存乐观锁 | 新增 `baseUpdatedAt`，409 时弹冲突提示（旧客户端未用此字段） | 已批准 |
| 保存后本地缓存/快照 | 已复刻（`wuming_cached_*`、`wuming_config_snapshots` 最近 5 份） | 一致 |
| 书签列表 | 单一 DataTable（响应式横向滚动）代替旧的桌面表格+移动列表双视图；功能（增删改/排序/图标选择器）等价 | 实现差异 |
| 顶栏全局「保存」按钮 | 未复刻：新后台与旧后台主体行为一致，均为每项操作/表单提交即整表保存，无需全局按钮 | 实现差异 |
| 登录 | token 键、记住我、12h、静默验活均一致；用户名仍任意、默认回显上次用户名 | 一致 |
| 主题 | 键以 `admin_theme` 为主，读取时兼容旧键 `wuming_admin_theme`，默认深色 | 一致 |
| 播放器测试 | 歌单列表 + `<audio>` 试听，与旧行为等价 | 一致 |
