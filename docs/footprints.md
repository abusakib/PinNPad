# Footprints

## Standard

Footprints follow **IPC-7351B**:

- Land pattern from the component tolerances (RMS method): toe, heel and side fillets per
  package type and density level.
- **Density levels**: A (most material), B (nominal, default), C (least). Courtyard excess
  0.5 / 0.25 / 0.1 mm. Coordinates are rounded to a 0.05 mm grid.
- **Pad gaps** below 0.15 mm are reported. Pads use rounded rectangles (25 %, max 0.25 mm)
  except exposed pads and datasheet land patterns.
- **Silkscreen** outline on the body edge, clipped to keep 0.26 mm away from copper (IPC-7351).
  For connectors and modules with pads far outside the body, choose *Silkscreen: Around the whole
  part* in the PACKAGE panel: a closed rectangle 0.3 mm outside all copper, inside the courtyard.
  The choice is remembered.
- **Pin-1 marker**: a 0.3 mm dot outside the body next to pin 1 / ball A1, at least 0.15 mm
  from the silkscreen and 0.2 mm from copper. The courtyard includes it.
- **Fab outline** (body) with a chamfer at the pin-1 corner. Altium layer Mechanical 13,
  KiCad F.Fab. **Courtyard**: Altium Mechanical 15, KiCad F.CrtYd.
- **Origin** at the body centre, zero orientation with pin 1 at the top left (IPC level A).

For chip parts, **Chip size** picks a standard EIA size (01005, 0201, 0402, 0603, 0805, 1206, 1210,
1806, 1812, 2010, 2220, 2512; metric codes shown too). It fills in length, width, terminal and a
typical height for the symbol type (resistors are thinner than capacitors). Editing a dimension by
hand switches it to *Custom*. For a specific part, use the values from its datasheet.

## Names

With *Footprint naming = IPC-7351*, names follow the IPC convention, for example:

| Package | Name |
|---|---|
| 0603 resistor | `RESC1608X80N` |
| SOIC-8 | `SOIC127P600X175-8N` |
| QFN-16 3×3 with exposed pad | `QFN50P300X300X100-17T168X168N` |
| LQFP-48 | `QFP50P900X900X160-48N` |
| BGA 8×8, 0.8 mm | `BGA64C80P8X8_600X600X120` |

The last letter is the density: `M` (A), `N` (B), `L` (C) (BGA names have no density letter). With *Datasheet name* the package
name from the datasheet is used instead.

## Package families

| Family | Examples | Main values |
|---|---|---|
| 2-terminal | chip R/C/L/LED, ferrite beads, SMA/SMB/SMC, SOD-123/323, tantalum, polymer, SMD electrolytic, molded power inductors | L, W, T, terminal width (presets for common sizes) |
| Gull-wing, 2 sides | SOIC, SSOP, TSSOP, MSOP, SOT-23 (3 pins), SOT-23-5/6, SOT-323, SC-70 | pin count, pitch, span, foot length, lead width, body. 3 pins: 1 and 2 on one side, 3 opposite in the middle; 5 pins: 1–3 on one side, 4 and 5 opposite |
| Gull-wing, 4 sides | QFP, LQFP, TQFP, square or rectangular | pins per side, pitch, span, foot, lead width, body; rectangular: pins, span and body for top/bottom too |
| Crystal / oscillator | SMD 2-pad (3215, 2012, 5032), SMD 4-pad (2016, 2520, 3225, 5032, 7050), through-hole HC-49/U and HC-49/S | type, pad pitch x/y, pad size (from the datasheet land pattern), hole and pad (through-hole), body, height. 4 pads: 1 bottom left, 2 bottom right, 3 top right, 4 top left, as in crystal datasheets |
| Leads + tab | SOT-223, SOT-89, DPAK (TO-252), D2PAK (TO-263) | leads, pitch, overall span, lead foot and width, tab width and length, tab pin number, missing lead (DPAK) |
| Through-hole IC / transistor | DIP (7.62 and 15.24 mm), SIP, TO-92, TO-220 | rows, pins, pitch, row spacing, hole, pad, body. DIP numbers run down the left row and up the right row |
| No-lead | QFN, DFN, SON | pins per side, pitch, body, terminal length/width, exposed pad |
| BGA | any ball grid array | rows, columns, pitch, ball diameter, body; balls from the pin list for sparse arrays. Without a ball diameter a typical size for the pitch is used, with a warning |
| Test pad / test point | SMD probe pads (round or square), through-hole test points, Keystone 5000-style test loops, rows of pads for bed-of-nails fixtures | pad size, hole (0 = SMD), solder mask opening, paste on/off (bare probe pads get no paste by default), silk circle, number of pads and pitch. Symbol TP (circle + one pin) |
| Pin header / terminal block | 1 or 2 rows at 2.54, 2.00, 1.27 mm; screw terminals at 3.50 and 5.08 mm (presets) | rows, pins per row, pitch, hole, pad, body and pin height. Pin list and symbol are generated |
| Datasheet land pattern | modules, LGA, power packages, through-hole connectors, anything with a recommended footprint or hole pattern | body, height, list of pads (number, x, y, w, h, hole) |

All dimensions are entered as **min / max** from the datasheet table. A single value is used as
nominal.

## Top-view check

The AI also reads where every lead sits in the datasheet **top view** (a bottom view is mirrored
first). Studio compares these positions with the footprint it built, in any 90° rotation:

- a pad number at the wrong place, a missing pad or an extra pad is shown under *Checks*;
- a mirror-image match means one of the two came from a **bottom view**;
- when the pads only need new numbers, **Renumber the pads like the datasheet top view** fixes
  them (the part becomes a datasheet land pattern). Check pin 1 against the drawing afterwards.

Parts made before this check, or opened from an older library entry, have no lead list and are
not checked; extract them again to get it.

## Datasheet land patterns

When the datasheet shows a recommended footprint, PinNPad uses it as drawn ("Datasheet land
pattern"). Pads are given in mm, Y up, as seen from the top. Several rectangles with the same
pin number are merged into one copper area.

**Through-hole parts** (connectors, headers, transformers): each hole gets its finished
**hole diameter**. If the datasheet gives only the hole, the copper pad is hole + 0.6 mm
(0.3 mm annular ring). Pin 1 gets a square pad, other pins round (oval when width and height
differ). Mounting or locating holes without copper are **non-plated holes (NPTH)** without a
number. In the pad list the format is:

```
number  x  y  width  height  [hole]  [rect|circle|oval|npth]
1   3.57  6.35  -  -  0.90 rect
13  -8.00 3.05  -  -  1.60
-   -5.72 0.00  -  -  3.25 npth
```

`-` for width/height means "from the hole"; `-` as the number marks a hole without a pin.

**Slots** (oval holes, e.g. USB-C shield legs) are written as `width x length`:
`SH -4.32 1.60 1.0 2.1 0.6x1.7`. **One pad shared by several pins** (USB-C `A1/B12`, `A4/B9`)
gets both numbers separated by `/`; PinNPad places one pad per number at the same position, which
is how KiCad and Altium handle shared pads.
KiCad footprints get the `through_hole` attribute; in Altium the pads are multi-layer with
plated or non-plated holes.

### Pad shapes

Every pad takes the shape the land pattern draws:

| Shape | Pad list | Typical use |
|---|---|---|
| Rectangle | `rect` | most SMD pads |
| Rounded rectangle | `roundrect r=0.25` (corner radius / short side, 0–0.5) | modules, power pads |
| Round | `round` (width = height = Ø) | BGA, round LGA lands, test pads |
| Oval (obround) | `oval` | connectors, through-hole pins |
| Octagon | `octagon` | some connectors and shields |
| Chamfered | `chamfer ch=0.3` (optional `corners=tl,br`) | pin-1 marking pads, power parts |
| Trapezoid | `trapezoid w2=0.8` (width = bottom, `w2` = top) | some antennas and connectors |
| Ring | `ring din=1.6 dout=2.8` (optional `gaps=3 gap=0.4 angle=90`) | electret microphones, buzzers, sensors |
| Ring segment | `arc din=1.4 dout=3 a0=0 a1=180` (degrees) | shields, antennas |
| Any outline | `poly pts=x,y;x,y;…` (relative to the pad position) | anything else |

Any pad can be rotated with `rot=45` (degrees, counter-clockwise), through-hole pads too. One pad
per line: `number x y width height [hole] [shape] [key=value …]`; ring, arc and poly pads use
`- -` for width and height. Example, an SMD electret microphone (Ø0.8 centre pad, Ø1.6–2.8 ring
split by three 0.4 mm spokes, round Ø4 body):

```
1 0 0 0.8 0.8 round
2 0 0 - - ring din=1.6 dout=2.8 gaps=3 gap=0.4 angle=90
```

with **Body shape: Round** in the PACKAGE panel. A ring without gaps is made of two halves (one
outline cannot have a hole). Checks and the pad-gap measurement use the real outlines, so a ring
around a centre pad is not reported as overlapping it.

**In KiCad** rectangle, rounded rectangle, round and oval are normal pads (with rotation); the
other shapes are *custom* pads (a small round anchor plus the copper outline). **In Altium** they are
a small round pad that carries the pin number, plus copper, solder mask and paste regions with
the exact outline.

**SMD pad shape** in the PACKAGE panel overrides all simple SMD pads: *As in the datasheet*,
*All round* (BGA balls, round LGA lands) or *All rectangular*. **Body shape** draws a rectangular
or round body (silkscreen, fab outline and 3D model).

**Body centre X / Y**: some datasheets (often modules) dimension the pads from a datum line
instead of the body centre. Enter the body centre in the pad coordinates so the outline sits
where the drawing shows it. Studio warns when pads stick out of the body unevenly and suggests
values. The footprint origin is always the body centre.

## Verify

Compare pad count, pitch, pad size, the distance between pad rows and pin 1 with the
datasheet. For modules also check the antenna keep-out area, which PinNPad does not draw.
