const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('vendor-charts') && f.endsWith('.js.map'));
if (files.length > 0) {
  const map = JSON.parse(fs.readFileSync('dist/assets/' + files[0], 'utf8'));
  const reactSources = map.sources.filter(s => s.toLowerCase().includes('react'));
  console.log('React sources in vendor-charts:', reactSources);
}
