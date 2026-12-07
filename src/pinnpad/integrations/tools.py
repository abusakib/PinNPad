# SPDX-License-Identifier: MIT
"""Find AI tools and launch their setup windows."""
import os
import shutil
import subprocess


NO_WINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)   # no black window flashing up for each extraction
SETUP_SCRIPT = {"claude": "install-claude.ps1", "codex": "install-codex.ps1"}


def fresh_path():
    """PATH as Windows has it now. A tool installed while Studio runs is not in Studio's own PATH yet."""
    parts = os.environ.get("PATH", "").split(os.pathsep)
    if os.name == "nt":
        # where the official installers and PinNPad's setup scripts put claude.exe / codex.exe
        # (some PCs have a HOME variable that differs from the user folder; Claude's installer follows HOME)
        parts += [os.path.join(os.path.expanduser("~"), ".local", "bin"),
                  os.path.join(os.environ.get("HOME", os.path.expanduser("~")), ".local", "bin"),
                  os.path.join(os.environ.get("LOCALAPPDATA", ""), "Programs", "Codex"),
                  os.path.join(os.environ.get("APPDATA", ""), "npm")]
        try:
            import winreg
            for root, key in ((winreg.HKEY_CURRENT_USER, r"Environment"),
                              (winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Control\Session Manager\Environment")):
                try:
                    with winreg.OpenKey(root, key) as k:
                        parts += os.path.expandvars(winreg.QueryValueEx(k, "Path")[0]).split(os.pathsep)
                except OSError:
                    pass
        except ImportError:
            pass
    home = os.path.expanduser("~")
    parts += [os.path.join(home, ".local", "bin"),                        # Claude Code native installer
              os.path.join(os.environ.get("APPDATA", ""), "npm"),         # npm -g
              os.path.join(os.environ.get("LOCALAPPDATA", ""), "Programs", "OpenAI", "Codex", "bin"),
              os.path.join(home, ".codex", "bin")]
    seen, out = set(), []
    for d in parts:
        if d and d.lower() not in seen:
            seen.add(d.lower()); out.append(d)
    return os.pathsep.join(out)


def _tool(name):
    p = shutil.which(name) or shutil.which(name, path=fresh_path())
    if p and os.name == "nt":
        os.environ["PATH"] = fresh_path()   # so the tool itself finds node / git installed meanwhile
    return p


def claude_cli():
    return _tool("claude")


def codex_cli():
    return _tool("codex")


def open_console(script, *args):
    """Show a PowerShell window the user can watch (installers and sign-in need the user)."""
    if os.name != "nt":
        raise RuntimeError("Only available on Windows.")
    subprocess.Popen(["powershell", "-NoProfile", "-NoExit", "-ExecutionPolicy", "Bypass", "-File", script, *args],
                     cwd=os.path.expanduser("~"), creationflags=getattr(subprocess, "CREATE_NEW_CONSOLE", 0))
