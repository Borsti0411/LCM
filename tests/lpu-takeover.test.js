import './setup.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { isStillNamedLike, takeOver, withoutTakeover } = await import('../js/data/lpu-takeover.js');
const { suggestBrands, suggestModels } = await import('../js/data/suggestions.js');

const blue = { id: 'aaaaaaaa', brand: 'ABUS', model: 'Plus', version: '', belt: 'blue', danPoints: 1, mechanism: 'disc_detainer' };
const red = { id: 'bbbbbbbb', brand: 'Evva', model: '3KS', version: 'Old', belt: 'red', danPoints: 10, mechanism: 'slider' };
const empty = { belt: 'none', danPoints: '', mechanism: '', lpuUrl: '' };

test('empty fields are filled in', () => {
  const { values, keptTexts } = takeOver(empty, undefined, red);
  assert.deepEqual(values, { belt: 'red', danPoints: '10', mechanism: 'slider', lpuUrl: 'https://lpubelts.com/locks/bbbbbbbb.html' });
  assert.deepEqual(keptTexts, []);
});

test('own entries stay, the values of the previous lock do not', () => {
  const first = takeOver(empty, undefined, blue);
  const { values, keptTexts } = takeOver({ ...first.values, belt: 'green' }, first.filledIn, red);
  assert.equal(values.belt, 'green');
  assert.equal(values.danPoints, ''); // Neither the point of the first lock nor those of a red belt
  assert.equal(values.mechanism, 'slider');
  assert.deepEqual(keptTexts, ['Red belt']);
});

test('taking over can be undone', () => {
  const { values, filledIn } = takeOver(empty, undefined, blue);
  assert.deepEqual(withoutTakeover(values, filledIn), empty);
  assert.equal(withoutTakeover({ ...values, mechanism: 'wafer' }, filledIn).mechanism, 'wafer');
});

test('additions to the name are fine, another name is not', () => {
  assert.equal(isStillNamedLike(red, 'EVVA', '3KS (brass)'), true);
  assert.equal(isStillNamedLike(red, 'Evva', 'Airkey'), false);
  assert.equal(isStillNamedLike(red, 'ABUS', '3KS'), false);
});

test('own entries are suggested first', () => {
  const own = [{ brand: 'Evva', model: 'MCS' }, { brand: 'Abloy', model: 'Protec' }];
  assert.deepEqual(suggestBrands('a', own, [blue, red]).map(({ text }) => text), ['Abloy', 'ABUS', 'Evva']);
  assert.deepEqual(suggestModels('Evva', '', own, [blue, red]).map(({ text }) => text), ['MCS', '3KS']);
  assert.deepEqual(suggestModels('', '3ks evva', own, [blue, red]).map(({ text }) => text), ['Evva 3KS']);
  assert.deepEqual(suggestModels('Evva', 'old', own, [blue, red]).map(({ text }) => text), ['3KS']);
});

test('LPU entries that only name a brand are offered for every model of it', () => {
  const general = { ...blue, id: 'cccccccc', brand: 'Citadel', model: '', version: 'padlock' };
  const exact = { ...red, brand: 'Citadel', model: 'N', version: '' };
  const models = (brand, model) => suggestModels(brand, model, [], [general, exact]);

  const [option] = models('Citadel', 'CB 40');
  assert.equal(option.text, 'Citadel, no model given');
  assert.equal(option.model, 'CB 40'); // What was typed stays
  assert.equal(isStillNamedLike(option.lpuLock, 'Citadel', 'CB 40'), true);

  assert.deepEqual(models('Citadel', '').map(({ text }) => text), ['N', 'Citadel, no model given']);
  assert.equal(models('', 'citadel padlock')[0].model, ''); // The typed text was the brand
  assert.deepEqual(models('ABUS', 'x'), []);
});
