#!/usr/bin/env python3
"""Sync æ TV from the HF Space CommandPrompt/ae (stdlib only).

Downloads tv.html and canales.json from the Space and writes tv.html,
index.html (copy of tv.html) and canales.json at the repo root.
Fails safe: on any non-200, invalid JSON or < 1 channel it changes nothing.
Channel embed/pagina/audio values that are relative paths missing from this
repo are rewritten to absolute Space URLs.
"""
import json
import os
import re
import sys
import urllib.request

BASE = "https://commandprompt-ae.static.hf.space/"
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FIELDS = ("embed", "pagina", "audio")
# HF injects this into every served HTML page; it is not part of the source.
HF_INJECT = re.compile(r'<script>window\.huggingface=\{variables:\{.*?\}\};</script>', re.S)


def fetch(name):
    req = urllib.request.Request(BASE + name, headers={"User-Agent": "ae-tv-sync"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            if r.status != 200:
                print(f"skip: {name} HTTP {r.status}")
                return None
            return r.read()
    except Exception as e:  # network errors, 4xx/5xx
        print(f"skip: {name} {e}")
        return None


def is_relative(v):
    return isinstance(v, str) and v and not re.match(r"^([a-z][a-z0-9+.-]*:|//|#)", v, re.I)


def local_path(v):
    p = v.split("#", 1)[0].split("?", 1)[0]
    while p.startswith("./"):
        p = p[2:]
    return os.path.join(ROOT, p.lstrip("/"))


def main():
    html = fetch("tv.html")
    raw = fetch("canales.json")
    if html is None or raw is None:
        return 0
    try:
        data = json.loads(raw.decode("utf-8"))
    except Exception as e:
        print(f"skip: canales.json invalid JSON ({e})")
        return 0
    chans = data.get("canales") if isinstance(data, dict) else data
    if not isinstance(chans, list) or len(chans) < 1:
        print("skip: canales.json has no channels")
        return 0
    try:
        html = HF_INJECT.sub("", html.decode("utf-8"), count=1).encode("utf-8")
    except UnicodeDecodeError:
        print("skip: tv.html not UTF-8")
        return 0
    if b"<html" not in html.lower():
        print("skip: tv.html does not look like HTML")
        return 0

    rewritten = 0
    for c in chans:
        if not isinstance(c, dict):
            continue
        for k in FIELDS:
            v = c.get(k)
            if is_relative(v) and not os.path.exists(local_path(v)):
                rel = v[2:] if v.startswith("./") else v.lstrip("/")
                c[k] = BASE + rel
                rewritten += 1

    # Keep the Space's bytes when nothing was rewritten, so a no-op stays a no-op.
    out_json = raw if rewritten == 0 else (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")

    changed = []
    for name, body in (("tv.html", html), ("index.html", html), ("canales.json", out_json)):
        path = os.path.join(ROOT, name)
        old = open(path, "rb").read() if os.path.exists(path) else None
        if old != body:
            with open(path, "wb") as f:
                f.write(body)
            changed.append(name)
    print(f"channels={len(chans)} rewritten={rewritten} changed={changed or 'none'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
