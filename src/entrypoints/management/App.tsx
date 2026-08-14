import type { Browser } from 'wxt/browser';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Archive, Columns, FolderOpen, Layers, MoreVertical, Moon, RotateCcw, Search, SlidersHorizontal, Sparkles, Sun, Trash2, Upload } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { TabGroupCard, type TabGroupHandlers } from '@/components/tabs/TabGroupCard';
import { DRAG_MIME, fileTimestamp, formatNow, insertPinned, isRestorableUrl, makeId, parseImport, sameUrlSet, serializeComplete, serializeOneTab, sortGroups, type DragPayload } from '@/lib/groupOps';
import { loadAll, saveConfig, saveGroups, savePrefs, saveRecycleBin } from '@/lib/storage';
import { ACCENT_PRESETS, DEFAULT_CONFIG, type AppConfig, type StyleScales, type TabGroup, type TabItem, type ThemeMode, type UIPrefs } from '@/lib/types';

type View = 'groups' | 'recycle';

function App() {
  const [view, setView] = useState<View>('groups');
  const [groups, setGroups] = useState<TabGroup[]>([]);
  const [recycleBin, setRecycleBin] = useState<TabGroup[]>([]);
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [prefs, setPrefs] = useState<UIPrefs>({
    collapsed: {},
    singleColumn: false,
    theme: 'dark',
    style: { fontScale: 1, spacingScale: 1, radiusScale: 1, shadowScale: 1, accent: '#3b82f6' },
  });
  const [query, setQuery] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const reload = useCallback(async () => {
    const data = await loadAll();
    // 渲染时自动剔除空组（空组不落盘）
    const groups = data.groups.filter((g) => g.tabs.length > 0);
    const recycleBin = data.recycleBin.filter((g) => g.tabs.length > 0);
    if (groups.length !== data.groups.length) void saveGroups(groups);
    if (recycleBin.length !== data.recycleBin.length) void saveRecycleBin(recycleBin);
    setGroups(groups);
    setRecycleBin(recycleBin);
    setConfig(data.config);
    setPrefs(data.prefs);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // 后台保存（右键菜单等写入组数据）时实时刷新；
  // 仅监听组/回收站分片键，自身修改 prefs（主题/样式/折叠）不触发整页 reload
  useEffect(() => {
    const listener = (changes: Record<string, Browser.storage.StorageChange>, area: string) => {
      if (area !== 'local') return;
      if (Object.keys(changes).some((k) => k.startsWith('tg') || k.startsWith('rc'))) {
        void reload();
      }
    };
    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
  }, [reload]);

  // 主题应用：深色默认（无 .light），浅色加 .light；跟随系统时监听系统变化
  const prefersLight = () => window.matchMedia('(prefers-color-scheme: light)').matches;
  useEffect(() => {
    const apply = () => {
      const isLight = prefs.theme === 'light' || (prefs.theme === 'system' && prefersLight());
      document.documentElement.classList.toggle('light', isLight);
    };
    apply();
    if (prefs.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [prefs.theme]);

  // 全局样式缩放：写入 body 内联样式（body 挂 .workbench，且弹窗 portal 也挂 body 下 → 全页覆盖）
  useEffect(() => {
    const wb = document.body;
    wb.style.setProperty('--workbench-font-scale', String(prefs.style.fontScale));
    wb.style.setProperty('--workbench-spacing-scale', String(prefs.style.spacingScale));
    wb.style.setProperty('--workbench-radius-scale', String(prefs.style.radiusScale));
    wb.style.setProperty('--workbench-shadow-scale', String(prefs.style.shadowScale));
    wb.style.setProperty('--primary', prefs.style.accent);
    wb.style.setProperty('--ring', prefs.style.accent);
  }, [prefs.style]);

  // ---- 持久化辅助 ----
  const updateGroups = useCallback((next: TabGroup[]) => {
    setGroups(next);
    void saveGroups(next);
  }, []);

  const updateRecycle = useCallback((next: TabGroup[]) => {
    setRecycleBin(next);
    void saveRecycleBin(next);
  }, []);

  const updatePrefs = useCallback((next: UIPrefs) => {
    setPrefs(next);
    void savePrefs(next);
  }, []);

  const updateConfig = useCallback((next: AppConfig) => {
    setConfig(next);
    void saveConfig(next);
  }, []);

  const updateStyle = (next: StyleScales) => updatePrefs({ ...prefs, style: next });

  // ---- 组级操作 ----
  const toggleCollapse = (id: string) =>
    updatePrefs({ ...prefs, collapsed: { ...prefs.collapsed, [id]: !prefs.collapsed[id] } });

  const renameGroup = (id: string, name: string) =>
    updateGroups(groups.map((g) => (g.id === id ? { ...g, name } : g)));

  const toggleLock = (id: string) =>
    updateGroups(groups.map((g) => (g.id === id ? { ...g, locked: !g.locked } : g)));

  const togglePin = (id: string) =>
    updateGroups(sortGroups(groups.map((g) => (g.id === id ? { ...g, pinned: !g.pinned } : g))));

  const removeGroup = (id: string) => {
    const g = groups.find((x) => x.id === id);
    if (!g) return;
    updateGroups(groups.filter((x) => x.id !== id));
    if (g.tabs.length > 0) updateRecycle([g, ...recycleBin]);
  };

  const removeTab = (groupId: string, index: number) => {
    const g = groups.find((x) => x.id === groupId);
    if (!g || g.locked) return;
    const tab = g.tabs[index];
    const rest = g.tabs.filter((_, i) => i !== index);
    const next = rest.length === 0 ? groups.filter((x) => x.id !== groupId) : groups.map((x) => (x.id === groupId ? { ...x, tabs: rest } : x));
    updateGroups(next);
    // 被删项包成新组进回收站
    if (tab) {
      const recycleGroup: TabGroup = {
        id: makeId(),
        savedAt: formatNow(),
        name: '已删除标签',
        locked: false,
        pinned: false,
        tabs: [tab],
      };
      updateRecycle([recycleGroup, ...recycleBin]);
    }
  };

  const restoreAll = async (id: string) => {
    const g = groups.find((x) => x.id === id);
    if (!g) return;
    for (const t of g.tabs) {
      if (!isRestorableUrl(t.url)) {
        console.warn('跳过危险协议，未恢复:', t.url);
        continue;
      }
      try {
        await browser.tabs.create({ url: t.url });
      } catch (err) {
        console.error('恢复失败:', t.url, err);
      }
    }
    if (config.deleteAfterRestore === 'yes' && !g.locked) {
      updateGroups(groups.filter((x) => x.id !== id));
      updateRecycle([g, ...recycleBin]);
    }
  };

  const restoreGroup = (id: string) => {
    const g = recycleBin.find((x) => x.id === id);
    if (!g) return;
    updateRecycle(recycleBin.filter((x) => x.id !== id));
    updateGroups(g.pinned ? insertPinned(groups, g) : [...groups, g]);
  };

  const purgeGroup = (id: string) => updateRecycle(recycleBin.filter((x) => x.id !== id));

  const clearRecycle = () => updateRecycle([]);

  /** 恢复单个标签：后台静默打开（§7.1），并做协议白名单校验 */
  const openTab = async (groupId: string, index: number) => {
    const tab = groups.find((g) => g.id === groupId)?.tabs[index];
    if (!tab) return;
    if (!isRestorableUrl(tab.url)) {
      console.warn('跳过危险协议，未恢复:', tab.url);
      return;
    }
    try {
      await browser.tabs.create({ url: tab.url, active: false });
    } catch (err) {
      console.error('恢复失败:', tab.url, err);
    }
  };

  const importGroups = () => {
    const imported = parseImport(importText);
    if (imported.length === 0) {
      setImportFeedback('未解析到有效标签组，请检查内容格式。');
      return;
    }
    // 去重：跳过与现有组（或本次已接受的导入组）URL 集合完全相同的组，避免导出→导入产生副本
    const accepted: TabGroup[] = [];
    let skipped = 0;
    for (const g of imported) {
      const dup = groups.some((ex) => sameUrlSet(ex, g)) || accepted.some((a) => sameUrlSet(a, g));
      if (dup) {
        skipped++;
        continue;
      }
      accepted.push(g);
    }
    if (accepted.length === 0) {
      setImportFeedback(`全部 ${imported.length} 组与现有标签重复，未导入。`);
      return;
    }
    let next = groups;
    for (const g of accepted) next = g.pinned ? insertPinned(next, g) : [...next, g];
    updateGroups(next);
    setImportText('');
    setImportFeedback(`已导入 ${accepted.length} 组${skipped > 0 ? `，跳过 ${skipped} 组重复` : ''}。`);
  };

  /** 通过文件选择导入：读取 .txt / .json 内容填入导入框 */
  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // 允许重复选择同一文件
    if (!file) return;
    try {
      const text = await file.text();
      setImportText(text);
      setImportFeedback(null);
    } catch (err) {
      console.error('读取文件失败:', err);
      setImportFeedback('读取文件失败，请重试。');
    }
  };

  const downloadText = (filename: string, text: string) => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportOneTab = () => downloadText(`onetab-${fileTimestamp()}.txt`, serializeOneTab(groups));
  const exportComplete = () => downloadText(`toy-tab-${fileTimestamp()}.json`, serializeComplete(groups));

  // ---- 批量选择 ----
  const selKey = (groupId: string, index: number) => `${groupId}|${index}`;

  const toggleSelectTab = (groupId: string, index: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const key = selKey(groupId, index);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const clearSelection = () => setSelected(new Set());

  /** 按 groupId 分组收集被选索引（升序），返回 Map<groupId, number[]> */
  const collectSelected = (): Map<string, number[]> => {
    const map = new Map<string, number[]>();
    for (const key of selected) {
      const sep = key.indexOf('|');
      const gid = key.slice(0, sep);
      const idx = Number(key.slice(sep + 1));
      const list = map.get(gid) ?? [];
      list.push(idx);
      map.set(gid, list);
    }
    for (const list of map.values()) list.sort((a, b) => b - a); // 降序，方便 splice
    return map;
  };

  const bulkDelete = () => {
    const map = collectSelected();
    const deleted: TabItem[] = [];
    const next = groups
      .map((g) => {
        const idxs = map.get(g.id);
        if (!idxs?.length) return g;
        const copy = [...g.tabs];
        for (const i of idxs) {
          if (i >= 0 && i < copy.length && copy[i]) deleted.push(copy[i]);
        }
        for (const i of idxs) copy.splice(i, 1);
        return { ...g, tabs: copy };
      })
      .filter((g) => g.tabs.length > 0);
    updateGroups(next);
    if (deleted.length > 0) {
      updateRecycle([
        { id: makeId(), savedAt: formatNow(), name: '已删除标签', locked: false, pinned: false, tabs: deleted },
        ...recycleBin,
      ]);
    }
    clearSelection();
  };

  const bulkMove = (targetGroupId: string) => {
    const map = collectSelected();
    const moved: TabItem[] = [];
    const next = groups
      .map((g) => {
        const idxs = map.get(g.id);
        if (!idxs?.length || g.id === targetGroupId) return g;
        const copy = [...g.tabs];
        for (const i of idxs) {
          if (i >= 0 && i < copy.length && copy[i]) moved.push(copy[i]);
        }
        for (const i of idxs) copy.splice(i, 1);
        return { ...g, tabs: copy };
      })
      .filter((g) => g.tabs.length > 0)
      .map((g) => (g.id === targetGroupId ? { ...g, tabs: [...g.tabs, ...moved] } : g));
    updateGroups(next);
    clearSelection();
  };

  const dedupe = () => {
    let removed = 0;
    const next = groups
      .map((g) => {
        const seen = new Set<string>();
        const tabs = g.tabs.filter((t) => {
          if (seen.has(t.url)) {
            removed++;
            return false;
          }
          seen.add(t.url);
          return true;
        });
        return { ...g, tabs };
      })
      .filter((g) => g.tabs.length > 0);
    console.log(`清理了 ${removed} 个重复标签`);
    updateGroups(next);
  };

  const saveAll = () => {
    void browser.runtime.sendMessage({ type: 'saveAll' });
  };

  /** 头部快捷切换：浅色 ↔ 深色（跟随系统时按当前系统色取反，切为手动） */
  const toggleTheme = () => {
    const effectiveLight = prefs.theme === 'light' || (prefs.theme === 'system' && prefersLight());
    updatePrefs({ ...prefs, theme: effectiveLight ? 'dark' : 'light' });
  };

  // ---- 派生 ----
  const effectiveLight = prefs.theme === 'light' || (prefs.theme === 'system' && prefersLight());
  const totalTabs = useMemo(() => groups.reduce((n, g) => n + g.tabs.length, 0), [groups]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({
        ...g,
        tabs: g.tabs.filter((t) => t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q)),
      }))
      .filter((g) => g.tabs.length > 0);
  }, [groups, query]);

  // ---- 拖拽排序（组级 / Tab 级 / 跨组） ----
  const getDragPayload = (e: DragEvent<HTMLElement>): DragPayload | null => {
    const raw = e.dataTransfer.getData(DRAG_MIME) || e.dataTransfer.getData('text/plain');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as DragPayload;
    } catch {
      return null;
    }
  };

  const onDragStartTab = (groupId: string, index: number, e: DragEvent<HTMLElement>) => {
    e.dataTransfer.setData(DRAG_MIME, JSON.stringify({ kind: 'tab', groupId, index }));
    e.dataTransfer.effectAllowed = 'move';
  };

  const onDragStartGroup = (groupId: string, e: DragEvent<HTMLElement>) => {
    e.dataTransfer.setData(DRAG_MIME, JSON.stringify({ kind: 'group', groupId }));
    e.dataTransfer.effectAllowed = 'move';
  };

  const onDragOver = (e: DragEvent<HTMLElement>) => e.preventDefault();

  /** 拖到某标签行：组内重排 / 跨组移动到该位置 */
  const onDropTab = (targetGroupId: string, targetIndex: number, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    const p = getDragPayload(e);
    if (!p || p.kind !== 'tab') return;
    const src = groups.find((g) => g.id === p.groupId);
    const dst = groups.find((g) => g.id === targetGroupId);
    if (!src || !dst || src.locked || dst.locked) return;

    if (p.groupId === targetGroupId) {
      const tabs = [...src.tabs];
      const [moved] = tabs.splice(p.index, 1);
      if (!moved) return;
      tabs.splice(targetIndex, 0, moved);
      updateGroups(groups.map((g) => (g.id === src.id ? { ...g, tabs } : g)));
    } else {
      const moved = src.tabs[p.index];
      if (!moved) return;
      const srcTabs = src.tabs.filter((_, i) => i !== p.index);
      const dstTabs = [...dst.tabs];
      dstTabs.splice(targetIndex, 0, moved);
      updateGroups(
        groups
          .map((g) => (g.id === src.id ? { ...g, tabs: srcTabs } : g.id === dst.id ? { ...g, tabs: dstTabs } : g))
          .filter((g) => g.tabs.length > 0),
      );
    }
  };

  /** 拖到组头/卡片：组重排（插入到该组前）或 Tab 追加到该组 */
  const onDropGroup = (targetGroupId: string, e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    const p = getDragPayload(e);
    if (!p) return;

    if (p.kind === 'group') {
      if (p.groupId === targetGroupId) return;
      const src = groups.find((g) => g.id === p.groupId);
      if (!src) return;
      const without = groups.filter((g) => g.id !== p.groupId);
      const at = without.findIndex((g) => g.id === targetGroupId);
      if (at === -1) return;
      updateGroups([...without.slice(0, at), src, ...without.slice(at)]);
    } else {
      if (p.groupId === targetGroupId) return;
      const src = groups.find((g) => g.id === p.groupId);
      const dst = groups.find((g) => g.id === targetGroupId);
      if (!src || !dst || src.locked || dst.locked) return;
      const moved = src.tabs[p.index];
      if (!moved) return;
      const srcTabs = src.tabs.filter((_, i) => i !== p.index);
      updateGroups(
        groups
          .map((g) => (g.id === src.id ? { ...g, tabs: srcTabs } : g.id === dst.id ? { ...g, tabs: [...g.tabs, moved] } : g))
          .filter((g) => g.tabs.length > 0),
      );
    }
  };

  const handlers: TabGroupHandlers = {
    onToggleCollapse: toggleCollapse,
    onRename: renameGroup,
    onToggleLock: toggleLock,
    onTogglePin: togglePin,
    onDelete: removeGroup,
    onDeleteTab: removeTab,
    onOpenTab: (groupId, index) => void openTab(groupId, index),
    onRestoreAll: (id) => void restoreAll(id),
    onDragStartTab,
    onDragOver,
    onDropTab,
    onDragStartGroup,
    onDropGroup,
    onToggleSelectTab: toggleSelectTab,
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b bg-card/70 backdrop-blur-md">
        <div
          className="mx-auto flex w-full flex-wrap items-center justify-between gap-6 px-[var(--padding-global)] py-5"
          style={{ maxWidth: 'var(--layout-max-width)' }}
        >
          {/* 品牌 */}
          <div className="flex items-center gap-4">
            <img src="/icon/128.png" alt="toy-tab" className="size-12 rounded-2xl shadow-lg" />
            <div className="leading-tight">
              <h1 className="text-2xl font-bold tracking-wide">toy-tab</h1>
              <p className="text-sm font-medium text-muted-foreground">标签页工作台</p>
            </div>
          </div>

          {/* 英雄数字：保存的标签总量就是这里的门面 */}
          <div className="flex items-center gap-3">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-bold tabular-nums tracking-tight text-primary">{totalTabs}</span>
              <span className="text-sm font-medium text-muted-foreground">标签</span>
            </div>
            <span className="text-3xl font-light text-muted-foreground/50">·</span>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-bold tabular-nums tracking-tight">{groups.length}</span>
              <span className="text-sm font-medium text-muted-foreground">组</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* 视图切换：标签组 / 回收站 */}
            <div className="flex items-center rounded-xl border p-1">
              <Button
                variant={view === 'groups' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-8 px-3 text-sm font-medium"
                onClick={() => setView('groups')}
              >
                标签组
              </Button>
              <Button
                variant={view === 'recycle' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-8 px-3 text-sm font-medium"
                onClick={() => setView('recycle')}
              >
                回收站 {recycleBin.length > 0 ? `(${recycleBin.length})` : ''}
              </Button>
            </div>

            <div className="relative">
              <Search className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索标签..."
                className="w-56 pl-10 sm:w-72"
              />
            </div>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => updatePrefs({ ...prefs, singleColumn: !prefs.singleColumn })}
                  aria-label={prefs.singleColumn ? '切换为双栏布局' : '切换为单栏布局'}
                >
                  <Columns />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{prefs.singleColumn ? '切换为双栏布局' : '切换为单栏布局'}</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={dedupe} aria-label="清理重复标签页">
                  <Sparkles />
                </Button>
              </TooltipTrigger>
              <TooltipContent>清理所有标签组中的重复标签页并删除空标签组</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="切换深浅色模式">
                  {effectiveLight ? <Sun /> : <Moon />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{effectiveLight ? '切换到深色模式' : '切换到浅色模式'}</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" onClick={() => setStyleOpen(true)} aria-label="调整全局样式">
                  <SlidersHorizontal />
                </Button>
              </TooltipTrigger>
              <TooltipContent>调整全局样式（字体/间距/圆角/阴影）</TooltipContent>
            </Tooltip>

            <Button onClick={saveAll}>保存所有标签</Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="菜单">
                  <MoreVertical />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setSettingsOpen(true)}>设置</DropdownMenuItem>
                <DropdownMenuItem onClick={exportOneTab}>导出 OneTab 格式</DropdownMenuItem>
                <DropdownMenuItem onClick={exportComplete}>导出完整格式（JSON）</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setImportOpen(true)}>导入</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem>关于</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main
        className="mx-auto w-full flex-1 px-[var(--padding-global)] py-[var(--gap-global)]"
        style={{ maxWidth: 'var(--layout-max-width)' }}
      >
        {view === 'groups' ? (
          filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
              <Layers className="size-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {query ? '未找到匹配的标签' : '还没有标签组，点击「保存所有标签」开始'}
              </p>
            </div>
          ) : (
            <div className={prefs.singleColumn ? 'space-y-4' : 'grid grid-cols-1 gap-4 md:grid-cols-2'}>
              {filtered.map((g) => (
                <TabGroupCard
                  key={g.id}
                  group={g}
                  collapsed={!!prefs.collapsed[g.id]}
                  selectedKeys={selected}
                  {...handlers}
                />
              ))}
            </div>
          )
        ) : recycleBin.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
            <Archive className="size-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">回收站是空的</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">共 {recycleBin.length} 组</span>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm" className="text-destructive">
                    <Trash2 />
                    清空回收站
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>清空回收站？</AlertDialogTitle>
                    <AlertDialogDescription>将永久删除回收站内全部 {recycleBin.length} 组，无法恢复。</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>取消</AlertDialogCancel>
                    <AlertDialogAction onClick={clearRecycle}>清空</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
            {recycleBin.map((g) => (
              <div key={g.id} className="flex items-center gap-3 rounded-lg border bg-card p-3 shadow-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{g.name || g.savedAt}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {g.tabs.length} 个标签 · {g.tabs[0]?.title ?? ''}
                    {g.tabs.length > 1 ? ` 等 ${g.tabs.length} 个` : ''}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => restoreGroup(g.id)}>
                  <RotateCcw />
                  恢复
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="text-destructive">
                      <Trash2 />
                      彻底删除
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>彻底删除？</AlertDialogTitle>
                      <AlertDialogDescription>将从回收站永久移除，无法恢复。</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>取消</AlertDialogCancel>
                      <AlertDialogAction onClick={() => purgeGroup(g.id)}>删除</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            ))}
          </div>
        )}
      </main>

      <footer className="border-t bg-card">
        <div
          className="mx-auto flex w-full items-center justify-between px-[var(--padding-global)] py-3 text-sm text-muted-foreground"
          style={{ maxWidth: 'var(--layout-max-width)' }}
        >
          <span>toy-tab v0.0.0</span>
          <span>高效的标签页管理工具</span>
        </div>
      </footer>

      {/* 批量操作：底部悬浮条，不占文档流，避免选中时把布局挤下去 */}
      {selected.size > 0 && (
        <div className="fixed bottom-6 left-1/2 z-20 flex -translate-x-1/2 flex-wrap items-center gap-3 rounded-2xl border bg-popover/95 px-4 py-3 shadow-lg backdrop-blur-md">
          <span className="text-sm font-medium">已选 {selected.size} 个标签</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="text-destructive" onClick={bulkDelete}>
              <Trash2 />
              删除
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <FolderOpen />
                  移动到
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {groups.map((g) => (
                  <DropdownMenuItem key={g.id} onClick={() => bulkMove(g.id)}>
                    {g.name || g.savedAt}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              取消
            </Button>
          </div>
        </div>
      )}

      {/* 设置弹窗 */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>设置</DialogTitle>
            <DialogDescription>保存与恢复行为。</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <label className="text-sm">主题</label>
              <select
                value={prefs.theme}
                onChange={(e) => updatePrefs({ ...prefs, theme: e.target.value as ThemeMode })}
                className="h-9 rounded-md border bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              >
                <option value="dark">深色</option>
                <option value="light">浅色</option>
                <option value="system">跟随系统</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-4">
              <label className="text-sm">保存后打开管理页</label>
              <select
                value={config.openManageAfterSave ? 'open' : 'silent'}
                onChange={(e) => updateConfig({ ...config, openManageAfterSave: e.target.value === 'open' })}
                className="h-9 rounded-md border bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              >
                <option value="open">打开/刷新</option>
                <option value="silent">静默保存</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-4">
              <label className="text-sm">恢复后删除记录</label>
              <select
                value={config.deleteAfterRestore}
                onChange={(e) => updateConfig({ ...config, deleteAfterRestore: e.target.value as 'yes' | 'no' })}
                className="h-9 rounded-md border bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
              >
                <option value="no">保留</option>
                <option value="yes">删除（进回收站）</option>
              </select>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 全局样式调整弹窗：实时生效并记忆，覆盖全页含弹窗 */}
      <Dialog open={styleOpen} onOpenChange={setStyleOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>全局样式</DialogTitle>
            <DialogDescription>调整基准字号、间距、圆角与阴影强度，实时生效并记忆。</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-1">
            {(
              [
                { key: 'fontScale', label: '基准字体', desc: '覆盖全部文字（含弹窗）', min: 0.8, max: 1.4, step: 0.05 },
                { key: 'spacingScale', label: '全局间距', desc: '组件内边距与尺寸', min: 0.8, max: 1.5, step: 0.05 },
                { key: 'radiusScale', label: '圆角', desc: '卡片/按钮/弹窗圆角', min: 0.5, max: 2, step: 0.1 },
                { key: 'shadowScale', label: '阴影强度', desc: '卡片/弹窗投影', min: 0.5, max: 2, step: 0.1 },
              ] as const
            ).map(({ key, label, desc, min, max, step }) => (
              <div key={key} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-primary">{prefs.style[key].toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={prefs.style[key]}
                  onChange={(e) => updateStyle({ ...prefs.style, [key]: Number(e.target.value) })}
                  className="w-full accent-primary"
                  aria-label={label}
                />
              </div>
            ))}

            {/* 主题主色 */}
            <div className="flex flex-col gap-2">
              <div>
                <p className="text-sm font-medium">主题色</p>
                <p className="text-xs text-muted-foreground">按钮 / 链接 / 高亮 / 焦点环的主色</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {ACCENT_PRESETS.map((c) => (
                  <button
                    key={c}
                    onClick={() => updateStyle({ ...prefs.style, accent: c })}
                    className={`size-8 rounded-full border-2 transition-transform ${
                      prefs.style.accent.toLowerCase() === c ? 'scale-110 border-foreground' : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label={`主题色 ${c}`}
                    title={c}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter className="sm:justify-between">
            <Button
              variant="outline"
              onClick={() =>
                updateStyle({ fontScale: 1, spacingScale: 1, radiusScale: 1, shadowScale: 1, accent: '#3b82f6' })
              }
            >
              恢复默认
            </Button>
            <Button onClick={() => setStyleOpen(false)}>完成</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 导入弹窗 */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>导入</DialogTitle>
            <DialogDescription>
              自动识别两种格式：OneTab 纯文本（每行 `URL | Title`，空行分组）或完整格式 JSON（备份/迁移）。
              与现有组 URL 集合完全相同的组会自动跳过（去重）。
            </DialogDescription>
          </DialogHeader>

          {/* 文件导入 */}
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.json,text/plain,application/json"
              className="hidden"
              onChange={(e) => void handleImportFile(e)}
            />
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
              <Upload />
              选择文件
            </Button>
            <span className="text-sm text-muted-foreground">支持 .txt / .json 文件，读取后自动填入下方输入框</span>
          </div>

          <textarea
            value={importText}
            onChange={(e) => {
              setImportText(e.target.value);
              setImportFeedback(null);
            }}
            placeholder={'https://example.com | 标题\n\nhttps://example.org | 标题2\n\n# 或粘贴 toy-tab 导出的完整 JSON'}
            rows={8}
            className="w-full resize-y rounded-md border bg-transparent p-3 font-mono text-base outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
          />

          {importFeedback && (
            <p className={`text-sm font-medium ${importFeedback.includes('未导入') ? 'text-destructive' : 'text-primary'}`}>
              {importFeedback}
            </p>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setImportOpen(false)}>
              关闭
            </Button>
            <Button onClick={importGroups}>导入</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default App;
