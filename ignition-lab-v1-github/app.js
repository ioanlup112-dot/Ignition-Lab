import * as THREE from "three";

const $ = (selector) => document.querySelector(selector);
const dashboardPage = $("#dashboardPage");
const simulationPage = $("#simulationPage");
const placeholderPage = $("#placeholderPage");
const topbarTitle = $("#topbarTitle");
const stepContent = $("#stepContent");
const toast = $("#toast");

let currentStep = 0;
let currentGeometry = "bates";
let currentView = "3d";
let scene, camera, renderer, motorGroup, animationId;
let visibility = { casing: true, grain: true, nozzle: true, internals: true };

const stepInfo = [
  ["Motor Configuration", "Set up the visual project and choose which assembly components are visible."],
  ["Grain Editor", "Inspect illustrative grain families in longitudinal and transverse views."],
  ["Propellant Library", "Review reference categories and understand which metadata belongs in a material record."],
  ["Nozzle Viewer", "Inspect the convergent, throat and divergent regions as visual components."],
  ["Study Results", "Review clearly labelled sample plots and workspace metadata."]
];

function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function showPage(which) {
  dashboardPage.classList.toggle("hidden", which !== "dashboard");
  simulationPage.classList.toggle("hidden", which !== "simulation");
  placeholderPage.classList.toggle("hidden", which !== "placeholder");
  topbarTitle.textContent = which === "dashboard" ? "Dashboard" : which === "simulation" ? "Motor Simulation" : "Planned Module";
  document.querySelectorAll(".nav-link").forEach(a => a.classList.toggle("active", a.dataset.page === which));
  if (which === "simulation") {
    renderStep();
    setTimeout(() => {
      if (currentStep <= 1 || currentStep === 3) initOrResizeViewer();
    }, 60);
  } else {
    stopViewer();
  }
}

document.querySelectorAll('[data-page="dashboard"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); showPage("dashboard"); }));
document.querySelectorAll('[data-page="simulation"],[data-open-simulation]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); showPage("simulation"); }));
document.querySelectorAll('[data-page="data"],[data-page="projects"],[data-page="history"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); showPage("placeholder"); }));
$("#backDashboard").addEventListener("click", () => showPage("dashboard"));
$("#placeholderBack").addEventListener("click", () => showPage("dashboard"));

function setStep(step) {
  currentStep = Math.max(0, Math.min(4, step));
  renderStep();
  if (currentStep === 0 || currentStep === 1 || currentStep === 3) {
    setTimeout(initOrResizeViewer, 50);
  } else stopViewer();
  window.scrollTo({top: 0, behavior: "smooth"});
}

$("#previousStep").addEventListener("click", () => currentStep === 0 ? showPage("dashboard") : setStep(currentStep - 1));
$("#nextStep").addEventListener("click", () => currentStep < 4 ? setStep(currentStep + 1) : notify("You are already at the final tab."));
document.querySelectorAll(".step-tab").forEach(button => button.addEventListener("click", () => setStep(Number(button.dataset.step))));

function renderStep() {
  const [title, description] = stepInfo[currentStep];
  $("#stepTitle").textContent = title;
  $("#stepDescription").textContent = description;
  $("#stepEyebrow").textContent = `EDITOR / 0${currentStep + 1}`;
  $("#stepCounter").textContent = `STEP 0${currentStep + 1} / 05`;
  $("#previousStep").textContent = currentStep === 0 ? "← Dashboard" : "← Back";
  $("#nextStep").textContent = currentStep === 4 ? "Finish" : "Next →";
  $("#progressBar").style.width = `${(currentStep + 1) * 20}%`;
  document.querySelectorAll(".step-tab").forEach((tab, i) => tab.classList.toggle("active", i === currentStep));
  const renderers = [renderMotorTab, renderGrainTab, renderPropellantTab, renderNozzleTab, renderResultsTab];
  stepContent.innerHTML = renderers[currentStep]();
  bindStepControls();
}

function renderMotorTab() {
  return `
  <div class="editor-grid">
    <section class="editor-card">
      <div class="card-title"><h3>Assembly Visibility</h3><span>VIEW CONTROLS</span></div>
      ${toggle("casing","Outer casing",visibility.casing)}
      ${toggle("grain","Grain segments",visibility.grain)}
      ${toggle("nozzle","Nozzle assembly",visibility.nozzle)}
      ${toggle("internals","Internal cutaway",visibility.internals)}
      <div class="info-strip">This is a conceptual model for learning the names and arrangement of solid-motor components. It is not a manufacturing drawing.</div>
    </section>
    <section class="editor-card viewer-card">
      ${viewerHeader("Assembly Preview")}
      <canvas id="motorCanvas" aria-label="Interactive illustrative 3D cutaway model"></canvas>
      ${legend()}
      <div class="viewer-caption">Drag to orbit · Scroll to zoom · Illustrative geometry only</div>
    </section>
  </div>`;
}

function toggle(id,label,checked) {
  return `<label class="toggle-row" for="vis-${id}"><span>${label}</span><input class="switch visibility-toggle" id="vis-${id}" data-component="${id}" type="checkbox" ${checked?"checked":""}></label>`;
}
function viewerHeader(title) {
  return `<div class="viewer-top"><strong>${title}</strong><div class="viewer-tools"><button class="view-btn ${currentView==="3d"?"active":""}" data-view="3d">3D VIEW</button><button class="view-btn ${currentView==="2d"?"active":""}" data-view="2d">2D SECTION</button></div></div>`;
}
function legend() {
  return `<div class="viewer-legend"><span><i class="legend-dot" style="background:#8794a5"></i>Casing</span><span><i class="legend-dot" style="background:#d17a43"></i>Grain</span><span><i class="legend-dot" style="background:#394657"></i>Internal void</span><span><i class="legend-dot" style="background:#aab5c2"></i>Nozzle</span></div>`;
}

function renderGrainTab() {
  const options = [
    ["bates","BATES","Segmented cylindrical grain"],
    ["finocyl","Finocyl","Illustrative finned-port family"],
    ["star","Star","Illustrative star-shaped port"],
    ["circular","Circular Core","Simple circular port"]
  ];
  return `
  <section class="editor-card">
    <div class="card-title"><h3>Grain Geometry Library</h3><span>ILLUSTRATIVE SHAPES</span></div>
    <div class="geometry-options">
      ${options.map(([id,name,desc])=>`<button class="geometry-option ${currentGeometry===id?"active":""}" data-geometry="${id}">
        <div class="geo-icon">${geometryIcon(id)}</div><strong>${name}</strong><small>${desc}</small>
      </button>`).join("")}
    </div>
    <div class="view-layout">
      <div class="diagram-panel"><h4>LONGITUDINAL SECTION · 2D</h4>${longitudinalSvg(currentGeometry)}</div>
      <div class="diagram-panel"><h4>TRANSVERSE SECTION · 2D</h4>${crossSectionSvg(currentGeometry)}</div>
    </div>
    <div class="editor-grid" style="margin-top:14px">
      <div class="diagram-panel" style="grid-column:1/-1;padding:0;overflow:hidden">
        ${viewerHeader("3D Grain Assembly")}
        <canvas id="motorCanvas" aria-label="Interactive illustrative grain model"></canvas>
        ${legend()}
        <div class="viewer-caption">The selected grain family changes the illustrative port appearance. Shapes are not dimensioned or suitable for fabrication.</div>
      </div>
    </div>
    <div class="info-strip">Grain families can have different exposed surface-area histories. This interface currently visualizes shape families only; it does not calculate burn progression or motor performance.</div>
  </section>`;
}

function geometryIcon(type) {
  let inner = type==="star"
    ? `<polygon points="29,8 34,21 48,21 37,30 41,44 29,36 17,44 21,30 10,21 24,21" fill="#141a23" stroke="#ff8a32" stroke-width="2"/>`
    : type==="finocyl"
    ? `<path d="M29 9 C34 9 34 17 39 18 C46 15 50 21 45 27 C51 33 46 39 39 36 C35 44 29 44 25 36 C18 40 12 34 17 28 C11 21 17 16 24 19 C25 12 27 9 29 9Z" fill="#141a23" stroke="#ff8a32" stroke-width="2"/>`
    : `<circle cx="29" cy="29" r="13" fill="#141a23" stroke="#ff8a32" stroke-width="2"/>`;
  return `<svg viewBox="0 0 58 58" aria-hidden="true"><circle cx="29" cy="29" r="24" fill="none" stroke="#647184" stroke-width="2"/>${inner}</svg>`;
}

function crossSectionSvg(type) {
  let port = "";
  if (type === "star") {
    const pts = Array.from({length:12},(_,i)=>{const a=-Math.PI/2+i*Math.PI/6;const r=i%2===0?39:19;return `${90+Math.cos(a)*r},${90+Math.sin(a)*r}`}).join(" ");
    port = `<polygon points="${pts}" fill="#10151d" stroke="#ff8a32" stroke-width="2"/>`;
  } else if (type === "finocyl") {
    port = `<path d="M90 49 C101 49 101 65 111 67 C127 61 136 74 125 86 C138 100 126 111 111 105 C103 122 88 122 81 105 C64 116 51 102 63 88 C48 72 64 59 78 68 C80 54 84 49 90 49Z" fill="#10151d" stroke="#ff8a32" stroke-width="2"/>`;
  } else {
    port = `<circle cx="90" cy="90" r="${type==="bates"?27:31}" fill="#10151d" stroke="#ff8a32" stroke-width="2"/>`;
  }
  return `<svg viewBox="0 0 180 180" role="img" aria-label="${type} illustrative transverse section"><circle cx="90" cy="90" r="70" fill="#b96c3e" fill-opacity=".72" stroke="#d58a5b" stroke-width="2"/><circle cx="90" cy="90" r="76" fill="none" stroke="#8794a5" stroke-width="8"/>${port}<text x="90" y="174" fill="#8491a3" font-size="8" text-anchor="middle">NOT TO SCALE</text></svg>`;
}

function longitudinalSvg(type) {
  const segments = type==="bates" ? 4 : 3;
  let blocks = "";
  for(let i=0;i<segments;i++){
    const x=22+i*39;
    blocks += `<rect x="${x}" y="48" width="35" height="66" rx="2" fill="#b96c3e" fill-opacity=".8" stroke="#e19a6c"/><rect x="${x}" y="73" width="35" height="16" fill="#10151d" stroke="#ff8a32" stroke-width=".8"/>`;
  }
  return `<svg viewBox="0 0 190 180" role="img" aria-label="Illustrative longitudinal grain section"><rect x="14" y="38" width="160" height="86" rx="7" fill="none" stroke="#8794a5" stroke-width="8"/>${blocks}<path d="M15 81 H174" stroke="#ff8a32" stroke-dasharray="3 4" opacity=".7"/><text x="94" y="148" fill="#8491a3" font-size="8" text-anchor="middle">SEGMENTED VISUAL MODEL</text><text x="94" y="160" fill="#8491a3" font-size="7" text-anchor="middle">NOT TO SCALE</text></svg>`;
}

function renderPropellantTab() {
  return `
  <div class="editor-grid">
    <section class="editor-card">
      <div class="card-title"><h3>Reference Library</h3><span>METADATA DEMO</span></div>
      <div class="field"><label class="field-label" for="materialFamily">MATERIAL FAMILY</label>
        <select class="select-input" id="materialFamily"><option>Reference entry — not specified</option><option>Inert display material</option><option>Published test dataset</option></select>
        <small>No energetic composition or recipe is provided in this prototype.</small>
      </div>
      <div class="field"><label class="field-label">REFERENCE STATUS</label><div class="data-tile"><span>DATABASE</span><strong>PLACEHOLDER</strong><small>Awaiting vetted source records</small></div></div>
    </section>
    <section class="editor-card">
      <div class="card-title"><h3>Material Record</h3><span>READ-ONLY TEMPLATE</span></div>
      <div class="data-list">
        <div class="data-tile"><span>REFERENCE ID</span><strong>—</strong><small>Not assigned</small></div>
        <div class="data-tile"><span>SOURCE</span><strong>—</strong><small>Not verified</small></div>
        <div class="data-tile"><span>TEST CONDITIONS</span><strong>—</strong><small>Not supplied</small></div>
      </div>
      <div class="info-strip">Richard Nakka's educational material can be consulted as a theory reference. Any future database entry should preserve its exact source, test conditions, uncertainty and applicability rather than treating a published value as universal.</div>
    </section>
  </div>`;
}

function renderNozzleTab() {
  return `
  <div class="editor-grid">
    <section class="editor-card">
      <div class="card-title"><h3>Component Visibility</h3><span>VISUAL INSPECTION</span></div>
      ${toggle("casing","Outer casing",visibility.casing)}
      ${toggle("grain","Grain assembly",visibility.grain)}
      ${toggle("nozzle","Nozzle assembly",visibility.nozzle)}
      ${toggle("internals","Internal cutaway",visibility.internals)}
      <div class="info-strip">The nozzle is shown as a conceptual cutaway component. This page does not provide throat sizing, expansion-ratio design or performance calculations.</div>
    </section>
    <section class="editor-card viewer-card">
      ${viewerHeader("Nozzle Assembly · Section View")}
      <canvas id="motorCanvas" aria-label="Interactive illustrative nozzle assembly"></canvas>
      ${legend()}
      <div class="viewer-caption">Conceptual convergent / throat / divergent regions · not dimensioned</div>
    </section>
  </div>`;
}

function renderResultsTab() {
  return `
  <div class="result-warning"><strong>DEMONSTRATION DATA ONLY.</strong> The charts below are synthetic interface examples. They are not calculated motor pressure, thrust, burn-rate or performance predictions and must not be used for engineering decisions.</div>
  <div class="data-list" style="margin-bottom:15px">
    <div class="data-tile"><span>PROJECT</span><strong id="resultProject">Untitled</strong><small>Local workspace</small></div>
    <div class="data-tile"><span>GRAIN FAMILY</span><strong id="resultGeometry">${currentGeometry.toUpperCase()}</strong><small>Visual selection</small></div>
    <div class="data-tile"><span>MODEL STATUS</span><strong>VISUAL</strong><small>No validated solver connected</small></div>
  </div>
  <div class="editor-grid">
    <div class="chart-box"><h4>Illustrative Signal A · Synthetic</h4>${sampleChart("#ff8a32", [8,14,23,31,37,40,38,34,28,21,15,10])}</div>
    <div class="chart-box"><h4>Illustrative Signal B · Synthetic</h4>${sampleChart("#6faeff", [4,9,16,24,29,30,27,23,18,13,9,6])}</div>
  </div>
  <div class="info-strip">A future validated analysis module would need traceable source datasets, documented assumptions, uncertainty bounds and independent verification before reporting physical performance.</div>`;
}

function sampleChart(color, values) {
  const points = values.map((v,i)=>`${24+i*28},${142-v*3}`).join(" ");
  return `<svg viewBox="0 0 360 170" role="img" aria-label="Synthetic illustrative chart"><line x1="24" y1="12" x2="24" y2="145" stroke="#536174"/><line x1="24" y1="145" x2="340" y2="145" stroke="#536174"/><line x1="24" y1="100" x2="340" y2="100" stroke="#293341" stroke-dasharray="3 4"/><line x1="24" y1="55" x2="340" y2="55" stroke="#293341" stroke-dasharray="3 4"/><polyline points="${points}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><text x="24" y="163" fill="#8491a3" font-size="9">SAMPLE INDEX →</text><text x="338" y="163" fill="#8491a3" font-size="9" text-anchor="end">SYNTHETIC</text></svg>`;
}

function bindStepControls() {
  document.querySelectorAll(".visibility-toggle").forEach(input => input.addEventListener("change", () => {
    visibility[input.dataset.component] = input.checked;
    rebuildMotor();
  }));
  document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
    currentView = button.dataset.view;
    if (currentView === "2d") {
      const canvas = $("#motorCanvas");
      if (canvas) canvas.replaceWith(make2DPreview());
      document.querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view==="2d"));
    } else {
      renderStep();
      setTimeout(initOrResizeViewer, 50);
    }
  }));
  document.querySelectorAll("[data-geometry]").forEach(button => button.addEventListener("click", () => {
    currentGeometry = button.dataset.geometry;
    renderStep();
    setTimeout(initOrResizeViewer, 50);
  }));
  const material = $("#materialFamily");
  if (material) material.addEventListener("change", () => notify("Reference category selected. No material recipe or performance data is attached."));
}

function make2DPreview() {
  const wrap = document.createElement("div");
  wrap.id = "motorCanvas";
  wrap.style.cssText = "height:360px;display:grid;place-items:center;padding:18px;background:#10151d";
  wrap.innerHTML = longitudinalSvg(currentGeometry);
  return wrap;
}

function stopViewer() {
  if (animationId) cancelAnimationFrame(animationId);
  animationId = null;
  if (renderer) {
    renderer.dispose();
    renderer.domElement.remove();
    renderer = null;
  }
}

function initOrResizeViewer() {
  const canvas = $("#motorCanvas");
  if (!canvas || !canvas.getContext) return;
  stopViewer();
  const width = Math.max(300, canvas.clientWidth);
  const height = Math.max(240, canvas.clientHeight);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(36, width/height, 0.1, 100);
  camera.position.set(4.5, 3.2, 5.7);
  renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  renderer.setSize(width,height,false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene.add(new THREE.AmbientLight(0xffffff,1.4));
  const key = new THREE.DirectionalLight(0xffffff,2.1); key.position.set(4,6,5); scene.add(key);
  const fill = new THREE.DirectionalLight(0x7ca9d8,1.0); fill.position.set(-5,1,-4); scene.add(fill);
  motorGroup = new THREE.Group();
  scene.add(motorGroup);
  buildMotorModel();
  const grid = new THREE.GridHelper(8,16,0x354252,0x222d3a);
  grid.position.y=-1.38; grid.material.transparent=true; grid.material.opacity=.38; scene.add(grid);
  addOrbitControls(canvas);
  const animate = () => {
    animationId = requestAnimationFrame(animate);
    if (motorGroup && !window.__draggingMotor) motorGroup.rotation.y += 0.0015;
    renderer.render(scene,camera);
  };
  animate();
}

function buildMotorModel() {
  if (!motorGroup) return;
  motorGroup.clear();
  const metal = new THREE.MeshStandardMaterial({color:0x8794a5,metalness:.72,roughness:.32,side:THREE.DoubleSide});
  const grainMat = new THREE.MeshStandardMaterial({color:0xb96c3e,roughness:.82,side:THREE.DoubleSide});
  const dark = new THREE.MeshStandardMaterial({color:0x17212d,roughness:.95,side:THREE.DoubleSide});
  const nozzleMat = new THREE.MeshStandardMaterial({color:0xaab5c2,metalness:.55,roughness:.45,side:THREE.DoubleSide});
  const length=3.8, outer=0.82;
  if (visibility.casing) {
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(outer,outer,length,64,1,true,Math.PI/2,Math.PI),metal);
    shell.rotation.z=Math.PI/2; shell.position.x=0; motorGroup.add(shell);
    const rimGeo = new THREE.TorusGeometry(outer,.035,8,64);
    [-length/2,length/2].forEach(x=>{const rim=new THREE.Mesh(rimGeo,metal);rim.rotation.y=Math.PI/2;rim.position.x=x;motorGroup.add(rim);});
  }
  if (visibility.grain) {
    const segmentCount = currentGeometry==="bates" ? 4 : 3;
    for(let i=0;i<segmentCount;i++){
      const shape = new THREE.Shape();
      shape.absarc(0,0,.68,0,Math.PI*2,false);
      const hole = new THREE.Path();
      if(currentGeometry==="star"){
        const pts=[]; for(let j=0;j<12;j++){const a=-Math.PI/2+j*Math.PI/6;const r=j%2===0?.27:.14;pts.push([Math.cos(a)*r,Math.sin(a)*r]);}
        hole.moveTo(pts[0][0],pts[0][1]); pts.slice(1).forEach(p=>hole.lineTo(p[0],p[1])); hole.closePath();
      } else if(currentGeometry==="finocyl") {
        const pts=[]; for(let j=0;j<48;j++){const a=j*Math.PI*2/48;const r=.23+.055*Math.cos(6*a);pts.push([Math.cos(a)*r,Math.sin(a)*r]);}
        hole.moveTo(pts[0][0],pts[0][1]); pts.slice(1).forEach(p=>hole.lineTo(p[0],p[1])); hole.closePath();
      } else {
        hole.absarc(0,0,currentGeometry==="bates"?.24:.29,0,Math.PI*2,true);
      }
      shape.holes.push(hole);
      const geo=new THREE.ExtrudeGeometry(shape,{depth:.76,bevelEnabled:false,curveSegments:48});
      geo.rotateY(Math.PI/2);
      const mesh=new THREE.Mesh(geo,grainMat);
      mesh.position.x=-1.52+i*.99;
      motorGroup.add(mesh);
    }
    const port=new THREE.Mesh(new THREE.CylinderGeometry(.235,.235,length*.93,48),dark);
    port.rotation.z=Math.PI/2; port.position.x=0; port.scale.set(1,1,1);
    // The dark core is a visual cue only; geometry family is shown by the exposed grain section.
    port.visible=currentGeometry==="bates" || currentGeometry==="circular";
    if(visibility.internals) motorGroup.add(port);
  }
  if (visibility.nozzle) {
    const nozzleGeo=new THREE.CylinderGeometry(.25,.55,.72,48,1,true);
    const nozzle=new THREE.Mesh(nozzleGeo,nozzleMat); nozzle.rotation.z=Math.PI/2; nozzle.position.x=2.28; motorGroup.add(nozzle);
    const exit=new THREE.Mesh(new THREE.TorusGeometry(.55,.045,10,48),nozzleMat); exit.rotation.y=Math.PI/2; exit.position.x=2.64; motorGroup.add(exit);
  }
  if (!visibility.internals && visibility.casing) {
    // casing remains a half-shell, but grain details can be hidden using the visibility switches
  }
}

function rebuildMotor() { buildMotorModel(); }

function addOrbitControls(element) {
  let down=false,lastX=0,lastY=0,rotY=0,rotX=0;
  element.addEventListener("pointerdown",e=>{down=true;lastX=e.clientX;lastY=e.clientY;element.setPointerCapture(e.pointerId);});
  element.addEventListener("pointermove",e=>{
    if(!down||!motorGroup)return;
    const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;
    rotY+=dx*.008;rotX+=dy*.006;motorGroup.rotation.y=rotY;motorGroup.rotation.z=rotX;
  });
  element.addEventListener("pointerup",()=>down=false);
  element.addEventListener("pointercancel",()=>down=false);
  element.addEventListener("wheel",e=>{
    if(!camera)return;
    camera.position.multiplyScalar(e.deltaY>0?1.06:.94);
    camera.position.clampLength(3.2,12);
  },{passive:true});
}

$("#saveProject").addEventListener("click",()=>{
  const project={name:$("#projectName").value.trim()||"Untitled Motor Study",geometry:currentGeometry,visibility,version:"0.2.0-alpha",savedAt:new Date().toISOString()};
  try {
    localStorage.setItem("ignitionLabProject",JSON.stringify(project));
    $("#saveState").textContent="SAVED LOCALLY";
    notify("Project settings saved in this browser.");
  } catch {
    notify("Local storage is unavailable in this browser.");
  }
});
$("#projectName").addEventListener("input",()=>{
  const output=$("#resultProject"); if(output) output.textContent=$("#projectName").value||"Untitled";
});

window.addEventListener("resize",()=>{
  if(renderer&&camera){
    const canvas=$("#motorCanvas"); if(!canvas)return;
    const w=Math.max(300,canvas.clientWidth),h=Math.max(240,canvas.clientHeight);
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  }
});

try {
  const saved=JSON.parse(localStorage.getItem("ignitionLabProject")||"null");
  if(saved){
    $("#projectName").value=saved.name||"Untitled Motor Study";
    currentGeometry=saved.geometry||"bates";
    visibility={...visibility,...saved.visibility};
    $("#saveState").textContent="LOCAL PROJECT FOUND";
  }
} catch {}
showPage("dashboard");
console.log("Ignition Lab v0.2.0 initialized.");
