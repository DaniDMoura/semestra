import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.SCREENSHOT_PORT || 3199);
const CDP_PORT = Number(process.env.SCREENSHOT_CDP_PORT || 9229);
const OUT_DIR = path.resolve(process.env.SCREENSHOT_OUT_DIR || '.screenshots');
const BASE_URL = `http://127.0.0.1:${PORT}`;
const CHROMIUM_CANDIDATES = [
  process.env.CHROMIUM_BIN,
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/brave',
].filter(Boolean);

function resolveChromiumBin() {
  for (const candidate of CHROMIUM_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    `No Chromium/Chrome binary found. Tried: ${CHROMIUM_CANDIDATES.join(', ')}. Set CHROMIUM_BIN to override.`,
  );
}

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

async function withChromiumCdp(run) {
  const userDataDir = `/tmp/semestra-screenshot-chrome-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  let chrome = null;

  const chromiumBin = resolveChromiumBin();

  try {
    chrome = spawn(
      chromiumBin,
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

    async function navigateAndWait(url, settleMs = 1400) {
      await cdp.send('Page.navigate', { url });
      await sleep(settleMs);
      await cdp.send('Runtime.evaluate', {
        expression: 'document.fonts.ready.then(() => true)',
        awaitPromise: true,
      });
      await sleep(300);
    }

    async function captureTo(outPath, fullHeight = false, maxHeight = 1800) {
      if (fullHeight) {
        const { result: hRes } = await cdp.send('Runtime.evaluate', {
          expression: `Math.min(document.documentElement.scrollHeight, ${maxHeight})`,
          returnByValue: true,
        });
        const { result: wRes } = await cdp.send('Runtime.evaluate', {
          expression: 'window.innerWidth',
          returnByValue: true,
        });
        await setViewport(wRes.value || 390, hRes.value || 900, (wRes.value || 390) < 500);
        await sleep(250);
      }
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
      console.log(`Saved ${path.relative(process.cwd(), outPath)}`);
    }

    await run({ cdp, setViewport, navigateAndWait, captureTo });
    cdp.close();
  } finally {
    if (chrome) chrome.kill('SIGTERM');
    await sleep(300);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
}

function parseRenderHtmlArgs(argv) {
  const idx = argv.indexOf('--render-html');
  if (idx === -1) return null;

  const inputHtml = argv[idx + 1];
  const outputPng = argv[idx + 2];
  if (!inputHtml || !outputPng || inputHtml.startsWith('--') || outputPng.startsWith('--')) {
    console.error(
      'Usage: node scripts/capture-screenshots.mjs --render-html <input.html> <output.png> [--width 390] [--height 844]',
    );
    process.exit(1);
  }

  let width = 390;
  let height = 844;
  for (let i = idx + 3; i < argv.length; i++) {
    if (argv[i] === '--width' && argv[i + 1]) {
      width = Number(argv[++i]);
    } else if (argv[i] === '--height' && argv[i + 1]) {
      height = Number(argv[++i]);
    }
  }

  return {
    inputPath: path.resolve(inputHtml),
    outputPath: path.resolve(outputPng),
    width,
    height,
  };
}

async function renderHtmlFile({ inputPath, outputPath, width, height }) {
  if (!fs.existsSync(inputPath)) {
    console.error(`HTML file not found: ${inputPath}`);
    process.exit(1);
  }

  const fileUrl = pathToFileURL(inputPath).href;
  const mobile = width < 768;

  await withChromiumCdp(async ({ setViewport, navigateAndWait, captureTo }) => {
    await setViewport(width, height, mobile);
    await navigateAndWait(fileUrl, 800);
    await captureTo(outputPath, true, 2400);
  });
}

async function captureAppScreenshots() {
  if (!fs.existsSync(path.resolve('.next'))) {
    console.error('Build output ".next" not found. Run "pnpm build" first.');
    process.exit(1);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const server = spawn('pnpm', ['start', '-p', String(PORT)], {
    stdio: 'ignore',
    detached: false,
  });

  try {
    await waitForUrl(BASE_URL);

    await withChromiumCdp(async ({ cdp, setViewport, navigateAndWait, captureTo }) => {
      async function gotoRoute(route) {
        await navigateAndWait(`${BASE_URL}${route}`);
      }

      async function capture(filename, fullHeight = false) {
        await captureTo(path.join(OUT_DIR, filename), fullHeight, 1800);
      }

      async function clickButtonMatching(patternSource, flags = 'i', scopeSelector = 'body') {
        const { result } = await cdp.send('Runtime.evaluate', {
          expression: `(() => {
            const root = document.querySelector(${JSON.stringify(scopeSelector)}) || document.body;
            const re = new RegExp(${JSON.stringify(patternSource)}, ${JSON.stringify(flags)});
            const btn = Array.from(root.querySelectorAll('button')).find((b) =>
              re.test((b.textContent || '').trim())
            );
            if (btn) {
              btn.click();
              return true;
            }
            return false;
          })()`,
          returnByValue: true,
        });
        return Boolean(result?.value);
      }

      // 1. Onboarding (Dark Mode)
      await setViewport(390, 844, true);
      await gotoRoute('/');
      await capture('onboarding-mobile.png', true);

      // Load demo seed
      const loadedDemo = await clickButtonMatching(
        'explorar demonstração|carregar dados de demonstração',
      );
      if (!loadedDemo) {
        console.warn('Warning: demo seed button not found on onboarding screen.');
      }
      await sleep(1400);

      // Dismiss release notes modal if shown
      await clickButtonMatching('entendi|fechar');
      await sleep(400);

      // 2. Dark Mode — Mobile screens
      await setViewport(390, 844, true);
      await capture('inicio-mobile.png', true);

      await setViewport(390, 844, true);
      await gotoRoute('/grade');
      await capture('grade-mobile.png', true);
      if (await clickButtonMatching('^agenda$')) {
        await sleep(500);
        await setViewport(390, 844, true);
        await capture('agenda-mobile.png', true);
      }

      await setViewport(390, 844, true);
      await gotoRoute('/curso');
      await capture('curso-mobile.png', true);
      if (await clickButtonMatching('horas complementares')) {
        await sleep(500);
        await setViewport(390, 844, true);
        await capture('curso-horas-mobile.png', true);
      }

      for (const [route, file] of [
        ['/historico', 'historico-mobile.png'],
        ['/ajustes', 'ajustes-mobile.png'],
        ['/materias/mat_demo_ed2', 'materia-detalhe-mobile.png'],
      ]) {
        await setViewport(390, 844, true);
        await gotoRoute(route);
        await capture(file, true);
      }

      // 3. Dark Mode — Desktop screens
      for (const [route, file] of [
        ['/', 'inicio-desktop.png'],
        ['/grade', 'grade-desktop.png'],
        ['/curso', 'curso-desktop.png'],
        ['/historico', 'historico-desktop.png'],
        ['/materias/mat_demo_ed2', 'materia-detalhe-desktop.png'],
        ['/ajustes', 'ajustes-desktop.png'],
      ]) {
        await setViewport(1280, 900, false);
        await gotoRoute(route);
        await capture(file, false);
      }

      // 4. Switch to White Mode via Ajustes theme toggle
      const switchedLight = await clickButtonMatching(
        'claro',
        'i',
        '[aria-label="Tema da interface"]',
      );
      if (!switchedLight) {
        console.warn('Warning: White Mode toggle ("Claro") not found on /ajustes.');
      }
      await sleep(500);

      // 5. White Mode — Mobile screens
      await setViewport(390, 844, true);
      await capture('ajustes-mobile-light.png', true);

      for (const [route, file] of [
        ['/', 'inicio-mobile-light.png'],
        ['/grade', 'grade-mobile-light.png'],
        ['/curso', 'curso-mobile-light.png'],
        ['/historico', 'historico-mobile-light.png'],
        ['/materias/mat_demo_ed2', 'materia-detalhe-mobile-light.png'],
      ]) {
        await setViewport(390, 844, true);
        await gotoRoute(route);
        await capture(file, true);
        if (route === '/grade' && (await clickButtonMatching('^agenda$'))) {
          await sleep(500);
          await setViewport(390, 844, true);
          await capture('agenda-mobile-light.png', true);
        }
      }

      // 6. White Mode — Desktop screens
      for (const [route, file] of [
        ['/', 'inicio-desktop-light.png'],
        ['/materias/mat_demo_ed2', 'materia-detalhe-desktop-light.png'],
      ]) {
        await setViewport(1280, 900, false);
        await gotoRoute(route);
        await capture(file, false);
      }
    });
  } finally {
    server.kill('SIGTERM');
    await sleep(300);
  }
}

async function main() {
  const renderHtmlOpts = parseRenderHtmlArgs(process.argv.slice(2));
  if (renderHtmlOpts) {
    await renderHtmlFile(renderHtmlOpts);
    return;
  }
  await captureAppScreenshots();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
