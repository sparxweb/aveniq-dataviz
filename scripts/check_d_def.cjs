const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('vendor-charts') && f.endsWith('.js'));
if (files.length > 0) {
  const content = fs.readFileSync('dist/assets/' + files[0], 'utf8');
  // Find definition of function or variable exported as D
  // e.g. "i as D"
  const m = content.match(/function\s+i\b[^}]*\}|var\s+i\b[^;]*;/);
  console.log('Match for i:', m ? m[0].slice(0, 200) : 'not found');
  const index = content.indexOf('as D');
  console.log('Context near as D:', content.slice(index - 50, index + 50));
}
