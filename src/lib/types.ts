/** 只保存 title + url；favicon 等瞬时状态不落盘，渲染时按 url 现取 */
export interface TabItem {
  title: string;
  url: string;
}

export interface TabGroup {
  /** 秒级时间戳(hex) + 16 位随机 hex，保证并发唯一 */
  id: string;
  /** "YYYY-MM-DD HH:mm:ss" */
  savedAt: string;
  /** 分组名，默认空，用户可自定义 */
  name: string;
  /** 锁定：禁止删除/编辑 */
  locked: boolean;
  /** 置顶：排序时永远排在最前 */
  pinned: boolean;
  tabs: TabItem[];
}

export interface AppConfig {
  /** 保存后是否打开/刷新管理页 */
  openManageAfterSave: boolean;
  /** 恢复后是否删除记录 */
  deleteAfterRestore: 'yes' | 'no';
}

/** 主题模式：深色 / 浅色 / 跟随系统 */
export type ThemeMode = 'light' | 'dark' | 'system';

/** 工作台全局样式缩放系数（作用于 .workbench 基准 token，覆盖全页含弹窗） */
export interface StyleScales {
  /** 基准字体字号（×，基准 1 = 18px） */
  fontScale: number;
  /** 全局间距/尺寸（×，基准 1 = 0.3125rem） */
  spacingScale: number;
  /** 圆角（×，基准 1 = 0.75rem） */
  radiusScale: number;
  /** 阴影强度（×，基准 1 = 16px 模糊） */
  shadowScale: number;
  /** 主题主色（accent），CSS 颜色值，作用于按钮/链接/高亮/焦点环 */
  accent: string;
}

/** 界面偏好（独立键存储，不进核心模型） */
export interface UIPrefs {
  /** 组折叠状态 */
  collapsed: Record<string, boolean>;
  singleColumn: boolean;
  theme: ThemeMode;
  style: StyleScales;
}

export const DEFAULT_CONFIG: AppConfig = {
  openManageAfterSave: true,
  deleteAfterRestore: 'no',
};

export const DEFAULT_PREFS: UIPrefs = {
  collapsed: {},
  singleColumn: false,
  theme: 'dark',
  style: { fontScale: 1, spacingScale: 1, radiusScale: 1, shadowScale: 1, accent: '#3b82f6' },
};

/** 主题主色预设（保证深/浅主题下白字按钮可读） */
export const ACCENT_PRESETS = ['#3b82f6', '#6366f1', '#8b5cf6', '#0891b2', '#059669', '#ea580c', '#dc2626'];
