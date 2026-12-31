import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/api/client.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source.replace('import.meta.env.VITE_API_URL', "''"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { api } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);

test('unwraps successful API envelopes, including omitted or null data', async () => {
  globalThis.localStorage = { getItem: () => null };
  for (const [body, expected] of [
    [{ success: true, message: 'OK' }, null],
    [{ success: true, data: null }, null],
    [{ success: true, data: { id: '123' } }, { id: '123' }],
    [{ success: true, data: [] }, []],
  ]) {
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => body });
    assert.deepEqual(await api.get('/test'), expected);
  }
});
