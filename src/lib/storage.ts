import { DEFAULT_CONFIG, DEFAULT_PREFS, type AppConfig, type TabGroup, type UIPrefs } from './types';

/** 单片上限：字符数（102400 ≈ 100KB） */
const CHUNK_SIZE = 102400;
const GROUPS_PREFIX = 'tg';
const RECYCLE_PREFIX = 'rc';
const GROUPS_COUNT_KEY = 'tg_count';
const RECYCLE_COUNT_KEY = 'rc_count';
const CONFIG_KEY = 'config';
const PREFS_KEY = 'prefs';

function chunkString(s: string, size: number): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < s.length; i += size) chunks.push(s.slice(i, i + size));
  return chunks;
}

/** 整份全量覆盖写：序列化 → 切片 → 批量写分片键 + 片数键，并清理多余旧片 */
async function writeList(prefix: string, countKey: string, items: unknown[]): Promise<void> {
  const chunks = chunkString(JSON.stringify(items), CHUNK_SIZE);
  const entries: Record<string, string> = {};
  chunks.forEach((c, i) => {
    entries[`${prefix}_${i}`] = c;
  });
  entries[countKey] = String(chunks.length);
  await browser.storage.local.set(entries);

  const all = await browser.storage.local.get(null);
  const orphan = Object.keys(all).filter((k) => k.startsWith(`${prefix}_`) && !(k in entries));
  if (orphan.length > 0) await browser.storage.local.remove(orphan);
}

/** 按片数键拼接 0..N-1 片并反序列化；损坏/缺失时降级为空并清理坏分片（§10 已知脆弱点加固） */
async function readList<T>(prefix: string, countKey: string): Promise<T[]> {
  const all = await browser.storage.local.get(null);
  const count = Number(all[countKey] ?? 0);
  if (count === 0) return [];
  try {
    const chunks: string[] = [];
    for (let i = 0; i < count; i++) {
      const v = all[`${prefix}_${i}`];
      if (typeof v !== 'string') throw new Error(`分片数据缺失: ${prefix}_${i}`);
      chunks.push(v);
    }
    return JSON.parse(chunks.join('')) as T[];
  } catch (err) {
    console.error('分片数据损坏，已降级为空列表并清理坏分片:', err);
    const broken = Object.keys(all).filter((k) => k.startsWith(`${prefix}_`) || k === countKey);
    if (broken.length > 0) await browser.storage.local.remove(broken);
    return [];
  }
}

export interface StorageData {
  groups: TabGroup[];
  recycleBin: TabGroup[];
  config: AppConfig;
  prefs: UIPrefs;
}

/** 业务统一读取入口：返回有效列表 / 回收站列表 / 配置 / 偏好 */
export async function loadAll(): Promise<StorageData> {
  const [groups, recycleBin, rawConfig, rawPrefs] = await Promise.all([
    readList<TabGroup>(GROUPS_PREFIX, GROUPS_COUNT_KEY),
    readList<TabGroup>(RECYCLE_PREFIX, RECYCLE_COUNT_KEY),
    browser.storage.local.get(CONFIG_KEY),
    browser.storage.local.get(PREFS_KEY),
  ]);
  const config = { ...DEFAULT_CONFIG, ...(rawConfig[CONFIG_KEY] as Partial<AppConfig> | undefined) };
  const raw = rawPrefs[PREFS_KEY] as Partial<UIPrefs> | undefined;
  const prefs: UIPrefs = {
    ...DEFAULT_PREFS,
    ...raw,
    style: { ...DEFAULT_PREFS.style, ...(raw?.style ?? {}) },
  };
  return { groups, recycleBin, config, prefs };
}

export async function saveGroups(groups: TabGroup[]): Promise<void> {
  await writeList(GROUPS_PREFIX, GROUPS_COUNT_KEY, groups);
}

export async function saveRecycleBin(items: TabGroup[]): Promise<void> {
  await writeList(RECYCLE_PREFIX, RECYCLE_COUNT_KEY, items);
}

export async function saveConfig(config: AppConfig): Promise<void> {
  await browser.storage.local.set({ [CONFIG_KEY]: config });
}

export async function savePrefs(prefs: UIPrefs): Promise<void> {
  await browser.storage.local.set({ [PREFS_KEY]: prefs });
}
