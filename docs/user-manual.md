# PinNPad User Manual

This manual walks you through PinNPad Studio from installation to a finished library part. The
reference pages ([Studio](studio.md), [Footprints](footprints.md), [Symbols](symbols.md),
[3D models](3d-models.md)) cover every option in detail; this manual shows you how to use them.

> **Status: early public release (beta).** PinNPad works well for everyday parts, but check every
> generated part against its datasheet before you order boards (see
> [Before you order boards](#13-before-you-order-boards)). Please report problems on [GitHub](https://github.com/abusakib/PinNPad/issues).

**Contents**

1. [What PinNPad does](#1-what-pinnpad-does)
2. [Install and first start](#2-install-and-first-start)
3. [The window at a glance](#3-the-window-at-a-glance)
4. [Your first part, step by step](#4-your-first-part-step-by-step)
5. [Extraction: getting the values out of the datasheet](#5-extraction-getting-the-values-out-of-the-datasheet)
6. [Finding a datasheet](#6-finding-a-datasheet)
7. [Checking the part](#7-checking-the-part)
8. [Editing the footprint](#8-editing-the-footprint)
9. [Editing the symbol](#9-editing-the-symbol)
10. [The 3D model](#10-the-3d-model)
11. [Saving to KiCad, Altium and Allegro](#11-saving-to-kicad-altium-and-allegro)
12. [Parts without a datasheet](#12-parts-without-a-datasheet)
13. [Before you order boards](#13-before-you-order-boards)
14. [Settings](#14-settings)
15. [Problems and where to get help](#15-problems-and-where-to-get-help)
16. [Glossary](#16-glossary)

---

## 1. What PinNPad does

PinNPad turns a component datasheet (PDF) into a complete PCB library part:

| You get | Details |
|---|---|
| Schematic symbol | pins named and grouped like the datasheet, split into several units for large ICs |
| Footprint | IPC-7351B land pattern (density A, B or C), or the datasheet's own recommended land pattern |
| 3D model | a STEP model built from the package dimensions, or the manufacturer's model |
| Parameters | Manufacturer, MPN, Value, Description, Datasheet URL, Category, Package, and your own fields |

The part can go straight into **KiCad**, **Altium Designer** and **Allegro / OrCAD PCB** (footprints).

An AI assistant you already use (Claude or ChatGPT) reads the datasheet. PinNPad then computes the
footprint itself, so pad sizes follow IPC-7351B rules and do not depend on the AI doing arithmetic.
You can also work without any AI: offline text-table reading, or typing the values yourself.

## 2. Install and first start

1. Download `PinNPad-Setup-<version>.exe` from the GitHub [**Releases**](https://github.com/abusakib/PinNPad/releases) page and run it. No
   administrator rights are needed. If Windows shows *"Windows protected your PC"*, click
   **More info › Run anyway** (the installer is not code-signed).
2. The installer asks for:
   - your **library folder** (where parts are saved),
   - your **Altium libraries** (PinNPad's empty default libraries, or your own `.SchLib` / `.PcbLib`),
   - the **Altium Loader folder**,
   - optionally, to install **Claude Code** and/or **Codex** and sign in with your own account.
3. Start **PinNPad Studio** from the Start menu. It opens in its own window. Closing the window
   stops Studio.

You can skip the AI setup and do it later under **Settings › AI connections**. Details, updates,
uninstalling and running from source (macOS, Linux): [Installation](installation.md).

## 3. The window at a glance

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ Logo │ Part [🔍] │ Package │ Extraction ▾ │ Extract ║ New blank part │ Library │ Output ▾ │ Send to … │ Export .zip │ Settings │
├────────────┬───────────────────────────────────────────────────────┬─────────────────┤
│ DATASHEET  │  Footprint │ Symbol │ 3D            Datasheet page ◨   │ PART            │
│ EXTRACTION │                                                       │ PACKAGE         │
│ COPY/PASTE │                 preview of the part                   │ SYMBOL          │
│            │                                                       │ 3D MODEL        │
│            ├───────────────────────────────────────────────────────┤ LIBRARY         │
│            │  CHECKS                              MEASUREMENTS     │                 │
└────────────┴───────────────────────────────────────────────────────┴─────────────────┘
```

| Area | What it is for |
|---|---|
| **Toolbar** | part number search, package name, extraction mode, the main *Send to …* button |
| **Left panel** | open a datasheet, page thumbnails, *Pages to use*, *Package to extract*, extraction progress, copy/paste box |
| **Views** | Footprint, Symbol and 3D previews. *Datasheet page ◨* shows the matching datasheet page beside the view |
| **Right panel** | every value of the part; changes update the preview at once. The sections follow the open view |
| **Checks** | warnings about values that look wrong. **Measurements** shows the computed IPC values |

Useful habits:

- **Click the PinNPad logo** to start over with an empty window.
- Click a section title (PART, PACKAGE …) to fold it. **«** / **»** hide a side panel.
- Right-click a view tab to show two or three views side by side.
- Mouse wheel zooms, drag pans, double-click (or **Fit**) shows the whole part.

## 4. Your first part, step by step

This example makes a part from a datasheet PDF with Claude Code. Other AI options work the same
way (see [section 5](#5-extraction-getting-the-values-out-of-the-datasheet)).

1. **Open the datasheet.** Drop the PDF on the DATASHEET box, or click it and choose the file.
   Studio reads it and shows thumbnails of the pages it found: pin table, package drawing, land
   pattern.
2. **If the datasheet covers several parts or packages**, type the exact **Part** number and the
   **Package** in the toolbar (for example `TPS61288RQQR`, `VQFN-16`). See
   [Several packages in one datasheet](#several-packages-in-one-datasheet).
3. **Choose the extraction mode** (toolbar, *Extraction*) and press **Extract**. Extraction usually
   takes 1 to 3 minutes; the steps show in the EXTRACTION panel.
4. **Check the footprint.** Open *Datasheet page ◨* or **Overlay datasheet** and compare pad
   positions, sizes and pin 1. Read the **Checks** strip.
5. **Check the symbol.** Pin numbers, names and pin types (power, ground, input …).
6. **Check the 3D model.** Height and body shape.
7. **Choose the output** (KiCad, Altium, Allegro, or several) and press **Send to …** (or
   **Save to library** for several tools at once).

The part is now in your library. In Altium, open the PinNPad Loader and press **ADD TO DESIGN**
([section 11](#11-saving-to-kicad-altium-and-allegro)).

## 5. Extraction: getting the values out of the datasheet

### Extraction modes

| Mode | What you need | Cost | Notes |
|---|---|---|---|
| **Claude Code** | a Claude subscription (Pro or higher) | none beyond the plan | reads drawings; recommended |
| **ChatGPT (Codex)** | a ChatGPT account | none beyond the plan | reads drawings |
| **Copy prompt** | any claude.ai or chatgpt.com account | none | you paste the prompt and PDF into a chat yourself |
| **Claude API key** | an Anthropic Console key | pay per use | |
| **Offline** | nothing | none | text tables only, no drawings; nothing leaves your computer |

With every online mode the datasheet is sent to that AI provider. Use **Offline** or type the
values yourself for confidential datasheets. Setup and privacy details: [AI extraction](extraction.md).

### Copy prompt (works with any chat account)

1. Choose **Copy prompt** and press **Prepare prompt**, then **Copy prompt**.
2. Open claude.ai or chatgpt.com, paste the prompt and attach the same PDF.
3. Copy the whole answer (Studio finds the JSON inside it) into the box under COPY / PASTE and
   press **Use pasted JSON**.

Studio is forgiving about how the chat writes numbers: `0.5`, `"0.5 mm"`, `"0,5"`, `"20 mil"`,
`"0.4-0.6"`, `"0.5 ± 0.05"`, `[min, max]` and `{"min": …, "max": …}` are all read correctly.

### Several packages in one datasheet

Many datasheets cover several packages (an MCU in LQFP64, LQFP48 and UFBGA64) or versions (SMD and
through-hole). Tell Studio which one you want:

1. In **Pages to use** (DATASHEET panel), type the pages with the pinout and the package drawing,
   for example `46, 181-183`, and press Enter. Only these pages are read.
2. If these pages show more than one package, **Package to extract** lists the names (for example
   *WLCSP49*, *LQFP64*). Click the one you want. Extract then builds only that package: its pinout or
   pin-table column, its drawing and its land pattern.
3. If the package drawing is on pages you did not choose, Studio says which pages and **Add** puts
   them into *Pages to use*.

Empty *Pages to use* to go back to the pages Studio found automatically.

### When extraction gets something wrong

- Every value stays editable in the right panel; the preview and checks update immediately.
- **Checks** lists the pages each value came from. Compare them with the PDF.
- Extract again after narrowing *Pages to use*, or try the other AI.

## 6. Finding a datasheet

Type a part number in the **Part** field and press **Enter** (or click the magnifier).

1. Studio asks **Mouser** and **DigiKey** at the same time (only when you saved their free keys in
   Settings), then **LCSC**, and only if none of them knows the part, it asks the AI to search the web.
2. Only results with a real datasheet link are shown; certificates and RoHS declarations are refused.
3. Click **Download**. With *Extract right after downloading* ticked, extraction starts at once.

You can also paste a datasheet link into **Or paste a datasheet link**. **Clear** empties the
search; pressing it during a search or download stops it.

A downloaded datasheet is temporary: it is deleted when you move on to another part or close
Studio. PDFs you open yourself are never deleted. How to get the free Mouser and DigiKey keys:
[Studio › Find datasheet](studio.md#find-datasheet).

## 7. Checking the part

Never skip this step. These tools make it fast:

| Tool | Where | Use it to |
|---|---|---|
| **Datasheet page ◨** | right end of the view tabs | see the package or pinout page next to the preview |
| **Overlay datasheet** | footprint view buttons | lay the land-pattern drawing under the pads |
| **Bottom ↕ / Bottom ↔** | footprint view buttons | compare with bottom-view drawings (BGA ball maps) |
| **Checks** | strip below the view | overlapping pads, wrong units, missing pin 1, pins without pads … |
| **Measurements** | right of Checks | IPC values Z, G, X, courtyard, smallest pad gap |

### Overlay datasheet, step by step

1. In the footprint view, click **Overlay datasheet**. The package page lies under the pads.
   Choose another page in the page list if needed, and set the **Opacity**.
2. Zoom in on the land-pattern drawing.
3. Click **Align by 2 pads**, then click the centre of **pad 1** on the drawing, then the centre of
   the pad marked with a **green ring**. The drawing now sits on the generated pads.
4. For a fine match, click **Move page**: drag the page, scale it with the mouse wheel (Shift = fine)
   and nudge it with the arrow keys (0.05 mm, Shift = 0.5 mm). Click **Move page** again to pan the
   view normally.
5. Every pad should now cover its drawn land. **Hide** removes the overlay.

The overlay is only a preview and is never saved with the part.

## 8. Editing the footprint

The PACKAGE panel holds the **package family** and its dimensions. Dimensions are entered as
**min and max**, as in the datasheet table; PinNPad computes the land pattern from them.

### Package families

| Family | Packages |
|---|---|
| 2-terminal | chip R/C/L, ferrite, LED, tantalum, polymer, electrolytic, SOD, SMA/SMB/SMC, MELF |
| Gull-wing, 2 sides | SOIC, SSOP, TSSOP, MSOP, SOT-23, SOT-23-5/6, SC-70 |
| Gull-wing, 4 sides | QFP, LQFP, TQFP |
| No-lead | QFN, DFN, SON, with exposed pad |
| BGA | full grid, perimeter rings, rings + centre block, staggered; WLCSP to PBGA |
| Leads + tab | SOT-223, SOT-89, DPAK, D2PAK |
| Through-hole | DIP, SIP, TO-92, TO-220, TO-247, axial, radial, discs, LEDs, switches |
| Crystal | SMD 2-pad and 4-pad, HC-49 |
| Pin header / terminal block | 1 or 2 rows, any pitch |
| Test pad | SMD and through-hole test points, loops, fixture rows |
| Datasheet land pattern | any pad layout from the datasheet: modules, LGA, power packages, connectors |

Each family has **Presets** (for example *SOIC-8*, *0603*, *JST PH 4 pins*). A preset is a good
starting point; change any value afterwards.

**Density** A (most), B (nominal) or C (least) sets how large the IPC land pattern is. B suits most
boards; A for hand soldering or wave soldering, C for very dense boards.

### Datasheet land pattern (custom pads)

Use this family when the datasheet has a recommended land pattern. One pad per line:

```
number  x  y  width  height  [hole]  [shape]
1      -1.0  0   0.6    1.2
2       1.0  0   0.6    1.2
3       0   -2   1.5    -     0.9            (through-hole: hole 0.9, pad = hole + 0.6)
-       2    2   -      -     1.0  npth      (non-plated hole)
```

Coordinates are in mm from the package centre, x to the right, y up, as in a top-view drawing.
Shapes: `rect`, `roundrect`, `circle`, `oval`, `octagon`, `chamfer`, `trapezoid`, `ring`, `arc`,
`poly`, and `rot=` for rotated pads. **Rotate 90° clockwise** turns the whole pattern. The full
syntax with examples is in the *Shapes* help under the pad list and in [Footprints](footprints.md).

### BGA

Rows, columns, pitch and ball diameter. If the pin list names the balls (A1, B2 …), only those balls
are placed. **Missing balls** removes more (`A1`, ranges like `F6-K11`). **Land diameter** and
**Solder mask opening** take the datasheet's recommended footprint; empty means 80 % of the ball.

### Connectors and RF modules

*Datasheet land pattern › Preset* has ready-made connectors (JST PH, XH, SH, GH, Molex KK, eight
USB-C receptacles, SMA) and RF modules (ESP32-WROOM-32). Each fills the pads, the symbol pins and a
connector-shaped 3D body. Check them against the exact part you buy.

### Antenna keep-out areas

For modules and ICs with an antenna, **Keep-out areas** (PACKAGE panel) takes one rectangle per
line, `x1 y1 x2 y2` in mm, in the same coordinates as the pads. Extract fills it in when the
datasheet shows a keep-out area. It is saved as a no-copper zone on all layers in KiCad, Altium and
Allegro, and Studio warns when a pad lies inside it.

### Silkscreen and naming

- **Silkscreen**: *Body outline* (IPC) or *Around the whole part* (connectors, modules).
- **Footprint naming**: IPC-7351 (`SOIC127P600X175-8N`) or descriptive (`SOIC-8_3.9x4.9mm_P1.27mm`).

## 9. Editing the symbol

The **Pins** box in the SYMBOL panel has one line per pin:

```
number  name  [type]  [side]  [group]
1       VIN   power   L       POWER
2       GND   gnd
3       EN    input   L       CONTROL
4       RESET#                         (# = active low, drawn with a bar)
```

- **Type**: `input`, `output`, `bidir`, `power`, `gnd`, `passive`, `oc`, `tristate`, `nc`. Left out,
  it is guessed from the name.
- **Symbol type**: IC box, or a schematic symbol for passives, diodes, transistors, protection parts,
  optocouplers and more. Pins are matched by their names (A/K, D/S/G, + / −).
- **Pin arrangement**: like the datasheet, like the package, or functional (inputs left, outputs
  right, power top, ground bottom).
- Large ICs can be **split into several units** (by function or by port).

Details: [Symbols](symbols.md).

## 10. The 3D model

| Option | When |
|---|---|
| **Generic 3D** | built from the package dimensions and a body style (chip, MLCC, SOD, QFN, TO-220, USB-C shell …) |
| **Import 3D model** | the manufacturer's STEP, IGES, OBJ or Parasolid file, with rotation, offset and *Auto-align* |

Drag to rotate; the **Iso / Top / Front / Side / Bottom** buttons give fixed views. *Bottom* shows
the underside without the board (terminals, balls, exposed pad). Details: [3D models](3d-models.md).

## 11. Saving to KiCad, Altium and Allegro

Choose the tools under **Output**, then press the main button.

| Tool | What happens | Details |
|---|---|---|
| **KiCad** | **Send to KiCad** writes the footprint, symbol and STEP model into your library and adds the library to KiCad the first time | [KiCad](kicad.md) |
| **Altium** | **Send to Altium** puts the part in the loader list. In Altium, run the PinNPad Loader, select the part, **ADD TO DESIGN** | [Altium](altium.md) |
| **Allegro / OrCAD** | **Send to Allegro** builds the padstacks and the package symbol with your own Allegro or OrCAD PCB Editor, and writes the OrCAD Capture symbol `capture/<part>.xml` (in Capture: *File › Import › Library XML* makes the `.olb`) | [Allegro](allegro.md) |
| **Several** | **Save to library** saves for all chosen tools | |
| **Single part** | **Export .zip** with the KiCad files and Altium scripts | |

**Library** (toolbar) lists every saved part: **Open** loads it back to change it, **To Altium** puts
it in the loader list again, **Remove** deletes PinNPad's record (your libraries are not changed).

> Step-by-step tutorials with screenshots for each tool are in [tutorials](tutorials/README.md).

## 12. Parts without a datasheet

Press **New blank part** and pick a family:

- **Pin header / terminal block**: rows, pins, pitch, hole and pad size.
- **Test pad / test point**: SMD or through-hole, pad size, mask opening, paste on or off.
- **Any other family**: start from a preset and type the values.

The pin list for headers and test pads is filled in automatically.

## 13. Before you order boards

Datasheets are inconsistent and AI extraction can be wrong. For every part, check:

- [ ] **Pin 1** position and orientation match the datasheet top view.
- [ ] **Pad positions and sizes** match the recommended land pattern (Overlay datasheet).
- [ ] **Pin numbers and names** match the pin table, including the exposed pad.
- [ ] **Package variant**: the right package of a multi-package datasheet.
- [ ] **Height** and body size of the 3D model (enclosure fit).
- [ ] **Keep-out areas** for antennas, if any.
- [ ] No warnings left in **Checks** that you cannot explain.
- [ ] After placing it in your EDA tool: run DRC once.

## 14. Settings

**Settings** (toolbar, right):

| Setting | |
|---|---|
| Library folder and name | where parts are saved (also in `PinNPad_config.ini`) |
| AI connections | install and sign in to Claude Code or Codex |
| AI model per mode | which model each extraction mode uses |
| AI for the web search | Claude (fast), Claude Sonnet or ChatGPT, for *Find datasheet* |
| Mouser / DigiKey keys | optional, for fast datasheet search |
| Quit Studio | stops Studio |
| About & licences | version, MIT licence, third-party licences |

The **Parameters…** button in the PART panel sets your own parameter template (rename, hide, add
fields such as *Voltage* or *Supplier PN*). See [Studio › Part parameters](studio.md#part-parameters).

## 15. Problems and where to get help

- [Troubleshooting](troubleshooting.md): common problems and log files.
- A red bar *"the old Studio program is still running"*: press **Quit Studio** in Settings and start
  Studio again.
- Report a bug, a datasheet that fails, or ask for a part type on GitHub [**Issues**](https://github.com/abusakib/PinNPad/issues) (templates are
  provided). Attach the datasheet link and a screenshot.
- Author: Md. Abu Sakib Mozumder, [GitHub](https://github.com/abusakib) · [LinkedIn](https://www.linkedin.com/in/this-is-sakib/).

## 16. Glossary

| Term | Meaning |
|---|---|
| **IPC-7351B** | the standard that defines land pattern sizes from package dimensions and tolerances |
| **Density A/B/C** | IPC land pattern size: most, nominal, least material |
| **Z, G, X** | IPC land pattern values: outer extent, inner gap, pad width |
| **Courtyard** | the keep-clear area around a part for placement |
| **EP** | exposed (thermal) pad under QFN and similar packages |
| **NPTH** | non-plated through hole (no copper), e.g. connector locating pegs |
| **Land pattern** | the copper pads on the PCB for a part (the footprint) |
| **Keep-out** | an area where no copper, tracks or vias may be placed (e.g. under an antenna) |
| **Unit** | one part of a symbol that is split into several (e.g. power unit and I/O unit) |
| **STEP** | the 3D file format used by KiCad, Altium and Allegro |
