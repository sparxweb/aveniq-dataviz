const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('vendor-charts') && f.endsWith('.js'));
if (files.length > 0) {
  const content = fs.readFileSync('dist/assets/' + files[0], 'utf8');
  // Find "as D"
  const m = content.match(/([a-zA-Z0-9_$]+)\s*as\s*D/);
  if (m) {
    const origName = m[1];
    console.log('Original name of D:', origName);
    // Find where origName is declared or defined
    const re = new RegExp('(?:var|function|let|const)\\s+' + origName + '\\b[^;{]*[;{]');
    const decl = content.match(re);
    console.log('Declaration:', decl ? decl[0] : 'not found');
    const idx = content.indexOf('var ' + origName + '=');
    if (idx !== -1) {
      console.log('Definition snippet:', content.slice(idx, idx + 200));
    }
  }
}
