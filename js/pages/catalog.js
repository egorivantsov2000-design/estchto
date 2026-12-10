// Страница «Каталог»: все рецепты с поиском по названию и вкладками категорий.
(function (ET) {
  'use strict';
  const { html, icon, recipeRow, emptyState, matchRecipe, normalize } = ET;

  let text = '';
  let tab = '';

  function catalogView({ state, dict, recipes, refresh }) {
    const tabs = ['', ...new Set(recipes.map(r => r.category))];
    const q = normalize(text);
    const items = recipes.filter(r => (!tab || r.category === tab) && (!q || normalize(r.title).includes(q)));
    const fav = new Set(state.favorites);

    const body = html`
    <section class="hero hero--compact">
      <div><h1>Каталог рецептов</h1><p class="lead">${recipes.length} блюд — от завтраков до десертов.</p></div>
      <div class="input-wrap input-wrap--narrow">${icon('search', 18)}
        <input id="catalog-search" class="input" type="search" placeholder="Найти по названию" value="${text}" aria-label="Поиск по названию"></div>
    </section>
    <nav class="tabs" aria-label="Категории">
      ${tabs.map(t => html`<button type="button" class="tabs__btn" data-tab="${t}" aria-pressed="${tab === t}">${t || 'Все'}</button>`)}
    </nav>
    ${items.length
      ? html`<div class="dish-list dish-list--grid">${items.map(r =>
          recipeRow(r, state.fridge.length ? matchRecipe(r, state.fridge, dict, { staples: state.filters.staples }) : null, { from: 'catalog', favorite: fav.has(r.id) }))}</div>`
      : emptyState('Ничего не найдено', 'Попробуйте другое название или категорию.')}`;

    function mount(root) {
      root.querySelector('#catalog-search').addEventListener('input', e => { text = e.target.value; refresh(); });
      root.addEventListener('click', e => {
        const b = e.target.closest('[data-tab]');
        if (!b) return;
        tab = b.dataset.tab;
        refresh();
      });
    }

    return { title: 'Каталог', html: body, mount };
  }

  ET.startPage(catalogView);
})(window.ET = window.ET || {});
