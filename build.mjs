import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import Ajv2020 from 'ajv/dist/2020.js';
import standaloneCode from 'ajv/dist/standalone/index.js';
import addFormats from 'ajv-formats';
import { seed } from './seed.mjs';
import { buildProjectAssets } from './scripts/build-project-assets.mjs';

const read = name => readFile(new URL(name, import.meta.url), 'utf8');
const dest = name => new URL(name, import.meta.url);
const [template, style, app, resumeUi, profileUi, pointFormat, builderUi, motion, manifest, riverfront, projectUi] = await Promise.all([
  read('index.html'), read('style.css'), read('app.js'), read('resume-ui.js'), read('career-profile-ui.js'), read('resume-point.mjs'), read('resume-builder-ui.js'), read('river-motion.js'), read('.openai/hosting.json'),
  readFile(dest('assets/riverfront-dawn.jpg')),
  read('project-materials-ui.js'),
]);
const readers = await build({ entryPoints: [fileURLToPath(dest('project-material-readers.mjs'))], bundle: true,
  format: 'iife', globalName: 'ProjectMaterials', platform: 'browser', external: ['/project-assets/pdf.mjs'], write: false });
const data = JSON.stringify(seed).replaceAll('<', '\\u003c');
const zipLibrary = '/*!\n' + await read('node_modules/fflate/LICENSE') + '\n*/\n' + await read('node_modules/fflate/esm/browser.js');
const page = offline => template.replace('/* styles */', () => style)
  .replace('/* riverfront */', () => 'data:image/jpeg;base64,' + riverfront.toString('base64'))
  .replace('/* payload */', () => 'window.OFFLINE=' + offline + ';window.INITIAL_FEED=' + data + ';')
  .replace('/* app */', () => [readers.outputFiles[0].text, app, resumeUi, projectUi, profileUi,
    pointFormat.replace('export function ', 'function '), builderUi, motion].join('\n'));

const ajv = new Ajv2020({ code: { source: true, esm: true }, strict: false, allErrors: true });
addFormats(ajv);
const profileValidator = standaloneCode(ajv, ajv.compile(JSON.parse(await read('career-profile.schema.json'))));

await mkdir(dest('dist/server/'), { recursive: true });
await mkdir(dest('dist/.openai/'), { recursive: true });
await Promise.all([
  writeFile(dest('dist/server/index.js'), await read('worker.mjs')),
  copyFile(dest('auth.mjs'), dest('dist/server/auth.mjs')),
  copyFile(dest('seed.mjs'), dest('dist/server/seed.mjs')),
  copyFile(dest('details.mjs'), dest('dist/server/details.mjs')),
  copyFile(dest('additions.mjs'), dest('dist/server/additions.mjs')),
  copyFile(dest('job-discovery.mjs'), dest('dist/server/job-discovery.mjs')),
  copyFile(dest('job-discovery-task.mjs'), dest('dist/server/job-discovery-task.mjs')),
  copyFile(dest('resume.mjs'), dest('dist/server/resume.mjs')),
  copyFile(dest('resume-sync.mjs'), dest('dist/server/resume-sync.mjs')),
  copyFile(dest('career-profile.mjs'), dest('dist/server/career-profile.mjs')),
  copyFile(dest('career-profile-core.mjs'), dest('dist/server/career-profile-core.mjs')),
  copyFile(dest('project-sources.mjs'), dest('dist/server/project-sources.mjs')),
  copyFile(dest('project-context.mjs'), dest('dist/server/project-context.mjs')),
  copyFile(dest('github-project-source.mjs'), dest('dist/server/github-project-source.mjs')),
  buildProjectAssets(dest('dist/server/project-assets.mjs')),
  build({
    stdin: { contents: profileValidator, resolveDir: fileURLToPath(dest('.')), sourcefile: 'profile-validator.js' },
    outfile: fileURLToPath(dest('dist/server/career-profile-validator.mjs')),
    bundle: true, format: 'esm', platform: 'neutral',
  }),
  copyFile(dest('resume-builder.mjs'), dest('dist/server/resume-builder.mjs')),
  copyFile(dest('resume-versions.mjs'), dest('dist/server/resume-versions.mjs')),
  copyFile(dest('applications.mjs'), dest('dist/server/applications.mjs')),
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

