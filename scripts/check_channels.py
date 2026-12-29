#!/usr/bin/env python3
"""æ TV · comprueba cada canal de canales.json (embed, pagina, audio) una vez y escribe discover/status.json.
Solo biblioteca estándar. No toca canales.json.  Uso: python3 scripts/check_channels.py [--force]
- HEAD primero; si el host rechaza HEAD (4xx/5xx o error) se intenta GET (solo se leen unos bytes).
- ok: true (2xx/3xx) · false (404/410/5xx, DNS, timeout) · null (401/403/429: el host bloquea robots; no se sabe).
- Escribe solo si cambian los resultados, o si el archivo tiene más de 7 días (para que «última verificación» no envejezca).
- Imprime un informe: enlaces rotos, metadatos faltantes (que/emoji/nombre) y duplicados."""
import json, os, ssl, sys, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from urllib.parse import urljoin

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://tv.xn--l-3fa.app/"
OUT = os.path.join(ROOT, "discover", "status.json")
FIELDS = ("embed", "pagina", "audio")
UA = "Mozilla/5.0 (compatible; aeTV-check/1.0; +https://tv.xn--l-3fa.app/discover/)"
CTX = ssl.create_default_context()

def probe(url):
    last = (None, "")
    for method in ("HEAD", "GET"):
        req = urllib.request.Request(url, method=method, headers={"User-Agent": UA, "Accept": "*/*", "Range": "bytes=0-1023"} if method == "GET" else {"User-Agent": UA, "Accept": "*/*"})
        try:
            with urllib.request.urlopen(req, timeout=10, context=CTX) as r:
                if method == "GET": r.read(1024)
                return r.status, "", method
        except urllib.error.HTTPError as e:
            last = (e.code, "")
        except Exception as e:
            last = (None, type(e).__name__ + (": " + str(getattr(e, "reason", "")) if getattr(e, "reason", "") else ""))
    return last[0], last[1], "GET"

def verdict(code):
    if code is None: return False
    if 200 <= code < 400 or code == 416: return True
    if code in (401, 403, 405, 429, 999): return None
    return False

def main():
    chans = json.load(open(os.path.join(ROOT, "canales.json"), encoding="utf-8"))["canales"]
    jobs = []
    for i, c in enumerate(chans, 1):
        for f in FIELDS:
            v = (c.get(f) or "").strip()
            if v: jobs.append((i, f, v, urljoin(BASE, v)))
    now = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    with ThreadPoolExecutor(8) as ex:
        res = list(ex.map(lambda j: probe(j[3]), jobs))
    rows = []
    for (i, f, raw, url), (code, err, method) in zip(jobs, res):
        row = {"ch": i, "field": f, "url": url, "http": code, "ok": verdict(code), "method": method, "last_checked": now}
        if err: row["error"] = err[:120]
        rows.append(row)
    # metadata + duplicates (report only)
    missing = [{"ch": i, "missing": [k for k in ("nombre", "emoji", "que", "grupo") if not (c.get(k) or "").strip()]} for i, c in enumerate(chans, 1)]
    missing = [m for m in missing if m["missing"]]
    seen, dups = {}, []
    for i, c in enumerate(chans, 1):
        for k in ("embed", "nombre"):
            v = (c.get(k) or "").strip().lower()
            if v: seen.setdefault((k, v), []).append(i)
    dups = [{"by": k, "value": v, "chs": chs} for (k, v), chs in seen.items() if len(chs) > 1]
    doc = {"generated_utc": now, "base": BASE, "channels": rows,
           "summary": {"urls": len(rows), "ok": sum(r["ok"] is True for r in rows), "failing": sum(r["ok"] is False for r in rows),
                       "unknown": sum(r["ok"] is None for r in rows), "missing_metadata": missing, "duplicates": dups}}
    key = lambda d: json.dumps([(r["ch"], r["field"], r["url"], r["http"], r["ok"]) for r in d.get("channels", [])] + [d.get("summary", {}).get("missing_metadata"), d.get("summary", {}).get("duplicates")])
    old = None
    try: old = json.load(open(OUT, encoding="utf-8"))
    except Exception: pass
    stale = True
    if old:
        try: stale = datetime.now(timezone.utc) - datetime.fromisoformat(old["generated_utc"].replace("Z", "+00:00")) > timedelta(days=7)
        except Exception: stale = True
    changed = not old or key(old) != key(doc) or stale or "--force" in sys.argv
    if changed:
        with open(OUT, "w", encoding="utf-8") as fh: json.dump(doc, fh, ensure_ascii=False, indent=1); fh.write("\n")
    s = doc["summary"]
    print(f"æ TV status: {s['urls']} URLs · {s['ok']} ok · {s['failing']} fallan · {s['unknown']} sin saber · {'escrito' if changed else 'sin cambios'}")
    for r in rows:
        if r["ok"] is not True: print(f"  CH {r['ch']:>2} {r['field']:<6} {'FALLA' if r['ok'] is False else '¿?   '} {r['http'] or r.get('error','')}  {r['url']}")
    for m in missing: print(f"  CH {m['ch']:>2} sin {', '.join(m['missing'])}")
    for d in dups: print(f"  duplicado ({d['by']}): CH {d['chs']}  {d['value'][:80]}")

if __name__ == "__main__":
    main()
