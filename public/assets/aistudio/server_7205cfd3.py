#!/usr/bin/env python3
"""TeXPad - an offline, Overleaf-style LaTeX editor with a local AI chat assistant.

Runs entirely on your computer:
  * compiles with your local TeX Live (latexmk / pdflatex / xelatex / lualatex, BibTeX / Biber)
  * talks to a local Ollama server for the AI assistant
  * serves the editor UI on http://127.0.0.1:<port>

Only the Python standard library is used.
"""
import hashlib
import io
import json
import mimetypes
import os
import re
import shutil
import signal
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import templates

# Windows' registry sometimes maps .js/.css to wrong types; force the right ones.
for _ext, _type in ((".js", "text/javascript"), (".mjs", "text/javascript"), (".css", "text/css"), (".html", "text/html"),
                    (".svg", "image/svg+xml"), (".json", "application/json"), (".png", "image/png"), (".pdf", "application/pdf")):
    mimetypes.add_type(_type, _ext)
if IS_WIN_EARLY := (os.name == "nt"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

APP_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(APP_DIR, "static")
CONFIG_PATH = os.path.join(APP_DIR, "config.json")
IS_WIN = os.name == "nt"

DEFAULT_CONFIG = {
    "port": 8765,
    "projects_dir": os.path.join(os.path.expanduser("~"), "TeXPad Projects"),
    "ollama_url": "http://127.0.0.1:11434",
    "open_browser": True,
    "compile_timeout": 300,
}


def load_config():
    cfg = dict(DEFAULT_CONFIG)
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, encoding="utf-8") as f:
                cfg.update(json.load(f))
        except Exception as e:  # noqa
            print("Warning: could not read config.json:", e)
    else:
        with open(CONFIG_PATH, "w", encoding="utf-8") as f:
            json.dump(cfg, f, indent=2)
    return cfg


CFG = load_config()
PROJECTS = os.path.abspath(os.path.expanduser(CFG["projects_dir"]))
os.makedirs(PROJECTS, exist_ok=True)

TEXT_EXT = {".tex", ".bib", ".cls", ".sty", ".bst", ".bbx", ".cbx", ".txt", ".md", ".csv", ".dat",
            ".tikz", ".pgf", ".ltx", ".dtx", ".ins", ".cfg", ".def", ".clo", ".lco", ".bbl", ".json",
            ".py", ".r", ".m", ".lua", ".gnuplot", ".asy", ".mp", ".latexmkrc", ".ist", ".xmpdata", ".rnw"}
HIDDEN = {".texpad", "__MACOSX", ".git"}

# ------------------------------------------------------------------ TeX discovery

def add_texlive_to_path():
    """On Windows the TeX Live bin dir may not be on PATH for this process; find it."""
    if shutil.which("pdflatex"):
        return
    cands = []
    if IS_WIN:
        for root in [os.environ.get("SystemDrive", "C:") + "\\texlive", "D:\\texlive"]:
            if os.path.isdir(root):
                for year in sorted(os.listdir(root), reverse=True):
                    for arch in ("windows", "win64", "win32"):
                        cands.append(os.path.join(root, year, "bin", arch))
    else:
        for root in ["/usr/local/texlive", os.path.expanduser("~/texlive")]:
            if os.path.isdir(root):
                for year in sorted(os.listdir(root), reverse=True):
                    b = os.path.join(root, year, "bin")
                    if os.path.isdir(b):
                        for arch in os.listdir(b):
                            cands.append(os.path.join(b, arch))
        cands.append("/Library/TeX/texbin")
    for c in cands:
        if os.path.exists(os.path.join(c, "pdflatex.exe" if IS_WIN else "pdflatex")):
            os.environ["PATH"] = c + os.pathsep + os.environ.get("PATH", "")
            print("Using TeX binaries from", c)
            return


add_texlive_to_path()
TOOLS = ["latexmk", "pdflatex", "xelatex", "lualatex", "bibtex", "biber", "makeindex", "makeglossaries",
         "synctex", "texcount", "perl"]


def tool_status():
    return {t: bool(shutil.which(t)) for t in TOOLS}


def tex_version():
    try:
        out = subprocess.run(["pdflatex", "--version"], capture_output=True, text=True, timeout=10,
                             **_nowindow()).stdout
        return out.splitlines()[0] if out else ""
    except Exception:
        return ""


def _nowindow():
    if IS_WIN:
        return {"creationflags": 0x08000000}  # CREATE_NO_WINDOW
    return {}


# ------------------------------------------------------------------ path helpers

class ApiError(Exception):
    def __init__(self, msg, code=400):
        super().__init__(msg)
        self.code = code


def safe_name(name):
    name = (name or "").strip()
    name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name).strip(". ")
    if not name:
        raise ApiError("Invalid name")
    return name[:120]


def proj_dir(proj):
    d = os.path.join(PROJECTS, safe_name(proj))
    if not os.path.isdir(d):
        raise ApiError("Project not found: %s" % proj, 404)
    return d


def resolve(proj, rel, must_exist=False):
    base = proj_dir(proj)
    rel = (rel or "").replace("\\", "/").lstrip("/")
    full = os.path.abspath(os.path.join(base, rel))
    if not (full == base or full.startswith(base + os.sep)):
        raise ApiError("Path escapes project")
    parts = rel.split("/")
    if parts and parts[0] in HIDDEN:
        raise ApiError("Reserved path")
    if must_exist and not os.path.exists(full):
        raise ApiError("Not found: %s" % rel, 404)
    return full


def meta_dir(proj, *sub):
    d = os.path.join(proj_dir(proj), ".texpad", *sub)
    os.makedirs(d, exist_ok=True)
    return d


def is_text(path):
    ext = os.path.splitext(path)[1].lower()
    base = os.path.basename(path).lower()
    if ext in TEXT_EXT or base in ("latexmkrc", ".latexmkrc", "makefile", "readme"):
        return True
    if ext == "":
        try:
            with open(path, "rb") as f:
                chunk = f.read(2048)
            chunk.decode("utf-8")
            return b"\x00" not in chunk
        except Exception:
            return False
    return False


def read_text(path):
    with open(path, "rb") as f:
        data = f.read()
    for enc in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            return data.decode(enc)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", "replace")


def write_text(path, content):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".texpad-tmp"
    with open(tmp, "w", encoding="utf-8", newline="") as f:
        f.write(content)
    os.replace(tmp, path)


# ------------------------------------------------------------------ settings

def get_settings(proj):
    p = os.path.join(meta_dir(proj), "settings.json")
    s = {"main": "", "engine": "pdflatex", "bib": "auto", "shellEscape": False, "draft": False,
         "stopOnError": False, "autoCompile": False, "spellcheck": True, "fontSize": 14,
         "theme": "default", "keymap": "default", "lineWrap": True}
    if os.path.exists(p):
        try:
            with open(p, encoding="utf-8") as f:
                s.update(json.load(f))
        except Exception:
            pass
    if not s["main"] or not os.path.exists(os.path.join(proj_dir(proj), s["main"])):
        s["main"] = guess_main(proj)
    return s


def save_settings(proj, data):
    s = get_settings(proj)
    s.update({k: v for k, v in data.items() if k in s})
    with open(os.path.join(meta_dir(proj), "settings.json"), "w", encoding="utf-8") as f:
        json.dump(s, f, indent=2)
    return s


def guess_main(proj):
    base = proj_dir(proj)
    texs = [f for f in list_files(proj) if f["path"].endswith(".tex")]
    for pref in ("main.tex", "thesis.tex", "paper.tex", "manuscript.tex"):
        if any(f["path"] == pref for f in texs):
            return pref
    for f in texs:
        try:
            if "\\documentclass" in read_text(os.path.join(base, f["path"]))[:5000]:
                return f["path"]
        except Exception:
            pass
    return texs[0]["path"] if texs else "main.tex"


# ------------------------------------------------------------------ files

def list_files(proj):
    base = proj_dir(proj)
    out = []
    for root, dirs, files in os.walk(base):
        rel_root = os.path.relpath(root, base).replace("\\", "/")
        dirs[:] = sorted(d for d in dirs if d not in HIDDEN)
        if rel_root != ".":
            out.append({"path": rel_root, "type": "folder"})
        for fn in sorted(files):
            if fn.endswith(".texpad-tmp"):
                continue
            rel = fn if rel_root == "." else rel_root + "/" + fn
            full = os.path.join(root, fn)
            out.append({"path": rel, "type": "file", "text": is_text(full), "size": os.path.getsize(full),
                        "mtime": os.path.getmtime(full)})
    return out


def list_projects():
    out = []
    for name in os.listdir(PROJECTS):
        d = os.path.join(PROJECTS, name)
        if os.path.isdir(d) and not name.startswith("."):
            mt = os.path.getmtime(d)
            for root, dirs, files in os.walk(d):
                dirs[:] = [x for x in dirs if x not in HIDDEN]
                for fn in files:
                    try:
                        mt = max(mt, os.path.getmtime(os.path.join(root, fn)))
                    except OSError:
                        pass
            out.append({"name": name, "mtime": mt})
    out.sort(key=lambda x: -x["mtime"])
    return out


def unique_project_name(name):
    name = safe_name(name)
    cand, i = name, 2
    while os.path.exists(os.path.join(PROJECTS, cand)):
        cand = "%s (%d)" % (name, i)
        i += 1
    return cand


def create_project(name, template="article"):
    name = unique_project_name(name)
    d = os.path.join(PROJECTS, name)
    os.makedirs(d)
    for rel, content in templates.get(template).items():
        write_text(os.path.join(d, rel), content)
    return name


# ------------------------------------------------------------------ history

def hist_dir(proj, rel):
    h = hashlib.sha1(rel.encode("utf-8")).hexdigest()[:16]
    d = meta_dir(proj, "history", h)
    with open(os.path.join(d, "path.txt"), "w", encoding="utf-8") as f:
        f.write(rel)
    return d


def snapshot(proj, rel, content, label="", force=False):
    d = hist_dir(proj, rel)
    versions = sorted(x for x in os.listdir(d) if x.endswith(".tex.v"))
    if versions:
        last = os.path.join(d, versions[-1])
        try:
            if read_text(last) == content and not label:
                return
        except Exception:
            pass
        last_ts = int(versions[-1].split("_")[0]) / 1000
        if not force and not label and time.time() - last_ts < 120:
            # coalesce rapid saves: overwrite the latest automatic snapshot
            if not os.path.exists(last + ".label"):
                os.remove(last)
    ts = int(time.time() * 1000)
    fn = os.path.join(d, "%d_v.tex.v" % ts)
    write_text(fn, content)
    if label:
        write_text(fn + ".label", label)
    versions = sorted(x for x in os.listdir(d) if x.endswith(".tex.v"))
    for old in versions[:-300]:
        if not os.path.exists(os.path.join(d, old + ".label")):
            os.remove(os.path.join(d, old))


def list_history(proj, rel):
    d = hist_dir(proj, rel)
    out = []
    for x in sorted((x for x in os.listdir(d) if x.endswith(".tex.v")), reverse=True):
        lab = os.path.join(d, x + ".label")
        out.append({"id": x, "ts": int(x.split("_")[0]), "label": read_text(lab) if os.path.exists(lab) else "",
                    "size": os.path.getsize(os.path.join(d, x))})
    return out


def project_history(proj):
    root = meta_dir(proj, "history")
    out = []
    for h in os.listdir(root):
        pth = os.path.join(root, h, "path.txt")
        if not os.path.exists(pth):
            continue
        rel = read_text(pth)
        for x in os.listdir(os.path.join(root, h)):
            if x.endswith(".tex.v"):
                lab = os.path.join(root, h, x + ".label")
                out.append({"path": rel, "id": x, "ts": int(x.split("_")[0]),
                            "label": read_text(lab) if os.path.exists(lab) else ""})
    out.sort(key=lambda v: -v["ts"])
    return out[:500]


# ------------------------------------------------------------------ compile

RUNNING = {}  # proj -> Popen
LOCK = threading.Lock()


def out_dir(proj):
    return meta_dir(proj, "output")


def mirror_dirs(proj):
    base, od = proj_dir(proj), out_dir(proj)
    for root, dirs, _ in os.walk(base):
        dirs[:] = [d for d in dirs if d not in HIDDEN]
        rel = os.path.relpath(root, base)
        if rel != ".":
            os.makedirs(os.path.join(od, rel), exist_ok=True)


def tex_env(proj):
    env = dict(os.environ)
    base = proj_dir(proj)
    sep = os.pathsep
    env["max_print_line"] = "10000"
    env["error_line"] = "254"
    env["half_error_line"] = "238"
    env["TEXINPUTS"] = "." + sep + base + sep + env.get("TEXINPUTS", "")
    env["BIBINPUTS"] = base + sep + env.get("BIBINPUTS", "")
    env["BSTINPUTS"] = base + sep + env.get("BSTINPUTS", "")
    return env


def run_cmd(proj, cmd, env, timeout, log):
    log.append("$ " + " ".join(cmd) + "\n")
    kwargs = dict(cwd=proj_dir(proj), env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                  stdin=subprocess.DEVNULL, **_nowindow())
    if not IS_WIN:
        kwargs["start_new_session"] = True
    p = subprocess.Popen(cmd, **kwargs)
    with LOCK:
        RUNNING[proj] = p
    try:
        out, _ = p.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        kill_proc(p)
        out, _ = p.communicate()
        log.append(out.decode("utf-8", "replace"))
        log.append("\n*** Compile timed out after %ds ***\n" % timeout)
        return -999
    finally:
        with LOCK:
            RUNNING.pop(proj, None)
    log.append(out.decode("utf-8", "replace"))
    return p.returncode


def kill_proc(p):
    try:
        if IS_WIN:
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True, **_nowindow())
        else:
            os.killpg(p.pid, signal.SIGKILL)
    except Exception:
        try:
            p.kill()
        except Exception:
            pass


def stop_compile(proj):
    with LOCK:
        p = RUNNING.get(proj)
    if p:
        kill_proc(p)
        return True
    return False


def compile_project(proj, opts):
    s = get_settings(proj)
    s.update({k: v for k, v in (opts or {}).items() if k in s})
    main = s["main"]
    if not os.path.exists(os.path.join(proj_dir(proj), main)):
        raise ApiError("Main document '%s' not found. Set it in Settings." % main)
    stem = os.path.splitext(os.path.basename(main))[0]
    od = out_dir(proj)
    mirror_dirs(proj)
    env = tex_env(proj)
    timeout = int(CFG.get("compile_timeout", 300))
    engine = s["engine"] if s["engine"] in ("pdflatex", "xelatex", "lualatex") else "pdflatex"
    log = []
    t0 = time.time()
    pdf_path = os.path.join(od, stem + ".pdf")
    old_mtime = os.path.getmtime(pdf_path) if os.path.exists(pdf_path) else 0

    eng_opts = ["-interaction=nonstopmode", "-file-line-error", "-synctex=1"]
    if s["stopOnError"]:
        eng_opts.append("-halt-on-error")
    eng_opts.append("-shell-escape" if s["shellEscape"] else "-no-shell-escape")
    pretex = r"\PassOptionsToPackage{draft}{graphicx}" if s["draft"] else ""

    used = "latexmk"
    if shutil.which("latexmk"):
        flag = {"pdflatex": "-pdf", "xelatex": "-pdfxe", "lualatex": "-pdflua"}[engine]
        cmd = ["latexmk", flag, "-f", "-silent", "-outdir=" + od, "-auxdir=" + od] + eng_opts
        if opts.get("force"):
            cmd.append("-g")
        if pretex:
            cmd.append("-usepretex=" + pretex)
        if s["bib"] == "none":
            cmd.append("-bibtex-")
        cmd.append(main)
        rc = run_cmd(proj, cmd, env, timeout, log)
        tail = "".join(log[-1:]).lower()
        if rc != 0 and not os.path.exists(os.path.join(od, stem + ".log")) and (
                "perl" in tail or "not recognized" in tail or "can't exec" in tail):
            log.append("\n[latexmk unavailable - falling back to direct engine runs]\n")
            used = "manual"
    else:
        used = "manual"

    if used == "manual":
        rc = manual_compile(proj, engine, eng_opts, pretex, main, stem, od, env, timeout, log, s)

    elapsed = time.time() - t0
    log_path = os.path.join(od, stem + ".log")
    tex_log = read_text(log_path) if os.path.exists(log_path) else ""
    blg = ""
    blg_path = os.path.join(od, stem + ".blg")
    if os.path.exists(blg_path):
        blg = read_text(blg_path)
    issues = parse_log(tex_log, proj) + parse_blg(blg)
    pdf_ok = os.path.exists(pdf_path) and os.path.getmtime(pdf_path) >= old_mtime
    fresh = os.path.exists(pdf_path) and os.path.getmtime(pdf_path) > old_mtime
    outputs = sorted(f for f in os.listdir(od) if os.path.isfile(os.path.join(od, f)) and f.startswith(stem))
    return {
        "ok": pdf_ok and not any(i["level"] == "error" for i in issues),
        "pdf": os.path.exists(pdf_path),
        "fresh": fresh,
        "pdfName": stem + ".pdf",
        "time": round(elapsed, 2),
        "issues": issues,
        "log": tex_log,
        "blg": blg,
        "console": "".join(log)[-200000:],
        "outputs": outputs,
        "engine": engine,
        "via": used,
        "stamp": int(time.time() * 1000),
    }


def manual_compile(proj, engine, eng_opts, pretex, main, stem, od, env, timeout, log, s):
    def tex():
        c = [engine] + eng_opts + ["-output-directory=" + od]
        c.append(pretex + r"\input{" + main + "}" if pretex else main)
        if pretex:
            c.insert(-1, "-jobname=" + stem)
        return run_cmd(proj, c, env, timeout, log)

    rc = tex()
    aux = os.path.join(od, stem + ".aux")
    bcf = os.path.join(od, stem + ".bcf")
    ran_bib = False
    if s["bib"] != "none":
        if os.path.exists(bcf) and shutil.which("biber"):
            run_cmd(proj, ["biber", "--input-directory=" + proj_dir(proj), "--output-directory=" + od, stem],
                    env, timeout, log)
            ran_bib = True
        elif os.path.exists(aux) and "\\bibdata" in read_text(aux):
            e2 = dict(env)
            run_cmd(proj, ["bibtex", os.path.relpath(os.path.join(od, stem), proj_dir(proj))], e2, timeout, log)
            ran_bib = True
    idx = os.path.join(od, stem + ".idx")
    if os.path.exists(idx) and shutil.which("makeindex"):
        run_cmd(proj, ["makeindex", os.path.join(od, stem + ".idx")], env, timeout, log)
        ran_bib = True
    for _ in range(3 if ran_bib else 2):
        logtxt = read_text(os.path.join(od, stem + ".log")) if os.path.exists(os.path.join(od, stem + ".log")) else ""
        if not ran_bib and "Rerun" not in logtxt and "rerun" not in logtxt:
            break
        rc = tex()
        ran_bib = False
    return rc


# ------------------------------------------------------------------ log parsing

FILE_LINE_ERR = re.compile(r"^(?P<file>(?:[A-Za-z]:)?[^:\n]*?\.\w+):(?P<line>\d+): (?P<msg>.*)$")
WARN_LINE = re.compile(r"on input line (\d+)")
BOX_LINE = re.compile(r"at lines? (\d+)")


def norm_file(f, proj):
    if not f:
        return ""
    f = f.replace("\\", "/")
    base = proj_dir(proj).replace("\\", "/")
    od = out_dir(proj).replace("\\", "/")
    for prefix in (od + "/", base + "/", "./"):
        if f.startswith(prefix):
            f = f[len(prefix):]
    return f


def parse_log(log, proj):
    issues = []
    if not log:
        return issues
    lines = log.splitlines()
    stack = []
    file_re = re.compile(r"\(((?:[A-Za-z]:)?[^()\"\n]*?\.(?:tex|sty|cls|bbl|aux|toc|lof|lot|ltx|def|cfg|clo|fd|ind|gls|nav|snm|out|cbx|bbx|lbx|ldf|tikz|pgf))(?=[\s()]|$)")
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        # track file stack
        pos = 0
        for m in re.finditer(r"\(|\)", line):
            if m.group() == "(":
                fm = file_re.match(line, m.start())
                stack.append(fm.group(1) if fm else None)
            elif stack:
                stack.pop()
        cur = next((f for f in reversed(stack) if f), "")
        m = FILE_LINE_ERR.match(line)
        if m and not line.startswith("!"):
            msg = m.group("msg")
            ctx = gather_context(lines, i)
            issues.append({"level": "error", "file": norm_file(m.group("file"), proj), "line": int(m.group("line")),
                           "message": msg, "context": ctx})
        elif line.startswith("! "):
            msg = line[2:]
            ln = None
            ctx = gather_context(lines, i)
            for j in range(i + 1, min(i + 12, n)):
                mm = re.match(r"^l\.(\d+)", lines[j])
                if mm:
                    ln = int(mm.group(1))
                    break
            if not any(x["message"] == msg and x["level"] == "error" for x in issues[-2:]):
                issues.append({"level": "error", "file": norm_file(cur, proj), "line": ln, "message": msg,
                               "context": ctx})
        elif re.search(r"(LaTeX|Package [\w@-]+|Class [\w@-]+|pdfTeX|LaTeX Font) Warning", line):
            full = line
            j = i + 1
            while j < n and lines[j].strip() and lines[j].startswith(("(", " ")) and not lines[j].startswith("(" + "/"):
                full += " " + lines[j].strip()
                j += 1
            mm = WARN_LINE.search(full)
            lvl = "warning"
            if "Font" in full:
                lvl = "typesetting"
            issues.append({"level": lvl, "file": norm_file(cur, proj), "line": int(mm.group(1)) if mm else None,
                           "message": re.sub(r"\s+", " ", full).strip(), "context": ""})
        elif re.match(r"^(Overfull|Underfull) \\[hv]box", line):
            mm = BOX_LINE.search(line)
            issues.append({"level": "typesetting", "file": norm_file(cur, proj),
                           "line": int(mm.group(1)) if mm else None, "message": line.strip(), "context": ""})
        i += 1
    # drop noisy "There were undefined references" duplicates
    seen, out = set(), []
    for it in issues:
        key = (it["level"], it["file"], it["line"], it["message"])
        if key not in seen:
            seen.add(key)
            out.append(it)
    out.sort(key=lambda x: {"error": 0, "warning": 1, "typesetting": 2}[x["level"]])
    return out


def gather_context(lines, i):
    return "\n".join(lines[i:i + 8])


def parse_blg(blg):
    out = []
    for line in blg.splitlines():
        if re.match(r"^(Warning--|WARN - )", line):
            out.append({"level": "warning", "file": "", "line": None, "message": "Bibliography: " + line, "context": ""})
        elif re.match(r"^(ERROR - |I couldn't|I found no)", line) or "---line" in line:
            out.append({"level": "error", "file": "", "line": None, "message": "Bibliography: " + line, "context": ""})
    return out


# ------------------------------------------------------------------ synctex

def synctex_forward(proj, rel, line, col):
    s = get_settings(proj)
    stem = os.path.splitext(os.path.basename(s["main"]))[0]
    pdf = os.path.join(out_dir(proj), stem + ".pdf")
    if not os.path.exists(pdf):
        raise ApiError("Compile first")
    base = proj_dir(proj)
    cands = [os.path.join(base, rel), "./" + rel, rel, os.path.join(base, rel).replace("\\", "/")]
    for inp in cands:
        try:
            out = subprocess.run(["synctex", "view", "-i", "%d:%d:%s" % (line, max(col, 0), inp), "-o", pdf],
                                 cwd=base, capture_output=True, text=True, timeout=20, **_nowindow()).stdout
        except FileNotFoundError:
            raise ApiError("synctex command not found")
        recs = []
        cur = {}
        for l in out.splitlines():
            if ":" not in l:
                continue
            k, v = l.split(":", 1)
            if k == "Page":
                if cur:
                    recs.append(cur)
                cur = {"page": int(v)}
            elif k in ("h", "v", "W", "H", "x", "y") and cur is not None:
                try:
                    cur[k] = float(v)
                except ValueError:
                    pass
        if cur:
            recs.append(cur)
        if recs:
            return recs
    return []


def synctex_inverse(proj, page, x, y):
    s = get_settings(proj)
    stem = os.path.splitext(os.path.basename(s["main"]))[0]
    pdf = os.path.join(out_dir(proj), stem + ".pdf")
    base = proj_dir(proj)
    try:
        out = subprocess.run(["synctex", "edit", "-o", "%d:%.2f:%.2f:%s" % (page, x, y, pdf)], cwd=base,
                             capture_output=True, text=True, timeout=20, **_nowindow()).stdout
    except FileNotFoundError:
        raise ApiError("synctex command not found")
    res = {}
    for l in out.splitlines():
        if l.startswith("Input:") and "file" not in res:
            f = l[6:].strip()
            f = os.path.normpath(f) if os.path.isabs(f) else f
            res["file"] = norm_file(os.path.abspath(os.path.join(base, f)) if not os.path.isabs(f) else f, proj)
        elif l.startswith("Line:") and "line" not in res:
            res["line"] = int(l[5:])
        elif l.startswith("Column:") and "column" not in res:
            try:
                res["column"] = int(l[7:])
            except ValueError:
                pass
    return res


# ------------------------------------------------------------------ project symbols (labels, cites, commands)

def project_symbols(proj):
    base = proj_dir(proj)
    labels, cites, cmds, envs, files = [], [], [], [], []
    for f in list_files(proj):
        if f["type"] != "file":
            continue
        files.append(f["path"])
        ext = os.path.splitext(f["path"])[1].lower()
        if ext not in (".tex", ".bib", ".sty", ".cls", ".ltx"):
            continue
        try:
            txt = read_text(os.path.join(base, f["path"]))
        except Exception:
            continue
        if ext == ".bib":
            for m in re.finditer(r"@(\w+)\s*\{\s*([^,\s]+)\s*,", txt):
                if m.group(1).lower() in ("string", "comment", "preamble"):
                    continue
                body = txt[m.end():m.end() + 3000]
                def fld(name):
                    mm = re.search(r"\b" + name + r"\s*=\s*[{\"](.+?)[}\"]\s*,?\s*\n", body, re.I | re.S)
                    return re.sub(r"[{}]", "", mm.group(1)).strip()[:160] if mm else ""
                cites.append({"key": m.group(2), "type": m.group(1).lower(), "title": fld("title"),
                              "author": fld("author"), "year": fld("year"), "file": f["path"]})
        else:
            for i, line in enumerate(txt.splitlines(), 1):
                stripped = line.split("%")[0] if "%" in line and "\\%" not in line else line
                for m in re.finditer(r"\\label\{([^}]+)\}", stripped):
                    labels.append({"label": m.group(1), "file": f["path"], "line": i})
                for m in re.finditer(r"\\(?:re)?newcommand\*?\s*\{?\\(\w+)\}?(?:\[(\d)\])?", stripped):
                    cmds.append({"name": m.group(1), "args": int(m.group(2) or 0)})
                for m in re.finditer(r"\\DeclareMathOperator\*?\s*\{?\\(\w+)\}?", stripped):
                    cmds.append({"name": m.group(1), "args": 0})
                for m in re.finditer(r"\\newenvironment\{(\w+\*?)\}", stripped):
                    envs.append(m.group(1))
                for m in re.finditer(r"\\newtheorem\{(\w+)\}", stripped):
                    envs.append(m.group(1))
    return {"labels": labels, "cites": cites, "commands": cmds, "environments": envs, "files": files}


def search_project(proj, q, regex=False, case=False):
    base = proj_dir(proj)
    flags = 0 if case else re.I
    try:
        pat = re.compile(q if regex else re.escape(q), flags)
    except re.error as e:
        raise ApiError("Bad regex: %s" % e)
    res = []
    for f in list_files(proj):
        if f["type"] != "file" or not f.get("text"):
            continue
        try:
            txt = read_text(os.path.join(base, f["path"]))
        except Exception:
            continue
        for i, line in enumerate(txt.splitlines(), 1):
            m = pat.search(line)
            if m:
                res.append({"file": f["path"], "line": i, "col": m.start(), "text": line[:300]})
                if len(res) > 2000:
                    return res
    return res


def word_count(proj, rel):
    full = resolve(proj, rel, True)
    if shutil.which("texcount"):
        try:
            out = subprocess.run(["texcount", "-inc", "-total", "-brief" if False else "-sum", full],
                                 cwd=proj_dir(proj), capture_output=True, text=True, timeout=60,
                                 **_nowindow()).stdout
            return {"tool": "texcount", "text": out}
        except Exception:
            pass
    txt = read_text(full)
    body = txt.split("\\begin{document}", 1)[-1]
    body = re.sub(r"(?<!\\)%.*", "", body)
    body = re.sub(r"\\begin\{(equation|align|figure|table|tabular)\*?\}.*?\\end\{\1\*?\}", " ", body, flags=re.S)
    body = re.sub(r"\$[^$]*\$", " ", body)
    body = re.sub(r"\\[a-zA-Z@]+\*?(\[[^\]]*\])?", " ", body)
    body = re.sub(r"[{}\\]", " ", body)
    words = re.findall(r"[A-Za-z0-9\u00C0-\u024F'-]+", body)
    return {"tool": "builtin", "text": "Words in text (approx.): %d\n(Install texcount for a precise count.)" % len(words)}


# ------------------------------------------------------------------ zip

def export_zip(proj):
    base = proj_dir(proj)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for f in list_files(proj):
            if f["type"] == "file":
                z.write(os.path.join(base, f["path"]), f["path"])
    return buf.getvalue()


def import_zip(name, data):
    name = unique_project_name(name or "Imported project")
    d = os.path.join(PROJECTS, name)
    os.makedirs(d)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        members = [m for m in z.infolist() if not m.is_dir() and "__MACOSX" not in m.filename]
        names = [m.filename for m in members]
        # strip a single common top-level folder
        tops = {n.split("/")[0] for n in names}
        strip = len(tops) == 1 and all("/" in n for n in names)
        for m in members:
            rel = m.filename.split("/", 1)[1] if strip else m.filename
            full = os.path.abspath(os.path.join(d, rel))
            if not full.startswith(os.path.abspath(d) + os.sep):
                continue
            os.makedirs(os.path.dirname(full), exist_ok=True)
            with z.open(m) as src, open(full, "wb") as dst:
                shutil.copyfileobj(src, dst)
    return name


# ------------------------------------------------------------------ Ollama proxy

def ollama_url(path):
    return CFG["ollama_url"].rstrip("/") + path


def ollama_get(path, timeout=5):
    req = urllib.request.Request(ollama_url(path))
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


# ------------------------------------------------------------------ HTTP

class Handler(BaseHTTPRequestHandler):
    server_version = "TeXPad/1.0"
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        if os.environ.get("TEXPAD_DEBUG"):
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    # -- helpers
    def send_json(self, obj, code=200):
        data = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def send_bytes(self, data, ctype, name=None, code=200, inline=True):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        if name:
            disp = "inline" if inline else "attachment"
            self.send_header("Content-Disposition", "%s; filename*=UTF-8''%s" % (disp, urllib.parse.quote(name)))
        self.end_headers()
        self.wfile.write(data)

    def send_file(self, path, name=None, inline=True):
        ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
        if path.endswith((".tex", ".bib", ".log", ".blg", ".sty", ".cls")):
            ctype = "text/plain; charset=utf-8"
        with open(path, "rb") as f:
            self.send_bytes(f.read(), ctype, name, inline=inline)

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return self.rfile.read(n) if n else b""

    def jbody(self):
        b = self.body()
        return json.loads(b.decode("utf-8")) if b else {}

    def check_origin(self):
        # block cross-site requests from other web pages
        origin = self.headers.get("Origin")
        if origin and not re.match(r"^https?://(127\.0\.0\.1|localhost)(:\d+)?$", origin):
            raise ApiError("Forbidden origin", 403)

    # -- dispatch
    def do_GET(self):
        self.route("GET")

    def do_POST(self):
        self.route("POST")

    def route(self, method):
        u = urllib.parse.urlparse(self.path)
        q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
        path = urllib.parse.unquote(u.path)
        try:
            self.check_origin()
            if path.startswith("/api/"):
                return self.api(method, path[5:], q)
            return self.static(path)
        except ApiError as e:
            self.send_json({"error": str(e)}, e.code)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:  # noqa
            import traceback
            traceback.print_exc()
            try:
                self.send_json({"error": "%s: %s" % (type(e).__name__, e)}, 500)
            except Exception:
                pass

    def static(self, path):
        if path in ("", "/"):
            path = "/index.html"
        full = os.path.abspath(os.path.join(STATIC_DIR, path.lstrip("/")))
        if not full.startswith(STATIC_DIR) or not os.path.isfile(full):
            raise ApiError("Not found", 404)
        self.send_file(full)

    def api(self, method, path, q):
        parts = path.split("/")
        if path == "system":
            ok = False
            models = []
            try:
                models = [m["name"] for m in ollama_get("/api/tags", 2).get("models", [])]
                ok = True
            except Exception:
                pass
            return self.send_json({"tools": tool_status(), "tex": tex_version(), "ollama": ok, "models": models,
                                   "ollamaUrl": CFG["ollama_url"], "projectsDir": PROJECTS,
                                   "platform": sys.platform})
        if path == "templates":
            return self.send_json(templates.LIST)
        if path == "projects":
            if method == "GET":
                return self.send_json(list_projects())
            b = self.jbody()
            return self.send_json({"name": create_project(b.get("name", "Untitled"), b.get("template", "article"))})
        if path == "projects/rename":
            b = self.jbody()
            src = proj_dir(b["from"])
            new = unique_project_name(b["to"])
            os.rename(src, os.path.join(PROJECTS, new))
            return self.send_json({"name": new})
        if path == "projects/copy":
            b = self.jbody()
            new = unique_project_name(b.get("to") or b["from"] + " copy")
            shutil.copytree(proj_dir(b["from"]), os.path.join(PROJECTS, new),
                            ignore=shutil.ignore_patterns(".texpad"))
            return self.send_json({"name": new})
        if path == "projects/delete":
            b = self.jbody()
            d = proj_dir(b["name"])
            trash = os.path.join(PROJECTS, ".trash")
            os.makedirs(trash, exist_ok=True)
            shutil.move(d, os.path.join(trash, "%s-%d" % (os.path.basename(d), int(time.time()))))
            return self.send_json({"ok": True})
        if path == "projects/import":
            name = q.get("name", "Imported project")
            return self.send_json({"name": import_zip(name, self.body())})
        if path == "ollama/models":
            try:
                return self.send_json({"ok": True, "models": ollama_get("/api/tags").get("models", [])})
            except Exception as e:
                return self.send_json({"ok": False, "error": str(e), "models": []})
        if path == "ollama/chat":
            return self.ollama_stream(self.jbody())
        if parts[0] == "p" and len(parts) >= 3:
            return self.project_api(method, parts[1], "/".join(parts[2:]), q)
        raise ApiError("Unknown endpoint", 404)

    def ollama_stream(self, payload):
        payload["stream"] = True
        req = urllib.request.Request(ollama_url("/api/chat"), data=json.dumps(payload).encode("utf-8"),
                                     headers={"Content-Type": "application/json"})
        try:
            r = urllib.request.urlopen(req, timeout=600)
        except urllib.error.HTTPError as e:
            msg = e.read().decode("utf-8", "replace")
            raise ApiError("Ollama error: %s" % msg, 502)
        except Exception as e:
            raise ApiError("Cannot reach Ollama at %s (%s). Is Ollama running?" % (CFG["ollama_url"], e), 502)
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True
        try:
            for line in r:
                self.wfile.write(line)
                self.wfile.flush()
        finally:
            r.close()

    def project_api(self, method, proj, op, q):
        if op == "tree":
            return self.send_json({"files": list_files(proj), "settings": get_settings(proj)})
        if op == "settings":
            if method == "GET":
                return self.send_json(get_settings(proj))
            return self.send_json(save_settings(proj, self.jbody()))
        if op == "file":
            full = resolve(proj, q.get("path"), True)
            if q.get("raw") or not is_text(full):
                return self.send_file(full)
            return self.send_json({"path": q["path"], "content": read_text(full), "mtime": os.path.getmtime(full)})
        if op == "save":
            b = self.jbody()
            full = resolve(proj, b["path"])
            content = b["content"]
            write_text(full, content)
            if os.path.splitext(full)[1].lower() in TEXT_EXT:
                try:
                    snapshot(proj, b["path"].replace("\\", "/"), content, b.get("label", ""))
                except Exception as e:  # history must never block saving
                    print("history error:", e)
            return self.send_json({"ok": True, "mtime": os.path.getmtime(full)})
        if op == "new":
            b = self.jbody()
            full = resolve(proj, b["path"])
            if os.path.exists(full):
                raise ApiError("Already exists")
            if b.get("kind") == "folder":
                os.makedirs(full)
            else:
                write_text(full, b.get("content", ""))
            return self.send_json({"ok": True})
        if op == "rename":
            b = self.jbody()
            src, dst = resolve(proj, b["from"], True), resolve(proj, b["to"])
            if os.path.exists(dst):
                raise ApiError("Target already exists")
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.move(src, dst)
            return self.send_json({"ok": True})
        if op == "delete":
            b = self.jbody()
            full = resolve(proj, b["path"], True)
            trash = meta_dir(proj, "trash")
            shutil.move(full, os.path.join(trash, "%d_%s" % (time.time(), os.path.basename(full))))
            return self.send_json({"ok": True})
        if op == "upload":
            full = resolve(proj, q["path"])
            os.makedirs(os.path.dirname(full), exist_ok=True)
            with open(full, "wb") as f:
                f.write(self.body())
            return self.send_json({"ok": True})
        if op == "compile":
            return self.send_json(compile_project(proj, self.jbody()))
        if op == "stop":
            return self.send_json({"stopped": stop_compile(proj)})
        if op == "clear":
            shutil.rmtree(out_dir(proj), ignore_errors=True)
            return self.send_json({"ok": True})
        if op.startswith("output/"):
            name = op[7:]
            full = os.path.abspath(os.path.join(out_dir(proj), name))
            if q.get("exists"):
                return self.send_json({"exists": full.startswith(out_dir(proj)) and os.path.isfile(full)})
            if not full.startswith(out_dir(proj)) or not os.path.isfile(full):
                raise ApiError("Not found", 404)
            return self.send_file(full, os.path.basename(full), inline=not q.get("download"))
        if op == "synctex/forward":
            return self.send_json({"results": synctex_forward(proj, q["file"], int(q["line"]), int(q.get("col", 0)))})
        if op == "synctex/inverse":
            return self.send_json(synctex_inverse(proj, int(q["page"]), float(q["x"]), float(q["y"])))
        if op == "symbols":
            return self.send_json(project_symbols(proj))
        if op == "search":
            return self.send_json({"results": search_project(proj, q.get("q", ""), q.get("regex") == "1",
                                                             q.get("case") == "1")})
        if op == "wordcount":
            return self.send_json(word_count(proj, q.get("path") or get_settings(proj)["main"]))
        if op == "history":
            if q.get("path"):
                return self.send_json({"versions": list_history(proj, q["path"])})
            return self.send_json({"versions": project_history(proj)})
        if op == "history/get":
            d = hist_dir(proj, q["path"])
            full = os.path.join(d, os.path.basename(q["id"]))
            if not os.path.exists(full):
                raise ApiError("Version not found", 404)
            return self.send_json({"content": read_text(full)})
        if op == "history/label":
            b = self.jbody()
            full = resolve(proj, b["path"], True)
            snapshot(proj, b["path"], read_text(full), b.get("label") or "Saved version", force=True)
            return self.send_json({"ok": True})
        if op == "export":
            return self.send_bytes(export_zip(proj), "application/zip", proj + ".zip", inline=False)
        if op in ("chat", "comments"):
            p = os.path.join(meta_dir(proj), op + ".json")
            if method == "GET":
                data = []
                if os.path.exists(p):
                    with open(p, encoding="utf-8") as f:
                        data = json.load(f)
                return self.send_json(data)
            with open(p, "w", encoding="utf-8") as f:
                json.dump(self.jbody(), f)
            return self.send_json({"ok": True})
        raise ApiError("Unknown project endpoint", 404)


def main():
    port = int(os.environ.get("TEXPAD_PORT", CFG.get("port", 8765)))
    srv = None
    for p in range(port, port + 20):
        try:
            srv = ThreadingHTTPServer(("127.0.0.1", p), Handler)
            port = p
            break
        except OSError:
            continue
    if not srv:
        print("Could not bind a port")
        sys.exit(1)
    srv.daemon_threads = True
    url = "http://127.0.0.1:%d/" % port
    print("=" * 60)
    print(" TeXPad is running at", url)
    print(" Projects folder:", PROJECTS)
    st = tool_status()
    print(" TeX:", tex_version() or "NOT FOUND - install TeX Live")
    print(" Tools:", ", ".join(k for k, v in st.items() if v))
    missing = [k for k, v in st.items() if not v]
    if missing:
        print(" Missing (optional):", ", ".join(missing))
    print(" Close this window (or press Ctrl+C) to stop.")
    print("=" * 60)
    if CFG.get("open_browser", True) and "--no-browser" not in sys.argv:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
