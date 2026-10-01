const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('vendor-charts') && f.endsWith('.js.map'));
if (files.length > 0) {
  const content = fs.readFileSync('dist/assets/' + files[0], 'utf8');
  // Check which source in map contains '$$typeof'
  const map = JSON.parse(content);
  const matchedSources = [];
  map.sources.forEach((s, idx) => {
    if (map.sourcesContent && map.sourcesContent[idx] && map.sourcesContent[idx].includes('$$typeof')) {
      matchedSources.push(s);
    }
  });
  console.log('Sources with $$typeof:', matchedSources);
}
