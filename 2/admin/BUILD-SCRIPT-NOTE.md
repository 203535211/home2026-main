# BUILD-SCRIPT-NOTE — scripts/build-admin.sh 需要怎么改

结论：**CF Pages 侧的构建命令保持 `bash scripts/build-admin.sh`、输出目录 `dist` 不变**，
只改脚本内部两处（admin 段的包管理器与安装方式）：

本工程（admin-vue-upstream → 仓库 admin/）与上一版的区别：
- 依赖已按上游裁剪并改用 **npm** 管理（仓库内有 package-lock.json），不再用 pnpm；
  上游原 pnpm-lock.yaml 已删除，不要在脚本里调用 pnpm/corepack。
- 构建脚本只需 `npm install`（或 `npm ci`）+ `npm run build`，与脚本现状一致的部分不用动。

替换后的 build-admin.sh 中 admin 段应为（其余段落——前台 build、清空 dist/admin、
拷入产物、SKIP_ADMIN 开关——保持原样）：

```bash
echo "==> [2/3] 构建新 Vue 后台（admin/）"
cd "$ROOT/admin"
npm install
npm run build
```

即：**现有 scripts/build-admin.sh 实际无需任何改动**（它原本就是 npm install + npm run build），
本文件仅作核对记录。若后续改回 pnpm，需同步改这一段并提交 pnpm-lock.yaml。
