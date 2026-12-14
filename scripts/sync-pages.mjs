import { readFile, access, copyFile, cp, rm } from 'node:fs/promises';

const from = (path) => new URL(path, import.meta.url);
await access(from('../dist/index.html'));
const directories = ['assets', 'program', 'practice', 'calculator', 'offer', 'privacy'];
for (const directory of directories) await access(from('../dist/' + directory + '/'));

// Keep the standalone tool out of sales navigation.
for (const entry of ['index.html', 'practice/index.html', 'program/index.html']) {
  const html = await readFile(from('../dist/' + entry), 'utf8');
  if (/href=["'][^"']*calculator/i.test(html)) throw Error('Unexpected calculator link in ' + entry);
}
const tool = await readFile(from('../dist/calculator/index.html'), 'utf8');
if (!tool.includes('noindex')) throw Error('Calculator must be excluded from indexing');

for (const directory of directories) {
  await rm(from('../' + directory + '/'), { recursive: true, force: true });
  await cp(from('../dist/' + directory + '/'), from('../' + directory + '/'), { recursive: true });
}
await copyFile(from('../dist/index.html'), from('../index.html'));
