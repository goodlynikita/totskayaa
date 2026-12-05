import { access, copyFile, cp, rm } from 'node:fs/promises';

const from = (path) => new URL(path, import.meta.url);
await access(from('../dist/index.html'));
const directories = ['assets', 'program', 'practice', 'calculator'];
for (const directory of directories) await access(from('../dist/' + directory + '/'));

for (const directory of directories) {
  await rm(from('../' + directory + '/'), { recursive: true, force: true });
  await cp(from('../dist/' + directory + '/'), from('../' + directory + '/'), { recursive: true });
}
await copyFile(from('../dist/index.html'), from('../index.html'));
