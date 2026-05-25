# Fork by DeDomeD

Alle **neuen** Funktionen (Migration aus Autodarts Modules) liegen in diesem Ordner — getrennt vom Upstream [Tools for Autodarts](https://github.com/creazy231/tools-for-autodarts).

## Struktur

```
Fork by DeDomeD/
  components/       # Vue-UI (z. B. Logger-Panel)
  docs/             # Migrations- und Architektur-Doku
  entrypoints/      # Extension-Seiten (Logger-Popout)
  integrations/   # Einbindung in Upstream (Background, Menü, Toolbar)
  lib/              # Logik ohne UI (Mirror-Log, Filter, …)
```

## Einbindung im Upstream (nur Brücken)

| Upstream-Datei | DeDomeD |
|----------------|---------|
| `entrypoints/background.ts` | `setupDedomedForkBackground`, `handleDedomedForkMessage` |
| `entrypoints/content/App.vue` | `applyDedomedToolsMenuLabel` |
| `components/PageConfig.vue` | `openDedomedLoggerFromToolbar` |
| `entrypoints/adm-logger/` (WXT-Brücke) | lädt `@dedomed/components/AdmLoggerPanel.vue` |

Import-Alias: `@dedomed/…` (siehe `wxt.config.ts` / `tsconfig.json`).

## Neu hinzufügen

1. Code unter `Fork by DeDomeD/` anlegen (`lib/`, `components/`, …).
2. In `integrations/` eine kleine Hook-Datei oder Erweiterung von `background.ts`.
3. In der passenden Upstream-Datei **nur** den Hook importieren und aufrufen.
4. Doku in `docs/MIGRATION-ADM.md` ergänzen.

## Status

Siehe [docs/MIGRATION-ADM.md](docs/MIGRATION-ADM.md).
