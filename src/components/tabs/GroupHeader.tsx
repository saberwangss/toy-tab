import { useState, type DragEvent } from 'react';
import { ChevronDown, ChevronRight, Lock, LockOpen, Pencil, Pin, PinOff, Trash2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { TabGroup } from '@/lib/types';

interface GroupHeaderProps {
  group: TabGroup;
  /** 折叠状态来自界面偏好，非模型字段 */
  collapsed: boolean;
  onToggleCollapse: () => void;
  onRename: (name: string) => void;
  onToggleLock: () => void;
  onTogglePin: () => void;
  onDelete: () => void;
  onRestoreAll: () => void;
  /** 组级拖拽：组头可拖动，并作为组/Tab 的放置目标 */
  onDragStart: (e: DragEvent<HTMLDivElement>) => void;
  onDragOver: (e: DragEvent<HTMLDivElement>) => void;
  onDrop: (e: DragEvent<HTMLDivElement>) => void;
}

export function GroupHeader({
  group,
  collapsed,
  onToggleCollapse,
  onRename,
  onToggleLock,
  onTogglePin,
  onDelete,
  onRestoreAll,
  onDragStart,
  onDragOver,
  onDrop,
}: GroupHeaderProps) {
  const [renameOpen, setRenameOpen] = useState(false);
  const [name, setName] = useState(group.name);
  const locked = group.locked;

  const openRename = () => {
    setName(group.name);
    setRenameOpen(true);
  };

  const confirmRename = () => {
    const trimmed = name.trim();
    if (trimmed) onRename(trimmed);
    setRenameOpen(false);
  };

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className="flex cursor-grab items-center gap-2 rounded-t-2xl border-b bg-muted/50 px-4 py-3.5 active:cursor-grabbing"
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            onClick={onToggleCollapse}
            aria-label={collapsed ? '展开标签组' : '折叠标签组'}
          >
            {collapsed ? <ChevronRight /> : <ChevronDown />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{collapsed ? '展开标签组' : '折叠标签组'}</TooltipContent>
      </Tooltip>

      {locked && <Lock className="size-4 shrink-0 text-muted-foreground" />}
      <h3 className="min-w-0 flex-1 truncate text-lg font-semibold tracking-wide">{group.name || group.savedAt}</h3>
      <Badge variant="secondary" className="rounded-full px-2.5 text-lg font-bold tabular-nums font-yahei">
        {group.tabs.length}
      </Badge>

      <div className="ml-auto flex items-center gap-1.5">
        <Button variant="link" size="sm" className="h-9 px-2 text-base font-medium" onClick={onRestoreAll}>
          恢复全部
        </Button>

        <Tooltip>
          <TooltipTrigger asChild>
            <span className={locked ? 'pointer-events-none' : undefined}>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                disabled={locked}
                onClick={openRename}
                aria-label="重命名标签组"
              >
                <Pencil />
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent>{locked ? '锁定组无法重命名' : '重命名标签组'}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={onTogglePin}
              aria-label={group.pinned ? '取消置顶' : '置顶标签组'}
            >
              {group.pinned ? <PinOff /> : <Pin />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{group.pinned ? '取消置顶' : '置顶标签组'}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={`size-8 ${locked ? 'text-primary' : ''}`}
              onClick={onToggleLock}
              aria-label={locked ? '解锁标签组' : '锁定标签组'}
            >
              {locked ? <LockOpen /> : <Lock />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{locked ? '解锁标签组' : '锁定标签组'}</TooltipContent>
        </Tooltip>

        <AlertDialog>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className={locked ? 'pointer-events-none' : undefined}>
                <AlertDialogTrigger asChild disabled={locked}>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    disabled={locked}
                    aria-label="删除标签组"
                  >
                    <Trash2 />
                  </Button>
                </AlertDialogTrigger>
              </span>
            </TooltipTrigger>
            <TooltipContent>{locked ? '锁定组无法删除' : '删除标签组'}</TooltipContent>
          </Tooltip>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>删除标签组？</AlertDialogTitle>
              <AlertDialogDescription>
                将删除「{group.name || group.savedAt}」及其 {group.tabs.length} 个标签页，可到回收站恢复。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction onClick={onDelete}>删除</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* 重命名弹窗 */}
      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>重命名标签组</DialogTitle>
            <DialogDescription>输入新的标签组名称。</DialogDescription>
          </DialogHeader>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') confirmRename();
            }}
            className="h-12 text-lg"
            autoFocus
            onFocus={(e) => e.target.select()}
          />
          <DialogFooter>
            <Button variant="outline" className="px-5" onClick={() => setRenameOpen(false)}>
              取消
            </Button>
            <Button className="px-5" onClick={confirmRename}>
              确定
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
