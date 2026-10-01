import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const route = process.argv[2] || '/';
const cleanName = route === '/' ? 'home' : route.replace(/[^a-zA-Z0-9]/g, '_');
const outputPath = path.resolve(process.cwd(), `lighthouse-${cleanName}.json`);
const url = `http://localhost:4173${route}`;

console.log(`\n========================================`);
console.log(`Running Lighthouse audit on: ${url}`);
console.log(`Output: ${outputPath}`);
console.log(`========================================\n`);

try {
  execSync(
    `npx lighthouse "${url}" --chrome-flags="--headless" --output=json --output-path="${outputPath}" --quiet`,
    { stdio: 'pipe' }
  );
} catch (err) {
  // On Windows, chrome-launcher / lighthouse sometimes throws EPERM on rmSync of temp folder
  // Verify if JSON was written despite exit error
  if (!fs.existsSync(outputPath)) {
    console.error('Lighthouse failed without creating report:', err.message);
    process.exit(1);
  }
}

if (!fs.existsSync(outputPath)) {
  console.error(`Report file not found: ${outputPath}`);
  process.exit(1);
}

const report = JSON.parse(fs.readFileSync(outputPath, 'utf-8'));
const categories = report.categories || {};

console.log('\n--- AUDIT RESULTS ---');
const scores = {};
for (const [key, cat] of Object.entries(categories)) {
  const score = Math.round((cat.score || 0) * 100);
  scores[key] = score;
  const status = score === 100 ? '✅ 100' : score >= 90 ? `⚡ ${score}` : `❌ ${score}`;
  console.log(`${cat.title.padEnd(25)}: ${status}`);
}

const failedAudits = [];
for (const [id, audit] of Object.entries(report.audits || {})) {
  if (audit.score !== null && audit.score < 1 && audit.scoreDisplayMode !== 'informative' && audit.scoreDisplayMode !== 'manual') {
    // Only check audits that belong to a category
    const inCategory = Object.values(categories).some(c => 
      c.auditRefs?.some(ref => ref.id === id && ref.weight > 0)
    );
    if (inCategory) {
      failedAudits.push({
        id,
        title: audit.title,
        score: audit.score,
        displayValue: audit.displayValue || ''
      });
    }
  }
}

if (failedAudits.length > 0) {
  console.log('\n--- NOTABLE SUB-OPTIMAL AUDITS ---');
  failedAudits.slice(0, 10).forEach(a => {
    console.log(`- [${a.id}] ${a.title} (score: ${a.score}) ${a.displayValue ? `-> ${a.displayValue}` : ''}`);
  });
} else {
  console.log('\n✅ All category audits passed perfectly!');
}
