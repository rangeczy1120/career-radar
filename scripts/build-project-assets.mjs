import { readFile, readdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const pdfDirectory = new URL('../node_modules/pdfjs-dist/', import.meta.url);
const files = [
  ['pdf.mjs', 'build/pdf.min.mjs'],
  ['pdf.worker.mjs', 'build/pdf.worker.min.mjs'],
];
const mime = path => /\.m?js$/.test(path) ? 'text/javascript; charset=utf-8' :
  path.endsWith('.wasm') ? 'application/wasm' : path.endsWith('.icc') ? 'application/vnd.iccprofile' : 'application/octet-stream';

export async function buildProjectAssets(output) {
  const listed = [...files];
  const notices = ['LICENSE'];
  for (const folder of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
    const names = await readdir(new URL(folder + '/', pdfDirectory));
    for (const name of names.sort()) {
      if (name.startsWith('LICENSE')) notices.push(folder + '/' + name);
      if (folder !== 'wasm' && /\.(bcmap|pfb|ttf|icc)$/i.test(name)) {
        const path = folder + '/' + name;
        listed.push([path, path]);
      }
    }
  }
  const license = (await Promise.all(notices.map(async path => '\n' + path + '\n' + await readFile(new URL(path, pdfDirectory), 'utf8'))))
    .join('\n').replaceAll('*/', '* /');
  const entries = await Promise.all(listed.map(async ([requestPath, sourcePath]) => {
    const content = await readFile(new URL(sourcePath, pdfDirectory));
    return ['/project-assets/' + requestPath, [mime(sourcePath), gzipSync(content).toString('base64')]];
  }));
  await writeFile(output, '/*! Mozilla PDF.js distribution\n' + license + '\n*/\n' +
    'const assets = new Map(' + JSON.stringify(entries) + ');\n' +
    `export function projectAsset(path) {
      const asset = assets.get(path);
      if (!asset) return new Response(null, { status: 404 });
      const [type, data] = asset;
      const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
      const content = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(content, { headers: {
        'content-type': type, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff',
      } });
    }\n`);
}
