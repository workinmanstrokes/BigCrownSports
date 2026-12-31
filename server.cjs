const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 4895;
const DIST_DIR = path.join(__dirname, 'dist');
const SAVE_SYNC_FILE = path.join(__dirname, 'hub-synced-save.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.apk': 'application/vnd.android.package-archive'
};

function detectNetworkUrls() {
  const nets = os.networkInterfaces();
  let lanIp = '127.0.0.1';
  let tailscaleIp = '';

  for (const [name, list] of Object.entries(nets)) {
    for (const iface of list || []) {
      if (iface.family !== 'IPv4' || iface.internal) continue;
      if (iface.address.startsWith('100.')) {
        tailscaleIp = iface.address;
      } else if (
        iface.address.startsWith('192.168.') ||
        iface.address.startsWith('10.') ||
        (!name.toLowerCase().includes('wsl') && !name.toLowerCase().includes('vethernet'))
      ) {
        if (lanIp === '127.0.0.1' || name.toLowerCase().includes('wi-fi')) {
          lanIp = iface.address;
        }
      }
    }
  }

  return {
    lanUrl: `http://${lanIp}:${PORT}`,
    tailscaleUrl: tailscaleIp ? `http://${tailscaleIp}:${PORT}` : '',
    apkUrl: `http://${lanIp}:${PORT}/CrownLeague-S25Ultra.apk`,
    hasApk: fs.existsSync(path.join(DIST_DIR, 'CrownLeague-S25Ultra.apk'))
  };
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  const pathname = decodeURIComponent((req.url || '/').split('?')[0]);

  if (pathname === '/api/health') {
    res.writeHead(200, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, ...detectNetworkUrls() }));
    return;
  }

  if (pathname === '/api/mobile-info') {
    res.writeHead(200, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify(detectNetworkUrls()));
    return;
  }

  if (pathname === '/api/save') {
    if (req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => {
        if (body.length < 2_000_000) body += chunk;
      });
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          fs.writeFileSync(SAVE_SYNC_FILE, JSON.stringify(parsed, null, 2), 'utf8');
          res.writeHead(200, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
        } catch {
          res.writeHead(400, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' }));
        }
      });
      return;
    }

    if (fs.existsSync(SAVE_SYNC_FILE)) {
      res.writeHead(200, { ...CORS_HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
      fs.createReadStream(SAVE_SYNC_FILE).pipe(res);
    } else {
      res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'No synced save yet' }));
    }
    return;
  }

  const cleanPath = pathname.replace(/^\/+/, '');
  let filePath = path.join(DIST_DIR, cleanPath || 'index.html');
  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  const stat = fs.statSync(filePath);
  const headers = {
    ...CORS_HEADERS,
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache'
  };

  if (ext === '.apk') {
    headers['Content-Disposition'] = 'attachment; filename="CrownLeague-S25Ultra.apk"';
  }

  res.writeHead(200, headers);
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  const info = detectNetworkUrls();
  console.log(`Crown League server running on:`);
  console.log(`  Desktop:   http://127.0.0.1:${PORT}`);
  console.log(`  Wi-Fi LAN: ${info.lanUrl}`);
  if (info.tailscaleUrl) console.log(`  Tailscale: ${info.tailscaleUrl}`);
});
