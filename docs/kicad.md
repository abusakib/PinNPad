# KiCad

Set **Output = KiCad** (or Both) and **Save to library**. In the library folder you get:

```
<lib>.pretty/<footprint>.kicad_mod
<lib>.kicad_sym
<lib>.3dshapes/<footprint>.step
```

## Into KiCad with one click

With **Output = KiCad** the main button is **Send to KiCad**: it saves the part's KiCad files to the
library folder and adds the library to KiCad's global library tables, so the part is in KiCad's symbol and
footprint choosers. With several tools under Output the button is **Save to library** and does the same
for KiCad. *Add the library to KiCad (library tables)* in the KiCad block of the LIBRARY panel turns the
table part off.

- The library is added once, for every KiCad version (6 and newer) that has been started on this computer,
  as `<lib>` (symbols: `<lib>.kicad_sym`, footprints: `<lib>.pretty`). Restart KiCad once after that; later
  parts appear directly (reopen the chooser if it is open).
- The LIBRARY section shows the state for each KiCad version.
- Before the first change PinNPad keeps a copy of each table as `sym-lib-table.before-pinpad` /
  `fp-lib-table.before-pinpad` in KiCad's configuration folder.
- If KiCad already has a different library with the same name, nothing is changed: choose another
  library name. If you move the library folder, the next save points KiCad at the new place.
- A KiCad version that was never started has no library tables yet (KiCad creates them on its first start
  and asks about the default libraries). Start it once, then save again.

KiCad's configuration folder: `%APPDATA%\kicad\<version>` on Windows, `~/Library/Preferences/kicad/<version>`
on macOS, `~/.config/kicad/<version>` on Linux (Flatpak: `~/.var/app/org.kicad.KiCad/config/kicad/<version>`).

### By hand

1. *Preferences > Manage Symbol Libraries > Global Libraries > +*: add `<folder>\<lib>.kicad_sym`
   with the nickname `<lib>` (e.g. `PinNPad`).
2. *Preferences > Manage Footprint Libraries > +*: add `<folder>\<lib>.pretty` with the same nickname.

Symbols reference footprints as `<lib>:<footprint>`, so the footprint library nickname must
match the library name in PinNPad.

## KiCad package (Plugin and Content Manager)

**Export KiCad package** (LIBRARY section) makes `<lib>_kicad<N>_pcm.zip` from the whole library folder:
symbols, footprints, 3D models and `metadata.json`. Give it to colleagues, or install it on another computer:
*Tools > Plugin and Content Manager > Install from File*, then restart KiCad. KiCad adds the libraries as
`PCM_<lib>` (if *Automatically add installed libraries* is on in the Plugin and Content Manager settings).

- In the package, symbols point to `PCM_<lib>:<footprint>` and footprints to their 3D model under
  `${KICAD<N>_3RD_PARTY}/3dmodels/...`. That variable differs per KiCad version, so choose the version the
  package is for (Studio selects the newest one it finds); the package can only be installed in that version.
- To update, export again: the package has a newer version number. Uninstall the old one first if KiCad
  does not offer the update.

## 3D models

Footprints saved to the library folder link the model with an absolute path. Footprints from
**Export .zip** use `${KIPRJMOD}/<lib>.3dshapes/...`, so copy the folder next to your project.

## Notes

- Symbols are written in the KiCad 7 format. KiCad 8 and 9 read them; keep a separate
  library for generated parts rather than merging into one you edit by hand.
- Saving a part with an existing symbol name replaces that symbol in the `.kicad_sym` file.
