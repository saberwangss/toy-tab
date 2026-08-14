import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svg = path.join(root, 'src/public/icon/icon.svg');
const outDir = path.join(root, 'src/public/icon');
const sizes = [16, 32, 48, 96, 128];

for (const size of sizes) {
  await sharp(svg).resize(size, size).png().toFile(path.join(outDir, `${size}.png`));
}
console.log(`✔ icons generated: ${sizes.join(', ')} px`);
