import type { DragEvent } from 'react';
import { GroupHeader } from './GroupHeader';
import { TabRow } from './TabRow';
import type { TabGroup } from '@/lib/types';

export interface TabGroupHandlers {
  onToggleCollapse: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onToggleLock: (id: string) => void;
  onTogglePin: (id: string) => void;
  onDelete: (id: string) => void;
  /** index 为标签在组内的位置（TabItem 无 id，按索引操作） */
  onDeleteTab: (groupId: string, index: number) => void;
  onOpenTab: (groupId: string, index: number) => void;
  onRestoreAll: (id: string) => void;
  // ---- 拖拽排序（组级 / Tab 级 / 跨组） ----
  onDragStartTab: (groupId: string, index: number, e: DragEvent<HTMLElement>) => void;
  onDragOver: (e: DragEvent<HTMLElement>) => void;
  onDropTab: (groupId: string, index: number, e: DragEvent<HTMLElement>) => void;
  onDragStartGroup: (groupId: string, e: DragEvent<HTMLElement>) => void;
  onDropGroup: (groupId: string, e: DragEvent<HTMLElement>) => void;
  /** 批量选择 */
  onToggleSelectTab: (groupId: string, index: number) => void;
}

interface TabGroupCardProps extends TabGroupHandlers {
  group: TabGroup;
  /** 折叠状态来自界面偏好 */
  collapsed: boolean;
  /** 已选标签集合（key = `${groupId}|${index}`） */
  selectedKeys: Set<string>;
}

export function TabGroupCard({ group, collapsed, selectedKeys, ...handlers }: TabGroupCardProps) {
  return (
    <div
      className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm"
      onDragOver={handlers.onDragOver}
      onDrop={(e) => handlers.onDropGroup(group.id, e)}
    >
      <GroupHeader
        group={group}
        collapsed={collapsed}
        onToggleCollapse={() => handlers.onToggleCollapse(group.id)}
        onRename={(name) => handlers.onRename(group.id, name)}
        onToggleLock={() => handlers.onToggleLock(group.id)}
        onTogglePin={() => handlers.onTogglePin(group.id)}
        onDelete={() => handlers.onDelete(group.id)}
        onRestoreAll={() => handlers.onRestoreAll(group.id)}
        onDragStart={(e) => handlers.onDragStartGroup(group.id, e)}
        onDragOver={handlers.onDragOver}
        onDrop={(e) => handlers.onDropGroup(group.id, e)}
      />
      {!collapsed && (
        <div className="space-y-1 p-3">
          {group.tabs.length === 0 ? (
            <p className="px-2 py-1 text-sm text-muted-foreground">（空）</p>
          ) : (
            group.tabs.map((tab, index) => (
              <TabRow
                key={`${tab.url}-${index}`}
                tab={tab}
                locked={group.locked}
                selected={selectedKeys.has(`${group.id}|${index}`)}
                onToggleSelect={() => handlers.onToggleSelectTab(group.id, index)}
                onDelete={() => handlers.onDeleteTab(group.id, index)}
                onOpen={() => handlers.onOpenTab(group.id, index)}
                onDragStart={(e) => handlers.onDragStartTab(group.id, index, e)}
                onDragOver={handlers.onDragOver}
                onDrop={(e) => handlers.onDropTab(group.id, index, e)}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}
