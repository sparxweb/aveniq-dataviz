const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('vendor-pdf') && f.endsWith('.js'));
if (files.length > 0) {
  const content = fs.readFileSync('dist/assets/' + files[0], 'utf8');
  // Look for definition of `a`
  const m = content.match(/(?:var|function|let|const)\s+a\b[^;{]*[;{]/);
  console.log('Match a:', m ? m[0] : 'not found');
  const idx = content.indexOf('var a=');
  if (idx !== -1) {
    console.log('var a =:', content.slice(idx, idx + 200));
  }
}
