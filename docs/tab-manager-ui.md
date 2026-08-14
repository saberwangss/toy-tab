# toy-tab 标签管理前端技术设计文档（Demo 阶段）

> 参考 OneTab Plus 的标签管理界面，基于本项目技术栈（React 19 + TailwindCSS v4 + shadcn/ui new-york）
> 实现纯前端 Demo，虚拟数据驱动。设计体系部分已在本项目 `src/entrypoints/global.css` 中落地实现。

---

## 1. 产品定位与阶段目标

**定位**：浏览器标签页管理——把散落的标签保存为「组」，随时检索与恢复。对齐 OneTab Plus 核心能力：保存、分组、搜索、恢复、重命名、锁定、删除、去重。

**本阶段目标**：纯前端 Demo，虚拟数据驱动，验证 UI/交互与设计体系；不接 chrome API。

## 2. 设计原则

1. **分组是唯一组织单元**——标签永不脱离组存在。
2. **数据驱动 UI**——界面只由 `TabGroup[]` 状态 + 派生数据渲染；操作 = 状态变换，将来换 storage 组件零改动。
3. **Token 驱动视觉**——一切视觉尺度收敛为全局动态 CSS 变量，组件零魔法值，改变量即全局生效（§8）。
4. **操作分级**——不可逆/大影响操作（删组、删标签、去重）二次确认；高频操作（折叠、锁定、搜索）即时反馈。
5. **只读态清晰**——锁定组视觉弱化、写操作禁用，不出现"点了没反应"。
6. **信息密度优先**——标签行单行截断、卡片紧凑，一屏可读更多内容。

## 3. 页面形态决策

| 方案 | 说明 | 结论 |
| --- | --- | --- |
| 小尺寸 popup | Chrome popup 高度受限，组列表+搜索施展不开 | ✗ |
| **薄 popup + 独立管理页** | popup 显示当前窗口 Tab 列表 + 跳转管理页；完整管理 UI 放独立管理页（普通 tab 打开，OneTab 模式） | ✓ |

> 已确认架构（评审 `docs/tag-manager-tech.md` 时）：管理页用 `tabs.create` 打开普通 tab，视口大、不占新标签页；popup 只做轻交互、不读写数据存储。

**布局骨架**：`Header / Main / Footer`，外层容器用布局 token（§8.2），明暗主题由皮肤类切换（§8.7）。

## 4. 信息架构

```
Header
├─ 品牌区: logo + 名称 + 统计 (N 组 · M 标签)
├─ 全局操作: 搜索框 · 视图切换 · 去重 · 主题 · 保存全部 · 菜单(⋯)
Main
└─ 组区 (双列网格 | 单列紧凑)
   └─ 标签组 × N
      ├─ 组头: [折叠] 组名 [数量 badge]   恢复全部 | 重命名 · 锁定 · 删除
      └─ 标签列表: favicon + 标题(截断) + 删除
Footer: 版本 · 产品描述
```

## 5. 数据模型

`src/lib/types.ts`：

```ts
// 对齐 docs/tag-manager-tech.md：只存 title + url，无 id、无 favicon
export interface TabItem {
  title: string;
  url: string;
}

export interface TabGroup {
  id: string;          // 时间戳(hex) + 随机 hex，保证并发唯一
  savedAt: string;     // "YYYY-MM-DD HH:mm:ss"
  name: string;        // 分组名，默认空，用户可自定义
  locked: boolean;     // 锁定：禁止删除/编辑
  pinned: boolean;     // 置顶：排序时永远排在最前
  tabs: TabItem[];
}

// 界面偏好（独立键存储，不进核心模型）
// { collapsed: Record<groupId, boolean>, viewMode: 'grid' | 'list', query, ... }
```

`src/lib/mock-tabs.ts`：2~3 组、每组 8~16 条，标题贴近真实场景。

**设计要点**：
- 只存 `{title, url}`：favicon 不落盘，渲染时按 url 现取（chrome favicon / Google favicon 服务），失败用 Globe 兜底；Tab 的 id 等瞬时状态由 chrome.tabs 恢复时重新生成。
- `locked`/`pinned` 属核心数据，进 `TabGroup`；`collapsed` 等 UI 状态归**界面偏好**单独存储——跨会话仍可记忆，且导出/导入不会带上 UI 状态。

## 6. 功能与交互设计

### 6.1 组级操作

| 操作 | 交互 | 状态影响 |
| --- | --- | --- |
| 折叠/展开 | 点击箭头，`ChevronDown`/`ChevronRight` | 界面偏好的 `collapsed` 翻转 |
| 重命名 | `Dialog` + `Input`，回车/确认生效 | 改 `name` |
| 锁定/解锁 | 即时切换，`Lock`/`LockOpen` | `locked` 翻转 |
| 删除 | `AlertDialog` 二次确认 | 从数组移除 |
| 恢复全部 | Demo 阶段占位 | — |

**锁定语义**：锁定 = 组内容只读。重命名/删组/删标签禁用 + `Tooltip` 说明。

### 6.2 标签级操作

- 删除：行内 `X`，hover 才显示；锁定组禁用。
- 点击标题：按 url 后台静默打开（`tabs.create`，`active:false`），危险协议跳过（`isRestorableUrl`）。
- 批量选择：行内勾选框（锁定组不显示）→ 批量删除（进回收站）/ 移动到其他组。

### 6.3 全局搜索

- 输入即过滤，匹配 `title`/`url`；**命中即保留整组**；无结果空态。

### 6.4 视图切换

- 双列网格（默认）/ 单列紧凑，状态本地记忆。

### 6.5 去重（全局）

- 按 `url` 去重保留每组首个，空组自动移除；提示「清理了 N 个重复标签」。

### 6.6 增强项（本期可延后）

多语言（`_locales`）、content script（复制链接、跟随系统主题、拖拽排序、批量操作、去重、回收站、导入导出、设置均已实现）。

## 7. 状态与数据流

`useReducer` 管理 `groups`，纯函数 action：

```ts
type Action =
  | { type: 'toggleCollapse'; groupId: string }
  | { type: 'renameGroup'; groupId: string; name: string }
  | { type: 'toggleLock'; groupId: string }
  | { type: 'removeGroup'; groupId: string }
  | { type: 'removeTab'; groupId: string; tabId: string }
  | { type: 'dedupe' };
```

派生数据（`useMemo`）：`totalTabs`、`filteredGroups`（套搜索）、`stats`。真实阶段把持久化副作用换成 `browser.storage.local`。

## 8. 设计系统：全局动态 CSS 变量

> **实现状态**：本节已在 `src/entrypoints/global.css` 落地，变量定义在 `:root`（深色默认）与 `.light`（浅色），并通过 `@theme inline` 映射进 Tailwind 工具类。

### 8.1 设计思路

- **单一事实来源**：一切尺度 = 「基础变量 × 比例」，改一个基础值，整套按比例联动。
- **动态 = 响应式**：间距/栅格用 `clamp(min, vw, max)`，视口越大尺度越大。
- **颜色分两层**：组件只引用**语义角色**变量，**明暗皮肤**各自定义值；主题切换只改皮肤层。
- **运行时切换**：变量定义在皮肤层，增删 `.light` class 即切换，无需重新构建。

### 8.2 布局栅格

```css
:root {
  --layout-max-width: 90%;                               /* 内容区最大宽度 */
  --layout-side-margin: 5%;                              /* 两侧留白 */
  --content-width: calc(100% - var(--layout-side-margin) * 2); /* 内容区宽度 */
  --grid-columns: 24;                                    /* 24 列栅格 */
  --grid-gap: clamp(16px, 1.2vw, 32px);                  /* 栅格间距 */
}
```

**对应关系**：页面外层容器 `max-width: var(--layout-max-width); margin-inline: auto`（替代 `max-w-6xl`）；组区栅格 `grid-template-columns: repeat(var(--grid-columns), 1fr); gap: var(--grid-gap)`，双列视图卡片 `span 12`、单列 `span 24`。

> 注：`--layout-*` / `--grid-*` 无对应 Tailwind 命名空间，组件通过 `var()` 或任意值消费。

### 8.3 间距尺度

```css
:root {
  --space-1: clamp(4px, 0.4vw, 12px);
  --space-2: clamp(8px, 0.8vw, 20px);
  --space-3: clamp(12px, 1.2vw, 28px);
  --space-4: clamp(16px, 1.6vw, 40px);
  --space-5: clamp(24px, 2.4vw, 56px);
  --space-6: clamp(32px, 3.2vw, 72px);

  --gap-global: var(--space-4);      /* 组件/卡片间 */
  --padding-global: var(--space-5);  /* 区块内边距 */
  --margin-section: var(--space-6);  /* 大区块间隔 */
}
```

**使用规则**：元素内部间隙 `--space-1..3`，卡片/列表内部 `--space-4`，区块级 `--space-5/6`；组件里用 `p-[var(--space-4)]` 这类任意值或内联 `style`。

### 8.4 字阶（模块化缩放）

```css
:root {
  --font-scale-ratio: 1.25;              /* 唯一可调比例 */
  --font-size-xs: 0.75rem;
  --font-size-sm: 0.875rem;
  --font-size-base: 1rem;
  --font-size-lg: calc(var(--font-size-base) * var(--font-scale-ratio));
  --font-size-xl: calc(var(--font-size-lg) * var(--font-scale-ratio));
  --font-size-2xl: calc(var(--font-size-xl) * var(--font-scale-ratio));
  --font-size-3xl: calc(var(--font-size-2xl) * var(--font-scale-ratio));
}
```

**对应关系**：页标题 `--font-size-xl`；组名 `--font-size-base`；标签标题 `--font-size-sm`；统计/次要信息 `--font-size-xs`。

### 8.5 圆角

```css
:root {
  --radius-base: 0.5rem;
  --radius-scale: 1.25;
  --radius-sm: calc(var(--radius-base) / var(--radius-scale));
  --radius-md: var(--radius-base);
  --radius-lg: calc(var(--radius-base) * var(--radius-scale));
  --radius-xl: calc(var(--radius-base) * var(--radius-scale) * var(--radius-scale));
  --radius: var(--radius-base); /* 兼容别名：shadcn registry 部分组件直接引用 var(--radius) */
}
```

**对应关系**：按钮/输入框 `--radius-md`；卡片/对话框 `--radius-lg`；胶囊 badge `9999px`。

### 8.6 阴影

```css
:root {
  --shadow-blur-base: 8px;
  --shadow-offset-y: 2px;
  --shadow-color: rgb(0 0 0 / 0.6);        /* 深色皮肤 */
  --shadow-sm: 0 var(--shadow-offset-y) calc(var(--shadow-blur-base) / 2) var(--shadow-color);
  --shadow-md: 0 var(--shadow-offset-y) var(--shadow-blur-base) var(--shadow-color);
  --shadow-lg: 0 calc(var(--shadow-offset-y) * 2) calc(var(--shadow-blur-base) * 2) var(--shadow-color);
}
```

`.light` 只覆盖 `--shadow-color: rgb(0 0 0 / 0.1)`。因为 `--shadow-sm/md/lg` 内部引用 `var(--shadow-color)`，阴影颜色随主题自动适配。

### 8.7 主题颜色

**语义角色层**（组件只引用这层）：`--background`/`--foreground`、`--card`/`--card-foreground`、`--popover`/`--popover-foreground`、`--primary`/`--primary-foreground`、`--secondary`/`--secondary-foreground`、`--muted`/`--muted-foreground`、`--accent`/`--accent-foreground`、`--destructive`/`--destructive-foreground`、`--border`/`--input`/`--ring`、`--chart-1..5`（预留）。

**皮肤层**：`:root`（深色默认）与 `.light`（浅色）两套 oklch 值。

**主题模式**（界面偏好 `prefs.theme`）：`dark`（默认）/ `light` / `system`——`system` 时监听 `prefers-color-scheme` 自动切换，头部按钮快捷在浅/深间手动切换。

**规则**：新增颜色必须先定义语义角色，再进两套皮肤；组件禁止写死色值。

### 8.8 与 Tailwind v4 集成（已实现）

```css
@theme inline {
  /* 颜色（映射 --color-*，全部消费动态变量） */
  --color-background: var(--background);
  /* ... 其余颜色同理 */

  /* 圆角 */
  --radius-sm: var(--radius-sm);
  --radius-md: var(--radius-md);
  --radius-lg: var(--radius-lg);
  --radius-xl: var(--radius-xl);

  /* 阴影：shadow / shadow-sm / shadow-md / shadow-lg 全部消费动态变量 */
  --shadow: var(--shadow-sm);
  --shadow-sm: var(--shadow-sm);
  --shadow-md: var(--shadow-md);
  --shadow-lg: var(--shadow-lg);

  /* 字阶：text-xs..3xl 消费动态变量，并保留行高避免排版挤压 */
  --text-xs: var(--font-size-xs);
  --text-xs--line-height: 1rem;
  --text-sm: var(--font-size-sm);
  --text-sm--line-height: 1.25rem;
  /* ... 以此类推到 text-3xl */
}
```

效果：`bg-card`、`rounded-lg`、`shadow-md`、`text-sm` 等工具类全部消费动态变量，**改 `global.css` 基础值即全局生效**。

行高改用**无单位比例**（`--text-sm--line-height: 1.5` 等），随字号自动缩放。

**4K 工作台放大**：管理页 `<body class="workbench">` 挂 `.workbench` 作用域（`global.css`），整体放大：
`--spacing` 0.25→0.3125rem（间距/尺寸 ×1.25）、字阶上调（base 18px、sm 16px、lg 22px…）、`--radius-base` 0.5→0.75rem、阴影加大、`--layout-max-width` 94%，并带顶部蓝色氛围光。popup 不挂此 class，保持紧凑。

**全局样式调整面板**：头部 `SlidersHorizontal` 按钮（主题按钮右侧）打开面板，可调基准字号/间距/圆角/阴影/主题主色（写入 `prefs.style`，持久化）。系数经 `.workbench` 的 `--workbench-*-scale` 变量作用于全部尺寸 token，实时生效且**覆盖所有组件与弹窗**（弹窗 portal 挂 `body.workbench` 下）。

> 注意：圆角/阴影必须直接覆盖 `--radius-sm/md/lg/xl` 与 `--shadow-sm/md/lg`（工具类引用的最终变量），不能只改 `--radius-base`/`--shadow-blur-base`——`:root` 的派生值在定义处已用默认值算成具体值继承下来，改基准变量不生效。主题主色通过 `--primary`/`--ring` 覆盖。

### 8.9 使用规范（强制）

- 组件代码零魔法值：布局/间距/颜色/圆角/阴影/字号一律引用变量。
- 明暗主题只改皮肤层，组件不感知。
- 常用取值一览：

| 场景 | Token |
| --- | --- |
| 页面外层容器 | `max-width: var(--layout-max-width); margin-inline: auto` |
| 页面背景 / 正文 | `bg-background` / `text-foreground` |
| 卡片容器 | `bg-card text-card-foreground rounded-lg shadow-sm` |
| 组头底色 | `bg-muted/50 border-b` |
| 标签行 hover | `hover:bg-accent` |
| 标题链接 | `text-primary hover:underline` |
| 删除 hover | `text-destructive` |
| 数量 badge | `Badge variant="secondary"` |
| 卡片间栅格间距 | `gap: var(--grid-gap)` |
| 页面内边距 | `p-[var(--padding-global)]` |

## 9. 组件规划（shadcn 映射）

**已有**：`Button`、`Badge`、`Card`、`ScrollArea`、`Separator`、`Tooltip`
**需新增**（shadcn CLI 本环境不可用，手工补 registry 代码）：`Input`、`Dialog`、`AlertDialog`、`DropdownMenu`

**业务组件**（`src/components/tabs/`）：`TabGroupCard`、`GroupHeader`、`TabRow`

**lucide 图标**：`Search`、`Pencil`、`Lock`/`LockOpen`、`Trash2`、`ChevronDown`/`ChevronRight`、`X`、`Globe`、`Columns`、`Moon`/`Sun`、`Sparkles`、`MoreVertical`、`Layers`(logo)

## 10. 空态与边界

- **无任何组**：引导文案 +「保存所有标签」按钮。
- **搜索无结果**：「未找到匹配的标签」。
- **锁定组**：写操作禁用 + tooltip 说明。
- **超长标题**：`truncate` + `title`。
- **无 favicon**：Globe 兜底。

## 11. 实施状态与步骤

| 步骤 | 内容 | 状态 |
| --- | --- | --- |
| 1 | `global.css` 设计体系：布局/间距/字阶/圆角/阴影 token + 皮肤层 + `@theme inline` 映射 | ✅ 已完成 |
| 2 | 手工补 shadcn：`input`、`dialog`、`alert-dialog`、`dropdown-menu` | ✅ 已完成 |
| 3 | `lib/types.ts` + `lib/mock-tabs.ts`（§5 新模型） | ✅ 已完成 |
| 4 | `TabRow` / `GroupHeader` / `TabGroupCard`（适配新模型，全 token 化） | ✅ 已完成 |
| 5 | 独立管理页 `entrypoints/management/`（storage 数据驱动 + 回收站视图） | ✅ 已完成 |
| 6 | 薄 popup（当前窗口 Tab 列表 + 打开管理页 / 保存当前窗口） | ✅ 已完成 |
| 7 | 后台保存管线：`lib/storage.ts` 分片共享模块 + `openManagementPage`/`saveAll` 消息 + 右键菜单 | ✅ 已完成 |
| 8 | `pnpm compile` 类型检查 / `pnpm build` 构建 | ✅ 已完成 |
| 9 | 设置弹窗（保存后打开/静默、恢复后删除）、导入导出（OneTab 互操作 + 完整 JSON 备份）、回收站清空、单标签恢复、恢复侧协议校验 | ✅ 已完成 |
| 10 | 拖拽排序（组级 / Tab 级 / 跨组，HTML5 DnD）+ 分片读取损坏降级 | ✅ 已完成 |
| 11 | popup 交互（§5.5：点击高亮激活、行内删除 Tab）+ 批量操作（多选删除/移动） | ✅ 已完成 |
| 12 | 复制链接（行内 hover）+ 跟随系统主题（深色/浅色/跟随系统三态） | ✅ 已完成 |
| 13 | `pnpm dev` 目测验收 | ⬜ |

## 12. 验收清单

- [ ] ≥2 个标签组，组名+数量 badge，头部统计随数据变化
- [ ] 折叠/展开、重命名、锁定（写操作禁用）、删组（二次确认）、删标签
- [ ] 搜索过滤 + 空态
- [ ] 双列/单列切换、浅/深主题切换
- [ ] 去重逻辑正确
- [ ] **视觉全部走动态变量**：改 `global.css` 的 `--radius-base`/`--space-*`/`--font-scale-ratio`/`--shadow-blur-base`/`--layout-*` 全局联动生效
- [ ] 组件代码无硬编码色值/圆角/间距
