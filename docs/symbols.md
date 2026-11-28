# Symbols

![Symbol](images/symbol.png)

## Pin list

The **Pins** box in the SYMBOL panel has one line per pin:

```
number  name  [type]  [side]  [group]
```

| Field | Values |
|---|---|
| number | pad number or ball name (`1`, `A1`, `EP`) |
| name | pin name; end it with `#` for an active-low signal (`RESET#` is drawn with an overbar) |
| type | `input`, `output`, `bidir`, `power`, `gnd`, `passive`, `oc` (open collector/drain), `tristate`, `nc` |
| side | `L`, `R`, `T`, `B` |
| group | function group, e.g. `POWER`, `SPI`, `PORT0` |

Type is guessed from the name when missing (`VCC`, `VIN` = power, `GND`, `VSS` = gnd, `NC` = nc).
Pins with the same name on several pads (for example three `S` pins of a MOSFET) are stacked.

## Pin arrangement

| Option | Result |
|---|---|
| Datasheet sides, PinNPad spacing (default) | uses the sides and order from the pinout figure or block diagram, evenly spaced |
| Like the package pinout | pins in package order around the box |
| Functional | inputs left, outputs right, power top, ground bottom |

## Multi-part symbols

Large parts (default: over 48 pins) are split into several parts (units) by group, for
example power, GPIO banks and interfaces. Change it with *Split into parts*.

## Symbol types

IC box, N/P-channel MOSFET, NPN/PNP transistor, resistor, capacitor, polarized capacitor,
inductor, diode (rectifier/signal), Schottky diode, Zener diode, TVS diode unidirectional and
bidirectional, LED, crystal (2 pins) and crystal with case pins (4 pins: the GND / case pins go
to the top and bottom, the crystal pins left and right; reference Y). Resistors (zigzag) and ceramic capacitors (two plates) are drawn
vertically with pin 1 on top, like common Altium libraries. MOSFET symbols include the **body diode** (drain–source, inside the
circle) unless you untick *Body diode*; extraction turns it off when the datasheet circuit has none. Discrete symbols use the pin names (G/D/S, B/C/E, A/K) to map pads; for diodes the pin named
K / CATHODE always goes to the bar, whatever its pad number. A bidirectional TVS has no polarity
(two triangles, no band on the 3D model).

Colours follow Altium's own libraries: IC boxes have a dark red outline on light yellow, discrete
symbols (R, C, L, diodes, LEDs, transistors, MOSFETs) are drawn in blue. KiCad uses its theme colours.

## Parameters

Every symbol gets: Value, Manufacturer, MPN, Datasheet, Category, Package (footprint name) and
Description, renamed, hidden or extended with your own parameters as set in **Parameters…**
(see [studio.md](studio.md#part-parameters)). In KiCad they are symbol properties; in Altium component parameters (hidden),
and the Comment is set to the Value.

## Category

The **Category** parameter groups parts by type: Resistors, Capacitors, Inductors, Ferrites,
Diodes, Schottky Diodes, Zener Diodes, TVS Diodes, LEDs, MOSFET N-Channel, MOSFET P-Channel, BJT, MCU, MPU, Power, Analog, Interface, Memory,
Sensors, RF and Modules, Connectors, Crystals and Oscillators, Protection (multi-line ESD arrays, fuses), Logic, Other.

The AI picks it during extraction; otherwise PinNPad guesses it from the symbol type and
description. You can choose another one or type your own in the PART panel.

In Altium, search or filter by `Category` in the Components panel, or add it as a column
in BOMs. In KiCad it is a hidden symbol field you can show in the Symbol Fields Table.

## Symbol drawn like the datasheet

When the datasheet draws the chip as a box with its pins on the edges (functional block diagram,
simplified schematic), **Extract** takes the side and order of every pin from it, so the default
*Datasheet sides* arrangement already matches the datasheet. The inside of that drawing (wires, blocks,
transistors, diodes, junction dots, labels) is made only when you press **Draw it like the datasheet**
(SYMBOL section): this keeps Extract fast. After that, **Pin arrangement** also offers the two drawing
options (before, they are greyed out):

| Option | Result |
|---|---|
| Datasheet sides, PinNPad spacing (default) | each pin on the side the datasheet shows, evenly spaced |
| Datasheet drawing, with the inside graphics | pins at the drawn positions, inside drawing copied |
| Datasheet drawing, pins only | pins at the drawn positions, empty box |

**Drawing size** gives the same symbol at three sizes. Compact (default) is the smallest size that keeps
the inside drawing accurate: pins at least 100 mil apart, the smallest inside text at least 25 mil and
the smallest part (resistor, transistor) at least 80 mil; the box grows when the drawing needs the room.
Normal and Large are 2x and 3x. The layout is identical, only scaled; the inside drawing and
its text scale with it, the pin names keep their standard size. Studio scales the drawing that way, puts every pin on the 100-mil
grid and keeps the inside drawing in the datasheet's exact proportions (one scale, so every resistor,
transistor and label is drawn the same size); pins go on a 50-mil grid where the drawing needs it (still at least 100 mil apart, so names
never touch); scale and offset are fine-tuned so the drawn pins land on that grid
(evenly spaced pins stay evenly spaced); a wire that reaches a pin runs straight to it (the wire, its dot and
the resistor hanging from it move with the pin), and starts after the pin name. Titles can be bold. Pin names get their own strip along each edge, outside the inside drawing, so the drawing never
runs over a pin name; block labels are shrunk to fit their block. The strip is sized for KiCad's and Altium's default pin
font, and blocks are kept inside the drawing area. A large symbol is previewed at true text size:
zoom in with the mouse wheel to read it. Pins with the same name (SW on 3 pins, PGND on 2) all get a symbol pin: when the drawing shows
the name once, the other pins go right next to it on the same side. Pins that are not in the drawing (exposed pad, NC) go to the bottom edge, with a
note under *Checks*. The inside drawing is a simplified copy made by the AI: check it, or choose
*pins only* if it is untidy. In Altium, junction dots are drawn as small circles.

### Draw it like the datasheet

**Draw it like the datasheet** (Symbol panel) redraws only the symbol: the AI
opens the block-diagram page, measures the box, every pin and every element inside, and checks
its coordinates against the image before answering. It uses the same AI as the extraction (Claude
Code, Codex, or copy/paste: the prompt is copied, paste the answer into the JSON box and press
*Apply*). Enter the page number next to the button if the drawing is on a page Studio did not find.
It takes 1–4 minutes and replaces only the symbol drawing; pins, footprint and values stay. The AI is
asked for every detail: blocks and sub-blocks, every line of text, pull-up/pull-down resistors,
transistors with body diodes, drivers, amplifiers, ground symbols, wires and junction dots. Small
parts are named and Studio draws them, which keeps them clean:

| Group | Parts |
|---|---|
| Passive | resistor, potentiometer, variable resistor, thermistor, fuse, capacitor, polarised capacitor, inductor (vertical / horizontal), transformer, crystal |
| Diodes | diode, Schottky, Zener, TVS (bidirectional), LED, photodiode |
| Transistors | N/P MOSFET (with body diode), NPN, PNP, N/P JFET, IGBT |
| Analog | amplifier / driver, op-amp, comparator, ADC, DAC |
| Logic | AND, NAND, OR, NOR, XOR, XNOR, NOT, buffer (any number of inputs, inverting bubbles on chosen inputs), Schmitt trigger, tri-state buffer, multiplexer, D flip-flop, latch |
| Supply | ground, arrow ground, earth / chassis, supply bar, supply arrow, battery, voltage / current source, oscillator |
| Other | switch, motor, speaker, antenna, no-connect X, arrow, arrowhead, two-way arrow |

Wires can be dashed, and arcs are supported. A wire that ends in an arrow gets its arrowhead placed
exactly on its end, in line with the wire (so supply arrows into drivers always touch them).
Diode triangles are drawn as clean outlines; arrowheads and arrow grounds are filled.


**Check and correct against the datasheet (second look)** is on by default: after drawing, Studio
renders its symbol and the AI compares that picture with the datasheet page, region by region, and
fixes what differs (missing or misplaced parts, wrong orientation, wires that do not connect, arrows
pointing the wrong way). It takes about twice as long; if it fails, the first drawing is kept.

### Automatic clean-up

Every drawing (from the extraction or the button) is cleaned before it is drawn, whatever the
datasheet looks like:

- wires that are almost horizontal or vertical are straightened;
- wire ends that almost touch a pin, another wire, a junction dot or a part's lead are joined to it
  (T-joints included), and the joined segment stays straight;
- junction dots are put on their wire;
- a separate arrowhead (an arrow part or a slim filled triangle) at a wire's end becomes that wire's
  arrow, so it sits straight on the wire and its tip touches what it points at (diode triangles and
  other real triangles are left alone).

### LED colour

For an LED symbol, **LED colour** (shown when the type is LED) fills the triangle with the LED's
colour: red, green, blue, yellow, orange, amber, white, warm white, yellow-green, pink, purple, UV
or IR. The AI reads it from the datasheet (emitted colour or dominant wavelength). The colour goes to
KiCad (coloured fill), Altium (filled triangle) and the 3D lens. An LED inside a datasheet drawing can
be coloured too.
