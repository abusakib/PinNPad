# Tutorial: PinNPad with KiCad

> **Draft outline.** Replace the parts in *italics* and add the screenshots.

**You will:** make one part from its datasheet and use it in KiCad.
**Time:** about 10 minutes. **Tested with:** KiCad *(8 / 9)*, PinNPad Studio *(version)*.
**Example part:** *(part number, package, datasheet link)*

## Video

The whole flow in 1:37: open the datasheet, Extract, check footprint, symbol and 3D, then import the part into KiCad.

[![PinNPad KiCad video tutorial](images/kicad-video.png)](../videos/PinNPad_KiCad.mp4)

[▶ Watch the video](../videos/PinNPad_KiCad.mp4) (MP4, 1:37). On GitHub, click it and then *View raw* if it does not start playing.

## Before you start

- PinNPad Studio installed ([Installation](../installation.md)).
- An AI option set up (Claude Code, Codex, or Copy prompt), or values typed by hand.
- KiCad 7 or newer.

## 1. Make the part in Studio

1. Open the datasheet PDF in Studio. *(screenshot: `images/kicad-01-open.png`)*
2. Type the part number and package if the datasheet covers several.
3. Press **Extract** and wait for *Done*.
4. Check the footprint with **Overlay datasheet**, then the symbol and the 3D model.
   *(screenshot: `images/kicad-02-check.png`)*

## 2. Send the part to KiCad

1. Under **Output**, choose **KiCad**.
2. Press **Send to KiCad**. The first time, Studio adds the library to KiCad's symbol and footprint tables.
3. *(screenshot: `images/kicad-03-send.png`)*

## 3. Place the symbol in a schematic

1. Open (or restart) KiCad and your project.
2. In the schematic editor, **Place › Add Symbol**, search for the part name.
3. *(screenshot: `images/kicad-04-symbol.png`)*

## 4. Update the PCB and view it in 3D

1. **Tools › Update PCB from Schematic** (F8).
2. Place the footprint; **View › 3D Viewer** (Alt+3).
3. *(screenshot: `images/kicad-05-3d.png`)*

## Check it

- The footprint has the right pad 1 and pin numbers (hover a pad).
- The 3D model sits on the footprint.
- **Inspect › Design Rules Checker** shows no errors for this part.

## Common problems

- *Library not found*: restart KiCad once after the first **Send to KiCad**.
- *No 3D model*: check the 3D path in the footprint properties ([KiCad](../kicad.md#3d-models)).

## More

[KiCad reference](../kicad.md) · [User Manual](../user-manual.md)
