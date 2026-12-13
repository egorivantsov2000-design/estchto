// Проверка каталога после правки data/recipes.json или data/products.json.
// Запуск: npm run check. Сообщает о пустых и неверных полях, повторах и продуктах, которых нет в справочнике.
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const { validateRecipe } = createRequire(import.meta.url)('./validate-catalog.cjs');

/** Возвращает список ошибок каталога (пустой — каталог в порядке). */
export function checkCatalog() {
  const recipes = JSON.parse(readFileSync('data/recipes.json', 'utf8'));
  const products = JSON.parse(readFileSync('data/products.json', 'utf8'));
  const names = new Set(Object.keys(products.products));
  const errors = [];
  for (const recipe of recipes) {
    const others = recipes.filter(other => other !== recipe);
    for (const error of validateRecipe(recipe, others)) errors.push(`${recipe.id ?? '?'}: ${error}`);
    for (const item of recipe.ingredients ?? []) {
      if (!names.has(item.name)) errors.push(`${recipe.id}: продукта «${item.name}» нет в products.json`);
    }
    if (!existsSync(`img/dishes/${recipe.image}.svg`)) errors.push(`${recipe.id}: нет картинки img/dishes/${recipe.image}.svg`);
  }
  return { errors, recipes: recipes.length, products: names.size };
}

if (fileURLToPath(import.meta.url).toLowerCase() === resolve(process.argv[1] ?? '').toLowerCase()) {
  const { errors, recipes, products } = checkCatalog();
  if (errors.length) {
    console.error(`Найдено ошибок в каталоге: ${errors.length}\n- ` + errors.join('\n- '));
    process.exit(1);
  }
  console.log(`Каталог в порядке: рецептов ${recipes}, продуктов в справочнике ${products}.`);
}
