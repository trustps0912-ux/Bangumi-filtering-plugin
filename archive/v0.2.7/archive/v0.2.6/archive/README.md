# Version archives

When starting work on a new version, archive the previous active version first:

```bash
node scripts/archive-current-version.mjs
```

Each `archive/vX.Y.Z/` folder is an immutable snapshot of that release, including its `ISSUES.md` issue history. Never modify an existing version archive to patch the active code.
