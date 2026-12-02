// take-shots.mjs — screenshots and play-test for Rooftop Harvest at Dusk.
// Serves game/ on a local port, renders each staged state (?shot=...) in
// the headless Chromium shell, converts the captures to JPEG, and runs
// the in-game self-test (?selftest=1) through a DOM dump. No libraries:
// the shell binary and ffmpeg are invoked as child processes.
//
// Usage: node take-shots.mjs   (run from the repository root)

import { spawn, execFile } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
const shellBin = join(
  process.env.HOME,
  '.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell',
);
const PORT = 8321;

const SHOTS = [
  ['cover', '1-cover.jpg'],
  ['play', '2-play.jpg'],
  ['title', '3-title.jpg'],
  ['harvest', '4-harvest.jpg'],
];

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = execFile(cmd, args, { ...opts, maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error(`${cmd} failed: ${stderr || err.message}`));
      else resolve(stdout);
    });
    child.stdout?.on('data', () => {});
  });
}

function serve() {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', gameDir], {
    stdio: 'ignore',
  });
  return server;
}

async function waitForServer(tries = 30) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/index.html`);
      if (res.ok) return;
    } catch {
      // Not up yet; keep waiting.
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('local server did not come up');
}

async function shot(name, outJpg) {
  const png = join('/tmp', `dusk-shot-${name}.png`);
  const url = `http://127.0.0.1:${PORT}/index.html?shot=${name}`;
  await run(shellBin, [
    '--headless',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--window-size=1280,720',
    '--virtual-time-budget=6000',
    `--screenshot=${png}`,
    url,
  ]);
  // JPEG quality 6 first; drop to 4 when a capture runs over the cap.
  let quality = 6;
  await run('ffmpeg', ['-y', '-v', 'error', '-i', png, '-q:v', String(quality), outJpg]);
  let size = statSync(outJpg).size;
  if (size > 262144) {
    quality = 4;
    await run('ffmpeg', ['-y', '-v', 'error', '-i', png, '-q:v', String(quality), outJpg]);
    size = statSync(outJpg).size;
  }
  console.log(`${outJpg}: ${size} bytes (q${quality})${size > 262144 ? ' OVER 256 KiB!' : ''}`);
  return size;
}

async function selfTest() {
  const url = `http://127.0.0.1:${PORT}/index.html?selftest=1`;
  const dom = await run(shellBin, [
    '--headless',
    '--disable-gpu',
    '--no-sandbox',
    '--window-size=1280,720',
    '--virtual-time-budget=6000',
    '--dump-dom',
    url,
  ]);
  const match = dom.match(/<div id="selftest">([\s\S]*?)<\/div>/);
  const text = match ? match[1] : '(no selftest output found)';
  console.log(text);
  return text.includes('SELFTEST PASS');
}

const server = serve();
try {
  await waitForServer();
  mkdirSync(shotsDir, { recursive: true });
  for (const [name, file] of SHOTS) {
    await shot(name, join(shotsDir, file));
  }
  const passed = await selfTest();
  if (!passed) {
    console.error('SELFTEST did not pass');
    process.exitCode = 1;
  }
} finally {
  server.kill();
}
