# Migration: Autodarts Modules → Autodarts Tools (ADM Fork)

## Ausgangslage

| Projekt | Technik | Status |
|---------|---------|--------|
| **Autodarts Modules** (`Autodarts-Modules_Chrome-Erweiterung`) | MV3, Side Panel, modulare `Modules/*` | Wird eingestellt (keine offiziellen 3rd-party Extensions) |
| **Tools for Autodarts** (Upstream) | WXT, Vue 3, Content-UI auf `/tools` | Basis dieses Forks |
| **Autodarts-Tools-ADM** (dieser Ordner) | Fork + **`Fork by DeDomeD/`** | Ziel-Codebasis |

## Prinzipien

1. **Design:** Tailwind/`adt-container`, Feature-Karten, Tabs — unverändert von Tools.
2. **Erkennung:** `websocket-capture.ts`, `auth-cookie.ts`, `websocket-monitor` — unverändert vom Fork.
3. **Neue ADM-Funktionen:** Nur unter **`Fork by DeDomeD/`** (`lib/`, `components/`, `integrations/`), dann als Tools-Features (Karten oder Toolbar).
4. **Kein Side Panel:** Alles über die eingebettete Tools-Seite auf autodarts.io.

## Modul-Mapping (Plan)

| ADM-Modul | Ziel in Tools-ADM | Priorität |
|-----------|-------------------|-----------|
| Logger / Debug-Mirror | Toolbar Auge → Popout `AdmLoggerPanel` | ✅ Phase 1 |
| Effekte / Streamer.bot | Tab „Matches“ oder „Sounds“ | Geplant |
| WLED | Bestehendes WLED-Feature erweitern oder ersetzen | Geplant |
| OBS-Zoom | Tab „Matches“ (Zoom existiert) | Geplant |
| Themes / Website-Design | — | Nicht in Tools-ADM (eigenes ADM-Modul) |
| Lobby-Filter | Tab „Lobbies“ | Geplant |
| Statistik / Rangliste / Profil | Neuer Tab „ADM“ oder Unterbereich Plus-Menü | Geplant |
| Overlay, Caller, Macros, … | Nach Bedarf | Backlog |

## Phase 1 — Logger (erledigt)

**Quelle (ADM):**

- `Main/core/worker-mirror-log.js`
- `Modules/effects/worker-mirror-ui.js` (UI — vereinfacht als Vue-Modal)
- `Main/core/messages.js` → `GET_WORKER_MIRROR_DELTA`

**Ziel (`Fork by DeDomeD/`):**

- `lib/workerMirrorLog.ts`, `lib/mirrorConsoleHook.ts`, `lib/mirrorFilter.ts`, `lib/openLoggerWindow.ts`
- `integrations/background.ts` — Messages `ADM_*` (Hook in `entrypoints/background.ts`)
- `components/AdmLoggerPanel.vue` + WXT `entrypoints/adm-logger/` (Popout-Fenster)
- `integrations/open-logger.ts` — Auge in `PageConfig.vue`

**UI:**

- Sidebar **Tools:** Puzzle-Icon wie Upstream vor dem Text (`integrations/tools-menu.ts`)
- Toolbar: **Auge** = Logger-Popout, **Zahnrad** = Erweitert (Upstream)

## Phase 2 — Nächste sinnvolle Schritte

1. ADM-Trigger-/WebSocket-Pipeline an Tools-`websocket-capture` anbinden (gemeinsame Event-Bus).
2. Streamer.bot / OBS-Verbindungsstatus in Logger-Kategorien SB/OBS (wie ADM).
3. Feature-Karte „ADM Modules“ unter Plus-Menü oder eigener Tab.
4. `package.json` / Manifest-Name und Versionsschema für ADM-Releases festlegen.

## Upstream mergen

```bash
git remote add upstream https://github.com/creazy231/tools-for-autodarts.git
git fetch upstream
# gezielt mergen oder cherry-picken — Konflikte typisch in:
# - entrypoints/content/App.vue (menuIcon)
# - components/PageConfig.vue (Toolbar)
```

## Tests (manuell)

1. `yarn dev`, play.autodarts.io öffnen, **Tools** in der Sidebar (Plus-Icon).
2. Export/Import-Zeile: **Auge** (links) öffnet Logger-Popout, **Zahnrad** öffnet Danger Zone.
3. Im Logger nach Reload/Hintergrund-Aktivität Zeilen mit `[MISC]` / Extension ready.
