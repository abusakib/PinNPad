# Architecture

```
 Datasheet PDF
      │
      ▼
┌──────────────────────── PinNPad Studio (local) ───────────────────────┐
│ server.py (Flask)                      static/ (UI, all geometry)    │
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

- **All geometry is computed in the browser** (`Studio/app/static/js`): land pattern equations, silkscreen
  clipping, pin-1 placement, symbol layout, the generated STEP model and every output format.
  This makes the preview and the files always identical.
- **The server** only does what a browser cannot: read PDFs, run local AI tools, convert imported
  STEP files for the preview, and write files into the library folder.
- **The Altium Loader** reads plain `.ppart` records (see [file-formats.md](file-formats.md)) and
  creates objects through the Altium scripting API. It avoids `SendMessageToRobots` for PCB
  objects, which is unreliable in AD 26.1.1+, and adds objects through the library board.

## Studio UI files

`Studio/app/static/index.html` is only the page layout. Styles are in `css/studio.css`. The
JavaScript is split by area and loaded in this order:

| File | |
|---|---|
| `util-ipc.js` | helpers, IPC-7351B land equations |
| `padshapes.js` | pad shapes: rotation, rounded/chamfered/octagon/trapezoid, rings, arcs, polygons; gap checks |
| `params.js` | part parameters: template (rename, hide, your own), values, KiCad/Altium output |
| `families.js` | package families, presets (grouped), field editor |
| `footprint.js` | pads, silkscreen, courtyard, pin-1 mark, footprint view |
| `symbol.js` | symbol layout (IC box, discretes, test point) and preview |
| `symdraw.js` | IC symbol drawn like the datasheet block diagram: pin positions and inside graphics on the 100-mil grid |
| `panzoom.js` | wheel zoom and drag for footprint and symbol |
| `writers.js` | KiCad footprint/symbol, Altium scripts, `.ppart` |
| `allegro.js` | Allegro / OrCAD PCB padstack scripts, SKILL footprint script |
| `verify.js` | Top-view check: footprint pads against the lead positions read from the datasheet |
| `model3d.js`, `step-writer.js`, `view3d.js` | Generic 3D solids, STEP writer, 3D preview |
| `update.js` | checks, measurements, the update loop |
| `pdf.js`, `apply.js`, `extract.js`, `offline.js` | datasheet pages, AI and offline extraction |
| `library.js` | library browser |
| `main.js` | start-up: settings, event handlers, responsive panels (loads last) |

All files are plain scripts sharing one global scope; there is no build step.

## Endpoints (local only)

| Endpoint | |
|---|---|
| `POST /api/pdf`, `GET /api/page/<id>/<n>` | upload a datasheet, page images |
| `POST /api/extract` | run Claude Code / Codex CLI / API |
| `POST /api/export` | save to the library folder or return a zip |
| `POST /api/step`, `GET /api/stepmesh/<id>` | imported 3D model upload (STEP, OBJ, IGES, Parasolid; `app/cad3d.py` reads OBJ and IGES and writes the OBJ as STEP) and preview mesh |
| `GET /api/status`, `POST /api/settings` | tools found, settings |
| `GET /api/library`, `GET /api/library/spec/<name>` | saved parts, reopen one |
| `POST /api/library/requeue`, `POST /api/library/delete` | send to Altium again, remove from the list |
| `POST /api/ai/<claude\|codex>/<install\|login>` | open the setup script window (`app/tools/*.ps1`) |
| `POST /api/quit`, `GET /about` | stop Studio; version and licences |

The server listens on 127.0.0.1 only.
