# 3D models

## Generic 3D

Without an imported file, PinNPad builds a simple STEP model (AP214, planar solids) from the
package values: body, leads or terminals, exposed pad or balls, and a pin-1 mark on top.
*Generic 3D: lead / terminal thickness* sets the lead height.

2-terminal parts get a model that looks like the real part. The **3D model style** field picks it;
*Automatic* chooses from the symbol type, category and description:

| Style | Look |
|---|---|
| Chip resistor | white ceramic body, black top, tin ends |
| Ceramic capacitor (MLCC) | tan body, tin ends |
| Ferrite bead | dark grey body, tin ends |
| Chip inductor | brown-grey body, tin ends |
| Molded power inductor | dark block, terminals underneath |
| Tantalum / polymer capacitor | yellow / black molded body, J-leads, anode band on the + side |
| Aluminium electrolytic | black base, aluminium can, dark mark on the minus side |
| Diode | black molded body, band on the cathode side |
| LED | white body, yellow lens, green cathode mark |

The PACKAGE panel has presets with typical sizes for all of these (resistors 0402–2512, MLCC
0402–1210, tantalum A–D, polymer, electrolytic 4×5.4 to 8×10, ferrite beads, chip and power
inductors, LEDs, SOD/SMA/SMB/SMC diodes). Choosing a preset also sets the symbol type.
Presets are typical values; for a real part use the values from its datasheet. The model is saved as
`<lib>.3dshapes/<footprint>.step` and linked to the footprint in KiCad and Altium.

![3D](images/3d.png)


## Silkscreen in the 3D view

The 3D view shows the board with the copper pads, the **silkscreen** (outline lines and the pin-1
dot, exactly as in the footprint) and the part on top, for the generic model and for imported
STEP models. Untick **Silkscreen** next to the Iso / Top / Front / Side buttons to hide it; the
choice is remembered. Seen from below, the board hides it.

## Import a 3D model

Many manufacturers offer an exact 3D model. In the 3D MODEL panel:

1. **Import 3D model…** and choose a `.step` / `.stp`, `.obj`, `.igs` / `.iges` or `.x_t` / `.x_b` file.
2. PinNPad turns the model upright (thinnest side = height) and centres it on the footprint
   (**Auto-align**).
3. Adjust **Rotate X/Y/Z** (degrees) and **Offset X/Y/Z** (mm) until the model sits on the pads.
   **Rotate Z +90°** turns it in steps.
4. **Save to library** copies the file unchanged; rotation and offset are stored in the
   footprint (KiCad model transform, Altium 3D body).

**Use Generic 3D** switches back to the generated model.

### Formats

Each tool gets the file it can read; a tool that cannot read the format gets PinNPad's generic
model (with no rotation or offset) and the panel says so.

| Format | Preview | KiCad | Altium | Allegro |
|---|---|---|---|---|
| STEP (`.step`, `.stp`) | yes (STEP viewer) | STEP | STEP | STEP |
| OBJ (`.obj`) | yes, always | converted STEP | converted STEP | converted STEP |
| IGES (`.igs`, `.iges`) | outline (size read from the file) | IGES as is | generic | generic |
| Parasolid (`.x_t`, `.x_b`) | package outline only | generic | Parasolid as is | generic |

- **OBJ** files have no unit. PinNPad picks mm, cm, inch or metres so the model matches the package
  body; the panel shows which. The mesh is saved as a STEP file (one flat face per triangle, colour
  grey); very fine meshes are reduced to about 20,000 triangles to keep the file usable in Altium.
- **IGES**: Altium and Allegro do not import IGES. Ask the manufacturer for STEP, or convert it
  (FreeCAD: open the IGES, select the part, *File › Export › STEP*).
- **Parasolid** has no free reader, so Studio cannot show it or measure it: set the rotation and
  offset by checking the part in Altium's 3D view. Altium reads Parasolid directly (in older Altium
  versions this needed the MCAD Co-Designer extension).

### Real preview of imported models

The 3D tab shows the real imported model with the STEP viewer
([cascadio](https://pypi.org/project/cascadio/), based on Open CASCADE Technology). It is
included in the installed version. When it is not available the model's bounding box is shown
in blue.

Running from source, install it with the **Install STEP viewer** button or:

```
Studio\.venv\Scripts\python.exe -m pip install cascadio numpy
```

For through-hole and slotted pads, the board in the preview is 1.6 mm thick and has real holes,
so you can check that the model's pins and shield legs go into them.

The preview converts the STEP file to triangles, detects the unit and axis orientation, and
draws it with a depth buffer. Large models are simplified for the preview only.
