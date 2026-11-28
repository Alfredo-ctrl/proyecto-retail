(function(){
"use strict";
var SHELVES=[
{id:0,name:"Abarrotes",cat:"Abarrotes y productos generales",det:0,est:0,conf:null,time:"—",imgsz:"1280px",imgOrig:"images/shelf_abarrotes.png",imgDet:"images/shelf_abarrotes_det.png",pos:{x:-4.5,y:1.2,z:-3.8},products:["Cheerios","Honey Nut Cheerios","Frosted Flakes","Campbell's Soup","Lays Classic","Doritos","Del Monte Corn"]},
{id:1,name:"Bebidas",cat:"Bebidas, jugos y refrescos",det:0,est:0,conf:null,time:"—",imgsz:"1280px",imgOrig:"images/shelf_bebidas.png",imgDet:"images/shelf_bebidas_det.png",pos:{x:-1.5,y:1.2,z:-3.8},products:["Coca-Cola","Pepsi","Sprite","Mountain Dew","Dasani","Aquafina","Red Bull","Monster","Tropicana"]},
{id:2,name:"Snacks",cat:"Snacks, botanas y dulces",det:0,est:0,conf:null,time:"—",imgsz:"1280px",imgOrig:"images/shelf_snacks.png",imgDet:"images/shelf_snacks_det.png",pos:{x:1.5,y:1.2,z:-3.8},products:["Doritos","Lays BBQ","Ritz","Cheez-It","Oreo","Chips Ahoy","Hershey's"]},
{id:3,name:"Limpieza",cat:"Productos de limpieza",det:0,est:0,conf:null,time:"—",imgsz:"1280px",imgOrig:"images/shelf_limpieza.png",imgDet:"images/shelf_limpieza_det.png",pos:{x:4.5,y:1.2,z:-3.8},products:["Tide","Gain","Seventh Generation","Dawn","Lysol","Clorox"]},
{id:4,name:"Lacteos",cat:"Lacteos y refrigerados",det:0,est:0,conf:null,time:"—",imgsz:"1280px",imgOrig:"images/shelf_lacteos_new.png",imgDet:"images/shelf_lacteos_new_det.png",pos:{x:-4.5,y:1.2,z:0},products:["Organic Valley Milk","Stonyfield Yogurt","Clover Milk","Chobani","Philadelphia","Mantequilla"]},
{id:5,name:"Dulces",cat:"Dulces y confiteria",det:0,est:0,conf:null,time:"—",imgsz:"1280px",imgOrig:"images/shelf_dulces.png",imgDet:"images/shelf_dulces_det.png",pos:{x:4.5,y:1.2,z:0},products:["Haribo Goldbears","Sour Patch Kids","Snickers","Reese's","M&M's","Kit Kat","Twix","Skittles"]},
{id:6,name:"Higiene",cat:"Higiene personal",det:0,est:0,conf:null,time:"—",imgsz:"1280px",imgOrig:"images/shelf_higiene.png",imgDet:"images/shelf_higiene_det.png",pos:{x:-1.5,y:1.2,z:0},products:["Aveeno Lotion","Pantene","Herbal Essences","Dove Body Wash","Colgate","Crest","Old Spice"]},
{id:7,name:"Cereales",cat:"Cereales y desayuno",det:0,est:0,conf:null,time:"—",imgsz:"1280px",imgOrig:"images/shelf_cereales.png",imgDet:"images/shelf_cereales_det.png",pos:{x:1.5,y:1.2,z:0},products:["Chrono Crunch","Nutri-O's","Golden Flakes","Berry Blast","Oaty Circles","Choco-Puffs","Cinna Minis"]}
];
var CAMERAS_DATA=[
{id:0,name:"CAM-01",type:"PTZ",covers:[0,4],pos:{x:-4.5,y:4.6,z:-1.9},lookAt:{x:-4.5,y:1,z:-1.9},color:0x4f7fff},
{id:1,name:"CAM-02",type:"Domo",covers:[1,6],pos:{x:-1.5,y:4.6,z:-1.9},lookAt:{x:-1.5,y:1,z:-1.9},color:0x34d399},
{id:2,name:"CAM-03",type:"PTZ",covers:[2,7],pos:{x:1.5,y:4.6,z:-1.9},lookAt:{x:1.5,y:1,z:-1.9},color:0xa78bfa},
{id:3,name:"CAM-04",type:"Domo",covers:[3,5],pos:{x:4.5,y:4.6,z:-1.9},lookAt:{x:4.5,y:1,z:-1.9},color:0xfb923c}
];
var inventory = [], scanCycleTimer = null;
var realDetectionData = null;
var catalogData = null;
var catalogQty = {};
var dataLoaded = false;

function totalDetections(){
if(!realDetectionData)return 0;
return SHELVES.reduce(function(a,s){return a+s.det;},0);
}
function uniqueDetectedCount(){
var seen={};
inventory.forEach(function(it){if(it.qty>0)seen[it.name]=true;});
return Object.keys(seen).length;
}
function catalogProductCount(){
if(!catalogData)return 0;
return catalogData.shelves.reduce(function(a,s){return a+s.products.length;},0);
}
function catalogCoverage(){
// Cobertura en la misma granularidad que la tabla: entradas (estante, producto)
// con al menos una deteccion sobre las 93 entradas del catalogo (61/93 = 66%).
// uniqueDetectedCount() cuenta nombres unicos (58) y es otra metrica: "clases".
var total=catalogProductCount();
if(total===0)return 0;
var det=0;
inventory.forEach(function(it){if(it.qty>0)det++;});
return Math.round((det/total)*100);
}
function weightedAvgConfidence(){
if(!realDetectionData)return null;
var tot=0,wsum=0;
SHELVES.forEach(function(s){
var d=realDetectionData[s.name];
if(d){tot+=d.total_detections;wsum+=d.avg_confidence*d.total_detections;}
});
if(tot===0)return null;
return Math.round((wsum/tot)*100);
}
function camDetections(camIdx){
var total=0;
CAMERAS_DATA[camIdx].covers.forEach(function(sid){total+=SHELVES[sid].det;});
return total;
}
function updateCamStats(){
for(var i=0;i<4;i++){
var el=document.getElementById("camStat"+i);
if(el)el.textContent=camDetections(i)+" productos";
}
}
function showDataWarning(){
var w=document.getElementById("dataLoadWarning");
if(w)w.style.display="block";
var st=document.getElementById("aiStatusText");
if(st)st.textContent="Sin datos: abre el demo con un servidor local";
var is=document.getElementById("invScanStatus");
if(is)is.textContent="Sin datos";
addRpiLog("[ERROR] No se pudieron cargar detection_data.json, real_inventory.json o shelf_products.json");
updateDashboardAlerts();
}

async function fetchRealData() {
    try {
        const invRes = await fetch('real_inventory.json');
        if(!invRes.ok) throw new Error("real_inventory.json: HTTP "+invRes.status);
        const invData = await invRes.json();
        const detRes = await fetch('detection_data.json');
        if(!detRes.ok) throw new Error("detection_data.json: HTTP "+detRes.status);
        realDetectionData = await detRes.json();
        const catRes = await fetch('shelf_products.json');
        if(!catRes.ok) throw new Error("shelf_products.json: HTTP "+catRes.status);
        catalogData = await catRes.json();

        // Cantidad esperada por producto segun el catalogo (planograma del demo).
        // La suma por estante coincide con catalog_total de detection_data.json (331 en total).
        catalogQty = {};
        catalogData.shelves.forEach(function(cs){
            cs.products.forEach(function(p){ catalogQty[cs.id+"|"+p.name]=p.qty; });
        });

        // Inventario desde los datos reales de deteccion.
        inventory = invData.inventory.map(function(item){
            return {
                name: item.name,
                section: item.section,
                shelfId: item.shelfId,
                qty: item.qty,
                catalogQty: (catalogQty[item.shelfId+"|"+item.name]!=null?catalogQty[item.shelfId+"|"+item.name]:null),
                lastScan: Date.now(),
                avgConfidence: (item.avgConfidence!=null?item.avgConfidence:null)
            };
        });

        // Productos del catalogo sin ninguna deteccion (Dulces 16, Snacks 9, Cereales 7):
        // aparecen con 0 detecciones en vez de ocultarse.
        catalogData.shelves.forEach(function(cs){
            cs.products.forEach(function(p){
                var found=inventory.some(function(it){return it.name===p.name&&it.shelfId===cs.id;});
                if(!found){
                    inventory.push({name:p.name, section:cs.name, shelfId:cs.id, qty:0, catalogQty:p.qty, lastScan:Date.now(), avgConfidence:null});
                }
            });
        });

        // Update shelves data from real detection data and catalog
        SHELVES.forEach(function(s){
           // Update products list from catalog
           const catShelf = catalogData.shelves.find(c => c.name === s.name);
           if (catShelf) {
               s.products = catShelf.products.map(p => p.name);
           }
           if(realDetectionData[s.name]) {
               s.det = realDetectionData[s.name].total_detections;
               s.conf = Math.round(realDetectionData[s.name].avg_confidence * 100);
               s.time = "Precalculado";
           }
        });

        dataLoaded = true;
        updateCamStats();
        updateInventoryUI();
        updateAISummary();
        // KPIs del dashboard con los datos reales ya cargados (antes solo se
        // llenaban al pulsar "Escaneo", y al abrir quedaban en 0).
        var kT=document.getElementById("kpiTotal");if(kT)kT.textContent=totalDetections();
        var kS=document.getElementById("kpiSkus");if(kS)kS.textContent=uniqueDetectedCount();
        var kO=document.getElementById("kpiOcc");if(kO)kO.textContent=catalogCoverage()+"%";
        addRpiLog("[LOAD] Datos reales cargados: "+totalDetections()+" detecciones, "+uniqueDetectedCount()+" productos detectados de "+catalogProductCount()+" en catalogo");
        return true;
    } catch (e) {
        console.error("Error loading real data:", e);
        showDataWarning();
        return false;
    }
}

function initInventory(){
    fetchRealData();
}

// Estado honesto: solo dice si el producto se detecto o no.
// No hay un umbral de stock real: la cantidad detectada no es un nivel de
// inventario (real_detect.py asigna nombres por posicion y cicla el catalogo,
// asi que la cantidad detectada supera casi siempre la del catalogo).
function getDetectionStatus(item){
if(item.qty<=0)return{label:"Sin detecciones",cls:"stock-out"};
return{label:"Detectado",cls:"stock-ok"};
}
function simulateSales(){
// Disable random sales - we are using real static detection data now
// Could reload fetchRealData() here if we had continuous live cameras
}
function updateInventoryUI(){
var tbody=document.getElementById("invTableBody");
if(!tbody)return;
if(!dataLoaded)return;
var html="",totalUnits=0,detectedCount=0,zeroCount=0;
inventory.forEach(function(item,i){
var st=getDetectionStatus(item);
totalUnits+=item.qty;
if(st.cls==="stock-ok")detectedCount++;
else zeroCount++;
var barPct=(item.catalogQty&&item.catalogQty>0)?Math.min(100,Math.round((item.qty/item.catalogQty)*100)):0;
var conf=(item.avgConfidence&&item.avgConfidence>0)?(item.avgConfidence*100).toFixed(1)+"%":"—";
var cat=(item.catalogQty!=null?item.catalogQty:"—");
html+='<tr class="inv-row '+st.cls+'-row"><td class="inv-prod-name">'+item.name+'</td><td>'+item.section+'</td><td><div class="inv-qty-bar"><div class="inv-qty-fill '+st.cls+'" style="width:'+barPct+'%"></div></div><span class="inv-qty-num">'+item.qty+'</span></td><td>'+cat+'</td><td>'+conf+'</td><td><span class="inv-badge '+st.cls+'">'+st.label+'</span></td></tr>';
});
tbody.innerHTML=html;
var tp=document.getElementById("invTotalProducts"),so=document.getElementById("invStockOk"),sl=document.getElementById("invStockLow"),sout=document.getElementById("invStockOut");
if(tp)tp.textContent=totalUnits;
if(so)so.textContent=detectedCount;
if(sl)sl.textContent=zeroCount;
var shelvesWithDet=SHELVES.filter(function(s){return s.det>0;}).length;
if(sout)sout.textContent=shelvesWithDet+"/"+SHELVES.length;
var alertsList=document.getElementById("invAlertsList");
if(alertsList){
var alertsHtml="";
inventory.forEach(function(item){
if(item.qty<=0){
alertsHtml+='<div class="inv-alert-item stock-out-alert"><span class="inv-alert-icon">!</span><div><strong>'+item.name+'</strong> ('+item.section+')<br><small>0 detecciones | En catalogo: '+item.catalogQty+'</small></div></div>';
}
});
if(!alertsHtml)alertsHtml='<div class="inv-alert-ok">Todos los productos del catalogo tienen al menos una deteccion</div>';
alertsList.innerHTML=alertsHtml;
}
var ls=document.getElementById("invLastScan");
if(ls){var n=new Date();ls.textContent="Ultimo: "+n.getHours().toString().padStart(2,"0")+":"+n.getMinutes().toString().padStart(2,"0")+":"+n.getSeconds().toString().padStart(2,"0");}
updateDashboardAlerts();
}
function updateDashboardAlerts(){
var al=document.getElementById("alertsList");
if(!al)return;
if(!dataLoaded){
al.innerHTML='<div class="alert-item alert-warning"><span class="alert-icon">!</span><div><strong>Sin datos</strong><small>Abre el demo con un servidor local: python -m http.server 8000 --directory 3d-demo</small></div></div>';
return;
}
var html="";
var zeroItems=inventory.filter(function(i){return i.qty<=0;});
zeroItems.slice(0,5).forEach(function(item){
html+='<div class="alert-item alert-warning"><span class="alert-icon">!</span><div><strong>'+item.name+' ('+item.section+')</strong><small>Sin detecciones: 0/'+item.catalogQty+' unidades en catalogo</small></div></div>';
});
var detCount=inventory.filter(function(i){return i.qty>0;}).length;
if(detCount>0){
html+='<div class="alert-item alert-success"><span class="alert-icon">&#10003;</span><div><strong>'+detCount+' productos detectados de '+catalogProductCount()+' en catalogo</strong><small>'+totalDetections()+' detecciones en total</small></div></div>';
}
al.innerHTML=html;
}
function startContinuousScanning(){
if(scanCycleTimer)return;
var camIdx=0;
scanCycleTimer=setInterval(function(){
// Update scanning logs but keep inventory static (real data)
addRpiLog("[SCAN] "+CAMERAS_DATA[camIdx].name+" ("+CAMERAS_DATA[camIdx].type+") Estantes: "+CAMERAS_DATA[camIdx].covers.map(function(c){return SHELVES[c].name;}).join(", "));
// Refresh AI Summary minimally
updateAISummary();
camIdx=(camIdx+1)%4;
},8000);
}
function reloadData(){
// Recarga los JSON reales. No aleatoriza nada: los datos son precalculados.
addRpiLog("[ACTION] Recargando datos reales de estantes...");
fetchRealData().then(function(ok){
    if(ok)startScan();
});
}
function updateAISummary(){
var el=document.getElementById("aiSummaryContent");
if(!el)return;
if(!dataLoaded){
el.innerHTML='<div class="ai-report"><div class="ai-section"><h4>Sin datos</h4><p class="ai-text">No se pudieron cargar detection_data.json, real_inventory.json ni shelf_products.json. Abre el demo con un servidor local: <code>python -m http.server 8000 --directory 3d-demo</code></p></div></div>';
var st0=document.getElementById("aiStatusText");
if(st0)st0.textContent="Sin datos: abre el demo con un servidor local";
return;
}
var totalUnits=0,detectedCount=0,zeroItems=[];
inventory.forEach(function(item){
totalUnits+=item.qty;
if(item.qty>0)detectedCount++;
else zeroItems.push(item);
});
var coverage=catalogCoverage();
var avgConf=weightedAvgConfidence();
var shelvesWithDet=SHELVES.filter(function(s){return s.det>0;}).length;
var now=new Date();
var timeStr=now.getHours().toString().padStart(2,"0")+":"+now.getMinutes().toString().padStart(2,"0")+":"+now.getSeconds().toString().padStart(2,"0");
var html='<div class="ai-report">';
html+='<div class="ai-report-header"><span class="ai-report-time">Actualizado: '+timeStr+'</span></div>';
html+='<div class="ai-section"><h4>Estado General del Inventario</h4>';
html+='<div class="ai-metrics"><div class="ai-metric"><span class="ai-metric-val">'+totalUnits+'</span><span class="ai-metric-label">Unidades detectadas</span></div>';
html+='<div class="ai-metric"><span class="ai-metric-val ai-val-blue">'+coverage+'%</span><span class="ai-metric-label">Cobertura del catalogo</span></div>';
html+='<div class="ai-metric"><span class="ai-metric-val ai-val-green">'+detectedCount+'</span><span class="ai-metric-label">Productos detectados</span></div>';
html+='<div class="ai-metric"><span class="ai-metric-val ai-val-red">'+zeroItems.length+'</span><span class="ai-metric-label">Sin detecciones</span></div></div></div>';
html+='<div class="ai-section"><h4>Deteccion YOLOv8-World v2 (Datos Reales)</h4>';
html+='<p class="ai-text">Los archivos <code>detection_data.json</code> y <code>real_inventory.json</code> provienen de la ejecucion de <strong>YOLOv8-World v2</strong> sobre los 8 estantes del demo, registrando <strong>'+totalUnits+' detecciones</strong> en total. '+shelvesWithDet+' de 8 estantes tienen al menos una deteccion. Confianza media ponderada: <strong>'+(avgConf!=null?avgConf+"%":"—")+'</strong> (umbral 0.05).</p></div>';
if(zeroItems.length>0){
html+='<div class="ai-section ai-section-alert"><h4>Productos sin detecciones</h4><ul class="ai-crit-list">';
zeroItems.slice(0,8).forEach(function(item){
html+='<li class="ai-crit-item"><strong>'+item.name+'</strong> ('+item.section+') &mdash; 0/'+item.catalogQty+' uds en catalogo <span class="ai-crit-badge stock-out">Sin detecciones</span></li>';
});
if(zeroItems.length>8)html+='<li class="ai-crit-item">y '+(zeroItems.length-8)+' mas sin detecciones.</li>';
html+='</ul></div>';
}
html+='<div class="ai-section"><h4>Detecciones por Seccion</h4><div class="ai-section-grid">';
var sections={};
inventory.forEach(function(item){
if(!sections[item.section])sections[item.section]={total:0,items:0};
sections[item.section].total+=item.qty;
sections[item.section].items++;
});
Object.keys(sections).forEach(function(sec){
var s=sections[sec];
var pct=totalUnits>0?Math.round((s.total/totalUnits)*100):0;
var cls=s.total===0?"ai-sec-crit":"ai-sec-ok";
html+='<div class="ai-sec-card '+cls+'"><span class="ai-sec-name">'+sec+'</span><div class="ai-sec-bar"><div class="ai-sec-fill" style="width:'+pct+'%"></div></div><span class="ai-sec-pct">'+pct+'% ('+s.total+')</span></div>';
});
html+='</div></div>';
html+='<div class="ai-section"><h4>Recomendaciones</h4><ul class="ai-rec-list">';
if(zeroItems.length>0)html+='<li>Revisar los estantes con productos sin detecciones ('+zeroItems.length+' productos): verificar la imagen con deteccion y la posicion de la camara.</li>';
if(avgConf!=null&&avgConf<30)html+='<li>Confianza media '+avgConf+'% (YOLOv8-World open-vocabulary, umbral 0.05): verificar las detecciones de baja confianza en la imagen con deteccion.</li>';
html+='<li>Nota: la cantidad detectada puede superar la del catalogo porque real_detect.py asigna nombres por posicion y cicla el catalogo; no es un nivel de stock.</li>';
html+='<li>Siguiente escaneo programado en 8 segundos.</li>';
html+='</ul></div>';
html+='</div>';
el.innerHTML=html;
var statusText=document.getElementById("aiStatusText");
if(statusText){
if(zeroItems.length>0)statusText.textContent="Atencion: "+zeroItems.length+" productos sin detecciones";
else statusText.textContent="Inventario estable | "+totalUnits+" detecciones";
}
}
var rpiStats={cpu:42,ram:58,temp:51,npu:67};
function updateRpiUI(){
// Telemetria simulada (el panel dice "Simulacion"): variacion determinista
// suave alrededor de los valores base, sin numeros aleatorios.
var t=Date.now()/9000;
rpiStats.cpu=Math.max(15,Math.min(95,42+Math.round(6*Math.sin(t))));
rpiStats.ram=Math.max(40,Math.min(85,58+Math.round(3*Math.sin(t*1.3))));
rpiStats.temp=Math.max(38,Math.min(72,51+Math.round(2*Math.sin(t*0.7))));
rpiStats.npu=Math.max(20,Math.min(98,67+Math.round(8*Math.sin(t*1.7))));
var els=[
{bar:"rpiCpu",val:"rpiCpuVal",v:rpiStats.cpu,suffix:"%"},
{bar:"rpiRam",val:"rpiRamVal",v:rpiStats.ram,suffix:"%"},
{bar:"rpiTemp",val:"rpiTempVal",v:rpiStats.temp,suffix:"C"},
{bar:"rpiNpu",val:"rpiNpuVal",v:rpiStats.npu,suffix:"%"}
];
els.forEach(function(e){
var barEl=document.getElementById(e.bar);
var valEl=document.getElementById(e.val);
if(barEl)barEl.style.width=Math.round(e.v)+"%";
if(valEl)valEl.textContent=Math.round(e.v)+e.suffix;
});
for(var i=0;i<4;i++){
var fpsEl=document.getElementById("rpiCamFps"+i);
if(fpsEl)fpsEl.textContent="Simulado";
}
var led=document.getElementById("rpiHatLed");
if(led)led.classList.toggle("rpi-led-blink");
var gpioLed=document.getElementById("rpiGpioLed");
if(gpioLed)gpioLed.classList.toggle("rpi-gpio-active");
}
function addRpiLog(msg){
var log=document.getElementById("rpiLog");
if(!log)return;
var entry=document.createElement("div");
entry.className="rpi-log-entry rpi-log-new";
var now=new Date();
entry.textContent="["+now.getHours().toString().padStart(2,"0")+":"+now.getMinutes().toString().padStart(2,"0")+":"+now.getSeconds().toString().padStart(2,"0")+"] "+msg;
log.appendChild(entry);
log.scrollTop=log.scrollHeight;
if(log.children.length>50)log.removeChild(log.children[0]);
}
var scene,camera,renderer,controls;
var shelfMeshes=[],camMeshGroups=[],labelEls=[],camLabelEls=[];
var raycaster,mouse;
var isLoaded=false,time=0;
function init(){
// La carga de datos no depende del 3D: se intenta aunque WebGL falle.
initInventory();
startContinuousScanning();
setInterval(updateRpiUI,2000);
var logIdx=0;
setInterval(function(){
var msgs=[
"[SIM] Frame simulado en UI: "+totalDetections()+" objetos",
"[SIM] Demo 3D activa con datos reales de detection_data.json",
"[MEM] Buffer simulado: 4/4 camaras",
"[NET] Inventario cargado desde real_inventory.json",
"[TEMP] Temp simulada: "+Math.round(rpiStats.temp)+"C",
"[CAM] Enfocado a estante "+SHELVES[logIdx%SHELVES.length].name
];
addRpiLog(msgs[logIdx%msgs.length]);
logIdx++;
},5000);
try{
var canvas=document.getElementById("canvas3d");
scene=new THREE.Scene();
scene.background=new THREE.Color(0x0a0d16);
scene.fog=new THREE.FogExp2(0x0a0d16,0.012);
camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,0.1,100);
camera.position.set(0,6,12);
renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true});
renderer.setSize(innerWidth,innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.3;
controls=new THREE.OrbitControls(camera,renderer.domElement);
controls.enableDamping=true;
controls.dampingFactor=0.08;
controls.minDistance=4;
controls.maxDistance=20;
controls.maxPolarAngle=Math.PI/2.05;
controls.target.set(0,1,-1);
raycaster=new THREE.Raycaster();
mouse=new THREE.Vector2();
buildStore();addLighting();buildAllShelves();buildAllCameras();buildDecorations();
addEventListener("resize",onResize);
canvas.addEventListener("click",onClick);
canvas.addEventListener("mousemove",onMouseMove);
for(var i=0;i<SHELVES.length;i++)labelEls.push(document.getElementById("label3d_"+i));
for(var j=0;j<CAMERAS_DATA.length;j++)camLabelEls.push(document.getElementById("camLabel"+j));
animate();simulateLoading();
}catch(err){
document.getElementById("loadingScreen").classList.add("hidden");
document.getElementById("topBar").classList.add("visible");
}
}
function simulateLoading(){
var bar=document.getElementById("loadingBarFill");
var steps=["ls1","ls2","ls3","ls4"];
var progress=0,stepIdx=0;
var iv=setInterval(function(){
progress+=12;
if(progress>(stepIdx+1)*25&&stepIdx<steps.length){
var el=document.getElementById(steps[stepIdx]);
if(el){el.classList.remove("active");el.classList.add("done");}
stepIdx++;
if(stepIdx<steps.length){var next=document.getElementById(steps[stepIdx]);if(next)next.classList.add("active");}
}
if(progress>=100){
progress=100;clearInterval(iv);
setTimeout(function(){
document.getElementById("loadingScreen").classList.add("hidden");
document.getElementById("topBar").classList.add("visible");
document.getElementById("hudHint").classList.add("visible");
isLoaded=true;animateIntroCamera();
},300);
}
bar.style.width=progress+"%";
},120);
}
function animateIntroCamera(){
var s={x:0,y:10,z:16},e={x:2,y:5,z:10};
var dur=2500,st=Date.now();
camera.position.set(s.x,s.y,s.z);
(function step(){
var t=Math.min((Date.now()-st)/dur,1),ease=1-Math.pow(1-t,3);
camera.position.set(s.x+(e.x-s.x)*ease,s.y+(e.y-s.y)*ease,s.z+(e.z-s.z)*ease);
if(t<1)requestAnimationFrame(step);
})();
}
function buildStore(){
var floorMat=new THREE.MeshStandardMaterial({color:0x1a1e2e,roughness:0.8,metalness:0.05});
var floor=new THREE.Mesh(new THREE.PlaneGeometry(18,14),floorMat);
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
var tileMat=new THREE.MeshStandardMaterial({color:0x222640,roughness:0.9,metalness:0});
var tiles=new THREE.Mesh(new THREE.PlaneGeometry(17.8,13.8),tileMat);
tiles.rotation.x=-Math.PI/2;tiles.position.y=0.001;tiles.receiveShadow=true;scene.add(tiles);
var grid=new THREE.GridHelper(18,36,0x1c2038,0x151828);
grid.position.y=0.005;scene.add(grid);
var wallMat=new THREE.MeshStandardMaterial({color:0x181c2e,roughness:0.85,metalness:0.05});
var bw=new THREE.Mesh(new THREE.PlaneGeometry(18,5.5),wallMat);bw.position.set(0,2.75,-7);bw.receiveShadow=true;scene.add(bw);
var lw=new THREE.Mesh(new THREE.PlaneGeometry(14,5.5),wallMat);lw.position.set(-9,2.75,0);lw.rotation.y=Math.PI/2;lw.receiveShadow=true;scene.add(lw);
var rw=new THREE.Mesh(new THREE.PlaneGeometry(14,5.5),wallMat);rw.position.set(9,2.75,0);rw.rotation.y=-Math.PI/2;rw.receiveShadow=true;scene.add(rw);
var fw1=new THREE.Mesh(new THREE.PlaneGeometry(6,5.5),wallMat);fw1.position.set(-6,2.75,7);fw1.rotation.y=Math.PI;scene.add(fw1);
var fw2=new THREE.Mesh(new THREE.PlaneGeometry(6,5.5),wallMat);fw2.position.set(6,2.75,7);fw2.rotation.y=Math.PI;scene.add(fw2);
var ceil=new THREE.Mesh(new THREE.PlaneGeometry(18,14),new THREE.MeshStandardMaterial({color:0x151830,roughness:0.9}));
ceil.position.y=5.5;ceil.rotation.x=Math.PI/2;scene.add(ceil);
var baseMat=new THREE.MeshBasicMaterial({color:0x4f7fff});
scene.add(new THREE.Mesh(new THREE.BoxGeometry(18,0.03,0.02),baseMat).translateY(0.015).translateZ(-6.98));
scene.add(new THREE.Mesh(new THREE.BoxGeometry(0.02,0.03,14),baseMat).translateY(0.015).translateX(-8.98));
scene.add(new THREE.Mesh(new THREE.BoxGeometry(0.02,0.03,14),baseMat).translateY(0.015).translateX(8.98));
}
function addLighting(){
scene.add(new THREE.AmbientLight(0xb0bcdd,0.7));
scene.add(new THREE.HemisphereLight(0x80a0ff,0x2a2d3c,0.5));
for(var row=-1;row<=1;row+=2){
for(var col=-1;col<=1;col++){
var fl=new THREE.RectAreaLight(0xdde4ff,3,2.5,0.15);
fl.position.set(col*3,5.45,row*2.5);fl.rotation.x=Math.PI/2;scene.add(fl);
var tube=new THREE.Mesh(new THREE.BoxGeometry(2.5,0.04,0.12),new THREE.MeshBasicMaterial({color:0xccd4ee}));
tube.position.set(col*3,5.46,row*2.5);scene.add(tube);
}
}
var spotCols=[0x4f7fff,0x34d399,0xa78bfa,0xfb923c];
for(var i=0;i<4;i++){
var sp=new THREE.SpotLight(spotCols[i],0.8,16,Math.PI/4,0.5,0.8);
sp.position.set(-4.5+i*3,5.2,-1.5);sp.target.position.set(-4.5+i*3,0,-2);
sp.castShadow=true;sp.shadow.mapSize.set(512,512);scene.add(sp);scene.add(sp.target);
}
scene.add(new THREE.PointLight(0xffffff,0.5,25).translateY(4).translateZ(4));
scene.add(new THREE.PointLight(0x6080ff,0.3,20).translateY(3).translateZ(8));
}
function buildAllShelves(){
var edgeCols=[0x4f7fff,0x34d399,0xa78bfa,0xfb923c,0x22d3ee,0xf87171,0x60a5fa,0xfbbf24];
var cats=["ABARROTES","BEBIDAS","SNACKS","LIMPIEZA","LACTEOS","DULCES","HIGIENE","CEREALES"];
var productPalettes=[
["#e74c3c","#f39c12","#27ae60","#3498db","#9b59b6","#e67e22","#1abc9c","#c0392b"],
["#2ecc71","#e74c3c","#f1c40f","#3498db","#e67e22","#1abc9c","#9b59b6","#d35400"],
["#f1c40f","#e74c3c","#9b59b6","#2ecc71","#e67e22","#3498db","#c0392b","#1abc9c"],
["#3498db","#27ae60","#f39c12","#e74c3c","#8e44ad","#16a085","#d35400","#2980b9"],
["#ecf0f1","#3498db","#f39c12","#e74c3c","#2ecc71","#ecf0f1","#f1c40f","#bdc3c7"],
["#e74c3c","#f1c40f","#e67e22","#9b59b6","#2ecc71","#3498db","#c0392b","#f39c12"],
["#1abc9c","#3498db","#ecf0f1","#9b59b6","#2ecc71","#f39c12","#e67e22","#27ae60"],
["#f39c12","#e74c3c","#27ae60","#3498db","#f1c40f","#9b59b6","#e67e22","#2ecc71"]
];
SHELVES.forEach(function(d,i){
var g=new THREE.Group();g.position.set(d.pos.x,0,d.pos.z);
var frameMat=new THREE.MeshStandardMaterial({color:0x3a3f55,roughness:0.3,metalness:0.8});
var boardMat=new THREE.MeshStandardMaterial({color:0x4a4f68,roughness:0.5,metalness:0.4});
var backMat=new THREE.MeshStandardMaterial({color:0x282c42,roughness:0.85,metalness:0.1});
var supGeo=new THREE.BoxGeometry(0.05,2.6,0.05);
[[-1,0],[1,0]].forEach(function(p){var s=new THREE.Mesh(supGeo,frameMat);s.position.set(p[0],1.3,p[1]);s.castShadow=true;g.add(s);});
var bGeo=new THREE.BoxGeometry(2.1,0.035,0.45);
for(var lv=0;lv<4;lv++){var b=new THREE.Mesh(bGeo,boardMat);b.position.set(0,0.3+lv*0.7,0);b.castShadow=true;b.receiveShadow=true;g.add(b);}
var tb=new THREE.Mesh(bGeo,boardMat);tb.position.set(0,2.6,0);tb.castShadow=true;g.add(tb);
g.add(new THREE.Mesh(new THREE.PlaneGeometry(2.1,2.6),backMat).translateZ(-0.22).translateY(1.3));
var pal=productPalettes[i];
for(var lv3=0;lv3<4;lv3++){
for(var px2=0;px2<6;px2++){
var prodCol=parseInt(pal[px2%pal.length].replace("#",""),16);
var prodBox=new THREE.Mesh(new THREE.BoxGeometry(0.18+((px2+lv3)%4)*0.02,0.25+((px2*3+lv3)%5)*0.04,0.15+((px2+lv3)%3)*0.02),new THREE.MeshStandardMaterial({color:prodCol,roughness:0.5,metalness:0.15}));
prodBox.position.set(-0.75+px2*0.32,0.5+lv3*0.7,0.05);prodBox.castShadow=true;g.add(prodBox);
}
}
var hb=new THREE.Mesh(new THREE.BoxGeometry(2.2,2.7,0.5),new THREE.MeshBasicMaterial({color:edgeCols[i],transparent:true,opacity:0}));
hb.position.set(0,1.3,0);hb.userData={shelfId:i,type:"shelf"};g.add(hb);shelfMeshes.push(hb);
var sc=document.createElement("canvas");sc.width=256;sc.height=40;
var ctx=sc.getContext("2d");ctx.fillStyle="#0e1019";ctx.fillRect(0,0,256,40);
ctx.fillStyle="#"+edgeCols[i].toString(16).padStart(6,"0");
ctx.font="bold 18px Inter,sans-serif";ctx.textAlign="center";ctx.fillText(cats[i],128,28);
var signMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sc)});
g.add(new THREE.Mesh(new THREE.PlaneGeometry(1,0.16),signMat).translateY(2.72).translateZ(0.04));
var eGeo=new THREE.EdgesGeometry(new THREE.BoxGeometry(2.15,2.65,0.5));
g.add(new THREE.LineSegments(eGeo,new THREE.LineBasicMaterial({color:edgeCols[i],transparent:true,opacity:0.12})).translateY(1.3));
scene.add(g);
});
}
function buildAllCameras(){
var bodyMat=new THREE.MeshStandardMaterial({color:0x3c4058,roughness:0.2,metalness:0.95});
var lensMat=new THREE.MeshStandardMaterial({color:0x111320,roughness:0.1,metalness:1});
CAMERAS_DATA.forEach(function(cd){
var cg=new THREE.Group();cg.position.set(cd.pos.x,cd.pos.y,cd.pos.z);
// Base dome
var dome=new THREE.Mesh(new THREE.SphereGeometry(0.25,24,24,0,Math.PI*2,0,Math.PI/2),bodyMat);
dome.rotation.x=Math.PI;cg.add(dome);
// Protective ring
var ring=new THREE.Mesh(new THREE.TorusGeometry(0.26,0.02,8,30),bodyMat);
ring.rotation.x=Math.PI/2;cg.add(ring);
// Lens inside
var lens=new THREE.Mesh(new THREE.SphereGeometry(0.12,16,16),lensMat);
lens.position.y=-0.12;cg.add(lens);
// Status LED
var led=new THREE.Mesh(new THREE.SphereGeometry(0.015,8,8),new THREE.MeshBasicMaterial({color:0xf87171}));
led.position.set(0.12,-0.1,0.05);cg.add(led);
// Aura effect (Projected glow)
var auraGeo=new THREE.CircleGeometry(1.5,32);
var auraMat=new THREE.MeshBasicMaterial({color:cd.color,transparent:true,opacity:0.15,side:THREE.DoubleSide});
var aura=new THREE.Mesh(auraGeo,auraMat);
aura.rotation.x=-Math.PI/2;aura.position.y=-cd.pos.y+0.02;cg.add(aura);
// Volumetric light beam (cone)
var beamMat=new THREE.MeshBasicMaterial({color:cd.color,transparent:true,opacity:0.04,side:THREE.DoubleSide,depthWrite:false});
var beam=new THREE.Mesh(new THREE.ConeGeometry(1.6,4.5,24,1,true),beamMat);
beam.position.y=-2.25;cg.add(beam);
scene.add(cg);camMeshGroups.push({group:cg,led:led,beam:aura,aura:aura});
});
}
function buildDecorations(){
var cMat=new THREE.MeshStandardMaterial({color:0x2a2d3e,roughness:0.4,metalness:0.6});
var counter=new THREE.Mesh(new THREE.BoxGeometry(3.5,1.05,0.9),cMat);counter.position.set(-5,0.525,5.5);counter.castShadow=true;counter.receiveShadow=true;scene.add(counter);
var reg=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.4,0.45),new THREE.MeshStandardMaterial({color:0x1a1d2c,roughness:0.2,metalness:0.8}));reg.position.set(-5,1.25,5.5);reg.castShadow=true;scene.add(reg);
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(0.4,0.28),new THREE.MeshBasicMaterial({color:0x1e90ff})).translateX(-5).translateY(1.38).translateZ(5.27));
var dfMat=new THREE.MeshStandardMaterial({color:0x3a3d50,roughness:0.4,metalness:0.7});
scene.add(new THREE.Mesh(new THREE.BoxGeometry(3.2,4,0.08),dfMat).translateY(2).translateZ(7));
var glassMat=new THREE.MeshStandardMaterial({color:0x8ab4f8,transparent:true,opacity:0.15,roughness:0,metalness:0.9});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(1.5,3.6),glassMat).translateX(-0.75).translateY(1.9).translateZ(7.02));
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(1.5,3.6),glassMat).translateX(0.75).translateY(1.9).translateZ(7.02));
var ssc=document.createElement("canvas");ssc.width=512;ssc.height=128;
var sctx=ssc.getContext("2d");var gr=sctx.createLinearGradient(0,0,512,0);
gr.addColorStop(0,"#4f7fff");gr.addColorStop(1,"#a78bfa");
sctx.fillStyle=gr;sctx.fillRect(0,0,512,128);
sctx.fillStyle="#fff";sctx.font="bold 36px Inter,sans-serif";sctx.textAlign="center";sctx.fillText("RETAIL VISION AI",256,50);
sctx.font="20px Inter,sans-serif";sctx.fillStyle="rgba(255,255,255,0.85)";sctx.fillText("Samsung Innovation Campus",256,90);
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(4.5,1.1),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(ssc)})).translateY(4.8).translateZ(-6.95));
var gondMat=new THREE.MeshStandardMaterial({color:0x3a3f55,roughness:0.4,metalness:0.6});
for(var gx=-1;gx<=1;gx+=2){
var gond=new THREE.Mesh(new THREE.BoxGeometry(4,0.8,0.5),gondMat);gond.position.set(gx*3,0.4,3);gond.castShadow=true;scene.add(gond);
for(var px=0;px<6;px++){
var pCol=[0xf87171,0x34d399,0xfbbf24,0x60a5fa,0xa78bfa,0xfb923c][px];
var prod=new THREE.Mesh(new THREE.BoxGeometry(0.25,0.35,0.2),new THREE.MeshStandardMaterial({color:pCol,roughness:0.5,metalness:0.2}));
prod.position.set(gx*3-1.2+px*0.5,0.97,3);prod.castShadow=true;scene.add(prod);
}
}
var fridgeMat=new THREE.MeshStandardMaterial({color:0x2c3048,roughness:0.3,metalness:0.7});
var fridge=new THREE.Mesh(new THREE.BoxGeometry(0.6,2.4,3),fridgeMat);fridge.position.set(8.65,1.2,-4);fridge.castShadow=true;scene.add(fridge);
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(0.01,2.2,2.8),new THREE.MeshStandardMaterial({color:0x60a5fa,transparent:true,opacity:0.12,roughness:0,metalness:0.9})).translateX(8.34).translateY(1.2).translateZ(-4));
}
var hoveredShelf=null;
function onClick(e){
if(!isLoaded)return;
mouse.x=(e.clientX/innerWidth)*2-1;mouse.y=-(e.clientY/innerHeight)*2+1;
raycaster.setFromCamera(mouse,camera);
var hits=raycaster.intersectObjects(shelfMeshes);
if(hits.length>0&&hits[0].object.userData.type==="shelf")openModal(hits[0].object.userData.shelfId);
}
function onMouseMove(e){
if(!isLoaded)return;
mouse.x=(e.clientX/innerWidth)*2-1;mouse.y=-(e.clientY/innerHeight)*2+1;
raycaster.setFromCamera(mouse,camera);
var hits=raycaster.intersectObjects(shelfMeshes);
if(hits.length>0&&hits[0].object.userData.type==="shelf"){
document.body.style.cursor="pointer";
if(hoveredShelf!==hits[0].object.userData.shelfId){resetHighlights();hoveredShelf=hits[0].object.userData.shelfId;hits[0].object.material.opacity=0.08;}
return;
}
document.body.style.cursor="default";
if(hoveredShelf!==null){resetHighlights();hoveredShelf=null;}
}
function resetHighlights(){shelfMeshes.forEach(function(m){m.material.opacity=0;});}
var modalOverlay=document.getElementById("modalOverlay");
function openModal(sid){
var d=SHELVES[sid];if(!d)return;
document.getElementById("modalTitle").textContent=d.name+" | Deteccion AI";
document.getElementById("modalDetCount").textContent=d.det;
document.getElementById("modalConf").textContent=(d.conf?d.conf+"%":"—");
document.getElementById("modalTime").textContent=d.time;
document.getElementById("modalModel").textContent="YOLOv8-World v2";
document.getElementById("modalRes").textContent=d.imgsz;
document.getElementById("modalImageDetected").src=d.imgDet;
document.getElementById("modalImageOriginal").src=d.imgOrig;
document.getElementById("tabDetected").classList.add("active");
document.getElementById("tabOriginal").classList.remove("active");
document.getElementById("modalImageDetected").classList.add("active");
document.getElementById("modalImageOriginal").classList.remove("active");
var pl=document.getElementById("productList");pl.innerHTML="";
var colors=["#4f7fff","#34d399","#a78bfa","#fb923c","#60a5fa","#f87171","#22d3ee","#fbbf24"];
if(!dataLoaded){
pl.innerHTML='<div class="product-empty">Sin datos: abre el demo con un servidor local (python -m http.server 8000 --directory 3d-demo).</div>';
}else{
if(d.det===0){
pl.innerHTML+='<div class="product-empty">Sin detecciones: ningun producto del catalogo se detecto en este estante.</div>';
}
d.products.forEach(function(p,i){
var invItem=inventory.find(function(it){return it.name===p&&it.shelfId===sid;});
var qtyStr=invItem?(" ("+invItem.qty+" uds)"):"";
var conf=(invItem&&invItem.avgConfidence&&invItem.avgConfidence>0)?(invItem.avgConfidence*100).toFixed(1)+"%":"—";
pl.innerHTML+='<div class="product-item"><span class="product-dot" style="background:'+colors[i%8]+'"></span><span class="product-name">'+p+qtyStr+'</span><span class="product-conf">'+conf+'</span></div>';
});
}
modalOverlay.classList.add("active");controls.enabled=false;
}
function closeModal(){modalOverlay.classList.remove("active");controls.enabled=true;}
document.getElementById("modalClose").addEventListener("click",closeModal);
modalOverlay.addEventListener("click",function(e){if(e.target===modalOverlay)closeModal();});
document.getElementById("tabDetected").addEventListener("click",function(){
document.getElementById("tabDetected").classList.add("active");document.getElementById("tabOriginal").classList.remove("active");
document.getElementById("modalImageDetected").classList.add("active");document.getElementById("modalImageOriginal").classList.remove("active");
});
document.getElementById("tabOriginal").addEventListener("click",function(){
document.getElementById("tabOriginal").classList.add("active");document.getElementById("tabDetected").classList.remove("active");
document.getElementById("modalImageOriginal").classList.add("active");document.getElementById("modalImageDetected").classList.remove("active");
});
function closePanels(except){
["dashboard","inventoryPanel","rpiPanel","sidebar","aiPanel"].forEach(function(p){if(p!==except)document.getElementById(p).classList.remove("open");});
}
document.getElementById("btnToggleInfo").addEventListener("click",function(){closePanels("sidebar");document.getElementById("sidebar").classList.toggle("open");});
document.getElementById("sidebarClose").addEventListener("click",function(){document.getElementById("sidebar").classList.remove("open");});
document.getElementById("btnToggleDashboard").addEventListener("click",function(){closePanels("dashboard");document.getElementById("dashboard").classList.toggle("open");});
document.getElementById("dashClose").addEventListener("click",function(){document.getElementById("dashboard").classList.remove("open");});
document.getElementById("btnToggleInventory").addEventListener("click",function(){closePanels("inventoryPanel");document.getElementById("inventoryPanel").classList.toggle("open");updateInventoryUI();});
document.getElementById("inventoryClose").addEventListener("click",function(){document.getElementById("inventoryPanel").classList.remove("open");});
document.getElementById("btnToggleRpi").addEventListener("click",function(){closePanels("rpiPanel");document.getElementById("rpiPanel").classList.toggle("open");});
document.getElementById("rpiClose").addEventListener("click",function(){document.getElementById("rpiPanel").classList.remove("open");});
document.getElementById("btnToggleAI").addEventListener("click",function(){closePanels("aiPanel");document.getElementById("aiPanel").classList.toggle("open");updateAISummary();});
document.getElementById("btnReloadData").addEventListener("click",reloadData);
document.getElementById("aiClose").addEventListener("click",function(){document.getElementById("aiPanel").classList.remove("open");});
document.getElementById("btnRunScan").addEventListener("click",startScan);
document.getElementById("scanClose").addEventListener("click",function(){document.getElementById("scanOverlay").classList.remove("active");});
function startScan(){
if(!dataLoaded){showDataWarning();return;}
var ov=document.getElementById("scanOverlay");ov.classList.add("active");
document.getElementById("scanResults").style.display="none";
var bar=document.getElementById("scanBarFill"),pct=document.getElementById("scanPercent");
bar.style.width="0%";pct.textContent="0%";
for(var i=0;i<4;i++){var el=document.getElementById("scanCam"+i);el.className="scan-cam";el.innerHTML='<span class="sc-dot"></span> CAM-0'+(i+1)+': Esperando';}
var progress=0,camIdx=0;
var camNames=["CAM-01: Pasillo 1","CAM-02: Pasillo 2","CAM-03: Pasillo 3","CAM-04: Perimetral"];
var camDets=[camDetections(0),camDetections(1),camDetections(2),camDetections(3)];
var t0=Date.now();
var iv=setInterval(function(){
progress+=4;
var newCam=Math.floor(progress/25);
if(newCam>camIdx&&camIdx<4){var prev=document.getElementById("scanCam"+camIdx);prev.className="scan-cam done";prev.innerHTML='<span class="sc-dot"></span> '+camNames[camIdx]+': '+camDets[camIdx]+' detectados';camIdx=newCam;}
if(camIdx<4){var cur=document.getElementById("scanCam"+camIdx);cur.className="scan-cam scanning";cur.innerHTML='<span class="sc-dot"></span> '+camNames[camIdx]+': Escaneando';}
if(progress>=100){
progress=100;clearInterval(iv);
if(camIdx<=3){var last=document.getElementById("scanCam"+Math.min(camIdx,3));last.className="scan-cam done";last.innerHTML='<span class="sc-dot"></span> '+camNames[Math.min(camIdx,3)]+': '+camDets[Math.min(camIdx,3)]+' detectados';}
setTimeout(function(){
var total=camDets.reduce(function(a,b){return a+b;},0);
var elapsed=((Date.now()-t0)/1000).toFixed(1)+"s";
var cov=catalogCoverage();
document.getElementById("srTotal").textContent=total;
document.getElementById("srSkus").textContent=uniqueDetectedCount();
document.getElementById("srOcc").textContent=cov+"%";
document.getElementById("srTime").textContent=elapsed;
document.getElementById("scanResults").style.display="block";
document.getElementById("kpiTotal").textContent=total;
document.getElementById("kpiSkus").textContent=uniqueDetectedCount();
document.getElementById("kpiOcc").textContent=cov+"%";
simulateSales();updateInventoryUI();updateAISummary();
addRpiLog("[SCAN] Escaneo completo: "+total+" productos, "+uniqueDetectedCount()+" clases, cobertura "+cov+"% en "+elapsed);
},400);
}
bar.style.width=Math.min(progress,100)+"%";pct.textContent=Math.floor(Math.min(progress,100))+"%";
},80);
}
document.getElementById("btnResetCamera").addEventListener("click",function(){animateIntroCamera();controls.target.set(0,1,-1);});
document.addEventListener("keydown",function(e){
if(e.key==="Escape"){
if(modalOverlay.classList.contains("active"))closeModal();
else if(document.getElementById("scanOverlay").classList.contains("active"))document.getElementById("scanOverlay").classList.remove("active");
else closePanels();
}
});
function updateLabels(){
SHELVES.forEach(function(d,i){
var el=labelEls[i];if(!el)return;
var p=new THREE.Vector3(d.pos.x,d.pos.y+1.6,d.pos.z);p.project(camera);
var x=(p.x*0.5+0.5)*innerWidth,y=(-p.y*0.5+0.5)*innerHeight;
if(p.z<1&&x>-100&&x<innerWidth+100&&y>-50&&y<innerHeight+100){el.style.display="flex";el.style.left=x+"px";el.style.top=y+"px";el.style.transform="translate(-50%,-100%)";}
else{el.style.display="none";}
});
CAMERAS_DATA.forEach(function(cd,i){
var el=camLabelEls[i];if(!el)return;
var p=new THREE.Vector3(cd.pos.x,cd.pos.y+0.3,cd.pos.z);p.project(camera);
var x=(p.x*0.5+0.5)*innerWidth,y=(-p.y*0.5+0.5)*innerHeight;
if(p.z<1&&x>-50&&x<innerWidth+50&&y>-50&&y<innerHeight+50){el.style.display="block";el.style.left=x+"px";el.style.top=y+"px";el.style.transform="translate(-50%,-100%)";}
else{el.style.display="none";}
});
}
function animate(){
requestAnimationFrame(animate);time+=0.01;controls.update();
camMeshGroups.forEach(function(c,i){
if(c.led)c.led.material.color.setHex(Math.sin(time*3+i)>0?0xf87171:0x441111);
if(c.aura)c.aura.material.opacity=0.1+Math.sin(time*2+i)*0.05;
if(c.group&&c.aura){c.aura.scale.setScalar(1+Math.sin(time*1.5+i)*0.1);}
});
if(isLoaded)updateLabels();
renderer.render(scene,camera);
}
function onResize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
init();
})();
