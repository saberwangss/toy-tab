import { useEffect, useState } from 'react';
import { FolderOpen, Globe, Save, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { faviconFor } from '@/lib/utils';

interface PopupTab {
  id?: number;
  title: string;
  url?: string;
  active: boolean;
}

function App() {
  const [tabs, setTabs] = useState<PopupTab[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void browser.tabs
      .query({ currentWindow: true })
      .then((all) => {
        setTabs(
          all.map((t) => ({
            id: t.id,
            title: t.title ?? t.url ?? '无标题',
            url: t.url,
            active: t.active ?? false,
          })),
        );
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const openManagement = () => {
    void browser.runtime.sendMessage({ type: 'openManagementPage' });
    window.close();
  };

  const saveAll = () => {
    void browser.runtime.sendMessage({ type: 'saveAll' });
    window.close();
  };

  /** 点击标签：激活该 Tab 并关闭 popup（§5.5） */
  const activate = (id?: number) => {
    if (id == null) return;
    void browser.tabs.update(id, { active: true });
    window.close();
  };

  /** 删除单个 Tab（§5.5） */
  const removeTab = (id?: number) => {
    if (id == null) return;
    void browser.tabs.remove(id).then(() => setTabs((prev) => prev.filter((t) => t.id !== id)));
  };

  return (
    <div className="flex w-80 flex-col gap-3 p-3">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img src="/icon/48.png" alt="toy-tab" className="size-6 rounded" />
          <h1 className="text-lg font-bold tracking-tight">toy-tab</h1>
        </div>
        <Badge variant="secondary" className="font-medium">{tabs.length} 个标签</Badge>
      </header>

      <ScrollArea className="h-72 rounded-md border">
        <div className="flex flex-col p-1">
          {loading ? (
            <p className="p-2 text-sm text-muted-foreground">加载中…</p>
          ) : tabs.length === 0 ? (
            <p className="p-2 text-sm text-muted-foreground">当前窗口没有标签页</p>
          ) : (
            tabs.map((tab, index) => {
              const favicon = tab.url ? faviconFor(tab.url) : '';
              return (
                <div
                  key={tab.id ?? `${tab.url}-${index}`}
                  className={`group flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 ${tab.active ? 'bg-accent' : 'hover:bg-accent/60'}`}
                  onClick={() => activate(tab.id)}
                  title={tab.active ? '当前标签' : '点击激活'}
                >
                  {favicon ? (
                    <img
                      src={favicon}
                      alt=""
                      className="size-4 shrink-0"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <Globe className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{tab.title}</span>
                  {tab.active && <Badge variant="outline">当前</Badge>}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeTab(tab.id);
                    }}
                    aria-label="删除标签"
                    className="ml-1 shrink-0 rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-destructive group-hover:opacity-100"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>

      <footer className="flex gap-2">
        <Button className="flex-1" onClick={saveAll}>
          <Save />
          保存当前窗口
        </Button>
        <Button variant="outline" className="flex-1" onClick={openManagement}>
          <FolderOpen />
          打开管理页
        </Button>
      </footer>
    </div>
  );
}

export default App;
