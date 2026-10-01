const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('index-') && f.endsWith('.js'));
if (files.length > 0) {
  const content = fs.readFileSync('dist/assets/' + files[0], 'utf8');
  if (content.includes('vendor-pdf')) {
    console.log('Found vendor-pdf in ' + files[0]);
    const idx = content.indexOf('vendor-pdf');
    console.log(content.slice(Math.max(0, idx - 100), idx + 100));
  } else {
    console.log('vendor-pdf not in ' + files[0]);
  }
}
const apiFiles = fs.readdirSync('dist/assets').filter(f => f.startsWith('api-') && f.endsWith('.js'));
if (apiFiles.length > 0) {
  const content = fs.readFileSync('dist/assets/' + apiFiles[0], 'utf8');
  if (content.includes('vendor-pdf')) {
    console.log('Found vendor-pdf in ' + apiFiles[0]);
    const idx = content.indexOf('vendor-pdf');
    console.log(content.slice(Math.max(0, idx - 100), idx + 100));
  } else {
    console.log('vendor-pdf not in ' + apiFiles[0]);
  }
}
