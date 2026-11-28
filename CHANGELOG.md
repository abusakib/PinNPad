# Changelog

## 1.0.0

First public version.

- **Send to Allegro** says what it did: the footprint is made in Allegro, the schematic symbol is saved as
  `capture/<part>.xml` to import in OrCAD Capture (*File › Import › Library XML*); same note in the Allegro panel.
- **OrCAD Capture symbol**: the symbol box (SymbolBBox) is now the body only, as in Capture's own libraries, so
  Capture turns the names of pins on the top and bottom edges; Reference and Value sit outside the pins.
- **Faster builds**: `build_exe.bat` skips pip when the requirements are unchanged and reuses PyInstaller's analysis;
  quick installer compression is the default (`release` for the smallest setup file), plus `noinstaller` and `clean`.
- **QFN / DFN 3D**: terminals on the far sides no longer show through the body; each terminal is the contact under
  the body plus its flank on the body edge.
- **OrCAD Capture symbol** for Allegro / OrCAD users: Send to Allegro also writes `capture/<part>.xml` (Capture
  Library XML, *File › Import › Library XML* in OrCAD X Capture 23.1 and newer, also 17.2+) with pins, pin types, drawing, parameters and the PCB
  Footprint set to the Allegro footprint; circles, arcs and filled shapes as Capture shapes; split symbols as sections
  A, B, C; the .olb goes into the library's capture folder (also from Export .zip). Not yet tried in Capture.
- **Documentation**: new User Manual (docs/user-manual.md) and tutorial outlines for KiCad, Altium and Allegro
  (docs/tutorials). Author contact in README, Settings and About.
- **Pasted chat answers, all package types**: numbers written as text ("0.5 mm", "0,5", "20 mil", "0.02 in"),
  ranges ("0.4-0.6", "0.5 ± 0.05", [min, nom, max], {"min", "max"}) and [min, max] for a single value are all read;
  the BGA layout "ringc" was read as "ring".
- **BGA from pasted or extracted JSON**: a pitch or height given as [min, max] no longer becomes empty (all balls
  were drawn on one spot); new values *Land diameter* and *Solder mask opening* take the datasheet footprint. Parts
  with more than 40 pins no longer report "pads the datasheet top view does not show" when only the corner leads are listed.
- **Package to extract**: when the pages show several packages (ballout and pinout on one page), Studio lists them;
  the one you click is the only one Extract builds, and its drawing pages can be added with one click.
- **Antenna keep-out areas**: rectangles in the Package panel (or from Extract), shown hatched in the footprint view and
  written to KiCad (rule area), Altium (Keep-Out layer) and Allegro (route and via keep-out). New preset
  ESP32-WROOM-32 with its antenna keep-out.
- **Overlay datasheet › Move page**: drag, scale (wheel) and nudge (arrow keys) the page under the pads.
- **DPAK / D2PAK**: the body sits toward the tab as on the real part (new value *Tab beyond the body*); the footprint
  origin is the body centre. The metal tab no longer shows through the body in 3D.
- **3D view drawing order**: pins through the board no longer show on top of the board, colour bands and other
  parts laid on a body are drawn in front of it, and the DPAK/D2PAK tab starts at the body edge instead of covering it.
- **Overlay datasheet** in the footprint view: a datasheet page under the pads, with page choice, opacity,
  *Align by 2 pads* (click pad 1 and a far pad on the drawing) and *Rotate 90°*, to check the land pattern by eye.
- **Connector presets** in *Datasheet land pattern*: JST PH, JST XH, Molex KK 254 (2 to 8 pins, through-hole),
  JST SH and JST GH (SMD with mounting pads), SMA vertical jack, and eight USB-C receptacles: USB 2.0 16-pin (HRO,
  XKB, Palconn SMD; GCT through-hole), USB 3.x 24-pin (Amphenol SMD and hybrid, JAE vertical) and 6-pin power only,
  with pin lists. USB-C pads come from the KiCad footprint library. Connectors get shaped 3D bodies (USB-C shell
  with opening, vertical USB-C, wire-to-board housings, SMA jack) and the symbol reference J.
- **3D view: Bottom** next to Iso / Top / Front / Side: the part seen from below without the board (terminals,
  balls, exposed pad, leads); dragging up past the board brings the board back.
- **Round 3D bodies are round**: lying cylinders (axial resistors and diodes, MELF), standing discs (varistor, NTC) and
  LED domes were stacks of thin slices; they are now true faceted round bodies, in the preview and in the STEP file.
- **BGA generator**: ball layouts full grid, perimeter rings, rings + centre block (thermal balls) and staggered;
  typical ball size for the pitch when b is empty; 20 presets from 0.4 mm WLCSP to 1.27 mm PBGA, incl. DDR3
  FBGA with empty middle columns, grouped by pitch. The AI gives the layout while extracting.
- **Find datasheet: choose the AI** in *Settings › AI for the web search*: Claude (fast), Claude Sonnet or ChatGPT (Codex).
- **Pages to use** in the DATASHEET panel (e.g. `17, 62-64`): for datasheets with several packages or SMD and
  through-hole versions, only these pages are read and the AI ignores the other packages.
- **Pasted JSON from a chat** is repaired before reading: backslashes JSON does not allow (`\_`, `\Omega`,
  `C:\path`), line breaks in texts, smart quotes, trailing commas and code fences no longer stop it.
- **Only Studio's own window gets in**: every start makes a secret key that only Studio's window receives; a browser
  pointed at http://127.0.0.1:8765 gets a short notice and no page, no files and no API.
- Questions and messages use Studio's own dialog (the browser's boxes showed `127.0.0.1:8765 says`).
- **Clear stops a running search or download** in Find datasheet: the AI web search is ended (with the programs
  it started, so it does not keep using your plan), and a download that finishes afterwards is thrown away.
- The **Part** field in the top bar is a search box only: it shows what you typed or searched, never a guess from
  a file name or the extracted part number (that one is in the PART panel; the AI still gets both as hints).
- The **Files** tab is gone (the files are written when you save or export).
- **Predefined 3D bodies** for every family (see docs/studio.md › Generic 3D bodies): new axial resistor (colour
  bands) and diode (band), radial electrolytic / buzzer cylinder, 3 / 5 mm LED dome, tactile switch, TO-247 and
  MELF / MiniMELF, with presets and KiCad-style names; the AI picks the body while extracting.
- **AI answers kept their text values**: kind (chip / molded), size, 3D style and crystal type were turned into
  "not a number", so e.g. an SMA diode from the AI got chip land patterns. Fixed.
- **Disc parts in the datasheet land-pattern family**: *Body shape › Disc, standing* (3D disc on its leads, name
  `RV_Disc_D6.8mm_W4mm_P5mm`); a varistor / NTC / PTC with two through-hole pads described as disc or radial gets
  it automatically. Names built from long package texts are tidied (no brackets, no repeated underscores).
- **Find datasheet lists only results with a datasheet link** (LCSC results without one led to a RoHS certificate);
  certificates and declarations are never followed or accepted as the datasheet. *Settings › Claude model for the
  web search*: Haiku (fast) or Sonnet.
- **Updates take effect at once**: starting Studio while an older build still runs in the background stops the
  old one (before, the new start only showed the old window, so the old code kept running).
- **Start over**: click the PinNPad logo for an empty window (asks first when a part is open).
- **Find datasheet**: a pasted link no longer reuses the part number typed in the search (the AI was asked about
  that part while reading another datasheet); the part number now comes from the datasheet. *Clear* buttons for the search and for the link.
- **Leaded disc parts** (varistor / MOV, disc NTC / PTC, disc capacitors): *Body › Disc, standing* in the
  through-hole family, with a standing-disc 3D model, KiCad-style names (`RV_Disc_D15.5mm_W4.6mm_P7.5mm`) and
  presets for S07 / S10 / S14 / S20 varistors and a 5 mm NTC disc; the AI uses it for leaded disc parts.
- **Find datasheet searches the distributors first**: Mouser and DigiKey at the same time (free keys in Settings;
  DigiKey is new, with client ID and secret), then LCSC (free community search jlcsearch, no key, optional),
  and the AI on the web only when none of them has the part.
- **More symbol types** (grouped in Symbol › Type): varistor (MOV, ref RV), gas discharge tube (GDT), ferrite bead
  (FB; the ferrite presets use it), photodiode, battery (BT), buzzer (BZ), potentiometer / trimmer (RV), N/P-JFET,
  IGBT, thyristor (SCR), TRIAC, bridge rectifier, common-mode choke, 4-pin transformer, optocoupler and
  push-button (2 or 4 pins). Pins are placed by name (A/K/G, MT1/MT2, +/−, ~ …), otherwise in the usual pin
  order; the AI picks these types from the datasheet.
- **Fuse, PTC and NTC symbols**: new symbol types *Fuse* (box with the lead through it, ref F), *PTC* (resettable
  fuse / PTC thermistor, +t°, ref F) and *NTC thermistor* (−t°, ref TH), with presets (fuses 0603 / 1206, PTC
  0805 / 1206 / 1812, NTC 0402 / 0603 / 0805), IPC names FUSC… / RESC…, categories Fuses / Thermistors, and the
  AI picks them from the datasheet.
- **Faster part search**: Claude searches with its fast model (Haiku, in the Pro plan) and is told to use one web
  search and open pages only when needed; if Haiku finds nothing, Sonnet tries once. A part number searched again
  the same day is answered at once. (A free Mouser key stays the fastest, about 2 s.)
- **Downloaded datasheet** no longer disappears right after Send / Save / Export (the page view closed and could not
  open again): it stays while you work on the part and is deleted when you move on or close Studio.
- **Allegro option wording**: *Open my Allegro / OrCAD and make .pad, .dra, .psm*; when it is off, *Keep Allegro open*
  is hidden and the save message says that Allegro was not opened and only the scripts were saved.
- **Extraction asks again for missing package values**: when the answer leaves a needed dimension empty (often the
  pitch e, printed only inside a drawing on a page the AI did not open), Studio asks once more for only those
  values, from the package pages the answer names, and notes what it filled in.
- **3D, gull-wing and no-lead leads**: on long two-sided packages (SOIC-14, TSSOP, HTSSOP-44 …) the end leads were
  drawn as wide plates across the body ends; a lead now points the way its pad is long.
- **Footprint view while extracting**: with a value still missing (e.g. pitch 0) Studio showed a footprint with no
  pads; it now says which values are missing.
- **Send to Allegro with OrCAD X PCB**: new setting *Cadence product* (Allegro PCB Designer / OrCAD X PCB). With
  OrCAD, the script answers OrCAD's *Create a New Design* dialog (which stopped the script before) and draws the
  footprint through `allegro.ilinit`; if that file cannot be written, Studio says so instead of trying
  `skill load`, which OrCAD does not have.
- **Pads**: tantalum and polymer capacitors (A–D cases) no longer get pads pushed in under the body (case A had only
  0.14 mm between the pads; now the pads stop at the terminal inner edge, as in KiCad's EIA footprints); every
  2-terminal part keeps at least 0.2 mm between its pads. Allegro exposed pads now get the same reduced paste
  opening as KiCad and Altium (about 50 % instead of 100 %). KiCad rotated pads are rounded like the others.
- **Through-hole single row**: TO-92, TO-220 and SIP footprints were named after the previous part's package
  (e.g. `SOIC-8_P2.54mm`); they now use the package (`TO-92_P2.54mm`, `TO-220-3_P2.54mm`, `SIP-4_P2.54mm`).
- **3D**: TO-92 has its flat-front round body, TO-220 its metal tab above the body; an exposed pad that is not at
  the centre is drawn where it is. All 113 presets and datasheet-style parts were checked: valid STEP, size and
  height match the body, a lead over every pad.
- **KiCad add-on (.zip for the Plugin and Content Manager)** now shows the PinNPad icon.
- **Top bar**: Output and Extraction show their full choice (*All three*, *Claude Code*; details in the tooltip);
  the bar stays on one row down to 1280 px wide. Esc closes Settings and *AI connections*.
- **Send to Allegro works with OrCAD PCB Designer** (Professional/Standard): OrCAD cannot load SKILL from a script
  (`skill load` is missing there), so Studio adds once two lines to `<HOME>/pcbenv/allegro.ilinit` (a backup
  `allegro.ilinit.before-pinnpad` is kept) that load a small PinNPad job file at start; the script then runs the
  command `pinnpad_draw`. The job file is deleted after each run. Full Allegro keeps `skill load` (only OrCAD uses
  allegro.ilinit: switching Allegro to it too had left the footprint empty).
- Allegro footprint names are made Allegro-safe: only letters, digits, `_` and `-` (no dots), at most 31
  characters (e.g. `MAX_LCC-18 module (9.7 x 10.1 mm)` -> `MAX_LCC-18_module_9_7_x_10_1_mm`).
- **Send to Allegro**: the Padstack Editor now closes by itself after each padstack; the PCB Editor opens
  visibly (without a window Allegro 25 stopped before the script) and creates the new package symbol inside its
  script (starting it with a not yet existing .dra crashed Allegro 25); a clear message if Allegro writes no journal. The script ends with *save*; Studio closes
  Allegro once the .dra and .psm are written (Allegro 25 crashed on *exit* while still busy saving). *Keep Allegro open after saving* (on by default) leaves
  Allegro open on the footprint, zoomed to it and saved straight into the library. On failure the Cadence journals are kept in `%TEMP%\PinNPad_Allegro_log`.
- **Faster Extract**: the inside of the datasheet drawing is no longer read during Extract (pin sides and order
  still are); it is made when you press **Draw it like the datasheet**. Pin arrangement lists the default
  (*Datasheet sides*) first; the two drawing options become available once a drawing exists.
- Studio's own window could hang ("not responding") while starting: fixed.
- The installer refreshes Windows' icon cache and gives Studio its own taskbar identity (PinNPad.Studio), so
  the taskbar and shortcuts show the current icon after an update.
- **New name: PinNPad** (formerly Pin&Pad), the same everywhere: logo, window title, menus, installer, Altium
  loader, docs and file names (`PinNPad Studio.exe`, `PinNPad-Setup-<version>.exe`, `PinNPad_config.ini`,
  `PinNPadLoader.vbs` / `.dfm`, `PinNPad_Loader.PrjScr`, default libraries `PinNPad.SchLib` / `PinNPad.PcbLib`,
  KiCad `PinNPad.kicad_sym` / `PinNPad.pretty`, repository `PinNPad`). An update takes over the old
  `pinpad_config.ini`, removes the old program and loader files, and still recognises KiCad library entries made
  by earlier builds; libraries you already have are not renamed.
- **Logo**: the PinNPad mark (a datasheet page as the chip body, schematic pins on one side, copper pads
  on the other) in the Studio header, the window and taskbar icon, the exe and installer icon (16 to 256 px,
  with a simplified drawing for 16 to 24 px), the About page and the README. The name is written
  PinNPad / PinNPad Studio wherever it is read; PinNPad only in file names.
- **Own window**: Studio opens in its own window (pywebview, Edge WebView2 on Windows) instead of a web
  browser (can be made as small as 560 × 420; the layout adapts); Save as dialogs for exports; web links open in the browser. Falls back to the browser if the
  window cannot be opened, or with `--browser`.
- **Find datasheet** (magnifier in the Part field): search by part number with Mouser (free key, optional)
  or with the AI's web search, download the PDF and extract it. Downloaded datasheets are temporary: they stay
  while you work on the part and are deleted when you move on (another PDF, a new part, a Library part, closing
  Studio); the link stays in Datasheet URL.
- Output decides what Studio shows: the main button is **Send to KiCad / Altium / Allegro** (or Save to
  library for several tools), and the LIBRARY panel, Files tab and Library list show only those tools.
- **Send to KiCad** adds the library to KiCad's global library tables (every installed KiCad 6+), so parts
  appear in KiCad directly.
- **Send to Allegro** runs the Padstack Editor and PCB Editor installed on the computer and keeps only the
  finished .pad, .dra, .psm and .step files (scripts as before when Allegro is not installed).
- **Export KiCad package**: a Plugin and Content Manager package (.zip) of the library for Install from File.
- **PinNPad Studio**: datasheet PDF to schematic symbol, IPC-7351B footprint and 3D model,
  with a live preview, cross-checks of the extracted values, and the datasheet page shown
  next to the footprint or symbol for comparison.
- Extraction with Claude Code, ChatGPT (Codex CLI), copy/paste into claude.ai or chatgpt.com,
  a Claude API key, or offline text parsing.
- Package families: 2-terminal, gull-wing (2 and 4 sides), no-lead (QFN/DFN), BGA, and
  datasheet land patterns with body centre offset, including through-hole pads, slotted holes,
  pads shared by several pins (USB-C) and non-plated mounting holes.
- Symbols laid out like the datasheet, grouped by function, multi-part for large parts;
  parameters Value, Manufacturer, MPN, Datasheet, Category, Package, Description.
- Generic 3D models (passives look like the real part: resistor, MLCC, ferrite, inductor,
  tantalum, polymer, electrolytic, diode, LED) with presets for common sizes, or Import .STEP 3D with rotation, offset, auto-align and a real 3D preview
  (optional cascadio/OpenCASCADE).
- Output for KiCad (`.kicad_mod`, `.kicad_sym`, STEP) and Altium Designer.
- **PinNPad Loader** for Altium: adds parts to your SchLib/PcbLib including the 3D model and
  places them on the schematic; list refreshes automatically.
- Pin headers and terminal blocks without a datasheet: rows × pins × pitch, footprint, symbol
  (connector, reference J) and 3D model.
- Test pads and test points: SMD or through-hole, optional larger mask opening, no paste by default,
  test point symbol (reference TP), KiCad-style names such as `TestPoint_Pad_D1.0mm`.
- Pad shape follows the datasheet drawing in datasheet land patterns: square/rectangular or round
  (`"shape"` per pad, or a diameter), with an *SMD pad shape* override.
- Long datasheets (300+ pages): the package, pin and land pattern pages are always given to the AI
  as images, even when the package drawing is at the end.
- BGA without a ball diameter: a typical size for the pitch is used and a warning shown, instead of
  empty lands.
- All pad shapes in datasheet land patterns: rectangle, rounded rectangle, round, oval, octagon,
  chamfered, trapezoid, ring (with spokes), ring segment and any outline, each with rotation;
  round component bodies. KiCad custom pads; Altium pad + copper/mask/paste regions.
- Part parameters you can rename, hide and extend (template for every part); the AI fills your
  own parameters from the datasheet.
- Silkscreen and pin-1 dot shown in the 3D view (generic and imported STEP), with an on/off switch.
- Library browser in Studio: search saved parts, reopen them to change them, send them to Altium again.
- Altium Loader: *Replace* option to update parts already in the libraries.
- Studio adapts to small windows: the toolbar wraps, side panels open as drawers.
- Families and presets grouped in the drop-downs (passives, ICs, connectors and test; resistors,
  MLCC, tantalum, ... ; header pitches).
- Studio code organised into `css/` and `js/` files by area; no build step.
- Windows installer (`PinNPad-Setup.exe`): no Python needed; asks for the library folder, Altium
  libraries (PinNPad defaults or your own), the Altium Loader folder, and optionally installs and
  signs in Claude Code / Codex CLI. Built automatically by GitHub Actions for releases.
- Settings › AI connections: install Claude Code or Codex and sign in with your own account, without
  Node.js, npm or PowerShell 7 (Codex from its official GitHub release when needed).
- Settings › About & licences; `THIRD_PARTY_NOTICES.md`; `THIRD_PARTY_LICENSES.txt` generated with
  every build; SPDX licence tags in the source files.
- Every build is tested end to end (PDF text and images, STEP preview, save, export).
- Shared settings in `PinNPad_config.ini`.
- SOT-23 (3 pins) and SOT-23-5 layouts: pins 1 and 2 on one side, pin 3 opposite in the middle;
  presets SOT-23 and SOT-23-5. The AI follows the top view first (a bottom view is mirrored), and
  swapped E/E1 values (lead span vs body width) are corrected.
- New package families: **Leads + tab** (SOT-223, SOT-89, DPAK, D2PAK) and **Through-hole IC /
  transistor** (DIP, SIP, TO-92, TO-220), with presets and 3D models; rectangular QFPs.
- **Top-view check**: the AI lists where each lead is in the datasheet top view; Studio compares
  this with the footprint and reports wrong, missing, extra or mirrored (bottom-view) pads, with a
  one-click renumber. The prompt maps package names to families.
- **Import 3D model** also takes OBJ (converted to STEP for every tool, unit detected from the
  package size), IGES (used by KiCad; size read from the file) and Parasolid `.x_t`/`.x_b` (used by
  Altium). Tools that cannot read a format get the generic model.
- Diode symbols: **Schottky**, **Zener**, **TVS unidirectional** and **TVS bidirectional**, each with
  its own category (Schottky Diodes, Zener Diodes, TVS Diodes) and presets (SOD-123, SOD-323, SMA,
  SMB, SMAJ/SMBJ ..A / ..CA). The cathode pin always goes to the bar.
- **Crystals and oscillators**: SMD 2-pad, SMD 4-pad and through-hole HC-49 footprints with presets
  and 3D models, crystal symbols with 2 and 4 pins (reference Y).
- **Symbol drawn like the datasheet**: pins at the positions of the datasheet's block diagram and,
  optionally, the drawing inside the box (wires, blocks, transistors, diodes, labels), on the
  100-mil grid, for KiCad and Altium. **Draw it like the datasheet** redraws only the symbol
  from the datasheet page. Pins with the same name (several SW / PGND pins) are kept side by side.
  Compact / Normal / Large are the same layout scaled; inside text scales, pin names do not;
  overlapping inside texts shrink to fit; the AI draws every detail, using named part shapes;
  the inside drawing is no longer bent (all resistors, transistors the same size), wires run straight to their pins
  (50-mil pin grid where needed); the AI is told each part's default orientation; the box grows so
  the inside drawing keeps readable text and parts (Compact is now the default); logic gates
  (AND, NAND, OR, NOR, XOR, XNOR, NOT, buffer, inverted inputs) and cleaner arrows; about 60 named
  parts in all (passives, diodes, transistors, analog, logic, supply), dashed lines and arcs.
- Datasheet drawings are cleaned automatically (straight wires, joined wire ends and T-joints, dots on
  wires, loose arrowheads attached to their wire), and **Draw it like the datasheet** takes a second
  look: the AI compares Studio's rendering with the datasheet page and corrects the differences.
- Arrows in datasheet drawings sit exactly on their wire (head placed by Studio, in line with the
  wire); bigger, datasheet-like arrowheads.
- The settings panel shows what belongs to the open view (Footprint, Symbol, 3D). Right-click a view tab
  (or inside a view) to **split** it with another view or **tile all views**, and to **merge** back to one view;
  draggable dividers; the datasheet panel can be resized by dragging its edge.
- Datasheet drawings: the AI judges every transistor, diode and gate on its own (nmos / pmos by the arrow,
  npn / pnp, diode direction, bubbles) instead of copying the first one; the second look checks each again.
- Pin arrangement starts as **Datasheet sides, PinNPad spacing** for every extracted part (also when the AI
  returned a datasheet drawing; choose "Datasheet drawing" to use it).
- Altium: filled shapes in symbol drawings (arrowheads, diode triangles, ground arrows) are filled, junction dots
  are solid, and text inside the drawing is centred, in Arial and the size of the preview. A backslash in a pin
  name (STBY\RESET) becomes a slash, because Altium would read it as an overbar. Reopen the PinNPad Loader in
  Altium once so it uses the new loader.
- KiCad: text inside datasheet drawings has the same size as in the preview (KiCad's font is larger), so it
  stays inside its blocks.
- Datasheet panel: choose what the mouse wheel does (scroll and turn pages with Ctrl+wheel zoom, or zoom).
- The left and right panels can be minimized to a thin strip, and every panel section folds by its title.
- LED colour: the LED symbol's triangle is filled with the LED colour (KiCad, Altium, 3D lens).
  Cleaner part outlines (no filled diode blobs), LED arrows with closed, filled heads (symbol and drawings), diode leads stop at the triangle.
  Pin names never overlap the drawing (wider name strip, blocks clipped; large symbols previewed at
  true text size).
- **Cadence Allegro / OrCAD PCB** footprint output (new, not yet tested in Allegro): one Padstack
  Editor script per pad type, `run_padstacks.bat`, and a SKILL script that adds the pins,
  special pad shapes, silkscreen, assembly outline, place-bound with height, pin-1 dot, ref-des
  and value text; STEP model next to it.
