const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('Home-') && f.endsWith('.js'));
if (files.length > 0) {
  const content = fs.readFileSync('dist/assets/' + files[0], 'utf8');
  // Look for where _ is used in Home
  const usages = [];
  const parts = content.split(';');
  parts.forEach(p => {
    if (p.includes('_(') || p.includes('_.') || p.includes('=_') || p.includes('(_,')) {
      usages.push(p);
    }
  });
  console.log('Usages of _ in Home:', usages.slice(0, 5));
}
