# Architecture

```
 Datasheet PDF
      │
      ▼
┌──────────────────────── PinNPad Studio (local) ───────────────────────┐
│ web/ and services/                      static/ (UI, all geometry)    │
│  • PDF text + page images              • page scoring                │
│    (pdfplumber, pypdfium2)             • IPC-7351B land patterns      │
│  • runs claude / codex CLI             • symbol layout, multi-part    │
│  • STEP → mesh (cascadio, optional)    • 3D model + STEP writer       │
│  • writes files, merges .kicad_sym     • KiCad / Altium / .ppart output │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ Save to library
                ┌───────────────┴───────────────┐
                ▼                               ▼
     KiCad files (.pretty,            altium\queue\*.ppart
     .kicad_sym, .3dshapes)                     │
                                                ▼
                               PinNPad Loader (VBScript in Altium)
                               → PcbLib + SchLib + schematic
```

- **All geometry is computed in the browser** (`src/pinnpad/static/js`): land pattern equations, silkscreen
  clipping, pin-1 placement, symbol layout, the generated STEP model and every output format.
  This makes the preview and the files always identical.
- **The server** only does what a browser cannot: read PDFs, run local AI tools, convert imported
  STEP files for the preview, and write files into the library folder.
- **The Altium Loader** reads plain `.ppart` records (see [file-formats.md](file-formats.md)) and
  creates objects through the Altium scripting API. It avoids `SendMessageToRobots` for PCB
  objects, which is unreliable in AD 26.1.1+, and adds objects through the library board.

## Studio UI files

`src/pinnpad/static/index.html` is only the page layout. Styles are in `css/studio.css`. The
JavaScript is grouped by area. The HTML defines its load order.

| File | |
|---|---|
| `geometry/ipc.js` | IPC-7351B land equations |
| `state.js` | shared Studio state |
| `ui/util.js` | browser helpers |
| `geometry/padshapes.js` | pad shapes: rotation, rounded/chamfered/octagon/trapezoid, rings, arcs, polygons; gap checks |
| `ui/params.js` | part parameters: template (rename, hide, your own), values, KiCad/Altium output |
| `geometry/families.js` | package families, presets (grouped), field editor |
| `geometry/footprint.js` | pads, silkscreen, courtyard, pin-1 mark, footprint view |
| `symbols/symbol.js` | symbol layout (IC box, discretes, test point) and preview |
| `symbols/symdraw.js` | IC symbol drawn like the datasheet block diagram: pin positions and inside graphics on the 100-mil grid |
| `ui/panzoom.js` | wheel zoom and drag for footprint and symbol |
| `exporters/writers.js` | KiCad footprint/symbol, Altium scripts, `.ppart` |
| `exporters/allegro.js` | Allegro / OrCAD PCB padstack scripts, SKILL footprint script |
| `geometry/verify.js` | Top-view check: footprint pads against the lead positions read from the datasheet |
| `models/model3d.js`, `models/step-writer.js`, `models/view3d.js` | Generic 3D solids, STEP writer, 3D preview |
| `ui/update.js` | checks, measurements, the update loop |
| `extraction/pdf.js`, `extraction/apply.js`, `extraction/extract.js`, `extraction/offline.js` | datasheet pages, AI and offline extraction |
| `ui/library.js` | library browser |
| `main.js` | start-up: settings, event handlers, responsive panels |

The scripts are grouped by responsibility and loaded in the order listed in `index.html`. Existing UI wiring uses shared state in `js/state.js`. The footprint calculation accepts explicit inputs through `buildFootprint()`. There is no frontend build step.

## Backend boundaries

`src/pinnpad/bootstrap.py` starts the local server and desktop window. The application factory in
`web/` registers feature blueprints and session authentication. `services/` contains PDF,
extraction preparation, model, and library operations. `integrations/` contains adapters for
AI providers, KiCad, and Cadence. `paths.py` owns the locations for source and frozen builds.

## Endpoints (local only)

| Endpoint | |
|---|---|
| `POST /api/pdf`, `GET /api/page/<id>/<n>` | upload a datasheet, page images |
| `POST /api/extract` | run Claude Code / Codex CLI / API |
| `POST /api/export` | save to the library folder or return a zip |
| `POST /api/step`, `GET /api/stepmesh/<id>` | imported 3D model upload (STEP, OBJ, IGES, Parasolid; `src/pinnpad/cad/` reads OBJ and IGES and writes the OBJ as STEP) and preview mesh |
| `GET /api/status`, `POST /api/settings` | tools found, settings |
| `GET /api/library`, `GET /api/library/spec/<name>` | saved parts, reopen one |
| `POST /api/library/requeue`, `POST /api/library/delete` | send to Altium again, remove from the list |
| `POST /api/ai/<claude\|codex>/<install\|login>` | open the setup script window (`src/pinnpad/resources/ai_setup/*.ps1`) |
| `POST /api/quit`, `GET /about` | stop Studio; version and licences |

The server listens on 127.0.0.1 only.
