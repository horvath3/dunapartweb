const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const requestedRoot = process.argv[2] || "..";
const root = path.resolve(__dirname, requestedRoot);
const port = Number(process.env.PORT || 4173);

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".md": "text/markdown; charset=utf-8",
};

function isInsideRoot(file) {
  const relative = path.relative(root, file);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const requestedFile = url.pathname === "/" ? "index.html" : url.pathname;
    const file = path.normalize(path.join(root, requestedFile));

    if (!isInsideRoot(file)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    fs.readFile(file, (err, data) => {
      if (err) {
        fs.readFile(path.join(root, "index.html"), (fallbackErr, fallback) => {
          if (fallbackErr) {
            res.writeHead(404);
            res.end("Not found");
            return;
          }

          res.writeHead(200, { "content-type": types[".html"] });
          res.end(fallback);
        });
        return;
      }

      res.writeHead(200, {
        "content-type": types[path.extname(file)] || "application/octet-stream",
      });
      res.end(data);
    });
  })
  .listen(port, "0.0.0.0", () => {
    console.log(`DunapartWeb fut: http://localhost:${port}`);
    console.log(`Kiszolgalt mappa: ${root}`);
  });
