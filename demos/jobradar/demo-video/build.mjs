import { build } from 'esbuild';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
const app = path.resolve('../apps/jobradar-ui');
await mkdir('dist', { recursive: true });
await build({ entryPoints: ['entry.tsx'], bundle: true, outfile: 'dist/demo.js', format: 'esm', jsx: 'automatic', target: 'chrome130', loader: { '.pipe': 'json', '.txt': 'text', '.pdf': 'file', '.woff2': 'file', '.woff': 'file', '.ttf': 'file' }, alias: { shell: path.resolve('shell.tsx'), react: path.join(app, 'node_modules/react'), 'react-dom': path.join(app, 'node_modules/react-dom'), rocketride: path.join(app, 'node_modules/rocketride') }, logLevel: 'info' });
await writeFile('dist/index.html', '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JobRadar | 45 second product tour</title><link rel="stylesheet" href="/demo.css"><div id="root"></div><script type="module" src="/demo.js"></script></html>');
if (process.argv.includes('--serve')) {
	const server = http.createServer(async (req, res) => {
		try {
			const route = new URL(req.url, 'http://localhost').pathname;
			const file = path.resolve('dist', route === '/' ? 'index.html' : `.${route}`);
			if (!file.startsWith(path.resolve('dist') + path.sep)) { res.writeHead(403).end(); return; }
			const content = await readFile(file);
			res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.pdf': 'application/pdf' })[path.extname(file)] ?? 'application/octet-stream');
			res.end(content);
		} catch { res.writeHead(404).end(); }
	});
	server.listen(4178, '127.0.0.1', () => console.log('Demo at http://127.0.0.1:4178'));
}
