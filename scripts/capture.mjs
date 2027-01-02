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
/** Task 1.8 sizes: a common phone and the narrowest supported one. */
const SIZES = [
  [390, 844],
  [360, 740],
];
/** A typical Android keyboard height (CSS px), for the keyboard-open captures. */
const KEYBOARD_PX = 290;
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

  if (want('today')) {
    // ---- 3c. Today tabs (task 1.7): Overview (top and scrolled), Routine, Progress, Visits ----
    ensure(join(outDir, 'screens'));
    for (const f of ['03b_today_for_you.png']) rmSync(join(outDir, 'screens', f), { force: true });
    const TODAY = [
      ['03', 'today', 'overview'],
      ['03b', 'today_routine', 'routine'],
      ['03c', 'today_progress', 'progress'],
      ['03d', 'today_visits', 'visits'],
    ];
    for (const [num, name, tab] of TODAY) {
      await navigate(`screen=today&today_tab=${tab}&now=${NOW}`);
      await screenshot(join(outDir, 'screens', `${num}_${name}.png`));
      console.log(`screen ${num} ${name}`);
    }
    await navigate(`screen=today&now=${NOW}`);
    await evaluate(
      `(() => { window.scrollTo({ top: document.body.scrollHeight }); return true; })()`,
    );
    await sleep(500);
    await screenshot(join(outDir, 'screens', '03e_today_overview_scrolled.png'));
    console.log('screen 03e today_overview_scrolled');
  }

  if (want('welcome')) {
    // ---- 3d. Photo Welcome (task 1.7): three slides, plus a pixel contrast check ----
    ensure(join(outDir, 'screens'));
    // Slides autoplay (task 1.8): swipe left i times with synthetic pointer events, then shoot
    // while the progress bar is part way through.
    const goToSlide = (i) =>
      evaluate(`(() => {
        const el = document.querySelector('[data-testid="welcome-photo"]');
        const fire = (type, x) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: 300, pointerId: 1 }));
        for (let k = 0; k < ${i}; k++) { fire('pointerdown', 300); fire('pointerup', 80); }
        return true;
      })()`);
    const holdSlide = (type) =>
      evaluate(`(() => {
        const el = document.querySelector('[data-testid="welcome-photo"]');
        el.dispatchEvent(new PointerEvent('${type}', { bubbles: true, clientX: 200, clientY: 300, pointerId: 2 }));
        return true;
      })()`);
    // White text over the photo: hide the words, screenshot, then find the lightest background
    // pixel under each line and compute WCAG contrast for the text colour (alpha included).
    const contrastCheck = async (label) => {
      const boxes = await evaluate(`(() => {
        const root = document.querySelector('[data-testid="welcome-photo"]');
        const vw = window.innerWidth;
        const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
        const els = [...root.querySelectorAll('p, h1, h2, nav button, p > button')].filter((el) => {
          const r = el.getBoundingClientRect();
          const [cr, cg, cb] = rgba(getComputedStyle(el).color);
          return r.width > 0 && r.left >= 0 && r.right <= vw && cr > 245 && cg > 245 && cb > 245 && !el.closest('[role="alert"], [role="status"]');
        });
        const out = els.map((el) => {
          const r = el.getBoundingClientRect();
          return { text: el.textContent.trim().slice(0, 40), x: r.x, y: r.y, w: r.width, h: r.height, alpha: rgba(getComputedStyle(el).color)[3] / 255 };
        });
        els.forEach((el) => (el.dataset.c = el.style.color, el.style.color = 'transparent'));
        return out;
      })()`);
      await sleep(150);
      const raw = join(tmpdir(), `welcome-contrast-${label}.png`);
      await screenshot(raw);
      await evaluate(
        `(() => { document.querySelectorAll('[data-c]').forEach((el) => { el.style.color = el.dataset.c; delete el.dataset.c; }); return true; })()`,
      );
      const lin = (c) => {
        const v = c / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      const results = [];
      for (const b of boxes) {
        const [x, y, w, h] = [b.x, b.y, b.w, b.h].map((n) => Math.max(0, Math.round(n * 2)));
        const r = spawnSync(
          FFMPEG,
          [
            '-v',
            'error',
            '-i',
            raw,
            '-vf',
            `crop=${w}:${h}:${x}:${y}`,
            '-f',
            'rawvideo',
            '-pix_fmt',
            'rgb24',
            '-',
          ],
          { maxBuffer: 64 * 1024 * 1024 },
        );
        if (r.status !== 0) throw new Error(`contrast crop failed for ${b.text}`);
        const px = r.stdout;
        const ratios = [];
        for (let i = 0; i + 2 < px.length; i += 3) {
          const bg = [px[i], px[i + 1], px[i + 2]];
          const fg = bg.map((c) => b.alpha * 255 + (1 - b.alpha) * c);
          const lf = lum(...fg);
          const lb = lum(...bg);
          ratios.push((Math.max(lf, lb) + 0.05) / (Math.min(lf, lb) + 0.05));
        }
        ratios.sort((p, q) => p - q);
        // Worst case, ignoring the lightest 0.5% of pixels (anti-aliased edges, sensor noise).
        const worst = ratios[Math.floor(ratios.length * 0.005)] ?? 21;
        results.push({ text: b.text, alpha: b.alpha, worst: Math.round(worst * 100) / 100 });
      }
      return results;
    };

    const contrast = {};
    for (const [w, h] of SIZES) {
      await metrics(w, h);
      for (const i of [0, 1, 2]) {
        await navigate(`auth=signed_out&splash=0&now=${NOW}`, 1200);
        await goToSlide(i);
        await sleep(2600);
        // Press and hold pauses autoplay, so the slide cannot change under the shot or the check.
        await holdSlide('pointerdown');
        await screenshot(join(outDir, 'screens', `15_welcome_slide_${i + 1}_${w}.png`));
        console.log(`screen 15 welcome slide ${i + 1} at ${w}`);
        if (w === 390) contrast[`slide_${i + 1}`] = await contrastCheck(`slide${i + 1}`);
        await holdSlide('pointerup');
      }
    }
    await metrics(390, 844);
    writeFileSync(
      join(outDir, 'screens', '15_welcome_contrast.json'),
      JSON.stringify(contrast, null, 2) + '\n',
    );
    const failing = Object.values(contrast)
      .flat()
      .filter((r) => r.text !== 'Poise and Dew' && r.worst < 4.5);
    console.log(
      `welcome contrast: lowest ${Math.min(
        ...Object.values(contrast)
          .flat()
          .map((r) => r.worst),
      )}:1`,
    );
    if (failing.length) throw new Error(`welcome text under 4.5:1 ${JSON.stringify(failing)}`);
  }

  if (want('task18')) {
    // ---- 3e. Task 1.8: sign up and sign in (idle and keyboard open), the five tab headers ----
    ensure(join(outDir, 'screens'));
    const shots = join(outDir, 'screens');
    const blur = () => evaluate('(() => { document.activeElement.blur(); return true; })()');
    // With the keyboard open, everything named must sit fully inside the visible area at once.
    const assertVisible = async (label) => {
      const rows = await evaluate(`(() => {
        const vh = window.innerHeight;
        const els = [document.querySelector('[aria-label="Account"] h2'), ...document.querySelectorAll('[aria-label="Account"] form input'), document.querySelector('[data-testid="pinned-action"] button')];
        return els.map((e) => { const r = e.getBoundingClientRect(); return { n: (e.getAttribute('autocomplete') || e.textContent).trim().slice(0, 24), top: Math.round(r.top), bottom: Math.round(r.bottom), vh, ok: r.top >= 0 && r.bottom <= vh + 0.5 }; });
      })()`);
      // Fields must also end above the pinned button, not slip under it.
      const pinTop = await evaluate(
        `(() => document.querySelector('[data-testid="pinned-action"]').getBoundingClientRect().top)()`,
      );
      const bad = rows.filter(
        (r, i) => !r.ok || (i > 0 && i < rows.length - 1 && r.bottom > pinTop + 0.5),
      );
      if (bad.length)
        throw new Error(
          `${label}: not all visible with the keyboard open ${JSON.stringify({ pinTop, rows })}`,
        );
      console.log(`${label}: heading, fields and button all visible (${rows.length} checked)`);
    };
    // Keyboard open: shrink the viewport by a keyboard's height, focus a field, then frame the
    // shot at full height with a grey block where the keyboard would be.
    const keyboardShot = async (w, h, field, text, name) => {
      await metrics(w, h - KEYBOARD_PX);
      await sleep(200);
      await typeInto(field, text);
      await sleep(1100);
      await assertVisible(name);
      const raw = join(tmpdir(), `${name}-raw.png`);
      await screenshot(raw);
      const r = spawnSync(
        FFMPEG,
        [
          '-v',
          'error',
          '-y',
          '-i',
          raw,
          '-vf',
          `pad=${w * 2}:${h * 2}:0:0:color=0xD8CFD2`,
          join(shots, `${name}.png`),
        ],
        { stdio: 'inherit' },
      );
      if (r.status !== 0) throw new Error(`keyboard frame failed for ${name}`);
      await blur();
      await metrics(w, h);
      await sleep(500);
    };

    for (const [w, h] of SIZES) {
      await metrics(w, h);
      await navigate(`auth=signed_out&splash=0&now=${NOW}`, 1200);
      await click('Get started');
      await sleep(1300);
      await screenshot(join(shots, `16_sign_up_idle_${w}.png`));
      await auditTargets(`sign up ${w}`);
      await keyboardShot(w, h, 'Email', 'wanjiru@', `16_sign_up_keyboard_${w}`);

      await navigate(`auth=signed_out&splash=0&now=${NOW}`, 1200);
      await click('Sign in');
      await sleep(1300);
      await screenshot(join(shots, `17_sign_in_idle_${w}.png`));
      await auditTargets(`sign in ${w}`);
      await keyboardShot(w, h, 'Password', 'glow', `17_sign_in_keyboard_${w}`);

      for (const [num, screen, query] of [
        ['18', 'today', ''],
        ['19', 'calendar', ''],
        ['20', 'routines', ''],
        ['21', 'lounge', '&lounge=member'],
        ['22', 'me', ''],
      ]) {
        await navigate(`screen=${screen}${query}&now=${NOW}`, 1400);
        // Today keeps its own avatar header (task 1.8b); the other four use PageHeader.
        const file =
          screen === 'today' ? `${num}_today_${w}.png` : `${num}_${screen}_header_${w}.png`;
        await screenshot(join(shots, file));
        console.log(`screen ${num} ${screen} header at ${w}`);
      }
    }
    await metrics(390, 844);
  }

  if (want('survey')) {
    // ---- 3f. Task 1.9: every survey step at 390 x 844 (plus the full height of long steps) ----
    ensure(join(outDir, 'screens'));
    const shots = join(outDir, 'screens');
    await metrics(390, 844);
    // Options hold a label and a detail line, so match on the start of the text.
    const pick = (text, nth = 0) =>
      evaluate(
        `(() => { const b = [...document.querySelectorAll('button')].filter((x) => x.textContent.trim().startsWith(${JSON.stringify(text)}))[${nth}]; b.click(); return true; })()`,
      );
    const fullHeight = async (file) => {
      const height = await evaluate('document.documentElement.scrollHeight');
      if (height <= 844) return;
      const { data } = await send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: 390, height, scale: 1 },
      });
      writeFileSync(file, Buffer.from(data, 'base64'));
    };
    const shot = async (name) => {
      await evaluate('(() => { window.scrollTo(0, 0); return true; })()');
      await sleep(300);
      await screenshot(join(shots, `23_survey_${name}_390.png`));
      await fullHeight(join(shots, `23_survey_${name}_390_full.png`));
      await auditTargets(`survey ${name}`);
      console.log(`survey ${name}`);
    };
    const next = async () => {
      await click('Continue');
      await sleep(700);
    };

    await navigate(`screen=survey&survey=empty&now=${NOW}`, 1200);
    await typeInto('What is your name?', 'Wanjiru');
    await evaluate('(() => { document.activeElement.blur(); return true; })()');
    await shot('step1');
    await next();
    await pick('Combination');
    await shot('step2');
    await next();
    // Task 1.14: hair pattern and nail type are picture cards.
    await evaluate(
      `(() => { document.querySelector('[data-testid="image-option-4c"]').click(); return true; })()`,
    );
    await pick('High Porosity');
    await pick('Balanced Scalp');
    await evaluate(
      `(() => { document.querySelector('[data-testid="image-option-enhanced"]').click(); return true; })()`,
    );
    await shot('step3');
    await next();
    await pick('Once a week', 0);
    await pick('Every 2 weeks', 1);
    await shot('step4');
    await next();
    await shot('step5_consent');
    await click('I agree');
    await sleep(500);
    await pick('Contact Allergies');
    await shot('step5');
    await next();
    await pick('Have a personalized beauty calendar.');
    await pick('Maintain consistency in beauty routines.');
    await shot('step6');
    await next();
    await shot('step7');
  }

  if (want('task110')) {
    // ---- 3g. Task 1.10: floating nav, Me, Membership, Checkout, Account and privacy ----
    ensure(join(outDir, 'screens'));
    const shots = join(outDir, 'screens');
    await metrics(390, 844);
    const wait = (ms) => sleep(ms);
    const press = (selector) =>
      evaluate(
        `(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.click(); return true; })()`,
      );
    const pressStarting = (text) =>
      evaluate(
        `(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)})); b.click(); return true; })()`,
      );
    const toTop = () => evaluate('(() => { window.scrollTo(0, 0); return true; })()');
    const toBottom = () =>
      evaluate(
        '(() => { window.scrollTo(0, document.documentElement.scrollHeight); return true; })()',
      );
    const navHidden = () =>
      evaluate(`document.querySelector('nav[aria-label="Main"]')?.dataset.hidden === 'true'`);
    // Task 1.10 asks for 48 px targets on the new screens (the 44 px audit stays for the rest).
    const audit48 = async (screenName) => {
      const small =
        await evaluate(`(() => [...document.querySelectorAll('button, input, a, [role="switch"], [role="tab"]')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[aria-hidden="true"]'); })
        .map((el) => { const r = el.getBoundingClientRect(); return { name: (el.getAttribute('aria-label') || el.textContent || el.type || '').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) }; })
        .filter((t) => t.w < 48 || t.h < 48))()`);
      if (small.length)
        throw new Error(`${screenName}: targets under 48 px ${JSON.stringify(small)}`);
    };
    const shot = async (name, { audit = true } = {}) => {
      await screenshot(join(shots, `24_${name}_390.png`));
      if (audit) await audit48(name);
      console.log(`task 1.10 ${name}`);
    };

    // The floating bar on each tab.
    for (const [screen, query] of [
      ['today', ''],
      ['calendar', ''],
      ['routines', ''],
      ['lounge', '&lounge=member'],
      ['me', ''],
    ]) {
      await navigate(`screen=${screen}${query}&now=${NOW}`, 1500);
      await screenshot(join(shots, `24_nav_${screen}_390.png`));
      if (await navHidden()) throw new Error(`${screen}: nav should be visible`);
      console.log(`task 1.10 nav on ${screen}`);
    }
    // A long list passing under the bar.
    await navigate(`screen=routines&now=${NOW}`, 1500);
    await evaluate('(() => { window.scrollTo(0, 520); return true; })()');
    await wait(500);
    await shot('nav_scrolled_routines', { audit: false });

    // Me, top and bottom.
    await navigate(`screen=me&now=${NOW}`, 1600);
    await shot('me_top');
    await toBottom();
    await wait(500);
    await shot('me_bottom');

    // Membership: the three plans, then Checkout.
    await navigate(`screen=membership&now=${NOW}`, 1500);
    for (const plan of ['Essential', 'Member', 'Pro']) {
      await click(plan);
      await wait(600);
      await toTop();
      await wait(200);
      await shot(`membership_${plan.toLowerCase()}`);
    }
    await click('Choose Pro');
    await wait(900);
    if (!(await navHidden())) throw new Error('checkout: nav should hide behind the sheet');
    await typeInto('M-Pesa phone number', '0212 34');
    await click('Pay');
    await wait(400);
    await evaluate('(() => { document.activeElement.blur(); return true; })()');
    await wait(300);
    await shot('checkout_mpesa_error');
    await click('Card');
    await wait(400);
    await click('Continue to Paystack');
    await wait(500);
    await shot('checkout_card');

    // Account and privacy, the health confirm sheet, the delete sheet.
    await navigate(`screen=account&now=${NOW}`, 1500);
    await shot('account_top');
    await toBottom();
    await wait(500);
    await shot('account_bottom');
    await toTop();
    await press('[role="switch"][aria-label="Health answers"]');
    await wait(600);
    await press('[role="switch"][aria-label="Health answers"]');
    await wait(900);
    await shot('health_confirm');
    await click('Keep them');
    await wait(700);
    await pressStarting('Delete my account');
    await wait(900);
    await shot('delete_sheet');

    // The keyboard open on the name field: the bar steps aside.
    await navigate(`screen=account&now=${NOW}`, 1500);
    await metrics(390, 844 - KEYBOARD_PX);
    await wait(300);
    await typeInto('First name', ' W');
    await wait(900);
    if (!(await navHidden())) throw new Error('keyboard: nav should be hidden');
    const raw = join(tmpdir(), '24_keyboard_account-raw.png');
    await screenshot(raw);
    run(FFMPEG, [
      '-v',
      'error',
      '-y',
      '-i',
      raw,
      '-vf',
      'pad=780:1688:0:0:color=0xD8CFD2',
      join(shots, '24_keyboard_account_390.png'),
    ]);
    console.log('task 1.10 keyboard open, nav hidden');
    await metrics(390, 844);

    // Legal placeholders.
    await navigate(`screen=terms&now=${NOW}`, 1200);
    await shot('terms');
    await navigate(`screen=privacy&now=${NOW}`, 1200);
    await shot('privacy');
  }

  if (want('task111')) {
    // ---- 3h. Task 1.11: Welcome, the terms line, the profile photo flow ----
    ensure(join(outDir, 'screens'));
    const shots = join(outDir, 'screens');
    await metrics(390, 844);
    const wait = (ms) => sleep(ms);
    const press = (selector) =>
      evaluate(
        `(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.click(); return true; })()`,
      );
    const audit48 = async (screenName) => {
      const small =
        await evaluate(`(() => [...document.querySelectorAll('button, input:not([type="file"]), a, [role="switch"], [role="tab"]')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[aria-hidden="true"]'); })
        .map((el) => { const r = el.getBoundingClientRect(); return { name: (el.getAttribute('aria-label') || el.textContent || el.type || '').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) }; })
        .filter((t) => t.w < 48 || t.h < 48))()`);
      if (small.length)
        throw new Error(`${screenName}: targets under 48 px ${JSON.stringify(small)}`);
    };
    const shot = async (name, { audit = true } = {}) => {
      await screenshot(join(shots, `25_${name}_390.png`));
      if (audit) await audit48(name);
      console.log(`task 1.11 ${name}`);
    };
    const visible = (text) => evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`);
    const expectText = async (text, where) => {
      if (!(await visible(text))) throw new Error(`${where}: missing "${text}"`);
    };

    // Test photos made here, never a real person: a soft gradient, a GIF and a tiny JPEG.
    const photos = join(tmpdir(), `pnd-photos-${Date.now()}`);
    ensure(photos);
    const make = (name, args) => {
      run(FFMPEG, ['-v', 'error', '-y', ...args, join(photos, name)]);
      return join(photos, name);
    };
    const gradient = (size) => [
      '-f',
      'lavfi',
      '-i',
      `gradients=s=${size}:c0=0xF1DDD9:c1=0x7C3A4E:c2=0xB98A4E:nb_colors=3:duration=1`,
      '-frames:v',
      '1',
    ];
    const goodJpeg = make('photo.jpg', [...gradient('1200x900'), '-q:v', '3']);
    const gifFile = make('photo.gif', gradient('600x600'));
    const tinyJpeg = make('tiny.jpg', [...gradient('150x150'), '-q:v', '3']);
    await send('Page.setInterceptFileChooserDialog', { enabled: true });
    const choose = async (testId, file) => {
      const { result } = await send('Runtime.evaluate', {
        expression: `document.querySelector('[data-testid="${testId}"]')`,
      });
      await send('DOM.setFileInputFiles', { files: [file], objectId: result.objectId });
    };
    const openPhotoSheet = async () => {
      await press('button[aria-label$="profile photo"]');
      await wait(900);
    };
    const throughRules = async () => {
      await openPhotoSheet();
      await click('Choose from gallery');
      await wait(900);
      await click('I agree');
      await wait(900);
    };

    // Welcome, after sign up and the email code.
    await navigate(`auth=signed_out&splash=0&now=${NOW}`, 1400);
    await click('Get started');
    await wait(1200);
    await shot('sign_up_terms');
    await expectText('By creating an account you agree to our', 'sign up');
    await click('Terms of Use');
    await wait(1000);
    await shot('terms_sheet');
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape' });
    await wait(800);
    await typeInto('First name', 'Wanjiru');
    await typeInto('Email', 'wanjiru@example.test');
    await typeInto('Password', 'dew-every-day');
    await evaluate('(() => { document.activeElement.blur(); return true; })()');
    await click('Create account');
    await wait(1400);
    await evaluate(
      `(() => { document.querySelector('[aria-label="Digit 1 of 6"]').focus(); return true; })()`,
    );
    await send('Input.insertText', { text: '123456' });
    await wait(300);
    await click('Confirm my email');
    await wait(2000);
    await expectText('Welcome, Wanjiru.', 'welcome');
    await shot('welcome');

    await navigate(`auth=signed_out&splash=0&now=${NOW}`, 1400);
    await click('Sign in');
    await wait(1200);
    await shot('sign_in_terms');

    // Me with a photo, and the photo sheet.
    await navigate(`screen=me&avatar=active&now=${NOW}`, 1600);
    await shot('me_photo');
    await openPhotoSheet();
    await shot('photo_sheet');

    // The removed notice.
    await navigate(`screen=me&avatar=removed&now=${NOW}`, 1600);
    await expectText('Your photo was removed for breaking the rules.', 'removed');
    await shot('removed_notice');

    // No photo yet: the rules card, then the crop screen.
    await navigate(`screen=me&avatar=none&now=${NOW}`, 1600);
    await openPhotoSheet();
    await click('Choose from gallery');
    await wait(900);
    await shot('rules_card');
    await click('I agree');
    await wait(900);
    await choose('photo-gallery-input', goodJpeg);
    await wait(1500);
    await expectText('Crop your photo', 'crop');
    await shot('crop');
    await click('Use photo');
    await wait(1800);
    await shot('me_photo_uploaded', { audit: false });

    // Validation errors.
    await navigate(`screen=me&avatar=none&now=${NOW}`, 1600);
    await throughRules();
    await choose('photo-gallery-input', gifFile);
    await wait(1000);
    await expectText('Please choose a JPEG, PNG or WebP photo.', 'gif');
    await shot('error_type');
    await choose('photo-gallery-input', tinyJpeg);
    await wait(1200);
    await expectText('too small', 'tiny');
    await shot('error_small');
    await send('Page.setInterceptFileChooserDialog', { enabled: false });
  }

  if (want('task112')) {
    // ---- 3i. Task 1.12: the photo step, photos in the Lounge, Routines Day and Week, Calendar Week ----
    ensure(join(outDir, 'screens'));
    const shots = join(outDir, 'screens');
    await metrics(390, 844);
    const wait = (ms) => sleep(ms);
    const press = (selector) =>
      evaluate(
        `(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.click(); return true; })()`,
      );
    const audit48 = async (screenName) => {
      const small =
        await evaluate(`(() => [...document.querySelectorAll('button, input:not([type="file"]), a, [role="switch"], [role="tab"], [role="checkbox"]')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[aria-hidden="true"]'); })
        .map((el) => { const r = el.getBoundingClientRect(); return { name: (el.getAttribute('aria-label') || el.textContent || el.type || '').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) }; })
        .filter((t) => t.w < 48 || t.h < 48))()`);
      if (small.length)
        throw new Error(`${screenName}: targets under 48 px ${JSON.stringify(small)}`);
    };
    const shot = async (name, { audit = true } = {}) => {
      await screenshot(join(shots, `26_${name}_390.png`));
      if (audit) await audit48(name);
      console.log(`task 1.12 ${name}`);
    };
    const expectText = async (text, where) => {
      const ok = await evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`);
      if (!ok) throw new Error(`${where}: missing "${text}"`);
    };
    const toTop = () => evaluate('(() => { window.scrollTo(0, 0); return true; })()');

    // The photo step after sign up, code and Welcome; then Skip for now.
    await navigate(`auth=signed_out&splash=0&now=${NOW}`, 1400);
    await click('Get started');
    await wait(1200);
    await typeInto('First name', 'Wanjiru');
    await typeInto('Email', 'wanjiru@example.test');
    await typeInto('Password', 'dew-every-day');
    await evaluate('(() => { document.activeElement.blur(); return true; })()');
    await click('Create account');
    await wait(1400);
    await evaluate(
      `(() => { document.querySelector('[aria-label="Digit 1 of 6"]').focus(); return true; })()`,
    );
    await send('Input.insertText', { text: '123456' });
    await wait(300);
    await click('Confirm my email');
    await wait(2000);
    await click("Let's begin");
    await wait(1400);
    await expectText('Shown next to your nickname in the Lounge.', 'photo step');
    await shot('photo_step');
    await click('Skip for now');
    await wait(1600);
    await shot('photo_step_skipped', { audit: false });

    // The Lounge: a circle feed with photos and initials, a post, the Options and report sheets.
    await navigate(`screen=lounge&lounge=member&now=${NOW}`, 1600);
    await press('button[aria-label^="Open Hair"]');
    await wait(1600);
    await expectText('ShineCoils', 'feed');
    await shot('lounge_feed');
    await press('[data-testid="lounge-post"] button:not([aria-label^="Options"])');
    await wait(1400);
    await shot('post_detail');
    await press('button[aria-label^="Back to"]');
    await wait(1200);
    await press('button[aria-label="Options for ShineCoils"]');
    await wait(900);
    await expectText('Report profile photo', 'options');
    await shot('options_sheet');
    await click('Report profile photo');
    await wait(900);
    await shot('report_sheet');

    // Account and privacy: the switch.
    await navigate(`screen=account&now=${NOW}`, 1500);
    await evaluate(
      `(() => { document.querySelector('[role="switch"][aria-label="Show my photo in the Lounge"]').scrollIntoView({ block: 'center' }); return true; })()`,
    );
    await wait(500);
    await shot('account_switch');

    // The hidden notice on Me.
    await navigate(`screen=me&avatar=hidden&now=${NOW}`, 1600);
    await press('button[aria-label$="profile photo"]');
    await wait(900);
    await expectText('Your photo is hidden while we review reports about it.', 'hidden');
    await shot('hidden_notice');

    // Routines: Day at 3 left, all done, quick add with the Essential limit, Week.
    await navigate(`screen=routines&ticks=4&now=${NOW}`, 1600);
    await expectText('left today', 'ring');
    await shot('routines_day_3_left');
    for (let i = 0; i < 3; i++) {
      await press('[role="checkbox"][aria-checked="false"]');
      await wait(500);
    }
    await wait(900);
    await expectText('Lovely. You are glowing today.', 'all done');
    await shot('routines_all_done');
    await navigate(`screen=routines&plan=essential&now=${NOW}`, 1800);
    await evaluate(
      `(() => { const f = document.querySelector('input[aria-label="Add a step for today"]'); f.scrollIntoView({ block: 'center' }); f.focus(); return true; })()`,
    );
    await send('Input.insertText', { text: 'Lip balm' });
    await click('Add');
    await wait(700);
    await evaluate('(() => { document.activeElement.blur(); return true; })()');
    await expectText('Your plan allows 6 routine steps. Upgrade for more.', 'quick add');
    await shot('routines_quick_add_limit');
    await navigate(`screen=routines&now=${NOW}`, 1600);
    await press('[role="tab"]:last-child');
    await wait(900);
    await toTop();
    await shot('routines_week');

    // Calendar: Month, then Week, an empty day and the prefilled sheet.
    await navigate(`screen=calendar&now=${NOW}`, 1600);
    await shot('calendar_month');
    await press('[role="tablist"][aria-label="Calendar view"] [role="tab"]:last-child');
    await wait(1000);
    await shot('calendar_week');
    await press('button[aria-label^="Wednesday 23 December"]');
    await wait(800);
    await expectText('Nothing planned for this day.', 'empty day');
    await shot('calendar_week_empty');
    await press('[data-testid="week-empty"] button');
    await wait(1000);
    await shot('calendar_add_visit_prefilled');
  }

  if (want('task113')) {
    // ---- 3j. Task 1.13: planner lists in loading, empty and error; Today with real insights ----
    ensure(join(outDir, 'screens'));
    const shots = join(outDir, 'screens');
    await metrics(390, 844);
    const wait = (ms) => sleep(ms);
    const press = (selector) =>
      evaluate(
        `(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.click(); return true; })()`,
      );
    // Today's header and tabs are the build 103 design (44 px, locked by tests); on Today the
    // audit covers the tab panel, where this task's controls live.
    const audit48 = async (screenName, root = 'body') => {
      const small =
        await evaluate(`(() => [...document.querySelector(${JSON.stringify(root)}).querySelectorAll('button, input:not([type="file"]), a, [role="switch"], [role="tab"], [role="checkbox"]')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[aria-hidden="true"]'); })
        .map((el) => { const r = el.getBoundingClientRect(); return { name: (el.getAttribute('aria-label') || el.textContent || el.type || '').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) }; })
        .filter((t) => t.w < 48 || t.h < 48))()`);
      if (small.length)
        throw new Error(`${screenName}: targets under 48 px ${JSON.stringify(small)}`);
    };
    const shot = async (name, { audit = true } = {}) => {
      await screenshot(join(shots, `27_${name}_390.png`));
      if (audit) await audit48(name, name.startsWith('today') ? '[role="tabpanel"]' : 'body');
      console.log(`task 1.13 ${name}`);
    };
    const expectText = async (text, where) => {
      const ok = await evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`);
      if (!ok) throw new Error(`${where}: missing "${text}"`);
    };
    const scrollTo = (selector) =>
      evaluate(
        `(() => { document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: 'start' }); window.scrollBy(0, -16); return true; })()`,
      );
    const LOAD = 'We could not load this. Check your connection and try again.';

    for (const [screen, tabParam] of [
      ['routines', ''],
      ['calendar', ''],
      ['today', '&today_tab=routine'],
    ]) {
      await navigate(`screen=${screen}&planner=loading${tabParam}&now=${NOW}`, 1600);
      await shot(`${screen}_loading`);
      await navigate(`screen=${screen}&planner=empty${tabParam}&now=${NOW}`, 1600);
      await expectText('Nothing planned yet', screen);
      if (screen === 'calendar')
        await evaluate('(() => { window.scrollTo(0, 420); return true; })()');
      await shot(`${screen}_empty`);
      await navigate(`screen=${screen}&planner=error${tabParam}&now=${NOW}`, 1600);
      await expectText(LOAD, screen);
      await shot(`${screen}_error`);
    }

    // Today with real insights and products from the rules engine and the Draft content.
    await navigate(`screen=today&now=${NOW}`, 1800);
    await scrollTo('#insights-title');
    await wait(600);
    await expectText('nail visit', 'insights');
    await shot('today_insights');

    // The fuller Add visit sheet and the rebook card on Calendar.
    await navigate(`screen=calendar&now=${NOW}`, 1600);
    await scrollTo('[aria-label="Rebook soon"]');
    await wait(600);
    await expectText('Gel manicure', 'rebook');
    await shot('calendar_rebook');
    await press('[aria-label="Rebook soon"] button');
    await wait(1000);
    await expectText('Reminders', 'sheet');
    await shot('calendar_add_visit');
  }

  if (want('task114')) {
    // ---- 3k. Task 1.14: Welcome, the photo step and rules card, Me, survey picture cards ----
    ensure(join(outDir, 'screens'));
    const shots = join(outDir, 'screens');
    await metrics(390, 844);
    const wait = (ms) => sleep(ms);
    const audit48 = async (screenName) => {
      const small =
        await evaluate(`(() => [...document.querySelectorAll('button, input:not([type="file"]), a, [role="switch"], [role="tab"], [role="radio"]')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[aria-hidden="true"]'); })
        .map((el) => { const r = el.getBoundingClientRect(); return { name: (el.getAttribute('aria-label') || el.textContent || el.type || '').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) }; })
        .filter((t) => t.w < 48 || t.h < 48))()`);
      if (small.length)
        throw new Error(`${screenName}: targets under 48 px ${JSON.stringify(small)}`);
    };
    const shot = async (name, { audit = true } = {}) => {
      await screenshot(join(shots, `28_${name}_390.png`));
      if (audit) await audit48(name);
      console.log(`task 1.14 ${name}`);
    };
    const expectText = async (text, where) => {
      const ok = await evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`);
      if (!ok) throw new Error(`${where}: missing "${text}"`);
    };
    const press = (selector) =>
      evaluate(
        `(() => { document.querySelector(${JSON.stringify(selector)}).click(); return true; })()`,
      );
    const scrollTo = (selector) =>
      evaluate(
        `(() => { document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: 'start' }); window.scrollBy(0, -16); return true; })()`,
      );

    // Sign up with a name typed in capitals: Welcome shows it in Title Case.
    await navigate(`auth=signed_out&splash=0&now=${NOW}`, 1400);
    await click('Get started');
    await wait(1200);
    await typeInto('First name', 'NIFA');
    await typeInto('Email', 'nifa@example.test');
    await typeInto('Password', 'dew-every-day');
    await evaluate('(() => { document.activeElement.blur(); return true; })()');
    await click('Create account');
    await wait(1400);
    await evaluate(
      `(() => { document.querySelector('[aria-label="Digit 1 of 6"]').focus(); return true; })()`,
    );
    await send('Input.insertText', { text: '123456' });
    await wait(300);
    await click('Confirm my email');
    await wait(2400);
    await expectText('Welcome, Nifa.', 'welcome');
    await shot('welcome');

    // The photo step, then the rules card.
    await click("Let's begin");
    await wait(1400);
    await expectText('Shown next to your nickname in the Lounge.', 'photo step');
    await shot('photo_step');
    await click('Choose a photo');
    await wait(1000);
    await expectText('Full rules in the Terms', 'rules card');
    await shot('rules_card');

    // Me, top and scrolled.
    await navigate(`screen=me&now=${NOW}`, 1800);
    await expectText('Your beauty journey', 'me');
    await shot('me_top');
    await scrollTo('#beauty-profile');
    await wait(700);
    await expectText('Look good. Feel great.', 'me scrolled');
    await shot('me_scrolled');
    await evaluate(
      '(() => { window.scrollTo(0, document.documentElement.scrollHeight); return true; })()',
    );
    await wait(700);
    await expectText('Beauty. Wellness. You.', 'me bottom');
    await shot('me_bottom');

    // Survey step 3 without pictures: the rose code tiles. (With pictures: rerun once the
    // files are in apps/member/src/assets/survey/.)
    await navigate(`screen=survey&survey=empty&now=${NOW}`, 1200);
    for (let i = 0; i < 2; i++) {
      await click('Continue');
      await wait(700);
    }
    await press('[data-testid="image-option-3b"]');
    await wait(500);
    await shot('survey_hair');
    await scrollTo('[role="radiogroup"][aria-label="Nail Type"]');
    await press('[data-testid="image-option-enhanced"]');
    await wait(700);
    await shot('survey_nails');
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
    for (const f of readdirSync(authDir)) if (f.endsWith('.png')) rmSync(join(authDir, f));

    await navigate(`auth=signed_out&splash=0&now=${NOW}`, 2200);
    await screenshot(join(authDir, '1-welcome.png'));
    await auditTargets('welcome');

    await click('Sign in');
    await sleep(1200);
    await screenshot(join(authDir, '2-sign-in.png'));
    await auditTargets('sign in');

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

    // Narrowest supported phone.
    await metrics(360, 740);
    await navigate(`auth=signed_out&splash=0&now=${NOW}`, 1400);
    await click('Sign in');
    await sleep(1200);
    await screenshot(join(authDir, '7-sign-in-360.png'));
    await auditTargets('sign in 360');
    await metrics(390, 844);

    // On through sign up to the Welcome screen (task 1.11 replaced the analytics question).
    await navigate(`auth=signed_out&splash=0&now=${NOW}`, 1400);
    await click('Get started');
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
    await screenshot(join(authDir, '8-welcome-aboard.png'));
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
