import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.SCREENSHOT_PORT || 3199);
const CDP_PORT = Number(process.env.SCREENSHOT_CDP_PORT || 9229);
const OUT_DIR = path.resolve(process.env.SCREENSHOT_OUT_DIR || '.screenshots');
const BASE_URL = `http://127.0.0.1:${PORT}`;
const CHROMIUM_BIN = process.env.CHROMIUM_BIN || '/usr/bin/chromium';

fs.mkdirSync(OUT_DIR, { recursive: true });

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForUrl(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error(`Timeout waiting for ${url}`);
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    this.ws.close();
  }
}

async function main() {
  if (!fs.existsSync(path.resolve('.next'))) {
    console.error('Build output ".next" not found. Run "pnpm build" first.');
    process.exit(1);
  }

  const server = spawn('pnpm', ['start', '-p', String(PORT)], {
    stdio: 'ignore',
    detached: false,
  });

  const userDataDir = `/tmp/semestra-screenshot-chrome-${Date.now()}`;
  let chrome = null;

  try {
    await waitForUrl(BASE_URL);

    chrome = spawn(
      CHROMIUM_BIN,
      [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        `--remote-debugging-port=${CDP_PORT}`,
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdio: 'ignore' },
    );

    await waitForUrl(`http://127.0.0.1:${CDP_PORT}/json/list`);
    const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === 'page');
    if (!pageTarget) throw new Error('No Chromium page target found');

    const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    async function setViewport(width, height, mobile) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 2,
        mobile,
      });
    }

    async function gotoAndWait(route) {
      await cdp.send('Page.navigate', { url: `${BASE_URL}${route}` });
      await sleep(1400);
      await cdp.send('Runtime.evaluate', {
        expression: 'document.fonts.ready.then(() => true)',
        awaitPromise: true,
      });
      await sleep(300);
    }

    async function capture(filename, fullHeight = false) {
      if (fullHeight) {
        const { result: hRes } = await cdp.send('Runtime.evaluate', {
          expression: 'Math.min(document.documentElement.scrollHeight, 1600)',
          returnByValue: true,
        });
        const { result: wRes } = await cdp.send('Runtime.evaluate', {
          expression: 'window.innerWidth',
          returnByValue: true,
        });
        await setViewport(wRes.value || 390, hRes.value || 900, (wRes.value || 390) < 500);
        await sleep(250);
      }
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const outPath = path.join(OUT_DIR, filename);
      fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
      console.log(`Saved ${path.relative(process.cwd(), outPath)}`);
    }

    // Onboarding
    await setViewport(390, 844, true);
    await gotoAndWait('/');
    await capture('onboarding-mobile.png');

    // Load demo seed
    await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
          /carregar dados de demonstração/i.test(b.textContent || '')
        );
        if (btn) btn.click();
      })()`,
    });
    await sleep(1400);

    // Dismiss release notes modal if shown
    await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
          /entendi|fechar/i.test(b.textContent || '')
        );
        if (btn) btn.click();
      })()`,
    });
    await sleep(400);

    // Mobile screens
    await setViewport(390, 844, true);
    await capture('inicio-mobile.png', true);

    for (const [route, file] of [
      ['/grade', 'grade-mobile.png'],
      ['/curso', 'curso-mobile.png'],
      ['/historico', 'historico-mobile.png'],
      ['/ajustes', 'ajustes-mobile.png'],
    ]) {
      await setViewport(390, 844, true);
      await gotoAndWait(route);
      await capture(file, true);
    }

    // Desktop screens
    for (const [route, file] of [
      ['/', 'inicio-desktop.png'],
      ['/curso', 'curso-desktop.png'],
    ]) {
      await setViewport(1280, 900, false);
      await gotoAndWait(route);
      await capture(file, false);
    }

    cdp.close();
  } finally {
    if (chrome) chrome.kill('SIGTERM');
    server.kill('SIGTERM');
    await sleep(300);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
