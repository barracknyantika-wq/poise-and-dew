// Screenshots and motion captures of the member app into docs/design/built/.
// Uses the locally installed Chrome over the DevTools protocol (Node's built-in WebSocket)
// and ffmpeg for stitching. No npm dependencies.
//
//   node scripts/capture.mjs            all captures
//   CHROME_PATH=... FFMPEG=... to override binaries
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const memberDir = join(root, 'apps', 'member');
const outDir = join(root, 'docs', 'design', 'built');
const targetsDir = join(root, 'docs', 'design', 'screens', 'Poise_and_Dew_Screens');
const PORT = 4321;
const CDP_PORT = 9333;
const BASE = `http://127.0.0.1:${PORT}/`;
const NOW = encodeURIComponent('2026-12-22T11:30:00+03:00'); // the design's Tuesday, 3 h before the visit
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const CHROME =
  process.env.CHROME_PATH ??
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
  ].find((p) => existsSync(p));

const SCREENS = [
  ['01', 'splash', '01_Splash.png'],
  ['02', 'survey', '02_Welcome_survey.png'],
  ['03', 'today', '03_Today.png'],
  ['04', 'calendar', '04_Calendar.png'],
  ['05', 'routines', '05_Routines.png'],
  ['06', 'reminders', '06_Reminders.png'],
  ['07', 'me', '07_Me.png'],
  ['08', 'membership', '08_Membership.png'],
];

const isWin = process.platform === 'win32';
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice(7).split(',')) : null;
const want = (section) => !only || only.has(section);
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: isWin, ...opts });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed`);
};
const ensure = (d) => mkdirSync(d, { recursive: true });

// ---- 1. Build the capture variant (enables ?screen=, ?now=, ?ticks=) and serve it ----
console.log('Building capture build...');
run('npx', ['vite', 'build', '--outDir', 'dist-capture', '--emptyOutDir'], {
  cwd: memberDir,
  env: { ...process.env, VITE_CAPTURE: 'true' },
});
const server = spawn(
  'npx',
  [
    'vite',
    'preview',
    '--outDir',
    'dist-capture',
    '--host',
    '127.0.0.1',
    '--port',
    String(PORT),
    '--strictPort',
  ],
  {
    cwd: memberDir,
    shell: isWin,
    stdio: 'ignore',
  },
);

async function waitFor(url, tries = 160) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
    } catch {
      /* not up yet */
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

// ---- 2. Chrome over CDP ----
if (!CHROME) throw new Error('Chrome not found. Set CHROME_PATH.');
const profile = join(tmpdir(), `pnd-capture-${Date.now()}`);
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${profile}`,
    '--hide-scrollbars',
    '--mute-audio',
    '--no-first-run',
    '--force-color-profile=srgb',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

let ws;
let nextId = 1;
const pending = new Map();
const listeners = new Map();
function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((res, rej) => pending.set(id, { res, rej }));
}
function on(event, fn) {
  listeners.set(event, fn);
}
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
}
async function navigate(query, settle = 1600) {
  const loaded = new Promise((res) => on('Page.loadEventFired', res));
  await send('Page.navigate', { url: `${BASE}?${query}` });
  await loaded;
  await evaluate('document.fonts.ready.then(() => true)');
  await sleep(settle); // let entrance staggers finish
}
async function screenshot(file) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(file, Buffer.from(data, 'base64'));
}
async function rect(selector) {
  return evaluate(
    `(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`,
  );
}

/** Record a screencast while `actions` run; returns frames with timestamps. */
async function screencast(actions) {
  const frames = [];
  on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    frames.push({ data, t: metadata.timestamp });
    send('Page.screencastFrameAck', { sessionId });
  });
  await send('Page.startScreencast', {
    format: 'png',
    everyNthFrame: 1,
    maxWidth: 780,
    maxHeight: 1688,
  });
  await actions();
  await send('Page.stopScreencast');
  listeners.delete('Page.screencastFrame');
  return frames;
}

/**
 * Write frames + an ffmpeg concat list with real durations, then encode a GIF and an MP4.
 * `crop` is in CSS pixels; it is scaled to the screencast frame size and clamped to it.
 */
function encode(frames, dir, name, crop) {
  const first = Buffer.from(frames[0].data, 'base64');
  const frameW = first.readUInt32BE(16);
  const frameH = first.readUInt32BE(20);
  const k = frameW / 390;
  let px = null;
  if (crop) {
    const x = Math.max(0, Math.round(crop.x * k));
    const y = Math.max(0, Math.round(crop.y * k));
    const w = Math.min(frameW - x, Math.round(crop.w * k)) & ~1;
    const h = Math.min(frameH - y, Math.round(crop.h * k)) & ~1;
    px = { x, y, w, h };
  }
  rmSync(dir, { recursive: true, force: true });
  ensure(dir);
  const lines = [];
  frames.forEach((f, i) => {
    const file = `f${String(i).padStart(4, '0')}.png`;
    writeFileSync(join(dir, file), Buffer.from(f.data, 'base64'));
    const next = frames[i + 1];
    const dur = next ? Math.max(0.016, next.t - f.t) : 0.5;
    lines.push(`file '${file}'`, `duration ${dur.toFixed(3)}`);
  });
  lines.push(`file 'f${String(frames.length - 1).padStart(4, '0')}.png'`);
  writeFileSync(join(dir, 'frames.txt'), lines.join('\n'));
  const cropF = px ? `crop=${px.w}:${px.h}:${px.x}:${px.y},` : '';
  run(
    FFMPEG,
    [
      '-v',
      'error',
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      'frames.txt',
      '-vf',
      `${cropF}fps=30,scale=iw:-2:flags=lanczos,format=yuv420p`,
      '-movflags',
      '+faststart',
      join('..', `${name}.mp4`),
    ],
    { cwd: dir },
  );
  run(
    FFMPEG,
    [
      '-v',
      'error',
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      'frames.txt',
      '-vf',
      `${cropF}fps=25,scale='min(480,iw)':-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a`,
      join('..', `${name}.gif`),
    ],
    { cwd: dir },
  );
}

try {
  await waitFor(BASE);
  await waitFor(`http://127.0.0.1:${CDP_PORT}/json/version`);
  const target = await (
    await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?about:blank`, { method: 'PUT' })
  ).json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message));
      else res(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      listeners.get(msg.method)(msg.params);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  if (want('screens')) {
    // ---- 3. Screens, then side-by-side comparisons ----
    for (const sub of ['screens', 'screens-reduced', 'compare']) ensure(join(outDir, sub));
    for (const [num, screen] of SCREENS) {
      await navigate(`screen=${screen}&now=${NOW}`);
      await screenshot(join(outDir, 'screens', `${num}_${screen}.png`));
      console.log(`screen ${num} ${screen}`);
    }
    for (const [num, screen, target] of SCREENS) {
      run(FFMPEG, [
        '-v',
        'error',
        '-y',
        '-i',
        join(targetsDir, target),
        '-i',
        join(outDir, 'screens', `${num}_${screen}.png`),
        '-filter_complex',
        '[0:v]scale=780:1688,pad=820:1688:0:0:color=0xEBD8D6[a];[1:v]scale=780:1688[b];[a][b]hstack=inputs=2',
        join(outDir, 'compare', `${num}_${screen}_target-vs-built.png`),
      ]);
    }
  }

  if (want('lounge')) {
    // Today scrolled to the For you cards (task 1.6).
    await navigate(`screen=today&now=${NOW}`);
    await evaluate(
      `(() => { const el = document.querySelector('[aria-label="For you"]'); window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 320 }); return true; })()`,
    );
    await sleep(500);
    await screenshot(join(outDir, 'screens', '03b_today_for_you.png'));
    console.log('screen 03b today_for_you');
    // ---- 3b. Community Lounge and Care gates (task 1.6), from the fake access presets ----
    ensure(join(outDir, 'screens'));
    const LOUNGE = [
      ['09', 'lounge_locked', 'lounge=essential'],
      ['10', 'lounge_join', 'lounge=join'],
      ['11', 'lounge_member', 'lounge=member'],
      ['12', 'care_locked', 'lounge=member&lounge_tab=care'],
      ['13', 'care_consent', 'lounge=consent&lounge_tab=care'],
      ['14', 'lounge_coming_soon', 'lounge=off'],
    ];
    for (const [num, name, query] of LOUNGE) {
      await navigate(`screen=lounge&${query}&now=${NOW}`);
      await screenshot(join(outDir, 'screens', `${num}_${name}.png`));
      console.log(`screen ${num} ${name}`);
    }
  }

  if (want('reduced')) {
    // ---- 4. Reduced motion pass ----
    await send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    for (const [num, screen] of SCREENS) {
      await navigate(`screen=${screen}&now=${NOW}`, 900);
      await screenshot(join(outDir, 'screens-reduced', `${num}_${screen}.png`));
    }
    await send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }],
    });
  }

  if (want('dewdrop')) {
    // ---- 5. Motion: dewdrop fill 0 -> 4 (ripple each tick, shimmer + petals at 100%) ----
    await navigate(`screen=today&now=${NOW}&ticks=0`, 1800);
    const card = await rect('[role="progressbar"]');
    const dropFrames = await screencast(async () => {
      await sleep(500);
      for (let i = 0; i < 4; i++) {
        await evaluate(`document.querySelectorAll('[role="checkbox"]')[${i}].click(), true`);
        await sleep(i === 3 ? 3200 : 1100);
      }
    });
    // Crop around the glow card (screencast frames are in device pixels).
    const cardRect = await evaluate(
      `(() => { const r = document.querySelector('[data-capture="glow-card"]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`,
    );
    const pad = 16;
    encode(dropFrames, join(outDir, 'motion', 'dewdrop'), 'dewdrop', {
      x: cardRect.x - pad,
      y: cardRect.y - pad - 40,
      w: cardRect.w + pad * 2,
      h: cardRect.h + pad * 2 + 40,
    });
    console.log(
      `dewdrop: ${dropFrames.length} frames (drop at ${Math.round(card.x)},${Math.round(card.y)})`,
    );
  }

  if (want('nav')) {
    // ---- 6. Motion: bottom nav pill glide across all five tabs ----
    await navigate(`screen=today&now=${NOW}`, 1600);
    const navFrames = await screencast(async () => {
      await sleep(400);
      for (const label of ['Calendar', 'Routines', 'Reminders', 'Me', 'Today']) {
        await evaluate(
          `[...document.querySelectorAll('nav[aria-label="Main"] button')].find(b => b.textContent.trim() === ${JSON.stringify(label)}).click(), true`,
        );
        await sleep(900);
      }
    });
    const navRect = await rect('nav[aria-label="Main"]');
    encode(navFrames, join(outDir, 'motion', 'nav'), 'nav', {
      x: 0,
      y: navRect.y,
      w: 390,
      h: navRect.h,
    });
    encode(navFrames, join(outDir, 'motion', 'nav-full'), 'nav-full');
    console.log(`nav: ${navFrames.length} frames`);
  }

  if (want('smoothness')) {
    // ---- 7. Smoothness probes: rAF frame times (idle baseline vs dewdrop fill, 1x and 4x CPU) ----
    const probeScript = (clicks) => `new Promise((resolve) => {
    const deltas = []; let last = performance.now(); let running = true;
    const loop = (t) => { deltas.push(t - last); last = t; if (running) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    const boxes = document.querySelectorAll('[role="checkbox"]');
    if (${clicks}) [0, 1, 2, 3].forEach((i) => setTimeout(() => boxes[i].click(), 300 + i * 900));
    setTimeout(() => {
      running = false;
      const d = deltas.slice(2).sort((a, b) => a - b);
      const pct = (q) => Math.round(d[Math.min(d.length - 1, Math.floor(d.length * q))] * 10) / 10;
      resolve({ frames: d.length, fps: Math.round((d.length / 6.4) * 10) / 10, median: pct(0.5), p95: pct(0.95), worst: Math.round(d[d.length - 1]), over20ms: d.filter((x) => x > 20).length });
    }, 6400);
  })`;
    const probes = {};
    for (const [name, rate, clicks] of [
      ['idle_1x', 1, false],
      ['fill_1x', 1, true],
      ['idle_4x', 4, false],
      ['fill_4x', 4, true],
    ]) {
      await send('Emulation.setCPUThrottlingRate', { rate });
      await navigate(`screen=today&now=${NOW}&ticks=0`, 2500);
      probes[name] = await evaluate(probeScript(clicks));
    }
    await send('Emulation.setCPUThrottlingRate', { rate: 1 });
    writeFileSync(
      join(outDir, 'smoothness.json'),
      JSON.stringify(
        {
          note: 'Headless desktop Chrome (this laptop), requestAnimationFrame deltas in ms over 6.4 s. fill = dewdrop 0->4 with ripple, wave, shimmer and petals. 4x = CPU throttled. Indicative only; confirm on a real mid-range phone.',
          ...probes,
        },
        null,
        2,
      ),
    );
    console.log('smoothness', JSON.stringify(probes));
  }

  // ---- 8. Motion: cold-start loading screen (record from before the page loads) ----
  if (want('splash')) {
    await navigate('screen=today&splash=0', 300); // warm the cache so fonts and assets are ready
    let navAt = 0;
    const recorded = await screencast(async () => {
      await sleep(150);
      navAt = Date.now() / 1000;
      await send('Page.navigate', { url: `${BASE}?splash=1&now=${NOW}` });
      await sleep(3600);
    });
    // Drop frames of the previous page painted before the navigation started.
    const splashFrames = recorded.filter((f) => f.t >= navAt + 0.1);
    encode(splashFrames, join(outDir, 'motion', 'splash'), 'splash');
    console.log(`splash: ${splashFrames.length} frames`);
  }
  // ---- 9. Font pairings (task 1.1b, dev-only ?font=): Today, Calendar, Me in each option ----
  if (want('fonts')) {
    const fontsDir = join(outDir, 'fonts');
    ensure(fontsDir);
    const FONTS = [
      ['current', 'Current  -  Cormorant Garamond + Inter'],
      ['a', 'Option a  -  Fraunces + DM Sans'],
      ['b', 'Option b  -  Playfair Display + Plus Jakarta Sans'],
      ['c', 'Option c  -  Instrument Serif + Figtree'],
    ];
    const FONT_SCREENS = ['today', 'calendar', 'me'];
    for (const [font] of FONTS) {
      for (const screen of FONT_SCREENS) {
        await navigate(`screen=${screen}&now=${NOW}&font=${font}`, 2200);
        await screenshot(join(fontsDir, `${screen}-${font}.png`));
        if (screen !== 'today') {
          // Full length for review: grow the viewport to the page height, capture, restore.
          const height = await evaluate('document.documentElement.scrollHeight');
          await send('Emulation.setDeviceMetricsOverride', {
            width: 390,
            height,
            deviceScaleFactor: 2,
            mobile: true,
          });
          await sleep(400);
          await screenshot(join(fontsDir, `${screen}-${font}-full.png`));
          await send('Emulation.setDeviceMetricsOverride', {
            width: 390,
            height: 844,
            deviceScaleFactor: 2,
            mobile: true,
          });
        }
      }
      console.log(`fonts ${font}`);
    }
    // One labelled, side-by-side sheet per screen (no shell: keeps the filter quoting intact).
    const labelFont = isWin
      ? 'C\\:/Windows/Fonts/segoeui.ttf'
      : '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
    for (const screen of FONT_SCREENS) {
      const inputs = FONTS.flatMap(([font]) => ['-i', join(fontsDir, `${screen}-${font}.png`)]);
      const cols = FONTS.map(
        ([, label], i) =>
          `[${i}:v]pad=800:1776:10:88:color=0xEBD8D6,drawtext=fontfile='${labelFont}':text='${label}':fontcolor=0x3B2230:fontsize=30:x=24:y=30[c${i}]`,
      ).join(';');
      const r = spawnSync(
        FFMPEG,
        [
          '-v',
          'error',
          '-y',
          ...inputs,
          '-filter_complex',
          `${cols};[c0][c1][c2][c3]hstack=inputs=4`,
          join(fontsDir, `${screen}_current-a-b-c.png`),
        ],
        { stdio: 'inherit' },
      );
      if (r.status !== 0) throw new Error(`font sheet for ${screen} failed`);
    }
  }
  // ---- 10. Sign in flow (capture build uses the fake auth API; ?auth=signed_out) ----
  if (want('auth')) {
    const authDir = join(outDir, 'auth');
    ensure(authDir);
    const click = (label) =>
      evaluate(
        `(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === ${JSON.stringify(label)}); b.click(); return true; })()`,
      );
    const typeInto = async (label, text) => {
      await evaluate(
        `(() => { const l = [...document.querySelectorAll('label')].find((x) => x.textContent.trim() === ${JSON.stringify(label)}); document.getElementById(l.htmlFor).focus(); return true; })()`,
      );
      await send('Input.insertText', { text });
    };
    const metrics = (width, height) =>
      send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 2,
        mobile: true,
      });
    // Every visible control must be at least 44 x 44 px; fail the capture otherwise.
    const auditTargets = async (screenName) => {
      const small =
        await evaluate(`(() => [...document.querySelectorAll('button, input, a, [role="switch"]')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; })
        .map((el) => { const r = el.getBoundingClientRect(); return { name: (el.getAttribute('aria-label') || el.textContent || el.type || '').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) }; })
        .filter((t) => t.w < 44 || t.h < 44))()`);
      if (small.length)
        throw new Error(`${screenName}: targets under 44 px ${JSON.stringify(small)}`);
    };
    // Contrast check input: the hero with its words hidden, plus where the words sit.
    const heroContrastSample = async (file) => {
      const boxes = await evaluate(`(() => {
        const hero = document.querySelector('[data-testid="auth-hero"]');
        const words = [...hero.querySelectorAll('p, h1')];
        const out = words.map((el) => { const r = el.getBoundingClientRect(); return { text: el.textContent, x: r.x, y: r.y, w: r.width, h: r.height }; });
        words.forEach((el) => (el.style.color = 'transparent', el.style.textShadow = 'none'));
        return out;
      })()`);
      await sleep(100);
      await screenshot(file);
      await evaluate(
        `(() => { document.querySelectorAll('[data-testid="auth-hero"] p, [data-testid="auth-hero"] h1').forEach((el) => (el.style.color = '', el.style.textShadow = '')); return true; })()`,
      );
      return boxes;
    };
    const contrast = {};
    const sampleDir = join(root, 'node_modules', '.cache', 'capture-contrast');
    ensure(sampleDir);

    for (const f of readdirSync(authDir)) if (f.endsWith('.png')) rmSync(join(authDir, f));

    await navigate(`auth=signed_out&splash=0&now=${NOW}`, 2200);
    await screenshot(join(authDir, '1-welcome.png'));
    await auditTargets('welcome');
    contrast.welcome = await heroContrastSample(join(sampleDir, 'welcome.png'));

    await click('Sign in');
    await sleep(1200);
    await screenshot(join(authDir, '2-sign-in.png'));
    await auditTargets('sign in');
    contrast.sign_in = await heroContrastSample(join(sampleDir, 'sign_in.png'));

    // Keyboard open: focus the password field and shrink the viewport as the keyboard does.
    await metrics(390, 520);
    await sleep(300);
    await evaluate(
      `(() => { const l = [...document.querySelectorAll('label')].find((x) => x.textContent.trim() === 'Password'); document.getElementById(l.htmlFor).focus(); return true; })()`,
    );
    await send('Input.insertText', { text: 'glow' });
    await sleep(1100);
    await screenshot(join(sampleDir, 'keyboard-raw.png'));
    const kb = spawnSync(
      FFMPEG,
      [
        '-v',
        'error',
        '-y',
        '-i',
        join(sampleDir, 'keyboard-raw.png'),
        '-vf',
        'pad=780:1688:0:0:color=0xD8CFD2',
        join(authDir, '6-sign-in-keyboard-open.png'),
      ],
      { stdio: 'inherit' },
    );
    if (kb.status !== 0) throw new Error('keyboard frame failed');
    await evaluate('(() => { document.activeElement.blur(); return true; })()');
    await metrics(390, 844);
    await sleep(900);

    await click('Create an account');
    await sleep(1200);
    await screenshot(join(authDir, '3-sign-up.png'));
    await auditTargets('sign up');

    await click('Sign in');
    await sleep(1000);
    await click('Forgot password?');
    await sleep(1200);
    await screenshot(join(authDir, '4-forgot-password.png'));
    await auditTargets('forgot password');
    await typeInto('Email', 'amara@example.test');
    await evaluate('(() => { document.activeElement.blur(); return true; })()');
    await click('Send me a code');
    await sleep(1400);
    await screenshot(join(authDir, '5-check-your-email.png'));
    await auditTargets('check your email');
    contrast.verify = await heroContrastSample(join(sampleDir, 'verify.png'));

    // Narrowest supported phone.
    await metrics(360, 740);
    await navigate(`auth=signed_out&splash=0&now=${NOW}`, 1400);
    await click('Sign in');
    await sleep(1200);
    await screenshot(join(authDir, '7-sign-in-360.png'));
    await auditTargets('sign in 360');
    await metrics(390, 844);

    // On through sign up to the analytics consent screen.
    await navigate(`auth=signed_out&splash=0&now=${NOW}`, 1400);
    await click('Create an account');
    await sleep(1200);
    await typeInto('First name', 'Wanjiru');
    await typeInto('Email', 'wanjiru@example.test');
    await typeInto('Password', 'dew-every-day');
    await evaluate('(() => { document.activeElement.blur(); return true; })()');
    await click('Create account');
    await sleep(1400);
    await evaluate(
      `(() => { document.querySelector('[aria-label="Digit 1 of 6"]').focus(); return true; })()`,
    );
    await send('Input.insertText', { text: '123456' });
    await sleep(300);
    await click('Confirm my email');
    await sleep(1400);
    await screenshot(join(authDir, '8-analytics-consent.png'));
    writeFileSync(join(sampleDir, 'boxes.json'), JSON.stringify(contrast, null, 2));
    console.log(`contrast samples in ${sampleDir}`);
    console.log('auth screens captured');
  }
} finally {
  ws?.close();
  chrome.kill();
  if (isWin && server.pid)
    spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
  else server.kill();
  // Chrome can hold its profile for a moment after exiting; retry, then leave it to the OS.
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch {
    console.warn(`Could not remove temp profile ${profile}`);
  }
}
