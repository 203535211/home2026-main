-- home2026 配置存储（D1 驱动专用），绑定名：DB 优先（CF 控制台默认名），NAV_DB 兼容，其余名字靠代码自动检测
-- 说明：本文件仅供审阅。实际建表由 functions/_shared/storage.js 的 D1 驱动
-- 在首次使用时以 CREATE TABLE IF NOT EXISTS 幂等自建，Ted 无需手动执行 SQL。
-- 设计见 DUAL-STORAGE-PLAN.md §4.2。

-- 板块行表：一行 = 整份文档的一个顶层板块，data 为该板块的 JSON 原文
CREATE TABLE IF NOT EXISTS nav_sections (
    section    TEXT PRIMARY KEY,          -- 板块名，如 'links' / 'player' / 'core' / 'extra'
    data       TEXT NOT NULL,             -- 板块内容的 JSON 序列化文本（对象/数组/字符串/布尔按原类型序列化）
    updated_at TEXT NOT NULL              -- 该板块最后写入时间（ISO 8601，服务端生成）
);

-- 元信息表：全局版本与播种/同步状态
CREATE TABLE IF NOT EXISTS nav_meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
-- 约定 rows：
--   schema_version    = '1'
--   global_updated_at = <整份文档的 updatedAt>（乐观锁比对基准，与 KV 文档里的 updatedAt 同语义）
--   seeded_from       = 'kv' | 'none'      （首次播种来源，诊断用）
--   seeded_at         = <ISO 时间>
--   sync_pending      = '0' | '1'          （dual 模式下副存（KV）落后于主存（D1）、待自愈时置 1）
--   seed_verified     = '1'                （播种门标记：仅在回读校验通过后写入；双绑时它在 = D1 转主读）

CREATE INDEX IF NOT EXISTS idx_nav_sections_updated ON nav_sections(updated_at);

-- 板块划分（与文档顶层字段的映射，无损往返）：
--   links / sites / categories / socials                          -> 对应顶层数组字段，原文 JSON
--   announcement / settings / wallpaper / motto / footer / player -> 对应顶层对象字段，原文 JSON
--   customCss / customJs                                          -> 对应顶层字符串字段（JSON 字符串）
--   core                                                          -> 标量打包：{webTitle, favicon, enableLoadingScreen}
--   extra                                                         -> 兜底行：任何未在上列的顶层字段整包存这里，拼装时展开合并
-- updatedAt 不单独成行，存 nav_meta.global_updated_at，拼装时回填到文档顶层。
