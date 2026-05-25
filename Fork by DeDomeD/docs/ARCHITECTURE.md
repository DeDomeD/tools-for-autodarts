# Architektur — Autodarts-Tools-ADM

## Layers

```mermaid
flowchart TB
  subgraph autodarts [play.autodarts.io]
    Menu[Chakra Sidebar + Tools Menu Item]
    ToolsPage["/tools → PageConfig Vue"]
  end
  subgraph ext [Extension]
    Content[content/App.vue Shadow UI]
    BG[background.ts Service Worker]
    Capture[websocket-capture + auth-cookie]
    ADM[utils/adm mirror log]
  end
  Menu --> Content
  Content --> ToolsPage
  ToolsPage -->|ADM_GET_MIRROR_DELTA| BG
  BG --> ADM
  Capture --> BG
```

## Tools (unverändert)

- **WXT** bündelt Entrypoints (`entrypoints/*`).
- **Content script** mountet Vue-App in `#root > div > div:nth-of-type(2)` wenn Route `/tools` aktiv ist.
- **Storage:** `AutodartsToolsConfig` in `utils/storage.ts`.
- **Features:** `components/Settings/*.vue` + Karten in `PageConfig.vue`.

## ADM-Schicht (neu)

| Datei | Rolle |
|-------|------|
| `utils/adm/workerMirrorLog.ts` | Ringpuffer für Log-Zeilen |
| `utils/adm/mirrorConsoleHook.ts` | Hook auf `console` im Worker |
| `components/AdmLoggerModal.vue` | UI im Tools-Look |
| `entrypoints/background.ts` | Message-API für Logger |

Später: Trigger-Engine, OBS/SB-Clients als ES-Module unter `utils/adm/` oder `entrypoints/background/adm/`.

## UI-Konventionen ADM

- Toolbar-Aktionen: `AppButton` + Pixelarticons / Material Symbols (wie Upstream).
- Kein separates Side Panel — Modals (`AdmLoggerModal`) mit `adt-container`.
- Sidebar-Menüpunkt: Plus-SVG in `App.vue` (`menuIcon`).
