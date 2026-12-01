import { access, copyFile, cp, rm } from 'node:fs/promises';

const from = (path) => new URL(path, import.meta.url);
await access(from('../dist/index.html'));
await access(from('../dist/assets/'));

await rm(from('../assets/'), { recursive: true, force: true });
await cp(from('../dist/assets/'), from('../assets/'), { recursive: true });
await copyFile(from('../dist/index.html'), from('../index.html'));
