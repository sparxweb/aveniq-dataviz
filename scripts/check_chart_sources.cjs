const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('vendor-charts') && f.endsWith('.js.map'));
if (files.length > 0) {
  const map = JSON.parse(fs.readFileSync('dist/assets/' + files[0], 'utf8'));
  console.log('Total sources in vendor-charts:', map.sources.length);
  // List unique package names in sources
  const packages = new Set();
  map.sources.forEach(s => {
    const parts = s.split('node_modules/');
    if (parts.length > 1) {
      packages.add(parts[1].split('/')[0]);
    }
  });
  console.log('Packages in vendor-charts:', Array.from(packages));
}
