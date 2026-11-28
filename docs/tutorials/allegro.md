# Tutorial: PinNPad with Allegro / OrCAD PCB

> **Draft outline.** Replace the parts in *italics* and add the screenshots.

**You will:** make one part from its datasheet and use it in Allegro / OrCAD PCB.
**Time:** about 10 minutes. **Tested with:** Allegro / OrCAD X PCB *(version)*, PinNPad Studio *(version)*.
**Example part:** *(part number, package, datasheet link)*

## Before you start

- PinNPad Studio installed ([Installation](../installation.md)).
- An AI option set up (Claude Code, Codex, or Copy prompt), or values typed by hand.
- Allegro PCB Editor or OrCAD PCB Editor, and OrCAD X Capture 23.1 or newer (17.2 and later work too) for the schematic symbol.

## 1. Make the part in Studio

1. Open the datasheet PDF in Studio. *(screenshot: `images/allegro-01-open.png`)*
2. Type the part number and package if the datasheet covers several.
3. Press **Extract** and wait for *Done*.
4. Check the footprint with **Overlay datasheet**, then the symbol and the 3D model.
   *(screenshot: `images/allegro-02-check.png`)*

## 2. Send the footprint to Allegro

1. Under **Output**, choose **Allegro / OrCAD PCB** and pick **Allegro** or **OrCAD X** as the product (LIBRARY panel).
2. Press **Send to Allegro**. Studio builds the padstacks and the package symbol (`.pad`, `.dra`, `.psm`).
3. *(screenshot: `images/allegro-03-send.png`)*

## 3. Use the footprint in a board

1. Once: **Setup › User Preferences › Paths › Library**, add the library's `allegro` folder to `padpath`, `psmpath` and `steppath`.
2. Assign the footprint to the part in Capture (PCB Footprint property) and place it.
3. *(screenshot: `images/allegro-04-place.png`)*

## 4. The schematic symbol in OrCAD Capture

1. In Capture: **File › Import › Library XML**, choose `capture/<part>.xml` from the library folder, **OK**.
2. Capture writes `<part>.olb` next to it. Add it with **Place › Part › Add Library**.
3. Place the part: its **PCB Footprint** property already names the footprint from step 2.
4. *(screenshot: `images/allegro-04b-capture.png`)*

## 5. Map the 3D model

1. **Setup › Step Package Mapping**, select the footprint and map `<footprint>.step` from the `allegro` folder.
2. *(screenshot: `images/allegro-05-3d.png`)*

## Check it

- Pin numbers and pad 1 match the datasheet.
- Padstacks have the right sizes (Padstack Editor).
- No DRC errors around the part.

## Common problems

- *No .psm made*: see the log and [Allegro](../allegro.md) (product, paths).
- *Empty footprint*: report it with the journal and log files from `%TEMP%\PinNPad_Allegro_log`.

## More

[Allegro reference](../allegro.md) · [User Manual](../user-manual.md)
