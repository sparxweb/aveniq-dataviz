const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('vendor-react') && f.endsWith('.js.map'));
if (files.length > 0) {
  const map = JSON.parse(fs.readFileSync('dist/assets/' + files[0], 'utf8'));
  console.log('Sources in vendor-react:', map.sources.slice(0, 30));
}
