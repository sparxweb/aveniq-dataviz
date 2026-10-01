const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('index-') && f.endsWith('.js'));
if (files.length > 0) {
  const content = fs.readFileSync('dist/assets/' + files[0], 'utf8');
  const regex = /import\s*\{([^}]+)\}\s*from\s*["'][^"']*vendor-charts[^"']*["']/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    console.log('Imported from vendor-charts:', match[1]);
  }
  const regex2 = /import\s*([a-zA-Z0-9_$]+)\s*from\s*["'][^"']*vendor-charts[^"']*["']/g;
  while ((match = regex2.exec(content)) !== null) {
    console.log('Default imported from vendor-charts:', match[1]);
  }
}
