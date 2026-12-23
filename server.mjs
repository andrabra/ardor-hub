import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const host = "127.0.0.1:5187";
const profile = String.raw`C:\Program Files (x86)\LightingService\LastProfile.xml`;
const script = String.raw`C:\Program Files (x86)\LightingService\script\LastScript.xml`;
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  if (
    req.headers.host !== host ||
    req.method !== "GET" ||
    (req.headers.origin && req.headers.origin !== "http://" + host)
  ) {
    res.writeHead(403).end();
    return;
  }
  try {
    if (req.url === "/") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(
        await readFile(
          fileURLToPath(new URL("./ArdorHub.html", import.meta.url)),
        ),
      );
    } else if (req.url === "/aura" && req.headers["x-ardor"] === "profile") {
      res.setHeader("Content-Type", "application/xml");
      // Aura 3 can update the legacy file with stale RGB at the same time.
      const xml = await readFile(script).catch((error) => {
        if (error.code !== "ENOENT") throw error;
        return readFile(profile);
      });
      res.setHeader("X-Ardor-Aura", "2");
      res.end(xml);
    } else res.writeHead(404).end();
  } catch {
    res.writeHead(503).end();
  }
});
server.listen(5187, "127.0.0.1", () => console.log("http://" + host));
