// Локальный сервер для просмотра сайта: node scripts/serve.mjs [папка] [порт]
// По умолчанию отдаёт корень проекта на http://localhost:4187/. Сторонние пакеты не нужны.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8',
};

/** Запускает сервер для папки root на порту port. */
export function startServer(root = '.', port = 4187) {
  root = resolve(root);
  const server = createServer(async (request, response) => {
    // адрес без параметров (?id=…) и без попыток выйти за пределы папки сайта
    let path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
    if (path.endsWith('/') || path.endsWith('\\')) path += 'index.html';
    const file = join(root, path);
    if (!file.startsWith(root)) {
      response.writeHead(403).end('Доступ запрещён');
      return;
    }
    try {
      if (!(await stat(file)).isFile()) throw new Error('not a file');
      response.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      response.end(await readFile(file));
    } catch {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Не найдено: ' + path);
    }
  });

  return new Promise(done => server.listen(port, () => done(server)));
}

// запуск из командной строки: npm start
const isMain = fileURLToPath(import.meta.url).toLowerCase() === resolve(process.argv[1] ?? '').toLowerCase();
if (isMain) {
  const port = Number(process.argv[3] || process.env.PORT || 4187);
  await startServer(process.argv[2] || '.', port);
  console.log(`ЕстьЧто открыт: http://localhost:${port}/`);
  console.log('Остановить сервер: Ctrl+C');
}
