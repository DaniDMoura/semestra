import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

const OUT_DIR = path.resolve(process.env.SCREENSHOT_OUT_DIR || '.screenshots');
const DIST_DIR = process.env.NEXT_DIST_DIR || '.next';
const CHROMIUM_CANDIDATES = [
  process.env.CHROMIUM_BIN,
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/brave',
].filter(Boolean);

const SAMPLE_MATRIZ_JSON = JSON.stringify({
  curso: 'Engenharia de Software',
  cargaHorariaTotal: 3200,
  metaHorasComplementares: 200,
  periodos: [
    {
      numero: 1,
      materias: [
        { nome: 'Programação I', ch: 60, prereq: [] },
        { nome: 'Cálculo I', ch: 60, prereq: [] },
      ],
    },
    {
      numero: 2,
      materias: [
        { nome: 'Estruturas de Dados II', ch: 60, prereq: ['Programação I'] },
        { nome: 'Banco de Dados I', ch: 60, prereq: ['Programação I'] },
        { nome: 'Cálculo Numérico', ch: 60, prereq: ['Cálculo I'] },
        { nome: 'Redes de Computadores', ch: 60, prereq: [] },
      ],
    },
  ],
  optativas: [{ nome: 'Tópicos em IA', ch: 60, prereq: [] }],
});

/**
 * Declarative capture registry for demo-seeded routes.
 * Add or edit entries here so parallel feature branches stay isolated.
 */
const DEMO_ROUTE_CAPTURES = [
  { group: 'inicio', route: '/', prefix: 'inicio', expectedTitle: 'Semestra', desktop: true },
  {
    group: 'grade',
    route: '/grade',
    prefix: 'grade',
    expectedTitle: 'Semestra - Grade & Agenda',
    desktop: true,
    captureAgendaTab: true,
  },
  {
    group: 'curso',
    route: '/curso',
    prefix: 'curso',
    expectedTitle: 'Semestra - Curso',
    desktop: true,
  },
  {
    group: 'curso-importar',
    route: '/curso/importar',
    prefix: 'curso-importar',
    expectedTitle: 'Semestra - Importar Matriz',
    desktop: false,
    fillMatrizJson: true,
  },
  {
    group: 'historico',
    route: '/historico',
    prefix: 'historico-1periodo',
    expectedTitle: 'Semestra - Histórico',
    desktop: true,
  },
  {
    group: 'fechar-semestre',
    route: '/semestres/fechar',
    prefix: 'fechar-semestre',
    expectedTitle: 'Semestra - Fechar Semestre',
    desktop: true,
  },
  {
    group: 'ajustes',
    route: '/ajustes',
    prefix: 'ajustes',
    expectedTitle: 'Semestra - Ajustes',
    desktop: true,
  },
  {
    group: 'materias',
    route: '/materias/nova',
    prefix: 'materia-nova',
    expectedTitle: 'Semestra - Nova Matéria',
    desktop: true,
  },
  {
    group: 'materias',
    route: '/materias/mat_demo_ed2',
    prefix: 'materia-detalhe',
    expectedTitle: 'Semestra - Estruturas de Dados II',
    desktop: true,
  },
];

const EXTRA_TITLE_CHECK_ROUTES = [
  { route: '/materias/mat_demo_ed2/editar', expectedTitle: 'Semestra - Editar Matéria' },
];

const ALL_GROUPS = new Set([
  'onboarding',
  ...DEMO_ROUTE_CAPTURES.map((c) => c.group),
  'historico-multi',
  'curso-horas',
  'curso-vazio',
]);

function resolveChromiumBin() {
  for (const candidate of CHROMIUM_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    `No Chromium/Chrome binary found. Tried: ${CHROMIUM_CANDIDATES.join(', ')}. Set CHROMIUM_BIN to override.`,
  );
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

async function resolvePort(envVarName) {
  if (process.env[envVarName]) {
    return Number(process.env[envVarName]);
  }
  return getFreePort();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveNextBin() {
  const localBin = path.resolve('node_modules/.bin/next');
  return fs.existsSync(localBin) ? localBin : 'next';
}

function attachProcessDiagnostics(child) {
  let stderr = '';
  let exitInfo = null;
  child.stderr?.on('data', (chunk) => {
    stderr += String(chunk);
    if (stderr.length > 4096) {
      stderr = stderr.slice(-4096);
    }
  });
  child.on('exit', (code, signal) => {
    exitInfo = { code, signal };
  });
  return {
    getStderr: () => stderr.trim(),
    getExitInfo: () => exitInfo,
  };
}

async function waitForUrl(url, { timeoutMs = 20000, diagnostics = null } = {}) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const exitInfo = diagnostics?.getExitInfo();
    if (exitInfo) {
      const stderr = diagnostics.getStderr();
      throw new Error(
        `Process exited before ${url} became ready (code=${exitInfo.code}, signal=${exitInfo.signal}).${
          stderr ? `\nStderr:\n${stderr}` : ''
        }`,
      );
    }
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await sleep(250);
  }
  const stderr = diagnostics?.getStderr();
  throw new Error(
    `Timeout waiting for ${url}.${stderr ? `\nStderr:\n${stderr}` : ''}`,
  );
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
  const cdpPort = await resolvePort('SCREENSHOT_CDP_PORT');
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
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    const chromeDiagnostics = attachProcessDiagnostics(chrome);

    await waitForUrl(`http://127.0.0.1:${cdpPort}/json/list`, {
      diagnostics: chromeDiagnostics,
    });
    const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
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

function parseOnlyGroups(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(
      [
        'Usage:',
        '  pnpm screenshot [-- --only <groups>]',
        '  pnpm screenshot -- --check-titles',
        '  pnpm screenshot -- --render-html <input.html> <output.png> [--width 390] [--height 844]',
        '',
        `Available --only groups (comma-separated): ${[...ALL_GROUPS].join(', ')}`,
      ].join('\n'),
    );
    process.exit(0);
  }

  const idx = argv.indexOf('--only');
  if (idx === -1) return null;

  const raw = argv[idx + 1];
  if (!raw || raw.startsWith('--')) {
    console.error(`Missing value for --only. Valid groups: ${[...ALL_GROUPS].join(', ')}`);
    process.exit(1);
  }

  const selected = new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const invalid = [...selected].filter((g) => !ALL_GROUPS.has(g));
  if (invalid.length > 0) {
    console.error(
      `Unknown --only group(s): ${invalid.join(', ')}. Valid groups: ${[...ALL_GROUPS].join(', ')}`,
    );
    process.exit(1);
  }
  return selected;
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

async function captureAppScreenshots(onlyGroups, { checkTitlesOnly = false } = {}) {
  if (!fs.existsSync(path.resolve(DIST_DIR))) {
    console.error(
      `Build output "${DIST_DIR}" not found. Run "${
        DIST_DIR === '.next' ? 'pnpm build' : `NEXT_DIST_DIR=${DIST_DIR} pnpm build`
      }" first.`,
    );
    process.exit(1);
  }

  const shouldRun = (group) => !onlyGroups || onlyGroups.has(group);
  const selectedDemoRoutes = checkTitlesOnly
    ? DEMO_ROUTE_CAPTURES
    : DEMO_ROUTE_CAPTURES.filter((c) => shouldRun(c.group));
  const needsDemoSeed =
    checkTitlesOnly ||
    selectedDemoRoutes.length > 0 ||
    shouldRun('historico-multi') ||
    shouldRun('curso-horas');

  if (!checkTitlesOnly) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  const port = await resolvePort('SCREENSHOT_PORT');
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn(resolveNextBin(), ['start', '-H', '127.0.0.1', '-p', String(port)], {
    stdio: ['ignore', 'ignore', 'pipe'],
    detached: false,
    env: process.env,
  });
  const serverDiagnostics = attachProcessDiagnostics(server);

  try {
    await waitForUrl(baseUrl, { diagnostics: serverDiagnostics });

    await withChromiumCdp(async ({ cdp, setViewport, navigateAndWait, captureTo }) => {
      // Fix browser clock to a weekday (Wed 2026-12-02 09:00 local) so demo data always
      // renders the "hoje" (bg-navy) card and future Agenda items ("próxima avaliação" hero).
      const fixedDemoNowMs = new Date(2026, 11, 2, 9, 0, 0).getTime();
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `(() => {
          const fixedNow = ${fixedDemoNowMs};
          const RealDate = Date;
          class FixedDate extends RealDate {
            constructor(...args) {
              if (args.length === 0) super(fixedNow);
              else super(...args);
            }
            static now() {
              return fixedNow;
            }
          }
          window.Date = FixedDate;
        })();`,
      });

      async function gotoRoute(route) {
        await navigateAndWait(`${baseUrl}${route}`);
        const { result } = await cdp.send('Runtime.evaluate', {
          expression: `(() => {
            const hasNextError = Boolean(document.getElementById('__next_error__'));
            const bodyText = (document.body?.innerText || '').trim();
            const is404 =
              bodyText.includes('This page could not be found.') ||
              /^404\\b/.test(bodyText);
            return hasNextError || is404 ? bodyText.slice(0, 160) : '';
          })()`,
          returnByValue: true,
        });
        if (result?.value) {
          throw new Error(
            `Route "${route}" rendered an error/404 page ("${result.value}"). Rebuild cleanly (or set NEXT_DIST_DIR=.next-screenshot if "next dev" is running concurrently).`,
          );
        }
      }

      async function assertDocumentTitle(route, expectedTitle) {
        if (!expectedTitle) return;
        const { result } = await cdp.send('Runtime.evaluate', {
          expression: 'document.title',
          returnByValue: true,
        });
        const actual = String(result?.value ?? '');
        if (actual !== expectedTitle) {
          throw new Error(
            `Title mismatch on ${route}: expected "${expectedTitle}", received "${actual}"`,
          );
        }
        console.log(`Title OK ${route} -> "${actual}"`);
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

      async function setInputValue(selector, value) {
        const { result } = await cdp.send('Runtime.evaluate', {
          expression: `(() => {
            const el = document.querySelector(${JSON.stringify(selector)});
            if (!el) return false;
            const proto = el.tagName === 'TEXTAREA'
              ? window.HTMLTextAreaElement.prototype
              : el.tagName === 'SELECT'
                ? window.HTMLSelectElement.prototype
                : window.HTMLInputElement.prototype;
            const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
            if (setter) setter.call(el, ${JSON.stringify(value)});
            else el.value = ${JSON.stringify(value)};
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          })()`,
          returnByValue: true,
        });
        return Boolean(result?.value);
      }

      async function setThemeDark(isDark) {
        await cdp.send('Runtime.evaluate', {
          expression: `document.documentElement.classList.toggle('dark', ${JSON.stringify(isDark)})`,
        });
        await sleep(200);
      }

      async function captureOnboardingStep(prefix) {
        await setThemeDark(true);
        await setViewport(390, 844, true);
        await capture(`${prefix}-mobile.png`, true);
        await setViewport(1280, 900, false);
        await capture(`${prefix}-desktop.png`, false);

        await setThemeDark(false);
        await setViewport(390, 844, true);
        await capture(`${prefix}-mobile-light.png`, true);
        await setViewport(1280, 900, false);
        await capture(`${prefix}-desktop-light.png`, false);

        await setThemeDark(true);
      }

      if (checkTitlesOnly) {
        await setViewport(1280, 900, false);
        await gotoRoute('/grade');
        await assertDocumentTitle('/grade (onboarding)', 'Semestra');

        await gotoRoute('/');
        const loadedDemo = await clickButtonMatching(
          'explorar demonstração|carregar dados de demonstração',
        );
        if (!loadedDemo) {
          throw new Error('Demo seed button not found on onboarding screen.');
        }
        await sleep(1400);
        await clickButtonMatching('entendi|fechar');
        await sleep(400);

        for (const entry of [...DEMO_ROUTE_CAPTURES, ...EXTRA_TITLE_CHECK_ROUTES]) {
          await gotoRoute(entry.route);
          await assertDocumentTitle(entry.route, entry.expectedTitle);
        }
        return;
      }

      // 1. Onboarding — Etapas 1, 2, 2-IA e 3 (Dark + White Mode, Mobile + Desktop)
      if (shouldRun('onboarding')) {
        await setViewport(390, 844, true);
        await gotoRoute('/');
        await assertDocumentTitle('/ (onboarding)', 'Semestra');
        await captureOnboardingStep('onboarding-1');

        await setViewport(390, 844, true);
        await setInputValue('#onboarding-faculdade', 'Universidade Federal Fluminense');
        await setInputValue('#onboarding-curso', 'Engenharia de Software');
        await setInputValue('#onboarding-semestre', '2026.2');
        await setInputValue('#onboarding-limite-faltas', '25');
        await sleep(150);
        await clickButtonMatching('continuar');
        await sleep(400);
        await captureOnboardingStep('onboarding-2');

        await setViewport(390, 844, true);
        await clickButtonMatching('continuar');
        await sleep(400);
        await setInputValue('#onboarding-matriz-json-input', SAMPLE_MATRIZ_JSON);
        await sleep(300);
        await setThemeDark(true);
        await setViewport(390, 844, true);
        await capture('onboarding-2-ia-mobile.png', true);
        await setThemeDark(false);
        await setViewport(390, 844, true);
        await capture('onboarding-2-ia-mobile-light.png', true);
        await setThemeDark(true);

        await clickButtonMatching('continuar');
        await sleep(400);
        for (const nome of [
          'Estruturas de Dados II',
          'Banco de Dados I',
          'Cálculo Numérico',
          'Redes de Computadores',
        ]) {
          await clickButtonMatching(nome);
        }
        await sleep(250);
        await captureOnboardingStep('onboarding-3');
      }

      // Load demo seed for main app routes
      if (needsDemoSeed) {
        await setViewport(390, 844, true);
        await gotoRoute('/');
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
      }

      // 2 & 3. Demo routes — Dark Mode (Mobile + Desktop)
      if (selectedDemoRoutes.length > 0) {
        for (const entry of selectedDemoRoutes) {
          await setViewport(390, 844, true);
          await gotoRoute(entry.route);
          await assertDocumentTitle(entry.route, entry.expectedTitle);
          if (entry.fillMatrizJson) {
            await setInputValue('#matriz-json-input', SAMPLE_MATRIZ_JSON);
            await sleep(300);
          }
          await capture(`${entry.prefix}-mobile.png`, true);
          if (entry.captureAgendaTab && (await clickButtonMatching('^agenda$'))) {
            await sleep(500);
            await setViewport(390, 844, true);
            await capture('agenda-mobile.png', true);
          }
        }

        for (const entry of selectedDemoRoutes) {
          if (!entry.desktop) continue;
          await setViewport(1280, 900, false);
          await gotoRoute(entry.route);
          await capture(`${entry.prefix}-desktop.png`, false);
        }

        // 4. Switch to White Mode via Ajustes theme toggle (exercises real theme persistence + toast)
        await setViewport(1280, 900, false);
        await gotoRoute('/ajustes');
        const switchedLight = await clickButtonMatching(
          'claro',
          'i',
          '[aria-label="Tema da interface"]',
        );
        if (!switchedLight) {
          throw new Error(
            'White Mode toggle ("Claro") not found on /ajustes — aborting to avoid saving dark-mode screenshots as *-light.png.',
          );
        }
        await sleep(500);

        // 5. White Mode — Mobile screens (capture /ajustes first while theme-change toast is visible)
        const ajustesEntry = selectedDemoRoutes.find((e) => e.group === 'ajustes');
        if (ajustesEntry) {
          await setViewport(390, 844, true);
          await capture('ajustes-mobile-light.png', true);
        }

        for (const entry of selectedDemoRoutes) {
          if (entry.group === 'ajustes') continue;
          await setViewport(390, 844, true);
          await gotoRoute(entry.route);
          if (entry.fillMatrizJson) {
            await setInputValue('#matriz-json-input', SAMPLE_MATRIZ_JSON);
            await sleep(300);
          }
          await capture(`${entry.prefix}-mobile-light.png`, true);
          if (entry.captureAgendaTab && (await clickButtonMatching('^agenda$'))) {
            await sleep(500);
            await setViewport(390, 844, true);
            await capture('agenda-mobile-light.png', true);
          }
        }

        // 6. White Mode — Desktop screens
        for (const entry of selectedDemoRoutes) {
          if (!entry.desktop) continue;
          await setViewport(1280, 900, false);
          await gotoRoute(entry.route);
          await capture(`${entry.prefix}-desktop-light.png`, false);
        }
      }

      // 7. Histórico multi-semestre (lança 2 semestres adicionais e captura Dark + White Mode)
      if (shouldRun('historico-multi')) {
        await setViewport(1280, 900, false);
        await gotoRoute('/historico');
        for (const registro of [
          { nome: 'Estruturas de Dados I', semestre: '2025.2', nota: '7.8' },
          { nome: 'Cálculo I', semestre: '2025.1', nota: '7.4' },
        ]) {
          if (await clickButtonMatching('lançar histórico')) {
            await sleep(250);
            await setInputValue('#rapido-nome', registro.nome);
            await setInputValue('#rapido-semestre', registro.semestre);
            await setInputValue('#rapido-nota', registro.nota);
            await sleep(150);
            await clickButtonMatching('salvar no histórico');
            await sleep(350);
          }
        }

        await setThemeDark(false);
        await setViewport(390, 844, true);
        await capture('historico-mobile-light.png', true);
        await setViewport(1280, 900, false);
        await capture('historico-desktop-light.png', false);

        await setThemeDark(true);
        await setViewport(390, 844, true);
        await capture('historico-mobile.png', true);
        await setViewport(1280, 900, false);
        await capture('historico-desktop.png', false);
      }

      // 7b. Horas Complementares populado (cadastra 3 atividades e captura Dark + White Mode, Mobile + Desktop)
      if (shouldRun('curso-horas')) {
        await setViewport(1280, 900, false);
        await gotoRoute('/curso?tab=complementares');
        for (const atividade of [
          {
            titulo: 'Monitoria de Estruturas de Dados',
            categoria: 'Ensino',
            horas: '60',
            data: '2025-11-12',
            link: 'https://comprovantes.uff.br/monitoria-ed',
          },
          {
            titulo: 'Curso de TypeScript Avançado',
            categoria: 'Curso',
            horas: '40',
            data: '2026-03-02',
            link: 'https://comprovantes.uff.br/ts-avancado',
          },
          {
            titulo: 'Semana da Computação UFF',
            categoria: 'Evento',
            horas: '20',
            data: '2026-05-14',
            link: '',
          },
        ]) {
          if (await clickButtonMatching('registrar atividade')) {
            await sleep(250);
            await setInputValue('#ac-titulo', atividade.titulo);
            await setInputValue('#ac-categoria', atividade.categoria);
            await setInputValue('#ac-horas', atividade.horas);
            await setInputValue('#ac-data', atividade.data);
            if (atividade.link) {
              await setInputValue('#ac-comprovante', atividade.link);
            }
            await sleep(150);
            await clickButtonMatching('salvar atividade');
            await sleep(350);
          }
        }

        await setThemeDark(true);
        await setViewport(390, 844, true);
        await capture('curso-horas-mobile.png', true);
        await setViewport(1280, 900, false);
        await capture('curso-horas-desktop.png', false);

        await setThemeDark(false);
        await setViewport(390, 844, true);
        await capture('curso-horas-mobile-light.png', true);
        await setViewport(1280, 900, false);
        await capture('curso-horas-desktop-light.png', false);
        await setThemeDark(true);
      }

      // 8. Estado Vazio de /curso (sem matriz importada — Dark + Light)
      if (shouldRun('curso-vazio')) {
        await cdp.send('Runtime.evaluate', {
          expression: `new Promise((resolve) => {
            const req = indexedDB.deleteDatabase('semestra-db');
            req.onsuccess = () => resolve(true);
            req.onerror = () => resolve(false);
            req.onblocked = () => resolve(false);
          })`,
          awaitPromise: true,
        });
        await setViewport(390, 844, true);
        await gotoRoute('/');
        await setInputValue('#onboarding-faculdade', 'Universidade Federal Fluminense');
        await setInputValue('#onboarding-curso', 'Engenharia de Software');
        await setInputValue('#onboarding-semestre', '2026.2');
        await sleep(150);
        await clickButtonMatching('continuar');
        await sleep(400);
        await clickButtonMatching('adicionar matérias depois');
        await sleep(250);
        await clickButtonMatching('começar semestre');
        await sleep(900);
        await clickButtonMatching('entendi|fechar');
        await sleep(300);
        await gotoRoute('/curso');
        await setThemeDark(true);
        await setViewport(390, 844, true);
        await capture('curso-vazio-mobile.png', true);
        await setThemeDark(false);
        await setViewport(390, 844, true);
        await capture('curso-vazio-mobile-light.png', true);
      }
    });
  } finally {
    server.kill('SIGTERM');
    await sleep(300);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const renderHtmlOpts = parseRenderHtmlArgs(argv);
  if (renderHtmlOpts) {
    await renderHtmlFile(renderHtmlOpts);
    return;
  }
  if (argv.includes('--check-titles')) {
    await captureAppScreenshots(null, { checkTitlesOnly: true });
    return;
  }
  const onlyGroups = parseOnlyGroups(argv);
  await captureAppScreenshots(onlyGroups);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
