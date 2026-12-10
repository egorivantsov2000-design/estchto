// Проверка каталога: запускается после каждой правки data/recipes.json.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateRecipe } = require('./validate-catalog.cjs');
const { createDictionary } = require('../js/matcher.js');
const data = require('./load-data.cjs')();

test('все рецепты каталога заполнены корректно', () => {
  for (const r of data.recipes) assert.deepEqual(validateRecipe(r, data.recipes.filter(x => x !== r)), [], r.id);
});

test('каждый ингредиент есть в справочнике продуктов', () => {
  const dict = createDictionary(data.products);
  for (const r of data.recipes)
    for (const i of r.ingredients) assert.ok(dict.names.includes(i.name), `${r.id}: «${i.name}» нет в products.json`);
});

test('ноль порций и пустой шаг отклоняются', () => {
  const bad = { ...structuredClone(data.recipes[0]), id: 'test-bad', servings: 0, steps: [''] };
  const errors = validateRecipe(bad, data.recipes);
  assert.ok(errors.some(e => e.startsWith('Порции')));
  assert.ok(errors.some(e => e.startsWith('Шаг 1')));
});

test('повторяющийся идентификатор отклоняется', () => {
  assert.ok(validateRecipe(data.recipes[0], data.recipes).some(e => e.includes('уже есть')));
});
