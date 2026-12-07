# Altium Designer

The **PinNPad Loader** is a window inside Altium (VBScript + form, like the SamacSys Library
Loader). It lists the parts saved in PinNPad Studio. **ADD TO DESIGN** adds the footprint
(pads, silkscreen, pin-1 marker, fab outline, courtyard, 3D model) and the symbol (pins,
graphics, parameters, footprint link) to your libraries and places the part on the open
schematic sheet.

## One-time setup

The installer already did most of it: it put the loader into the **Altium Loader folder** you
chose, pointed it at Studio, and set the libraries (PinNPad's `PinNPad.SchLib` /
`PinNPad.PcbLib` in your library folder, or your own).

1. **Open the loader in Altium**: *File > Run Script > Browse*, choose
   `PinNPad_Loader.PrjScr` in your Altium Loader folder, then `PinNPadLoader.vbs > ShowLoader`.
2. Check the three paths at the bottom of the loader window (library folder, schematic library,
   PCB library). They come from `PinNPad_config.ini`; change them there or in the window.

**Running from source** instead of the installer: open the project under `integrations/altium/` and start Studio once (it writes the PinNPad
folder path into `Altium Loader\PinNPadLoader.vbs`), then create `<folder>\PinNPad.SchLib` and
`<folder>\PinNPad.PcbLib` (*File > New > Library*) or set `altium_schlib` / `altium_pcblib` in
`PinNPad_config.ini`.

### Toolbar button (optional)

Right-click a toolbar > *Customize* > category *[Custom]* > *New*:

| Field | Value |
|---|---|
| Process | `ScriptingSystem:RunScript` |
| Parameters | `ProjectName=<Altium Loader folder>\PinNPad_Loader.PrjScr\|ProcName=PinNPadLoader.vbs>ShowLoader` |
| Caption | `PinNPad Loader` |

Drag the new command onto a toolbar.

## Use

1. Click into the schematic sheet where the part should go.
2. In PinNPad Studio (**Open PinNPad Studio** in the loader starts it if it is not running):
   open the datasheet, Extract, review, Output = Altium, **Save to library**.
3. The part appears in the loader list within two seconds. Select it and click **ADD TO DESIGN**.
   It is placed at the bottom-left of the sheet; drag it into place.

| Control | |
|---|---|
| Place on the open schematic sheet | untick to only add parts to the libraries |
| Add all to library | adds every waiting part |
| Open part file… | adds a `.ppart` file from anywhere |
| Replace parts that are already in the libraries | updates parts you changed in Studio: the new footprint and symbol are added first, then the old ones are removed |

Added parts move from `<folder>\altium\queue` to `queue\done`. Without *Replace*, a footprint or
symbol whose name already exists is kept as it is (a footprint without a 3D model gets the model).
To update a part: open it in Studio's **Library**, change it, **Save to library**, then add it in
the loader with *Replace* ticked. Each step is logged in `%TEMP%\PinNPad_Loader.log`.

## Settings in the script

At the top of `PinNPadLoader.vbs`:

| Constant | Use |
|---|---|
| `LOCATION_IS_HOT_END` | set to `True` if symbol pins point into the body in your Altium version |

## Without the loader

**Export .zip** in Studio contains `GeneratePcbLib.pas` and `GenerateSchLib.pas`. Open your
PcbLib / SchLib, then *File > Run Script* and run `GenerateFootprints` / `GenerateSymbols`.
