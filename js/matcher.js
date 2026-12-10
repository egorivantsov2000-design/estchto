// Логика подбора рецептов. Модуль не обращается к странице,
// поэтому одинаково работает в браузере и в тестах Node.js.
(function (ET) {
  'use strict';
  /** Приводит название продукта к виду для сравнения. */
  function normalize(text) {
    return String(text)
      .toLocaleLowerCase('ru')
      .replaceAll('ё', 'е')
      .replace(/[^a-zа-я0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Создаёт справочник: по любому написанию находит каноническое название.
   * Например, «помидоры» → «Томаты», «Яйцо» → «Яйца».
   */
  function createDictionary(products) {
    const byKey = new Map();
    for (const name of Object.keys(products.products)) byKey.set(normalize(name), name);
    for (const [alias, name] of Object.entries(products.aliases ?? {})) byKey.set(normalize(alias), name);
    return {
      canonical(text) {
        const key = normalize(text);
        return byKey.get(key) ?? capitalize(key);
      },
      groupOf(name) {
        return products.products[name] ?? 'Прочее';
      },
      names: Object.keys(products.products),
      aliases: products.aliases ?? {},
      groups: products.groups,
      staples: products.staples ?? [],
    };
  }

  const capitalize = s => (s ? s[0].toLocaleUpperCase('ru') + s.slice(1) : s);

  /**
   * Сравнивает состав рецепта с холодильником.
   * Базовые продукты (соль, вода, сахар) считаются имеющимися, если включён флаг staples.
   * Возвращает списки «есть» и «нет» и процент совпадения.
   */
  function matchRecipe(recipe, fridge, dict, { staples = true } = {}) {
    const owned = new Set(fridge.map(name => normalize(dict.canonical(name))));
    if (staples) dict.staples.forEach(s => owned.add(normalize(s)));
    const have = [];
    const missing = [];
    for (const item of recipe.ingredients) {
      (owned.has(normalize(dict.canonical(item.name))) ? have : missing).push(item);
    }
    const percent = Math.round((100 * have.length) / recipe.ingredients.length);
    return { have, missing, percent };
  }

  /** Проверяет, проходит ли рецепт фильтры пользователя. */
  function passesFilters(recipe, filters, dict) {
    const f = { maxMinutes: 0, category: '', difficulty: '', diet: '', exclude: [], ...filters };
    if (f.maxMinutes && recipe.minutes > f.maxMinutes) return false;
    if (f.category && recipe.category !== f.category) return false;
    if (f.difficulty && recipe.difficulty !== f.difficulty) return false;
    if (f.diet && !recipe.diets.includes(f.diet)) return false;
    const banned = new Set(f.exclude.map(n => normalize(dict.canonical(n))));
    return !recipe.ingredients.some(i => banned.has(normalize(dict.canonical(i.name))));
  }

  /**
   * Подбор: фильтрует каталог, считает совпадение и сортирует.
   * В выдачу попадают рецепты, где из холодильника используется хотя бы один продукт.
   */
  function rankRecipes(recipes, fridge, dict, filters = {}, sort = 'match') {
    const fridgeKeys = new Set(fridge.map(n => normalize(dict.canonical(n))));
    return recipes
      .filter(r => passesFilters(r, filters, dict))
      .map(r => ({ recipe: r, ...matchRecipe(r, fridge, dict, { staples: filters.staples !== false }) }))
      .filter(m => m.recipe.ingredients.some(i => fridgeKeys.has(normalize(dict.canonical(i.name)))))
      .sort((a, b) =>
        sort === 'time'
          ? a.recipe.minutes - b.recipe.minutes || b.percent - a.percent
          : b.percent - a.percent || a.missing.length - b.missing.length || a.recipe.minutes - b.recipe.minutes,
      );
  }

  /** Шаг округления зависит от единицы: яйца — до половины, граммы — до 5 г. */
  function roundFor(unit, value) {
    if (unit === 'г' || unit === 'мл') return value >= 50 ? Math.round(value / 5) * 5 : Math.round(value);
    if (unit === 'шт.' || unit === 'зуб.' || unit === 'ст. л.' || unit === 'ч. л.') return Math.max(0.5, Math.round(value * 2) / 2);
    return Math.round(value * 100) / 100;
  }

  /** Пересчитывает количество с базового числа порций на выбранное. */
  function scaleQty(item, base, servings) {
    if (!item.qty) return { ...item };
    return { ...item, qty: roundFor(item.unit, (item.qty * servings) / base) };
  }

  /** Форматирует количество по-русски: 1,5 шт.; «по вкусу» без числа. */
  function formatQty({ qty, unit }) {
    if (!qty) return unit;
    const n = Number.isInteger(qty) ? String(qty) : String(qty).replace('.', ',');
    return `${n} ${unit}`;
  }

  /**
   * Добавляет продукты в список покупок. Одинаковые продукты с одинаковой единицей
   * объединяются в одну строку, количества складываются, а рецепты запоминаются.
   */
  function addToShopping(list, items, recipeTitle, dict) {
    const next = list.map(row => ({ ...row, sources: [...row.sources] }));
    for (const item of items) {
      const name = dict.canonical(item.name);
      const row = next.find(r => r.name === name && r.unit === item.unit && !r.done);
      if (row) {
        row.qty = Math.round((row.qty + (item.qty || 0)) * 100) / 100;
        if (!row.sources.includes(recipeTitle)) row.sources.push(recipeTitle);
      } else {
        next.push({ id: cryptoId(), name, qty: item.qty || 0, unit: item.unit, group: dict.groupOf(name), sources: [recipeTitle], done: false });
      }
    }
    return next;
  }

  let counter = 0;
  const cryptoId = () => `p${Date.now().toString(36)}${(counter++).toString(36)}`;

  /** Подсказки для поля ввода: начало слова совпадает с введённым текстом. */
  function suggest(query, dict, exclude = [], limit = 6) {
    const q = normalize(query);
    if (!q) return [];
    const taken = new Set(exclude.map(n => normalize(n)));
    const hits = new Set();
    const starts = text => normalize(text).split(' ').some(w => w.startsWith(q)) || normalize(text).startsWith(q);
    for (const n of dict.names) if (starts(n)) hits.add(n);
    for (const [alias, n] of Object.entries(dict.aliases)) if (starts(alias)) hits.add(n);
    return [...hits].filter(n => !taken.has(normalize(n))).slice(0, limit);
  }

  Object.assign(ET, { normalize, createDictionary, matchRecipe, passesFilters, rankRecipes, scaleQty, formatQty, addToShopping, suggest });
})(typeof window !== 'undefined' ? (window.ET = window.ET || {}) : module.exports);
