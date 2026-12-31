// Local server. Run: node serve.js, then open http://localhost:8300
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, 'app'), PORT = process.env.PORT || 8300;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm' };
http.createServer((req, res) => {
  let file;
  try { file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); } catch { return res.writeHead(400).end(); }
  if (file.endsWith(path.sep)) file += 'index.html';
  if (!file.startsWith(ROOT + path.sep)) return res.writeHead(403).end();
  fs.readFile(file, (err, data) => err ? res.writeHead(404).end('Not found')
    : res.writeHead(200, { 'Content-Type': TYPE[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data));
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));
