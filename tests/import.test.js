import { serverAnswers } from './setup.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { parseCsv, toCsv } = await import('../js/data/csv.js');
const { locksToCsv } = await import('../js/data/export.js');
const { readImportFile, selectNewItems } = await import('../js/data/import.js');

const readText = (text) => readImportFile(new Blob([text]));

test('a CSV file can be read back unchanged', () => {
  const rows = [['a', 'b'], ['semi;colon', 'line\nbreak'], ['"quoted"', '']];
  assert.deepEqual(parseCsv(toCsv(rows)), rows);
});

test('files with commas or tabs work as well', () => {
  assert.deepEqual(parseCsv('a,b\n1,2\n'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('a\tb\r\n1\t2'), [['a', 'b'], ['1', '2']]);
});

test('a German CSV is understood while the page is English', async () => {
  const { locks } = await readText(
    'Inventarnummer;Marke;Gürtel;Mechanismus;Mastering (Pin:Wafer);Gepickt;Kaufpreis (€);Gekauft am;Bestand\n' +
      '12a;ABUS;Schwarz 1;Stiftzylinder;4:1;Ja;12,50;31.12.2026;In der Sammlung\n',
  );
  const [lock] = locks;
  assert.equal(lock.inventoryNumber, '#12a');
  assert.equal(lock.belt, 'black_1');
  assert.equal(lock.mechanism, 'pin_tumbler');
  assert.equal(lock.mastering, '4:1');
  assert.equal(lock.picked, true);
  assert.equal(lock.purchasePrice, 12.5);
  assert.equal(lock.purchaseDate, '2026-12-31');
  assert.equal(lock.ownership, '');
  assert.equal(lock.notes, '');
});

test('values that do not fit are kept as a note', async () => {
  const { locks } = await readText('Brand;Belt;Dan points\nABUS;Pink;many\n');
  assert.equal(locks[0].belt, 'none');
  assert.equal(locks[0].danPoints, null);
  assert.equal(locks[0].notes, 'Belt: Pink\nDan points: many');
});

test('files saved by old versions of Excel keep their umlauts', async () => {
  const windows1252 = Uint8Array.from('Marke\nD\u00fcrr', (char) => char.charCodeAt(0));
  const { locks } = await readImportFile(new Blob([windows1252]));
  assert.equal(locks[0].brand, 'Dürr');
});

test('a backup keeps images, preview and tools', async () => {
  const crop = { image: 'a.jpg', rotation: 1, x: 0.5, y: 0.5, scale: 1 };
  const { locks, tools } = await readText(
    JSON.stringify({
      locks: [{ inventoryNumber: '#1', images: ['a.jpg'], thumbnail: 'b.jpg', crop }],
      tools: [{ name: 'Hook', type: 'pick' }],
    }),
  );
  assert.deepEqual([locks[0].images, locks[0].thumbnail, locks[0].crop], [['a.jpg'], 'b.jpg', crop]);
  assert.deepEqual([tools[0].kind, tools[0].type], ['tool', 'pick']);
});

test('a declined LPU proposal and the date of creation survive a restore', async () => {
  const lock = { inventoryNumber: '#1', lpuAccepted: 'aaaaaaaa|red|10', createdAt: 5 };
  const { locks } = await readText(JSON.stringify({ locks: [lock] }));
  assert.deepEqual([locks[0].lpuAccepted, locks[0].createdAt], ['aaaaaaaa|red|10', 5]);
});

test('"no" is understood in every language', async () => {
  const { locks } = await readText('Brand;Mastering\nABUS;Nein\n');
  assert.deepEqual([locks[0].mastering, locks[0].notes], ['', '']);
});

test('backups of version 1 are converted by the server', async () => {
  serverAnswers['convert-legacy-backup'] = { locks: [{ inventoryNumber: '#1', belt: 'white' }], tools: [] };
  assert.equal((await readText('{"schloesser":[{"inv":"#1"}]}')).locks[0].belt, 'white');
});

test('a file without known columns is rejected', () => assert.rejects(readText('hello;you\n1;2')));

test('an exported collection can be imported again without losses', async () => {
  const lock = {
    inventoryNumber: '#012a', brand: 'ABUS', model: '55/40; "old"', description: 'two\nlines', mechanism: 'pin_tumbler',
    housing: 'euro_double_cut', elements: '6+6', mastering: '4:1', guttable: true, condition: 'new_inspected', keyCount: 0,
    keyCard: false, purchasePrice: 12.5, purchaseDate: '2026-01-02', ownership: 'given_away', removedDate: '2026-02-03',
    salePrice: null, forSale: false, belt: 'black_1', danPoints: 18, lpuUrl: 'https://lpubelts.com/locks/aaaaaaaa.html',
    inspected: true, picked: false, lockLabelled: true, keysLabelled: false, photosTaken: true, videoRecorded: false,
    images: [], videoUrl: '', todo: '', notes: 'x',
  };
  const { locks } = await readText(locksToCsv([lock]));
  assert.deepEqual(locks, [lock]);
});

test('imported locks follow the same rules as the form', async () => {
  const { locks } = await readText('Brand;Ownership;For sale;Video link\nABUS;Sold;Yes;example.org\n');
  assert.deepEqual([locks[0].forSale, locks[0].videoUrl], [false, 'https://example.org']);
});

test('existing entries are skipped, missing numbers are assigned', () => {
  const existing = { locks: [{ inventoryNumber: '#001' }], tools: [{ kind: 'tool', name: 'Hook' }] };
  const imported = {
    locks: [{ inventoryNumber: '#001' }, { inventoryNumber: '#005' }, { inventoryNumber: '' }, { inventoryNumber: '' }],
    tools: [{ kind: 'tool', name: 'hook', purchaseDate: '' }, { kind: 'tool', name: 'Diamond', purchaseDate: '' }],
  };
  const { locks, tools, skippedCount } = selectNewItems(imported, existing);
  assert.deepEqual(locks.map((lock) => lock.inventoryNumber), ['#005', '#006', '#007']);
  assert.deepEqual(tools.map((tool) => tool.name), ['Diamond']);
  assert.equal(skippedCount, 1);
});
