// Хранилище состояния пользователя. Данные записываются в localStorage
// под одним ключом и переживают перезагрузку страницы.
(function (ET) {
  'use strict';
  const KEY = 'estchto:v1';

  const initial = () => ({
    fridge: [],
    exclude: [],
    filters: { maxMinutes: 0, category: '', difficulty: '', diet: '', staples: true },
    sort: 'match',
    favorites: [],
    shopping: [],
    servings: {},
  });

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      return saved ? { ...initial(), ...saved, filters: { ...initial().filters, ...saved.filters } } : initial();
    } catch {
      return initial();
    }
  }

  let state = load();
  const listeners = new Set();

  const getState = () => state;

  /** Изменяет состояние: функция получает копию и возвращает новую версию. */
  function update(change) {
    state = { ...state, ...change(structuredClone(state)) };
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* приватный режим без хранилища: работаем в памяти */
    }
    listeners.forEach(fn => fn(state));
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function resetAll() {
    update(() => initial());
  }

  Object.assign(ET, { getState, update, subscribe, resetAll });
})(window.ET = window.ET || {});
