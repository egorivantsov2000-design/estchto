// Проверка рецепта из каталога: обязательные поля, допустимые значения, единицы измерения. Используется командой npm run check.

const CATEGORIES = ['Завтрак', 'Салат', 'Суп', 'Основное', 'Выпечка', 'Десерт'];
const DIFFICULTY = ['Легко', 'Средне', 'Сложно'];
const DIETS = ['Вегетарианское', 'Веганское', 'Без глютена'];
const UNITS = ['шт.', 'г', 'кг', 'мл', 'л', 'ст. л.', 'ч. л.', 'зуб.', 'уп.', 'по вкусу'];
const IMAGES = ['pan', 'salad', 'pot', 'plate', 'pancakes', 'bowl'];

const isText = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

function validateRecipe(r, others = []) {
  const errors = [];
  if (!r || typeof r !== 'object') return ['Рецепт должен быть объектом'];
  if (!/^[a-z0-9-]{2,40}$/.test(r.id ?? '')) errors.push('Идентификатор: латиница, цифры и дефис, от 2 до 40 символов');
  else if (others.some(o => o.id === r.id)) errors.push('Рецепт с таким идентификатором уже есть');
  if (!isText(r.title, 80)) errors.push('Название: от 1 до 80 символов');
  if (!CATEGORIES.includes(r.category)) errors.push('Категория: выберите из списка');
  if (!DIFFICULTY.includes(r.difficulty)) errors.push('Сложность: выберите из списка');
  if (!isInt(r.minutes, 1, 600)) errors.push('Время: целое число минут от 1 до 600');
  if (!isInt(r.servings, 1, 12)) errors.push('Порции: целое число от 1 до 12');
  if (!isInt(r.kcal, 0, 3000)) errors.push('Калорийность: целое число от 0 до 3000');
  if (!IMAGES.includes(r.image)) errors.push('Иллюстрация: выберите из списка');
  if (!Array.isArray(r.diets) || r.diets.some(d => !DIETS.includes(d))) errors.push('Питание: недопустимая метка');
  if (!Array.isArray(r.ingredients) || r.ingredients.length < 1) errors.push('Добавьте хотя бы один ингредиент');
  else {
    const names = new Set();
    r.ingredients.forEach((i, n) => {
      const pos = `Ингредиент ${n + 1}`;
      if (!isText(i?.name, 40)) errors.push(`${pos}: укажите название`);
      else if (names.has(i.name.trim().toLowerCase())) errors.push(`${pos}: «${i.name}» повторяется`);
      else names.add(i.name.trim().toLowerCase());
      if (!UNITS.includes(i?.unit)) errors.push(`${pos}: недопустимая единица`);
      if (i?.unit === 'по вкусу' ? i.qty !== 0 : !(typeof i?.qty === 'number' && i.qty > 0 && i.qty <= 10000))
        errors.push(`${pos}: количество должно быть больше нуля (для «по вкусу» — 0)`);
    });
  }
  if (!Array.isArray(r.steps) || r.steps.length < 1) errors.push('Добавьте хотя бы один шаг');
  else r.steps.forEach((s, n) => { if (!isText(s, 400)) errors.push(`Шаг ${n + 1}: от 1 до 400 символов`); });
  return errors;
}

module.exports = { validateRecipe, CATEGORIES, DIFFICULTY, DIETS, UNITS, IMAGES };
