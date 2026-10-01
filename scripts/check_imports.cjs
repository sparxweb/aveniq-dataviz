const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('index-') && f.endsWith('.js'));
if (files.length > 0) {
  const content = fs.readFileSync('dist/assets/' + files[0], 'utf8');
  const lines = content.split('\n');
  lines.forEach(l => {
    if (l.includes('vendor-charts')) console.log(l);
  });
}
