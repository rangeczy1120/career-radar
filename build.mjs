import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { seed } from './seed.mjs';

const read = name => readFile(new URL(name, import.meta.url), 'utf8');
const dest = name => new URL(name, import.meta.url);
const [template, style, app, resumeUi, pointFormat, builderUi, motion, manifest, riverfront] = await Promise.all([
  read('index.html'), read('style.css'), read('app.js'), read('resume-ui.js'), read('resume-point.mjs'), read('resume-builder-ui.js'), read('river-motion.js'), read('.openai/hosting.json'),
  readFile(dest('assets/riverfront-dawn.jpg')),
]);
const data = JSON.stringify(seed).replaceAll('<', '\\u003c');
const zipLibrary = '/*!\n' + await read('node_modules/fflate/LICENSE') + '\n*/\n' + await read('node_modules/fflate/esm/browser.js');
const page = offline => template.replace('/* styles */', () => style)
  .replace('/* riverfront */', () => 'data:image/jpeg;base64,' + riverfront.toString('base64'))
  .replace('/* payload */', () => 'window.OFFLINE=' + offline + ';window.INITIAL_FEED=' + data + ';')
  .replace('/* app */', () => [app, resumeUi, pointFormat.replace('export function ', 'function '), builderUi, motion].join('\n'));

await mkdir(dest('dist/server/'), { recursive: true });
await mkdir(dest('dist/.openai/'), { recursive: true });
await Promise.all([
  writeFile(dest('dist/server/index.js'), await read('worker.mjs')),
  copyFile(dest('seed.mjs'), dest('dist/server/seed.mjs')),
  copyFile(dest('details.mjs'), dest('dist/server/details.mjs')),
  copyFile(dest('additions.mjs'), dest('dist/server/additions.mjs')),
  copyFile(dest('resume.mjs'), dest('dist/server/resume.mjs')),
  copyFile(dest('resume-builder.mjs'), dest('dist/server/resume-builder.mjs')),
  copyFile(dest('resume-point.mjs'), dest('dist/server/resume-point.mjs')),
  copyFile(dest('word-template.mjs'), dest('dist/server/word-template.mjs')),
  build({
    entryPoints: [fileURLToPath(dest('native-word.mjs'))],
    outfile: fileURLToPath(dest('dist/server/native-word.mjs')),
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    mainFields: ['module', 'main'],
    external: ['./fflate.mjs', './word-template.mjs', './resume-point.mjs'],
    banner: { js: '/*!\n' + await read('node_modules/@xmldom/xmldom/LICENSE') + '\n*/' },
  }),
  writeFile(dest('dist/server/fflate.mjs'), zipLibrary),
  writeFile(dest('dist/server/page.mjs'), 'export const html = ' + JSON.stringify(page(false)) + ';\n'),
  writeFile(dest('dist/.openai/hosting.json'), manifest),
]);
if (process.argv[2]) await writeFile(process.argv[2], page(true));

