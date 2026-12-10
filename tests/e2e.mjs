// Сквозные проверки в браузере (Playwright + Chrome).
// Тест сам запускает локальный сервер scripts/serve.mjs и открывает сайт по http://localhost.
// Запуск: npm install --no-save playwright, затем  node tests/e2e.mjs [папка_для_снимков]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

import { startServer } from '../scripts/serve.mjs';

const OUT = process.argv[2] || 'evidence';
const server = await startServer(path.resolve(import.meta.dirname, '..'), 4188);
// адрес страницы сайта: url('results.html?x=1') → http://localhost:4188/results.html?x=1
const url = name => `http://localhost:4188/${name}`;
const BASE = url('index.html');
mkdirSync(OUT, { recursive: true });
const results = [];
const browser = await chromium.launch({ channel: process.env.CHROME_PATH ? undefined : 'chrome', executablePath: process.env.CHROME_PATH });

async function check(name, fn) {
  try { await fn(); results.push(['ПРОЙДЕН', name]); }
  catch (e) { results.push(['ОШИБКА', name, e.message]); }
}
// открывает страницу и ждёт, пока каталог загрузится и страница отрисуется
async function open(p, address) {
  await p.goto(address);
  await p.waitForSelector('#main .view');
}
const shot = (page, file, full = false) => page.screenshot({ path: path.join(OUT, file), fullPage: full });

const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'ru-RU' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await open(page, BASE);

await check('ТК-1 Подбор: синоним, фильтр времени, порядок выдачи', async () => {
  await page.fill('#product-input', 'помид');
  await page.keyboard.press('Enter');
  await page.fill('#product-input', 'яйц');
  await page.keyboard.press('Enter');
  await page.fill('#product-input', 'оливк');
  await page.keyboard.press('Enter');
  const chips = await page.locator('.chip--have').allInnerTexts();
  assert.deepEqual(chips.map(t => t.trim()).sort(), ['Оливковое масло', 'Томаты', 'Яйца']);
  await page.click('[data-time="30"]');
  await shot(page, '01-fridge.png');
  await page.click('[data-action="search"]');
  await page.waitForURL(/results\.html/);
  await page.waitForSelector('#main .view');
  const titles = await page.locator('.dish__title').allInnerTexts();
  assert.equal(titles[0], 'Омлет с томатами и фетой');
  assert.equal(await page.locator('.dish').first().locator('.ring b').innerText(), '80%');
  assert.ok(!titles.includes('Томатный суп с чечевицей')); // 40 минут — отсеян фильтром
  await shot(page, '02-results.png');
});

await check('ТК-2 Пересчёт порций 2 → 4', async () => {
  await page.click('text=Омлет с томатами и фетой');
  await page.click('[data-step="1"]');
  await page.click('[data-step="1"]');
  assert.equal(await page.locator('#servings').innerText(), '4 порции');
  const qty = await page.locator('.ing__qty').allInnerTexts();
  assert.deepEqual(qty, ['8 шт.', '4 шт.', '120 г', '2 ст. л.', 'по вкусу']);
  await shot(page, '03-recipe.png');
});

await check('ТК-3 Покупки: объединение и перенос в холодильник', async () => {
  await page.click('[data-action="buy"]');
  await open(page, url('recipe.html?id=grecheskiy&from=catalog'));
  await page.click('[data-action="buy"]');
  await open(page, url('shopping.html'));
  const feta = page.locator('.shop-row', { hasText: 'Фета' });
  assert.equal(await feta.count(), 1);
  assert.equal(await feta.locator('.shop-row__qty').innerText(), '220 г');
  await feta.locator('.check').click();
  await page.reload();
  assert.ok(await feta.locator('input').isChecked());
  await shot(page, '04-shopping.png');
  await page.click('[data-action="to-fridge"]');
  await open(page, url('recipe.html?id=omlet-feta&from=results'));
  assert.equal(await page.locator('.recipe-hero .ring b').innerText(), '100%');
  await shot(page, '05-after-buy.png');
});

await check('ТК-4 Избранное: сохранение и удаление', async () => {
  await page.click('[data-action="fav"]');
  await page.reload();
  await open(page, url('favorites.html'));
  assert.equal(await page.locator('.dish').count(), 1);
  await shot(page, '06-favorites.png');
  await page.click('[data-action="unfav"]');
  assert.equal(await page.locator('.empty h2').innerText(), 'Здесь пока пусто');
  await shot(page, '07-favorites-empty.png');
});

await check('ТК-5 Исключение продукта даёт пустую выдачу', async () => {
  await open(page, url('index.html'));
  await page.fill('#exclude-input', 'помидоры');
  await page.keyboard.press('Enter');
  await page.click('[data-time="15"]');
  await open(page, url('results.html'));
  assert.equal(await page.locator('.empty h2').innerText(), 'Ничего не нашлось');
  await shot(page, '08-empty.png');
});

await check('ТК-6 Мобильная версия: нижняя панель и карточка рецепта', async () => {
  const m = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await open(m, BASE);
  await m.evaluate(() => localStorage.setItem('estchto:v1', JSON.stringify({ fridge: ['Яйца', 'Томаты', 'Оливковое масло', 'Огурцы', 'Лук'] })));
  await m.reload();
  assert.ok(await m.locator('.nav').evaluate(n => getComputedStyle(n).position === 'fixed'));
  await shot(m, '09-mobile-fridge.png');
  await open(m, url('results.html'));
  await shot(m, '10-mobile-results.png');
  await open(m, url('recipe.html?id=shakshuka&from=results'));
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert.equal(overflow, false);
  await shot(m, '11-mobile-recipe.png');
  await m.close();
});

await check('ТК-7 Каталог: поиск по названию и вкладки категорий', async () => {
  await open(page, url('catalog.html'));
  await page.click('[data-tab="Суп"]');
  assert.deepEqual(await page.locator('.dish__title').allInnerTexts(), ['Томатный суп с чечевицей', 'Куриный суп с лапшой']);
  await page.click('[data-tab=""]');
  await page.fill('#catalog-search', 'блин');
  assert.deepEqual(await page.locator('.dish__title').allInnerTexts(), ['Тонкие блины на молоке']);
  await shot(page, '12-catalog-search.png');
  await page.fill('#catalog-search', '');
  await shot(page, '13-catalog.png', true);
});

await check('Нет ошибок JavaScript на страницах', async () => assert.deepEqual(errors, []));
await browser.close();
server.close();

for (const [status, name, err] of results) console.log(`${status}  ${name}${err ? '\n         ' + err : ''}`);
const failed = results.filter(r => r[0] !== 'ПРОЙДЕН').length;
console.log(`\nИтого: ${results.length - failed} из ${results.length} сценариев пройдено`);
process.exit(failed ? 1 : 0);
