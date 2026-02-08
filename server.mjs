import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname;
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const SESSION_COOKIE = 'skipalerts_session';
const SESSION_TTL_SECONDS = Number(process.env.SESSION_TTL_SECONDS || 12 * 60 * 60);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

function loadDotEnv() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;

  const raw = fs.readFileSync(envPath, 'utf8');
  const lines = raw.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator === -1) continue;

    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadDotEnv();

const isDev = process.argv.includes('--dev') || process.env.NODE_ENV !== 'production';
const portFromEnv = Number(process.env.PORT || (isDev ? 3000 : 8080));
const PORT = Number.isFinite(portFromEnv) ? portFromEnv : 3000;

const JUDGE_USERNAME = process.env.JUDGE_USERNAME || 'judge';
const JUDGE_PASSWORD = process.env.JUDGE_PASSWORD || 'judge-demo-pass';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true' || (!isDev && process.env.NODE_ENV === 'production');

if (!process.env.JUDGE_PASSWORD) {
  console.warn('[auth] JUDGE_PASSWORD is not set. Using default demo password.');
}
if (!process.env.SESSION_SECRET) {
  console.warn('[auth] SESSION_SECRET is not set. Using ephemeral secret for this process.');
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signPayload(payload) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
}

function createSessionToken(username) {
  const payload = {
    username,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000
  };
  const payloadPart = base64UrlEncode(JSON.stringify(payload));
  const signaturePart = signPayload(payloadPart);
  return `${payloadPart}.${signaturePart}`;
}

function parseSessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const [payloadPart, signaturePart] = token.split('.');
  if (!payloadPart || !signaturePart) return null;

  const expectedSignature = signPayload(payloadPart);
  const signatureBuffer = Buffer.from(signaturePart);
  const expectedBuffer = Buffer.from(expectedSignature);
  if (signatureBuffer.length !== expectedBuffer.length) return null;
  if (!crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) return null;

  try {
    const payload = JSON.parse(base64UrlDecode(payloadPart));
    if (!payload?.username || !payload?.exp) return null;
    if (Date.now() > Number(payload.exp)) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader) return result;

  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const [rawKey, ...rawValue] = pair.trim().split('=');
    if (!rawKey) continue;
    result[rawKey] = decodeURIComponent(rawValue.join('='));
  }
  return result;
}

function setSessionCookie(res, token) {
  const cookieParts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    `Max-Age=${SESSION_TTL_SECONDS}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax'
  ];
  if (COOKIE_SECURE) cookieParts.push('Secure');
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

function clearSessionCookie(res) {
  const cookieParts = [
    `${SESSION_COOKIE}=`,
    'Max-Age=0',
    'Path=/',
    'HttpOnly',
    'SameSite=Lax'
  ];
  if (COOKIE_SECURE) cookieParts.push('Secure');
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

function json(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(String(left || ''), 'utf8');
  const rightBuffer = Buffer.from(String(right || ''), 'utf8');
  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 100_000) {
        reject(new Error('Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

async function handleAuthApi(req, res, pathname) {
  if (pathname === '/api/auth/login') {
    if (req.method !== 'POST') {
      json(res, 405, { success: false, error: 'Method not allowed' });
      return;
    }

    try {
      const body = await readJsonBody(req);
      const username = String(body.username || '');
      const password = String(body.password || '');

      const validUser = safeEqual(username, JUDGE_USERNAME);
      const validPass = safeEqual(password, JUDGE_PASSWORD);

      if (!validUser || !validPass) {
        json(res, 401, { success: false, error: 'Invalid username or password' });
        return;
      }

      const token = createSessionToken(JUDGE_USERNAME);
      setSessionCookie(res, token);
      json(res, 200, { success: true });
    } catch (error) {
      json(res, 400, { success: false, error: error.message || 'Bad request' });
    }
    return;
  }

  if (pathname === '/api/auth/status') {
    if (req.method !== 'GET') {
      json(res, 405, { success: false, error: 'Method not allowed' });
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const payload = parseSessionToken(cookies[SESSION_COOKIE]);
    if (!payload) {
      json(res, 200, { authenticated: false });
      return;
    }

    json(res, 200, { authenticated: true, username: payload.username });
    return;
  }

  if (pathname === '/api/auth/logout') {
    if (req.method !== 'POST') {
      json(res, 405, { success: false, error: 'Method not allowed' });
      return;
    }

    clearSessionCookie(res);
    json(res, 200, { success: true });
    return;
  }

  json(res, 404, { success: false, error: 'Not found' });
}

function fileContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function withinDirectory(targetPath, directoryPath) {
  const normalizedDir = path.resolve(directoryPath) + path.sep;
  const normalizedTarget = path.resolve(targetPath);
  return normalizedTarget.startsWith(normalizedDir) || normalizedTarget === path.resolve(directoryPath);
}

function serveStaticFile(res, filePath) {
  if (!fs.existsSync(filePath)) return false;
  const stats = fs.statSync(filePath);
  if (!stats.isFile()) return false;

  res.writeHead(200, { 'Content-Type': fileContentType(filePath) });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

let viteDevServer = null;
if (isDev) {
  const { createServer } = await import('vite');
  viteDevServer = await createServer({
    root: ROOT_DIR,
    server: { middlewareMode: true },
    appType: 'spa'
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const pathname = url.pathname;

  if (pathname.startsWith('/api/auth/')) {
    await handleAuthApi(req, res, pathname);
    return;
  }

  if (isDev && viteDevServer) {
    viteDevServer.middlewares(req, res, async () => {
      if (res.writableEnded) return;
      try {
        const indexPath = path.join(ROOT_DIR, 'index.html');
        const template = fs.readFileSync(indexPath, 'utf8');
        const html = await viteDevServer.transformIndexHtml(req.url || '/', template);
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
      } catch (error) {
        viteDevServer.ssrFixStacktrace(error);
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(error.stack || 'Server error');
      }
    });
    return;
  }

  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('dist not found. Run "npm run build" before starting the server.');
    return;
  }

  const requestPath = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.join(DIST_DIR, requestPath);

  if (withinDirectory(filePath, DIST_DIR) && serveStaticFile(res, filePath)) {
    return;
  }

  const fallbackIndexPath = path.join(DIST_DIR, 'index.html');
  if (serveStaticFile(res, fallbackIndexPath)) {
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(PORT, () => {
  const mode = isDev ? 'dev' : 'production';
  console.log(`[server] Running in ${mode} mode on http://localhost:${PORT}`);
});
