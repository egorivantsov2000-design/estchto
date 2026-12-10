// Каталог рецептов и справочник продуктов: загрузка из data/*.json.
// Файлы читаются через fetch, поэтому сайт открывается с локального сервера (npm start),
// а не двойным щелчком по index.html.
(function (ET) {
  'use strict';
  let cache = null;

  async function readJson(file) {
    let response;
    try {
      response = await fetch(file);
    } catch {
      throw new Error(`Не удалось прочитать ${file}.`);
    }
    if (!response.ok) throw new Error(`Файл ${file} не найден (код ${response.status}).`);
    return response.json();
  }

  /** Загружает каталог один раз за открытие страницы: { recipes, products }. */
  function loadCatalog() {
    cache ??= Promise.all([readJson('data/recipes.json'), readJson('data/products.json')])
      .then(([recipes, products]) => ({ recipes, products }));
    return cache;
  }

  Object.assign(ET, { loadCatalog });
})(window.ET = window.ET || {});
