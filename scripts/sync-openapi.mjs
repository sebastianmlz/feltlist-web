// Syncs openapi/openapi.json from the sibling feltlist-agent repo (default)
// or from a running API URL via API_URL=http://localhost:3001 pnpm openapi:sync.
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const dest = resolve(new URL("../openapi/openapi.json", import.meta.url).pathname.replace(/^\/([A-Z]:)/i, "$1"));
await mkdir(resolve(dest, ".."), { recursive: true });

if (process.env.API_URL) {
  const base = process.env.API_URL.replace(/\/$/, "");
  const res = await fetch(`${base}/docs-json`, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) {
    throw new Error(`GET ${base}/docs-json returned ${res.status}`);
  }
  const spec = await res.json();
  await writeFile(dest, `${JSON.stringify(spec, null, 2)}\n`);
  console.log(`openapi/openapi.json synced from ${base}/docs-json (v${spec.info?.version ?? "unknown"})`);
} else {
  const sibling = resolve(dest, "../../../feltlist-agent/openapi/openapi.json");
  await copyFile(sibling, dest);
  console.log(`openapi/openapi.json copied from ${sibling}`);
}
