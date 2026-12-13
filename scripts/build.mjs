// Проверка каталога и сборка сайта для публикации в папку dist.
// Запуск: npm run build  (сначала компилируется SCSS, затем выполняется этот файл)
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { checkCatalog } from './check.mjs';

const { errors, recipes, products } = checkCatalog();
if (errors.length) throw new Error('Каталог содержит ошибки, выполните npm run check:\n- ' + errors.join('\n- '));
if (!existsSync('css/main.css')) throw new Error('Нет css/main.css — выполните npm run build:css.');

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
for (const file of readdirSync('.').filter(name => name.endsWith('.html'))) copyFileSync(file, 'dist/' + file);
for (const directory of ['css', 'data', 'fonts', 'img', 'js']) cpSync(directory, 'dist/' + directory, { recursive: true });
console.log(`Сборка готова: папка dist. Рецептов: ${recipes}, продуктов в справочнике: ${products}.`);
