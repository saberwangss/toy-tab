# toy-tab

只有最基本功能的浏览器 tab 管理拓展。

## 技术栈

- [WXT](https://wxt.dev) — 浏览器扩展框架
- React 19
- TailwindCSS v4
- [shadcn/ui](https://ui.shadcn.com) — 组件体系（new-york 风格）

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 开发模式（自动打开 Chrome，支持 HMR） |
| `pnpm dev:firefox` | 在 Firefox 中开发调试 |
| `pnpm build` | 生产构建，产物输出到 `.output/` |
| `pnpm build:firefox` | 针对 Firefox 的生产构建 |
| `pnpm zip` | 构建并打包成 zip（`.output/toy-tab-<version>-chrome.zip`） |
| `pnpm zip:firefox` | 构建并打包成 zip（Firefox 商店上传用） |
| `pnpm crx` | 用私钥签名生成 CRX（`.output/toy-tab.crx`），供自托管分发 |
| `pnpm compile` | TypeScript 类型检查（`tsc --noEmit`） |
| `pnpm clean` | 清理 WXT 生成的缓存和产物（`.wxt/`、`.output/`） |

> `pnpm crx` 需要先运行 `pnpm build`，且签名私钥 `keys/toy-tab.key.pem` 必须存在。CI（`.github/workflows/release.yml`）会在打 tag 时自动完成构建 + 签名 + 产出 `toy-tab.crx`。

## 扩展 ID

manifest 中配置了固定的 `key`（RSA 公钥），因此 dev 构建（`.output/chrome-mv3-dev/`）、`pnpm zip` 的 zip 包、`pnpm crx` 的签名 CRX 在 Chrome 中都会使用**同一个扩展 ID**：

`ecindlcbkhepllhabcbggpmkcckcedfe`

- 公钥：`keys/toy-tab.pub.pem`（已提交；manifest 中的 `key` 即由它推导，目前以 base64 内联在 `wxt.config.ts`）
- 私钥：`keys/toy-tab.key.pem`（已被 `.gitignore` 忽略，不会进入版本库）
  - 用于 `pnpm crx` 对 CRX 进行签名（自托管分发所需）。**务必在本地妥善保管**——一旦丢失将无法继续生成签名 CRX，需重新生成密钥对（届时扩展 ID 也会随之改变）。
- 若更换密钥，扩展 ID 会改变。

## 项目结构

```
src/
├── components/ui/   # shadcn 组件
├── entrypoints/     # WXT 入口（background / popup / management / global.css）
├── lib/             # 数据模型、存储与业务工具函数
└── public/          # 静态资源（图标等）
```
