"""Build the Allegro / OrCAD PCB library files (.pad, .dra, .psm) with the Cadence tools installed on this
computer, so the library folder gets only the finished files.

Everything runs in a temporary folder (scripts, journals and logs of the Cadence tools stay there and are
deleted afterwards). Into <library>/allegro/ go only:
  <padstack>.pad      made by the Padstack Editor (padstack_editor -s <script>); existing ones are reused
  <footprint>.dra/.psm made by the PCB Editor (allegro -s <script>): new package symbol, SKILL draw, save
  <footprint>.step    the 3D model
Allegro looks for padstacks and symbols only directly in the folders of padpath / psmpath, so the folder is
flat (no sub-folder per footprint).
"""
import glob, os, re, shutil, subprocess, sys, tempfile

NO_WINDOW = 0x08000000 if os.name == "nt" else 0
EXE = ".exe" if os.name == "nt" else ""


def _bin_dirs():
    out = []
    if os.environ.get("CDSROOT"):
        out.append(os.path.join(os.environ["CDSROOT"], "tools", "bin"))
    if os.name == "nt":
        for base in ("C:\\Cadence", "D:\\Cadence", os.path.join(os.environ.get("ProgramFiles", "C:\\Program Files"), "Cadence")):
            # newest version first: SPB_24.1 before SPB_23.1 before SPB_17.4
            dirs = sorted(glob.glob(os.path.join(base, "*")), key=lambda d: [int(x) for x in re.findall(r"\d+", os.path.basename(d))] or [0], reverse=True)
            out += [os.path.join(d, "tools", "bin") for d in dirs]
    for p in os.environ.get("PATH", "").split(os.pathsep):
        if p:
            out.append(p)
    return out


def find_tools():
    """{'pse': padstack editor, 'pcb': PCB editor, 'version': e.g. SPB_24.1} (None when not installed).
    Both come from the same Cadence installation when possible (the newest one)."""
    for d in _bin_dirs():
        pse, pcb = os.path.join(d, "padstack_editor" + EXE), os.path.join(d, "allegro" + EXE)
        if os.path.isfile(pse):
            return dict(pse=pse, pcb=pcb if os.path.isfile(pcb) else None,
                        version=os.path.basename(os.path.dirname(os.path.dirname(os.path.dirname(pse)))))
    return dict(pse=None, pcb=None, version=None)


def _run_until_saved(cmd, cwd, timeout, files, keep_open=False):
    """Run the PCB Editor until all files exist and stopped growing, then close it. The script ends with
    'save' and no 'exit': Allegro 25 crashed when told to exit while it was still busy saving.
    keep_open: leave Allegro running on the saved footprint (the user looks at it, edits, saves)."""
    import time
    try:
        p = subprocess.Popen(cmd, cwd=cwd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=NO_WINDOW)
    except Exception as e:
        return -1, str(e)
    t0, last, steady = time.time(), None, 0
    while time.time() - t0 < timeout:
        if p.poll() is not None:                          # Allegro ended by itself
            return p.returncode, "" if all(os.path.exists(f) for f in files) else "Allegro closed before saving"
        if all(os.path.exists(f) for f in files):
            sizes = tuple(os.path.getsize(f) for f in files)
            steady = steady + 1 if sizes == last and min(sizes) > 0 else 0
            last = sizes
            if steady >= 4:                               # 2 s without change: saved completely
                if keep_open:
                    return 0, ""
                time.sleep(1.0)
                p.terminate()
                try:
                    p.wait(10)
                except subprocess.TimeoutExpired:
                    p.kill()
                return 0, ""
        time.sleep(0.5)
    p.kill()
    return -1, f"no answer after {timeout} s (a dialog may be waiting in Allegro)"


def _run(cmd, cwd, timeout):
    env = dict(os.environ, padstack_nowarning_drill="1", padstack_nowarning_display="1")
    try:
        p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout, env=env,
                           encoding="utf-8", errors="replace", creationflags=NO_WINDOW)
        return p.returncode, (p.stderr or p.stdout or "").strip()[-300:]
    except subprocess.TimeoutExpired:
        return -1, f"no answer after {timeout} s (a dialog may be waiting in the Cadence tool)"
    except Exception as e:
        return -1, str(e)


def build(root, files, model_source=None, tools=None, keep_open=False, product="allegro"):
    """product: "allegro" (Allegro PCB Designer) or "orcad" (OrCAD X PCB: SKILL only through allegro.ilinit,
    and File > New asks for the design parameters in an extra dialog).
    files: {relative path: content} of ONE footprint as written by Studio (allegro/<fp>/...).
    model_source(content) -> path of an imported model file, or None.
    keep_open: Allegro saves straight into the library folder and stays open on the footprint.
    Returns a report dict; raises nothing."""
    tools = tools or find_tools()
    rep = dict(tools=tools, pads_made=[], pads_reused=[], footprint=None, errors=[], kept_il=False)
    if not tools["pse"]:
        rep["errors"].append("Cadence Padstack Editor not found")
        return rep
    names = {os.path.basename(k): v for k, v in files.items() if k.replace("\\", "/").startswith("allegro/")}
    il = next((n for n in names if n.endswith(".il")), None)
    if not il:
        rep["errors"].append("no Allegro footprint in the export")
        return rep
    fp = il[:-3]
    out = os.path.join(root, "allegro")
    os.makedirs(out, exist_ok=True)
    _clean_old_work()
    work = tempfile.mkdtemp(prefix="pinpad_allegro_")
    try:
        # 1. padstacks: only the ones the library does not have yet
        for n, content in names.items():
            m = re.fullmatch(r"pad_(.+)\.scr", n)
            if not m:
                continue
            ps = m.group(1)
            if os.path.exists(os.path.join(out, ps + ".pad")):
                rep["pads_reused"].append(ps)
                continue
            with open(os.path.join(work, n), "w", encoding="utf-8", newline="") as fh:
                fh.write(content)
            code, msg = _run([tools["pse"], "-s", n], work, 180)
            made = os.path.join(work, ps + ".pad")
            if os.path.exists(made):
                shutil.move(made, os.path.join(out, ps + ".pad"))
                rep["pads_made"].append(ps)
            else:
                rep["errors"].append(f"padstack {ps}: not created" + (f" ({msg})" if msg else ""))
        # 2. the package symbol, if every padstack exists and the PCB Editor is installed
        need = [m.group(1) for n in names if (m := re.fullmatch(r"pad_(.+)\.scr", n))]
        if tools["pcb"] and all(os.path.exists(os.path.join(out, p + ".pad")) for p in need):
            for p in need:                              # the PCB Editor finds padstacks in its working folder
                shutil.copy(os.path.join(out, p + ".pad"), work)
            with open(os.path.join(work, il), "w", encoding="utf-8", newline="") as fh:
                fh.write(names[il])
            # the script creates the new package symbol itself (starting Allegro with a .dra that does not exist
            # yet made it crash), draws it with the SKILL file, saves (.dra + .psm) and exits
            w = work.replace(os.sep, "/")
            dest = out if keep_open else work            # kept open: the user edits the library file itself
            if keep_open:
                for ext in (".dra", ".psm"):              # replaced: no "file exists" question in Allegro
                    try:
                        os.remove(os.path.join(out, fp + ext))
                    except OSError:
                        pass
            d = dest.replace(os.sep, "/")
            # Allegro: 'skill load' in the script (proven). OrCAD has no 'skill load': there the drawing is a
            # command that allegro.ilinit loads at start
            orcad = product == "orcad"
            rep["ilinit"] = ensure_ilinit() if orcad else None
            if rep["ilinit"]:
                with open(_job_path(), "w", encoding="utf-8", newline="\n") as fh:
                    fh.write(job_il(names[il]))
            rep["product"] = "OrCAD X PCB" if orcad else "Allegro"
            if orcad and not rep["ilinit"]:
                rep["errors"].append(f"OrCAD can load PinNPad's drawing only through {os.path.join(pcbenv_dir(), 'allegro.ilinit')}, "
                                     "and Studio could not write that file (check that the pcbenv folder is writable)")
            if not (orcad and not rep["ilinit"]):
                draw = "pinnpad_draw\n" if rep["ilinit"] else f'skill load("{w}/{il}")\n'
                # OrCAD X: File > New opens 'Create a New Design' (units, extents): OK it, the footprint sets mm itself
                dialog = "QtSignal SPBDesignInitPrompt spbdip_ok_button clicked\n" if orcad else ""
                with open(os.path.join(work, "pinnpad_build.scr"), "w", encoding="utf-8", newline="\r\n") as fh:
                    fh.write("setwindow pcb\nnew\n"
                             f'newdrawfillin "{d}/{fp}.dra" "Package Symbol"\n'
                             + dialog + draw +
                             "zoom fit\n"
                             "save\n")             # no 'exit': Allegro 25 crashed exiting while still busy saving
                # visible PCB Editor: without a window (-nograph) Allegro 25 ended before running the script (no
                # journal), probably at the product / licence choice it cannot show; visible, it can ask once
                dra, psm = os.path.join(dest, fp + ".dra"), os.path.join(dest, fp + ".psm")
                code, msg = _run_until_saved([tools["pcb"], "-s", "pinnpad_build.scr"], work, 600, [dra, psm], keep_open)
                if os.path.exists(dra) and os.path.exists(psm):
                    if dest != out:
                        for f in (dra, psm):
                            shutil.move(f, os.path.join(out, os.path.basename(f)))
                    rep["footprint"] = fp
                    rep["kept_open"] = bool(keep_open)
                elif not any(f.lower().endswith(".jrl") and f.lower() != "padstack_editor.jrl" for f in os.listdir(work)):
                    rep["errors"].append("the PCB Editor did not start the script (no Allegro journal was written). Start Allegro once "
                                         "by hand, choose your product and tick 'Use as default', then Send to Allegro again"
                                         + (f" ({msg})" if msg else ""))
                else:
                    rep["errors"].append("PCB Editor did not save the footprint" + (f" ({msg})" if msg else ""))
        elif not tools["pcb"]:
            rep["errors"].append("Allegro / OrCAD PCB Editor not found")
        # 3. the 3D model
        for n, content in names.items():
            if n.lower().endswith((".step", ".stp", ".igs", ".iges", ".x_t", ".x_b")):
                src = model_source(content) if model_source else None
                dst = os.path.join(out, n)
                if src:
                    shutil.copy(src, dst)
                else:
                    with open(dst, "w", encoding="utf-8", newline="") as fh:
                        fh.write(content)
        # 4. no footprint: keep only the drawing script, to finish it by hand
        if not rep["footprint"]:
            with open(os.path.join(out, il), "w", encoding="utf-8", newline="") as fh:
                fh.write(names[il])
            rep["kept_il"] = True
        else:
            stale = os.path.join(out, il)          # an earlier manual attempt: no longer needed
            if os.path.exists(stale):
                os.remove(stale)
    finally:
        try:
            os.remove(_job_path())                        # Allegro loaded it at start: no longer needed
        except OSError:
            pass
        if rep["errors"]:
            keep = os.path.join(tempfile.gettempdir(), "PinNPad_Allegro_log")
            try:
                shutil.rmtree(keep, ignore_errors=True)
                os.makedirs(keep, exist_ok=True)
                for f in os.listdir(work):
                    if f.lower().endswith((".jrl", ".log", ".scr", ".il", ".txt")):
                        shutil.copy(os.path.join(work, f), keep)
                rep["log_dir"] = keep
            except OSError:
                pass
        if not rep.get("kept_open"):
            shutil.rmtree(work, ignore_errors=True)       # kept open: Allegro still uses it; removed next time
    return rep


ILINIT_TAG = "; PinNPad (keep this line and the next): draws footprints sent from PinNPad Studio"


def _job_path():
    d = os.path.join(os.environ.get("LOCALAPPDATA") or tempfile.gettempdir(), "PinNPad")
    os.makedirs(d, exist_ok=True)
    return os.path.join(d, "allegro_job.il")


def pcbenv_dir():
    """Allegro / OrCAD read <HOME>/pcbenv; HOME is set by the Cadence installation, else the user folder."""
    return os.path.join(os.environ.get("HOME") or os.path.expanduser("~"), "pcbenv")


def ensure_ilinit():
    """OrCAD PCB Editor cannot load SKILL files from a script ('skill load' is not available there), but every
    Allegro and OrCAD tier loads the files named in <HOME>/pcbenv/allegro.ilinit at start. Add, once, a line that
    loads PinNPad's job file when it exists. Returns 'ok', 'added' or None (could not write)."""
    job = _job_path().replace(os.sep, "/")
    d = pcbenv_dir()
    f = os.path.join(d, "allegro.ilinit")
    try:
        old = open(f, encoding="utf-8", errors="replace").read() if os.path.exists(f) else ""
        if ILINIT_TAG in old:
            return "ok"
        os.makedirs(d, exist_ok=True)
        if old and not os.path.exists(f + ".before-pinnpad"):
            shutil.copy(f, f + ".before-pinnpad")
        with open(f, "a", encoding="utf-8", newline="\r\n" if os.name == "nt" else "\n") as fh:
            fh.write(("" if not old or old.endswith("\n") else "\n") + f'{ILINIT_TAG}\nwhen(isFile("{job}") load("{job}"))\n')
        return "added"
    except OSError:
        return None


def job_il(il_text):
    """The footprint's SKILL drawing as a command 'pinnpad_draw' (loaded at Allegro start via allegro.ilinit)."""
    body = "\n".join("    " + l for l in il_text.splitlines() if l.strip() and not l.lstrip().startswith(";"))
    return ("; PinNPad job: written by PinNPad Studio for one Send to Allegro, then deleted\n"
            f"procedure( pinnpad_draw_job()\n  let(()\n{body}\n    t))\n"
            "axlCmdRegister(\"pinnpad_draw\" 'pinnpad_draw_job)\n")


def _clean_old_work():
    """Remove work folders of earlier runs (also those Allegro kept open), older than 10 minutes."""
    import time
    for d in glob.glob(os.path.join(tempfile.gettempdir(), "pinpad_allegro_*")):
        try:
            if time.time() - os.path.getmtime(d) > 600:
                shutil.rmtree(d, ignore_errors=True)
        except OSError:
            pass
