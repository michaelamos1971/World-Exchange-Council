import { mkdir, writeFile } from 'node:fs/promises';
import { build } from 'vite';

await build({ build: { target: 'es2020', sourcemap: true } });
await mkdir('dist/server', { recursive: true });
await writeFile(
  'dist/server/index.js',
  `export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    const url = new URL(request.url);
    if (response.status === 404 && !url.pathname.split('/').pop().includes('.')) {
      return env.ASSETS.fetch(new Request(new URL('/index.html', request.url), request));
    }
    return response;
  }
};\n`,
);
