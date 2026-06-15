// Zero-dependency static server — a fallback for running the app without Vite
// (useful if `npm install` is blocked). The app loads natively because it uses
// ES modules and fetches the dictionary JSON at runtime.
//
//   node serve.mjs   →   open http://127.0.0.1:4178
//
// For production builds and GitHub Pages, use Vite (`npm run build`).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { extname, normalize, join } from "node:path";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT) || 4178;
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

createServer(async (req, res) => {
  try {
    let pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (pathname === "/") pathname = "/index.html";
    const filePath = join(root, normalize(pathname).replace(/^(\.\.[/\\])+/, ""));
    const data = await readFile(filePath);
    res.writeHead(200, { "content-type": types[extname(filePath)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("404");
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Witch Spell Atelier em http://127.0.0.1:${port}`);
});
