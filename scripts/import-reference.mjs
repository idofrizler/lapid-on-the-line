import fs from 'node:fs/promises';
import { parse } from 'acorn';

const source = await fs.readFile(process.argv[2], 'utf8');
const start = source.indexOf('  var foreign = ', source.indexOf('// src/contacts.ts'));
const end = source.indexOf('// src/App.tsx', start);
const ast = parse(source.slice(start, end), { ecmaVersion: 'latest' });
const values = {
  post: (ids) => ids.map((id, i) => [i ? 'הפוסט באנגלית' : 'לפוסט המקורי ב־X', `https://x.com/yairlapid/status/${id}`]),
  bio: (url) => ['ביוגרפיה רשמית', url],
};

function read(node) {
  switch (node.type) {
    case 'Literal': return node.value;
    case 'Identifier': return values[node.name];
    case 'UnaryExpression':
      if (node.operator === '-') return -read(node.argument);
      break;
    case 'ArrayExpression': return node.elements.flatMap((item) =>
      item.type === 'SpreadElement' ? read(item.argument) : [read(item)]);
    case 'ObjectExpression': return Object.fromEntries(node.properties.map((item) => [
      item.key.name ?? item.key.value, read(item.value),
    ]));
    case 'CallExpression':
      if (node.callee.type === 'Identifier' && ['post', 'bio'].includes(node.callee.name)) {
        return values[node.callee.name](...node.arguments.map(read));
      }
      break;
  }
  throw new Error(`Unsupported data expression: ${node.type}`);
}

for (const statement of ast.body) {
  for (const declaration of statement.declarations ?? []) {
    if (['foreign', 'X3', 'contacts'].includes(declaration.id.name)) {
      values[declaration.id.name] = read(declaration.init);
    }
  }
}
await fs.writeFile(new URL('../src/contacts.json', import.meta.url), JSON.stringify(values.contacts, null, 2) + '\n');
console.log(`Imported ${values.contacts.length} entries without executing reference code.`);
