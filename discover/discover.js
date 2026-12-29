/* æ TV · discover — la guía como campo de descubrimiento.
   Each canales.json `grupo` is a glowing core; each channel orbits its core.
   Backends: WebGPU (instanced additive sprites) → Canvas2D fallback → plain HTML list (no JS).
   Geometry and look adapted from aiPODCAST.me Discover by Yæl Méndez (MYaelMendez/aipodcast_me, discover.html).
   Zero other-origin requests. MIT. */
(() => {
"use strict";
const $ = id => document.getElementById(id);
const PAL = ["#D4AF37","#00eaff","#ff4d8f","#00ff9d","#8c72ff","#ff9a4d","#67e8f9","#f0d487","#b6ff4d","#ff6b6b","#4da3ff","#e879f9"];
const BADGES = 35;            // aeqr/ch1.svg … ch35.svg exist (regenerate with scripts/make_aeqr.py when the lineup grows)
const R = 15;                 // field radius
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const Q = new URLSearchParams(location.search);
const html = document.documentElement;
const stage = $("stage"), gfx = $("gfx"), fx = $("fx"), fctx = fx.getContext("2d");
const panel = $("panel");
const VIEW = Q.get("view");   // ?view=lista | ?view=campo
/* fold: case- and accent-insensitive key (Æ→ae, Í→i …); slug: shareable ?g= value */
const fold = s => String(s == null ? "" : s).toLowerCase().replace(/æ/g, "ae").replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const slug = s => fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
let FQ = [];                  // active filter tokens (folded)
let ST = null;                // channel status from status.json (null → no dots)
const STC = {ok: "#00ff9d", unknown: "#8a8473", bad: "#ff4d4d"};

let G = [], CH = [];          // groups {name,color,rgb,chs[],ang,pos}; channels {n,grupo,emoji,nombre,que,g,k}
let W = 1, H = 1, DPR = 1;
let backend = null, renderer = null, gpuNote = "";
let auto = !RM, sel = -1, cur = -1;
const cam = { yaw: .5, pitch: .5, dist: 60, tgt: [0,0,0], ox: 0, oy: 0 };
const want = { yaw: .5, pitch: .5, dist: 60, tgt: [0,0,0], ox: 0, oy: 0 };
let fieldRot = 0, orbitT = 0, last = 0;
let P, V, VP;                 // matrices of the current frame
let scrNodes = [], scrCores = [];

/* ── math ─────────────────────────────────────────────── */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function persp(fovy, asp, n, f, ox, oy){const t=1/Math.tan(fovy/2);return new Float32Array([t/asp,0,0,0, 0,t,0,0, ox,-oy,f/(n-f),-1, 0,0,n*f/(n-f),0]);}
function sub(a,b){return[a[0]-b[0],a[1]-b[1],a[2]-b[2]];}
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function norm(a){const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];}
function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
function lookAt(e,c){const z=norm(sub(e,c)),x=norm(cross([0,1,0],z)),y=cross(z,x);
 return new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -dot(x,e),-dot(y,e),-dot(z,e),1]);}
function mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;}
function rotY(t){const c=Math.cos(t),s=Math.sin(t);return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]);}
function proj(p){const m=VP,x=p[0],y=p[1],z=p[2];
 const cx=m[0]*x+m[4]*y+m[8]*z+m[12], cy=m[1]*x+m[5]*y+m[9]*z+m[13], cw=m[3]*x+m[7]*y+m[11]*z+m[15];
 if(cw<=.1)return null;return{x:(cx/cw*.5+.5)*W,y:(.5-cy/cw*.5)*H,w:cw,s:P[5]*H/2/cw};}
function hex2rgb(h){const n=parseInt(h.slice(1),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];}
const lerpA=(a,b,k)=>{let d=((b-a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;return a+d*k;};

/* ── data ─────────────────────────────────────────────── */
async function load(){
 const r = await fetch("../canales.json", {cache:"no-cache"});
 if(!r.ok) throw new Error("canales.json " + r.status);
 const d = await r.json(), list = Array.isArray(d) ? d : (d.canales || []);
 if(!list.length) throw new Error("canales.json sin canales");
 const idx = {};
 list.forEach((c, i) => {
  const name = (c.grupo || "OTROS").trim();
  if(!(name in idx)){ idx[name] = G.length; G.push({name, chs: []}); }
  const g = idx[name];
  CH.push({n: i+1, grupo: name, emoji: c.emoji || "•", nombre: c.nombre || ("Canal " + (i+1)), que: c.que || "", g, k: G[g].chs.length, m: true, st: null,
   hay: fold(`${c.nombre || ""} ${c.que || ""} ${name}`)});
  G[g].chs.push(i);
 });
 G.forEach((g, i) => {
  g.m = true; g.color = PAL[i % PAL.length]; g.rgb = hex2rgb(g.color);
  g.ang = i / G.length * Math.PI * 2 - Math.PI/2;
  g.pos = [Math.cos(g.ang)*R, 0, Math.sin(g.ang)*R];
 });
}
async function fetchStatus(){
 try{ const r = await fetch("status.json", {cache: "no-cache"}); if(!r.ok) return null; return await r.json(); }
 catch(e){ return null; }
}
function applyStatus(d){
 if(!d || !Array.isArray(d.channels)) return;
 const by = {}; d.channels.forEach(e => { (by[e.ch] = by[e.ch] || []).push(e); });
 CH.forEach(c => { const es = by[c.n] || [];
  const bad = es.filter(e => e.ok === false);
  c.st = !es.length ? "unknown" : bad.length ? "bad" : es.some(e => e.ok === true) ? "ok" : "unknown";
  c.stNote = bad.map(e => `${e.field || "url"} ${e.http ? "HTTP " + e.http : (e.error || "sin respuesta")}`).join(" · "); });
 let when = "";
 try{ when = new Date(d.generated_utc).toLocaleString("es", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}); }catch(e){}
 ST = {when};
}
function stTitle(c){
 if(!ST || !c.st) return "";
 const w = c.st === "ok" ? "en línea" : c.st === "bad" ? "falla" + (c.stNote ? " (" + c.stNote + ")" : "") : "sin verificar";
 return w + (ST.when ? " · última verificación " + ST.when : "");
}
const stDot = c => ST && c.st ? `<i class="st st-${c.st}" title="${esc(stTitle(c))}" aria-label="${esc(stTitle(c))}"></i>` : "";

function nodePos(c){
 const g = G[c.g], n = g.chs.length, a = c.k / n * Math.PI*2 + orbitT * (.18 + .03*(c.g%3)) + c.g;
 const r = 2.5 + (n > 6 ? (c.k%2)*.7 : 0);
 return [g.pos[0] + Math.cos(a)*r, Math.sin(a*2 + c.g)*.55, g.pos[2] + Math.sin(a)*r];
}

/* ── sprite list (shared by both backends) ───────────── */
function buildSprites(t){
 const out = [];
 const push = (p, s, rgb, a) => out.push(p[0],p[1],p[2],s, rgb[0],rgb[1],rgb[2],a);
 G.forEach((g, i) => {
  const on = i === sel, pulse = RM ? 0 : Math.sin(t*2 + i)*.12, sc = on ? 1.45 : 1, dm = g.m ? 1 : .18;
  push(g.pos, 3.4*sc, g.rgb, (.42 + pulse*.5)*dm);
  push(g.pos, 1.25*sc, g.rgb, dm);
  push(g.pos, .5*sc, [1,1,1], .9*dm);
  const rr = 1.9*sc, ra = RM ? 0 : t*.35 + i;
  for(let k = 0; k < 40; k++){ const a = k/40*Math.PI*2 + ra;
   push([g.pos[0]+Math.cos(a)*rr, Math.sin(a*3+ra)*.12, g.pos[2]+Math.sin(a)*rr], .16, g.rgb, (on ? .9 : .45)*dm); }
 });
 CH.forEach((c, j) => {
  const g = G[c.g], p = nodePos(c), on = j === cur, inSel = c.g === sel, dm = c.m ? 1 : .12, hit = FQ.length && c.m;
  push(p, (on ? 2.1 : 1.0)*(c.m ? (hit ? 1.35 : 1) : .7), g.rgb, (on ? .95 : (inSel || hit ? .75 : .5))*dm);
  push(p, .3, [1,1,1], (on ? 1 : .6)*dm);
 });
 return new Float32Array(out);
}
function buildField(count){
 const rand = mulberry32(1517), a = new Float32Array(count*8);
 for(let i = 0; i < count; i++){
  const t = rand()*Math.PI*2, r = R + (rand()-.5)*9, y = (rand()-.5)*6*(1-Math.abs(rand()-.5));
  const gi = Math.round((t - (-Math.PI/2)) / (Math.PI*2) * G.length + G.length*4) % G.length;
  const rgb = G[gi].rgb, dim = .22 + rand()*.55;
  a.set([Math.cos(t)*r, y, Math.sin(t)*r, .09, rgb[0], rgb[1], rgb[2], dim], i*8);
 }
 return a;
}

/* ── WebGPU backend ───────────────────────────────────── */
const WGSL = `
struct U { view: mat4x4f, proj: mat4x4f, model: mat4x4f, px: vec4f };
@group(0) @binding(0) var<uniform> u: U;
struct VO { @builtin(position) p: vec4f, @location(0) uv: vec2f, @location(1) c: vec3f };
@vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) ps: vec4f, @location(1) col: vec4f) -> VO {
  var q = array<vec2f,6>(vec2f(-1.,-1.),vec2f(1.,-1.),vec2f(-1.,1.),vec2f(-1.,1.),vec2f(1.,-1.),vec2f(1.,1.));
  let k = q[vi];
  var v = u.view * u.model * vec4f(ps.xyz, 1.0);
  let s = max(ps.w, u.px.x * -v.z);
  let fog = clamp(1.0 - (-v.z - 30.0) / 120.0, 0.3, 1.0);
  var o: VO;
  o.p = u.proj * vec4f(v.xy + k * s, v.z, 1.0);
  o.uv = k;
  o.c = col.rgb * col.a * fog;
  return o;
}
@fragment fn fs(i: VO) -> @location(0) vec4f {
  let d = dot(i.uv, i.uv);
  if (d > 1.0) { discard; }
  let g = exp(-d * 4.0) - 0.018;
  return vec4f(i.c * g, g);
}`;
async function initGPU(){
 if(!navigator.gpu) throw new Error("no navigator.gpu");
 const adapter = await navigator.gpu.requestAdapter();
 if(!adapter) throw new Error("no adapter");
 const device = await adapter.requestDevice();
 const ctx = gfx.getContext("webgpu");
 if(!ctx) throw new Error("no webgpu context");
 const format = navigator.gpu.getPreferredCanvasFormat();
 ctx.configure({device, format, alphaMode: "opaque"});
 // health check: some drivers hand out a device whose queue never completes; prove one clear pass finishes
 const healthy = await Promise.race([(async () => {
  const e = device.createCommandEncoder();
  e.beginRenderPass({colorAttachments: [{view: ctx.getCurrentTexture().createView(), clearValue: {r: .0196, g: .0196, b: .0196, a: 1}, loadOp: "clear", storeOp: "store"}]}).end();
  device.queue.submit([e.finish()]); await device.queue.onSubmittedWorkDone(); return true; })().catch(() => false),
  new Promise(r => setTimeout(() => r(false), 2000))]);
 if(!healthy){ try{ device.destroy(); }catch(e){} throw new Error("queue did not complete"); }
 const mod = device.createShaderModule({code: WGSL});
 const info = mod.getCompilationInfo ? await mod.getCompilationInfo() : {messages: []};
 if(info.messages.some(m => m.type === "error")) throw new Error("wgsl: " + info.messages.map(m => m.message).join("; "));
 const add = {srcFactor: "one", dstFactor: "one", operation: "add"};
 const pipe = device.createRenderPipeline({layout: "auto",
  vertex: {module: mod, entryPoint: "vs", buffers: [{arrayStride: 32, stepMode: "instance",
   attributes: [{shaderLocation: 0, offset: 0, format: "float32x4"}, {shaderLocation: 1, offset: 16, format: "float32x4"}]}]},
  fragment: {module: mod, entryPoint: "fs", targets: [{format, blend: {color: add, alpha: add}}]},
  primitive: {topology: "triangle-list"}});
 const field = buildField(Q.has("lite") ? 12000 : 40000);
 const fbuf = device.createBuffer({size: field.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST});
 device.queue.writeBuffer(fbuf, 0, field);
 const mkU = () => { const b = device.createBuffer({size: 208, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST});
  return {b, bg: device.createBindGroup({layout: pipe.getBindGroupLayout(0), entries: [{binding: 0, resource: {buffer: b}}]})}; };
 const uF = mkU(), uS = mkU();
 let sbuf = null, scap = 0;
 device.lost.then(i => { if(backend === "webgpu" && i.reason !== "destroyed"){ console.warn("WebGPU lost:", i.message); switchTo2D(); } });
 const ident = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
 return {
  name: "webgpu",
  resize(){ gfx.width = Math.max(1, Math.round(W*DPR)); gfx.height = Math.max(1, Math.round(H*DPR)); },
  draw(spr){
   if(spr.byteLength > scap){ if(sbuf) sbuf.destroy(); scap = Math.max(spr.byteLength*2, 4096);
    sbuf = device.createBuffer({size: scap, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST}); }
   device.queue.writeBuffer(sbuf, 0, spr);
   const px = 1.6 * 2 / (H * P[5]);
   const u = new Float32Array(52); u.set(V, 0); u.set(P, 16);
   u.set(rotY(fieldRot), 32); u[48] = px; device.queue.writeBuffer(uF.b, 0, u);
   u.set(ident, 32); device.queue.writeBuffer(uS.b, 0, u);
   const enc = device.createCommandEncoder();
   const pass = enc.beginRenderPass({colorAttachments: [{view: ctx.getCurrentTexture().createView(),
    clearValue: {r: .0196, g: .0196, b: .0196, a: 1}, loadOp: "clear", storeOp: "store"}]});
   pass.setPipeline(pipe);
   pass.setBindGroup(0, uF.bg); pass.setVertexBuffer(0, fbuf); pass.draw(6, field.length/8);
   pass.setBindGroup(0, uS.bg); pass.setVertexBuffer(0, sbuf); pass.draw(6, spr.length/8);
   pass.end(); device.queue.submit([enc.finish()]);
  },
  destroy(){ try{ device.destroy(); }catch(e){} }
 };
}

/* ── Canvas2D backend ─────────────────────────────────── */
function init2D(target){
 const ctx = target.getContext("2d", {alpha: false});
 if(!ctx) throw new Error("no 2d context");
 const field = buildField(Q.has("lite") ? 1200 : 2600);
 const glow = {};
 const sprite = (rgb) => { const k = rgb.join(); if(glow[k]) return glow[k];
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
  const gr = g.createRadialGradient(32,32,0,32,32,32), col = a => `rgba(${rgb.map(v=>Math.round(v*255)).join(",")},${a})`;
  gr.addColorStop(0, col(1)); gr.addColorStop(.25, col(.55)); gr.addColorStop(.6, col(.12)); gr.addColorStop(1, col(0));
  g.fillStyle = gr; g.fillRect(0,0,64,64); return glow[k] = c; };
 return {
  name: "canvas2d",
  resize(){ target.width = Math.max(1, Math.round(W*DPR)); target.height = Math.max(1, Math.round(H*DPR)); },
  draw(spr){
   ctx.setTransform(DPR,0,0,DPR,0,0); ctx.globalCompositeOperation = "source-over";
   ctx.fillStyle = "#050505"; ctx.fillRect(0,0,W,H);
   ctx.globalCompositeOperation = "lighter";
   const c = Math.cos(fieldRot), s = Math.sin(fieldRot);
   for(let i = 0; i < field.length; i += 8){
    const x = field[i], z = field[i+2], p = proj([c*x + s*z, field[i+1], -s*x + c*z]); if(!p) continue;
    const f = Math.max(.3, Math.min(1, 1 - (p.w - 30)/120)) * field[i+7];
    ctx.fillStyle = `rgba(${field[i+4]*255|0},${field[i+5]*255|0},${field[i+6]*255|0},${f})`;
    ctx.fillRect(p.x, p.y, 1.6, 1.6);
   }
   for(let i = 0; i < spr.length; i += 8){
    const p = proj([spr[i], spr[i+1], spr[i+2]]); if(!p) continue;
    const r = Math.max(1, spr[i+3]*p.s), f = Math.max(.3, Math.min(1, 1 - (p.w - 30)/120));
    ctx.globalAlpha = Math.min(1, spr[i+7]*f);
    ctx.drawImage(sprite([spr[i+4], spr[i+5], spr[i+6]]), p.x - r, p.y - r, r*2, r*2);
   }
   ctx.globalAlpha = 1;
  },
  destroy(){}
 };
}
function switchTo2D(){
 if(renderer) renderer.destroy();
 const fresh = document.createElement("canvas"); fresh.id = "gfx"; document.getElementById("gfx").replaceWith(fresh);
 renderer = init2D(fresh); backend = "canvas2d"; renderer.resize(); setMode();
}
function setMode(){
 const l = backend === "webgpu" ? "GPU://WEBGPU" : "CANVAS://2D";
 $("mode").textContent = l; $("bootmode").textContent = l; html.dataset.backend = backend;
}

/* ── labels (overlay, both backends) ─────────────────── */
function drawLabels(){
 fctx.setTransform(DPR,0,0,DPR,0,0); fctx.clearRect(0,0,W,H);
 fctx.textAlign = "center"; fctx.textBaseline = "middle";
 scrNodes = []; scrCores = [];
 G.forEach((g, i) => {
  const p = proj(g.pos); scrCores[i] = p; if(!p) return;
  const lp = proj([g.pos[0], 3.1*(i === sel ? 1.3 : 1), g.pos[2]]); if(!lp) return;
  const fs = Math.max(10, Math.min(15, p.s*.6)), txt = `${g.name} · ${g.chs.length}`;
  fctx.font = `700 ${fs}px ui-monospace,Menlo,Consolas,monospace`;
  const w = fctx.measureText(txt).width + 16, h = fs + 12;
  const x = W > w + 12 ? Math.max(w/2 + 6, Math.min(W - w/2 - 6, lp.x)) : W/2;   // keep edge labels (ESTÁNDARES, CINE …) on screen in portrait
  fctx.globalAlpha = g.m ? 1 : .35;
  fctx.fillStyle = "rgba(5,5,5,.82)"; fctx.strokeStyle = g.color; fctx.lineWidth = i === sel ? 2 : 1;
  fctx.beginPath(); fctx.rect(x - w/2, lp.y - h/2, w, h); fctx.fill(); fctx.stroke();
  fctx.fillStyle = i === sel ? g.color : "#f2f0e8"; fctx.fillText(txt, x, lp.y + 1);
  fctx.globalAlpha = 1;
 });
 CH.forEach((c, j) => {
  const p = proj(nodePos(c)); scrNodes[j] = p; if(!p) return;
  const fs = Math.max(11, Math.min(30, p.s*.95));
  fctx.font = `${fs}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  fctx.globalAlpha = !c.m ? .15 : (c.g === sel || sel < 0 || FQ.length ? 1 : .55);
  fctx.fillText(c.emoji, p.x, p.y);
  if(ST && c.st){ fctx.fillStyle = STC[c.st]; fctx.beginPath(); fctx.arc(p.x + fs*.55, p.y - fs*.45, Math.max(2.5, fs*.12), 0, Math.PI*2); fctx.fill(); }
  fctx.globalAlpha = 1;
  if((c.g === sel && c.m) || j === cur || (FQ.length && c.m)){
   const t0 = (j === cur ? "▶ " : "") + c.nombre, t = t0.length > 26 ? t0.slice(0, 25) + "…" : t0, f2 = Math.max(10, Math.min(13, p.s*.42));
   fctx.font = `${j === cur ? 700 : 400} ${f2}px ui-monospace,Menlo,Consolas,monospace`;
   const w = fctx.measureText(t).width;
   const x = W > w + 16 ? Math.max(w/2 + 8, Math.min(W - w/2 - 8, p.x)) : W/2;
   fctx.fillStyle = "rgba(5,5,5,.7)"; fctx.fillRect(x - w/2 - 4, p.y + fs*.62, w + 8, f2 + 6);
   fctx.fillStyle = j === cur ? "#00ff9d" : "#e8e6df";
   fctx.fillText(t, x, p.y + fs*.62 + f2/2 + 3);
  }
 });
}

/* ── camera & loop ───────────────────────────────────── */
function portrait(){ return H > W*1.05; }
function sideSheet(){ return matchMedia("(orientation:landscape) and (min-width:760px)").matches; }
function fov(){ return (portrait() ? 64 : 50) * Math.PI/180; }
function homeDist(){ const hf = 2*Math.atan(Math.tan(fov()/2)*W/H); return Math.max(30, Math.min(110, (R+7)/Math.tan(hf/2))); }
function setHome(){ want.yaw = .5; want.pitch = portrait() ? .95 : .52; want.dist = homeDist(); want.tgt = [0,0,0]; }
function setOffsets(){
 const open = panel.classList.contains("on");
 want.ox = open && sideSheet() ? .32 : 0;
 want.oy = open && !sideSheet() ? .45 : 0;
}
function frame(ms){
 const dt = last ? Math.min(.1, (ms - last)/1000) : 1/60; last = ms; const t = ms/1000;
 if(!RM){ fieldRot += dt*.035; orbitT += dt; }
 if(auto && !drag) want.yaw += dt*.09;
 const k = RM ? 1 : 1 - Math.exp(-dt*4);
 cam.yaw = lerpA(cam.yaw, want.yaw, k); cam.pitch += (want.pitch - cam.pitch)*k; cam.dist += (want.dist - cam.dist)*k;
 for(let i = 0; i < 3; i++) cam.tgt[i] += (want.tgt[i] - cam.tgt[i])*k;
 cam.ox += (want.ox - cam.ox)*k; cam.oy += (want.oy - cam.oy)*k;
 const cp = Math.cos(cam.pitch), e = [cam.tgt[0] + cam.dist*cp*Math.cos(cam.yaw), cam.tgt[1] + cam.dist*Math.sin(cam.pitch), cam.tgt[2] + cam.dist*cp*Math.sin(cam.yaw)];
 P = persp(fov(), W/H, .5, 400, cam.ox, cam.oy); V = lookAt(e, cam.tgt); VP = mul(P, V);
 try{ renderer.draw(buildSprites(t)); }
 catch(err){ if(backend === "webgpu"){ console.warn("WebGPU draw failed, Canvas2D:", err); switchTo2D(); } else throw err; }
 drawLabels();
 if(!html.classList.contains("showlist")) requestAnimationFrame(frame); else looping = false;
}
let looping = false;
function loop(){ if(!looping){ looping = true; last = 0; requestAnimationFrame(frame); } }
function resize(){
 W = Math.max(1, stage.clientWidth || innerWidth); H = Math.max(1, stage.clientHeight || innerHeight);
 DPR = Math.min(devicePixelRatio || 1, 2);
 fx.width = Math.round(W*DPR); fx.height = Math.round(H*DPR);
 if(renderer) renderer.resize();
 if(sel < 0) setHome(); else want.dist = focusDist();
 setOffsets();
}
function focusDist(){ return portrait() ? 20 : 13; }

/* ── selection & panel ───────────────────────────────── */
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function setURL(k, v){
 try{ const u = new URL(location.href); u.searchParams.delete("g"); u.searchParams.delete("ch");
  if(k) u.searchParams.set(k, v); history.replaceState(null, "", u.pathname + u.search + u.hash); }catch(e){}
}
function aimAt(g){ want.tgt = G[g].pos.slice(); want.yaw = G[g].ang; want.pitch = portrait() ? .55 : .42; want.dist = focusDist(); }
function focusGroup(i, kb){
 if(!G.length) return;
 sel = ((i % G.length) + G.length) % G.length; cur = -1; aimAt(sel);
 const g = G[sel];
 panel.innerHTML = `<div class="k">GRUPO//${String(sel+1).padStart(2,"0")} · ${g.chs.length} ${g.chs.length === 1 ? "canal" : "canales"}</div>
  <h2 style="color:${g.color}">${esc(g.name)}</h2>
  <p class="en">Elegí un canal · pick a channel</p>
  <ul class="chlist">${g.chs.map(j => `<li${CH[j].m ? "" : ' class="nomatch"'}><button type="button" data-ch="${j}"><span class="n">CH ${CH[j].n}</span><span>${esc(CH[j].emoji)} ${esc(CH[j].nombre)}</span>${stDot(CH[j])}</button></li>`).join("")}</ul>`;
 panel.querySelectorAll("button[data-ch]").forEach(b => b.onclick = () => openChannel(+b.dataset.ch, true));
 panel.classList.add("on"); setOffsets(); syncChips(); setURL("g", slug(g.name));
 if(kb){ const b = panel.querySelector("button[data-ch]"); if(b && document.activeElement !== stage) b.focus({preventScroll: true}); }
}
function openChannel(j, focusTune){
 const c = CH[j]; if(!c) return;
 cur = j; sel = c.g; aimAt(sel);
 const badge = c.n <= BADGES ? `<img src="../aeqr/ch${c.n}.svg" width="96" height="118" alt="æQR del canal ${c.n}">` : "";
 panel.innerHTML = `<button type="button" class="btn" id="pBack">← ${esc(c.grupo)}</button>
  <div class="k" style="margin-top:10px">CH ${c.n} · ${esc(c.grupo)}</div>
  <h2>${esc(c.emoji)} ${esc(c.nombre)}</h2>
  <div class="card">${badge}<div class="meta"><p class="que">${esc(c.que)}</p><p class="en">Tune in on æ TV · ?ch=${c.n}</p>${ST && c.st ? `<p class="en stl">${stDot(c)} ${esc(stTitle(c))}</p>` : ""}</div></div>
  <div class="acts"><a class="tune" id="pTune" href="../?ch=${c.n}">▶ Sintonizar</a></div>`;
 $("pBack").onclick = () => focusGroup(sel, true);
 panel.classList.add("on"); setOffsets(); syncChips(); setURL("ch", c.n);
 if(focusTune) $("pTune").focus({preventScroll: true});
}
function resetView(){ sel = -1; cur = -1; panel.classList.remove("on"); panel.innerHTML = ""; setHome(); setOffsets(); syncChips(); setURL(); }
function syncChips(){ document.querySelectorAll(".chip").forEach((b, i) => b.setAttribute("aria-pressed", String(i === sel))); }
function buildLegend(){
 const el = $("legend"); el.innerHTML = "";
 G.forEach((g, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.setAttribute("aria-pressed", "false");
  b.innerHTML = `<i style="background:${g.color};color:${g.color}"></i>${esc(g.name)}`; b.onclick = () => focusGroup(i, false); el.appendChild(b); });
}
function buildList(){
 const box = document.querySelector("#lista"); if(!box) return;
 const parts = G.map((g, i) => `<section data-g="${i}"><h2>${esc(g.name)} · ${g.chs.length}</h2><ul>${g.chs.map(j => { const c = CH[j];
  return `<li data-ch="${j}"><a href="../?ch=${c.n}"><b>CH ${c.n} · ${esc(c.emoji)} ${esc(c.nombre)} ${stDot(c)}</b><span>${esc(c.que)}</span></a></li>`; }).join("")}</ul></section>`).join("")
  + `<p id="lnone" hidden>Ningún canal coincide · no matching channel</p>`;
 const start = box.innerHTML.indexOf("<!--LIST-->"), end = box.innerHTML.indexOf("<!--/LIST-->");
 if(start >= 0 && end > start) box.innerHTML = box.innerHTML.slice(0, start) + "<!--LIST-->" + parts + box.innerHTML.slice(end);
 wireListButtons();
}
function wireListButtons(){ const b = $("bField"); if(b){ b.hidden = false; b.onclick = () => showList(false); } const lf = $("lfind"); if(lf) lf.hidden = false; filterList(); }
function showList(on, quiet){ html.classList.toggle("showlist", on); if(on){ window.scrollTo(0,0); const b = $("bField"); if(b && !quiet) b.focus({preventScroll:true}); } else { resize(); loop(); stage.focus({preventScroll:true}); } }

/* ── quick filter: / (field) or the LISTA search box; Esc clears ── */
function applyFilter(q){
 FQ = fold(q).split(/\s+/).filter(Boolean);
 CH.forEach(c => { c.m = !FQ.length || FQ.every(t => c.hay.includes(t)); });
 G.forEach(g => { g.m = g.chs.some(j => CH[j].m); });
 const n = CH.filter(c => c.m).length, txt = FQ.length ? `${n}/${CH.length}` : "";
 ["q", "ql"].forEach(id => { const el = $(id); if(el && el.value !== q) el.value = q; });
 ["qn", "qln"].forEach(id => { const el = $(id); if(el) el.textContent = txt; });
 $("find").hidden = !FQ.length && document.activeElement !== $("q");
 if(panel.classList.contains("on") && cur < 0 && sel >= 0) panel.querySelectorAll(".chlist li").forEach(li => { const j = +li.querySelector("button").dataset.ch; li.classList.toggle("nomatch", !CH[j].m); });
 filterList();
}
function filterList(){
 document.querySelectorAll("#lista li[data-ch]").forEach(li => { li.hidden = !CH[+li.dataset.ch].m; });
 document.querySelectorAll("#lista section[data-g]").forEach(s => { s.hidden = !G[+s.dataset.g].m; });
 const none = $("lnone"); if(none) none.hidden = !FQ.length || G.some(g => g.m);
}
function openFind(){ const f = $("find"); f.hidden = false; const q = $("q"); q.focus({preventScroll: true}); q.select(); }
function clearFind(){ applyFilter(""); $("find").hidden = true; }
function firstMatch(){ return CH.findIndex(c => c.m); }

/* ── input ───────────────────────────────────────────── */
let drag = null; const ptrs = new Map(); let pinch0 = 0, dist0 = 0;
stage.addEventListener("pointerdown", e => {
 stage.setPointerCapture && stage.setPointerCapture(e.pointerId);
 ptrs.set(e.pointerId, [e.clientX, e.clientY]);
 if(ptrs.size === 1) drag = {x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0};
 else if(ptrs.size === 2){ const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0]-b[0], a[1]-b[1]); dist0 = want.dist; }
});
stage.addEventListener("pointermove", e => {
 if(!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
 if(ptrs.size === 2){ const [a, b] = [...ptrs.values()], d = Math.hypot(a[0]-b[0], a[1]-b[1]);
  if(pinch0 > 0){ want.dist = cam.dist = Math.max(8, Math.min(110, dist0 * pinch0 / d)); } if(drag) drag.moved = 99; return; }
 if(!drag) return;
 const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
 drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy));
 if(drag.moved > 6){
  want.yaw = cam.yaw = cam.yaw - dx*.006;
  want.pitch = cam.pitch = Math.max(.08, Math.min(1.4, cam.pitch + dy*.005));
 }
});
const endPtr = e => {
 ptrs.delete(e.pointerId);
 if(drag && ptrs.size === 0){ const m = drag.moved; drag = null; if(m <= 6 && e.type === "pointerup") pick(e.clientX, e.clientY); }
 if(ptrs.size < 2) pinch0 = 0;
};
stage.addEventListener("pointerup", endPtr); stage.addEventListener("pointercancel", endPtr);
stage.addEventListener("wheel", e => { e.preventDefault(); want.dist = Math.max(8, Math.min(110, want.dist * Math.exp(e.deltaY*.001))); }, {passive: false});
function pick(x, y){
 const r = stage.getBoundingClientRect(); x -= r.left; y -= r.top;
 let best = null, bd = 1e9;
 scrNodes.forEach((p, j) => { if(!p) return; const d = Math.hypot(p.x - x, p.y - y), lim = Math.max(24, p.s*1.1);
  if(d < lim && d/lim < bd){ bd = d/lim; best = {type: "node", j}; } });
 scrCores.forEach((p, i) => { if(!p) return; const d = Math.hypot(p.x - x, p.y - y), lim = Math.max(28, p.s*2.2);
  const pen = i === sel ? .9 : .15;   // inside the open cluster, channels win over their own core
  if(d < lim && d/lim + pen < bd){ bd = d/lim + pen; best = {type: "core", i}; } });
 if(!best) return;
 if(best.type === "node") openChannel(best.j, false); else focusGroup(best.i, false);
}
document.addEventListener("keydown", e => {
 if(e.altKey || e.ctrlKey || e.metaKey) return;
 const ae = document.activeElement, inQ = ae && (ae.id === "q" || ae.id === "ql");
 if(inQ){
  if(e.key === "Escape"){ e.preventDefault();
   if(ae.value){ applyFilter(""); } else if(ae.id === "q"){ clearFind(); stage.focus({preventScroll: true}); } else ae.blur(); }
  else if(e.key === "Enter" && ae.id === "q"){ e.preventDefault(); const j = firstMatch(); if(j >= 0) openChannel(j, true); }
  else if(e.key === "ArrowDown" && ae.id === "q"){ e.preventDefault(); const j = firstMatch(); if(j >= 0) openChannel(j, true); }
  return;
 }
 if(e.key === "/" && G.length){ e.preventDefault(); if(html.classList.contains("showlist")){ const ql = $("ql"); if(ql){ ql.focus(); ql.select(); } } else openFind(); return; }
 const back = e.key === "Escape" || e.key === "GoBack" || e.keyCode === 10009 || e.keyCode === 461 ||
  (e.key === "Backspace" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName));
 if(html.classList.contains("showlist")){ if(back){ e.preventDefault(); showList(false); } return; }
 if(!G.length) return;
 const onCtl = document.activeElement && document.activeElement !== stage && /BUTTON|A/.test(document.activeElement.tagName);
 const k = e.key;
 if(k === "ArrowRight" || k === "ArrowLeft"){ e.preventDefault(); focusGroup(sel < 0 ? (k === "ArrowRight" ? 0 : G.length-1) : sel + (k === "ArrowRight" ? 1 : -1), false); stage.focus({preventScroll:true}); return; }
 if(k === "ArrowDown" || k === "ArrowUp"){
  e.preventDefault();
  if(sel < 0){ focusGroup(0, false); stage.focus({preventScroll:true}); return; }
  const list = G[sel].chs, pos = cur >= 0 ? list.indexOf(cur) : -1;
  if(k === "ArrowDown") openChannel(list[Math.min(list.length-1, pos+1)], true);
  else if(pos <= 0){ focusGroup(sel, false); stage.focus({preventScroll:true}); }
  else openChannel(list[pos-1], true);
  return;
 }
 if((k === "Enter" || k === " ") && !onCtl){
  e.preventDefault();
  if(cur >= 0) location.href = "../?ch=" + CH[cur].n;
  else if(sel >= 0) openChannel(G[sel].chs[0], true);
  else focusGroup(0, false);
  return;
 }
 if(back){ e.preventDefault(); if(cur >= 0){ focusGroup(sel, false); stage.focus({preventScroll:true}); } else if(sel >= 0) resetView(); else if(FQ.length || !$("find").hidden) clearFind(); return; }
 if(onCtl) return;
 if(k === "o") $("bOrbit").click(); else if(k === "n") $("bNext").click(); else if(k === "r") $("bReset").click(); else if(k === "l") $("bList").click();
});
$("bOrbit").onclick = e => { auto = !auto; e.currentTarget.setAttribute("aria-pressed", String(auto)); };
$("bNext").onclick = () => focusGroup(sel + 1, false);
$("bReset").onclick = () => resetView();
$("bList").onclick = () => showList(true);
$("bFind").onclick = () => { if($("find").hidden) openFind(); else clearFind(); };
document.addEventListener("input", e => { const t = e.target; if(t && (t.id === "q" || t.id === "ql")) applyFilter(t.value); });   // delegated: buildList rewrites #lista
$("bOrbit").setAttribute("aria-pressed", String(auto));
addEventListener("resize", resize);

/* ── boot ────────────────────────────────────────────── */
async function boot(){
 const stP = fetchStatus();
 try{ await load(); }
 catch(err){
  console.warn("discover: no pude leer canales.json:", err);
  html.classList.add("showlist"); $("boot").classList.add("done"); return;
 }
 applyStatus(await stP);
 buildLegend(); buildList();
 W = Math.max(1, stage.clientWidth || innerWidth); H = Math.max(1, stage.clientHeight || innerHeight);
 const want2d = Q.get("gfx") === "2d";
 if(!want2d){
  try{ renderer = await Promise.race([initGPU(), new Promise((_, f) => setTimeout(() => f(new Error("timeout")), 4000))]); backend = "webgpu"; }
  catch(err){ gpuNote = String(err && err.message || err); console.info("discover: WebGPU no disponible → Canvas2D (" + gpuNote + ")"); renderer = null; }
 }
 if(!renderer){
  const fresh = document.createElement("canvas"); fresh.id = "gfx"; document.getElementById("gfx").replaceWith(fresh);  // a canvas that tried "webgpu" cannot give "2d"
  renderer = init2D(fresh); backend = "canvas2d"; }
 setMode(); resize();
 cam.yaw = want.yaw; cam.pitch = want.pitch; cam.dist = want.dist * (RM ? 1 : 1.25);
 const qch = parseInt(Q.get("ch"), 10), qg = Q.get("g");
 if(qch >= 1 && qch <= CH.length) openChannel(qch - 1, false);
 else if(qg){ const k = slug(qg), i = G.findIndex(g => slug(g.name) === k); if(i >= 0) focusGroup(i, false); }
 loop();
 // reduced motion starts calm: orbit paused (auto = !RM) and, unless a link asked for a group/channel or ?view=campo, in the plain list
 if(VIEW === "lista" || (RM && VIEW !== "campo" && sel < 0)) showList(true, true);
 setTimeout(() => $("boot").classList.add("done"), RM ? 0 : 700);
 window.__discover = {get backend(){ return backend; }, get gpuNote(){ return gpuNote; }, groups: () => G.map(g => ({name: g.name, n: g.chs.length})),
  nodes: () => CH.length, screen: () => ({nodes: scrNodes, cores: scrCores}), focusGroup, openChannel, resetView, filter: applyFilter, matches: () => CH.filter(c => c.m).map(c => c.n),
  status: () => ST && CH.map(c => c.st), slug};
 html.dataset.ready = "1";
}
boot();
console.info("%cæ:/tv.æl.app/discover%c la guía como campo", "color:#D4AF37;background:#050505;padding:4px 8px;font-weight:bold", "color:#00ff9d");
})();
