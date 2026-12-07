# Using PinNPad Studio

![Studio](images/footprint.png)

## Workflow

1. **Open the datasheet** (left panel), or find it by part number with the magnifier in the
   **Part** field (see [Find datasheet](#find-datasheet)). Studio reads the PDF locally and lists the
   pages it found for the pin table, the package drawing / land pattern and the block diagram.
2. Optionally type the **Part** number and **Package** in the toolbar when the datasheet
   covers several variants (for example `TPS61288RQQR`, `VQFN-16`).
3. Choose the **Extraction** mode and press **Extract** (see [extraction.md](extraction.md)).
4. **Review** the result in the three tabs: Footprint, Symbol and 3D. Every value in the
   right panel can be edited and the preview and checks update immediately.
5. Choose the **Output** (KiCad, Altium, Allegro or several) and press the main button: **Send to
   KiCad**, **Send to Altium** or **Send to Allegro** for one tool, **Save to library** for several.
   Or **Export .zip** for a single part. The LIBRARY panel shows only the options of the chosen tools ([KiCad](kicad.md), [Altium](../integrations/altium/README.md), [Allegro](allegro.md)).

**New blank part** starts without a datasheet: pick a package family and type the values.

## The panels

| Panel | Content |
|---|---|
| PART | MPN, Manufacturer, Value, Description, Datasheet URL, Category, and your own parameters (see below). Written into the symbol as parameters |
| PACKAGE | Package family (locked to *From datasheet* after extraction; unlock to change), dimensions as min/max, footprint naming (IPC or datasheet name), IPC density A/B/C |
| SYMBOL | Symbol type (IC box; passives R, potentiometer, C, polarized C, L, ferrite bead, common-mode choke, transformer, crystal; protection fuse, PTC, NTC, varistor, GDT, TVS; diodes incl. Schottky, Zener, LED with colour, photodiode, bridge; MOSFET, BJT, JFET, IGBT, SCR, TRIAC; optocoupler, push-button, battery, buzzer). Pins are placed by their names (A/K/G, D/S/G, +/−, ~ …); 4-pin chokes, transformers and push-buttons take the pins in list order (first two = one winding / one side), pin arrangement, datasheet drawing, multi-part split, pin list |
| 3D MODEL | **Generic 3D** (built from the package values and the body type, see below) or **Import 3D model** (manufacturer STEP, OBJ, IGES or Parasolid file) with rotation/offset and Auto-align |
| LIBRARY | Library folder and library name (stored in `PinNPad_config.ini`) |

The settings panel follows the open view: **Footprint** shows PACKAGE, **Symbol** shows SYMBOL,
**3D** shows PACKAGE (the body sizes) and 3D MODEL. PART and LIBRARY
are always there.

**Split and merge views**: right-click a view tab (Footprint, Symbol or 3D), or right-click inside a view:

| You right-click | Menu |
|---|---|
| a single view | **Split with** the other two views one by one, or **Tile all views** (Footprint, Symbol and 3D side by side) |
| a pane of a split | **Merge: keep … only** (this view stays, the others close back into their tabs), **Add … pane** (two panes → three), **Close the … pane** (three → two), **Move … to the left / right** |

The view you right-click comes first (left). Each pane shows its own settings. Drag the dividers to resize;
double-click a divider to make the panes equal again. The layout and sizes are remembered. The menu also
opens with the context-menu key or Shift+F10 on a focused tab.

**Datasheet page ◨** (right end of the tab bar) shows the datasheet page next to the view:
the package / land pattern page for Footprint and 3D, the pinout or block diagram for Symbol.
Drag its left edge to make it wider or narrower (double-click: back to the default). Page through
with ◀ ▶, zoom with + / −, drag to pan. The mouse wheel has two modes (menu in the panel header,
remembered):

- **Wheel: pages · Ctrl+wheel: zoom** (default): the wheel scrolls through the page and turns to the
  next or previous page at its end; Ctrl+wheel zooms.
- **Wheel: zoom**: the wheel zooms, without Ctrl.

Use it to compare pad positions and pin names before saving.

Click a section title (DATASHEET, EXTRACTION, PART, PACKAGE, SYMBOL, 3D MODEL, LIBRARY) to fold it to
one line, and again to unfold it; folded PART still shows the part name. Remembered.

The **«** / **»** buttons at the top of the left and right panels minimize them to a thin strip,
so the drawings get the whole width; click the strip to open the panel again (remembered).

The **Checks** strip shows warnings (for example values not found in the datasheet, pads
sticking out of the body, symbol pins without pads). Cross-checks compare the extracted values
with each other: overlapping pads, holes as large as their pad, a pad pattern that does not fit
the body (wrong units), no pad 1, pins without names, the same name on several pins, and pin
count against pad count. **Measurements** shows the computed IPC
values (Z, G, X, courtyard, minimum pad gap).

Footprint view buttons: *Top (PCB)* is the normal view. *Bottom* mirrors the view for comparing
with bottom-view drawings (BGA ball maps are often drawn from below); it does not change the part.

**Package to extract**: when the chosen pages (or the pages Studio found) show more than one package, for example
the WLCSP49 ballout and the LQFP64 pinout on one page, Studio lists the package names under *Pages to use*. Click
the one you want: it goes into the Package field, and Extract builds only that package (its pinout or pin-table
column, its drawing, its land pattern). If its drawing is on pages you did not choose, Studio names them and
*Add* puts them into *Pages to use*.

**Overlay datasheet** (shown once a datasheet is open) puts a datasheet page under the pads, semi-transparent, to
check the land pattern against the drawing. Choose the page (it starts on the package page), set the opacity,
zoom in on the land pattern drawing, then **Align by 2 pads**: click the centre of pad 1 on the drawing, then the
centre of the far pad marked with a green ring. Studio scales, turns and moves the page so the drawing sits on
the generated pads; every other pad then shows at a glance whether it matches. *Rotate 90°* turns the page,
*Hide* removes it. **Move page** lets you match it by hand: drag the page under the fixed pads, scale it with the
mouse wheel about the cursor (Shift = fine), and nudge it with the arrow keys (0.05 mm, Shift 0.5 mm); click
*Move page* again to pan and zoom the view as usual. The overlay is only a preview and is never saved.

**Keep-out areas (antenna clearance)** (Package panel): one rectangle per line, `x1 y1 x2 y2` in mm in the same
coordinates as the pads. For modules and ICs with a PCB or chip antenna, enter the datasheet's no-copper area
(Extract fills it in when the datasheet shows one). It shows hatched red in the footprint view and is written as a
rule area on all copper layers with no tracks, vias or copper pour (KiCad), a fill on the Keep-Out layer
(Altium) and ROUTE KEEPOUT/ALL plus VIA KEEPOUT/ALL shapes (Allegro). Studio warns when a pad lies inside it.
The preset *ESP32-WROOM-32* (Datasheet land pattern › RF modules) has pads, pin names and the antenna keep-out
from the KiCad library footprint.

## Part parameters

Every part gets the standard parameters Value, Manufacturer, MPN, Datasheet, Category, Package and
Description. You can change that to match your company's library:

- **Parameters…** (PART panel): rename any standard parameter (for example *Manufacturer* →
  *Manufacturer Company*), untick parameters you do not want written, add or delete your own
  parameters (Voltage, Tolerance, Supplier PN, …).
- **+ Add** under the PART fields adds a parameter quickly; it is also kept for the next parts.
- The list is your **template**: it is saved in your settings and used for every part. Values are
  saved with each part, so **Library › Open** brings them back.
- During **Extract**, the AI also fills your own parameters when the datasheet states them
  (for example *75 V*, *±20 %*); it leaves the rest empty.

In Altium every name is a component parameter. In KiCad the built-in fields *Value*, *Datasheet* and
*Description* keep their names; all other parameters are symbol fields with your names.

## Settings

**Settings** (toolbar, right) holds the library folder and name, the model choices for each AI
mode, and:

| Button | |
|---|---|
| AI connections… | install Claude Code / Codex and sign in, see [extraction.md](extraction.md) |
| Quit Studio | stops the Studio program (closing its window does the same) |
| About & licences | version, MIT licence and third-party licences |

If a red bar says *the old Studio program is still running*, Studio was updated while it was
running: **Quit Studio** and start it again.

## Small windows

Below about 1100 px wide, the left panel (datasheet and extraction) opens from **☰ Datasheet**
in the toolbar; below about 780 px, the right panel opens from **Part ☰**. Click outside the
panel or press Esc to close it. The toolbar wraps onto a second row instead of hiding buttons.

## Library

**Library** in the toolbar lists every part saved to your library folder, newest first, with a search
box (name, MPN, manufacturer, category, footprint) and the Altium status (*waiting* in the loader
list, or *added*).

| Button | |
|---|---|
| Open | loads the part back into Studio with all its values, pins and 3D model, to change it |
| To Altium | puts it in the loader list again (e.g. to add it to another library, or after a change) |
| Remove | removes PinNPad's record and waiting files; your libraries are not changed |

## What "Save to library" writes

Into the library folder from `PinNPad_config.ini`:

| File | Output |
|---|---|
| `<lib>.pretty/<footprint>.kicad_mod` | KiCad |
| `<lib>.kicad_sym` (symbol added or replaced) | KiCad |
| `<lib>.3dshapes/<footprint>.step` | both |
| `altium/queue/<part>.ppart` | Altium (read by the Loader) |
| `specs/spec_<part>.json` | both (the values used) |

**Export .zip** contains the same part for KiCad (paths relative to the project,
`${KIPRJMOD}`) and for Altium as two scripts (`GeneratePcbLib.pas`, `GenerateSchLib.pas`)
that you run with *File > Run Script* on an open PcbLib / SchLib.

## Keyboard and mouse

- Footprint and Symbol: mouse wheel zooms at the cursor, drag to pan, double-click or **Fit**
  to see the whole part again.
- 3D view: drag to rotate, also below the board to see the underside (through-hole pins and
  solder side); Iso / Top / Front / Side buttons for fixed views.
- After an update, in the browser version, press **Ctrl+F5** once so the browser loads the new interface.

## Starting and stopping

The installed Studio starts from the Start menu, the desktop shortcut, or **Open PinNPad Studio**
in the Altium loader, and opens in **its own window** (no web browser needed). On Windows the window
uses Microsoft Edge WebView2, which is part of Windows 10 and 11. Closing the window stops Studio.
Starting it again while it runs opens another window. It runs only on your computer; nothing is
reachable from the network.

- **Save as**: Export .zip and Export KiCad package ask where to save the file.
- Links to web pages (datasheet links, documentation, sign-in) open in your normal web browser.
- Studio answers only the window it opened itself: every start makes a new secret key that only that window
  gets, so typing http://127.0.0.1:8765 into a browser shows a notice instead of Studio.
- If the window cannot be opened (for example WebView2 removed), Studio opens itself in your web browser
  instead, with that key. To always use the browser, start it with `--browser`
  (`"PinNPad Studio.exe" --browser`) or set the environment variable `PINPAD_BROWSER=1`.

## Find datasheet

Click the **PinNPad logo** (top left) to start over with an empty window.

**Pages to use** (DATASHEET panel): for datasheets that cover several packages or versions (an MCU family in QFN
and LQFP, an IC as SMD and through-hole), type the pages with the pin table and the drawing of the package you
want, e.g. `17, 62-64`, and press Enter. Only these pages are read for pins, package and land pattern, and the
AI is told to ignore the other packages. Empty the field to go back to the pages found automatically.

Type a part number in the **Part** field and press **Enter** (or click the magnifier): *Find a datasheet*
opens and searches at once. Pressing Enter again for the same part number shows the same results
without searching again.

Studio searches in this order and stops at the first source that knows the part:

1. **Mouser and DigiKey at the same time** (about 2 seconds), each only when its free key is in *Settings*:
   - **Mouser Search API key**: create a MyMouser account, then request the Search API key at mouser.com ›
     API hub (up to 1,000 searches a day).
   - **DigiKey client ID and secret**: sign in at developer.digikey.com, create an *organization* and an
     *app* for production, tick the API product **Product Information V4**, and copy the app's client ID and
     client secret. No DigiKey login is needed while searching (client-credentials sign-in).
   Remove a saved key by entering `-`.
2. **LCSC** (no key), through the free community search jlcsearch.tscircuit.com. It is not an official
   LCSC service, so Studio simply skips it if it does not answer.
3. Only if none of them has the part: the AI chosen under **Extraction** (Claude Code or Codex) searches
   the web for the manufacturer's datasheet. Choose it in *Settings › AI for the web search*: *Claude (fast)* (Haiku, usually
   10–30 seconds), *Claude Sonnet* (more thorough, slower) or *ChatGPT* (Codex CLI).

Only results that come with a datasheet link are listed. A link that turns out to be a certificate or a RoHS /
REACH declaration instead of the datasheet is refused, and on product pages Studio follows the datasheet link,
never certificates or declarations.

- Each result shows the part number, manufacturer, description, package and the link. **Download**
  fetches the PDF (from a product page Studio follows the datasheet link), checks that it is a PDF, and
  warns if the part number does not appear on its first pages. *Extract right after downloading*
  starts the extraction at once.
- **Or paste a datasheet link** downloads a link you found yourself; it starts a new part, and the part
  number comes from the datasheet (not from the search field). **Clear** empties the search.
- If a site refuses the download, open the link, save the PDF and drop it into Studio.

Results are remembered for the day: searching the same part number again answers at once.

A downloaded datasheet is temporary: it stays in Studio's temporary folder while you work on the part (also
after **Send to …** / **Save to library** or **Export .zip**, so you can still compare pages), and is deleted with
its page images when you move on: another PDF, **New blank part**, a part opened from the **Library**, or closing
Studio (if Studio was closed abruptly, at the next start). The link is kept in the part's **Datasheet URL**. PDFs you open yourself are never
deleted.


## Generic 3D bodies

The generic 3D model is drawn from one of these predefined bodies. The AI picks the body while extracting; you
can change it under **Package** (field *3D model style*, *Body* or *Body shape*).

| Package family | Bodies |
|---|---|
| 2-terminal | chip resistor, MLCC, ferrite bead, chip inductor, molded power inductor, tantalum, polymer, SMD aluminium electrolytic, molded diode (SOD / SMA), LED, MELF / MiniMELF |
| Through-hole | block (DIP, SIP, relay, film capacitor), TO-92, TO-220, TO-247 / TO-3P, standing disc (varistor, disc capacitor, NTC / PTC), axial lying cylinder (resistor with colour bands, DO-35 / DO-41 diode with band), standing cylinder (radial electrolytic, buzzer, radial inductor), LED 3 / 5 mm dome, tactile switch |
| Gull-wing, no-lead, BGA, tab packages, crystals, headers, test points | drawn from their own package values |
| Datasheet land pattern | rectangular, round, standing disc |

Through-hole bodies get KiCad-style names (`R_Axial_L6.2mm_D2.45mm_P10.16mm_Horizontal`, `CP_Radial_D8.25mm_P3.5mm`,
`LED_D5.1mm_P2.54mm`, `RV_Disc_D11.5mm_W4.3mm_P7.5mm`), and round bodies a round silkscreen and assembly outline.


## BGA generator

Package › Family **BGA** builds any ball grid array: rows, columns and pitch (0.4 mm WLCSP up to 1.27 mm PBGA),
with the ball diameter (left empty, Studio uses the typical ball for the pitch; lands are 80 % of the ball, IPC
non-solder-mask-defined). **Ball layout**: full grid, perimeter rings (*Rings*), perimeter rings plus a centre
block of thermal balls (*Centre block*), or staggered (checkerboard). **Missing balls** removes more (single balls
like `A1` or ranges like `A4-N6`, e.g. the empty middle columns of DDR memory). When the pin list names the
balls (A1, B2 …), *Balls › Only balls named in the pin list* uses exactly those. Rows are lettered A, B, C …
without I, O, Q, S, X, Z. Presets are grouped by pitch. **Land diameter** and **Solder mask opening** take the values
of the datasheet's recommended footprint (e.g. 0.28 mm land, 0.37 mm opening for a 0.5 mm UFBGA); empty = land 80 %
of the ball and the standard mask opening.

## Connector presets

Package › Family **Datasheet land pattern** › Preset lists common connectors, grouped as *wire-to-board,
through-hole* (JST PH 2.0 mm, JST XH 2.5 mm, Molex KK 254 2.54 mm, 2 to 8 pins), *wire-to-board, SMD* (JST SH
1.0 mm and JST GH 1.25 mm with their two mounting pads), *USB-C 2.0 and power only*, *USB-C 3.x (24 pins)* and
*RF* (SMA jack, vertical). Each preset fills an ordinary pad list, so any pad can be edited, plus the pin list for
the symbol (USB-C: GND, VBUS, CC, D+/D-, SBU, TX/RX pairs on 24-pin parts, SHIELD) and the KiCad-style package name.

| USB-C preset | Pins | Mounting |
|---|---|---|
| HRO TYPE-C-31-M-12, XKB U262-16XN-4BVC11, Palconn UTC16-G | 16 (USB 2.0) | SMD, shell through-hole |
| GCT USB4085 | 16 (USB 2.0) | through-hole |
| Amphenol 12401610E4-2A | 24 (USB 3.x) | SMD, shell through-hole |
| Amphenol 12401548E4-2A | 24 (USB 3.x) | hybrid: row A SMD, row B through-hole |
| JAE DX07S024WJ1R350 | 24 (USB 3.x) | vertical, SMD |
| USCX-06FX type | 6 (power only: VBUS, GND, CC1, CC2) | SMD, shell through-hole |

USB-C pads come from the KiCad footprint library (Connector_USB.pretty), the 6-pin one from the recommended
layout in its datasheet; the wire-to-board presets are typical values for the series. Check every preset, and the
3D body height, against the drawing of the exact connector you use (Overlay datasheet helps).

Connector presets get a connector-shaped 3D body (Package › Body shape, also selectable by hand): *USB-C
receptacle, lying* (metal shell with the opening and tongue at the −Y edge), *USB-C receptacle, vertical*, *Wire-to-
board housing* top entry (natural housing, opening and contacts on top) or side entry (opening at −Y, leads and
mounting tabs), and *SMA jack, vertical* (gold base, barrel, dielectric and centre pin). The symbol reference is J. *Blank*
starts an empty pad list for a land pattern from the datasheet.

