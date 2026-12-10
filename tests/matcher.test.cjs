// Модульные тесты логики подбора (node --test).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createDictionary, matchRecipe, rankRecipes, scaleQty, formatQty, addToShopping, suggest, normalize } = require('../js/matcher.js');
const data = require('./load-data.cjs')();

const recipes = data.recipes;
const dict = createDictionary(data.products);
const byId = id => recipes.find(r => r.id === id);

test('normalize убирает регистр, «ё» и лишние пробелы', () => {
  assert.equal(normalize('  Зелёный   ЛУК! '), 'зеленый лук');
});

test('синонимы приводятся к названию из справочника', () => {
  assert.equal(dict.canonical('помидоры'), 'Томаты');
  assert.equal(dict.canonical('Яйцо'), 'Яйца');
  assert.equal(dict.canonical('картошка'), 'Картофель');
});

test('совпадение омлета: базовые продукты считаются имеющимися', () => {
  const m = matchRecipe(byId('omlet-feta'), ['яйца', 'помидоры', 'Оливковое масло'], dict);
  assert.equal(m.percent, 80); // 4 из 5: не хватает феты, соль — базовый продукт
  assert.deepEqual(m.missing.map(i => i.name), ['Фета']);
});

test('без базовых продуктов соль тоже считается недостающей', () => {
  const m = matchRecipe(byId('omlet-feta'), ['Яйца', 'Томаты', 'Оливковое масло'], dict, { staples: false });
  assert.equal(m.percent, 60);
});

test('подбор сортирует по совпадению, затем по числу недостающих', () => {
  const list = rankRecipes(recipes, ['Яйца', 'Томаты', 'Оливковое масло', 'Огурцы', 'Лук'], dict);
  assert.equal(list[0].recipe.id, 'salat-ovoshi');
  assert.equal(list[0].percent, 100);
  for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].percent >= list[i].percent);
});

test('исключённый продукт убирает все блюда с ним', () => {
  const list = rankRecipes(recipes, ['Яйца', 'Томаты'], dict, { exclude: ['помидоры'] });
  assert.ok(list.every(m => !m.recipe.ingredients.some(i => i.name === 'Томаты')));
});

test('фильтры времени, категории и питания', () => {
  const list = rankRecipes(recipes, ['Томаты'], dict, { maxMinutes: 15, diet: 'Веганское' });
  assert.deepEqual(list.map(m => m.recipe.id), ['salat-ovoshi']);
});

test('в выдачу не попадают рецепты без продуктов пользователя', () => {
  const list = rankRecipes(recipes, ['Бананы'], dict);
  assert.deepEqual(list.map(m => m.recipe.id), ['banan-oladi']);
});

test('пересчёт порций с округлением по единицам', () => {
  assert.equal(scaleQty({ qty: 4, unit: 'шт.' }, 2, 3).qty, 6);
  assert.equal(scaleQty({ qty: 3, unit: 'шт.' }, 2, 1).qty, 1.5);
  assert.equal(scaleQty({ qty: 60, unit: 'г' }, 2, 5).qty, 150);
  assert.equal(scaleQty({ qty: 0, unit: 'по вкусу' }, 2, 6).qty, 0);
  assert.equal(formatQty({ qty: 1.5, unit: 'шт.' }), '1,5 шт.');
  assert.equal(formatQty({ qty: 0, unit: 'по вкусу' }), 'по вкусу');
});

test('одинаковые продукты в покупках складываются', () => {
  let list = addToShopping([], [{ name: 'Фета', qty: 60, unit: 'г' }], 'Омлет', dict);
  list = addToShopping(list, [{ name: 'фета', qty: 100, unit: 'г' }], 'Греческий салат', dict);
  assert.equal(list.length, 1);
  assert.equal(list[0].qty, 160);
  assert.equal(list[0].group, 'Молочное и яйца');
  assert.deepEqual(list[0].sources, ['Омлет', 'Греческий салат']);
});

test('подсказки ищут по началу слова и синонимам', () => {
  assert.deepEqual(suggest('помид', dict), ['Томаты']);
  assert.ok(suggest('мол', dict).includes('Молоко'));
  assert.deepEqual(suggest('яй', dict, ['Яйца']), []);
});
