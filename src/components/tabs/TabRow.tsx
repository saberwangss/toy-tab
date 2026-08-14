import { useState, type DragEvent } from 'react';
import { Check, Copy, Globe, Lock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { TabItem } from '@/lib/types';
import { faviconFor } from '@/lib/utils';

interface TabRowProps {
  tab: TabItem;
  /** 锁定组内不允许删除/选择 */
  locked: boolean;
  onDelete: () => void;
  /** 点击标题恢复单个标签（后台静默打开） */
  onOpen: () => void;
  /** 拖拽：行本身可拖动，并作为 Tab 级放置目标 */
  onDragStart: (e: DragEvent<HTMLDivElement>) => void;
  onDragOver: (e: DragEvent<HTMLDivElement>) => void;
  onDrop: (e: DragEvent<HTMLDivElement>) => void;
  /** 批量选择 */
  selected: boolean;
  onToggleSelect: () => void;
}

export function TabRow({ tab, locked, onDelete, onOpen, onDragStart, onDragOver, onDrop, selected, onToggleSelect }: TabRowProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const favicon = faviconFor(tab.url);
  const showFavicon = favicon !== '' && !imgFailed;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(tab.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch (err) {
      console.error('复制失败:', err);
    }
  };

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className="group flex min-h-11 cursor-grab items-center rounded-xl px-3 py-2 transition-colors hover:bg-accent active:cursor-grabbing"
    >
      {!locked ? (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect();
          }}
          aria-label="选择标签"
          className={`mr-2 flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-all ${
            selected
              ? 'border-primary bg-primary text-primary-foreground shadow-[0_0_0_3px] shadow-primary/25'
              : 'border-border text-transparent hover:border-primary hover:bg-primary/10 hover:shadow-[0_0_0_3px] hover:shadow-primary/15'
          }`}
        >
          <Check className="size-3.5" />
        </button>
      ) : (
        <Lock className="mr-2 size-4 shrink-0 text-muted-foreground/70" />
      )}
      {showFavicon ? (
        <img
          src={favicon}
          alt=""
          className="size-5 shrink-0"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <Globe className="size-5 shrink-0 text-muted-foreground" />
      )}
      <a
        href={tab.url}
        title={tab.title}
        onClick={(e) => {
          e.preventDefault();
          onOpen();
        }}
        className={`min-w-0 flex-1 truncate pl-2 text-base font-medium hover:underline ${
          locked ? 'text-muted-foreground' : 'text-primary'
        }`}
      >
        {tab.title}
      </a>
      {!locked && (
        <>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 opacity-0 transition-opacity group-hover:opacity-100"
                onClick={copyLink}
                aria-label="复制链接"
              >
                {copied ? <Check /> : <Copy />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{copied ? '已复制' : '复制链接'}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 opacity-0 transition-opacity group-hover:opacity-100"
                onClick={onDelete}
                aria-label="删除标签页"
              >
                <X />
              </Button>
            </TooltipTrigger>
            <TooltipContent>删除标签页</TooltipContent>
          </Tooltip>
        </>
      )}
    </div>
  );
}
