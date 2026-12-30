import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.json'), 'utf8'));
const dist = resolve(root, 'dist');
const archivePath = resolve(dist, `bangumi-clean-${manifest.version}.zip`);

if (!existsSync(resolve(root, 'manifest.json'))) {
  throw new Error('manifest.json is missing.');
}

mkdirSync(dist, { recursive: true });
try {
  execFileSync('zip', ['-qr', archivePath, 'manifest.json', 'popup', 'src', 'icons', 'README.md', 'LICENSE', 'ASSET-NOTICE.md'], {
    cwd: root,
    stdio: 'inherit'
  });
} catch (error) {
  throw new Error(`Packaging failed. Ensure the zip command is installed. ${error.message}`);
}

console.log(`Built ${archivePath}`);
