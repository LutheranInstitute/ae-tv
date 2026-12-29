#!/usr/bin/env python3
"""Regenera la lista sin JavaScript de discover/index.html desde canales.json.
Uso: python3 discover/build_list.py   (solo biblioteca estándar)
Con JavaScript la página lee ../canales.json en vivo; esta lista es el respaldo plano."""
import html, json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
chans = json.load(open(os.path.join(HERE, "..", "canales.json"), encoding="utf-8"))["canales"]
groups = {}
for i, c in enumerate(chans, 1):
    groups.setdefault(c.get("grupo") or "OTROS", []).append((i, c))
out = []
for g, items in groups.items():
    out.append(f"<h2>{html.escape(g)} · {len(items)}</h2>\n<ul>")
    for i, c in items:
        nm = html.escape(f"{c.get('emoji', '')} {c.get('nombre', '')}".strip())
        q = html.escape(c.get("que", ""))
        out.append(f'<li><a href="../?ch={i}"><b>CH {i} · {nm}</b><span>{q}</span></a></li>')
    out.append("</ul>")
p = os.path.join(HERE, "index.html")
s = open(p, encoding="utf-8").read()
s = re.sub(r"<!--LIST-->.*?<!--/LIST-->", "<!--LIST-->\n" + "\n".join(out) + "\n <!--/LIST-->", s, flags=re.S)
open(p, "w", encoding="utf-8").write(s)
print(f"discover: {len(chans)} canales en {len(groups)} grupos")
