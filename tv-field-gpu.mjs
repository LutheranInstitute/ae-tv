import * as THREE from 'three/webgpu';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
// Geometry adapted directly from aiPODCAST.me Discover, MYaelMendez, source discover.html.
export async function createField(stage,CATEGORIES,{selected=0,auto=false,reduced=false,onPick}={}){
 const FIELD_RADIUS=15, clusterGroups=[], labels=[];
 let field,halo;
 const renderer=new THREE.WebGPURenderer({antialias:true,alpha:false});
 renderer.setClearColor(0x080e0b);
 let timeout;
 try{await Promise.race([renderer.init(),new Promise((_,fail)=>{timeout=setTimeout(()=>fail(new Error('Renderer took too long')),4800);})]);}
 finally{clearTimeout(timeout);}
 const scene=new THREE.Scene();
 scene.fog=new THREE.FogExp2(0x080e0b,.010);
 const camera=new THREE.PerspectiveCamera(48,1,.15,220);
 camera.position.set(0,15,39);
 const controls=new OrbitControls(camera,renderer.domElement);
 controls.enableDamping=!reduced;controls.enablePan=false;controls.minDistance=12;controls.maxDistance=90;controls.maxPolarAngle=Math.PI*.79;controls.autoRotate=auto;controls.autoRotateSpeed=.40;
 scene.add(new THREE.AmbientLight(0x101418,2.2));
 const key=new THREE.DirectionalLight(0xd4af37,2.4);key.position.set(10,18,12);scene.add(key);
 const rim=new THREE.PointLight(0x00eaff,40,90);rim.position.set(-18,8,-14);scene.add(rim);
 buildField();
 CATEGORIES.forEach(buildCluster);
 stage.append(renderer.domElement);
 renderer.domElement.setAttribute('aria-label','GPU-rendered channel clusters. Use category buttons for keyboard selection.');
 const fit=()=>{const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.fov=w<h?59:48;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));renderer.setSize(w,h,false);};
 fit();const observer=new ResizeObserver(fit);observer.observe(stage);
 const ray=new THREE.Raycaster(), ndc=new THREE.Vector2();
 let down=null;
 renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
 renderer.domElement.addEventListener('pointercancel',()=>{down=null;});
 renderer.domElement.addEventListener('pointerup',e=>{
  if(!down)return;const d=Math.hypot(e.clientX-down[0],e.clientY-down[1]);down=null;if(d>8)return;
  const r=renderer.domElement.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,camera);
  const hits=ray.intersectObjects(clusterGroups.map(c=>c.core),false);if(hits.length)onPick(clusterGroups.findIndex(c=>c.core===hits[0].object));
 });
 let last=0;
 function render(ms){
  const dt=last?Math.min(.1,(ms-last)/1000):1/60;last=ms;const t=ms/1000;
  if(!reduced){field.rotation.y=t*.035;halo.rotation.z=t*.05;}
  clusterGroups.forEach((c,i)=>{const s=i===selected, target=s?1.5:1;const k=reduced?target:THREE.MathUtils.lerp(c.group.scale.x,target,.085);c.group.scale.setScalar(k);
   if(!reduced){c.core.rotation.y=t*.5+i;c.shell.rotation.z=t*.22;c.ring.rotation.z=t*.35+i;}
   c.core.material.emissiveIntensity=s?2.6:1.5;c.ring.material.opacity=s?.95:.48;
  });
  controls.update(dt);renderer.render(scene,camera);
 }
 render(performance.now());renderer.setAnimationLoop(render);
 return {
  label:renderer.backend?.isWebGPUBackend?'WEBGPU':'WEBGL2',
  select(i,focus){selected=i;if(focus&&clusterGroups[i]){const g=clusterGroups[i].group.position;controls.target.copy(g.clone().multiplyScalar(.53));}},
  orbit(on){controls.autoRotate=on;},
  reset(){camera.position.set(0,15,39);controls.target.set(0,0,0);controls.update();},
 };
 function mulberry32(a){
  return function(){
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function buildField(){
  const COUNT = stage.clientWidth < 600 ? 24000 : 90000;
  const rand  = mulberry32(1517);
  const pos   = new Float32Array(COUNT * 3);
  const col   = new Float32Array(COUNT * 3);
  const c     = new THREE.Color();

  for(let i = 0; i < COUNT; i++){
    /* thick torus — the episodic manifold */
    const a  = rand() * Math.PI * 2;
    const r  = FIELD_RADIUS + (rand() - .5) * 9;
    const y  = (rand() - .5) * 6 * (1 - Math.abs(rand() - .5));

    pos[i*3]   = Math.cos(a) * r;
    pos[i*3+1] = y;
    pos[i*3+2] = Math.sin(a) * r;

    /* colour by nearest category, dimmed by depth */
    const ci = Math.round(((a / (Math.PI*2)) * CATEGORIES.length)) % CATEGORIES.length;
    c.setHex(CATEGORIES[ci].color);
    const dim = .22 + rand() * .55;
    col[i*3] = c.r * dim; col[i*3+1] = c.g * dim; col[i*3+2] = c.b * dim;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color",    new THREE.BufferAttribute(col, 3));

  field = new THREE.Points(geo, new THREE.PointsMaterial({
    size: .11, vertexColors:true, transparent:true, opacity:.85,
    depthWrite:false, blending:THREE.AdditiveBlending
  }));
  scene.add(field);

  /* faint containment ring */
  halo = new THREE.Mesh(
    new THREE.TorusGeometry(FIELD_RADIUS, .045, 8, 220),
    new THREE.MeshBasicMaterial({ color:0xD4AF37, transparent:true, opacity:.18 })
  );
  halo.rotation.x = Math.PI / 2;
  scene.add(halo);
}

/* ══════════════════════════════════════════════════════════
   CLUSTERS
   ══════════════════════════════════════════════════════════ */

function buildCluster(cat, i){
  const a = (i / CATEGORIES.length) * Math.PI * 2;
  const x = Math.cos(a) * FIELD_RADIUS;
  const z = Math.sin(a) * FIELD_RADIUS;

  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const colour = new THREE.Color(cat.color);

  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(.72, 2),
    new THREE.MeshStandardMaterial({
      color:colour, emissive:colour, emissiveIntensity:1.5,
      metalness:.35, roughness:.2
    })
  );
  g.add(core);

  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.15, 1),
    new THREE.MeshBasicMaterial({ color:colour, wireframe:true, transparent:true, opacity:.28 })
  );
  g.add(shell);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.7, .022, 8, 64),
    new THREE.MeshBasicMaterial({ color:colour, transparent:true, opacity:.5 })
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, .012, 8, 64),
    new THREE.MeshBasicMaterial({ color:colour, transparent:true, opacity:.22, wireframe:true })
  );
  ring2.rotation.set(Math.PI/2.6, .4, 0);
  g.add(ring2);

  scene.add(g);

  /* label sprite */
  const label = makeLabel(cat.name, cat.color);
  label.position.set(x, 3.1, z);
  scene.add(label);

  clusterGroups.push({ group:g, core, shell, ring, ring2, angle:a, colour });
  labels.push(label);
}

function makeLabel(text, hex){
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 128;
  const ctx = c.getContext("2d");
  const col = "#" + hex.toString(16).padStart(6,"0");

  ctx.fillStyle = "rgba(5,5,5,.82)";
  ctx.beginPath();
  if(ctx.roundRect) ctx.roundRect(6, 26, 1012, 76, 16); else ctx.rect(6, 26, 1012, 76);
  ctx.fill();

  ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();

  ctx.shadowColor = col; ctx.shadowBlur = 16;
  ctx.fillStyle = "#f2f0e8";
  ctx.font = '700 40px "JetBrains Mono", monospace';
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, 512, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map:tex, transparent:true, depthWrite:false, depthTest:false
  }));
  sp.scale.set(9.2, 1.15, 1);
  return sp;
}

/* ══════════════════════════════════════════════════════════
   SELECTION + PICKING
   ══════════════════════════════════════════════════════════ */


}
