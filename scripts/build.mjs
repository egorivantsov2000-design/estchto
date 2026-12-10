// Проверка каталога и сборка сайта для публикации в папку dist.
// Запуск: npm run build  (сначала компилируется SCSS, затем выполняется этот файл)
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';

const recipes = JSON.parse(readFileSync('data/recipes.json', 'utf8'));
const products = JSON.parse(readFileSync('data/products.json', 'utf8'));
const names = new Set(Object.keys(products.products));

if (new Set(recipes.map(recipe => recipe.id)).size !== recipes.length) {
  throw new Error('В каталоге есть повторяющиеся id рецептов.');
}
for (const recipe of recipes) {
  for (const item of recipe.ingredients) {
    if (!names.has(item.name)) throw new Error(`${recipe.id}: продукта «${item.name}» нет в products.json`);
  }
  if (!existsSync(`img/dishes/${recipe.image}.svg`)) throw new Error(`${recipe.id}: нет картинки img/dishes/${recipe.image}.svg`);
}
if (!existsSync('css/main.css')) throw new Error('Нет css/main.css — выполните npm run build:css.');

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
for (const file of readdirSync('.').filter(name => name.endsWith('.html'))) copyFileSync(file, 'dist/' + file);
for (const directory of ['css', 'data', 'fonts', 'img', 'js']) cpSync(directory, 'dist/' + directory, { recursive: true });
console.log(`Сборка готова: папка dist. Рецептов: ${recipes.length}, продуктов в справочнике: ${names.size}.`);
