import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { hitungDemurrage } from '../src/laytime.js';

const kasus = JSON.parse(await readFile(new URL('../contoh/kasus.json', import.meta.url), 'utf8'));

for (const k of kasus) {
  test(`kunci jawaban ${k.berkas}`, async () => {
    await access(new URL(`../contoh/${k.berkas}`, import.meta.url));
    const { nor, selesai } = k.sof;
    const norAis = Date.parse(k.ais.tiba) > Date.parse(nor) ? k.ais.tiba : nor;
    const sof = hitungDemurrage({ ...k.kontrak, nor, selesai });
    const ais = hitungDemurrage({ ...k.kontrak, nor: norAis, selesai });
    assert.deepEqual(sof, k.kunci.sof);
    assert.deepEqual(ais, k.kunci.ais);
    assert.equal(sof.denda - ais.denda, k.kunci.selisihDenda);
  });
}
