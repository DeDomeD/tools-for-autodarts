# Autodarts Tools (ADM Fork)

Dieses Projekt ist ein **Fork von [Tools for Autodarts](https://github.com/creazy231/tools-for-autodarts)** (Upstream v2.2.8). Autodarts erlaubt keine offiziellen Third-Party-Extensions mehr — die bisherigen **Autodarts Modules** werden schrittweise integriert, mit **unverändertem Autodarts-Tools-Design**.

## Fork by DeDomeD

**Alle neuen Funktionen** liegen im Ordner **[`Fork by DeDomeD/`](Fork%20by%20DeDomeD/README.md)** — getrennt vom Upstream. Dort: Logger, Sidebar-Plus, Filter, Doku. Upstream-Dateien enthalten nur dünne Hooks (`@dedomed/…`).

## Extension in Chrome laden

### Variante A — stabil (empfohlen, ohne Dev-Server)

```powershell
cd B:\Desktop\ADM\Autodarts-Tools-ADM
corepack yarn install
corepack yarn build
```

Dann in Chrome: `chrome://extensions` → Entwicklermodus → **Entpackte Erweiterung laden** → Ordner wählen:

`B:\Desktop\ADM\Autodarts-Tools-ADM\.output\chrome-mv3`

(Nicht `chrome-mv3-dev` — der existiert nur während `yarn dev` läuft.)

### Variante B — Entwicklung (Hot-Reload)

```powershell
corepack yarn dev
```

**Erst wenn im Terminal „Built extension“ steht**, in Chrome laden:

`B:\Desktop\ADM\Autodarts-Tools-ADM\.output\chrome-mv3-dev`

Terminal offen lassen. Änderungen: **Alt+T** in Chrome.

### Fehler „Manifest konnte nicht geladen werden“

Der Ordner war leer oder `yarn dev` lief nicht. → **Variante A** nutzen oder `yarn dev` starten und warten bis der Build fertig ist.

Auf [play.autodarts.io](https://play.autodarts.io/) → **Tools** (Puzzle-Icon wie Upstream vor dem Text).

## Bereits umgesetzt

| Feature | Ort |
|--------|-----|
| Logger (Popout, Filter, Farben) | `Fork by DeDomeD/` |
| Sidebar Tools + Plus | `Fork by DeDomeD/integrations/tools-menu.ts` |
| Toolbar Auge + Logger | `Fork by DeDomeD/integrations/open-logger.ts` |

Details: [Fork by DeDomeD/docs/MIGRATION-ADM.md](Fork%20by%20DeDomeD/docs/MIGRATION-ADM.md)

## Upstream & Lizenz

- Upstream: MIT, Tobias Thiele / creazy231
- DeDomeD-Erweiterungen: siehe `Fork by DeDomeD/` und Commit-Historie

Bei Upstream-Merges: Hooks in `entrypoints/background.ts`, `entrypoints/content/App.vue`, `components/PageConfig.vue` prüfen.
