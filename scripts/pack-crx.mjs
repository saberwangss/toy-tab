import { existsSync } from 'node:fs';
import path from 'node:path';
import crx3 from 'crx3';

const root = process.cwd();
const srcDir = path.join(root, '.output', 'chrome-mv3');
const keyPath = path.join(root, 'keys', 'toy-tab.key.pem');
const crxPath = path.join(root, '.output', 'toy-tab.crx');

if (!existsSync(srcDir)) {
  console.error(`构建产物不存在: ${srcDir}\n请先运行 pnpm build`);
  process.exit(1);
}
if (!existsSync(keyPath)) {
  console.error(`签名私钥不存在: ${keyPath}\n请先生成密钥，或在 CI 中从 Secrets 还原`);
  process.exit(1);
}

await crx3([srcDir], { keyPath, crxPath });
console.log(`✔ 已生成 ${crxPath}`);
