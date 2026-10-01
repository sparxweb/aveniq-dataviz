const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('vendor-pdf') && f.endsWith('.js'));
if (files.length > 0) {
  const content = fs.readFileSync('dist/assets/' + files[0], 'utf8');
  const index = content.lastIndexOf('export{');
  if (index !== -1) {
    console.log('Exports from vendor-pdf:', content.slice(index, index + 300));
  }
}
