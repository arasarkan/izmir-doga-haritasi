'use strict';
// Yerel geliştirme için dosya tabanlı depo. Netlify'daki Blobs deposuyla aynı arayüz.
const fs = require('fs');
const path = require('path');

module.exports = function fileStore(dir) {
  const jsonPath = key => path.join(dir, key + '.json');
  const filePath = key => path.join(dir, 'files', key);
  let queue = Promise.resolve();

  async function get(key) {
    try { return JSON.parse(await fs.promises.readFile(jsonPath(key), 'utf8')); } catch { return null; }
  }
  async function set(key, value) {
    const file = jsonPath(key);
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.writeFile(file + '.tmp', JSON.stringify(value));
    await fs.promises.rename(file + '.tmp', file);
  }

  return {
    get,
    set,
    async del(key) { await fs.promises.rm(jsonPath(key), { force: true }); },
    // Tek süreç olduğu için yazmaları sıraya koymak yeterli.
    update(key, fallback, fn) {
      const run = queue.then(async () => {
        const current = (await get(key)) ?? structuredClone(fallback);
        const next = fn(current) ?? current;
        await set(key, next);
        return next;
      });
      queue = run.catch(() => {});
      return run;
    },
    add(key, value) {
      const run = queue.then(async () => {
        if (await get(key) !== null) return false;
        await set(key, value);
        return true;
      });
      queue = run.catch(() => {});
      return run;
    },
    async list(prefix) {
      const base = path.join(dir, prefix);
      try {
        return (await fs.promises.readdir(base)).filter(f => f.endsWith('.json')).map(f => prefix + f.slice(0, -5));
      } catch { return []; }
    },
    async getFile(key) {
      try { return await fs.promises.readFile(filePath(key)); } catch { return null; }
    },
    async putFile(key, buf) {
      await fs.promises.mkdir(path.dirname(filePath(key)), { recursive: true });
      await fs.promises.writeFile(filePath(key), buf);
    },
    async delFile(key) { await fs.promises.rm(filePath(key), { force: true }); },
  };
};
