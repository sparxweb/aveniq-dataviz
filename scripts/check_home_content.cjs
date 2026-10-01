const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('Home-') && f.endsWith('.js'));
if (files.length > 0) {
  const content = fs.readFileSync('dist/assets/' + files[0], 'utf8');
  console.log(content.slice(0, 1000));
}
