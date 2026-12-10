// Страница «Избранное»: сохранённые рецепты пользователя.
(function (ET) {
  'use strict';
  const { html, recipeRow, emptyState, toast, update, matchRecipe, plural } = ET;

  function favoritesView({ state, dict, recipes, refresh }) {
    const items = state.favorites.map(id => recipes.find(r => r.id === id)).filter(Boolean);

    const body = items.length
      ? html`<section class="hero hero--compact"><div><h1>Избранное</h1>
          <p class="lead">${items.length} ${plural(items.length, 'сохранённый рецепт', 'сохранённых рецепта', 'сохранённых рецептов')}</p></div></section>
          <div class="dish-list">${items.map(r =>
            recipeRow(r, state.fridge.length ? matchRecipe(r, state.fridge, dict, { staples: state.filters.staples }) : null, { from: 'favorites', removable: true }))}</div>`
      : emptyState('Здесь пока пусто', 'Нажмите «Сохранить в избранное» на странице рецепта, и он появится здесь.', 'catalog.html', 'Открыть каталог');

    function mount(root) {
      root.addEventListener('click', e => {
        const b = e.target.closest('[data-action="unfav"]');
        if (!b) return;
        update(s => ({ favorites: s.favorites.filter(id => id !== b.dataset.id) }));
        toast('Рецепт убран из избранного');
        refresh();
      });
    }

    return { title: 'Избранное', html: body, mount };
  }

  ET.startPage(favoritesView);
})(window.ET = window.ET || {});
