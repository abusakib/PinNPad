# Cadence Allegro / OrCAD PCB

> **Status: new and not yet tested in Allegro.** The files follow scripts that are known to work in
> Allegro 24.1 (Qt Padstack Editor). Older versions (before 17.4) will probably not run the padstack
> scripts. Please report what works and what doesn't.

Allegro PCB Editor and OrCAD PCB Editor use the same footprint files, so one output covers both.
PinNPad makes the **footprint** (package symbol). The schematic symbol for OrCAD Capture is not
made yet.

## Output

Choose **Output › Allegro / OrCAD PCB** (the main button becomes **Send to Allegro**) or
*All three* (KiCad + Altium + Allegro).

### With Allegro installed on this computer (recommended)

*Make .pad, .dra and .psm with my Allegro* (Allegro block of the LIBRARY panel, on by default) lets Studio
run the Cadence tools itself. The panel shows which installation it found (the newest under `C:\Cadence`,
or `%CDSROOT%`). The library folder then gets only the finished files, in one flat folder (Allegro looks
for padstacks and symbols only directly in the `padpath` / `psmpath` folders):

```
allegro/
├─ pp_sr195x58.pad        one padstack per pad type, shared by all footprints
├─ <footprint>.dra
├─ <footprint>.psm
└─ <footprint>.step       3D model
```

1. The **Padstack Editor** (`padstack_editor -s`) makes each padstack the folder does not have yet; its
   window opens briefly and closes by itself after saving.
2. The **PCB Editor** opens (`allegro -s <script>`): the script creates the new package symbol, draws it with
   the SKILL file, zooms to it and saves it (`.dra` + `.psm`).
   - *Keep Allegro open after saving* (on by default): Allegro saves straight into the library folder and stays
     open on the footprint, so you can check it; what you change and save there goes into the library.
   - Off: Studio closes Allegro once both files are written. The first time, Allegro may ask which
   product to use: choose it and tick *Use as default*, so later runs go straight through.
3. Scripts, journals and logs of both tools stay in a temporary folder that is deleted afterwards.

Once: in Allegro, **Setup › User Preferences › Paths › Library**, add the `allegro` folder to `padpath`,
`psmpath` and `steppath`. For 3D: **Setup › Step Package Mapping**, map `<footprint>.step`.

If something fails, Cadence's journal and log files are kept in `%TEMP%\PinNPad_Allegro_log` (the note in
Studio says so): send them when you report it.

If the PCB Editor step does not finish (a dialog waiting, no SKILL in your OrCAD tier, no licence), the
padstacks are still made and `<footprint>.il` is kept next to them: open **File › New › Package symbol**,
run `skill load("<folder>/allegro/<footprint>.il")` in the command line and save.

### Without Allegro on this computer (or for Export .zip)

PinNPad writes the scripts instead, one folder per footprint:

```
allegro/<footprint>/
├─ pad_<padstack>.scr     one Padstack Editor script per pad type
├─ run_padstacks.bat      runs all of them
├─ <footprint>.il         SKILL script: draws the package symbol
├─ <footprint>.step       3D model
└─ README.txt             the steps below
```

Padstack names describe the pad, e.g. `pp_sr195x58` (SMD rectangle 1.95 × 0.58 mm),
`pp_tc170x170d100` (through-hole circle 1.70 mm, drill 1.00 mm). Footprints that share a pad size
share the padstack.

#### Steps

1. Double-click `run_padstacks.bat`. It finds `padstack_editor.exe` under `C:\Cadence\…` or
   `%CDSROOT%\tools\bin` and creates the `.pad` files in the same folder. Existing `.pad` files
   are kept.
2. Allegro: **Setup › User Preferences › Paths › Library**: add the folder to `padpath`,
   `psmpath` and `steppath`.
3. **File › New › Package symbol**, with the footprint name, in the same folder.
4. In the command line: `skill load("<footprint>.il")`. Use forward slashes in a full path.
5. **File › Save** creates `<footprint>.dra` and `<footprint>.psm`.
6. 3D: **Setup › Step Package Mapping**, select the footprint and map `<footprint>.step`.

## Schematic symbol for OrCAD Capture

*Send to Allegro* (and *Save to library* / *Export .zip* with Allegro chosen) also writes the schematic symbol as
OrCAD Capture **Library XML**: `capture/<part>.xml` in the library folder, with a README next to it. Turn it into an
`.olb` library in Capture:

1. In **OrCAD X Capture 23.1 or newer** (also Capture 17.2 and later): **File › Import › Library XML**.
2. **Browse**, choose `<part>.xml`, **OK**.
3. Capture writes `<part>.olb` into the `capture` folder of your library folder (the path is in line 3 of the XML;
   Studio makes that folder, also for an *Export .zip*).
4. **File › Open › Library** to look at it, or add it to a design with **Place › Part › Add Library**.

The part has the pins (numbers, names, pin types; active-low names with a bar), the symbol drawing (IC box or the
passive / diode / transistor symbol with circles, arcs and filled shapes), the reference prefix, Value, your
parameters, and the **PCB Footprint** property set to the Allegro footprint PinNPad makes, so Capture and PCB Editor
fit together. Pin ends sit on Capture's 0.1 inch grid. A symbol split into several units becomes a part with
sections A, B, C … (heterogeneous package). The file follows Capture's own schema (`olb.xsd`).

## What the script creates

| Item | Allegro layer |
|---|---|
| Pins with numbers | padstacks from step 1 |
| Special pad shapes (ring, arc, octagon, polygon) | `ETCH/TOP`, `SOLDERMASK_TOP`, `PASTEMASK_TOP` shapes on a small round pin |
| Silkscreen and pin-1 dot | `PACKAGE GEOMETRY/SILKSCREEN_TOP` |
| Body outline | `PACKAGE GEOMETRY/ASSEMBLY_TOP` |
| Courtyard, with `PACKAGE_HEIGHT_MAX` | `PACKAGE GEOMETRY/PLACE_BOUND_TOP` |
| Reference designator | `REF DES/SILKSCREEN_TOP` and `REF DES/ASSEMBLY_TOP` |
| Value | `COMPONENT VALUE/ASSEMBLY_TOP` |

Each step runs on its own: if your Allegro version rejects one, the rest is still drawn and a
message at the end says how many steps failed.

## Limits

- **Rounded rectangles** become plain rectangles (the script does not set the corner radius yet).
- **Rotated pads**: 90°/270° use a padstack with swapped width and height; other angles rotate the pin.
- **Pads with the same number** (for example the ground ring of a microphone, or USB-C shield
  pads) get unique numbers `2`, `2_2`, `2_3`, because Allegro needs one number per pin. Give the
  schematic symbol those pins too.
- **OrCAD X PCB**: choose *Cadence product › OrCAD X PCB* in the Allegro section. OrCAD asks for the design
  parameters (*Create a New Design*) when a footprint is made; PinNPad answers it with OK (units and size do not
  matter, the footprint sets millimetres itself). Tested with OrCAD X PCB Professional 25.1.
- **OrCAD PCB Designer** has no `skill load` command. Send to Allegro therefore adds two lines, once, to
  `<HOME>/pcbenv/allegro.ilinit` (your own lines stay; a copy `allegro.ilinit.before-pinnpad` is kept). They load
  PinNPad's job file only while a Send to Allegro runs. To undo, delete the two lines marked `; PinNPad`.
  The manual `skill load(...)` way below works only in full Allegro; in OrCAD add the .il to allegro.ilinit instead.
- Solder mask expansion is the pad's mask value, or 0.05 mm per side. Paste mask equals the pad.
