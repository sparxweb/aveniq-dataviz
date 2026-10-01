const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('Home-') && f.endsWith('.js'));
if (files.length > 0) {
  const content = fs.readFileSync('dist/assets/' + files[0], 'utf8');
  const imports = content.match(/import\s*\{[^}]*\}\s*from\s*["'][^"']+["']/g);
  console.log('Imports in Home chunk:', imports);
}
