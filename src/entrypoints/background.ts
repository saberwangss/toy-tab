import type { Browser } from 'wxt/browser';
import { formatNow, insertPinned, makeId, stripEmoji } from '@/lib/groupOps';
import { loadAll, saveGroups } from '@/lib/storage';
import type { TabGroup } from '@/lib/types';

/** 协议白名单（§6）：保存侧收集查询条件 */
const SAVE_URLS = ['https://*/*', 'http://*/*', 'file://*/*'];

async function collectTabs(
  extraFilter: (tab: Browser.tabs.Tab) => boolean,
): Promise<{ group: TabGroup; tabIds: number[] }> {
  const tabs = await browser.tabs.query({ currentWindow: true, url: SAVE_URLS });
  const saved = tabs.filter((t) => !t.pinned && t.url && extraFilter(t));
  const group: TabGroup = {
    id: makeId(),
    savedAt: formatNow(),
    name: '',
    locked: false,
    pinned: false,
    tabs: saved.map((t) => ({ title: stripEmoji(t.title || t.url || ''), url: t.url! })),
  };
  return { group, tabIds: saved.filter((t) => t.id != null).map((t) => t.id!) };
}

/** 打开管理页：已打开则聚焦并重载，未打开则新建普通 tab */
async function openManagementPage(): Promise<void> {
  const url = browser.runtime.getURL('/management.html');
  const tabs = await browser.tabs.query({});
  const existing = tabs.find((t) => t.url === url);
  if (existing?.id != null) {
    await browser.tabs.update(existing.id, { active: true });
    await browser.tabs.reload(existing.id);
  } else {
    await browser.tabs.create({ url });
  }
}

async function saveWith(
  filter: (tab: Browser.tabs.Tab) => boolean,
  opts: { openManage?: boolean } = {},
): Promise<void> {
  const { group, tabIds } = await collectTabs(filter);
  const data = await loadAll();
  await saveGroups(insertPinned(data.groups, group));

  const openManage = opts.openManage ?? data.config.openManageAfterSave;
  if (openManage) await openManagementPage();

  if (tabIds.length > 0) {
    try {
      await browser.tabs.remove(tabIds);
    } catch (err) {
      console.error('关闭原标签失败:', err);
    }
  }
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener(
    (message: { type?: string }, _sender, sendResponse) => {
      if (message?.type === 'openManagementPage') {
        void openManagementPage().then(() => sendResponse(true));
        return true;
      }
      if (message?.type === 'saveAll') {
        // popup/管理页的保存按钮：静默保存（不打开/刷新管理页），页面靠 storage.onChanged 刷新
        void saveWith(() => true, { openManage: false }).then(() => sendResponse(true));
        return true;
      }
      return undefined;
    },
  );

  // 右键菜单：父菜单 + 3 个子项
  // 在 onInstalled 中创建（MV3 SW 会频繁重启，若在顶层创建会反复重建）；
  // Chrome contextMenus 不支持 items 上的 icons 属性，故父菜单只显示标题。
  browser.runtime.onInstalled.addListener(() => {
    browser.contextMenus.removeAll();
    browser.contextMenus.create({
      id: 'toytab-menu',
      title: 'toy-tab',
      contexts: ['all'],
    });
    browser.contextMenus.create({
      id: 'open-manage',
      parentId: 'toytab-menu',
      title: '打开后台管理界面',
      contexts: ['all'],
    });
    browser.contextMenus.create({
      id: 'save-all',
      parentId: 'toytab-menu',
      title: '发送所有标签',
      contexts: ['all'],
    });
    browser.contextMenus.create({
      id: 'save-others',
      parentId: 'toytab-menu',
      title: '发送其他标签',
      contexts: ['all'],
    });
  });

  browser.contextMenus.onClicked.addListener((info) => {
    if (info.menuItemId === 'open-manage') {
      void openManagementPage();
    } else if (info.menuItemId === 'save-all') {
      void saveWith(() => true);
    } else if (info.menuItemId === 'save-others') {
      // §5.3「发送其他标签」：除高亮（选中）的标签外
      void saveWith((t) => !(t.highlighted ?? false));
    }
  });
});