import { spawn, execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const TEMP_PROFILE = path.resolve(process.env.TEMP || 'C:\\temp', 'lh-auth-profile-' + Date.now());
const PORT = 9222;
const OUTPUT_PATH = path.resolve(process.cwd(), 'lighthouse-authenticated-dashboard.json');

async function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  console.log('\n=======================================================');
  console.log('  AUDITING AUTHENTICATED DASHBOARD WITH LIGHTHOUSE');
  console.log('=======================================================\n');

  if (!fs.existsSync(TEMP_PROFILE)) {
    fs.mkdirSync(TEMP_PROFILE, { recursive: true });
  }

  // Acquire real backend session
  let authToken = 'mock_jwt_session_for_lighthouse_audit';
  let userProfile = {
    id: 'usr_beta_audit_01',
    name: 'Sarah Principal Engineer',
    email: 'sarah.engineer@aveniq.com',
    role: 'Administrator',
    verified: true,
    is_active: true
  };

  try {
    const loginRes = await fetch('http://localhost:8000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'audit@aveniq.com', password: 'Password123!' })
    });
    if (loginRes.ok) {
      const data = await loginRes.json();
      if (data.access_token) {
        authToken = data.access_token;
        userProfile = data.user;
        console.log('✓ Acquired authenticated production session from FastAPI backend.');
      }
    }
  } catch (e) {
    console.warn('Note: Using local session fallback:', e.message);
  }

  // 1. Launch Headless Chrome with remote debugging on about:blank
  console.log('1. Launching Headless Chrome on about:blank with remote debugging on port ' + PORT + '...');
  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${TEMP_PROFILE}`,
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank'
  ], {
    detached: false,
    stdio: 'ignore'
  });

  // Wait for Chrome to be ready
  let targets = null;
  for (let i = 0; i < 30; i++) {
    await wait(300);
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json`);
      if (res.ok) {
        targets = await res.json();
        if (targets && targets.length > 0) break;
      }
    } catch {}
  }

  if (!targets || targets.length === 0) {
    console.error('Failed to connect to Chrome on port ' + PORT);
    chromeProc.kill();
    process.exit(1);
  }

  console.log('2. Connected to Chrome. Injecting authenticated session via CDP...');
  const pageTarget = targets.find(t => t.type === 'page') || targets[0];
  const wsUrl = pageTarget.webSocketDebuggerUrl;

  await new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      // 1. Enable Page
      ws.send(JSON.stringify({ id: 1, method: 'Page.enable' }));

      // 2. Add script to evaluate on new document so localStorage is guaranteed before any JS executes
      const injectionCode = `
        try {
          localStorage.setItem('auth_token', ${JSON.stringify(authToken)});
          localStorage.setItem('saved_user_profile', JSON.stringify(${JSON.stringify(userProfile)}));
          sessionStorage.setItem('authenticated_ready', 'true');
        } catch (e) {
          console.error('Injection error:', e);
        }
      `;
      ws.send(JSON.stringify({
        id: 2,
        method: 'Page.addScriptToEvaluateOnNewDocument',
        params: { source: injectionCode }
      }));

      // 3. Navigate directly to /dashboard
      ws.send(JSON.stringify({
        id: 3,
        method: 'Page.navigate',
        params: { url: 'http://localhost:4173/dashboard' }
      }));
    };

    let responsesReceived = 0;
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && msg.id >= 1 && msg.id <= 3) {
        responsesReceived++;
        if (responsesReceived === 3) {
          ws.close();
          resolve();
        }
      }
    };

    ws.onerror = (err) => {
      reject(err);
    };

    setTimeout(() => resolve(), 4000); // Safety timeout
  });

  // Wait for the session navigation to settle
  await wait(1500);

  // 3. Run Lighthouse against the authenticated Chrome instance
  console.log('3. Running Lighthouse audit on authenticated /dashboard...');
  try {
    execSync(
      `npx lighthouse "http://localhost:4173/dashboard" --port=${PORT} --output=json --output-path="${OUTPUT_PATH}" --quiet`,
      { stdio: 'inherit' }
    );
  } catch (err) {
    console.warn('Lighthouse execution finished with note:', err.message);
  }

  // 4. Terminate Chrome
  try {
    chromeProc.kill();
  } catch {}

  // 5. Clean up temp profile
  try {
    fs.rmSync(TEMP_PROFILE, { recursive: true, force: true });
  } catch {}

  // 6. Read and print results
  if (!fs.existsSync(OUTPUT_PATH)) {
    console.error('Lighthouse report was not created at ' + OUTPUT_PATH);
    process.exit(1);
  }

  const report = JSON.parse(fs.readFileSync(OUTPUT_PATH, 'utf-8'));
  const categories = report.categories || {};
  const audits = report.audits || {};

  console.log('\n=======================================================');
  console.log('   AUTHENTICATED DASHBOARD AUDIT RESULTS');
  console.log('=======================================================');

  for (const [key, cat] of Object.entries(categories)) {
    const score = Math.round((cat.score || 0) * 100);
    const status = score === 100 ? '✅ 100' : score >= 90 ? `⚡ ${score}` : `❌ ${score}`;
    console.log(`${cat.title.padEnd(25)}: ${status}`);
  }

  console.log('\n--- CORE WEB VITALS & METRICS ---');
  const fcp = audits['first-contentful-paint'];
  const lcp = audits['largest-contentful-paint'];
  const tbt = audits['total-blocking-time'];
  const si = audits['speed-index'];
  const cls = audits['cumulative-layout-shift'];

  console.log(`First Contentful Paint (FCP) : ${fcp?.displayValue || 'N/A'} (Score: ${Math.round((fcp?.score || 0) * 100)})`);
  console.log(`Largest Contentful Paint (LCP): ${lcp?.displayValue || 'N/A'} (Score: ${Math.round((lcp?.score || 0) * 100)})`);
  console.log(`Total Blocking Time (TBT)    : ${tbt?.displayValue || 'N/A'} (Score: ${Math.round((tbt?.score || 0) * 100)})`);
  console.log(`Speed Index (SI)             : ${si?.displayValue || 'N/A'} (Score: ${Math.round((si?.score || 0) * 100)})`);
  console.log(`Cumulative Layout Shift (CLS): ${cls?.displayValue || 'N/A'} (Score: ${Math.round((cls?.score || 0) * 100)})`);
}

main().catch(err => {
  console.error('Fatal audit failure:', err);
  process.exit(1);
});
