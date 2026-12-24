#!/usr/bin/env node
/**
 * Philips F1 Web Driver - zero-dependency static server.
 *
 *   node serve.js              -> http://127.0.0.1:8765
 *   node serve.js 9000         -> pick another port
 *   node serve.js --no-open    -> do not launch a browser
 *
 * Why a server at all: Chromium exposes WebHID on file:// too, but device
 * permissions are tied to an origin and may not be remembered across file://
 * sessions. Serving over http://127.0.0.1 keeps the grant, so the page can
 * auto-connect next time. The single index.html works fine without this. */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const ROOT = __dirname;
const HOST = "127.0.0.1";
const PORT_TRIES = 20;

const argv = process.argv.slice(2);
const noOpen = argv.includes("--no-open");
const portArg = argv.find((a) => /^\d+$/.test(a));
const startPort = Number(portArg || process.env.PORT || 8765);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

function sendText(res, status, body, method) {
  const buf = Buffer.from(body + "\n", "utf8");
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Length": buf.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (method === "HEAD") return res.end();
  res.end(buf);
}

const server = http.createServer((req, res) => {
  const method = req.method || "GET";
  if (method !== "GET" && method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return sendText(res, 405, "405 Method Not Allowed", method);
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    return sendText(res, 400, "400 Bad Request", method);
  }
  if (pathname.endsWith("/")) pathname += "index.html";
  if (pathname === "/") pathname = "/index.html";

  const target = path.join(ROOT, pathname);
  if (target !== ROOT && !target.startsWith(ROOT + path.sep)) {
    return sendText(res, 403, "403 Forbidden", method);
  }

  fs.stat(target, (err, stat) => {
    if (err || !stat.isFile()) {
      return sendText(res, 404, "404 Not Found: " + pathname, method);
    }
    const type = MIME[path.extname(target).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": stat.size,
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    if (method === "HEAD") return res.end();
    const stream = fs.createReadStream(target);
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  });
});

function openBrowser(url) {
  let cmd;
  let args;
  if (process.platform === "win32") {
    cmd = "cmd";
    args = ["/c", "start", "", url];
  } else if (process.platform === "darwin") {
    cmd = "open";
    args = [url];
  } else {
    cmd = "xdg-open";
    args = [url];
  }
  try {
    const child = spawn(cmd, args, { stdio: "ignore", detached: true });
    child.on("error", () => {});
    child.unref();
  } catch {
    /* browser launch is best effort */
  }
}

function listen(port, triesLeft) {
  const onError = (err) => {
    server.removeListener("listening", onListening);
    if (err.code === "EADDRINUSE" && triesLeft > 0) {
      return listen(port + 1, triesLeft - 1);
    }
    console.error("\n  Failed to start: " + err.message + "\n");
    process.exit(1);
  };
  const onListening = () => {
    server.removeListener("error", onError);
    const url = "http://" + HOST + ":" + port + "/";
    console.log("");
    console.log("  Philips F1 Web Driver  ·  SPK9418");
    console.log("  " + url);
    console.log("  Ctrl+C to stop.");
    console.log("");
    if (!noOpen && !process.env.NO_OPEN) openBrowser(url);
  };
  server.once("error", onError);
  server.once("listening", onListening);
  server.listen(port, HOST);
}

listen(startPort, PORT_TRIES);

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 300).unref();
  });
}
