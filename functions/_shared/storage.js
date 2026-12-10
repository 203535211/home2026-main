/**
 * Shared config storage layer for Cloudflare Pages Functions.
 * 路径: functions/_shared/storage.js（下划线目录不会被 Pages 注册为路由）
 *
 * 双兼容存储（设计见 DUAL-STORAGE-PLAN.md，含「修订 2：绑定决定模式」）：
 * - 没有任何模式开关：每个请求按实际绑定解析模式——只绑 KV 用 KV、只绑 D1 用 D1、
 *   两者都绑为 dual、都没绑为未绑定（与重构前的行为一致）。
 * - [FIX-9] 绑定只认名字（Ted 定版）：KV 只认变量名 KV、D1 只认变量名 DB，不再猜名、
 *   不再按接口形状扫描兜底——旧规则下登录接口的深扫曾把 Pages 自带的 ASSETS 绑定误认成 KV
 *   （D1 单绑时界面误报“K V 已连接”）。对不上名字就如实报未绑定。KV 驱动同键
 *   navigation_data、同整份 JSON 格式不变。板块行表 nav_sections + 元表 nav_meta
 *   （DDL 见 storage-ddl.sql，由驱动首次使用时幂等自建）。
 * - dual 主次由「播种门」决定：nav_meta.seed_verified 仅在“D1 写入后回读拼装与源数据
 *   深比对一致”后置上。门未开 → KV 主读 + 双写（D1 影子写失败不挡保存）；
 *   门已开 → D1 主读（空/错时 KV 兜底 + 读修复）+ 双写（KV 副存失败置 sync_pending 并自愈）。
 * - [FIX-9] 播种完成标记带指纹：校验成功时同时把被校验文档的指纹写入 nav_meta.seed_done。
 *   冷启动（新实例）先比对 seed_done 与 KV 当前文档指纹：一致 → 直接进 D1 主相位，
 *   不再重复全量核对；不一致（KV 文档在播种后被外部改动）→ 回到 seeding 走重新播种核对。
 * - [FIX-4] 主存偏好（override）：双绑时管理员可经顶栏胶囊开关指定 primary = d1 | kv。
 *   绑定决定“可用范围”，override 只在可用范围内决定“谁当主”；解析顺序为
 *   可用集 → override（在可用集内且目标已就绪才生效）→ 播种门默认。
 *   override 双写两处：D1 nav_meta.primary_override + KV 独立键 storage_primary
 *   （独立键，不进 navigation_data 文档）。override 指向未绑定/未就绪的存储时自动忽略，
 *   并在诊断里以 overrideIgnored 标明。切换动作 setPrimary() 先全量双写 + 双边回读校验
 *   一致才落 override，任一步失败不切换。
 *
 * 驱动统一接口：
 *   getConfig()              -> { data, updatedAt } | null
 *   saveConfig(data, opts)   -> { updatedAt }；opts.baseUpdatedAt 存在时做乐观锁校验，冲突抛 ConflictError
 *   getSection(name)         -> value | undefined
 *   saveSection(name, value) -> { updatedAt }
 *   getUpdatedAt()           -> string | null
 *   isEmpty()                -> boolean
 *   seedFrom(doc, updatedAt) -> { ok, verified }（写入整份并回读深比对校验）
 */

export class ConflictError extends Error {
    constructor(currentUpdatedAt) {
        super('配置已被其他页面更新（乐观锁冲突）');
        this.name = 'ConflictError';
        this.code = 'CONFLICT';
        this.currentUpdatedAt = currentUpdatedAt ?? null;
    }
}

const KV_KEY = 'navigation_data';
// [FIX-4] KV 侧主存偏好的独立键（与 navigation_data 分开，绝不进配置文档形状）
const KV_PRIMARY_KEY = 'storage_primary';
// [FIX-9] 绑定变量名写死：KV = env.KV，D1 = env.DB（见 resolveKvNamespace / resolveD1）

// 文档顶层字段（板块）全集，与 nav.js 组装的 dataToStore 保持一致
const ARRAY_SECTIONS = ['links', 'sites', 'categories', 'socials'];
const OBJECT_SECTIONS = ['announcement', 'settings', 'wallpaper', 'motto', 'footer', 'player'];
const STRING_SECTIONS = ['customCss', 'customJs'];
const NAMED_SECTIONS = [...ARRAY_SECTIONS, ...OBJECT_SECTIONS, ...STRING_SECTIONS];
const CORE_FIELDS = ['webTitle', 'favicon', 'enableLoadingScreen'];
const KNOWN_TOP_KEYS = new Set([...NAMED_SECTIONS, ...CORE_FIELDS]);
// 拼装输出顺序：与 nav.js dataToStore 的字段顺序一致，保证 GET 响应肉眼与 KV 模式一致
const DOC_ORDER = ['links', 'socials', 'categories', 'sites', 'announcement', 'settings', 'wallpaper', 'motto', 'footer', 'player', 'customCss', 'customJs'];

function logTag(tag, err) {
    // 结构化日志：便于在 Pages 日志里按 tag 检索存储层异常（不含任何数据内容）
    if (err !== undefined) {
        console.error(JSON.stringify({ tag, error: String(err && err.message ? err.message : err) }));
    } else {
        console.error(JSON.stringify({ tag }));
    }
}

// 规范化深比对：对象键排序后序列化（数组顺序敏感）
function normalizeForCompare(value) {
    if (Array.isArray(value)) return value.map(normalizeForCompare);
    if (value && typeof value === 'object') {
        const out = {};
        for (const key of Object.keys(value).sort()) {
            out[key] = normalizeForCompare(value[key]);
        }
        return out;
    }
    return value;
}

function deepEqual(a, b) {
    return JSON.stringify(normalizeForCompare(a)) === JSON.stringify(normalizeForCompare(b));
}

// ---------------------------------------------------------------------------
// 绑定探测 [FIX-9]：只认写死的变量名——KV = env.KV、D1 = env.DB。
// 不再猜名、不再按接口形状扫描 env：旧深扫曾把 Pages 自带的 ASSETS 绑定（带 get/put
// 形方法）误认成 KV（auth.js 的私有副本即因此在 D1 单绑时误报“K V 已连接”）。
// 名字对不上、或同名绑定不具备必需接口，一律如实返回未绑定。
// envKeys 保留：管理员诊断要展示服务端实际存在的环境键名。
// ---------------------------------------------------------------------------
export function resolveKvNamespace(env) {
    if (!env || typeof env !== 'object') {
        return { kv: null, bindingName: null, envKeys: [] };
    }

    const envKeys = Object.keys(env);
    const candidate = env.KV;
    if (candidate && typeof candidate.get === 'function' && typeof candidate.put === 'function') {
        return { kv: candidate, bindingName: 'KV', envKeys };
    }

    return { kv: null, bindingName: null, envKeys };
}

export function resolveD1(env) {
    if (!env || typeof env !== 'object') {
        return { db: null, bindingName: null };
    }

    const candidate = env.DB;
    if (candidate && typeof candidate.prepare === 'function') {
        return { db: candidate, bindingName: 'DB' };
    }

    return { db: null, bindingName: null };
}

// [FIX-9] 文档指纹：updatedAt + 规范化全文的 FNV-1a 哈希。播种校验成功时把指纹存入
// nav_meta.seed_done，冷启动据此判断“D1 里那份已校验数据是否仍与 KV 当前文档一致”。
function docFingerprint(data) {
    const updatedAt = data && typeof data.updatedAt === 'string' ? data.updatedAt : '';
    const text = JSON.stringify(normalizeForCompare(data));
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return `${updatedAt}#${(hash >>> 0).toString(16)}`;
}

// ---------------------------------------------------------------------------
// 文档 <-> 板块行 的无损互转（D1 驱动专用）
// ---------------------------------------------------------------------------
function splitDoc(doc) {
    const rows = {};
    for (const section of NAMED_SECTIONS) {
        if (doc[section] !== undefined) rows[section] = doc[section];
    }
    const core = {};
    let hasCore = false;
    for (const field of CORE_FIELDS) {
        if (doc[field] !== undefined) {
            core[field] = doc[field];
            hasCore = true;
        }
    }
    if (hasCore) rows.core = core;
    const extra = {};
    for (const key of Object.keys(doc)) {
        if (!KNOWN_TOP_KEYS.has(key) && key !== 'updatedAt') {
            extra[key] = doc[key];
        }
    }
    if (Object.keys(extra).length > 0) rows.extra = extra;
    return rows;
}

function assembleDoc(rows, globalUpdatedAt) {
    const doc = {};
    const named = {};
    for (const section of NAMED_SECTIONS) {
        if (rows[section] !== undefined) named[section] = rows[section];
    }
    for (const section of DOC_ORDER) {
        if (named[section] !== undefined) doc[section] = named[section];
    }
    if (rows.core && typeof rows.core === 'object') {
        for (const field of CORE_FIELDS) {
            if (rows.core[field] !== undefined) doc[field] = rows.core[field];
        }
    }
    if (rows.extra && typeof rows.extra === 'object') {
        for (const key of Object.keys(rows.extra)) {
            if (doc[key] === undefined) doc[key] = rows.extra[key];
        }
    }
    if (globalUpdatedAt) doc.updatedAt = globalUpdatedAt;
    return doc;
}

// ---------------------------------------------------------------------------
// KV 驱动：与重构前行为逐字兼容
// ---------------------------------------------------------------------------
class KvDriver {
    constructor(kv, bindingName) {
        this.kind = 'kv';
        this.kv = kv;
        this.bindingName = bindingName;
    }

    async getConfig() {
        const stored = await this.kv.get(KV_KEY, { type: 'json' });
        if (!stored || typeof stored !== 'object') return null;
        return { data: stored, updatedAt: typeof stored.updatedAt === 'string' ? stored.updatedAt : null };
    }

    async saveConfig(data, opts = {}) {
        if (opts.baseUpdatedAt) {
            const existing = await this.getConfig();
            const current = existing ? existing.updatedAt : null;
            if (current && current !== opts.baseUpdatedAt) {
                throw new ConflictError(current);
            }
        }
        await this.kv.put(KV_KEY, JSON.stringify(data));
        return { updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null };
    }

    async getSection(name) {
        const config = await this.getConfig();
        return config ? config.data[name] : undefined;
    }

    async saveSection(name, value) {
        const existing = await this.getConfig();
        const doc = existing ? { ...existing.data } : {};
        doc[name] = value;
        doc.updatedAt = new Date().toISOString();
        await this.kv.put(KV_KEY, JSON.stringify(doc));
        return { updatedAt: doc.updatedAt };
    }

    async getUpdatedAt() {
        const config = await this.getConfig();
        return config ? config.updatedAt : null;
    }

    async isEmpty() {
        return (await this.getConfig()) === null;
    }

    async seedFrom(doc, updatedAt) {
        const toWrite = { ...doc };
        if (updatedAt) toWrite.updatedAt = updatedAt;
        await this.kv.put(KV_KEY, JSON.stringify(toWrite));
        const back = await this.getConfig();
        const verified = !!back && deepEqual(back.data, toWrite);
        return { ok: true, verified };
    }

    // [FIX-4] 主存偏好（独立键 storage_primary，纯文本 'd1' | 'kv'）
    async getPrimaryOverride() {
        const raw = await this.kv.get(KV_PRIMARY_KEY);
        return typeof raw === 'string' && raw ? raw : null;
    }

    async setPrimaryOverride(value) {
        await this.kv.put(KV_PRIMARY_KEY, value);
    }
}

// ---------------------------------------------------------------------------
// D1 驱动：板块行表 nav_sections + 元表 nav_meta
// ---------------------------------------------------------------------------
const DDL_STATEMENTS = [
    `CREATE TABLE IF NOT EXISTS nav_sections (
        section    TEXT PRIMARY KEY,
        data       TEXT NOT NULL,
        updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS nav_meta (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_nav_sections_updated ON nav_sections(updated_at)`
];

class D1Driver {
    constructor(db, bindingName) {
        this.kind = 'd1';
        this.db = db;
        this.bindingName = bindingName;
        this._ddlPromise = null;
    }

    async _ensureSchema() {
        if (!this._ddlPromise) {
            this._ddlPromise = (async () => {
                await this.db.batch(DDL_STATEMENTS.map(sql => this.db.prepare(sql)));
                await this.db.prepare(
                    `INSERT OR IGNORE INTO nav_meta (key, value) VALUES ('schema_version', '1')`
                ).run();
            })().catch(err => {
                this._ddlPromise = null;
                throw err;
            });
        }
        return this._ddlPromise;
    }

    async _getMeta(key) {
        await this._ensureSchema();
        const row = await this.db.prepare(`SELECT value FROM nav_meta WHERE key = ?`).bind(key).first();
        return row ? row.value : null;
    }

    async _setMeta(key, value) {
        await this._ensureSchema();
        await this.db.prepare(
            `INSERT INTO nav_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`
        ).bind(key, value).run();
    }

    async getMeta(key) {
        try {
            return await this._getMeta(key);
        } catch (_) {
            return null;
        }
    }

    async getMetaMap(keys) {
        try {
            await this._ensureSchema();
            if (!Array.isArray(keys) || keys.length === 0) return {};
            const placeholders = keys.map(() => '?').join(', ');
            const { results } = await this.db.prepare(
                `SELECT key, value FROM nav_meta WHERE key IN (${placeholders})`
            ).bind(...keys).all();
            const map = {};
            for (const row of results || []) {
                map[row.key] = row.value;
            }
            return map;
        } catch (_) {
            return {};
        }
    }

    async setMeta(key, value) {
        return this._setMeta(key, value);
    }

    async _readAllRows() {
        await this._ensureSchema();
        const { results } = await this.db.prepare(`SELECT section, data FROM nav_sections`).all();
        const rows = {};
        for (const row of results || []) {
            try {
                rows[row.section] = JSON.parse(row.data);
            } catch (_) {
                // 单行损坏不让整份读取崩溃：跳过该板块（上层会按缺失处理）
                logTag('storage.d1.row_parse_failed');
            }
        }
        return rows;
    }

    async getConfig() {
        const [rows, globalUpdatedAt] = await Promise.all([
            this._readAllRows(),
            this._getMeta('global_updated_at')
        ]);
        if (Object.keys(rows).length === 0) return null;
        const data = assembleDoc(rows, globalUpdatedAt);
        return { data, updatedAt: globalUpdatedAt };
    }

    async saveConfig(data, opts = {}) {
        await this._ensureSchema();
        const updatedAt = typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString();

        let lockedOldUpdatedAt = null;
        if (opts.baseUpdatedAt) {
            const current = await this._getMeta('global_updated_at');
            if (current && current !== opts.baseUpdatedAt) {
                throw new ConflictError(current);
            }
            if (current) {
                // 条件更新收紧并发窗口：基准值已被别人改过则 changes=0
                const res = await this.db.prepare(
                    `UPDATE nav_meta SET value = ? WHERE key = 'global_updated_at' AND value = ?`
                ).bind(updatedAt, opts.baseUpdatedAt).run();
                if (!res || !res.meta || res.meta.changes === 0) {
                    const now = await this._getMeta('global_updated_at');
                    throw new ConflictError(now);
                }
                lockedOldUpdatedAt = current;
            }
        }

        const rows = splitDoc(data);
        const statements = [];
        const present = new Set(Object.keys(rows));
        // 清理本次文档里不存在的已知板块行，避免删板块后残行复活
        const allRowNames = [...NAMED_SECTIONS, 'core', 'extra'];
        const missing = allRowNames.filter(name => !present.has(name));
        if (missing.length > 0) {
            const placeholders = missing.map(() => '?').join(', ');
            statements.push(
                this.db.prepare(`DELETE FROM nav_sections WHERE section IN (${placeholders})`).bind(...missing)
            );
        }
        for (const [section, value] of Object.entries(rows)) {
            statements.push(
                this.db.prepare(
                    `INSERT INTO nav_sections (section, data, updated_at) VALUES (?, ?, ?)
                     ON CONFLICT(section) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
                ).bind(section, JSON.stringify(value), updatedAt)
            );
        }
        statements.push(
            this.db.prepare(
                `INSERT INTO nav_meta (key, value) VALUES ('global_updated_at', ?)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value`
            ).bind(updatedAt)
        );
        try {
            await this.db.batch(statements);
        } catch (err) {
            if (lockedOldUpdatedAt) {
                try {
                    await this.db.prepare(
                        `UPDATE nav_meta SET value = ? WHERE key = 'global_updated_at' AND value = ?`
                    ).bind(lockedOldUpdatedAt, updatedAt).run();
                } catch (_) { /* 回滚失败只留原错误抛出 */ }
            }
            throw err;
        }
        return { updatedAt };
    }

    async getSection(name) {
        await this._ensureSchema();
        if (CORE_FIELDS.includes(name)) {
            const row = await this.db.prepare(`SELECT data FROM nav_sections WHERE section = 'core'`).first();
            if (!row) return undefined;
            try {
                const core = JSON.parse(row.data);
                return core ? core[name] : undefined;
            } catch (_) {
                return undefined;
            }
        }
        if (NAMED_SECTIONS.includes(name)) {
            const row = await this.db.prepare(`SELECT data FROM nav_sections WHERE section = ?`).bind(name).first();
            if (!row) return undefined;
            try {
                return JSON.parse(row.data);
            } catch (_) {
                return undefined;
            }
        }
        const extraRow = await this.db.prepare(`SELECT data FROM nav_sections WHERE section = 'extra'`).first();
        if (!extraRow) return undefined;
        try {
            const extra = JSON.parse(extraRow.data);
            return extra ? extra[name] : undefined;
        } catch (_) {
            return undefined;
        }
    }

    async saveSection(name, value) {
        await this._ensureSchema();
        const updatedAt = new Date().toISOString();
        const statements = [];
        if (CORE_FIELDS.includes(name)) {
            const existing = await this._readCore();
            const core = { ...(existing || {}), [name]: value };
            statements.push(
                this.db.prepare(
                    `INSERT INTO nav_sections (section, data, updated_at) VALUES ('core', ?, ?)
                     ON CONFLICT(section) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
                ).bind(JSON.stringify(core), updatedAt)
            );
        } else if (NAMED_SECTIONS.includes(name)) {
            statements.push(
                this.db.prepare(
                    `INSERT INTO nav_sections (section, data, updated_at) VALUES (?, ?, ?)
                     ON CONFLICT(section) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
                ).bind(name, JSON.stringify(value), updatedAt)
            );
        } else {
            const extraRow = await this.db.prepare(`SELECT data FROM nav_sections WHERE section = 'extra'`).first();
            let extra = {};
            if (extraRow) {
                try { extra = JSON.parse(extraRow.data) || {}; } catch (_) { extra = {}; }
            }
            extra[name] = value;
            statements.push(
                this.db.prepare(
                    `INSERT INTO nav_sections (section, data, updated_at) VALUES ('extra', ?, ?)
                     ON CONFLICT(section) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
                ).bind(JSON.stringify(extra), updatedAt)
            );
        }
        statements.push(
            this.db.prepare(
                `INSERT INTO nav_meta (key, value) VALUES ('global_updated_at', ?)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value`
            ).bind(updatedAt)
        );
        await this.db.batch(statements);
        return { updatedAt };
    }

    async _readCore() {
        const row = await this.db.prepare(`SELECT data FROM nav_sections WHERE section = 'core'`).first();
        if (!row) return {};
        try {
            return JSON.parse(row.data) || {};
        } catch (_) {
            return {};
        }
    }

    async getUpdatedAt() {
        return this._getMeta('global_updated_at');
    }

    async isEmpty() {
        await this._ensureSchema();
        const row = await this.db.prepare(`SELECT COUNT(*) AS n FROM nav_sections`).first();
        return !row || !row.n;
    }

    // 写入整份并回读深比对；verified=true 才允许调用方置 seed_verified
    async seedFrom(doc, updatedAt) {
        const toWrite = { ...doc };
        if (updatedAt) toWrite.updatedAt = updatedAt;
        await this.saveConfig(toWrite);
        const back = await this.getConfig();
        const verified = !!back && deepEqual(back.data, toWrite);
        return { ok: true, verified };
    }
}

// ---------------------------------------------------------------------------
// Facade：模式解析（绑定决定模式）+ dual 编排（播种门 / 双写 / 兜底 / 自愈）
// ---------------------------------------------------------------------------
class StorageContext {
    constructor(env) {
        this.env = env || {};
        const { kv, bindingName, envKeys } = resolveKvNamespace(this.env);
        const { db, bindingName: d1BindingName } = resolveD1(this.env);
        this.envKeys = envKeys;
        this.kv = kv ? new KvDriver(kv, bindingName) : null;
        this.d1 = db ? new D1Driver(db, d1BindingName) : null;
        this.kvBindingName = this.kv ? bindingName : null;
        this.d1BindingName = this.d1 ? d1BindingName : null;

        if (this.kv && this.d1) this.mode = 'dual';
        else if (this.kv) this.mode = 'kv';
        else if (this.d1) this.mode = 'd1';
        else this.mode = null;
        this.available = this.mode !== null;

        this._phase = null; // dual: 'seeding' | 'd1_primary'
        this._seedState = this.mode === 'dual' ? 'pending' : 'not_applicable';
        this._seedAttempted = false;
        this._seedPromise = null;
        // [FIX-4] 主存偏好解析结果（由 _resolvePrimary 填充）
        this._override = null; // 管理员指定的主存：'d1' | 'kv' | null（原始值，含非法值）
        this._overrideLoaded = false;
        this._overrideIgnored = false; // override 存在但当前不生效（目标未绑定/未就绪/非法）
        this._effectivePrimary = null; // 实际主存：'kv' | 'd1' | null
        this._primarySource = null; // 主存来源：'override' | 'seed-gate' | 'single' | 'none'
    }

    get primaryDriver() {
        if (this.mode === 'kv') return this.kv;
        if (this.mode === 'd1') return this.d1;
        if (this.mode === 'dual') {
            const kind = this._effectivePrimary || (this._phase === 'd1_primary' ? 'd1' : 'kv');
            return kind === 'd1' ? this.d1 : this.kv;
        }
        return null;
    }

    // 公开 GET / POST 响应里的 source 枚举（扩展值，形状不变）
    sourceForRead() {
        if (this.mode === 'kv') return 'cloudflare_kv';
        if (this.mode === 'd1') return 'cloudflare_d1';
        if (this.mode === 'dual') {
            const kind = this._effectivePrimary || (this._phase === 'd1_primary' ? 'd1' : 'kv');
            return kind === 'd1' ? 'dual_d1_primary' : 'dual_kv_primary';
        }
        return 'default';
    }

    sourceForWrite() {
        return this.sourceForRead();
    }

    async _resolvePhase() {
        if (this.mode !== 'dual') return;
        if (this._phase) return;
        try {
            const meta = await this.d1.getMetaMap(['seed_verified', 'seed_done', 'primary_override', 'sync_pending']);
            this._prefetchedMeta = meta;
            const verified = meta.seed_verified;
            if (verified !== '1') {
                this._phase = 'seeding';
                return;
            }
            // [FIX-9] seed_verified 之外再查带指纹的完成标记 seed_done：
            // 与 KV 当前文档指纹一致 → 已校验数据未被动过，直接开门（冷启动不再重复核对）；
            // 不一致 → KV 文档在播种后被外部改动，回到 seeding 走 _doSeed 的 stale 复核路径。
            const done = meta.seed_done;
            if (!done) {
                // FIX-9 之前播种的老数据没有指纹：沿用对 seed_verified 的信任，
                // 指纹会在下一次校验成功（播种/双写校验/读修复）时补写。
                this._phase = 'd1_primary';
                this._seedState = 'verified';
                return;
            }
            let kvConfig = null;
            try { kvConfig = await this.kv.getConfig(); } catch (_) { kvConfig = null; }
            if (!kvConfig || docFingerprint(kvConfig.data) === done) {
                // KV 为空/读不到时无法证伪（D1 主读本身有 KV 兜底逻辑），同样开门
                this._phase = 'd1_primary';
                this._seedState = 'verified';
            } else {
                this._phase = 'seeding';
                this._seedState = 'stale';
            }
        } catch (err) {
            logTag('storage.phase.resolve_failed', err);
            this._phase = 'seeding';
        }
    }

    // [FIX-9] 播种校验成功的统一落标记：seed_verified + 带指纹的 seed_done（供冷启动快速开门）。
    // doc 为刚通过回读深比对的那份文档（其内容此刻在 KV 与 D1 两边一致）。
    async _markSeedVerified(doc) {
        try {
            await this.d1.setMeta('seed_verified', '1');
            if (doc && typeof doc === 'object') {
                await this.d1.setMeta('seed_done', docFingerprint(doc));
            }
        } catch (err) {
            logTag('storage.seed.mark_failed', err);
        }
        this._phase = 'd1_primary';
        this._seedState = 'verified';
    }

    // [FIX-4] 读主存偏好：D1 nav_meta.primary_override 优先，KV 独立键 storage_primary 兜底
    // （setPrimary 落盘时两处同写，正常情况下两者一致；返回原始字符串，合法性在 _resolvePrimary 判定）
    async _readOverride() {
        try {
            const fromD1 = this._prefetchedMeta && this._prefetchedMeta.primary_override !== undefined
                ? this._prefetchedMeta.primary_override
                : await this.d1.getMeta('primary_override');
            if (fromD1) return fromD1;
        } catch (_) { /* 读不到时走 KV 兜底 */ }
        try {
            const fromKv = await this.kv.getPrimaryOverride();
            if (fromKv) return fromKv;
        } catch (_) { /* 两处都读不到视为未指定 */ }
        return null;
    }

    // [FIX-4] 解析实际主存：绑定决定可用集 → override（在可用集内且目标就绪才生效）→ 播种门默认。
    // dual 下 override='d1' 还要求 seed_verified 已成立（D1 数据已校验完整），否则忽略 override 回退播种门。
    async _resolvePrimary() {
        if (this.mode === 'kv' || this.mode === 'd1') {
            this._effectivePrimary = this.mode;
            this._primarySource = 'single';
            return;
        }
        if (this.mode !== 'dual') {
            this._effectivePrimary = null;
            this._primarySource = 'none';
            return;
        }
        await this._resolvePhase();
        if (!this._overrideLoaded) {
            this._overrideLoaded = true;
            try {
                this._override = await this._readOverride();
            } catch (err) {
                logTag('storage.override.read_failed', err);
                this._override = null;
            }
        }
        const gateOpen = this._phase === 'd1_primary';
        this._overrideIgnored = false;
        if (this._override === 'kv') {
            this._effectivePrimary = 'kv';
            this._primarySource = 'override';
        } else if (this._override === 'd1') {
            if (gateOpen) {
                this._effectivePrimary = 'd1';
                this._primarySource = 'override';
            } else {
                // 指向未就绪的 D1：自动忽略，回退播种门（诊断里标 overrideIgnored）
                this._overrideIgnored = true;
                this._effectivePrimary = 'kv';
                this._primarySource = 'seed-gate';
            }
        } else {
            if (this._override !== null && this._override !== '') this._overrideIgnored = true; // 非法值
            this._effectivePrimary = gateOpen ? 'd1' : 'kv';
            this._primarySource = 'seed-gate';
        }
    }

    // 懒播种：仅 dual 且 D1 为空时触发；失败安全回退（保持 KV 主读），不抛错
    async _ensureSeed() {
        if (this.mode !== 'dual') return;
        await this._resolvePhase();
        if (this._phase === 'd1_primary' || this._seedAttempted) return;
        if (!this._seedPromise) {
            this._seedAttempted = true;
            this._seedPromise = this._doSeed().catch(err => {
                logTag('storage.seed.failed', err);
                this._seedState = 'failed';
            });
        }
        await this._seedPromise;
    }

    async _doSeed() {
        if (this._seedState === 'stale') {
            // [FIX-9] 冷启动指纹不一致的重新核对：先整份深比对（可能只是标记过期、数据其实一致），
            // 一致则刷新标记直接开门；不一致才以 KV 为源重新播种（播种门语义：开门前 KV 是权威源）。
            const kvConfig = await this.kv.getConfig();
            if (!kvConfig) {
                this._seedState = 'empty_source';
                return;
            }
            let d1Config = null;
            try { d1Config = await this.d1.getConfig(); } catch (_) { d1Config = null; }
            if (d1Config && deepEqual(d1Config.data, kvConfig.data)) {
                await this._markSeedVerified(kvConfig.data);
                return;
            }
            const result = await this.d1.seedFrom(kvConfig.data, kvConfig.updatedAt);
            if (result.verified) {
                await this.d1.setMeta('seeded_from', 'kv');
                await this._markSeedVerified(kvConfig.data);
            } else {
                this._seedState = 'failed';
                logTag('storage.seed.verify_mismatch');
            }
            return;
        }
        const empty = await this.d1.isEmpty();
        if (!empty) {
            // D1 已有行但未校验：等整份双写时的写后校验开门（见 saveConfig）
            this._seedState = 'pending';
            return;
        }
        // 注意：seeded_from='none' 只是“某次检查时 KV 为空”的诊断记录，绝不能粘住播种——
        // KV 之后被写入数据（先绑 D1 后绑 KV、或后台首次保存前）必须仍能播种，故每次都先复查 KV。
        const kvConfig = await this.kv.getConfig();
        if (!kvConfig) {
            await this.d1.setMeta('seeded_from', 'none');
            this._seedState = 'empty_source';
            return;
        }
        const result = await this.d1.seedFrom(kvConfig.data, kvConfig.updatedAt);
        await this.d1.setMeta('seeded_from', 'kv');
        await this.d1.setMeta('seeded_at', new Date().toISOString());
        if (result.verified) {
            await this._markSeedVerified(kvConfig.data);
        } else {
            this._seedState = 'failed';
            logTag('storage.seed.verify_mismatch');
        }
    }

    // 管理员手动触发的播种检查（POST /api/nav {action:'seed_d1'}）
    async runSeedCheck() {
        if (this.mode !== 'dual') {
            return { seedState: 'not_applicable', dualPhase: null };
        }
        this._seedAttempted = false;
        this._seedPromise = null;
        await this._ensureSeed();
        // 门未开且 D1 非空未校验时，强制用 KV 当前整份跑一次写后校验例程
        if (this._phase !== 'd1_primary') {
            try {
                const kvConfig = await this.kv.getConfig();
                if (kvConfig) {
                    const result = await this.d1.seedFrom(kvConfig.data, kvConfig.updatedAt);
                    if (result.verified) {
                        await this._markSeedVerified(kvConfig.data);
                    } else {
                        this._seedState = 'failed';
                    }
                }
            } catch (err) {
                logTag('storage.seed.failed', err);
                this._seedState = 'failed';
            }
        }
        await this._resolvePrimary();
        return { seedState: this._seedState, dualPhase: this._phase };
    }

    async getConfig() {
        if (!this.available) return null;
        if (this.mode === 'kv') return this.kv.getConfig();
        if (this.mode === 'd1') return this.d1.getConfig();

        // dual：按实际主存读（override 优先于播种门，见 _resolvePrimary）
        await this._ensureSeed();
        await this._resolvePrimary();
        if (this._effectivePrimary !== 'd1') {
            const kvConfig = await this.kv.getConfig();
            if (kvConfig) return kvConfig;
            // KV 主读为空的极端情况（如 KV 被清空而 D1 有数据）：D1 兜底读，不让前台掉默认数据
            try {
                const d1Config = await this.d1.getConfig();
                if (d1Config) return d1Config;
            } catch (err) {
                logTag('storage.dualread.kv_primary_d1_fallback_failed', err);
            }
            return kvConfig;
        }
        let d1Config = null;
        let d1Error = null;
        try {
            d1Config = await this.d1.getConfig();
        } catch (err) {
            d1Error = err;
            logTag('storage.dualread.d1_failed', err);
        }
        if (d1Config) {
            await this._maybeHealSecondary(d1Config);
            return d1Config;
        }
        // D1 空/错 → KV 兜底 + 读修复
        const kvConfig = await this.kv.getConfig();
        if (kvConfig) {
            try {
                const repaired = await this.d1.seedFrom(kvConfig.data, kvConfig.updatedAt);
                if (repaired.verified) {
                    await this._markSeedVerified(kvConfig.data);
                }
            } catch (err) {
                logTag('storage.read_repair.failed', err);
            }
        }
        if (!kvConfig && d1Error) throw d1Error;
        return kvConfig;
    }

    // sync_pending 自愈：主存（D1）有待同步标记时，把主存整份重写到副存（KV）并清标记
    async _maybeHealSecondary(d1Config) {
        try {
            const pending = this._prefetchedMeta && this._prefetchedMeta.sync_pending !== undefined
                ? this._prefetchedMeta.sync_pending
                : await this.d1.getMeta('sync_pending');
            if (pending !== '1') return;
            await this.kv.seedFrom(d1Config.data, d1Config.updatedAt);
            await this.d1.setMeta('sync_pending', '0');
            if (this._prefetchedMeta) this._prefetchedMeta.sync_pending = '0';
            // [FIX-9] 自愈后两边同为 D1 当前文档：刷新播种指纹，冷启动可直接开门
            await this._markSeedVerified(d1Config.data);
        } catch (err) {
            logTag('storage.selfheal.failed', err);
        }
    }

    async saveConfig(data, opts = {}) {
        if (!this.available) throw new Error('未检测到任何存储绑定');
        if (this.mode === 'kv') return this.kv.saveConfig(data, opts);
        if (this.mode === 'd1') return this.d1.saveConfig(data, opts);

        // dual：按实际主存编排（override 指定 KV 为主时，即使播种门已开也走 KV 主写路径）
        await this._ensureSeed();
        await this._resolvePrimary();
        if (this._effectivePrimary !== 'd1') {
            // KV 是主存（锁在此校验，失败即整单失败），D1 影子写 + 写后校验开门
            const result = await this.kv.saveConfig(data, opts);
            try {
                const check = await this.d1.seedFrom(data, typeof data.updatedAt === 'string' ? data.updatedAt : result.updatedAt);
                if (check.verified) {
                    await this.d1.setMeta('seeded_from', 'kv');
                    await this._markSeedVerified(data);
                }
            } catch (err) {
                logTag('storage.dualwrite.d1_failed', err);
            }
            return result;
        }

        // 门已开：D1 主存先写（锁在此校验），KV 副存后写；副存失败不挡保存
        const result = await this.d1.saveConfig(data, opts);
        let warning;
        try {
            await this.kv.saveConfig(data);
            // [FIX-9] 双写都成功：两边此刻同为 data，刷新播种指纹供冷启动直接开门
            // （副存失败走 sync_pending 时不刷新：指纹仍指向两边一致的上一版，冷启动比对 KV 恰好命中）
            await this._markSeedVerified(data);
            // 双写都成功：若之前有待同步标记，清掉
            try {
                const pending = await this.d1.getMeta('sync_pending');
                if (pending === '1') await this.d1.setMeta('sync_pending', '0');
            } catch (_) { /* 清标记失败不影响保存结果 */ }
        } catch (err) {
            logTag('storage.dualwrite.secondary_failed', err);
            warning = 'secondary_sync_failed';
            try {
                await this.d1.setMeta('sync_pending', '1');
            } catch (_) { /* 标记失败只剩日志兜底 */ }
        }
        return warning ? { ...result, storageWarning: warning } : result;
    }

    async getSection(name) {
        if (!this.available) return undefined;
        const config = await this.getConfig();
        return config ? config.data[name] : undefined;
    }

    async getUpdatedAt() {
        const config = await this.getConfig();
        return config ? config.updatedAt : null;
    }

    // [FIX-4] 管理员切换主存（POST /api/nav {action:'set_primary', primary:'d1'|'kv'}）。
    // 安全规则：目标未绑定直接拒绝；切 D1 前 seed_verified 必须已成立（未成立先自动播种+校验，
    // 仍不成立则拒绝）；切换前先把当前权威数据全量双写并双边回读深比对，一致才落 override；
    // 任一步失败都不切换、返回明确原因。成功后 override 同写 D1 meta 与 KV 独立键两处。
    async setPrimary(target) {
        if (!this.available) {
            return { ok: false, error: '未检测到任何存储绑定，无法切换主存储' };
        }
        if (target !== 'd1' && target !== 'kv') {
            return { ok: false, error: '目标存储参数无效（仅支持 d1 / kv）' };
        }
        const targetBound = target === 'd1' ? !!this.d1 : !!this.kv;
        if (!targetBound) {
            return { ok: false, error: `目标存储 ${target === 'd1' ? 'D1' : 'KV'} 未绑定，无法切换为主存储` };
        }
        if (this.mode !== 'dual') {
            // 单绑：目标即唯一存储，本来就是主存，无需落 override
            await this._resolvePrimary();
            return { ok: true, primary: this._effectivePrimary, note: 'single_mode' };
        }

        await this._ensureSeed();
        await this._resolvePrimary();
        if (this._effectivePrimary === target && this._primarySource === 'override') {
            return { ok: true, primary: target, note: 'already_primary' };
        }

        // 1) 切到 D1 前必须 seed_verified 已成立；未成立先触发播种+校验，仍不成立则拒绝
        if (target === 'd1') {
            let verified = false;
            try {
                verified = (await this.d1.getMeta('seed_verified')) === '1';
            } catch (_) { /* 读不到按未成立处理，走播种流程 */ }
            if (!verified) {
                const seed = await this.runSeedCheck();
                verified = seed.seedState === 'verified' || this._phase === 'd1_primary';
            }
            if (!verified) {
                return { ok: false, error: 'D1 尚未通过播种回读校验，无法切换为 D1 主存储（已尝试自动播种，校验仍未通过）' };
            }
        }

        // 2) 切换前全量双写 + 双边回读校验：以当前主存读到的权威数据为准，两边都深比对一致才继续
        const current = await this.getConfig();
        if (!current || !current.data) {
            return { ok: false, error: '当前尚未保存任何配置数据，无法执行切换校验' };
        }
        const updatedAt = current.updatedAt
            || (typeof current.data.updatedAt === 'string' ? current.data.updatedAt : null);
        try {
            const kvCheck = await this.kv.seedFrom(current.data, updatedAt);
            if (!kvCheck.verified) {
                return { ok: false, error: '切换前校验失败：数据写入 KV 后回读不一致，未切换' };
            }
            const d1Check = await this.d1.seedFrom(current.data, updatedAt);
            if (!d1Check.verified) {
                return { ok: false, error: '切换前校验失败：数据写入 D1 后回读不一致，未切换' };
            }
        } catch (err) {
            logTag('storage.set_primary.sync_failed', err);
            return { ok: false, error: '切换前全量同步失败，未切换：' + (err && err.message ? err.message : String(err)) };
        }
        // 两边已证实一致：顺手补齐播种门与同步标记（事实标记，非主次决定因素——override 优先）
        try {
            await this._markSeedVerified(current.data);
            await this.d1.setMeta('sync_pending', '0');
        } catch (_) { /* 标记补齐失败不挡切换，下一次播种检查会再置 */ }

        // 3) 落 override：D1 meta 与 KV 独立键同写；任一失败回滚 D1 meta 到旧值、不切换
        const prevOverride = this._override;
        try {
            await this.d1.setMeta('primary_override', target);
            await this.kv.setPrimaryOverride(target);
        } catch (err) {
            try {
                await this.d1.setMeta('primary_override', prevOverride || '');
            } catch (_) { /* 回滚失败只剩日志兜底，下次解析以 KV 键兜底纠正 */ }
            logTag('storage.set_primary.persist_failed', err);
            return { ok: false, error: '主存偏好保存失败，未切换：' + (err && err.message ? err.message : String(err)) };
        }
        this._override = target;
        this._overrideLoaded = true;
        await this._resolvePrimary();
        return { ok: true, primary: this._effectivePrimary };
    }

    // 管理员诊断字段（仅带 token 的响应使用，公开响应不带这些字段）
    async storageDiag() {
        if (this.mode === 'dual') {
            await this._resolvePrimary();
        } else if (this.mode) {
            this._effectivePrimary = this.mode;
            this._primarySource = 'single';
            // 单绑时也读出已持久化的 override 供诊断展示：它指向未绑定的存储时必然被忽略
            if (!this._overrideLoaded) {
                this._overrideLoaded = true;
                try {
                    if (this.d1) {
                        const v = await this.d1.getMeta('primary_override');
                        if (v) this._override = v;
                    }
                    if (!this._override && this.kv) {
                        const v = await this.kv.getPrimaryOverride();
                        if (v) this._override = v;
                    }
                } catch (_) { /* 诊断读不到 override 不影响主流程 */ }
                if (this._override && this._override !== this.mode) this._overrideIgnored = true;
            }
        }
        const availableStores = [];
        if (this.kv) availableStores.push('kv');
        if (this.d1) availableStores.push('d1');
        const primaryKind = this.primaryDriver ? this.primaryDriver.kind : null;
        const diag = {
            storageMode: this.mode,
            primaryDriver: primaryKind,
            // [FIX-4] 胶囊开关/诊断弹窗用：可用存储、实际主存与来源、双写开关、override 原值与忽略标记
            availableStores,
            primary: primaryKind,
            primarySource: this._primarySource,
            primaryOverride: this._override || null,
            overrideIgnored: this._overrideIgnored,
            dualWrite: this.mode === 'dual',
            kvBindingName: this.kvBindingName,
            d1BindingName: this.d1BindingName,
            seedState: this._seedState,
            syncPending: false
        };
        if (this.mode === 'dual') {
            diag.dualPhase = this._phase;
            diag.seedState = this._seedState;
            try {
                diag.syncPending = (await this.d1.getMeta('sync_pending')) === '1';
            } catch (_) { /* 诊断失败不影响主流程 */ }
        }
        return diag;
    }
}

export function resolveStorage(env) {
    return new StorageContext(env);
}
