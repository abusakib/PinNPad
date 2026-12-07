# Configuration and file formats

## PinNPad_config.ini

Shared by PinNPad Studio and the Altium Loader. Edit with any text editor, then restart Studio
and reopen the loader. Studio and the loader also write it when you change the fields.

```ini
[library]
folder = D:\PCB\Library\PinNPad     ; library folder (output of Save to library)
name = PinNPad                       ; <folder>\<name>.pretty / .kicad_sym / .SchLib / .PcbLib
altium_schlib =                     ; optional: existing SchLib to add parts to
altium_pcblib =                     ; optional: existing PcbLib to add parts to
place_on_schematic = true           ; loader: place the part after adding it

[altium]
altium_loader = D:\PCB\Altium Loader  ; folder of PinNPad_Loader.PrjScr (empty = the source or installed loader default)
```

The installed version keeps `PinNPad_config.ini` in the install folder
(`%LOCALAPPDATA%\Programs\PinNPad`). The installer writes it from your answers; running the
installer again updates the folder, libraries and loader path and keeps `name` and
`place_on_schematic`.

Private settings (API key, model names, your parameter template) are stored per user in `%USERPROFILE%\.pinpad_studio.json`,
not in the shared ini. Environment variables: `PINPAD_PORT` (default 8765),
`ANTHROPIC_API_KEY`.

## .ppart part file (Studio → Altium Loader)

A text file per part in `<folder>\altium\queue`. One record per line, fields separated by `|`,
CRLF line endings. Lengths in **micrometres** for the footprint and **mils** for the symbol,
so the loader never parses decimals (locale independent).

| Record | Fields |
|---|---|
| `PINPAD` | format version (`1`) |
| `LIB` | library name, absolute library folder |
| `FP` | footprint name, description, height (µm) |
| `PAD` | number, x, y, width, height, shape (0 rect, 1 round, 2 rounded rect), drill (0 = SMD), paste expansion, plated (1, or 0 for a non-plated hole), slot length (0 = round hole), solder mask expansion (0 = rule default), rotation (millidegrees, counter-clockwise), corner radius (% of half the short side). Fields at the end may be missing in older files |
| `PADPOLY` | number, anchor x, anchor y, anchor pad size, no paste (1/0), mask expansion, point count, then x and y of every outline point. Pads of any outline: a round anchor pad plus copper, mask and paste regions |
| `LINE` | x1, y1, x2, y2, width, layer (`silk`, `fab`, `crt`) |
| `CIRC` | x, y, radius, width, layer |
| `STEP` | path relative to the library folder, rotX, rotY, rotZ (degrees), offX, offY, offZ (µm) |
| `SYM` | symbol name, description, designator prefix, footprint name |
| `PARAM` | parameter name, value (Value, Manufacturer, MPN, Datasheet, Category, Package, Description) |
| `SPART` | part number, part count (multi-part symbols; following records belong to this part) |
| `SRECT` | x1, y1, x2, y2, filled (mils) |
| `SLINE` | x1, y1, x2, y2 |
| `STRI` | three corner points (filled triangle) |
| `SARC` | centre x, y, radius, start angle, end angle |
| `SPIN` | number, name (`\` after a character = overbar), x, y, direction, length, electrical type, hide name |

Example:

```
PINPAD|1
LIB|PinNPad|D:\PCB\Library\PinNPad
FP|SOIC127P600X175-8N|Timer | IPC-7351B B|1750
PAD|1|-2475|1905|1950|600|2|0|0
...
STEP|PinNPad.3dshapes\SOIC127P600X175-8N.step|0|0|0|0|0|0
SYM|NE555|Timer|U|SOIC127P600X175-8N
PARAM|Manufacturer|Texas Instruments
SPIN|1|GND|-400|-300|0|200|power|0
```

## spec JSON

`specs/spec_<part>.json` stores the values used for a part (part fields, your own parameters in
`extra_params`, package family, dimensions, pins). It is the same structure the AI returns, so you can paste it into the
*Copy prompt* box later to rebuild or adjust the part.
