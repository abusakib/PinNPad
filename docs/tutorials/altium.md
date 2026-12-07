# Tutorial: PinNPad with Altium Designer

> **Draft outline.** Replace the parts in *italics* and add the screenshots.

**You will:** make one part from its datasheet and use it in Altium Designer.
**Time:** about 10 minutes. **Tested with:** Altium Designer *(26.x)*, PinNPad Studio *(version)*.
**Example part:** *(part number, package, datasheet link)*

## Video

The whole flow in 2:13: open the datasheet, Extract, check footprint, symbol and 3D, then import the part into Altium.

[![PinNPad Altium video tutorial](images/altium-video.png)](../videos/PinNPad_Altium.mp4)

[▶ Watch the video](../videos/PinNPad_Altium.mp4) (MP4, 2:13). On GitHub, click it and then *View raw* if it does not start playing.

## Before you start

- PinNPad Studio installed ([Installation](../installation.md)).
- An AI option set up (Claude Code, Codex, or Copy prompt), or values typed by hand.
- Altium Designer, and the PinNPad Loader set up once ([Altium](../altium.md)).

## 1. Make the part in Studio

1. Open the datasheet PDF in Studio. *(screenshot: `images/altium-01-open.png`)*
2. Type the part number and package if the datasheet covers several.
3. Press **Extract** and wait for *Done*.
4. Check the footprint with **Overlay datasheet**, then the symbol and the 3D model.
   *(screenshot: `images/altium-02-check.png`)*

## 2. Send the part to Altium

1. Under **Output**, choose **Altium**.
2. Press **Send to Altium**. The part waits in the loader list.
3. *(screenshot: `images/altium-03-send.png`)*

## 3. Add it with the PinNPad Loader

1. In Altium, open the schematic where the part goes.
2. Run the PinNPad Loader (**File › Run Script › PinNPadLoader.vbs**, or the toolbar button).
3. Select the part and press **ADD TO DESIGN**. Footprint, 3D model and symbol go into your libraries and the part is placed.
4. *(screenshot: `images/altium-04-loader.png`)*

## 4. Update the PCB

1. **Design › Update PCB Document**.
2. Place the component and press **3** for the 3D view.
3. *(screenshot: `images/altium-05-3d.png`)*

## Check it

- Pad 1 and pin numbers match (double-click a pad).
- The STEP body is on the footprint, at the right height.
- **Tools › Design Rule Check** shows no errors for this part.

## Common problems

- *Loader does not start*: open `PinNPad_Loader.PrjScr` once ([Altium](../altium.md)).
- *Part not in the list*: press **To Altium** in Studio's **Library**.

## More

[Altium reference](../altium.md) · [Loader README](../../integrations/altium/README.md) · [User Manual](../user-manual.md)
