import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';

test('Pages bestiary loader decompresses the packaged data', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'relic-bestiary-'));
  try {
    const data = { monster: [{ name: 'Test creature' }], legendaryGroup: [] };
    await writeFile(join(dir, 'dnd-bestiary.json'), JSON.stringify(data));
    execFileSync(process.execPath, ['scripts/compress-pages-bestiary.mjs', dir]);
    const compressed = await readFile(join(dir, 'dnd-bestiary.json.gz'));
    const script = await readFile(join(dir, 'dnd-bestiary.js'), 'utf8');
    const window = {};
    runInNewContext(script, { window, Response, DecompressionStream, fetch: async () => new Response(compressed) });
    await window.dndBestiaryReady;
    assert.deepEqual(JSON.parse(JSON.stringify(window.dndBestiaryData)), data);
    await assert.rejects(readFile(join(dir, 'dnd-bestiary.json')), { code: 'ENOENT' });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
