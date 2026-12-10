// Страница рецепта: пересчёт порций, отметка имеющихся продуктов,
// перенос недостающего в покупки и пошаговый режим готовки.
(function (ET) {
  'use strict';
  const { html, icon, ring, dishImage, emptyState, toast, update, matchRecipe, scaleQty, formatQty, addToShopping } = ET;

  const doneSteps = new Map(); // id рецепта → множество выполненных шагов (в пределах сеанса)
  const BACK = { results: ['results.html', 'К подборке'], catalog: ['catalog.html', 'В каталог'], favorites: ['favorites.html', 'В избранное'] };

  function recipeView({ state, dict, recipes, params, query, refresh }) {
    const recipe = recipes.find(r => r.id === params.id);
    if (!recipe) {
      return { title: 'Рецепт не найден', html: emptyState('Рецепт не найден', 'Возможно, его удалили из каталога.', 'catalog.html', 'Открыть каталог') };
    }

    const servings = state.servings[recipe.id] ?? recipe.servings;
    const m = matchRecipe(recipe, state.fridge, dict, { staples: state.filters.staples });
    const missingNames = new Set(m.missing.map(i => i.name));
    const isFav = state.favorites.includes(recipe.id);
    const steps = doneSteps.get(recipe.id) ?? new Set();
    const [backHref, backLabel] = BACK[query.from] ?? BACK.results;
    const scaledMissing = m.missing.map(i => scaleQty(i, recipe.servings, servings));

    const body = html`
    <a class="back" href="${backHref}">${icon('back', 18)} ${backLabel}</a>

    <section class="recipe-hero">
      <div class="recipe-hero__text">
        <p class="eyebrow">${recipe.category}</p>
        <h1>${recipe.title}</h1>
        <ul class="facts">
          <li>${icon('clock', 18)} <b>${recipe.minutes}</b> мин</li>
          <li><b>${recipe.difficulty}</b></li>
          <li><b>${recipe.kcal}</b> ккал/порция</li>
        </ul>
        ${recipe.diets.length ? html`<p class="diets">${recipe.diets.map(d => html`<span class="tag tag--soft">${d}</span>`)}</p>` : ''}
        <button type="button" class="btn ${isFav ? 'btn--fav-on' : 'btn--outline'}" data-action="fav" aria-pressed="${isFav}">
          ${icon('heart', 18)} ${isFav ? 'В избранном' : 'Сохранить в избранное'}</button>
      </div>
      <div class="recipe-hero__art"><img src="${dishImage(recipe)}" alt="" width="260" height="260">
        ${state.fridge.length ? html`<div class="recipe-hero__ring">${ring(m.percent, 76)}</div>` : ''}</div>
    </section>

    <div class="layout-recipe">
      <section class="card" aria-labelledby="ing-title">
        <div class="card__head">
          <h2 id="ing-title">Ингредиенты</h2>
          <div class="stepper" role="group" aria-label="Количество порций">
            <button type="button" class="stepper__btn" data-step="-1" aria-label="Уменьшить порции" ${servings <= 1 ? 'disabled' : ''}>${icon('minus', 16)}</button>
            <output class="stepper__value" id="servings" aria-live="polite">${servings} ${porc(servings)}</output>
            <button type="button" class="stepper__btn" data-step="1" aria-label="Увеличить порции" ${servings >= 12 ? 'disabled' : ''}>${icon('plus', 16)}</button>
          </div>
        </div>
        <ul class="ing-list">
          ${recipe.ingredients.map(item => {
            const miss = state.fridge.length && missingNames.has(item.name);
            return html`<li class="ing ${miss ? 'ing--miss' : state.fridge.length ? 'ing--have' : ''}">
              <span class="ing__mark" aria-hidden="true">${state.fridge.length ? icon(miss ? 'plus' : 'check', 14) : ''}</span>
              <span class="ing__name">${item.name}${state.fridge.length ? html`<span class="sr-only">${miss ? ' — нет дома' : ' — есть дома'}</span>` : ''}</span>
              <span class="ing__qty">${formatQty(scaleQty(item, recipe.servings, servings))}</span></li>`;
          })}
        </ul>
        ${state.fridge.length
          ? m.missing.length
            ? html`<div class="buy-box"><p><b>Не хватает ${m.missing.length}:</b> ${m.missing.map(i => i.name.toLocaleLowerCase('ru')).join(', ')}</p>
                <button type="button" class="btn btn--primary btn--block" data-action="buy" ${scaledMissing.length ? '' : 'disabled'}>${icon('cart', 18)} Добавить в покупки</button></div>`
            : html`<p class="ok-box">${icon('check', 18)} Все продукты есть дома — можно готовить!</p>`
          : html`<p class="hint">Отметьте продукты в <a href="index.html">холодильнике</a>, чтобы увидеть, чего не хватает.</p>`}
      </section>

      <section class="card" aria-labelledby="steps-title">
        <div class="card__head">
          <h2 id="steps-title">Приготовление</h2>
          <span class="progress-label">Готово ${steps.size} из ${recipe.steps.length}</span>
        </div>
        <div class="progress" aria-hidden="true"><span style="width:${(100 * steps.size) / recipe.steps.length}%"></span></div>
        <ol class="steps">
          ${recipe.steps.map((s, i) => html`<li class="step ${steps.has(i) ? 'is-done' : ''}">
            <label><input type="checkbox" data-done="${i}" ${steps.has(i) ? 'checked' : ''}>
            <span class="step__num">${i + 1}</span><span class="step__text">${s}</span></label></li>`)}
        </ol>
      </section>
    </div>`;

    function mount(root) {
      root.addEventListener('click', e => {
        const t = e.target.closest('[data-step],[data-action]');
        if (!t) return;
        if (t.dataset.step) {
          const next = Math.min(12, Math.max(1, servings + Number(t.dataset.step)));
          update(s => ({ servings: { ...s.servings, [recipe.id]: next } }));
          refresh();
        } else if (t.dataset.action === 'fav') {
          update(s => ({ favorites: isFav ? s.favorites.filter(id => id !== recipe.id) : [...s.favorites, recipe.id] }));
          toast(isFav ? 'Рецепт убран из избранного' : 'Рецепт сохранён в избранное');
          refresh();
        } else if (t.dataset.action === 'buy') {
          update(s => ({ shopping: addToShopping(s.shopping, scaledMissing, recipe.title, dict) }));
          toast(`В покупки добавлено: ${scaledMissing.length}`);
          refresh();
        }
      });
      root.addEventListener('change', e => {
        if (!e.target.matches('[data-done]')) return;
        const i = Number(e.target.dataset.done);
        const set = new Set(steps);
        e.target.checked ? set.add(i) : set.delete(i);
        doneSteps.set(recipe.id, set);
        refresh();
      });
    }

    return { title: recipe.title, html: body, mount };
  }

  const porc = n => (n % 10 === 1 && n % 100 !== 11 ? 'порция' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'порции' : 'порций');

  ET.startPage(recipeView);
})(window.ET = window.ET || {});
