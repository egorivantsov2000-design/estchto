// Страница «Покупки»: список по отделам магазина, отметка купленного
// и перенос купленных продуктов обратно в холодильник.
(function (ET) {
  'use strict';
  const { html, icon, emptyState, toast, update, formatQty, addToShopping } = ET;

  const UNITS = ['шт.', 'г', 'кг', 'мл', 'л', 'уп.'];

  function shoppingView({ state, dict, refresh }) {
    const rows = state.shopping;
    const bought = rows.filter(r => r.done).length;
    const groups = dict.groups.map(g => [g, rows.filter(r => r.group === g)]).filter(([, items]) => items.length);

    const body = html`
    <section class="hero hero--compact">
      <div><h1>Список покупок</h1>
        <p class="lead">${rows.length ? `Куплено ${bought} из ${rows.length}` : 'Добавляйте недостающее со страницы рецепта или вручную.'}</p></div>
    </section>
    ${rows.length ? html`<div class="progress progress--big" aria-hidden="true"><span style="width:${(100 * bought) / rows.length}%"></span></div>` : ''}

    <div class="layout-2 layout-2--shop">
      <div>
        ${rows.length ? groups.map(([g, items]) => html`<section class="card shop-group">
          <h2 class="shop-group__title">${g}</h2>
          <ul class="shop-list">${items.map(r => html`<li class="shop-row ${r.done ? 'is-done' : ''}">
            <label class="check"><input type="checkbox" data-toggle="${r.id}" ${r.done ? 'checked' : ''}>
              <span class="check__box" aria-hidden="true">${icon('check', 14)}</span>
              <span class="shop-row__name">${r.name}</span></label>
            <span class="shop-row__qty">${formatQty(r)}</span>
            <span class="shop-row__src">${r.sources.join(', ')}</span>
            <button type="button" class="icon-btn" data-del="${r.id}" aria-label="Удалить: ${r.name}">${icon('close', 16)}</button>
          </li>`)}</ul></section>`)
        : emptyState('Список пуст', 'Откройте рецепт и нажмите «Добавить в покупки».', 'results.html', 'К подборке')}
      </div>

      <aside class="card">
        <h2 class="card__title">Добавить вручную</h2>
        <form class="add-form" id="add-form">
          <label class="field"><span class="field-label">Продукт</span>
            <input class="input input--sm" name="name" required maxlength="40" placeholder="Например, хлеб"></label>
          <div class="field-row">
            <label class="field"><span class="field-label">Количество</span>
              <input class="input input--sm" name="qty" type="number" min="0" step="0.5" value="1"></label>
            <label class="field"><span class="field-label">Единица</span>
              <select class="select" name="unit">${UNITS.map(u => html`<option>${u}</option>`)}</select></label>
          </div>
          <button class="btn btn--outline btn--block">${icon('plus', 18)} Добавить</button>
        </form>
        ${bought ? html`<hr class="sep"><button type="button" class="btn btn--primary btn--block" data-action="to-fridge">
            ${icon('fridge', 18)} Купленное — в холодильник</button>
          <p class="hint">Отмеченные продукты попадут в холодильник и исчезнут из списка.</p>` : ''}
        ${rows.length ? html`<button type="button" class="link-btn link-btn--danger" data-action="clear">Очистить список</button>` : ''}
      </aside>
    </div>`;

    function mount(root) {
      root.addEventListener('change', e => {
        const id = e.target.dataset.toggle;
        if (!id) return;
        update(s => ({ shopping: s.shopping.map(r => (r.id === id ? { ...r, done: e.target.checked } : r)) }));
        refresh();
      });
      root.addEventListener('click', e => {
        const t = e.target.closest('[data-del],[data-action]');
        if (!t) return;
        if (t.dataset.del) update(s => ({ shopping: s.shopping.filter(r => r.id !== t.dataset.del) }));
        else if (t.dataset.action === 'clear') update(() => ({ shopping: [] }));
        else if (t.dataset.action === 'to-fridge') {
          const names = rows.filter(r => r.done).map(r => r.name);
          update(s => ({
            fridge: [...new Set([...s.fridge, ...names])],
            shopping: s.shopping.filter(r => !r.done),
          }));
          toast(`В холодильник: ${names.join(', ').toLocaleLowerCase('ru')}`);
        }
        refresh();
      });
      root.querySelector('#add-form').addEventListener('submit', e => {
        e.preventDefault();
        const data = new FormData(e.target);
        const name = String(data.get('name')).trim();
        if (!name) return;
        const item = { name, qty: Math.max(0, Number(data.get('qty')) || 0), unit: data.get('unit') };
        update(s => ({ shopping: addToShopping(s.shopping, [item], 'вручную', dict) }));
        refresh();
      });
    }

    return { title: 'Покупки', html: body, mount };
  }

  ET.startPage(shoppingView);
})(window.ET = window.ET || {});
