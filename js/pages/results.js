// Страница «Подборка»: рецепты, разложенные по готовности к приготовлению.
(function (ET) {
  'use strict';
  const { html, icon, recipeRow, emptyState, update, rankRecipes, plural } = ET;

  function resultsView({ state, dict, recipes, refresh }) {
    if (!state.fridge.length) {
      return {
        title: 'Подборка',
        html: emptyState('Холодильник пуст', 'Сначала отметьте продукты, которые есть дома.', 'index.html', 'Открыть холодильник'),
      };
    }

    const list = rankRecipes(recipes, state.fridge, dict, { ...state.filters, exclude: state.exclude }, state.sort);
    const ready = list.filter(m => m.missing.length === 0);
    const almost = list.filter(m => m.missing.length > 0 && m.missing.length <= 2);
    const rest = list.filter(m => m.missing.length > 2);
    const fav = new Set(state.favorites);

    const group = (title, note, items) => items.length
      ? html`<section class="group"><header class="group__head"><h2>${title} <span class="count">${items.length}</span></h2><p>${note}</p></header>
          <div class="dish-list">${items.map(m => recipeRow(m.recipe, m, { favorite: fav.has(m.recipe.id) }))}</div></section>`
      : '';

    const activeFilters = [
      state.filters.maxMinutes && `до ${state.filters.maxMinutes} мин`,
      state.filters.category, state.filters.difficulty, state.filters.diet,
      ...state.exclude.map(n => `без: ${n.toLocaleLowerCase('ru')}`),
    ].filter(Boolean);

    const body = html`
    <section class="hero hero--compact">
      <div>
        <p class="eyebrow">Шаг 2 из 2</p>
        <h1>Подборка: ${list.length} ${plural(list.length, 'рецепт', 'рецепта', 'рецептов')}</h1>
        <p class="lead">Из продуктов: ${state.fridge.join(', ').toLocaleLowerCase('ru')}.
          <a href="index.html">Изменить</a></p>
      </div>
      <div class="sort" role="group" aria-label="Сортировка">
        <button type="button" class="segmented__btn" data-sort="match" aria-pressed="${state.sort === 'match'}">По совпадению</button>
        <button type="button" class="segmented__btn" data-sort="time" aria-pressed="${state.sort === 'time'}">${icon('clock', 16)} Быстрее</button>
      </div>
    </section>
    ${activeFilters.length ? html`<p class="filters-line">Условия: ${activeFilters.map(t => html`<span class="tag">${t}</span>`)}</p>` : ''}

    ${list.length
      ? html`${group('Можно готовить сейчас', 'Все ингредиенты уже есть дома.', ready)}
             ${group('Почти всё есть', 'Не хватает одного-двух продуктов.', almost)}
             ${group('Придётся сходить в магазин', 'Используется часть ваших продуктов.', rest)}`
      : emptyState('Ничего не нашлось', 'Ни один рецепт не прошёл условия. Ослабьте фильтры или добавьте продукты.', 'index.html', 'Изменить условия')}`;

    function mount(root) {
      root.addEventListener('click', e => {
        const b = e.target.closest('[data-sort]');
        if (!b) return;
        update(() => ({ sort: b.dataset.sort }));
        refresh();
      });
    }

    return { title: 'Подборка', html: body, mount };
  }


  ET.startPage(resultsView);
})(window.ET = window.ET || {});
