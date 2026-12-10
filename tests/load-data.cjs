// Читает каталог data/*.json для тестов Node.js.
const fs = require('node:fs');
const path = require('node:path');

module.exports = function loadData() {
  const read = name => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', name), 'utf8'));
  return { recipes: read('recipes.json'), products: read('products.json') };
};
