import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function createPreviewBucket(directory) {
  const objects = new Map();
  if (directory) {
    await mkdir(directory, { recursive: true });
    for (const name of await readdir(directory)) {
      if (!/^[a-f\d]{64}\.json$/.test(name)) continue;
      const item = JSON.parse(await readFile(join(directory, name), 'utf8'));
      objects.set(item.key, item);
    }
  }
  const digest = key => createHash('sha256').update(key).digest('hex');
  const metadataFile = key => join(directory, digest(key) + '.json');
  const blobFile = item => join(directory, digest(item.key) + '-' + item.etag + '.blob');
  let tail = Promise.resolve();
  function ordered(action) {
    const job = tail.then(action);
    tail = job.catch(() => {});
    return job;
  }
  const describe = ({ key, etag, customMetadata }) => ({ key, etag, customMetadata });
  return {
    get(key) {
      return ordered(async () => {
        const item = objects.get(key);
        if (!item) return null;
        const bytes = directory ? await readFile(blobFile(item)) : item.bytes;
        const asResponse = () => new Response(bytes);
        return { ...describe(item), size: bytes.byteLength, body: asResponse().body, json: () => asResponse().json(),
          text: () => asResponse().text(), arrayBuffer: () => asResponse().arrayBuffer() };
      });
    },
    put(key, value, { onlyIf, customMetadata } = {}) {
      return ordered(async () => {
        const old = objects.get(key);
        if ((onlyIf?.etagMatches && onlyIf.etagMatches !== old?.etag) || (onlyIf?.etagDoesNotMatch && old)) return null;
        const item = { key, etag: crypto.randomUUID(), customMetadata };
        const bytes = value instanceof Uint8Array ? value
          : value instanceof ArrayBuffer ? new Uint8Array(value)
          : new Uint8Array(await new Response(value).arrayBuffer());
        if (directory) {
          const temporary = metadataFile(key) + '.' + item.etag + '.tmp';
          await writeFile(blobFile(item), bytes);
          await writeFile(temporary, JSON.stringify(item));
          await rename(temporary, metadataFile(key));
        } else item.bytes = bytes;
        objects.set(key, item);
        if (directory && old) await rm(blobFile(old), { force: true }).catch(() => {});
        return describe(item);
      });
    },
    list({ prefix, limit = 100, cursor = '0' }) {
      const all = [...objects.keys()].filter(key => key.startsWith(prefix)).sort();
      const offset = Number(cursor);
      const next = offset + limit;
      return { objects: all.slice(offset, next).map(key => describe(objects.get(key))), truncated: next < all.length, cursor: String(next) };
    },
    delete(key) {
      return ordered(async () => {
        const old = objects.get(key);
        if (!old) return;
        if (directory) await rm(metadataFile(key), { force: true });
        objects.delete(key);
        if (directory) await rm(blobFile(old), { force: true }).catch(() => {});
      });
    },
  };
}
