import { access, copyFile, cp, rm } from 'node:fs/promises';

const from = (path) => new URL(path, import.meta.url);
await access(from('../dist/index.html'));
const directories = ['assets', 'program', 'practice'];
for (const directory of directories) await access(from('../dist/' + directory + '/'));

for (const directory of directories) {
  await rm(from('../' + directory + '/'), { recursive: true, force: true });
  await cp(from('../dist/' + directory + '/'), from('../' + directory + '/'), { recursive: true });
}
await copyFile(from('../dist/index.html'), from('../index.html'));

// Refuse accidental publication of a paid tool or a stale route.
import { readdir, readFile } from 'node:fs/promises';
for (const root of ['../dist/', '../']) {
  if ((await readdir(from(root))).includes('calculator')) throw Error('Private route in public build');
  for (const name of await readdir(from(root + 'assets/'))) {
    if (/\.js$/.test(name) && /calculator\/|dorogoy-smm:|getClientScript/.test(await readFile(from(root + 'assets/' + name), 'utf8'))) {
      throw Error('Private tool reference in ' + name);
    }
  }
}
