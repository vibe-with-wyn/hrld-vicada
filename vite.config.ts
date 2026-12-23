import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  formatBytes,
  getFolderUploadPolicy,
  validatePortfolioLimits,
} from './src/data/portalLimits.js';

const MAX_LOCAL_REQUEST_BYTES = 40 * 1024 * 1024;

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk) => {
      const buf = Buffer.from(chunk);
      total += buf.length;
      if (total > MAX_LOCAL_REQUEST_BYTES) {
        req.destroy(new Error('Upload body exceeds 40 MB limit'));
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string>
) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  }
  res.end(JSON.stringify(payload));
}

function localPortalDevPlugin(): Plugin {
  return {
    name: 'hrld-local-portal-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0];
        if (!url?.startsWith('/api/portal-')) return next();

        try {
          const expectedPass = process.env.PORTAL_PASSWORD || 'hrld-dev';
        const isAuthed = (req.headers.cookie || '').includes('hrld_local_portal=ok');

        if (url === '/api/portal-auth') {
          if (req.method === 'GET') {
            return sendJson(res, 200, {
              authenticated: isAuthed,
              configured: true,
              mode: 'local-dev',
            });
          }
          if (req.method === 'POST') {
            const body = await readJsonBody(req);
            if (body.password !== expectedPass) {
              return sendJson(res, 401, {
                error: 'Incorrect password (local default: hrld-dev)',
              });
            }
            return sendJson(
              res,
              200,
              { authenticated: true, mode: 'local-dev' },
              { 'Set-Cookie': 'hrld_local_portal=ok; Path=/; HttpOnly; SameSite=Strict' }
            );
          }
          if (req.method === 'DELETE') {
            return sendJson(
              res,
              200,
              { authenticated: false },
              {
                'Set-Cookie':
                  'hrld_local_portal=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
              }
            );
          }
        }

        if (url === '/api/portal-publish' && req.method === 'GET') {
          if (!isAuthed) return sendJson(res, 401, { error: 'Unauthorized' });
          const outPath = path.resolve(process.cwd(), 'src/data/portfolio.json');
          const portfolio = JSON.parse(fs.readFileSync(outPath, 'utf8')) as unknown;
          return sendJson(res, 200, { ok: true, mode: 'local-dev', portfolio });
        }

        if (url === '/api/portal-publish' && req.method === 'POST') {
          if (!isAuthed) return sendJson(res, 401, { error: 'Unauthorized' });
          const body = await readJsonBody(req);
          if (!body.portfolio || typeof body.portfolio !== 'object') {
            return sendJson(res, 400, { error: 'Missing portfolio payload' });
          }
          const formatted = JSON.stringify(body.portfolio, null, 2) + '\n';
          const validation = validatePortfolioLimits(
            body.portfolio,
            Buffer.byteLength(formatted, 'utf8')
          );
          if (validation.errors.length > 0) {
            return sendJson(res, 400, { error: validation.errors[0], errors: validation.errors });
          }
          const outPath = path.resolve(process.cwd(), 'src/data/portfolio.json');
          fs.writeFileSync(outPath, formatted, 'utf8');
          return sendJson(res, 200, { ok: true, mode: 'local-dev' });
        }

        if (url === '/api/portal-local-upload' && req.method === 'POST') {
          if (!isAuthed) return sendJson(res, 401, { error: 'Unauthorized' });
          const body = await readJsonBody(req);
          const folder = String(body.folder || 'uploads');
          const policy = getFolderUploadPolicy(folder);
          const fileName = String(body.filename || 'upload.bin').replace(/[^a-zA-Z0-9._-]/g, '-');
          const dataBase64 = String(body.base64 || '');
          const buffer = Buffer.from(dataBase64, 'base64');
          if (buffer.length > policy.maxBytes) {
            return sendJson(res, 400, {
              error: `${policy.categoryLabel} (${formatBytes(buffer.length)}) exceeds the ${formatBytes(policy.maxBytes)} limit.`,
            });
          }
          const uploadDir = path.resolve(process.cwd(), 'public/uploads');
          fs.mkdirSync(uploadDir, { recursive: true });
          const stampedName = `${Date.now()}-${fileName}`;
          fs.writeFileSync(path.join(uploadDir, stampedName), buffer);
          return sendJson(res, 200, { url: `/uploads/${stampedName}`, mode: 'local-dev' });
        }

        return next();
        } catch (err) {
          return sendJson(res, 400, {
            error: (err as Error).message || 'Invalid portal request',
          });
        }
      });
    },
  };
}

const BUILD_STAMP = Date.now().toString(36);

function stampServiceWorkerPlugin(): Plugin {
  return {
    name: 'hrld-stamp-sw',
    apply: 'build',
    closeBundle() {
      const distSwPath = path.resolve(process.cwd(), 'dist/sw.js');
      if (!fs.existsSync(distSwPath)) return;
      const content = fs.readFileSync(distSwPath, 'utf8');
      const stamped = content.replaceAll('__HRLD_BUILD_ID__', BUILD_STAMP);
      fs.writeFileSync(distSwPath, stamped, 'utf8');
    },
  };
}

export default defineConfig({
  define: {
    __APP_BUILD_ID__: JSON.stringify(BUILD_STAMP),
  },
  plugins: [react(), tailwindcss(), localPortalDevPlugin(), stampServiceWorkerPlugin()],
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (
            id.includes('/three/') ||
            id.includes('\\three\\') ||
            id.includes('@react-three')
          ) {
            return 'vendor-three';
          }
          if (
            id.includes('framer-motion') ||
            id.includes('lenis') ||
            id.includes('lucide-react')
          ) {
            return 'vendor-motion';
          }
          if (
            id.includes('/react/') ||
            id.includes('\\react\\') ||
            id.includes('/react-dom/') ||
            id.includes('\\react-dom\\') ||
            id.includes('scheduler')
          ) {
            return 'vendor-react';
          }
        },
      },
    },
  },
});
