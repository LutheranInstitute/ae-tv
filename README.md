# æ📺 · æ TV — tv.æl.app

**https://tv.æl.app** (`tv.xn--l-3fa.app`) · la parrilla completa de æ TV: 35 canales en `canales.json`, uno a la vez, `?ch=N` para enlazar un canal (CH 35 = 🌎 mundo · guía del Instituto).

Este repositorio es un **espejo** (mirror). La fuente sigue siendo el Space de Hugging Face
[CommandPrompt/ae](https://huggingface.co/spaces/CommandPrompt/ae) → https://commandprompt-ae.static.hf.space/tv.html.
Cambios a la parrilla se hacen allí primero; aquí se copian `tv.html` (servido también como `index.html`), `canales.json` y los recursos pequeños del mismo shell (`brand/`, `category-manager.html`, `tv-field.html`, `openai-channel.html`, `openai-sites/`, `zacapa/`). Los videos y binarios grandes no se copian: se sirven desde el Space por URL absoluta.

🦀 *molt*: edita `canales.json` y tienes tu propio æ TV al aire.

## Sincronización automática
Cada hora (minuto 17) y a mano (*Run workflow*), `.github/workflows/sync-from-hf.yml` ejecuta `scripts/sync_from_hf.py` (Python, solo biblioteca estándar): descarga `tv.html` y `canales.json` del Space, escribe `tv.html`, `index.html` y `canales.json`, y hace commit solo si algo cambió (*sync from HF CommandPrompt/ae*, por github-actions). Si el Space responde distinto de 200, el JSON no es válido o no trae canales, no toca nada. Un `embed`/`pagina`/`audio` relativo que no exista aquí se reescribe a `https://commandprompt-ae.static.hf.space/<ruta>`. Los demás recursos (`brand/`, `zacapa/`, etc.) siguen copiándose a mano.

## æQR · un badge por canal
**https://tv.æl.app/aeqr/** · muro de badges (`aeqr/index.html`) y hoja imprimible (`aeqr/print.html`). Cada canal tiene su æQR: escaneá con un teléfono, un prepago, una compu o una tele y sintonizás `https://tv.xn--l-3fa.app/?ch=N&aeqr=tv-chN`. El badge raíz (`aeqr/tv.svg`) abre toda la TV.

- Archivos: `aeqr/chN.svg`, `aeqr/chN.png`, `aeqr/chN.aeqr.json` (manifiesto `aeqr 0.1`: ubicación, capacidad *open* sin riesgo ni aprobación, autoridad de Yæl Méndez que no pasa a los forks, licencias, testigo sha256 del SVG).
- Invariante: el contexto se hereda, la autoridad no. Escanear abre, nunca actúa.
- La sincronización horaria solo escribe `tv.html`, `index.html` y `canales.json`; no toca `aeqr/`.
- **Si la parrilla del Space crece más allá de 35 canales (o cambian nombres), hay que regenerar los badges:** `pip install segno pillow zxing-cpp && python3 scripts/make_aeqr.py --verify` (lee `canales.json`, reescribe `aeqr/` y decodifica cada PNG, a tamaño completo y a 120 px, contra su URL exacta).

## Créditos
Yæl Méndez · #OpenSourceWare (#OSW) · CommandPrompt (CLI.LLC) · Instituto Luterano Latinoamericano (L://). Cada canal pertenece a su autor y fuente, enlazada en `canales.json` (`pagina`).

## Licencia
- Código: MIT.
- Contenido propio (textos, imágenes, parrilla): CC BY 4.0.
- Canales externos (radio, YouTube, sitios enlazados) conservan sus propias licencias.
