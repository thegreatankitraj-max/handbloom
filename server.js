"use strict";
/*
 * Handbloom server: serves the static site in ./public and exposes one API route,
 * POST /api/translate, which forwards camera frames to a vision model and returns JSON.
 * The API key stays on the server. No npm dependencies (Node 18+).
 * On Vercel the same logic runs as a serverless function (api/translate.js) instead.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");

// Minimal .env loader (KEY=value per line)
try {
  fs.readFileSync(path.join(__dirname, ".env"), "utf8").split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  });
} catch (e) { /* no .env file, use the real environment */ }

const PORT = Number(process.env.PORT) || 3000;
const { handle, describe } = require("./lib/translate");
const PUBLIC = path.join(__dirname, "public");
const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8",
};

function send(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(obj));
}

function readBody(req, max) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > max) { reject(new Error("too_large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function translate(req, res) {
  let data;
  try { data = JSON.parse(await readBody(req, 20 * 1024 * 1024)); }
  catch (e) { return send(res, 400, { error: "invalid_request", message: "Bad request body." }); }
  const [status, body] = await handle(data, req.socket.remoteAddress);
  send(res, status, body);
}

function serveStatic(req, res) {
  let p;
  try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch (e) { res.writeHead(400); return res.end(); }
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(PUBLIC, path.normalize(p));
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("Not found"); }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(file)] || "application/octet-stream",
      "Cache-Control": "no-cache",
      "Permissions-Policy": "camera=(self), microphone=()",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(buf);
  });
}

http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/api/translate") return translate(req, res).catch(() => send(res, 500, { error: "upstream_error", message: "Server error." }));
  if (req.method === "GET" || req.method === "HEAD") return serveStatic(req, res);
  res.writeHead(405); res.end();
}).listen(PORT, () => {
  console.log("Handbloom running at http://localhost:" + PORT);
  console.log(describe());
});
