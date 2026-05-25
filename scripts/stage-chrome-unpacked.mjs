/**
 * Kopiert den WXT-Chrome-Build nach ../tfa-chrome-unpacked (Workspace-Root ADM).
 * In Chrome: „Entpackte Erweiterung laden“ → diesen Ordner wählen.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const src = path.join(repoRoot, ".output", "chrome-mv3");
const dest = path.join(path.resolve(repoRoot, ".."), "tfa-chrome-unpacked");

if (!fs.existsSync(path.join(src, "manifest.json"))) {
  console.error("[stage-chrome-unpacked] Fehlt:", path.join(src, "manifest.json"));
  console.error("Zuerst ausführen: npm run build");
  process.exit(1);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });
console.log("[stage-chrome-unpacked] Chrome-Ordner zum Laden:");
console.log(dest);
