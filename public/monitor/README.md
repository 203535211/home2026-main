# Cloudflare 多账号监控系统 - 终极版 v12.50

这是一套基于模块化架构开发的专业级 Cloudflare 实时监控系统。本文档旨在提供完整的技术细节，帮助您快速部署、深度定制及维护。

---

## 📂 项目结构说明

```text
/
├── index.html          # 入口文件：包含版本控制、Viewport 适配及全局容器
├── style.css           # 样式入口：负责按序导入各模块 CSS
├── README.md           # 技术手册：即本文件
├── assets/             # 静态资源：存放图片、图标等
├── functions/          # 后端逻辑：(可选) 存放 Cloudflare Functions 接口
│   └── api/stats.js    # 示例 API：返回监控数据
├── css/
│   └── modules/
│       ├── base.css         # 核心样式：定义 CSS 变量、全局布局、安全区域适配、性能看板样式
│       ├── mode-common.css   # 通用样式：定义卡片基础、列表容器、3D 轮播指示点、更新闪烁动画
│       ├── mode-canvas.css   # 画布样式：定义各模式 Canvas 容器布局
│       ├── mode-acg.css      # 梦幻模式：ACG 模式专用背景及卡片样式
│       └── mode-ember.css    # 电路模式：Ember 模式专用样式
└── js/
    ├── app.js               # 调度中心：负责初始化、主题切换、性能监控、全局定时器
    └── modules/
        ├── DataManager.js   # 数据中心：负责 API 请求、LocalStorage 缓存、指数退避重试逻辑
        ├── ModeManager.js   # 模式中心：负责模式注册、切换逻辑、Canvas 动画启停控制
        ├── ListMode.js      # 列表模式：渲染逻辑
        ├── ThreeDMode.js    # 3D 模式：渲染及触摸交互逻辑
        ├── BackgroundParticles.js # 全局背景粒子动画
        └── ... (其他模式模块)
```

---

## 🔑 核心变量字典 添加账号变量

### 2. 部署至 Cloudflare Pages
部署过程非常简便，您可以直接将项目源码上传至 GitHub 并连接到 Cloudflare Pages。在构建设置中，无需输入任何构建命令，将根目录保持为 `/` 即可。

### 3. 环境变量配置
这是系统运行的关键步骤。您需要在 Pages 项目的设置中添加名为 `ACCOUNTS` 的环境变量。该变量的配置格式如下表所示：

| 变量名 | 配置格式 | 示例 |
| :--- | :--- | :--- |
| `ACCOUNTS` | `名称:AccountID:Token` | `主账号:888...:tkn_999...,备用:777...:tkn_666...` |

> **注意**：多个账号之间请使用英文逗号 (`,`) 分隔，单个账号内部的各项参数请使用英文冒号 (`:`) 分隔。
 
### 1. 业务逻辑变量 (js/modules/DataManager.js)
| 变量名 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `cacheKey` | `'cf_monitor_cache'` | LocalStorage 缓存的键名 |
| `retryDelay` | `2000` | 初始重试延迟（毫秒），失败后按指数增长 |
| `fetch('/api/stats')` | - | API 请求路径，可根据实际后端地址修改 |

### 2. 预警与性能变量 (js/app.js)
| 变量名 | 阈值/逻辑 | 说明 |
| :--- | :--- | :--- |
| `maxUsage >= 95` | 红色主题 | 触发 `theme-danger` 类，全局变红 |
| `maxUsage >= 80` | 橙色主题 | 触发 `theme-warning` 类，全局变橙 |
| `refreshInterval` | `30000` | 数据刷新间隔（30秒） |
| `lastFpsUpdate` | `1000` | FPS 看板更新频率（1秒） |

### 3. 视觉变量 (css/modules/base.css)
| 变量名 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `--theme-color` | `#00ff88` | 全局主题色（主色调） |
| `--theme-color-rgb` | `0, 255, 136` | 主题色的 RGB 格式，用于透明度计算 |
| `env(safe-area-inset-bottom)` | 动态 | 自动适配全面屏底部的安全间距 |

---

## 📡 API 数据契约 (JSON 规范)

后端接口 `/api/stats` 必须返回以下格式的 JSON 数据：

```json
{
  "success": true,
  "data": [
    {
      "name": "账号名称",
      "quotaPercent": 85,        // 配额使用百分比 (0-100)
      "totalRequests": 85000,    // 总请求数
      "remainingQuota": 15000,   // 剩余配额
      "workersRequests": 50000,  // Workers 请求数
      "pagesRequests": 35000     // Pages 请求数
    }
  ]
}
```

---

## 🛠️ 进阶维护技巧

### 如何关闭数据更新闪烁？
在 `css/modules/mode-common.css` 中找到 `.data-update-flash`，注释掉 `animation` 属性即可。

### 如何调整 3D 模式指示点位置？
在 `css/modules/mode-common.css` 中找到 `.indicators`，修改 `bottom` 属性。目前已适配安全区域：`calc(50px + env(safe-area-inset-bottom))`。

### 如何增加新的显示模式？
1. 在 `js/modules/` 下创建新的模式类。
2. 在 `js/app.js` 的 `init()` 方法中使用 `this.modeManager.registerMode` 进行注册。
3. 在 `js/app.js` 的 `initInteractions()` 中将新模式名称加入 `modes` 数组。

---
*Proudly powered by Manus Agent.*
