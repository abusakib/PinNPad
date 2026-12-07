# SPDX-License-Identifier: MIT
"""Read and write user and shared settings."""
import json
import os
import shutil

from pinnpad.paths import CONFIG, INI, ROOT


INI_KEYS = {"folder": "save_dir", "name": "lib", "altium_schlib": "altium_schlib",
            "altium_pcblib": "altium_pcblib", "place_on_schematic": "place_on_schematic"}
INI_TEMPLATE = """; PinNPad configuration - shared by PinNPad Studio and the PinNPad Loader for Altium.
; Edit with any text editor, then restart PinNPad Studio / reopen the loader.

[library]
; Library folder: footprints, symbols, 3D models and the Altium queue are stored here
folder = {folder}
; Library name: <folder>\\<name>.pretty / .kicad_sym / .SchLib / .PcbLib
name = {name}
; Optional: existing Altium libraries to add parts to (empty = <folder>\\<name>.SchLib/.PcbLib)
altium_schlib = {altium_schlib}
altium_pcblib = {altium_pcblib}
; Place the part on the open schematic after adding it (true/false)
place_on_schematic = {place_on_schematic}

[altium]
; Folder with the PinNPad Loader for Altium (PinNPad_Loader.PrjScr). Empty = "Altium Loader" next to this file
altium_loader = {altium_loader}
"""


def migrate_legacy_settings():
    for _old in ("PinPad_config.ini", "pinpad_config.ini"):   # earlier names of the same file: take it over
        _old = os.path.join(ROOT, _old)
        if os.path.exists(_old) and not os.path.exists(INI):
            try:
                os.replace(_old, INI)
            except OSError:
                pass

    # upgrade from "libgen" (the earlier name): keep the user's settings
    _OLD_INI = os.path.join(ROOT, "libgen_config.ini")
    if not os.path.exists(INI) and os.path.exists(_OLD_INI):
        shutil.copyfile(_OLD_INI, INI)
    _OLD_CONFIG = os.path.join(os.path.expanduser("~"), ".libgen_studio.json")
    if not os.path.exists(CONFIG) and os.path.exists(_OLD_CONFIG):
        shutil.copyfile(_OLD_CONFIG, CONFIG)


def read_ini():
    vals = {"folder": "", "name": "PinNPad", "altium_schlib": "", "altium_pcblib": "", "place_on_schematic": "true",
            "altium_loader": ""}
    if os.path.exists(INI):
        with open(INI, encoding="utf-8-sig") as fh:
            for line in fh:
                line = line.strip()
                if not line or line[0] in ";#[" or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                if k.strip() in vals:
                    vals[k.strip()] = v.strip()
    return vals


def write_ini(vals):
    with open(INI, "w", encoding="utf-8", newline="\r\n") as fh:
        fh.write(INI_TEMPLATE.format(**vals))


def load_cfg():
    try:
        with open(CONFIG) as fh:
            cfg = json.load(fh)
    except Exception:
        cfg = {}
    ini = read_ini()
    for k, ck in INI_KEYS.items():
        if ini.get(k):
            cfg[ck] = ini[k]
    return cfg


def save_cfg(cfg):
    ini = read_ini()
    for k, ck in INI_KEYS.items():
        if ck in cfg and cfg[ck] is not None:
            ini[k] = str(cfg[ck])
    write_ini(ini)
    private = {k: v for k, v in cfg.items() if k not in INI_KEYS.values()}
    with open(CONFIG, "w") as fh:
        json.dump(private, fh, indent=1)
