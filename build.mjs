import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import Ajv2020 from 'ajv/dist/2020.js';
import standaloneCode from 'ajv/dist/standalone/index.js';
import addFormats from 'ajv-formats';
import { seed } from './src/jobs/seed.mjs';
import { buildProjectAssets } from './scripts/build-project-assets.mjs';

const read = name => readFile(new URL(name, import.meta.url), 'utf8');
const dest = name => new URL(name, import.meta.url);
const [template, style, app, resumeUi, profileUi, pointFormat, builderUi, motion, manifest, riverfront, projectUi] = await Promise.all([
  read('src/legacy/index.html'), read('src/legacy/style.css'), read('src/legacy/app.js'),
  read('src/resume/resume-ui.js'), read('src/profile/career-profile-ui.js'),
  read('src/resume/resume-point.mjs'), read('src/resume/resume-builder-ui.js'),
  read('src/legacy/river-motion.js'), read('.openai/hosting.json'),
  readFile(dest('assets/riverfront-dawn.jpg')),
  read('src/profile/project-materials-ui.js'),
]);
const readers = await build({ entryPoints: [fileURLToPath(dest('src/profile/project-material-readers.mjs'))], bundle: true,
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
const profileValidator = standaloneCode(ajv, ajv.compile(JSON.parse(await read('src/profile/career-profile.schema.json'))));

// 保留原有的扁平 dist/server 布局，供预览脚本和外部运行环境直接导入。
const serverModules = [
  'src/applications/applications.mjs',
  'src/jobs/additions.mjs',
  'src/jobs/details.mjs',
  'src/jobs/job-discovery-task.mjs',
  'src/jobs/job-discovery.mjs',
  'src/jobs/seed.mjs',
  'src/profile/career-profile-core.mjs',
  'src/profile/career-profile.mjs',
  'src/profile/github-project-source.mjs',
  'src/profile/project-context.mjs',
  'src/profile/project-sources.mjs',
  'src/resume/resume-builder.mjs',
  'src/resume/resume-point.mjs',
  'src/resume/resume-sync.mjs',
  'src/resume/resume-versions.mjs',
  'src/resume/resume.mjs',
  'src/resume/word-template.mjs',
  'src/server/auth.mjs',
  'src/server/worker.mjs',
];

async function emitServerModule(source) {
  const name = source.split('/').at(-1);
  const output = name === 'worker.mjs' ? 'index.js' : name;
  // 同目录导入和构建生成的模块已经使用 ./，只需处理跨业务目录的导入。
  const code = (await read(source)).replace(/(\b(?:from\s+|import\()['"])\.\.\/[\w-]+\/([\w-]+\.mjs['"])/g, '$1./$2');
  await writeFile(dest('dist/server/' + output), code);
}

await mkdir(dest('dist/server/'), { recursive: true });
await mkdir(dest('dist/.openai/'), { recursive: true });
await Promise.all([
  ...serverModules.map(emitServerModule),
  buildProjectAssets(dest('dist/server/project-assets.mjs')),
  build({
    stdin: { contents: profileValidator, resolveDir: fileURLToPath(dest('.')), sourcefile: 'profile-validator.js' },
    outfile: fileURLToPath(dest('dist/server/career-profile-validator.mjs')),
    bundle: true, format: 'esm', platform: 'neutral',
  }),
  build({
    entryPoints: [fileURLToPath(dest('src/resume/native-word.mjs'))],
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

