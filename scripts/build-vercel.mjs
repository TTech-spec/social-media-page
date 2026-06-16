import { build } from '../node_modules/esbuild/lib/main.js';
import { cpSync, mkdirSync, writeFileSync, rmSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

// Clean previous Vercel output
rmSync(`${root}/.vercel/output`, { recursive: true, force: true });

// 1. Run the Vite build
console.log('\n==> Building app...');
execSync('npm run build', { cwd: root, stdio: 'inherit' });

// 2. Set up Vercel output directories
console.log('\n==> Creating Vercel output structure...');
mkdirSync(`${root}/.vercel/output/static`, { recursive: true });
mkdirSync(`${root}/.vercel/output/functions/index.func`, { recursive: true });

// 3. Copy static assets (client build → static/)
cpSync(`${root}/dist/client`, `${root}/.vercel/output/static`, { recursive: true });

// 4. Write adapter that converts Node.js req/res ↔ Fetch API
//    TanStack Start's server.js exports server.fetch(Request) → Response
const adapterPath = `${root}/dist/server/_vercel_adapter.mjs`;
writeFileSync(adapterPath, `
import server from './server.js';

export default async function handler(req, res) {
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers['host'] || 'localhost';
  const url = new URL(req.url, \`\${proto}://\${host}\`);

  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v != null) headers.set(k, Array.isArray(v) ? v.join(', ') : String(v));
  }

  let body = undefined;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    body = await new Promise((resolve) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => resolve(Buffer.concat(chunks)));
    });
  }

  const request = new Request(url.toString(), { method: req.method, headers, body });
  const response = await server.fetch(request);

  res.statusCode = response.status;
  for (const [k, v] of response.headers.entries()) res.setHeader(k, v);
  res.end(Buffer.from(await response.arrayBuffer()));
}
`.trimStart());

// 5. Bundle adapter + server into a single CJS file for the Vercel function
console.log('\n==> Bundling server for Vercel...');
await build({
  entryPoints: [adapterPath],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  outfile: `${root}/.vercel/output/functions/index.func/index.js`,
  logLevel: 'info',
});

// 6. Vercel function runtime config
writeFileSync(
  `${root}/.vercel/output/functions/index.func/.vc-config.json`,
  JSON.stringify({ runtime: 'nodejs20.x', handler: 'index.js', launcherType: 'Nodejs' }, null, 2)
);

// 7. Vercel routing: serve static assets first, fall through to SSR
writeFileSync(
  `${root}/.vercel/output/config.json`,
  JSON.stringify({
    version: 3,
    routes: [
      { handle: 'filesystem' },
      { src: '/(.*)', dest: '/index' }
    ]
  }, null, 2)
);

console.log('\n==> Vercel build complete. Ready to deploy!');
