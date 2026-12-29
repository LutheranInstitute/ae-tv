# æ📺 · æ TV — tv.æl.app

**https://tv.æl.app** (`tv.xn--l-3fa.app`) · la parrilla completa de æ TV: 35 canales en `canales.json`, uno a la vez, `?ch=N` para enlazar un canal (CH 35 = 🌎 mundo · guía del Instituto).

Este repositorio es un **espejo** (mirror). La fuente sigue siendo el Space de Hugging Face
[CommandPrompt/ae](https://huggingface.co/spaces/CommandPrompt/ae) → https://commandprompt-ae.static.hf.space/tv.html.
Cambios a la parrilla se hacen allí primero; aquí se copian `tv.html` (servido también como `index.html`), `canales.json` y los recursos pequeños del mismo shell (`brand/`, `category-manager.html`, `tv-field.html`, `openai-channel.html`, `openai-sites/`, `zacapa/`). Los videos y binarios grandes no se copian: se sirven desde el Space por URL absoluta.

🦀 *molt*: edita `canales.json` y tienes tu propio æ TV al aire.

## Sincronización automática
Cada hora (minuto 17) y a mano (*Run workflow*), `.github/workflows/sync-from-hf.yml` ejecuta `scripts/sync_from_hf.py` (Python, solo biblioteca estándar): descarga `tv.html` y `canales.json` del Space, escribe `tv.html`, `index.html` y `canales.json`, y hace commit solo si algo cambió (*sync from HF CommandPrompt/ae*, por github-actions). Si el Space responde distinto de 200, el JSON no es válido o no trae canales, no toca nada. Un `embed`/`pagina`/`audio` relativo que no exista aquí se reescribe a `https://commandprompt-ae.static.hf.space/<ruta>`. Los demás recursos (`brand/`, `zacapa/`, etc.) siguen copiándose a mano.

## æQR · un badge por canal
**https://tv.æl.app/aeqr/** · muro de badges (`aeqr/index.html`) y hoja imprimible (`aeqr/print.html`). Cada canal tiene su æQR: escaneá con un teléfono, un prepago, una compu o una tele y sintonizás `https://tv.xn--l-3fa.app/?ch=N&aeqr=tv-chN`. El badge raíz (`aeqr/tv.svg`) abre toda la TV; `aeqr/discover.svg` abre la guía 🧭.

- Archivos: `aeqr/chN.svg`, `aeqr/chN.png`, `aeqr/chN.aeqr.json` (manifiesto `aeqr 0.1`: ubicación, capacidad *open* sin riesgo ni aprobación, autoridad de Yæl Méndez que no pasa a los forks, licencias, testigo sha256 del SVG).
- Invariante: el contexto se hereda, la autoridad no. Escanear abre, nunca actúa.
- La sincronización horaria solo escribe `tv.html`, `index.html` y `canales.json`; no toca `aeqr/`.
- **Si la parrilla del Space crece más allá de 35 canales (o cambian nombres), hay que regenerar los badges:** `pip install segno pillow zxing-cpp && python3 scripts/make_aeqr.py --verify` (lee `canales.json`, reescribe `aeqr/` y decodifica cada PNG, a tamaño completo y a 120 px, contra su URL exacta).

## 🧭 discover · la guía como campo
**https://tv.æl.app/discover/** · la parrilla como campo de descubrimiento: cada `grupo` de `canales.json` es un núcleo que brilla y cada canal orbita a su alrededor. Arrastrá para orbitar, tocá un núcleo para ver sus canales, tocá un canal para ver su tarjeta (qué es, su æQR) y **▶ Sintonizar** (`../?ch=N`). En una tele: ← → cambian de grupo, ↑ ↓ recorren los canales, Enter sintoniza, Esc/Atrás vuelve. *The guide as a discovery field — drag to orbit, tap a core, tune in.*

- Lee `../canales.json` en vivo, así sigue a la sincronización horaria sin tocar `tv.html`, `index.html` ni `canales.json`.
- Tres caminos: **WebGPU** (sprites instanciados aditivos, con chequeo de salud de la cola), **Canvas2D** (respaldo automático, o forzado con `?gfx=2d`) y una **lista HTML** sin JavaScript (también en ☰ LISTA). `?ch=N` o `?g=CINE` abren directo un canal o un grupo.
- Cero pedidos a otros orígenes (sin CDN, sin fuentes externas, sin servicios de QR). Movimiento reducido: sin auto-órbita ni animación.
- Enlaces compartibles: `?g=cine`, `?g=paegr`, `?g=simbolos`, `?g=openai-sites` (sin mayúsculas ni acentos) y `?ch=N`; la URL se actualiza al enfocar un grupo o canal. `?view=lista` / `?view=campo` fuerzan la vista.
- Filtro rápido: tecla `/` (o ⌕, o el buscador de LISTA) filtra por nombre, tema y grupo sin acentos; Esc limpia. En el campo atenúa lo que no coincide.
- Movimiento reducido (`prefers-reduced-motion`): arranca con el auto-orbit en pausa y en la LISTA.
- Estado de canales: `scripts/check_channels.py` (stdlib) prueba cada embed/pagina/audio una vez y escribe `discover/status.json`; el workflow diario `check-channels.yml` lo commitea solo si cambia (o cada 7 días). Puntos: verde en línea, gris sin saber (el host bloquea robots), rojo falla. Sin `status.json` no hay puntos. No toca `canales.json`.
- Archivos: `discover/index.html`, `discover/discover.css`, `discover/discover.js`; `python3 discover/build_list.py` regenera la lista sin JS desde `canales.json`. Badge `aeqr/discover.svg/png` (lo genera `scripts/make_aeqr.py`).
- Diseño adaptado de [aiPODCAST.me Discover](https://myaelmendez.github.io/aipodcast_me/discover.html) de Yæl Méndez (MYaelMendez/aipodcast_me), reescrito sin three.js.

## Créditos
Yæl Méndez · #OpenSourceWare (#OSW) · CommandPrompt (CLI.LLC) · Instituto Luterano Latinoamericano (L://). Cada canal pertenece a su autor y fuente, enlazada en `canales.json` (`pagina`).

## Licencia
- Código: MIT.
- Contenido propio (textos, imágenes, parrilla): CC BY 4.0.
- Canales externos (radio, YouTube, sitios enlazados) conservan sus propias licencias.
