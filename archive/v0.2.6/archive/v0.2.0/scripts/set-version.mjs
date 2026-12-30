import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const newVersion = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(newVersion || '')) {
  throw new Error('Usage: node scripts/set-version.mjs <major.minor.patch>');
}

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
for (const file of ['manifest.json', 'package.json']) {
  const path = join(root, file);
  const data = JSON.parse(readFileSync(path, 'utf8'));
  data.version = newVersion;
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
}

const htmlPath = join(root, 'popup/popup.html');
let html = readFileSync(htmlPath, 'utf8');
html = html.replace(/v\d+\.\d+\.\d+ · 设置即时保存/, `v${newVersion} · 设置即时保存`);
writeFileSync(htmlPath, html);

console.log(`Version updated to ${newVersion}`);
