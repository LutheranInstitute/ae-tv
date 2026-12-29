#!/usr/bin/env python3
"""æQR · badges para æ TV (LutheranInstitute/ae-tv).

Lee canales.json y escribe en aeqr/:
  chN.svg, chN.png, chN.aeqr.json   (N = 1..len(canales))
  tv.svg,  tv.png,  tv.aeqr.json    (badge raíz → toda la TV)
  index.html (muro de badges), print.html (hoja imprimible)

Requisitos: pip install segno pillow   (opcional para verificar: opencv-python-headless)
Uso: python3 scripts/make_aeqr.py [--verify]

Invariante: el contexto se hereda, la autoridad no. Escanear abre, nunca actúa.
Los archivos tv.html, index.html y canales.json de la raíz no se tocan.
"""
import hashlib, html, io, json, os, sys
import segno
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "aeqr")
BASE = "https://tv.xn--l-3fa.app/"
REPO = "LutheranInstitute/ae-tv"
PARENT = "aeqr://lutheraninstitute/ae-tv"
VERSION = "0.1.0"
INK, PAPER = "#111111", "#FBF7EC"
YEL, BLU, GRN = "#F5C400", "#1E5BD8", "#1E9E4A"   # 🟨🟦🟩 marco del Instituto


def url_for(n):
    if n == "discover":
        return f"{BASE}discover/"
    return BASE if n is None else f"{BASE}?ch={n}&aeqr=tv-ch{n}"


def key_for(n):
    return "tv" if n is None else ("discover" if n == "discover" else f"ch{n}")


def qr_matrix(data):
    q = segno.make(data, error="h", micro=False, boost_error=False)
    return [[bool(v) for v in row] for row in q.matrix], q.designator


def svg_badge(data, caption, name):
    m, _ = qr_matrix(data)
    n = len(m)
    qz = 4                          # quiet zone (módulos)
    pad = 2                         # margen del marco
    side = n + 2 * qz
    W = side + 2 * pad
    bar = 2
    cap_h = 9
    H = bar + pad + side + cap_h + pad
    d = []
    for y, row in enumerate(m):
        x = 0
        while x < n:
            if row[x]:
                s = x
                while x < n and row[x]:
                    x += 1
                d.append(f"M{pad+qz+s} {bar+pad+qz+y}h{x-s}v1h-{x-s}z")
            else:
                x += 1
    t3 = W / 3
    cap = html.escape(caption)
    nm = html.escape(name if len(name) <= 34 else name[:33] + "…")
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W*8}" height="{H*8}" '
        f'role="img" aria-label="{cap} · {nm}">'
        f'<title>{cap} · {nm}</title>'
        f'<rect width="{W}" height="{H}" rx="1.5" fill="{PAPER}"/>'
        f'<rect width="{t3:.3f}" height="{bar}" fill="{YEL}"/>'
        f'<rect x="{t3:.3f}" width="{t3:.3f}" height="{bar}" fill="{BLU}"/>'
        f'<rect x="{2*t3:.3f}" width="{t3:.3f}" height="{bar}" fill="{GRN}"/>'
        f'<rect x="{pad}" y="{bar+pad}" width="{side}" height="{side}" fill="#FFFFFF"/>'
        f'<path fill="{INK}" shape-rendering="crispEdges" d="{"".join(d)}"/>'
        f'<text x="{W/2}" y="{bar+pad+side+3.6}" text-anchor="middle" font-family="DejaVu Sans Mono,Menlo,monospace" '
        f'font-weight="700" font-size="3.2" fill="{INK}">{cap}</text>'
        f'<text x="{W/2}" y="{bar+pad+side+7.4}" text-anchor="middle" font-family="DejaVu Sans,Helvetica,Arial,sans-serif" '
        f'font-size="2.5" fill="{INK}">{nm}</text>'
        f'</svg>'
    )


def _font(size, mono=True):
    for f in (["/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"] if mono else []) + \
             ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]:
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def png_badge(data, caption, scale=4):
    m, _ = qr_matrix(data)
    n, qz, bar = len(m), 4, 6
    side = (n + 2 * qz) * scale
    cap_h = 18
    W, H = side, bar + side + cap_h
    im = Image.new("RGB", (W, H), PAPER)
    dr = ImageDraw.Draw(im)
    t3 = W // 3
    dr.rectangle([0, 0, t3, bar - 1], fill=YEL)
    dr.rectangle([t3, 0, 2 * t3, bar - 1], fill=BLU)
    dr.rectangle([2 * t3, 0, W, bar - 1], fill=GRN)
    dr.rectangle([0, bar, W - 1, bar + side - 1], fill="#FFFFFF")
    for y, row in enumerate(m):
        for x, v in enumerate(row):
            if v:
                x0, y0 = (x + qz) * scale, bar + (y + qz) * scale
                dr.rectangle([x0, y0, x0 + scale - 1, y0 + scale - 1], fill=INK)
    f = _font(11)
    tw = dr.textlength(caption, font=f)
    dr.text(((W - tw) / 2, bar + side + 2), caption, font=f, fill=INK)
    im = im.convert("P", palette=Image.ADAPTIVE, colors=8)
    b = io.BytesIO()
    im.save(b, "PNG", optimize=True)
    return b.getvalue()


def manifest(n, name, svg_bytes):
    key = key_for(n)
    return {
        "schema": "aeqr 0.1",
        "id": PARENT if n is None else f"{PARENT}/{key}",
        "kind": "tv" if n is None else ("guide" if n == "discover" else "channel"),
        "name": name,
        "version": VERSION,
        "parent": None if n is None else PARENT,
        "location": {
            "repo": f"https://github.com/{REPO}",
            "path": f"aeqr/{key}.svg",
            "render": url_for(n),
            "badge_png": f"{BASE}aeqr/{key}.png",
        },
        "capabilities": [{"name": "open", "target": url_for(n), "risk": "none", "approval": False}],
        "authority": {"principal": "Yael Méndez", "inherits_to_forks": False},
        "invariant": "context inherits, authority doesn't; scanning opens, never acts",
        "provenance": {"license": {"code": "MIT", "content": "CC BY 4.0"},
                       "source": "canales.json (mirror of HF Space CommandPrompt/ae)"},
        "witness": {"alg": "sha256", "of": f"aeqr/{key}.svg",
                    "digest": hashlib.sha256(svg_bytes).hexdigest()},
    }


PAGE_CSS = """
:root{--ink:#111;--paper:#FBF7EC;--y:#F5C400;--b:#1E5BD8;--g:#1E9E4A}
*{box-sizing:border-box}html,body{margin:0;background:var(--paper);color:var(--ink);
font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.bars{display:flex;height:8px}.bars i{flex:1}.bars i:nth-child(1){background:var(--y)}
.bars i:nth-child(2){background:var(--b)}.bars i:nth-child(3){background:var(--g)}
header,main,footer{max-width:540px;margin:0 auto;padding:16px}
h1{font:800 clamp(28px,8vw,44px)/1 ui-monospace,Menlo,monospace;letter-spacing:-.02em;margin:12px 0 6px;text-transform:uppercase}
p{margin:6px 0;line-height:1.4}.en{opacity:.75;font-size:.92em}
.root{display:flex;gap:14px;align-items:center;margin:14px 0;padding:12px;border:2px solid var(--ink);border-radius:10px}
.root img{width:132px;height:auto}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;list-style:none;padding:0;margin:14px 0}
.grid a{display:block;min-height:44px;padding:8px;border:2px solid var(--ink);border-radius:10px;
background:#fff;color:inherit;text-decoration:none;transition:transform .15s}
.grid a:hover,.grid a:focus-visible{transform:translateY(-2px);outline:3px solid var(--b);outline-offset:2px}
.grid img{width:100%;height:auto;display:block}
.grid b{display:block;font:700 13px/1.2 ui-monospace,Menlo,monospace;margin-top:6px}
.grid span{display:block;font-size:12px;line-height:1.25;margin-top:2px}
.btn{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:2px solid var(--ink);
border-radius:999px;background:var(--y);color:var(--ink);font-weight:700;text-decoration:none;margin:8px 8px 0 0}
footer{font-size:12px;opacity:.8}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
"""


def write_pages(chans):
    items = []
    for i, c in enumerate(chans, 1):
        nm = html.escape(f"{c.get('emoji','')} {c.get('nombre','')}".strip())
        items.append(
            f'<li><a href="{html.escape(url_for(i))}" aria-label="Canal {i}: {nm}">'
            f'<img src="ch{i}.svg" alt="æQR canal {i}" width="150" height="184" loading="lazy">'
            f'<b>æQR://tv/ch{i}</b><span>{nm}</span></a></li>')
    head = ('<!doctype html><html lang="es"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
            '<meta name="color-scheme" content="light">')
    idx = (head + f'<title>æQR · æ TV · {len(chans)} canales</title><style>{PAGE_CSS}</style></head><body>'
           '<div class="bars" aria-hidden="true"><i></i><i></i><i></i></div>'
           '<header><h1>æQR · æ TV</h1>'
           f'<p>Escaneá cualquier badge con tu teléfono, un teléfono prepago, tu compu o tu tele y sintonizás ese canal. Son {len(chans)} canales.</p>'
           '<p class="en">Scan any badge with a phone, burner phone, PC or smart TV to tune in. Scanning opens, never acts.</p>'
           '<a class="btn" href="print.html">Imprimir hoja · Print sheet</a>'
           '<a class="btn" href="../discover/" style="background:#fff">🧭 discover · guía</a>'
           f'<a class="btn" href="{BASE}" style="background:#fff">Abrir æ TV</a></header><main>'
           f'<div class="root"><img src="tv.svg" alt="æQR de toda la TV" width="132" height="162">'
           '<p><b>æQR://tv</b><br>Toda la parrilla de æ TV.<br><span class="en">The whole TV.</span></p></div>'
           f'<div class="root"><a href="../discover/"><img src="discover.svg" alt="æQR de la guía discover" width="132" height="162"></a>'
           '<p><b>æQR://tv/discover</b><br>🧭 La guía: cada grupo es un núcleo, cada canal orbita.<br><span class="en">The guide as a discovery field.</span></p></div>'
           f'<ul class="grid">{"".join(items)}</ul></main>'
           '<footer><p>El contexto se hereda, la autoridad no. Cada badge tiene su manifiesto <code>chN.aeqr.json</code> (aeqr 0.1).</p>'
           '<p>Yæl Méndez · #OpenSourceWare · Instituto Luterano Latinoamericano (L://) · código MIT · contenido CC BY 4.0</p></footer>'
           '</body></html>')
    cells = "".join(
        f'<figure><img src="ch{i}.svg" alt="æQR canal {i}"><figcaption>CH {i}</figcaption></figure>'
        for i in range(1, len(chans) + 1))
    prt = (head + '<title>æQR · æ TV · hoja imprimible</title><style>'
           '@page{size:auto;margin:10mm}body{margin:0;font-family:system-ui,sans-serif;background:#fff;color:#111}'
           'h1{font:800 18px ui-monospace,monospace;margin:0 0 6px}p{font-size:11px;margin:0 0 8px}'
           '.s{display:grid;grid-template-columns:repeat(5,1fr);gap:4mm}'
           'figure{margin:0;break-inside:avoid;text-align:center}img{width:100%;max-width:38mm;height:auto}'
           'figcaption{font:700 9px ui-monospace,monospace}.r{width:38mm}'
           '@media screen{body{padding:16px}}</style></head><body>'
           f'<h1>æQR · æ TV · tv.æl.app</h1><p>Recortá y pegá. Escaneá para sintonizar · Scan to tune in. '
           f'<a href="index.html">← muro de badges</a></p>'
           f'<figure class="r"><img src="tv.svg" alt="æQR toda la TV"><figcaption>æQR://tv</figcaption></figure>'
           f'<div class="s">{cells}</div></body></html>')
    open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(idx)
    open(os.path.join(OUT, "print.html"), "w", encoding="utf-8").write(prt)


def main():
    chans = json.load(open(os.path.join(ROOT, "canales.json"), encoding="utf-8"))["canales"]
    os.makedirs(OUT, exist_ok=True)
    jobs = [(None, "æ TV · tv.æl.app", "æQR://tv"), ("discover", "🧭 æ TV · discover", "æQR://tv/discover")] + \
           [(i, f"{c.get('emoji','')} {c.get('nombre','')}".strip(), f"æQR://tv/ch{i}") for i, c in enumerate(chans, 1)]
    for n, name, cap in jobs:
        key = key_for(n)
        svg = svg_badge(url_for(n), cap, name).encode("utf-8")
        open(os.path.join(OUT, f"{key}.svg"), "wb").write(svg)
        open(os.path.join(OUT, f"{key}.png"), "wb").write(png_badge(url_for(n), cap))
        json.dump(manifest(n, name, svg), open(os.path.join(OUT, f"{key}.aeqr.json"), "w", encoding="utf-8"),
                  ensure_ascii=False, indent=2)
    write_pages(chans)
    print(f"aeqr: {len(jobs)} badges ({len(chans)} canales + raíz + discover)")
    if "--verify" in sys.argv:
        sys.exit(verify(jobs))


def _decoders():
    """zxing-cpp (pip install zxing-cpp) first; OpenCV (pip install opencv-python-headless) as fallback."""
    ds = []
    try:
        import zxingcpp
        ds.append(("zxing", lambda im: next((r.text for r in zxingcpp.read_barcodes(im)), "")))
    except ImportError:
        pass
    try:
        import cv2, numpy as np
        dets = [cv2.QRCodeDetectorAruco(), cv2.QRCodeDetector()]
        def cv(im):
            a = cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR)
            for d in dets:
                t = d.detectAndDecode(a)[0]
                if t:
                    return t
            return ""
        ds.append(("opencv", cv))
    except ImportError:
        pass
    if not ds:
        sys.exit("verify: instalá zxing-cpp u opencv-python-headless")
    return ds


def verify(jobs):
    """Decode every PNG at full size and downscaled to 120 px wide; each must return its exact URL."""
    ds, bad = _decoders(), 0
    for n, _, _ in jobs:
        key = key_for(n)
        im = Image.open(os.path.join(OUT, f"{key}.png")).convert("RGB")
        w, h = im.size
        small = im.resize((120, round(h * 120 / w)), Image.LANCZOS)
        res = []
        for label, img in (("full", im), ("120px", small)):
            got = next((t for _, d in ds for t in [d(img)] if t), "")
            res.append(f"{label}={'ok' if got == url_for(n) else 'FAIL'}")
            bad += got != url_for(n)
        print(key, url_for(n), " ".join(res))
    print(f"decoders: {', '.join(l for l, _ in ds)} · fails: {bad}")
    return 1 if bad else 0

if __name__ == "__main__":
    main()
