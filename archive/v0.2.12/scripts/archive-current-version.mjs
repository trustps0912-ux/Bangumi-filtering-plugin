import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
const version = manifest.version;
const archiveRoot = join(root, 'archive');
const target = join(archiveRoot, `v${version}`);
const excluded = new Set(['.git', 'node_modules', 'dist', 'archive', '.DS_Store']);

if (existsSync(target)) {
  const archivedManifestPath = join(target, 'manifest.json');
  const archivedIssuesPath = join(target, 'ISSUES.md');
  if (!existsSync(archivedManifestPath) || !existsSync(archivedIssuesPath)) {
    throw new Error(`Archive path exists but is incomplete; refusing to overwrite it: ${target}`);
  }
  const archivedVersion = JSON.parse(readFileSync(archivedManifestPath, 'utf8')).version;
  if (archivedVersion !== version) {
    throw new Error(`Archive version mismatch at ${target}: expected ${version}, found ${archivedVersion}`);
  }
  console.log(`Archive already exists and passed integrity checks; keeping it unchanged: ${target}`);
  process.exit(0);
}

mkdirSync(target, { recursive: true });

for (const entry of readdirSync(root)) {
  if (excluded.has(entry)) continue;
  const sourcePath = join(root, entry);
  const targetPath = join(target, entry);
  if (statSync(sourcePath).isDirectory()) {
    cpSync(sourcePath, targetPath, { recursive: true });
  } else {
    cpSync(sourcePath, targetPath);
  }
}

const issuesSource = join(root, 'CURRENT_VERSION_ISSUES.md');
const issuesTarget = join(target, 'ISSUES.md');
if (existsSync(issuesSource)) {
  cpSync(issuesSource, issuesTarget);
} else {
  writeFileSync(issuesTarget, '# Issues for v' + version + '\n\nNo issue log existed when this version was archived. Verify the release history before treating this as issue-free.\n');
}

writeFileSync(join(target, 'ARCHIVE-INFO.md'), [
  `# Archive: v${version}`,
  '',
  `This is the immutable source snapshot of v${version}, copied when work moved to the next version.`,
  '',
  '- The previous version source and documentation are preserved here.',
  '- `ISSUES.md` contains the issue log recorded for this version.',
  '- Do not edit this snapshot to fix bugs; make changes in the active project tree.',
  ''
].join('\n'));

console.log(`Archived v${version} to ${target}`);
