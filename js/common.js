// Общие функции всех страниц: безопасные HTML-шаблоны, иконки, уведомления,
// строка рецепта, счётчики в меню и запуск страницы (загрузка каталога и перерисовка).
(function (ET) {
  'use strict';
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ESC[c]);

  /** Шаблонная строка: обычные значения экранируются, вложенные шаблоны и массивы шаблонов вставляются как есть. */
  function html(strings, ...values) {
    const text = strings.reduce((out, s, i) => out + piece(values[i - 1]) + s);
    return new Safe(text);
  }
  const piece = v => (Array.isArray(v) ? v.map(piece).join('') : v instanceof Safe ? v.value : esc(v));
  class Safe {
    constructor(value) { this.value = value; }
    toString() { return this.value; }
  }
  const raw = value => new Safe(value);

  /** Иконка из набора img/icons.svg; цвет обводки берётся из цвета текста. */
  const icon = (name, size = 20) =>
    raw(`<svg class="icon" width="${size}" height="${size}" aria-hidden="true"><use href="img/icons.svg#${name}"/></svg>`);

  let toastTimer;
  function toast(message) {
    const box = document.getElementById('toast');
    box.textContent = message;
    box.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('is-on'), 2600);
  }

  /** Кольцо с процентом совпадения: длина дуги пропорциональна проценту. */
  function ring(percent, size = 56) {
    const r = 22, c = 2 * Math.PI * r;
    const tone = percent === 100 ? 'full' : percent >= 50 ? 'mid' : 'low';
    return raw(`<span class="ring ring--${tone}" style="--s:${size}px" role="img" aria-label="Совпадение ${percent}%">
      <svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="${r}" class="ring__bg"/>
      <circle cx="25" cy="25" r="${r}" class="ring__fg" stroke-dasharray="${(c * percent) / 100} ${c}"/></svg>
      <b>${percent}%</b></span>`);
  }

  const dishImage = recipe => `img/dishes/${recipe.image}.svg`;

  const meta = r => html`<span class="meta">${icon('clock', 16)} ${r.minutes} мин · ${r.category} · ${r.difficulty}</span>`;

  /** Строка рецепта. match — результат подбора (может отсутствовать в каталоге). */
  function recipeRow(recipe, match, { from = 'results', favorite = false, removable = false } = {}) {
    const missing = match?.missing ?? [];
    return html`<article class="dish" data-id="${recipe.id}">
      <img class="dish__img" src="${dishImage(recipe)}" alt="" width="96" height="96" loading="lazy">
      <div class="dish__body">
        <h3 class="dish__title"><a href="recipe.html?id=${recipe.id}&amp;from=${from}">${recipe.title}</a></h3>
        ${meta(recipe)}
        ${match ? html`<p class="dish__need">${missing.length
            ? html`<span class="tag tag--miss">Купить: ${missing.map(i => i.name.toLocaleLowerCase('ru')).join(', ')}</span>`
            : html`<span class="tag tag--have">${icon('check', 14)} Всё есть дома</span>`}</p>` : ''}
      </div>
      <div class="dish__side">
        ${match ? ring(match.percent) : ''}
        ${favorite ? html`<span class="fav-mark" title="В избранном">${icon('heart', 18)}</span>` : ''}
        ${removable ? html`<button class="btn btn--ghost btn--sm" data-action="unfav" data-id="${recipe.id}">${icon('trash', 16)} Убрать</button>` : ''}
      </div>
    </article>`;
  }

  function emptyState(title, text, link, label) {
    return html`<div class="empty"><img class="empty__art" src="img/empty.svg" alt="" width="120" height="120">
      <h2>${title}</h2><p>${text}</p>${link ? html`<a class="btn btn--primary" href="${link}">${label}</a>` : ''}</div>`;
  }

  function plural(n, one, few, many) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }

  // ===== Запуск страницы

  /** Переход на другую страницу сайта. */
  function go(page) {
    location.href = page;
  }

  function updateBadges(state) {
    const set = (name, n) => document.querySelectorAll(`[data-badge="${name}"]`).forEach(b => {
      b.textContent = n;
      b.hidden = n === 0;
    });
    set('fridge', state.fridge.length);
    set('favorites', state.favorites.length);
    set('shopping', state.shopping.filter(r => !r.done).length);
  }

  /** Загружает каталог, отрисовывает страницу и перерисовывает её при каждом вызове refresh. */
  async function startPage(view) {
    const main = document.getElementById('main');
    let data;
    try {
      data = await ET.loadCatalog();
    } catch (error) {
      main.innerHTML = String(html`<div class="empty"><h2>Не удалось загрузить каталог</h2>
        <p>${error.message} Запустите сайт командой npm start и откройте http://localhost:4187/ (см. README.md).</p></div>`);
      return;
    }
    const ctx = {
      recipes: data.recipes,
      dict: ET.createDictionary(data.products),
      params: Object.fromEntries(new URLSearchParams(location.search)),
    };

    function render() {
      // фокус и курсор в поле ввода сохраняются между перерисовками
      const active = document.activeElement;
      const focusId = active && main.contains(active) ? active.id : null;
      const caret = focusId && 'selectionStart' in active ? active.selectionStart : null;

      const page = view({ ...ctx, query: ctx.params, state: ET.getState(), refresh: render });
      // новый контейнер на каждую отрисовку: обработчики прошлой версии удаляются вместе с ней
      const box = document.createElement('div');
      box.className = 'view';
      box.innerHTML = String(page.html);
      main.replaceChildren(box);
      document.title = `${page.title} — ЕстьЧто`;
      page.mount?.(box);

      if (focusId) {
        const el = document.getElementById(focusId);
        if (el) {
          el.focus();
          if (caret !== null && 'setSelectionRange' in el) el.setSelectionRange(caret, caret);
        }
      }
    }

    ET.subscribe(updateBadges);
    updateBadges(ET.getState());
    render();
  }

  Object.assign(ET, { plural, esc, html, raw, icon, toast, ring, dishImage, meta, recipeRow, emptyState, go, startPage });
})(window.ET = window.ET || {});
