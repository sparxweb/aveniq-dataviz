const fs = require('fs');
const files = fs.readdirSync('dist/assets').filter(f => f.startsWith('index-') && f.endsWith('.js'));
if (files.length > 0) {
  const content = fs.readFileSync('dist/assets/' + files[0], 'utf8');
  // Find where "as t}" was imported
  const importMatch = content.match(/import\s*\{[^}]*as\s+([a-zA-Z0-9_$]+)\s*\}\s*from\s*["'][^"']*vendor-charts[^"']*["']/);
  if (importMatch) {
    const varName = importMatch[1];
    console.log('Imported alias name:', varName);
    // Find usages of varName in content
    const usages = content.split('\n').filter(l => l.includes(varName));
    console.log('Usages count:', usages.length);
    usages.forEach((u, i) => console.log(`Usage ${i}:`, u.slice(0, 300)));
  }
}
