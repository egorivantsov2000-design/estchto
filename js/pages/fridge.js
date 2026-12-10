// Страница «Холодильник»: ввод имеющихся продуктов, исключений и условий подбора.
(function (ET) {
  'use strict';
  const { html, icon, update, suggest, rankRecipes, go } = ET;

  const POPULAR = ['Яйца', 'Томаты', 'Лук', 'Картофель', 'Молоко', 'Сыр', 'Макароны', 'Рис', 'Куриное филе', 'Морковь'];
  const TIMES = [[0, 'Любое'], [15, 'до 15 мин'], [30, 'до 30 мин'], [45, 'до 45 мин']];
  let query = '';
  let excludeQuery = '';
  let activeOption = -1;

  function fridgeView({ state, dict, recipes, refresh }) {
    const f = state.filters;
    const found = rankRecipes(recipes, state.fridge, dict, { ...f, exclude: state.exclude }).length;
    const options = suggest(query, dict, state.fridge);
    const exOptions = suggest(excludeQuery, dict, state.exclude, 4);
    const categories = [...new Set(recipes.map(r => r.category))];
    const shelves = dict.groups
      .map(g => [g, state.fridge.filter(n => dict.groupOf(n) === g)])
      .filter(([, items]) => items.length);

    const chip = (name, kind) => html`<li class="chip chip--${kind}">${name}
        <button type="button" class="chip__x" data-remove="${kind}" data-name="${name}" aria-label="Убрать: ${name}">${icon('close', 14)}</button></li>`;

    const body = html`
    <section class="hero">
      <div>
        <p class="eyebrow">Шаг 1 из 2</p>
        <h1>Что лежит в холодильнике?</h1>
        <p class="lead">Отметьте продукты — ЕстьЧто покажет блюда, которые можно приготовить, и подскажет, что докупить.</p>
      </div>
    </section>

    <div class="layout-2">
      <section class="card fridge" aria-labelledby="fridge-title">
        <div class="card__head">
          <h2 id="fridge-title">${icon('fridge')} Мой холодильник</h2>
          ${state.fridge.length ? html`<button type="button" class="link-btn" data-action="clear">Очистить</button>` : ''}
        </div>

        <div class="combo">
          <label class="field-label" for="product-input">Добавить продукт</label>
          <div class="input-wrap">
            ${icon('search', 18)}
            <input id="product-input" class="input" type="text" autocomplete="off" placeholder="Например, помидоры"
              value="${query}" role="combobox" aria-expanded="${options.length > 0}" aria-controls="product-list"
              aria-autocomplete="list">
          </div>
          ${options.length ? html`<ul id="product-list" class="combo__list" role="listbox">
            ${options.map((o, i) => html`<li role="option" id="opt-${i}" class="combo__opt${i === activeOption ? ' is-active' : ''}"
               aria-selected="${i === activeOption}" data-add="${o}">${o}<small>${dict.groupOf(o)}</small></li>`)}
          </ul>` : ''}
        </div>

        ${shelves.length ? html`<div class="shelves">
          ${shelves.map(([g, items]) => html`<div class="shelf"><h3 class="shelf__name">${g}</h3>
            <ul class="chips">${items.map(n => chip(n, 'have'))}</ul></div>`)}
        </div>` : html`<p class="hint">Пока пусто. Начните вводить название или выберите из популярных.</p>`}

        <div class="quick">
          <p class="field-label">Часто добавляют</p>
          <div class="chips">${POPULAR.filter(p => !state.fridge.includes(p)).map(p =>
            html`<button type="button" class="chip chip--add" data-add="${p}">${icon('plus', 14)} ${p}</button>`)}</div>
        </div>
      </section>

      <aside class="card filters" aria-labelledby="filters-title">
        <h2 id="filters-title" class="card__title">Условия</h2>

        <fieldset class="field">
          <legend class="field-label">Время приготовления</legend>
          <div class="segmented">${TIMES.map(([v, label]) => html`<button type="button" class="segmented__btn"
            aria-pressed="${f.maxMinutes === v}" data-time="${v}">${label}</button>`)}</div>
        </fieldset>

        <div class="field-row">
          <label class="field"><span class="field-label">Блюдо</span>
            <select class="select" data-filter="category"><option value="">Любое</option>
              ${categories.map(c => html`<option ${f.category === c ? 'selected' : ''}>${c}</option>`)}</select></label>
          <label class="field"><span class="field-label">Сложность</span>
            <select class="select" data-filter="difficulty"><option value="">Любая</option>
              ${['Легко', 'Средне', 'Сложно'].map(c => html`<option ${f.difficulty === c ? 'selected' : ''}>${c}</option>`)}</select></label>
        </div>

        <label class="field"><span class="field-label">Питание</span>
          <select class="select" data-filter="diet"><option value="">Без ограничений</option>
            ${['Вегетарианское', 'Веганское', 'Без глютена'].map(c => html`<option ${f.diet === c ? 'selected' : ''}>${c}</option>`)}</select></label>

        <div class="field combo">
          <label class="field-label" for="exclude-input">Не ем / аллергия</label>
          <input id="exclude-input" class="input input--sm" type="text" autocomplete="off" placeholder="Например, грибы" value="${excludeQuery}">
          ${exOptions.length ? html`<ul class="combo__list" role="listbox">${exOptions.map(o =>
            html`<li role="option" class="combo__opt" data-exclude="${o}">${o}</li>`)}</ul>` : ''}
          ${state.exclude.length ? html`<ul class="chips chips--tight">${state.exclude.map(n => chip(n, 'ban'))}</ul>` : ''}
        </div>

        <label class="switch">
          <input type="checkbox" data-filter="staples" ${f.staples ? 'checked' : ''}>
          <span class="switch__track" aria-hidden="true"></span>
          <span>Соль, сахар и вода всегда есть</span>
        </label>

        <button type="button" class="btn btn--primary btn--block" data-action="search" ${state.fridge.length ? '' : 'disabled'}>
          ${icon('spark')} Показать рецепты <span class="btn__count">${state.fridge.length ? found : 0}</span>
        </button>
        ${state.fridge.length ? '' : html`<p class="hint hint--center">Добавьте хотя бы один продукт</p>`}
      </aside>
    </div>`;

    function addProduct(name) {
      const canonical = dict.canonical(name);
      if (!canonical) return;
      query = '';
      activeOption = -1;
      update(s => ({ fridge: s.fridge.includes(canonical) ? s.fridge : [...s.fridge, canonical] }));
      refresh();
      document.getElementById('product-input')?.focus();
    }

    function mount(root) {
      const input = root.querySelector('#product-input');
      input.addEventListener('input', e => { query = e.target.value; activeOption = -1; refresh(); });
      input.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const n = options.length;
          if (!n) return;
          activeOption = (activeOption + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
          refresh();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const pick = options[activeOption] ?? options[0] ?? query.trim();
          if (pick) addProduct(pick);
        } else if (e.key === 'Escape') {
          query = '';
          refresh();
        }
      });

      const exInput = root.querySelector('#exclude-input');
      exInput.addEventListener('input', e => { excludeQuery = e.target.value; refresh(); });
      exInput.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const pick = exOptions[0] ?? excludeQuery.trim();
        if (pick) addExclude(pick);
      });

      function addExclude(name) {
        const c = dict.canonical(name);
        excludeQuery = '';
        update(s => ({ exclude: s.exclude.includes(c) ? s.exclude : [...s.exclude, c] }));
        refresh();
        document.getElementById('exclude-input')?.focus();
      }

      root.addEventListener('click', e => {
        const t = e.target.closest('[data-add],[data-remove],[data-time],[data-action],[data-exclude]');
        if (!t) return;
        if (t.dataset.add) addProduct(t.dataset.add);
        else if (t.dataset.exclude) addExclude(t.dataset.exclude);
        else if (t.dataset.remove) {
          const key = t.dataset.remove === 'have' ? 'fridge' : 'exclude';
          update(s => ({ [key]: s[key].filter(n => n !== t.dataset.name) }));
          refresh();
        } else if (t.dataset.time) {
          update(s => ({ filters: { ...s.filters, maxMinutes: Number(t.dataset.time) } }));
          refresh();
        } else if (t.dataset.action === 'clear') {
          update(() => ({ fridge: [] }));
          refresh();
        } else if (t.dataset.action === 'search') go('results.html');
      });

      root.querySelectorAll('[data-filter]').forEach(el =>
        el.addEventListener('change', () => {
          const value = el.type === 'checkbox' ? el.checked : el.value;
          update(s => ({ filters: { ...s.filters, [el.dataset.filter]: value } }));
          refresh();
        }));
    }

    return { title: 'Холодильник', html: body, mount };
  }

  ET.startPage(fridgeView);
})(window.ET = window.ET || {});
