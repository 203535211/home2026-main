# NOTICE — 上游代码来源与许可

本工程（admin）直接基于开源项目 **Sub2API** 的前端代码构建：

- 上游仓库：https://github.com/Wei-Shaw/sub2api
- 所用提交：`0f6671457132425d1b84f3d80536b53e02942424`（本地副本位于构建工作区 upstream-sub2api/，未随本工程分发）
- 许可：**LGPL-3.0**，许可证原文见本工程根目录 `LICENSE` 文件（上游原文件，未改动）。

直接复用的上游部分（布局、通用组件、应用状态、样式与图标体系等，清单见仓库
docs/vue-admin/BUILD-REPORT-UPSTREAM.md）其版权归原作者所有，依 LGPL-3.0 条款使用。
上游的业务页面、业务组件与业务接口层已全部删除；home2026 后台的页面、接口层
（/api/auth、/api/nav、/api/music）与数据逻辑为本项目自有代码。

修改说明（相对上游的改动集中在）：工程配置（包名、base=/admin/、outDir、
删除上游公开设置注入插件）、AppLayout/AppSidebar/AppHeader/AuthLayout 与
app store 的业务解耦适配、i18n 语言包裁剪、支付类按钮样式删除。逐项清单见构建报告。
