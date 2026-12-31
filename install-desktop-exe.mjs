import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { execFileSync, spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const GAME_ROOT = 'C:\\Users\\18108\\BigCrownSports';
const ELECTRON_SRC = 'C:\\Users\\18108\\NexusArcade\\node_modules\\electron\\dist';
const RCEDIT_MOD = 'C:\\Users\\18108\\NexusArcade\\node_modules\\rcedit\\lib\\index.js';
const INSTALL_DIR = path.join(
  process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
  'Programs',
  'BigWinDynasty'
);

// --- Pure Node PNG + ICO Generator (Golden Crown Emblem) ---
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const tb = Buffer.from(type, 'ascii');
  const lb = Buffer.alloc(4);
  lb.writeUInt32BE(data.length, 0);
  const cb = Buffer.alloc(4);
  cb.writeUInt32BE(crc32(Buffer.concat([tb, data])), 0);
  return Buffer.concat([lb, tb, data, cb]);
}

function createCrownPng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const half = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    const ro = y * (size * 4 + 1);
    raw[ro] = 0;
    for (let x = 0; x < size; x++) {
      const px = ro + 1 + x * 4;
      const dx = x - half;
      const dy = y - half;
      const corner = Math.hypot(Math.max(0, Math.abs(dx) - size * 0.28), Math.max(0, Math.abs(dy) - size * 0.28));
      if (corner > size * 0.17) continue;

      // Deep royal navy backdrop with gold border
      let r = 14, g = 20, b = 38;
      if (corner > size * 0.13) {
        r = 250; g = 204; b = 21;
      }

      // 3-Point Golden Crown shape
      const nx = (x / size) * 2 - 1;
      const ny = (y / size) * 2 - 1;
      const inBase = Math.abs(nx) <= 0.54 && ny >= 0.18 && ny <= 0.42;
      const leftPeak = nx >= -0.54 && nx <= -0.15 && ny >= -0.35 + Math.abs(nx + 0.42) * 1.6 && ny <= 0.2;
      const midPeak = Math.abs(nx) <= 0.24 && ny >= -0.46 + Math.abs(nx) * 1.9 && ny <= 0.2;
      const rightPeak = nx >= 0.15 && nx <= 0.54 && ny >= -0.35 + Math.abs(nx - 0.42) * 1.6 && ny <= 0.2;

      if (inBase || leftPeak || midPeak || rightPeak) {
        r = 253; g = 215 - Math.round((ny + 0.5) * 45); b = 35;
      }

      raw[px] = r; raw[px + 1] = g; raw[px + 2] = b; raw[px + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function buildCrownIco() {
  const sizes = [16, 32, 48, 256];
  const pngs = sizes.map((s) => ({ s, buf: createCrownPng(s) }));
  const hdr = Buffer.alloc(6);
  hdr.writeUInt16LE(1, 2);
  hdr.writeUInt16LE(pngs.length, 4);
  let offset = 6 + pngs.length * 16;
  const entries = pngs.map(({ s, buf }) => {
    const e = Buffer.alloc(16);
    e[0] = s >= 256 ? 0 : s;
    e[1] = s >= 256 ? 0 : s;
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(buf.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += buf.length;
    return e;
  });
  return Buffer.concat([hdr, ...entries, ...pngs.map((p) => p.buf)]);
}

function copyDir(src, dest) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const c of fs.readdirSync(src)) copyDir(path.join(src, c), path.join(dest, c));
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

async function main() {
  try { execFileSync('taskkill', ['/IM', 'BigWinDynasty.exe', '/F'], { stdio: 'ignore' }); } catch {}

  fs.rmSync(INSTALL_DIR, { recursive: true, force: true });
  fs.mkdirSync(INSTALL_DIR, { recursive: true });

  copyDir(ELECTRON_SRC, INSTALL_DIR);
  const exePath = path.join(INSTALL_DIR, 'BigWinDynasty.exe');
  fs.renameSync(path.join(INSTALL_DIR, 'electron.exe'), exePath);
  fs.rmSync(path.join(INSTALL_DIR, 'resources', 'default_app.asar'), { force: true });

  const icoPath = path.join(INSTALL_DIR, 'bigwindynasty.ico');
  fs.writeFileSync(icoPath, buildCrownIco());
  const png64Path = path.join(INSTALL_DIR, 'icon64.png');
  fs.writeFileSync(png64Path, createCrownPng(64));

  const appDir = path.join(INSTALL_DIR, 'resources', 'app');
  fs.mkdirSync(appDir, { recursive: true });
  copyDir(path.join(GAME_ROOT, 'dist'), path.join(appDir, 'dist'));
  fs.copyFileSync(png64Path, path.join(appDir, 'icon64.png'));

  fs.writeFileSync(
    path.join(appDir, 'package.json'),
    JSON.stringify({
      name: 'big-win-dynasty',
      version: '1.0.0',
      main: 'main.cjs'
    }, null, 2)
  );

  fs.writeFileSync(
    path.join(appDir, 'main.cjs'),
    fs.readFileSync(path.join(INSTALL_DIR, 'resources', 'app', 'main.cjs'), 'utf8')
  );

  const { rcedit } = await import(pathToFileURL(RCEDIT_MOD).href);
  await rcedit(exePath, {
    icon: icoPath,
    'file-version': '1.0.0',
    'product-version': '1.0.0',
    'version-string': {
      ProductName: 'Big Win Dynasty',
      FileDescription: 'Big Win Dynasty — 4-Sport GM Sim',
      CompanyName: 'Crown Sports',
      OriginalFilename: 'BigWinDynasty.exe'
    }
  });

  // Update Desktop & Start Menu Shortcuts to launch standalone BigWinDynasty.exe directly!
  const ps = `
    $ws = New-Object -ComObject WScript.Shell
    $targets = @(
      ([Environment]::GetFolderPath('Desktop') + '\\Big Win Dynasty.lnk'),
      ("$env:USERPROFILE\\Desktop\\Big Win Dynasty.lnk"),
      ("$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs\\Big Win Dynasty.lnk")
    ) | Select-Object -Unique
    foreach ($lnk in $targets) {
      $dir = Split-Path -Parent $lnk
      if (Test-Path $dir) {
        $sc = $ws.CreateShortcut($lnk)
        $sc.TargetPath = '${exePath}'
        $sc.WorkingDirectory = '${INSTALL_DIR}'
        $sc.IconLocation = '${icoPath},0'
        $sc.Description = 'Big Win Dynasty — 4-Sport Card-Collecting GM Sim'
        $sc.Save()
      }
    }
  `;
  execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps]);

  // Launch BigWinDynasty.exe immediately!
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  spawn(exePath, [], { cwd: INSTALL_DIR, detached: true, stdio: 'ignore', env: cleanEnv }).unref();

  console.log('INSTALLED_AND_LAUNCHED:', exePath);
}

main();
