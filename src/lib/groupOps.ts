import type { TabGroup, TabItem } from './types';

/** 拖拽载荷：组级 / Tab 级 */
export type DragPayload =
  | { kind: 'tab'; groupId: string; index: number }
  | { kind: 'group'; groupId: string };

export const DRAG_MIME = 'application/x-toytab';

/** 组唯一标识：秒级时间戳(hex) + 16 位随机 hex */
export function makeId(): string {
  const time = Math.floor(Date.now() / 1000).toString(16);
  const rand = Array.from({ length: 8 }, () =>
    Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0'),
  ).join('');
  return `${time}${rand}`;
}

/** "YYYY-MM-DD HH:mm:ss" */
export function formatNow(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** 文件安全的时间戳 "YYYY-MM-DD_HH-mm-ss"（到秒，避免冒号/空格等非法字符） */
export function fileTimestamp(d = new Date()): string {
  return formatNow(d).replace(/[: ]/g, '-');
}

/** 剔除标题中的 emoji（覆盖主流代理对、修饰符、ZWJ/FE0F 组合），保留正常文本 */
const EMOJI_RE = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u{200D}\u{FE0F}\u{20E3}]/gu;

export function stripEmoji(s: string): string {
  return s.replace(EMOJI_RE, '').replace(/\s+/g, ' ').trim();
}

/**
 * 置顶插入规则（§4.6）：新组插入到"最后一个置顶组之后、第一个非置顶组之前"；
 * 若列表全置顶或为空，则追加到末尾。
 */
export function insertPinned(groups: TabGroup[], group: TabGroup): TabGroup[] {
  if (!group.pinned) return [...groups, group];
  const idx = groups.findIndex((g) => !g.pinned);
  if (idx === -1) return [...groups, group];
  return [...groups.slice(0, idx), group, ...groups.slice(idx)];
}

/** 置顶组永远在最前，保持相对顺序 */
export function sortGroups(groups: TabGroup[]): TabGroup[] {
  return [...groups.filter((g) => g.pinned), ...groups.filter((g) => !g.pinned)];
}

/** 恢复侧协议校验（§10 已知风险点）：只允许 http/https/file */
const RESTORABLE_SCHEMES = new Set(['http:', 'https:', 'file:']);

export function isRestorableUrl(url: string): boolean {
  try {
    return RESTORABLE_SCHEMES.has(new URL(url).protocol);
  } catch {
    return false;
  }
}

// ---- 导入导出（§9） ----

/**
 * OneTab 互操作纯文本格式（与 OneTab 导入/导出弹窗兼容）：
 * - 每个标签一行：`URL | Title`（空格|空格分隔；无标题时整行为 URL）
 * - 空行分隔不同标签组
 * - 该格式无法表达组元信息（组名/锁定/置顶/时间），导出会丢失、导入按默认生成
 */
const SEP = ' | ';

/** 单行 "URL | Title" 解析；无分隔符时整行视为 URL */
function splitTabLine(line: string): { url: string; title: string } {
  const idx = line.indexOf(SEP);
  if (idx === -1) {
    const url = line.trim();
    return { url, title: url };
  }
  const url = line.slice(0, idx).trim();
  const title = stripEmoji(line.slice(idx + SEP.length).trim()) || url;
  return { url, title };
}

/**
 * 解析 OneTab 纯文本（§9.4）。兼容两种输入：
 * - OneTab 格式：连续 "URL | Title" 行为一组，空行分隔
 * - 旧自定义文本格式（历史导出）：组首行为 `分组名 | 锁定/解锁 | 置顶/不置顶`
 *   自动识别：首行含 2 个分隔符且第二段为「锁定/解锁」即视为组信息行。
 */
export function parseImportText(text: string): TabGroup[] {
  const groups: TabGroup[] = [];
  for (const block of text.split(/\n\s*\n/)) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    let name = '';
    let locked = false;
    let pinned = false;
    let start = 0;

    const parts = lines[0]!.split(SEP);
    if (parts.length === 3 && (parts[1] === '锁定' || parts[1] === '解锁')) {
      name = parts[0]!.trim();
      locked = parts[1] === '锁定';
      pinned = parts[2] === '置顶';
      start = 1;
    }

    const tabs: TabItem[] = [];
    for (let i = start; i < lines.length; i++) {
      const { url, title } = splitTabLine(lines[i]!);
      if (url) tabs.push({ title, url });
    }
    if (tabs.length > 0) {
      groups.push({ id: makeId(), savedAt: formatNow(), name, locked, pinned, tabs });
    }
  }
  return groups;
}

/** OneTab 纯文本导出：每行 "URL | Title"，组间空行（粘贴进 OneTab 即可导入） */
export function serializeOneTab(groups: TabGroup[]): string {
  return groups
    .map((g) => g.tabs.map((t) => `${t.url}${SEP}${t.title}`).join('\n'))
    .join('\n\n');
}

/**
 * toy-tab 无损完整格式（JSON）：
 * 保留全部元信息——组名 name、保存时间 savedAt、锁定 locked、置顶 pinned、标签列表 tabs。
 * 用途：备份 / 迁移 / 精确还原（OneTab 格式表达不了这些字段）。
 */
export const EXPORT_FORMAT = 'toy-tab';
export const EXPORT_VERSION = 1;

export interface ExportFile {
  format: typeof EXPORT_FORMAT;
  version: number;
  /** 导出时间 "YYYY-MM-DD HH:mm:ss" */
  exportedAt: string;
  groups: TabGroup[];
}

/** 完整格式导出（JSON，格式化输出便于人工审阅/版本管理） */
export function serializeComplete(groups: TabGroup[]): string {
  const file: ExportFile = {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: formatNow(),
    groups,
  };
  return JSON.stringify(file, null, 2);
}

/** 完整格式导入：校验并还原；非法 JSON / 格式不符返回 [] */
export function parseComplete(json: string): TabGroup[] {
  try {
    const file = JSON.parse(json) as Partial<ExportFile>;
    if (file?.format !== EXPORT_FORMAT || !Array.isArray(file.groups)) return [];
    return file.groups
      .filter((g) => g && Array.isArray(g.tabs) && g.tabs.length > 0)
      .map((g) => ({
        // id 重新生成，避免导入产生冲突
        id: makeId(),
        savedAt: typeof g.savedAt === 'string' ? g.savedAt : formatNow(),
        name: typeof g.name === 'string' ? g.name : '',
        locked: !!g.locked,
        pinned: !!g.pinned,
        tabs: g.tabs
          .filter((t) => t && typeof t.url === 'string' && t.url)
          .map((t) => ({ title: stripEmoji(String(t.title ?? '') || t.url!), url: t.url! })),
      }));
  } catch (err) {
    console.error('完整格式解析失败:', err);
    return [];
  }
}

/** 统一导入入口：按内容自动识别「完整 JSON 格式」或「OneTab/旧自定义文本格式」 */
export function parseImport(text: string): TabGroup[] {
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) return parseComplete(trimmed);
  return parseImportText(trimmed);
}

/** 两组是否 URL 集合完全相同（用于导入去重，避免导出→导入产生重复副本） */
export function sameUrlSet(a: TabGroup, b: TabGroup): boolean {
  if (a.tabs.length !== b.tabs.length) return false;
  const urls = new Set(a.tabs.map((t) => t.url));
  return b.tabs.every((t) => urls.has(t.url));
}
