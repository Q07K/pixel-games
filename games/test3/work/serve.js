const http = require("http");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "sheets");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".gif": "image/gif", ".wav": "audio/wav" };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/") p = "/game.html";
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); res.end("nf"); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
}).listen(process.env.PORT || 8000, () => console.log("http://localhost:" + (process.env.PORT || 8000)));