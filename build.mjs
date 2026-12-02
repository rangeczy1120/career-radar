import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { seed } from './seed.mjs';

const read = name => readFile(new URL(name, import.meta.url), 'utf8');
const dest = name => new URL(name, import.meta.url);
const [template, style, app, resumeUi, motion, manifest, skyline] = await Promise.all([
  read('index.html'), read('style.css'), read('app.js'), read('resume-ui.js'), read('skyline-motion.js'), read('.openai/hosting.json'),
  readFile(dest('assets/career-skyline.jpg')),
]);
const data = JSON.stringify(seed).replaceAll('<', '\\u003c');
const page = offline => template.replace('/* styles */', () => style)
  .replace('/* skyline */', () => 'data:image/jpeg;base64,' + skyline.toString('base64'))
  .replace('/* payload */', () => 'window.OFFLINE=' + offline + ';window.INITIAL_FEED=' + data + ';')
  .replace('/* app */', () => [app, resumeUi, motion].join('\n'));

await mkdir(dest('dist/server/'), { recursive: true });
await mkdir(dest('dist/.openai/'), { recursive: true });
await Promise.all([
  writeFile(dest('dist/server/index.js'), await read('worker.mjs')),
  copyFile(dest('seed.mjs'), dest('dist/server/seed.mjs')),
  copyFile(dest('details.mjs'), dest('dist/server/details.mjs')),
  copyFile(dest('additions.mjs'), dest('dist/server/additions.mjs')),
  copyFile(dest('resume.mjs'), dest('dist/server/resume.mjs')),
  writeFile(dest('dist/server/page.mjs'), 'export const html = ' + JSON.stringify(page(false)) + ';\n'),
  writeFile(dest('dist/.openai/hosting.json'), manifest),
]);
if (process.argv[2]) await writeFile(process.argv[2], page(true));

