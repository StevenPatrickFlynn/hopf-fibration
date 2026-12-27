/*
Required Notice: The Hopf fibration — Copyright © 2026 Steven Flynn.
PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
Embedded educational works: CC BY-NC 4.0 — https://creativecommons.org/licenses/by-nc/4.0/
*/
(function () {
'use strict';
const $=id=>document.getElementById(id), M=HopfMath, CLIP=6, FIBRE_CLIP=16, SEGMENTS=320, SIDES=8, MAX_PINS=12, TRAIL_COUNT=12, MAX_TRACERS=20;
const S={point:[-Math.cos(25*Math.PI/180)*Math.sqrt(3)/2,-Math.cos(25*Math.PI/180)*.5,Math.sin(25*Math.PI/180)],longitude:-150,pins:[],selectedPin:-1,trailMode:'off',tracerCount:8};
let renderer,baseRenderer;
if(typeof THREE==='undefined'||!THREE.OrbitControls) { $('nogl').hidden=false; return; }
try { renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true}); baseRenderer=new THREE.WebGLRenderer({canvas:$('base'),antialias:true}); } catch(error) { $('nogl').hidden=false; return; }
for(const r of [renderer,baseRenderer]) r.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
const scene=new THREE.Scene(), baseScene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(40,1,.03,100); camera.up.set(0,0,1); camera.position.set(...HopfClearAngle.openingCamera);
const controls=new THREE.OrbitControls(camera,$('view')); controls.enableDamping=true; controls.dampingFactor=.1; controls.minDistance=2; controls.maxDistance=24; controls.saveState();
// Look up at the equator for the one-pin exercise so the whole path to S faces us.
const southPoleExample=!globalThis.HopfLesson&&location.hash==='#south-pole';
const baseCamera=new THREE.OrthographicCamera(-1.7,1.7,1.35,-1.35,.01,30);
baseCamera.up.set(0,0,1); baseCamera.position.set(0,-3.2,southPoleExample?-2.4:2.4); baseCamera.lookAt(0,0,0);
// Only explicit editing gestures take precedence over camera rotation.
let baseControls, drag=null;
const raycaster=new THREE.Raycaster(), ndc=new THREE.Vector2(), sphere=new THREE.Sphere(new THREE.Vector3(),1), hit=new THREE.Vector3();
function pointerPoint(event,clampToLimb) {
  const box=$('base').getBoundingClientRect(); ndc.set(2*(event.clientX-box.left)/box.width-1,1-2*(event.clientY-box.top)/box.height); raycaster.setFromCamera(ndc,baseCamera);
  const intersection=raycaster.ray.intersectSphere(sphere,hit);
  if(intersection) return intersection.clone().normalize().toArray();
  if(!clampToLimb) return null;
  // Closest point on the ray gives a continuous silhouette when dragged outside.
  raycaster.ray.closestPointToPoint(sphere.center,hit); return hit.normalize().toArray();
}
// The separate lesson pages still use free pins and direct arc manipulation.
const lessonGestures=!!globalThis.HopfLesson;
let linkPairActive=false;
// A pin clamped to the silhouette has zero depth up to rounding.
const LIMB_EPSILON=1e-8;
function hitPinnedMarker(event) {
  const box=$('base').getBoundingClientRect(),direction=new THREE.Vector3(),projected=new THREE.Vector3();
  baseCamera.getWorldDirection(direction);
  const tolerance=event.pointerType==='touch'?16:11;
  let nearest=-1,distanceSquared=tolerance*tolerance;
  for(let i=0;i<S.pins.length;i++) {
    if(!pinMarkers[i].visible) continue;
    const p=S.pins[i];
    // An orthographic camera sees the hemisphere facing against its view ray.
    // Do not let a large touch target select a hidden pin through the sphere.
    if(p[0]*direction.x+p[1]*direction.y+p[2]*direction.z>=(linkPairActive?.025:LIMB_EPSILON)) continue;
    projected.copy(pinMarkers[i].position).project(baseCamera);
    if(projected.z < -1 || projected.z > 1) continue;
    const x=box.left+(projected.x*.5+.5)*box.width,y=box.top+(.5-projected.y*.5)*box.height;
    const d=(event.clientX-x)**2+(event.clientY-y)**2;
    if(d<distanceSquared) { nearest=i; distanceSquared=d; }
  }
  return nearest;
}
$('base').addEventListener('pointerdown',event=>{
  if(drag){event.stopImmediatePropagation();return;}
  if(event.button!==0)return;
  const index=lessonGestures?hitPinnedMarker(event):-1;
  const pole=index<0&&typeof hitLatitudePole==='function'?hitLatitudePole(event):null;
  // In the explorer even a drag starting on a dot or arc turns the view.
  // The labelled pole is the only on-sphere handle that changes a set.
  if(!pole&&!lessonGestures)return;
  const point=pole?.point||pointerPoint(event,false);
  if(!point&&index<0)return;
  const member=!pole&&index<0&&typeof hitLatitudeSetMarker==='function'?hitLatitudeSetMarker(event):null;
  // Between closely spaced set pins reserve a smaller central target for
  // each pin. The intervening arc must still be possible to pick on a phone.
  const onDot=member&&member.distanceSquared<=(event.pointerType==='touch'?8:6)**2;
  let arc=pole?.set||(index<0&&!onDot&&typeof hitLatitudeArc==='function'?hitLatitudeArc(event):null);
  if(member&&!arc)arc=latitudeSets.find(set=>set.id===member.owner);
  event.preventDefault();event.stopImmediatePropagation();baseControls.enabled=false;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,index,arc,pole,point,pinPoint:member?.point||point,
    threshold:event.pointerType==='touch'?6:4,moved:false};
  $('base').setPointerCapture(event.pointerId);
},true);
function chooseGesturePin(){
  if(linkPairActive&&drag.index<0&&S.pins.length===2)return movePin(drag.pinPoint,false);
  return drag.index>=0?selectPin(drag.index):addPin(drag.pinPoint);
}
$('base').addEventListener('pointermove',event=>{
  if(!drag||drag.id!==event.pointerId)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(!drag.moved){
    if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<=drag.threshold)return;
    drag.moved=true;
    if(!drag.arc){
      drag.editing=chooseGesturePin();
      if(drag.editing)beginSweepStroke(true);
    }
  }
  if(drag.arc)moveLatitudeArc(drag,event);
  else if(drag.editing)movePin(pointerPoint(event,true));
},true);
function endDrag(event){
  if(!drag||drag.id!==event.pointerId)return;
  event.stopImmediatePropagation();
  if(event.type==='pointerup'){
    if(!drag.moved){
      if(drag.pole)selectSet(drag.arc.id);
      else chooseGesturePin();
    }
    else if(drag.arc)moveLatitudeArc(drag,event);
  }
  if(drag.editing)endSweepStroke();
  drag=null;baseControls.enabled=true;
  if($('base').hasPointerCapture(event.pointerId))$('base').releasePointerCapture(event.pointerId);
}
$('base').addEventListener('pointerup',endDrag,true); $('base').addEventListener('pointercancel',endDrag,true); $('base').addEventListener('lostpointercapture',endDrag,true);
baseControls=new THREE.OrbitControls(baseCamera,$('base')); baseControls.enablePan=false; baseControls.enableZoom=false; baseControls.enableDamping=false; baseControls.rotateSpeed=.7;
if(!lessonGestures)$('base').style.cursor='grab';
const fibreRenderItems=[];
const fibreViewport=new THREE.Vector2(1,1), fibreBackground=new THREE.Color();
// Keep the projected centreline in place as a fibre passes the eye. Only
// constrain thickness up close, using exactly the same surface for the halo.
const fibreViewGLSL=`
  uniform float tubeRadius;
  vec4 tubeViewPosition(vec3 viewNormal) {
    vec4 viewPosition=modelViewMatrix*vec4(position,1.0);
    float depth=-viewPosition.z+viewNormal.z*tubeRadius;
    // A diameter of at most 4.5% of the viewport height.
    float radiusLimit=0.045*max(depth,0.0)/projectionMatrix[1][1];
    viewPosition.xyz-=viewNormal*max(0.0,tubeRadius-radiusLimit);
    return viewPosition;
  }
`;
const fibreFadeGLSL=`
  uniform float tubeRadius;
  float distanceFade(vec3 p) {
    return tubeRadius>0.0 ? 1.0-smoothstep(10.0,${FIBRE_CLIP.toFixed(1)},length(p))
                         : 1.0-smoothstep(4.8,6.0,length(p));
  }
`;
const vertexShader=`
  ${fibreViewGLSL}
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec3 vViewDirection;
  void main() {
    vNormal=normalize(normalMatrix*normal);
    vec4 viewPosition=tubeViewPosition(vNormal);
    vPosition=position;
    vViewDirection=-viewPosition.xyz;
    gl_Position=projectionMatrix*viewPosition;
  }
`;
const fragmentShader=`
  ${fibreFadeGLSL}
  uniform vec3 colour;
  uniform float opacity;
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec3 vViewDirection;
  void main() {
    float alpha=opacity*distanceFade(vPosition);
    if(alpha<0.005) discard;
    vec3 n=normalize(vNormal);
    vec3 viewDirection=normalize(vViewDirection);
    vec3 keyDirection=normalize(vec3(-0.45,0.65,1.0));
    vec3 fillDirection=normalize(vec3(0.8,-0.2,0.4));
    float diffuse=max(0.0,dot(n,keyDirection));
    float fill=max(0.0,dot(n,fillDirection));
    float highlight=pow(max(0.0,dot(n,normalize(keyDirection+viewDirection))),40.0);
    vec3 shaded=colour*(0.30+0.62*diffuse+0.12*fill);
    shaded=mix(shaded,vec3(1.0),0.48*highlight);
    gl_FragColor=vec4(shaded,alpha);
  }
`;
const fibreHaloVertexShader=`
  ${fibreViewGLSL}
  uniform vec2 viewport;
  uniform float haloPixels;
  varying vec3 vPosition;
  void main() {
    vPosition=position;
    vec3 viewNormal=normalize(normalMatrix*normal);
    vec4 viewPosition=tubeViewPosition(viewNormal);
    // Expand continuously in all three dimensions. Normalizing only a
    // projected normal is discontinuous as it points towards the camera;
    // that can fold a halo triangle in front of the tube it should surround.
    // One pixel at this depth is 2*depth/(height*vertical focal scale).
    float worldHalo=2.0*haloPixels*max(0.0001,-viewPosition.z)
      /(viewport.y*projectionMatrix[1][1]);
    viewPosition.xyz+=viewNormal*worldHalo;
    gl_Position=projectionMatrix*viewPosition;
  }
`;
const fibreHaloFragmentShader=`
  ${fibreFadeGLSL}
  uniform vec3 background;
  uniform float opacity;
  varying vec3 vPosition;
  void main() {
    // Translucent history and latitude fibres do not leave opaque ghost gaps.
    // Their shaders still receive the cylindrical light and specular highlight.
    if(opacity<0.85) discard;
    float fade=distanceFade(vPosition);
    if(fade<0.02) discard;
    gl_FragColor=vec4(background,fade);
  }
`;
// Call immediately before rendering the main scene. Outlines share the tube's
// position/normal/index buffers and inherit its visibility through parenting.
function prepareFibreRendering() {
  renderer.getDrawingBufferSize(fibreViewport);
  if(scene.background&&scene.background.isColor) fibreBackground.copy(scene.background);
  const pixels=1.8*renderer.getPixelRatio();
  for(const item of fibreRenderItems){
    const match=item.mesh===matchedFibre?.mesh;
    const uniforms=item.haloMaterial.uniforms;
    uniforms.haloPixels.value=pixels*(match?1.85:item.mesh.userData.haloScale||1);
    uniforms.background.value=match?matchedFibre.material.uniforms.colour.value:fibreBackground;
  }
}
function addDepthHalo(mesh) {
  const haloMaterial=new THREE.ShaderMaterial({
    uniforms:{background:{value:fibreBackground},viewport:{value:fibreViewport},haloPixels:{value:1.8},tubeRadius:mesh.material.uniforms.tubeRadius,opacity:mesh.material.uniforms.opacity},
    vertexShader:fibreHaloVertexShader,fragmentShader:fibreHaloFragmentShader,
    transparent:true,depthTest:true,depthWrite:true,side:THREE.BackSide
  });
  const outline=new THREE.Mesh(mesh.geometry,haloMaterial);
  outline.frustumCulled=false; outline.renderOrder=-10; mesh.add(outline);
  // All enlarged back faces run before all tube surfaces. Actual depth, not
  // object order, decides which curve or axis interrupts the other.
  fibreRenderItems.push({mesh,outline,haloMaterial});
  return outline;
}
// Each fibre owns fixed buffers. Point motion changes their values, not their
// allocation; Euclidean arc sampling remains uniform near the projection pole.
function makeFibre(width,opacity) {
  const points=new Float32Array(SEGMENTS*6), positions=new Float32Array((SEGMENTS+1)*SIDES*3), normals=new Float32Array(positions.length), indices=[];
  // Outward winding is important: the halo draws only the enlarged back faces.
  for(let i=0;i<SEGMENTS;i++) for(let j=0;j<SIDES;j++) { const a=i*SIDES+j,b=i*SIDES+(j+1)%SIDES,c=(i+1)*SIDES+j,d=(i+1)*SIDES+(j+1)%SIDES; indices.push(a,b,c,b,d,c); }
  const geometry=new THREE.BufferGeometry(); geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage)); geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3).setUsage(THREE.DynamicDrawUsage)); geometry.setIndex(indices);
  const material=new THREE.ShaderMaterial({uniforms:{colour:{value:new THREE.Color()},opacity:{value:opacity},tubeRadius:{value:width}},vertexShader,fragmentShader,transparent:true,depthWrite:opacity>=.9,side:THREE.FrontSide});
  const mesh=new THREE.Mesh(geometry,material); mesh.frustumCulled=false; mesh.visible=false; mesh.renderOrder=10; scene.add(mesh);
  const outline=addDepthHalo(mesh);
  const tangent=new THREE.Vector3(),n=new THREE.Vector3(),b=new THREE.Vector3(),axis=new THREE.Vector3(),planeV=new THREE.Vector3();
  return {mesh,material,points,geometry,positions,normals,width,outline,sampleVertexCount:0,update(p) {
    const count=M.sampleVisible(p,FIBRE_CLIP,SEGMENTS,points), segments=count/2;
    this.sampleVertexCount=count;
    if(!segments) { mesh.visible=false; return; }
    const shape=M.circle(p); if(shape.kind==='circle') axis.set(...shape.u).cross(planeV.set(...shape.v)).normalize(); else axis.set(1,0,0);
    const last=(segments-1)*6+3;
    const closed=Math.hypot(points[0]-points[last],points[1]-points[last+1],points[2]-points[last+2])<1e-5;
    for(let i=0;i<=segments;i++) {
      // Share the same wrapped tangent at the seam of a complete circle.
      const seam=closed&&(i===0||i===segments);
      const at=i===segments?(closed?0:last):i*6;
      const before=seam?(segments-1)*6:Math.max(0,i-1)*6;
      const after=seam?3:Math.min(segments-1,i)*6+3;
      tangent.set(points[after]-points[before],points[after+1]-points[before+1],points[after+2]-points[before+2]).normalize(); n.copy(axis); b.crossVectors(tangent,n).normalize();
      for(let j=0;j<SIDES;j++) { const angle=M.TAU*j/SIDES,cos=Math.cos(angle),sin=Math.sin(angle),offset=(i*SIDES+j)*3; for(let k=0;k<3;k++) { const normal=n.getComponent(k)*cos+b.getComponent(k)*sin; normals[offset+k]=normal; positions[offset+k]=points[at+k]+width*normal; } }
    }
    geometry.setDrawRange(0,segments*SIDES*6); geometry.attributes.position.needsUpdate=true; geometry.attributes.normal.needsUpdate=true; material.uniforms.colour.value.copy(colourFor(p)); mesh.visible=true;
  }};
}
let dark=false;
function colourFor(p) {
  const longitude=Math.atan2(p[1],p[0])/M.TAU;
  // Longitude loses its meaning at a pole; desaturating there keeps the colour continuous.
  const saturation=.72*Math.sqrt(Math.hypot(p[0],p[1]));
  return new THREE.Color().setHSL((longitude+1)%1,saturation,dark?.66:.46);
}
const active=makeFibre(.025,1), pinFibres=Array.from({length:MAX_PINS},()=>makeFibre(.019,.95)), trailFibres=Array.from({length:TRAIL_COUNT},()=>makeFibre(.015,.3));
const tracerFibres=Array.from({length:MAX_TRACERS},()=>makeFibre(.017,.55));
const tracerPoints=[];
let tracerAnchor=S.point.slice();

function updateTracers() {
  for(let i=0;i<MAX_TRACERS;i++) {
    const fibre=tracerFibres[i];
    if(S.trailMode==='keep'&&i<tracerPoints.length) {
      fibre.update(tracerPoints[i]);
      const opacity=.18+.4*(1-i/Math.max(1,S.tracerCount-1));
      fibre.material.uniforms.opacity.value=opacity;
      updateHistoryDot(tracerMarkers[i],tracerPoints[i],opacity);
    } else {
      fibre.mesh.visible=false;
      tracerMarkers[i].visible=false;
    }
  }
  $('clearTracers').disabled=tracerPoints.length===0;
  $('clearTracers').hidden=tracerPoints.length===0;
}
function clearTracers() {
  tracerPoints.length=0;
  tracerAnchor=S.point.slice();
  updateTracers();
}
function recordTracer(nextPoint) {
  // Sample by movement on the base sphere, so slow drags leave the same
  // useful spacing as quick drags and stationary clicks add no duplicates.
  const distance=Math.hypot(...nextPoint.map((x,i)=>x-tracerAnchor[i]));
  if(distance<.12) return;
  // Revisiting a circle moves it to the front instead of stacking bright copies.
  const previous=tracerPoints.findIndex(p=>Math.hypot(...p.map((x,i)=>x-tracerAnchor[i]))<1e-5);
  if(previous!==-1) tracerPoints.splice(previous,1);
  tracerPoints.unshift(tracerAnchor);
  tracerPoints.length=Math.min(tracerPoints.length,S.tracerCount);
  tracerAnchor=nextPoint.slice();
  updateTracers();
}
const trails=[]; let lastTrail=0;
scene.add(new THREE.AmbientLight(0xffffff,.7)); baseScene.add(new THREE.AmbientLight(0xffffff,.72)); const light=new THREE.DirectionalLight(0xffffff,.7); light.position.set(2,-4,6); baseScene.add(light);
const sphereMaterial=new THREE.MeshPhongMaterial({color:0xdce7f7,shininess:25,transparent:true,opacity:.94}); const baseMesh=new THREE.Mesh(new THREE.SphereGeometry(1,56,40),sphereMaterial); baseScene.add(baseMesh);
const markerGeometry=new THREE.SphereGeometry(.055,18,12), markerMaterial=new THREE.MeshBasicMaterial({color:0xffffff}), marker=new THREE.Mesh(markerGeometry,markerMaterial); baseScene.add(marker);
const pinMarkers=Array.from({length:MAX_PINS},()=>{const m=new THREE.Mesh(markerGeometry,new THREE.MeshBasicMaterial()); m.visible=false; baseScene.add(m); return m;});
// History dots share geometry with the selected marker, but are smaller and
// have no halo. Draw after the sphere so its depth hides the far hemisphere.
function makeHistoryDot() {
  const dot=new THREE.Mesh(markerGeometry,new THREE.MeshBasicMaterial({transparent:true,depthTest:true,depthWrite:false}));
  dot.scale.setScalar(.7);
  dot.renderOrder=1;
  dot.visible=false;
  baseScene.add(dot);
  return dot;
}
const tracerMarkers=Array.from({length:MAX_TRACERS},makeHistoryDot);
const trailMarkers=Array.from({length:TRAIL_COUNT},makeHistoryDot);
function samePoint(p,q) { return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<1e-5; }
function updateHistoryDot(dot,p,opacity) {
  dot.position.set(...p).multiplyScalar(1.025);
  dot.material.color.copy(colourFor(p));
  dot.material.opacity=opacity;
  dot.visible=opacity>.005&&!samePoint(p,S.point);
}

const gridMaterial=new THREE.LineBasicMaterial({color:0xdce3ed,transparent:true,opacity:.6,depthWrite:false}); const baseGridMaterial=new THREE.LineBasicMaterial({color:0x7a8799,transparent:true,opacity:.34});
function line(points,material,parent,segments=false) { const g=new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p))); const l=segments?new THREE.LineSegments(g,material):new THREE.Line(g,material); parent.add(l); return l; }
const grid=[]; for(let i=-4;i<=4;i++) { grid.push([-4,i,0],[4,i,0],[i,-4,0],[i,4,0]); } line(grid,gridMaterial,scene,true);
// The axes participate in exactly the same depth and crossing-gap passes as
// the fibres. Thin screen lines were too faint to convey a nearer crossing.
const axesMaterial=new THREE.ShaderMaterial({
  uniforms:{colour:{value:new THREE.Color()},opacity:{value:1},tubeRadius:{value:0},background:{value:fibreBackground},quiet:{value:0}},
  vertexShader,
  fragmentShader:fragmentShader.replace('uniform float opacity;','uniform float opacity;\n  uniform vec3 background;\n  uniform float quiet;')
    .replace('gl_FragColor=vec4(shaded,alpha);','gl_FragColor=vec4(mix(shaded,background,quiet),alpha);'),
  transparent:true,depthTest:true,depthWrite:true,side:THREE.FrontSide
});
const axesBaseColour=new THREE.Color(0x586477);
const axisGeometry=new THREE.CylinderGeometry(.0125,.0125,9,12,64);
const mainAxes=new THREE.Group(); scene.add(mainAxes);
for(const direction of [[1,0,0],[0,1,0],[0,0,1]]) {
  const axis=new THREE.Mesh(axisGeometry,axesMaterial);
  axis.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...direction));
  axis.frustumCulled=false; axis.renderOrder=10;
  mainAxes.add(axis); addDepthHalo(axis);
}
const baseGridLines=[];
for(let j=0;j<6;j++) { const phi=j*Math.PI/6,pts=[]; for(let i=0;i<=96;i++) {const t=M.TAU*i/96; pts.push([1.004*Math.cos(phi)*Math.sin(t),1.004*Math.sin(phi)*Math.sin(t),1.004*Math.cos(t)]);} baseGridLines.push(line(pts,baseGridMaterial,baseScene)); }
for(const z of [-.5,0,.5]) {const r=Math.sqrt(1-z*z),pts=[];for(let i=0;i<=96;i++) {const t=M.TAU*i/96;pts.push([1.004*r*Math.cos(t),1.004*r*Math.sin(t),1.004*z]);}baseGridLines.push(line(pts,baseGridMaterial,baseScene));}
function makeLabel(parent,text,p) { const el=document.createElement('span');el.textContent=text;$(parent).appendChild(el);return {el,p:new THREE.Vector3(...p)}; }
const mainLabels=[makeLabel('mainLabels','X',[2.7,0,0]),makeLabel('mainLabels','Y',[0,2.7,0]),makeLabel('mainLabels','Z',[0,0,2.7])];
// Leave room for the pin at S even in the smallest phone inset.
const baseLabels=[makeLabel('baseLabels','N',[0,0,1.15]),makeLabel('baseLabels','S',[0,0,southPoleExample?-1.35:-1.15])];
function updateAxesAppearance() {
  const enabled=$('axesEnabled')?$('axesEnabled').checked:true;
  gridMaterial.visible=enabled;
  mainAxes.visible=enabled; // Halos inherit visibility from each axis and this group.
  $('mainLabels').hidden=!enabled;
  $('mainLabels').style.opacity=quantumEnabled?'.65':'.75';
  // The initial quantum readout runs before applyTheme sets scene.background.
  const background=scene.background&&scene.background.isColor?scene.background:fibreBackground;
  axesMaterial.uniforms.colour.value.copy(axesBaseColour).lerp(background,dark?.28:.38);
  // Blend the shaded result, rather than using transparency: even the dim
  // cylinder faces soften while the correct crossing depths remain intact.
  axesMaterial.uniforms.quiet.value=quantumEnabled?(dark?.35:.58):(dark?.22:.32);
  for(const axis of mainAxes.children){
    const radialScale=quantumEnabled?.58:.76;
    axis.scale.set(radialScale,1,radialScale);
    axis.userData.haloScale=quantumEnabled?.55:.65;
  }
}
if($('axesEnabled'))$('axesEnabled').addEventListener('change',updateAxesAppearance);
function labelPositions(labels,cam,element) {
  const w=element.clientWidth,h=element.clientHeight;
  for(const label of labels){
    const q=label.p.clone().project(cam),x=(q.x*.5+.5)*w,y=(-q.y*.5+.5)*h;
    label.el.style.left=x+'px';label.el.style.top=y+'px';
    label.el.hidden=x<6||x>w-6||y<10||y>h-10||q.z>1;
  }
}
function updateSelection() {
  active.update(S.point); const colour=colourFor(S.point); marker.position.set(...S.point).multiplyScalar(1.014); markerMaterial.color.copy(colour); $('swatch').style.background='#'+colour.getHexString();
  const latitude=Math.asin(Math.max(-1,Math.min(1,S.point[2])))*180/Math.PI;
  if(Math.hypot(S.point[0],S.point[1])>1e-10) S.longitude=Math.atan2(S.point[1],S.point[0])*180/Math.PI;
  $('latitude').value=latitude; $('longitude').value=S.longitude; $('latitudeValue').textContent=latitude.toFixed(1)+'°';$('longitudeValue').textContent=S.longitude.toFixed(1)+'°';
  const shape=M.circle(S.point); $('fibreReadout').textContent=shape.kind==='line'?'South pole · vertical line through infinity':shape.radius>999?'Radius '+shape.radius.toExponential(2)+' · far arc outside the view':'Radius '+shape.radius.toFixed(2)+(S.point[2]===1?' · north-pole unit circle':shape.radius>3?' · far arc outside the view':'');
  updatePinAction();
  updateLatitudeSetSelection();
  quantumDirty=true;
}
function selectedFibreVisible(){return S.selectedPin>=0;}
function selectPoint(p,withTrail=false) {
  const length=Math.hypot(...p); if(!Number.isFinite(length)||length===0) return;
  const nextPoint=p.map(x=>x/length);
  if(samePoint(nextPoint,S.point)) { if(withTrail) recordSweep(nextPoint); S.point=nextPoint; updateSelection(); return; }
  if(withTrail) recordSweep(nextPoint);
  const now=performance.now();
  if(withTrail&&S.trailMode==='fade'&&now-lastTrail>65) {
    trails.unshift({point:S.point.slice(),at:now});
    trails.length=Math.min(trails.length,TRAIL_COUNT);
    lastTrail=now;
    for(let i=0;i<trails.length;i++) {
      trailFibres[i].update(trails[i].point);
      updateHistoryDot(trailMarkers[i],trails[i].point,.32);
    }
  }
  if(withTrail&&S.trailMode==='keep') recordTracer(nextPoint);
  S.point=nextPoint; updateSelection();
}
function updatePinAction() {
  const count=S.pins.length,selected=S.selectedPin>=0&&S.selectedPin<count;
  $('previousPin').disabled=$('nextPin').disabled=count<2;
  $('firstPin').hidden=selected;
  $('pinSwitch').hidden=count<2;
  $('pinEditor').hidden=!selected;
  $('clearPin').hidden=$('clearPin').disabled=!selected;
  $('clearPins').disabled=$('clearPins').hidden=count<2;
  $('latitudeSetUseSelected').disabled=$('latitudeSetUseSelected').hidden=!selected;
  const text=selected?'Pin '+(S.selectedPin+1)+' of '+count:'No pins yet';
  if($('pinStatus').textContent!==text)$('pinStatus').textContent=text;
}
function refreshPins(){
  for(let i=0;i<MAX_PINS;i++){
    const p=S.pins[i];
    if(p){
      if(i===S.selectedPin)pinFibres[i].mesh.visible=false;
      else pinFibres[i].update(p);
      pinMarkers[i].position.set(...p).multiplyScalar(1.014);
      pinMarkers[i].material.color.copy(colourFor(p));
      pinMarkers[i].visible=true;
    }else{
      pinFibres[i].mesh.visible=false;
      pinMarkers[i].visible=false;
    }
  }
  updatePinAction();
  // Only ownership changes. The surfaces and arcs are unaffected.
  if(typeof refreshLatitudePins==='function')refreshLatitudePins(getLatitudeSets(),true);
}
function selectPin(index){
  if(!S.pins[index])return false;
  S.selectedPin=index;
  selectPoint(S.pins[index],false);
  if(S.trailMode==='keep')tracerAnchor=S.point.slice();
  refreshPins();
  return true;
}
function addPin(point){
  const index=S.pins.findIndex(p=>samePoint(p,point));
  if(index>=0)return selectPin(index);
  if(S.pins.length>=MAX_PINS){
    $('pinStatus').textContent='Limit of '+MAX_PINS+' pins';
    return false;
  }
  S.pins.push(point.slice());
  return selectPin(S.pins.length-1);
}
function movePin(p,withTrail=true){
  const index=S.selectedPin;
  if(index<0)return addPin(p);
  if(S.pins.some((other,i)=>i!==index&&samePoint(other,p))){
    updatePinAction();
    if(typeof updateSelection==='function')updateSelection();
    $('pinStatus').textContent='Pin already here';
    return false;
  }
  const previous=S.pins[index];
  S.pins[index]=p.slice();
  selectPoint(p,withTrail);
  pinMarkers[index].position.set(...S.point).multiplyScalar(1.014);
  pinMarkers[index].material.color.copy(colourFor(S.point));
  // A manual pin can land on or leave a set member. Reconcile ownership
  // only on that crossing, never on every step of a drag.
  if(typeof getLatitudeSets==='function'){
    const sets=getLatitudeSets();
    if(sets.some(set=>set.enabled&&set.points.some(q=>samePoint(q,previous)||samePoint(q,S.point))))
      refreshLatitudePins(sets,true);
  }
  return true;
}
function removePin(index){
  if(!S.pins[index])return;
  S.pins.splice(index,1);
  if(S.pins.length)selectPin(Math.min(index,S.pins.length-1));
  else clearPins();
}
function clearPins(){
  S.pins=[];S.selectedPin=-1;
  refreshPins();
}
function cyclePin(direction){
  const n=S.pins.length;
  if(n>1)selectPin((S.selectedPin+direction+n)%n);
}
$('firstPin').addEventListener('click',()=>{
  if(addPin(S.point))$('latitude').focus({preventScroll:true});
});
$('previousPin').addEventListener('click',()=>cyclePin(-1));
$('nextPin').addEventListener('click',()=>cyclePin(1));
$('clearPin').addEventListener('click',()=>removePin(S.selectedPin));
$('clearPins').addEventListener('click',clearPins);
// Sets retain their definitions independently of manual pins and the moving
// selection. Only distinct visible members need upstairs rendering resources.
const MAX_LATITUDE_SETS=4,latitudeSets=[],latitudeSetPins=[],latitudeSetGuides=new Map();
// A preview link sets the starting scene, including the scene after Reset set.
// Lessons and direct visits keep the original eight-pin setup.
const previewCount=new URLSearchParams(location.search).get('fibres');
const firstCount=!globalThis.HopfLesson && /^[0-9]+$/.test(previewCount) &&
  Number(previewCount)>=2 && Number(previewCount)<=HopfLatitudeSets.MAX_COUNT
  ? Number(previewCount) : HopfLatitudeSets.equator.count;
let selectedLatitudeSetId=null,matchDirty=false;
const latitudeSetPoleGeometry=new THREE.TorusGeometry(.105,.016,8,32);
const latitudeSetPoleInnerGeometry=new THREE.TorusGeometry(.067,.013,8,28);
const latitudeSetPoleDotGeometry=new THREE.SphereGeometry(.028,12,8);
const latitudeSetArcEndpointGeometry=new THREE.SphereGeometry(.027,12,8);
const latitudeSetOpenGeometry=new THREE.RingGeometry(.033,.056,32),openPinDirection=new THREE.Vector3();
class LatitudeSetArcCurve extends THREE.Curve {
  constructor(set){super();this.definition={...set};this.interval=HopfLatitudeSets.arcInterval(set);}
  getPoint(t,target=new THREE.Vector3()){
    const {start,span}=this.interval;
    return target.set(...HopfLatitudeSets.arcPoint(this.definition,start+span*t)).multiplyScalar(1.018);
  }
}
function latitudeSetColour(set){
  return new THREE.Color((dark?['#f3b75c','#bba0ff','#6dd5b2','#fa91b4']:['#a35e00','#7554bd','#087d64','#bb3f71'])[set.colourIndex]);
}
function selectedLatitudeSet(){return latitudeSets.find(set=>set.id===selectedLatitudeSetId);}
function getLatitudeSets(){return latitudeSets.map(set=>({...set,points:HopfLatitudeSets.points(set)}));}
function getLatitudeSetSurfaceState(){
  return latitudeSets.map(set=>{const item=latitudeSetGuides.get(set.id)?.surface,interval=HopfLatitudeSets.arcInterval(set);return {id:set.id,key:item?.key??null,builds:item?.builds??0,visible:!!item?.mesh.visible,triangles:item?.mesh.geometry.index?.count/3||0,closed:interval.closed,degenerate:Math.abs(set.latitude)===90||interval.span===0,boundaryFibres:item?.boundaryCount||0};});
}
function getLatitudeSetArcState(){
  return latitudeSets.map(set=>{const item=latitudeSetGuides.get(set.id)?.arc;return {id:set.id,key:item?.key??null,builds:item?.builds??0,visible:!!item?.mesh.visible,startVisible:!!item?.start.visible,endVisible:!!item?.end.visible,...HopfLatitudeSets.arcInterval(set),degenerate:Math.abs(set.latitude)===90||HopfLatitudeSets.arcInterval(set).span===0};});
}
function makeLatitudeSetArc(){
  // Opaque colour, drawn after the translucent sphere so its depth hides the rear arc.
  const material=new THREE.MeshPhongMaterial({shininess:25,transparent:true,opacity:1,depthTest:true,depthWrite:true});
  const mesh=new THREE.Mesh(new THREE.BufferGeometry(),material),start=new THREE.Mesh(latitudeSetArcEndpointGeometry,material),end=new THREE.Mesh(latitudeSetArcEndpointGeometry,material);
  for(const object of [mesh,start,end]){object.visible=false;object.renderOrder=1;baseScene.add(object);}
  return {mesh,start,end,key:null,builds:0,data:null};
}
function latitudeArcKey(set){
  // A full circle and its torus have no distinguished starting point.
  const offset=set.arcEnd-set.arcStart===360?0:set.arcOffset;
  return [set.poleLatitude,set.poleLongitude,set.bearing,set.latitude,set.arcStart,set.arcEnd,offset].join('/');
}
function refreshLatitudeSetArc(set,item){
  const key=latitudeArcKey(set);
  if(set.enabled&&set.showArc&&item.key!==key){
    const data=HopfLatitudeSets.arc(set);
    const radius=Math.min(.016,.35*Math.cos(set.latitude*Math.PI/180));
    const geometry=data.degenerate?new THREE.BufferGeometry():new THREE.TubeGeometry(new LatitudeSetArcCurve(set),data.points.length-1,radius,8,data.closed);
    item.mesh.geometry.dispose();item.mesh.geometry=geometry;item.key=key;item.builds++;item.data=data;
    item.start.position.set(...data.points[0]).multiplyScalar(1.018);item.end.position.set(...data.points.at(-1)).multiplyScalar(1.018);
  }
  item.mesh.material.color.copy(latitudeSetColour(set));
  const shown=!!(set.enabled&&set.showArc&&item.data);
  item.mesh.visible=shown&&!item.data.degenerate;
  item.start.visible=shown&&(item.data.degenerate||!item.data.closed);
  item.end.visible=shown&&!item.data.degenerate&&!item.data.closed;
}
// Each short stroke is a chord. Project both ends in the base camera so
// the ticks turn with the latitude and stay thin at any device resolution.
const guideViewportHeight={value:1};
function makeLatitudeDashes(size,opacity){
  const material=new THREE.ShaderMaterial({
    uniforms:{colour:{value:new THREE.Color()},size:{value:size*baseRenderer.getPixelRatio()},
      opacity:{value:opacity},viewportHeight:guideViewportHeight},
    transparent:true,depthTest:true,depthWrite:false,
    vertexShader:`uniform float size,viewportHeight;
      attribute vec3 halfStroke;
      varying vec2 halfPixels,depth;
      varying float spriteSize,radius;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        vec3 h=normalMatrix*halfStroke;
        halfPixels=h.xy*(0.5*viewportHeight*projectionMatrix[1][1]);
        depth=vec2((normalMatrix*position).z,h.z);
        radius=(dot(h,h)<1.0e-12?1.0:0.5)*size;
        spriteSize=ceil(2.0*(length(halfPixels)+radius+1.0));
        gl_PointSize=spriteSize;
      }`,
    fragmentShader:`uniform vec3 colour;
      uniform float opacity;
      varying vec2 halfPixels,depth;
      varying float spriteSize,radius;
      void main(){
        vec2 pixel=(gl_PointCoord-vec2(0.5))*vec2(spriteSize,-spriteSize);
        float t=clamp(dot(pixel,halfPixels)/max(dot(halfPixels,halfPixels),1.0e-6),-1.0,1.0);
        if(depth.x+t*depth.y<0.0)discard;
        float d=length(pixel-t*halfPixels);
        float coverage=1.0-smoothstep(radius-0.6,radius+0.6,d);
        gl_FragColor=vec4(colour,opacity*coverage);
      }`
  });
  const dashes=new THREE.Points(new THREE.BufferGeometry(),material);
  dashes.renderOrder=1;dashes.visible=false;baseScene.add(dashes);
  return dashes;
}
function guideStrokes(from,to,step,active,closed){
  // Anchor the pattern to the set so the interior ticks stay still when
  // either handle moves. The active guide reaches both exact endpoints.
  if(from===to)return [[from,to]];
  const gap=active?0:Math.min(.18*step,(to-from)/3);
  const strokes=[];
  for(let i=Math.floor(from/step);i*step<to;i++){
    const a=Math.max(from+gap,(i+.24)*step),b=Math.min(to-gap,(i+.76)*step);
    if(a<b)strokes.push([a,b]);
  }
  if(!strokes.length)return [[from+gap,to-gap]];
  if(active&&!closed){
    strokes[0][0]=from;
    strokes.at(-1)[1]=to;
  }
  return strokes;
}
function setGuideGeometry(layer,set,strokes){
  const centres=[],vectors=[];
  for(const [a,b] of strokes){
    const p=HopfLatitudeSets.arcPoint(set,a),q=HopfLatitudeSets.arcPoint(set,b);
    const halfScale=1.018/2;
    centres.push(new THREE.Vector3(...p.map((v,k)=>(v+q[k])*halfScale)));
    for(let k=0;k<3;k++)vectors.push((q[k]-p[k])*halfScale);
  }
  layer.geometry.dispose();
  layer.geometry=new THREE.BufferGeometry().setFromPoints(centres);
  layer.geometry.setAttribute('halfStroke',new THREE.Float32BufferAttribute(vectors,3));
}
function refreshLatitudeSetArcGuide(set,guide){
  const {start,end,closed}=HopfLatitudeSets.arcInterval(set);
  const polar=Math.abs(set.latitude)===90;
  const key=[set.poleLatitude,set.poleLongitude,set.bearing,set.latitude,start,end,set.arcOffset].join('/');
  const {activeDashes,faintDashes}=guide;
  if(set.enabled&&guide.geometryKey!==key){
    const count=Math.max(3,Math.round(36*Math.cos(set.latitude*Math.PI/180)));
    const step=360/count;
    setGuideGeometry(activeDashes,set,polar?[[start,start]]:guideStrokes(start,end,step,true,closed));
    setGuideGeometry(faintDashes,set,polar||closed?[]:guideStrokes(end,start+360,step,false,false));
    guide.arcTargets=HopfLatitudeSets.arc(set,144).points;
    guide.geometryKey=key;
  }
  const colour=latitudeSetColour(set);
  activeDashes.material.uniforms.colour.value.copy(colour);
  faintDashes.material.uniforms.colour.value.copy(colour);
  activeDashes.visible=set.enabled&&!set.showArc;
  faintDashes.visible=set.enabled&&!polar&&!closed;
  refreshLatitudeSetArc(set,guide.arc);
}
function refreshSelectedLatitudeSetArc(intervalChanged=true){
  matchDirty=true;
  const set=selectedLatitudeSet(),guide=set&&latitudeSetGuides.get(set.id);
  if(guide){
    refreshLatitudeSetArcGuide(set,guide);
    refreshLatitudeSetSurface(set,guide.surface);
    if(intervalChanged)updateLatitudeSetMembership();
  }
  if(set)updateArcControls(set);
}
function latitudeSetBoundaryFibres(){
  return [...latitudeSetGuides.values()].flatMap(guide=>guide.surface.boundaries.filter(f=>f.mesh.visible));
}
// A conservative cap test drops whole quads near infinity. Leave a band
// outside the visible strip so their cut edges stay beyond the fade.
const SURFACE_CLIP=32, SURFACE_END=12;
function latitudeSetSurfaceFitPoints(){
  // Fitting is an explicit action. Avoid a second copy of the mesh on every sweep frame.
  const points=[];
  for(const {surface} of latitudeSetGuides.values()){
    if(!surface.mesh.visible)continue;
    const {index,attributes}=surface.mesh.geometry,p=attributes.position.array;
    for(const i of new Set(index.array)){
      const x=p[3*i],y=p[3*i+1],z=p[3*i+2];
      if(x*x+y*y+z*z<SURFACE_END*SURFACE_END)points.push([x,y,z]);
    }
  }
  return points;
}
function makeLatitudeSetSurface(){
  const material=new THREE.ShaderMaterial({
    uniforms:{colour:{value:new THREE.Color()},opacity:{value:.16}},transparent:true,depthTest:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`varying vec3 vPosition;varying vec3 vNormal;void main(){vPosition=position;vNormal=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform vec3 colour;uniform float opacity;varying vec3 vPosition;varying vec3 vNormal;void main(){float fade=1.0-smoothstep(9.0,${SURFACE_END.toFixed(1)},length(vPosition));if(fade<.02)discard;float light=.68+.32*abs(dot(normalize(vNormal),normalize(vec3(-.45,.65,1.0))));gl_FragColor=vec4(colour*light,opacity*fade);}`
  });
  const mesh=new THREE.Mesh(new THREE.BufferGeometry(),material);mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=-20;scene.add(mesh);
  return {mesh,key:null,builds:0,degenerate:false,boundaries:[makeFibre(.018,.95),makeFibre(.018,.95)],boundaryKeys:[null,null]};
}
function smoothLatitudeSurfaceSeams(geometry,rows,segments,closedBase=true){
  const attribute=geometry.attributes.normal;if(!attribute)return;const normals=attribute.array,width=segments+1;
  function average(vertices){
    const sum=[0,0,0];for(const vertex of vertices)for(let k=0;k<3;k++)sum[k]+=normals[3*vertex+k];
    const length=Math.hypot(...sum);if(length<1e-12)return;
    for(const vertex of vertices)for(let k=0;k<3;k++)normals[3*vertex+k]=sum[k]/length;
  }
  if(closedBase){
    for(let j=1;j<segments;j++)average([j,rows*width+j]);
    for(let i=1;i<rows;i++)average([i*width,i*width+segments]);
    average([0,segments,rows*width,rows*width+segments]);
  }else for(let i=0;i<=rows;i++)average([i*width,i*width+segments]);
  attribute.needsUpdate=true;
}
function refreshLatitudeSetSurface(set,surface){
  const interval=HopfLatitudeSets.arcInterval(set);
  const key=latitudeArcKey(set);
  surface.degenerate=Math.abs(set.latitude)===90||interval.span===0;
  if(set.enabled&&set.showArc&&!surface.degenerate&&surface.key!==key){
    const data=HopfLatitudeSets.strip(set,{rows:96,segments:144,clipRadius:SURFACE_CLIP}),geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(data.positions,3));geometry.setIndex(new THREE.BufferAttribute(data.indices,1));geometry.computeVertexNormals();smoothLatitudeSurfaceSeams(geometry,data.rows,data.segments,data.closed);
    surface.mesh.geometry.dispose();surface.mesh.geometry=geometry;surface.key=key;surface.builds++;
  }
  surface.mesh.material.uniforms.colour.value.copy(latitudeSetColour(set));
  surface.mesh.material.uniforms.opacity.value=dark?.2:.16;
  surface.mesh.visible=!!(set.enabled&&set.showArc&&!surface.degenerate&&surface.mesh.geometry.index?.count);
  const boundaryCount=!set.enabled||!set.showArc?0:surface.degenerate?1:!interval.closed?2:0;
  surface.boundaryCount=boundaryCount;
  const points=boundaryCount?HopfLatitudeSets.points(set):[],mask=HopfLatitudeSets.pinMask(set);
  surface.boundaries.forEach((fibre,index)=>{
    fibre.mesh.visible=false;if(index>=boundaryCount)return;
    const point=HopfLatitudeSets.arcPoint(set,index===0?interval.start:interval.end),boundaryKey=point.join('/');
    // A pin on the boundary already supplies that fibre in its matching colour.
    if(points.some((p,j)=>mask[j]&&samePoint(p,point)))return;
    if(surface.boundaryKeys[index]!==boundaryKey){fibre.update(point);surface.boundaryKeys[index]=boundaryKey;}
    fibre.material.uniforms.colour.value.copy(latitudeSetColour(set));
    fibre.mesh.visible=fibre.sampleVertexCount>0;
  });
}
function orientOpenPins(){
  // In an orthographic view test the centre once. Per-fragment depth
  // testing would cut a flat ring into a crescent near the sphere's limb.
  const direction=baseCamera.getWorldDirection(openPinDirection);
  for(const {point:p,openMarker} of latitudeSetPins){
    if(!openMarker.visible)continue;
    openMarker.material.visible=p[0]*direction.x+p[1]*direction.y+p[2]*direction.z<0;
    openMarker.quaternion.copy(baseCamera.quaternion);
  }
}
function updateBaseLabels(){
  const direction=new THREE.Vector3(),projected=new THREE.Vector3();baseCamera.getWorldDirection(direction);
  const canvas=$('base'),width=canvas.clientWidth,height=canvas.clientHeight;
  // Keep the selection visible when cycling to a pin on the far side.
  const ring=$('pinRing');
  ring.hidden=!marker.visible;
  if(marker.visible){
    const rear=marker.position.dot(direction)>=LIMB_EPSILON;
    projected.copy(marker.position).project(baseCamera);
    ring.style.left=(projected.x*.5+.5)*width+'px';
    ring.style.top=(.5-projected.y*.5)*height+'px';
    ring.classList.toggle('rear',rear);
    const title='Pin '+(S.selectedPin+1)+(rear?' · far side':'');
    if($('fibreKeyTitle').textContent!==title)$('fibreKeyTitle').textContent=title;
  }
  for(const set of latitudeSets){
    const guide=latitudeSetGuides.get(set.id);if(!guide)continue;
    const pole=HopfLatitudeSets.point(set.poleLatitude,set.poleLongitude),front=pole[0]*direction.x+pole[1]*direction.y+pole[2]*direction.z<-.025;
    guide.pole.visible=set.enabled&&front&&!guide.sharedPole&&!$('stage').classList.contains('link-arc');
    projected.copy(guide.pole.position).project(baseCamera);
    const labelVisible=guide.pole.visible&&Math.abs(projected.x)<=1&&Math.abs(projected.y)<=1&&Math.abs(projected.z)<=1;
    if(guide.label){
      guide.label.hidden=!labelVisible;
      guide.label.style.left=Math.min(width-15,(projected.x*.5+.5)*width+12)+'px';
      guide.label.style.top=Math.max(12,(.5-projected.y*.5)*height-13)+'px';
    }
    if(set.id===selectedLatitudeSetId&&$('latitudeSetPoleStatus')){
      const hint=lessonGestures?'':'. Drag the sphere to bring it into view.';
      const message=set.enabled&&!front?'P'+set.id+' is on the far side'+hint:'';
      if($('latitudeSetPoleStatus').textContent!==message)$('latitudeSetPoleStatus').textContent=message;
    }
  }
  if(!latitudeSets.length&&$('latitudeSetPoleStatus'))$('latitudeSetPoleStatus').textContent='';
}
function disposeLatitudeSetFibre(fibre){
  scene.remove(fibre.mesh);
  const index=fibreRenderItems.findIndex(entry=>entry.mesh===fibre.mesh);
  if(index>=0){fibreRenderItems[index].haloMaterial.dispose();fibreRenderItems.splice(index,1);}
  fibre.geometry.dispose();fibre.material.dispose();
}
function disposeLatitudeSetPin(item){
  disposeLatitudeSetFibre(item.fibre);baseScene.remove(item.marker,item.openMarker);
  item.marker.material.dispose();item.openMarker.material.dispose();
}
function updateLatitudeSetSelection(){
  matchDirty=true;
  // Preserve the selection, but hide it while its pin is outside the arc.
  const excluded=latitudeSetPins.some(item=>!item.included&&samePoint(item.point,S.point));
  const selectionVisible=!excluded&&(typeof selectedFibreVisible==='function'?selectedFibreVisible():true);
  marker.visible=selectionVisible;
  active.mesh.visible=selectionVisible&&active.sampleVertexCount>0;
  $('selectedFibreKey').hidden=!selectionVisible;
  for(const item of latitudeSetPins){
    const visible=item.included&&(!selectionVisible||!samePoint(item.point,S.point));
    item.fibre.mesh.visible=visible&&item.fibre.sampleVertexCount>0;item.marker.visible=visible;
    item.openMarker.visible=!item.included;
  }
}
function updateLatitudeSetMembership(){
  // One filled marker if any enabled set includes this pin. Manual pins
  // have independent ownership and are already excluded from this pool.
  const masks=new Map(latitudeSets.filter(set=>set.enabled).map(set=>[set.id,HopfLatitudeSets.pinMask(set)]));
  for(const item of latitudeSetPins){
    item.included=item.owners.some(({id,index})=>masks.get(id)?.[index]);
  }
  updateLatitudeSetSelection();
}
function refreshLatitudePins(definitions,rotating=false){
  const unique=[];
  for(const set of definitions){
    if(set.enabled)for(const [index,point] of set.points.entries()){
      if(S.pins.some(q=>samePoint(point,q)))continue;
      let pin=unique.find(q=>samePoint(point,q.point));
      if(!pin){pin={point,owners:[]};unique.push(pin);}
      pin.owners.push({id:set.id,index});
    }
  }
  // Shared pins can split or merge during rotation. Keep the existing buffers
  // for stationary points and reuse the remaining slots for the moving set.
  if(rotating){
    const slots=new Map(latitudeSetPins.map(item=>[item.point.join('/'),item]));
    const ordered=unique.map(({point})=>{
      const key=point.join('/'),item=slots.get(key);
      slots.delete(key);
      return item;
    });
    const spare=[...slots.values()];
    latitudeSetPins.length=0;
    for(const item of ordered)latitudeSetPins.push(item||spare.pop());
    spare.forEach(disposeLatitudeSetPin);
  }
  while(latitudeSetPins.length>unique.length)disposeLatitudeSetPin(latitudeSetPins.pop());
  for(let i=0;i<unique.length;i++){
    if(!latitudeSetPins[i]){
      const marker=new THREE.Mesh(markerGeometry,new THREE.MeshBasicMaterial());marker.scale.setScalar(.82);
      const openMarker=new THREE.Mesh(latitudeSetOpenGeometry,new THREE.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false}));
      openMarker.renderOrder=2;
      baseScene.add(marker,openMarker);
      latitudeSetPins[i]={fibre:makeFibre(.016,.95),marker,openMarker};
    }
    const item=latitudeSetPins[i],p=unique[i].point;item.owners=unique[i].owners;
    if(rotating&&item.point&&p.every((v,j)=>v===item.point[j]))continue;
    item.point=p;
    item.fibre.update(p);item.marker.position.set(...p).multiplyScalar(1.018);item.marker.material.color.copy(colourFor(p));
    item.openMarker.position.copy(item.marker.position);item.openMarker.material.color.copy(item.marker.material.color);
  }
  updateLatitudeSetMembership();
}
function refreshLatitudeSets(reorienting=false){
  const definitions=getLatitudeSets();
  for(const set of definitions){
    let guide=latitudeSetGuides.get(set.id);
    if(!guide){
      const pole=new THREE.Group(),poleMaterial=new THREE.MeshBasicMaterial({depthTest:true}),contrastMaterial=new THREE.MeshBasicMaterial({depthTest:true});
      pole.add(new THREE.Mesh(latitudeSetPoleGeometry,poleMaterial),new THREE.Mesh(latitudeSetPoleInnerGeometry,contrastMaterial),new THREE.Mesh(latitudeSetPoleDotGeometry,poleMaterial));
      const label=document.createElement('span');label.className='latitude-pole-label';label.textContent='P'+set.id;$('latitudePoleLabels')?.appendChild(label);
      baseScene.add(pole);guide={activeDashes:makeLatitudeDashes(1.65,.94),faintDashes:makeLatitudeDashes(1.25,.34),pole,poleMaterial,contrastMaterial,label,geometryKey:null,arc:makeLatitudeSetArc(),surface:makeLatitudeSetSurface()};latitudeSetGuides.set(set.id,guide);
    }
    const activeSet=set.id===selectedLatitudeSetId,colour=latitudeSetColour(set);
    guide.poleMaterial.color.copy(colour);guide.contrastMaterial.color.set(dark?'#f1f4fa':'#17202b');
    guide.pole.scale.setScalar(activeSet?1.18:1);
    guide.label.style.color='#'+colour.getHexString();guide.label.style.fontWeight=activeSet?'700':'500';guide.label.classList.toggle('is-active',activeSet);
    const pole=HopfLatitudeSets.point(set.poleLatitude,set.poleLongitude);
    // Coincident poles share one marker, with the edited one on top.
    guide.sharedPole=!activeSet&&definitions.some(other=>other.enabled&&
      (other.id===selectedLatitudeSetId||other.id<set.id)&&
      samePoint(pole,HopfLatitudeSets.point(other.poleLatitude,other.poleLongitude)));
    guide.pole.position.set(...pole).multiplyScalar(1.055);
    guide.pole.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(...pole));
    guide.pole.visible=set.enabled;
    refreshLatitudeSetArcGuide(set,guide);
    refreshLatitudeSetSurface(set,guide.surface);
  }
  for(const [id,guide] of latitudeSetGuides){
    if(latitudeSets.some(set=>set.id===id))continue;
    for(const layer of [guide.activeDashes,guide.faintDashes]){
      baseScene.remove(layer);layer.geometry.dispose();layer.material.dispose();
    }
    baseScene.remove(guide.pole);guide.poleMaterial.dispose();guide.contrastMaterial.dispose();guide.label.remove();
    baseScene.remove(guide.arc.mesh,guide.arc.start,guide.arc.end);guide.arc.mesh.geometry.dispose();guide.arc.mesh.material.dispose();
    scene.remove(guide.surface.mesh);guide.surface.mesh.geometry.dispose();guide.surface.mesh.material.dispose();latitudeSetGuides.delete(id);
    guide.surface.boundaries.forEach(disposeLatitudeSetFibre);
  }
  refreshLatitudePins(definitions,reorienting);
  updateBaseLabels();
  if(!reorienting&&typeof positionBaseView==='function')positionBaseView();
}
const arcTrack=$('latitudeSetArcTrack'),arcScale=$('latitudeSetArcScale');
const endpoints=['Start','End'].map(name=>({
  key:'arc'+name,input:$('latitudeSetArc'+name),handle:$('latitudeSetArc'+name+'Handle')
}));
function updateArcTrack({start,end,span,closed}){
  const percent=angle=>(angle/360*100)+'%';
  arcScale.style.setProperty('--start',percent(start));
  arcScale.style.setProperty('--end',percent(end));
  arcScale.style.setProperty('--gap',span/360);
  if(closed)arcScale.classList.toggle('start-below',false);
  for(const {input} of endpoints)input.setAttribute('aria-valuetext',input.value+'°');
}
// The left arrow always points right and the right arrow always points left.
// Exchange roles at a crossing, keeping the moving grip on its vertical side.
function setArcEndpoint(set,key,value){
  set[key]=value;
  const crossed=set.arcStart>set.arcEnd;
  if(crossed){
    [set.arcStart,set.arcEnd]=[set.arcEnd,set.arcStart];
    key=key==='arcStart'?'arcEnd':'arcStart';
    arcScale.classList.toggle('start-below');
  }
  refreshSelectedLatitudeSetArc();
  if(crossed)endpoints.find(endpoint=>endpoint.key===key).input.focus({preventScroll:true});
  return key;
}
// Read layout only on pointerdown. The same drag can cross repeatedly.
let arcDrag=null;
function moveArcHandle(event){
  if(!arcDrag||event.pointerId!==arcDrag.id)return;
  const {set,key,left,width,offset}=arcDrag;
  if(set!==selectedLatitudeSet()||!set.enabled)return;
  const value=Math.round(Math.max(0,Math.min(1,(event.clientX-left-offset)/width))*360);
  if(set[key]===value)return;
  arcDrag.key=setArcEndpoint(set,key,value);
}
arcTrack.addEventListener('pointerdown',event=>{
  const set=selectedLatitudeSet();
  if(!set||!set.enabled||arcDrag||event.button!==0||Math.abs(set.latitude)===90)return;
  const {left,width}=arcScale.getBoundingClientRect();
  if(!width)return;
  const choices=endpoints.map(({key,input,handle})=>{
    const rect=handle.getBoundingClientRect();
    const dx=event.clientX-rect.left-rect.width/2,dy=event.clientY-rect.top-rect.height/2;
    return {key,input,dx,distance:Math.hypot(dx,dy)};
  });
  const grip=choices[0].distance<=choices[1].distance?choices[0]:choices[1];
  event.preventDefault();
  arcTrack.setPointerCapture(event.pointerId);
  grip.input.focus({preventScroll:true});
  const radius=event.pointerType==='touch'?22:11;
  arcDrag={id:event.pointerId,set,key:grip.key,left,width,offset:grip.distance<=radius?grip.dx:0};
  moveArcHandle(event);
});
arcTrack.addEventListener('pointermove',moveArcHandle);
function endArcDrag(event){
  if(!arcDrag||arcDrag.id!==event.pointerId)return;
  if(event.type==='pointerup')moveArcHandle(event);
  arcDrag=null;
  if(arcTrack.hasPointerCapture(event.pointerId))arcTrack.releasePointerCapture(event.pointerId);
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])arcTrack.addEventListener(type,endArcDrag);
// A set owns its clock even while a different set is being edited.
// All changed pin positions are reconciled in a single render pass.
const rotations=new Map();
function canRotate(set){
  return !!set?.enabled&&set.count>0&&Math.abs(set.latitude)<90;
}
function setRotating(set,playing){
  if(!playing||!canRotate(set))rotations.delete(set);
  else if(!rotations.has(set))rotations.set(set,{initial:set.phase,started:null});
}
function rebaseRotations(){
  for(const [set,timer] of rotations){
    timer.initial=set.phase;timer.started=null;
  }
}
function updatePhaseReadout(set){
  // Keep the moving digits in one column. Pausing restores half-degree precision.
  const out=$('latitudeSetPhaseValue');
  const angle=rotations.has(set)?Math.round(set.phase)%360:set.phase.toFixed(1);
  const text=angle+'°';
  if(out.textContent!==text)out.textContent=text;
}
function updatePlayback(){
  for(const set of rotations.keys())if(!canRotate(set))rotations.delete(set);
  const selected=selectedLatitudeSet(),playing=rotations.has(selected);
  for(const [button,direction] of phaseButtons){
    const active=playing&&(selected.direction||1)===direction;
    const action=active?'Pause':direction>0?'Play forwards':'Play backwards';
    button.textContent=active?'Pause':'Play';
    button.title=active?'Pause pins and arc':action+' with the arc';
    button.setAttribute('aria-pressed',String(active));
    button.setAttribute('aria-label',action+(selected?' · Set '+selected.id:''));
  }
  $('latitudeSetPhaseValue').setAttribute('aria-live',playing?'off':'polite');
  if(selected)updatePhaseReadout(selected);
  const eligible=latitudeSets.filter(canRotate);
  const all=eligible.length>0&&eligible.every(set=>rotations.has(set));
  const group=$('playAll');
  group.hidden=eligible.length<2;
  group.textContent=all?'Pause all':'Play all';
  group.setAttribute('aria-pressed',String(all));
  for(let id=1;id<=MAX_LATITUDE_SETS;id++){
    const set=latitudeSets.find(s=>s.id===id),on=rotations.has(set);
    const edit=$('editSet'+id);
    edit.classList.toggle('turning',on);
    edit.classList.toggle('backward',on&&set.direction===-1);
    edit.setAttribute('aria-label','Edit Set '+id+(on?', rotating '+(set.direction===-1?'backwards':'forwards'):''));
  }
}
const phaseButtons=[[$('latitudeSetPhasePlay'),1],[$('latitudeSetPhaseReverse'),-1]];
for(const [button,direction] of phaseButtons)button.addEventListener('click',()=>{
  const set=selectedLatitudeSet();
  if(!canRotate(set))return;
  const pause=rotations.has(set)&&(set.direction||1)===direction;
  // Restart this clock at the displayed angle, even on a mid-turn reversal.
  setRotating(set,false);
  set.direction=direction;
  if(!pause)setRotating(set,true);
  updatePlayback();
});
$('playAll').addEventListener('click',()=>{
  const eligible=latitudeSets.filter(canRotate);
  const start=eligible.some(set=>!rotations.has(set));
  for(const set of eligible)setRotating(set,start);
  updatePlayback();
});
function refreshRotatedPins(changed){
  refreshLatitudePins(getLatitudeSets(),true);
  for(const set of changed){
    const interval=HopfLatitudeSets.arcInterval(set);
    const guide=latitudeSetGuides.get(set.id);
    if(rotations.has(set)&&(!interval.closed||!set.showArc))refreshLatitudeSetArcGuide(set,guide);
    // A moving strip needs new endpoints. A manual edit can also put a pin
    // on an existing endpoint, in which case its fibre supplies that edge.
    if(!interval.closed&&set.showArc)refreshLatitudeSetSurface(set,guide.surface);
    if(set===selectedLatitudeSet()){
      $('latitudeSetPhase').value=set.phase;
      updatePhaseReadout(set);
      if(!interval.closed)updateArcReadout(set,interval);
    }
  }
}
function changePinPhase(set,phase){
  if(set.phase===phase)return;
  set.phase=phase;
  refreshRotatedPins([set]);
}
function animatePinRotation(now){
  if(!rotations.size)return;
  const changed=[];
  for(const [set,timer] of rotations){
    if(timer.started===null)timer.started=now;
    // Half-degree slider steps at 15 degrees per second.
    const elapsed=Math.max(0,now-timer.started);
    const delta=(set.direction||1)*Math.floor(elapsed*30/1000)/2;
    const phase=((timer.initial+delta)%360+360)%360;
    if(phase!==set.phase){
      // Carry the whole interval by the same signed step, leaving the two
      // handle values alone. Wrapping the handles separately flips the arc.
      set.arcOffset=(set.arcOffset+phase-set.phase+360)%360;
      set.phase=phase;changed.push(set);
    }
  }
  if(changed.length)refreshRotatedPins(changed);
}
function updateLatitudeSetControls(){
  const set=selectedLatitudeSet();
  for(let id=1;id<=MAX_LATITUDE_SETS;id++){
    const item=latitudeSets.find(s=>s.id===id),chosen=id===selectedLatitudeSetId;
    $('set'+id).checked=!!item?.enabled;
    $('editSet'+id).setAttribute('aria-pressed',String(chosen));
    const slot=$('slot'+id);
    slot.classList.toggle('editing',chosen);
    slot.style.setProperty('--set-colour','#'+latitudeSetColour({colourIndex:id-1}).getHexString());
  }
  updatePlayback();
  $('latitudeSetEditor').hidden=!set;
  $('noSets').hidden=!!set?.enabled;
  if(!set)return;
  $('editorHeading').textContent='Set '+set.id;
  $('latitudeSetBody').hidden=!set.enabled;
  $('latitudeSetShowArcControl').hidden=!set.enabled;
  $('latitudeSetPhaseControl').hidden=!canRotate(set);
  $('latitudeSetArcAngles').hidden=Math.abs(set.latitude)===90;
  $('latitudeSetArcFull').hidden=Math.abs(set.latitude)===90;
  $('latitudeSetPoleSummary').textContent='Drag P'+set.id+' to tilt the set';
  $('latitudeSetPhase').disabled=set.count===0;
  $('latitudeSetKey').style.color='#'+latitudeSetColour(set).getHexString();
  for(const [id,key] of [['Count','count'],['Latitude','latitude'],['Phase','phase'],['PoleLatitude','poleLatitude'],['PoleLongitude','poleLongitude']]){
    $('latitudeSet'+id).value=set[key];
    if(id!=='Phase')$('latitudeSet'+id+'Value').textContent=id==='Count'?String(set[key]):set[key].toFixed(1)+'°';
  }
  updateArcControls(set);
}
function updateArcControls(set){
  $('latitudeSetShowArc').checked=set.showArc;
  for(const {input,key} of endpoints){
    input.value=set[key];
    $(input.id+'Value').textContent=set[key]+'°';
  }
  const interval=HopfLatitudeSets.arcInterval(set);
  updateArcTrack(interval);
  updateArcReadout(set,interval);
}
function updateArcReadout(set,interval){
  const polar=Math.abs(set.latitude)===90;
  const arcDescription=polar?'Arc collapses to a point':interval.closed?'':interval.span===0?'One point':interval.span+'° arc';
  const mask=HopfLatitudeSets.pinMask(set),onArc=mask.filter(Boolean).length;
  const pins=mask.length&&!interval.closed&&!polar?onArc+' of '+mask.length+(mask.length===1?' pin':' pins'):'';
  const status=$('latitudeSetArcStatus'),description=[arcDescription,pins].filter(Boolean).join(' · ');
  if(status.textContent!==description)status.textContent=description;
}
function useSelectedLatitudeSetPole(set){
  set.poleLatitude=Math.asin(Math.max(-1,Math.min(1,S.point[2])))*180/Math.PI;
  set.poleLongitude=Math.hypot(S.point[0],S.point[1])<1e-10?S.longitude:Math.atan2(S.point[1],S.point[0])*180/Math.PI;
}
// The pole ring and its label are the same handle. Measure motion from the
// true sphere point, keeping the original offset when the label was grabbed.
function hitLatitudePole(event){
  const box=$('base').getBoundingClientRect(),projected=new THREE.Vector3();
  let best=(event.pointerType==='touch'?15:10)**2,result=null;
  for(const set of latitudeSets){
    const guide=latitudeSetGuides.get(set.id);
    if(!set.enabled||!guide?.pole.visible||guide.sharedPole)continue;
    const point=HopfLatitudeSets.point(set.poleLatitude,set.poleLongitude);
    projected.copy(guide.pole.position).project(baseCamera);
    const x=box.left+(.5+.5*projected.x)*box.width,y=box.top+(.5-.5*projected.y)*box.height;
    const label=guide.label?.getBoundingClientRect?.();
    const onLabel=label&&!guide.label.hidden&&event.clientX>=label.left&&event.clientX<=label.right&&
      event.clientY>=label.top&&event.clientY<=label.bottom;
    const distance=onLabel?0:(x-event.clientX)**2+(y-event.clientY)**2;
    if(distance>best)continue;
    best=distance;
    projected.set(...point).project(baseCamera);
    result={set,point,x:box.left+(.5+.5*projected.x)*box.width,y:box.top+(.5-.5*projected.y)*box.height};
  }
  return result;
}
function hitLatitudeSetMarker(event){
  const box=$('base').getBoundingClientRect(),direction=new THREE.Vector3(),projected=new THREE.Vector3();baseCamera.getWorldDirection(direction);
  const tolerance=event.pointerType==='touch'?16:11;let nearest=null,distanceSquared=tolerance*tolerance;
  for(const item of latitudeSetPins){
    const p=item.point;if(p[0]*direction.x+p[1]*direction.y+p[2]*direction.z>=0)continue;
    projected.copy(item.marker.position).project(baseCamera);if(projected.z < -1||projected.z > 1)continue;
    const x=box.left+(projected.x*.5+.5)*box.width,y=box.top+(.5-projected.y*.5)*box.height,d=(event.clientX-x)**2+(event.clientY-y)**2;
    if(d<distanceSquared){nearest={point:p.slice(),included:item.included,distanceSquared:d,owner:(item.owners.find(o=>o.id===selectedLatitudeSetId)||item.owners[0]).id};distanceSquared=d;}
  }
  return nearest;
}
// Pick the projected active arc in screen pixels, including gaps between strokes.
// Hidden portions and the faint remainder of a partial arc are not targets.
function hitLatitudeArc(event){
  const box=$('base').getBoundingClientRect(),direction=new THREE.Vector3(),projected=new THREE.Vector3();
  baseCamera.getWorldDirection(direction);
  const limit=(event.pointerType==='touch'?12:7)**2;
  let closest=null,best=Infinity;
  for(const set of latitudeSets){
    if(!set.enabled)continue;
    // The same samples work for a dashed guide and its solid replacement.
    const guide=latitudeSetGuides.get(set.id);
    for(const p of guide.arcTargets){
      if(p[0]*direction.x+p[1]*direction.y+p[2]*direction.z>=0)continue;
      projected.set(...p).multiplyScalar(1.018).project(baseCamera);
      const dx=event.clientX-box.left-(.5+.5*projected.x)*box.width;
      const dy=event.clientY-box.top-(.5-.5*projected.y)*box.height;
      const d=dx*dx+dy*dy;
      const score=d-(set.id===selectedLatitudeSetId?1:0);
      if(d<=limit&&score<best){best=score;closest=set;}
    }
  }
  return closest;
}
function moveLatitudeArc(gesture,event){
  const set=gesture.arc;
  if(!set.enabled||!latitudeSets.includes(set))return;
  if(!gesture.initial){
    if(!gesture.pole)setRotating(set,false);
    selectedLatitudeSetId=set.id;
    gesture.initial={...set};
    updateLatitudeSetControls();
  }
  const to=pointerPoint(gesture.pole?{
    clientX:gesture.pole.x+event.clientX-gesture.x,
    clientY:gesture.pole.y+event.clientY-gesture.y
  }:event,true);
  if(!to||gesture.last&&samePoint(gesture.last,to))return;
  gesture.last=to;
  // Measure from the original press so moving back retraces exactly.
  Object.assign(set,HopfLatitudeSets.rotatedFrame(gesture.initial,gesture.point,to));
  refreshLatitudeSets(true);
  for(const name of ['Latitude','Longitude']){
    const value=set['pole'+name];
    $('latitudeSetPole'+name).value=value;
    $('latitudeSetPole'+name+'Value').textContent=value.toFixed(1)+'°';
  }
}
// Fixed slot numbers make the colour, pole label and settings survive hiding.
function addLatitudeSet(id){
  if(latitudeSets.length>=MAX_LATITUDE_SETS)return;
  const preset=id!==undefined;
  if(!preset)id=[1,2,3,4].find(n=>!latitudeSets.some(set=>set.id===n));
  // Distinct starting latitudes make the second family visible immediately.
  const set={...HopfLatitudeSets.equator,id,colourIndex:id-1,enabled:true,showArc:false,arcStart:0,arcEnd:360,arcOffset:0,
    direction:1,latitude:preset?[0,22,41,60][id-1]:0};
  if(preset&&id===1)set.count=southPoleExample?1:firstCount;
  if(!preset)useSelectedLatitudeSetPole(set);
  latitudeSets.push(set);selectSet(id);
}
function selectSet(id){
  selectedLatitudeSetId=id;
  refreshLatitudeSets();updateLatitudeSetControls();
}
function showSet(id){
  const set=latitudeSets.find(s=>s.id===id);
  if(!set){addLatitudeSet(id);return;}
  set.enabled=true;selectSet(id);
}
function setVisible(id,visible){
  if(visible){showSet(id);return;}
  const set=latitudeSets.find(s=>s.id===id);
  if(!set)return;
  set.enabled=false;setRotating(set,false);
  refreshLatitudeSets();updateLatitudeSetControls();
}
function removeLatitudeSet(id){
  const index=latitudeSets.findIndex(s=>s.id===id);
  if(index<0)return;
  setRotating(latitudeSets[index],false);
  latitudeSets.splice(index,1);
  if(selectedLatitudeSetId===id)selectedLatitudeSetId=latitudeSets[Math.min(index,latitudeSets.length-1)]?.id??null;
  refreshLatitudeSets();updateLatitudeSetControls();
}
for(let id=1;id<=MAX_LATITUDE_SETS;id++){
  $('set'+id).addEventListener('change',event=>{
    const visible=event.target.checked;
    setVisible(id,visible);
    if(!visible&&id===selectedLatitudeSetId){
      const next=latitudeSets.find(s=>s.enabled);
      if(next)selectSet(next.id);
    }
  });
  $('editSet'+id).addEventListener('click',()=>showSet(id));
}
$('resetSet').addEventListener('click',()=>{
  const id=selectedLatitudeSetId;
  if(!id)return;
  removeLatitudeSet(id);showSet(id);
});
$('latitudeSetShowArc').addEventListener('change',()=>{
  const set=selectedLatitudeSet();if(!set)return;
  set.showArc=$('latitudeSetShowArc').checked;refreshSelectedLatitudeSetArc(false);
});
$('latitudeSetArcFull').addEventListener('click',()=>{const set=selectedLatitudeSet();if(!set)return;set.arcStart=0;set.arcEnd=360;refreshSelectedLatitudeSetArc();});
$('latitudeSetUseSelected').addEventListener('click',()=>{const set=selectedLatitudeSet();if(!set)return;useSelectedLatitudeSetPole(set);refreshLatitudeSets();updateLatitudeSetControls();});
for(const [id,key,min,max] of [['Count','count',0,HopfLatitudeSets.MAX_COUNT],['Latitude','latitude',-90,90],['Phase','phase',0,360],['ArcStart','arcStart',0,360],['ArcEnd','arcEnd',0,360],['PoleLatitude','poleLatitude',-90,90],['PoleLongitude','poleLongitude',-180,180]]){
  $('latitudeSet'+id).addEventListener('input',()=>{
    const set=selectedLatitudeSet(),value=Number($('latitudeSet'+id).value);if(!set||!Number.isFinite(value))return;
    const next=Math.max(min,Math.min(max,key==='count'?Math.round(value):value));
    if(key==='arcStart'||key==='arcEnd')setArcEndpoint(set,key,next);
    else if(key==='phase'){setRotating(set,false);updatePlayback();changePinPhase(set,next);}
    else{
      set[key]=next;
      // Editing a slider changes the geometry, never the viewport or zoom.
      refreshLatitudeSets(true);updateLatitudeSetControls();
    }
  });
}
updateLatitudeSetControls();
function setTrailMode(mode) {
  S.trailMode=['off','fade','keep'].includes(mode)?mode:'off';
  $('trailMode').value=S.trailMode;
  $('tracerControls').hidden=S.trailMode!=='keep';
  $('trailHelp').hidden=S.trailMode==='off';
  $('trailHelp').textContent={off:'Follow previous positions of the selected point.',fade:'Circles and matching dots fade after you move.',keep:'Older circles and matching dots stay until replaced.'}[S.trailMode];
  trails.length=0;
  lastTrail=0;
  for(let i=0;i<TRAIL_COUNT;i++) {
    trailFibres[i].mesh.visible=false;
    trailMarkers[i].visible=false;
  }
  clearTracers();
}
$('trailMode').addEventListener('change',event=>setTrailMode(event.target.value));
$('tracerCount').addEventListener('input',event=>{
  S.tracerCount=Number(event.target.value);
  $('tracerCountValue').textContent=String(S.tracerCount);
  tracerPoints.length=Math.min(tracerPoints.length,S.tracerCount);
  updateTracers();
});
$('clearTracers').addEventListener('click',clearTracers);
// A sweep stores separate base paths. Never join a new drag to the end of the
// previous one, and bound its size without silently dropping earlier work.
const MAX_SWEEP_ROWS=512, SWEEP_SEGMENTS=128;
const sweepPaths=[];
let sweepEnabled=false,sweepStroke=null,sweepRowCount=0,sweepDirty=false,sweepFitPoints=[];
const sweepGeometry=new THREE.BufferGeometry();
const sweepMaterial=new THREE.ShaderMaterial({
  uniforms:{opacity:{value:.22}},transparent:true,depthTest:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:`
    attribute vec3 color;
    varying vec3 vColour;
    varying vec3 vPosition;
    varying vec3 vNormal;
    void main() {
      vColour=color; vPosition=position; vNormal=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
  fragmentShader:`
    uniform float opacity;
    varying vec3 vColour;
    varying vec3 vPosition;
    varying vec3 vNormal;
    void main() {
      float fade=1.0-smoothstep(4.8,6.0,length(vPosition));
      if(fade<.02) discard;
      float light=.68+.32*abs(dot(normalize(vNormal),normalize(vec3(-.45,.65,1.0))));
      gl_FragColor=vec4(vColour*light,opacity*fade);
    }
  `
});
const sweepMesh=new THREE.Mesh(sweepGeometry,sweepMaterial);
sweepMesh.frustumCulled=false; sweepMesh.renderOrder=-20; sweepMesh.visible=false; scene.add(sweepMesh);
const sweepPathGeometry=new THREE.BufferGeometry();
const sweepPathMaterial=new THREE.LineBasicMaterial({color:0x2a63c9,transparent:true,opacity:.9,depthWrite:false});
const sweepPathLine=new THREE.LineSegments(sweepPathGeometry,sweepPathMaterial);
sweepPathLine.frustumCulled=false; sweepPathLine.renderOrder=1; sweepPathLine.visible=false; baseScene.add(sweepPathLine);
function updateSweepControls() {
  $('clearSweep').disabled=sweepRowCount===0;
  $('clearSweep').hidden=!sweepEnabled||sweepRowCount===0;
  $('sweepHelp').hidden=!sweepEnabled;
  $('sweepStatus').hidden=!sweepEnabled||sweepRowCount<MAX_SWEEP_ROWS;
  $('sweepStatus').textContent=sweepRowCount>=MAX_SWEEP_ROWS?'Sweep is full. Clear it to start another path.':'';
  sweepMesh.visible=sweepEnabled;
  sweepPathLine.visible=sweepEnabled;
}
function endSweepStroke() {
  if(sweepStroke&&sweepEnabled&&sweepRowCount<MAX_SWEEP_ROWS) {
    const last=sweepStroke[sweepStroke.length-1];
    if(Math.hypot(...S.point.map((x,i)=>x-last[i]))>1e-5) {
      // Include the small final motion below the sampling threshold.
      sweepStroke.push(S.point.slice()); sweepRowCount++; sweepDirty=true;
    }
  }
  if(sweepStroke&&sweepStroke.length<2) {
    const i=sweepPaths.indexOf(sweepStroke);
    if(i>=0) { sweepPaths.splice(i,1); sweepRowCount-=sweepStroke.length; sweepDirty=true; }
  }
  sweepStroke=null;
  updateSweepControls();
}
function beginSweepStroke(seed=false) {
  endSweepStroke();
  if(seed&&sweepEnabled&&S.selectedPin>=0) recordSweep(S.point);
}
function recordSweep(point) {
  if(!sweepEnabled||sweepRowCount>=MAX_SWEEP_ROWS) return;
  if(!sweepStroke) {
    sweepStroke=[point.slice()]; sweepPaths.push(sweepStroke); sweepRowCount++;
  } else {
    const previous=sweepStroke[sweepStroke.length-1];
    if(Math.hypot(...point.map((x,i)=>x-previous[i]))<.018) return;
    const added=HopfSweep.resampleBetween(previous,point,.035);
    for(const p of added) {
      if(sweepRowCount>=MAX_SWEEP_ROWS) break;
      sweepStroke.push(p); sweepRowCount++;
    }
  }
  sweepDirty=true;
  updateSweepControls();
}
function rebuildSweep() {
  sweepDirty=false;
  const data=HopfSweep.build(sweepPaths,{segments:SWEEP_SEGMENTS,clipRadius:CLIP,maxRows:MAX_SWEEP_ROWS});
  const colours=new Float32Array(data.positions.length);
  data.rowBases.forEach((p,row)=>{
    const colour=colourFor(p);
    for(let j=0;j<=SWEEP_SEGMENTS;j++) {
      const i=(row*(SWEEP_SEGMENTS+1)+j)*3;
      colours[i]=colour.r; colours[i+1]=colour.g; colours[i+2]=colour.b;
    }
  });
  // Release replaced GPU buffers; the material and scene objects stay shared.
  sweepGeometry.dispose();
  sweepGeometry.setAttribute('position',new THREE.BufferAttribute(data.positions,3));
  sweepGeometry.setAttribute('color',new THREE.BufferAttribute(colours,3));
  sweepGeometry.setIndex(new THREE.BufferAttribute(data.indices,1));
  sweepGeometry.deleteAttribute('normal');
  sweepGeometry.computeVertexNormals();
  sweepFitPoints=[];
  if(data.indices.length) {
    sweepGeometry.computeBoundingBox();
    const {min,max}=sweepGeometry.boundingBox;
    for(const x of [min.x,max.x]) for(const y of [min.y,max.y]) for(const z of [min.z,max.z]) sweepFitPoints.push([x,y,z]);
  }
  const normal=sweepGeometry.attributes.normal.array;
  for(let row=0;row<data.rowBases.length;row++) {
    const a=row*(SWEEP_SEGMENTS+1)*3,b=a+SWEEP_SEGMENTS*3;
    for(let j=0;j<3;j++) normal[a+j]=normal[b+j]=(normal[a+j]+normal[b+j])*.5;
  }
  const path=[];
  for(const stroke of sweepPaths) for(let i=1;i<stroke.length;i++) {
    for(const p of [stroke[i-1],stroke[i]]) path.push(...p.map(x=>x*1.018));
  }
  sweepPathGeometry.dispose();
  sweepPathGeometry.setAttribute('position',new THREE.Float32BufferAttribute(path,3));
}
$('sweepEnabled').addEventListener('change',event=>{
  endSweepStroke(); sweepEnabled=event.target.checked;
  updateSweepControls();
});
$('clearSweep').addEventListener('click',()=>{
  sweepPaths.length=0; sweepStroke=null; sweepRowCount=0; sweepDirty=true;
  updateSweepControls();
});
for(const id of ['latitude','longitude']) {
  $(id).addEventListener('pointerdown',()=>beginSweepStroke(true));
  $(id).addEventListener('pointerup',endSweepStroke);
  $(id).addEventListener('pointercancel',endSweepStroke);
  $(id).addEventListener('keydown',()=>{if(!sweepStroke) beginSweepStroke(true);});
  $(id).addEventListener('keyup',endSweepStroke);
  $(id).addEventListener('blur',endSweepStroke);
}
for(const id of ['north','equator','south']) {
  $(id).addEventListener('click',()=>beginSweepStroke(true),true);
}
// Camera choice reads the already drawn curves. It does not alter fibres or
// close clipped arcs with fictitious segments across the viewing boundary.
function drawnCurve(fibre) {
  const points=[],data=fibre.points,segments=fibre.sampleVertexCount/2;
  if(!segments) return {points};
  points.push([data[0],data[1],data[2]]);
  for(let i=0;i<segments;i++) {
    const j=i*6+3;
    points.push([data[j],data[j+1],data[j+2]]);
  }
  return {points};
}
function clearerAngle() {
  if(syncLesson?.fit?.())return;
  if(sweepDirty) rebuildSweep();
  if(geodesicDirty) rebuildGeodesic();
  const focus=[...(active.mesh.visible?[active]:[]),...pinFibres.filter(f=>f.mesh.visible),...latitudeSetPins.map(item=>item.fibre).filter(f=>f.mesh.visible),...latitudeSetBoundaryFibres()];
  // Give the selected and pinned fibres priority. If there is no pinned
  // comparison, use a representative subset of the visible trail.
  if(focus.length<2) {
    const extra=S.trailMode==='keep'?tracerFibres:trailFibres;
    const visible=extra.filter(f=>f.mesh.visible);
    const stride=Math.max(1,Math.ceil(visible.length/7));
    for(let i=0;i<visible.length&&focus.length<8;i+=stride) focus.push(visible[i]);
  }
  const vertical=camera.fov*Math.PI/180;
  const horizontal=2*Math.atan(Math.tan(vertical/2)*camera.aspect);
  const curves=focus.map(drawnCurve);
  // Include the whole visible torus even when its discrete pins are hidden.
  const surfaceFit=latitudeSetSurfaceFitPoints();
  if(surfaceFit.length)curves.push({points:surfaceFit,closed:false});
  if(geodesicEnabled)curves.unshift(...geodesicPaths.map(path=>({points:path.points,closed:false,preserveShape:true})));
  // Fit the whole visible sheet while choosing the angle from actual fibres.
  if(sweepEnabled&&sweepFitPoints.length) curves.push({points:sweepFitPoints,closed:false});
  const chosen=HopfClearAngle.chooseFibreView(curves,{
    currentDirection:camera.position.clone().sub(controls.target).toArray(),
    fovRadians:Math.min(vertical,horizontal),maxCurves:Math.min(8,curves.length)
  });
  stopViewGestures();
  controls.enableDamping=false;
  camera.up.set(0,0,1);controls.reset();
  controls.target.set(...chosen.target);
  controls.maxDistance=Math.max(24,chosen.distance*1.15);
  camera.position.set(...chosen.direction).multiplyScalar(chosen.distance).add(controls.target);
  controls.update();
  controls.enableDamping=true;
}
$('clearerAngle').addEventListener('click',clearerAngle);

// Hit-test the clipped centreline segments in CSS pixels. The colour halo
// is wider than the line and should never enlarge the next hit target.
function pickFibre(pairs,x,y,width,height,matrix,tolerance){
  const m=matrix;
  let match=null,best=tolerance*tolerance,depth=Infinity;
  for(const pair of pairs){
    const {mesh,points:p,sampleVertexCount}=pair.fibre;
    if(!mesh.visible)continue;
    for(let i=0;i<sampleVertexCount*3;i+=6){
      const ax=p[i],ay=p[i+1],az=p[i+2],bx=p[i+3],by=p[i+4],bz=p[i+5];
      const aw=m[3]*ax+m[7]*ay+m[11]*az+m[15],bw=m[3]*bx+m[7]*by+m[11]*bz+m[15];
      if(aw<=0||bw<=0)continue;
      const x0=(1+(m[0]*ax+m[4]*ay+m[8]*az+m[12])/aw)*width/2;
      const x1=(1+(m[0]*bx+m[4]*by+m[8]*bz+m[12])/bw)*width/2;
      if(x<Math.min(x0,x1)-tolerance||x>Math.max(x0,x1)+tolerance)continue;
      const y0=(1-(m[1]*ax+m[5]*ay+m[9]*az+m[13])/aw)*height/2;
      const y1=(1-(m[1]*bx+m[5]*by+m[9]*bz+m[13])/bw)*height/2;
      const dx=x1-x0,dy=y1-y0;
      const t=Math.max(0,Math.min(1,((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy||1)));
      const d=(x-x0-t*dx)**2+(y-y0-t*dy)**2;
      if(d>tolerance*tolerance||d>best+1)continue;
      const z0=(m[2]*ax+m[6]*ay+m[10]*az+m[14])/aw;
      const z1=(m[2]*bx+m[6]*by+m[10]*bz+m[14])/bw;
      const z=z0+t*(z1-z0);
      if(z < -1||z>1||(d>=best-1&&z>=depth))continue;
      match=pair;best=d;depth=z;
    }
  }
  return match;
}
function visibleFibrePairs(){
  const pairs=[];
  function add(fibre,marker){
    if(fibre.mesh.visible&&marker.visible&&fibre.sampleVertexCount)pairs.push({fibre,marker});
  }
  for(let i=0;i<S.pins.length;i++)add(pinFibres[i],pinMarkers[i]);
  for(const item of latitudeSetPins)if(item.included)add(item.fibre,item.marker);
  add(active,marker);
  for(const {surface,arc} of latitudeSetGuides.values()){
    add(surface.boundaries[0],arc.start);
    add(surface.boundaries[1],arc.end);
  }
  return pairs;
}
const matchProjection=new THREE.Matrix4(),matchPoint=new THREE.Vector3(),matchDirection=new THREE.Vector3();
let matchPointer=null,matchedFibre=null;
function clearFibreMatch(){
  matchPointer=matchedFibre=null;
  $('matchRing').hidden=$('matchRear').hidden=true;
}
function refreshFibreMatch(now){
  if(!matchPointer)return;
  const {canvas,clientX,clientY,touch,expires}=matchPointer;
  if(now>=expires){clearFibreMatch();return;}
  if(!matchDirty)return;
  matchDirty=false;
  const box=canvas.getBoundingClientRect(),x=clientX-box.left,y=clientY-box.top;
  const pairs=visibleFibrePairs(),base=$('base');
  let pair=null;
  baseCamera.getWorldDirection(matchDirection);
  if(canvas===base){
    let best=(touch?16:11)**2;
    for(const candidate of pairs){
      const position=candidate.marker.position;
      if(position.dot(matchDirection)>=LIMB_EPSILON)continue;
      const p=matchPoint.copy(position).project(baseCamera);
      const d=(x-(p.x+1)*box.width/2)**2+(y-(1-p.y)*box.height/2)**2;
      if(d<best){pair=candidate;best=d;}
    }
  }else{
    camera.updateMatrixWorld();
    matchProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    pair=pickFibre(pairs,x,y,box.width,box.height,matchProjection.elements,touch?13:6);
  }
  matchedFibre=pair?.fibre;
  const ring=$('matchRing'),rear=$('matchRear');
  if(!pair){ring.hidden=rear.hidden=true;return;}
  const behind=pair.marker.position.dot(matchDirection)>=LIMB_EPSILON;
  const p=matchPoint.copy(pair.marker.position).project(baseCamera);
  ring.hidden=false;rear.hidden=!behind;
  ring.classList.toggle('rear',behind);
  ring.style.left=((p.x+1)*50)+'%';ring.style.top=((1-p.y)*50)+'%';
  ring.style.color='#'+pair.fibre.material.uniforms.colour.value.getHexString();
}
// The cameras share a gesture vocabulary but never share a pose. Use a
// fixed starting pose so two pointermoves in succession do not accumulate
// spurious tilt or zoom as the fingers turn about their midpoint.
function makeViewFocusable(canvas){
  canvas.setAttribute('tabindex','0');
  // Screen readers should pass the arrow keys through to the view.
  canvas.setAttribute('role','application');
}
function installViewGestures(){
  const stage=$('stage');
  const orbitFor=target=>target===$('base')?baseControls:target===$('view')?controls:null;
  const fingers=new Map();
  let owner=null,pair=false,start=null;
  function pose(c){
    const cam=c.object;
    return {c,q:cam.quaternion.clone(),radius:cam.position.distanceTo(c.target),zoom:cam.zoom};
  }
  function apply(from,dx,dy,turn,scale){
    const {c,q,radius,zoom}=from,cam=c.object;
    if(!Number.isFinite(dx+dy+turn+scale)||scale<=0)return;
    const orientation=q.clone(),length=Math.hypot(dx,dy);
    if(length){
      const radians=length*Math.PI/Math.max(120,c.domElement.clientHeight)/(c===baseControls?zoom:1);
      const axis=new THREE.Vector3(-dy,-dx,0).normalize();
      orientation.multiply(new THREE.Quaternion().setFromAxisAngle(axis,radians));
    }
    // Clockwise finger motion turns the image clockwise about the line of sight.
    orientation.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),turn));
    cam.up.set(0,1,0).applyQuaternion(orientation);
    const distance=c===controls?THREE.MathUtils.clamp(radius/scale,c.minDistance,c.maxDistance):radius;
    cam.position.set(0,0,distance).applyQuaternion(orientation).add(c.target);
    if(c===baseControls){
      cam.zoom=THREE.MathUtils.clamp(zoom*scale,.65,3);
      cam.updateProjectionMatrix();
    }
    c.update();cam.updateMatrixWorld();
    clearFibreMatch();
  }
  function begin(c){
    // A mouse drag may still have damping left. Drain it without jumping.
    if(c.enableDamping){
      const eye=c.object.position.clone(),target=c.target.clone();
      c.enableDamping=false;c.update();
      c.object.position.copy(eye);c.target.copy(target);c.update();c.enableDamping=true;
    }
    clearFibreMatch();
    return pose(c);
  }
  function geometry(){
    const [a,b]=fingers.values();
    if(!b)return {x:a.x,y:a.y};
    const x=b.x-a.x,y=b.y-a.y;
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,angle:Math.atan2(y,x),gap:Math.hypot(x,y)};
  }
  function anchor(){
    start=fingers.size===2||(!pair&&fingers.size===1)?{...begin(owner),...geometry()}:null;
  }
  function cancelSelection(handoff=false){
    if(!drag||!fingers.has(drag.id))return;
    // The first finger may have crossed the editing threshold before the
    // second landed. Undo just that provisional edit, not the whole scene.
    const before=fingers.get(drag.id).before;
    if(drag.editing)endSweepStroke();
    if(handoff&&before&&drag.moved){
      if(drag.editing){
        Object.assign(S,before);
        updateSelection();refreshPins();
      }else if(drag.initial&&latitudeSets.includes(drag.arc)){
        const {poleLatitude,poleLongitude,bearing}=drag.initial;
        Object.assign(drag.arc,{poleLatitude,poleLongitude,bearing});
        if(before.playing)setRotating(drag.arc,true);
        selectSet(before.selected);
      }
    }
    // Keep capture until the last release, but drop the pending tap.
    drag=null;baseControls.enabled=true;
  }
  function stop(){
    cancelSelection();
    for(const [id,{canvas}] of fingers)if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    fingers.clear();owner=start=null;pair=false;
  }
  function consume(e){
    if(e.cancelable)e.preventDefault();
    e.stopImmediatePropagation();
  }
  function onPointer(e){
    const id=e.pointerId,c=orbitFor(e.target),touch=e.pointerType==='touch';
    if(!touch&&!fingers.has(id)){
      // OrbitControls turns about a fixed vertical axis. After a roll that axis
      // is no longer upright on screen, so move the view as one finger would.
      if(e.type!=='pointerdown'||!c)return;
      c.enableRotate=c.object.up.z>.99999;
      if(c.enableRotate||fingers.size||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey)return;
    }
    if(e.type==='pointerdown'){
      if(!c||fingers.has(id))return;
      if(!fingers.size){owner=c;pair=false;}
      // Keep the usual mouse speed, which is twice that of a finger.
      fingers.set(id,{x:e.clientX,y:e.clientY,canvas:e.target,speed:touch?1:2*c.rotateSpeed});
      e.target.setPointerCapture(id);
      if(fingers.size>1){pair=true;cancelSelection(true);}
      anchor();
      if(pair)consume(e);
      return;
    }
    const finger=fingers.get(id);
    if(!finger)return;
    const editing=!pair&&drag?.id===id;
    if(e.type==='pointermove'){
      finger.x=e.clientX;finger.y=e.clientY;
      if(editing){
        if(!finger.before)finger.before=drag.arc?
          {selected:selectedLatitudeSetId,playing:rotations.has(drag.arc)}:
          {point:S.point.slice(),longitude:S.longitude,pins:S.pins.slice(),selectedPin:S.selectedPin};
        return; // Let the existing pin, pole and arc editor handle it.
      }
      consume(e);
      if(!start)return;
      const g=geometry(),dx=g.x-start.x,dy=g.y-start.y;
      if(!pair&&!finger.moved&&Math.hypot(dx,dy)<4)return;
      finger.moved=true;
      if(pair&&(start.gap<8||g.gap<8)){anchor();return;}
      const speed=pair?1:finger.speed;
      apply(start,dx*speed,dy*speed,pair?g.angle-start.angle:0,pair?g.gap/start.gap:1);
      return;
    }
    if(pair||(!editing&&finger.moved))consume(e);
    fingers.delete(id);
    if(fingers.size)anchor();
    else{owner=start=null;pair=false;}
  }
  // Capture on the common parent, before either canvas can claim a second
  // finger. Keep the first view even if the second lands on the other canvas.
  const capture={capture:true,passive:false};
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture']){
    stage.addEventListener(type,onPointer,capture);
  }
  // Three r128 also listens for legacy TouchEvents. Never process a pinch twice.
  for(const type of ['touchstart','touchmove','touchend','touchcancel']){
    stage.addEventListener(type,e=>{
      if(orbitFor(e.target))consume(e);
    },capture);
  }
  // Ignore duplicate Safari gestures while touch pointers own the camera.
  for(const type of ['gesturestart','gesturechange','gestureend']){
    stage.addEventListener(type,e=>{
      if(fingers.size&&orbitFor(e.target))consume(e);
    },capture);
  }
  // Leave ordinary scrolling to OrbitControls. Option/Alt-slide rotates the view.
  stage.addEventListener('wheel',e=>{
    const c=orbitFor(e.target);
    if(!c||e.deltaMode!==0||!e.altKey||e.ctrlKey||e.metaKey)return;
    consume(e);
    if(fingers.size||drag)return;
    const {deltaX:x,deltaY:y}=e;
    apply(begin(c),0,0,(Math.abs(x)>Math.abs(y)?x:y)*.009,1);
  },capture);
  // Arrow keys turn the focused view the way a drag in that direction would.
  const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  stage.addEventListener('keydown',e=>{
    const c=orbitFor(e.target),arrow=arrows[e.key];
    if(!c||!arrow||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    e.preventDefault();
    if(fingers.size||drag)return;
    const from=begin(c),[x,y]=arrow,step=Math.PI/36,cam=c.object;
    if(cam.up.z>.99999){
      const eye=cam.position.clone().sub(c.target),r=eye.length();
      const around=Math.atan2(eye.y,eye.x)-x*step;
      const down=THREE.MathUtils.clamp(Math.acos(eye.z/r)-y*step,.01,Math.PI-.01);
      cam.position.set(Math.sin(down)*Math.cos(around),Math.sin(down)*Math.sin(around),Math.cos(down))
        .multiplyScalar(r).add(c.target);
      c.update();cam.updateMatrixWorld();
    }else{
      // After a roll, turn about the axes of the screen.
      const pixels=step/Math.PI*Math.max(120,e.target.clientHeight)*(c===baseControls?from.zoom:1);
      apply(from,x*pixels,y*pixels,0,1);
    }
  });
  if(!lessonGestures)for(const canvas of [$('view'),$('base')]){
    makeViewFocusable(canvas);
    // A mouse drag also focuses the view. Show its outline only for the keyboard.
    canvas.addEventListener('pointerdown',()=>canvas.setAttribute('data-pointer',''),true);
    for(const type of ['keydown','blur'])canvas.addEventListener(type,()=>canvas.removeAttribute('data-pointer'));
  }
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  return stop;
}
const stopViewGestures=installViewGestures();

// Observe gestures without taking ownership from pin selection or the cameras.
function pointAtFibre(event){
  const touch=event.pointerType==='touch';
  if(event.target!==$('base')&&event.target!==$('view')){clearFibreMatch();return;}
  if(event.buttons||touch&&event.type!=='pointerup')return;
  if(lessonGestures&&!touch&&event.target===$('base')){
    const inside=pointerPoint(event,false);
    const canDrag=!inside||hitPinnedMarker(event)>=0||hitLatitudePole(event)||hitLatitudeSetMarker(event)||hitLatitudeArc(event);
    $('base').style.cursor=canDrag?'grab':'crosshair';
  }
  matchPointer={canvas:event.target,clientX:event.clientX,clientY:event.clientY,touch,expires:touch?performance.now()+1500:Infinity};
  matchDirty=true;
}
const matchStage=$('stage');
matchStage.addEventListener('pointermove',pointAtFibre,true);
matchStage.addEventListener('pointerup',pointAtFibre,true);
matchStage.addEventListener('pointerleave',event=>{if(event.pointerType!=='touch')clearFibreMatch();});
for(const type of ['pointercancel','pointerdown'])matchStage.addEventListener(type,clearFibreMatch,true);
for(const control of [controls,baseControls])control.addEventListener('change',()=>{matchDirty=true;});
for(const type of ['blur','scroll','resize'])window.addEventListener(type,clearFibreMatch);

// One intrinsic trajectory, with independent fibre selection and playback.
const G=HopfGeodesic;
let geodesicEnabled=false,geodesicPlaying=false,geodesicTime=0,geodesicLength=8,geodesicMomentum=.7;
let geodesicSeed=HopfSweep.lift(S.point),geodesicQ=geodesicSeed.slice(),geodesicV=G.initial(geodesicQ,35*Math.PI/180);
let geodesicDirty=true,geodesicTorusDirty=true,geodesicLastFrame=null,geodesicPaths=[],geodesicClipped=false;
const geodesicGroup=new THREE.Group();scene.add(geodesicGroup);
const geodesicMaterial=new THREE.ShaderMaterial({uniforms:{colour:{value:new THREE.Color()},opacity:{value:1},tubeRadius:{value:0}},vertexShader,fragmentShader,transparent:true,depthWrite:true,side:THREE.FrontSide});
const geodesicBaseMaterial=new THREE.MeshBasicMaterial({color:0xb56a00});
const geodesicBaseLine=new THREE.Mesh(new THREE.BufferGeometry(),geodesicBaseMaterial);
geodesicBaseLine.renderOrder=2;baseScene.add(geodesicBaseLine);
const geodesicTorusMaterial=sweepMaterial.clone();geodesicTorusMaterial.uniforms.opacity.value=.055;
const geodesicTorusMesh=new THREE.Mesh(new THREE.BufferGeometry(),geodesicTorusMaterial);
geodesicTorusMesh.visible=false;geodesicTorusMesh.frustumCulled=false;geodesicTorusMesh.renderOrder=-19;scene.add(geodesicTorusMesh);
// Sparse actual Hopf fibres describe the surface without a dense mesh grid.
// Low-opacity fibres keep the existing clipping and depth test, with no halo.
const geodesicTorusFibres=Array.from({length:6},()=>makeFibre(.008,.25));
const geodesicMarkerMaterial=new THREE.MeshBasicMaterial({color:0xb56a00,transparent:true,depthWrite:true});
const geodesicStartMarker=new THREE.Mesh(new THREE.SphereGeometry(.04,16,12),geodesicMarkerMaterial.clone());
const geodesicMovingMarker=new THREE.Mesh(new THREE.SphereGeometry(.065,20,14),geodesicMarkerMaterial.clone());
scene.add(geodesicStartMarker,geodesicMovingMarker);
const geodesicBaseStart=new THREE.Mesh(new THREE.SphereGeometry(.033,16,12),geodesicMarkerMaterial.clone());
const geodesicBaseMoving=new THREE.Mesh(new THREE.SphereGeometry(.06,20,14),geodesicMarkerMaterial.clone());
geodesicBaseStart.renderOrder=3;geodesicBaseMoving.renderOrder=3;baseScene.add(geodesicBaseStart,geodesicBaseMoving);
const geodesicMarkerOutline=new THREE.Mesh(new THREE.SphereGeometry(.077,20,14),new THREE.MeshBasicMaterial({side:THREE.BackSide}));
geodesicMovingMarker.add(geodesicMarkerOutline);
function updateGeodesicTheme(){
  const colour=new THREE.Color(dark?0xf4bd54:0xb56a00);
  geodesicMaterial.uniforms.colour.value.copy(colour);geodesicBaseMaterial.color.copy(colour);
  geodesicTorusMaterial.uniforms.opacity.value=dark?.075:.055;
  for(const fibre of geodesicTorusFibres)fibre.material.uniforms.colour.value.copy(colour);
  for(const marker of [geodesicStartMarker,geodesicMovingMarker,geodesicBaseStart,geodesicBaseMoving])marker.material.color.copy(colour);
  geodesicMarkerOutline.material.color.copy(scene.background);
  document.querySelector('.geodesic-swatch').style.background='#'+colour.getHexString();
  geodesicTorusDirty=true;
}
function updateGeodesicPlayback(){
  geodesicTime=Math.max(0,Math.min(geodesicLength,geodesicTime));
  $('geodesicTime').max=geodesicLength;$('geodesicTime').value=geodesicTime;
  $('geodesicTimeValue').textContent=geodesicTime.toFixed(2)+' / '+geodesicLength.toFixed(2);
  $('geodesicPlay').textContent=geodesicPlaying?'Pause':'Play';
  $('geodesicPlay').setAttribute('aria-pressed',String(geodesicPlaying));
  const q=G.point(geodesicQ,geodesicV,geodesicMomentum,geodesicTime),base=M.hopf(q);
  const limit=(CLIP*CLIP-1)/(CLIP*CLIP+1),visible=q[3]<=limit;
  geodesicGroup.visible=geodesicEnabled;geodesicBaseLine.visible=geodesicEnabled;
  geodesicTorusMesh.visible=geodesicEnabled&&$('geodesicTorus').checked;
  for(const fibre of geodesicTorusFibres)fibre.mesh.visible=geodesicTorusMesh.visible&&fibre.sampleVertexCount>0;
  geodesicBaseStart.visible=geodesicEnabled;geodesicBaseMoving.visible=geodesicEnabled;
  geodesicBaseStart.position.set(...M.hopf(geodesicQ)).multiplyScalar(1.025);
  geodesicBaseMoving.position.set(...base).multiplyScalar(1.025);
  for(const [marker,p] of [[geodesicStartMarker,geodesicQ],[geodesicMovingMarker,q]]){
    marker.visible=geodesicEnabled&&p[3]<=limit;
    if(marker.visible){
      const x=M.project(p),r=Math.hypot(...x),f=Math.max(0,Math.min(1,(r-4.8)/1.2));
      marker.position.set(...x);marker.material.opacity=1-f*f*(3-2*f);
    }
  }
  geodesicMarkerOutline.visible=geodesicMovingMarker.material.opacity>.85;
  const message=!visible?'The moving point is beyond the displayed radius; it remains visible downstairs.'
    :geodesicClipped?'Part of the path is outside the view. The downstairs circle stays complete.'
    :'The downstairs circle closes before the upstairs path generally does.';
  if($('geodesicStatus').textContent!==message)$('geodesicStatus').textContent=message;
}
class GeodesicPolyline extends THREE.Curve {
  constructor(points){super();this.points=points;}
  getPoint(t,target=new THREE.Vector3()){
    const x=Math.max(0,Math.min(1,t))*(this.points.length-1),i=Math.min(this.points.length-2,Math.floor(x));
    const a=this.points[i],b=this.points[i+1],f=x-i;
    return target.set(a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1]),a[2]+f*(b[2]-a[2]));
  }
}
function rebuildGeodesic(){
  geodesicDirty=false;
  const phase=Number($('geodesicPhase').value)*Math.PI/180;
  geodesicQ=G.phase(geodesicSeed,phase);
  // Move both initial data by the same Hopf action. Phase changes then slide
  // the curve along the fibres without rotating its downstairs direction.
  geodesicV=G.phase(G.initial(geodesicSeed,Number($('geodesicDirection').value)*Math.PI/180),phase);
  const data=G.sample(geodesicQ,geodesicV,geodesicMomentum,geodesicLength,CLIP);
  geodesicPaths=data.paths;geodesicClipped=data.clipped;
  for(const mesh of [...geodesicGroup.children]){
    const i=fibreRenderItems.findIndex(item=>item.mesh===mesh);
    if(i>=0){fibreRenderItems[i].haloMaterial.dispose();fibreRenderItems.splice(i,1);}
    mesh.geometry.dispose();geodesicGroup.remove(mesh);
  }
  for(const path of geodesicPaths){
    const geometry=new THREE.TubeGeometry(new GeodesicPolyline(path.points),path.points.length-1,.023,SIDES,false);
    const mesh=new THREE.Mesh(geometry,geodesicMaterial);mesh.frustumCulled=false;mesh.renderOrder=10;
    geodesicGroup.add(mesh);addDepthHalo(mesh);
  }
  const base=G.circle(geodesicQ,geodesicV,geodesicMomentum);
  geodesicBaseLine.geometry.dispose();
  geodesicBaseLine.geometry=new THREE.TubeGeometry(new GeodesicPolyline(base.points.map(p=>p.map(x=>x*1.018))),base.points.length-1,.012,6,true);
  geodesicTorusDirty=true;
  updateGeodesicPlayback();
}
function rebuildGeodesicTorus(){
  geodesicTorusDirty=false;
  const data=G.torus(geodesicQ,geodesicV,geodesicMomentum,{clipRadius:CLIP});
  const geometry=new THREE.BufferGeometry(),colours=new Float32Array(data.positions.length),colour=geodesicMaterial.uniforms.colour.value;
  for(let i=0;i<colours.length;i+=3){colours[i]=colour.r;colours[i+1]=colour.g;colours[i+2]=colour.b;}
  geometry.setAttribute('position',new THREE.BufferAttribute(data.positions,3));geometry.setAttribute('color',new THREE.BufferAttribute(colours,3));
  geometry.setIndex(new THREE.BufferAttribute(data.indices,1));geometry.computeVertexNormals();
  geodesicTorusMesh.geometry.dispose();geodesicTorusMesh.geometry=geometry;
  const base=G.circle(geodesicQ,geodesicV,geodesicMomentum,geodesicTorusFibres.length);
  geodesicTorusFibres.forEach((fibre,i)=>{
    fibre.update(base.points[i]);
    fibre.material.uniforms.colour.value.copy(colour);
    fibre.mesh.visible=geodesicEnabled&&$('geodesicTorus').checked&&fibre.sampleVertexCount>0;
  });
}
function changeGeodesic(){
  geodesicPlaying=false;geodesicTime=0;geodesicLastFrame=null;geodesicDirty=true;
  geodesicMomentum=Number($('geodesicMomentum').value);geodesicLength=Number($('geodesicLength').value);
  for(const id of ['geodesicPhase','geodesicDirection'])$(id+'Value').textContent=$(id).value+'°';
  $('geodesicMomentumValue').textContent=geodesicMomentum.toFixed(2);$('geodesicLengthValue').textContent=geodesicLength.toFixed(2);
  updateGeodesicPlayback();
}
$('geodesicEnabled').addEventListener('change',event=>{
  geodesicEnabled=event.target.checked;geodesicPlaying=false;geodesicLastFrame=null;
  $('geodesicControls').hidden=!geodesicEnabled;updateGeodesicPlayback();positionBaseView();
});
$('geodesicStart').addEventListener('click',()=>{geodesicSeed=HopfSweep.lift(S.point);changeGeodesic();});
for(const id of ['geodesicPhase','geodesicDirection','geodesicMomentum','geodesicLength'])$(id).addEventListener('input',changeGeodesic);
$('geodesicTorus').addEventListener('change',updateGeodesicPlayback);
$('geodesicPlay').addEventListener('click',()=>{
  if(geodesicTime>=geodesicLength)geodesicTime=0;
  geodesicPlaying=!geodesicPlaying;geodesicLastFrame=null;updateGeodesicPlayback();
});
$('geodesicReset').addEventListener('click',()=>{geodesicTime=0;geodesicPlaying=false;geodesicLastFrame=null;updateGeodesicPlayback();});
$('geodesicTime').addEventListener('input',()=>{geodesicTime=Number($('geodesicTime').value);geodesicPlaying=false;geodesicLastFrame=null;updateGeodesicPlayback();});
document.addEventListener('visibilitychange',()=>{geodesicLastFrame=null;});
function animateGeodesic(now){
  if(geodesicDirty)rebuildGeodesic();
  if(geodesicEnabled&&$('geodesicTorus').checked&&geodesicTorusDirty)rebuildGeodesicTorus();
  if(geodesicEnabled&&geodesicPlaying){
    if(geodesicLastFrame!==null)geodesicTime=Math.min(geodesicLength,geodesicTime+Math.min(.1,(now-geodesicLastFrame)/1000));
    if(geodesicTime>=geodesicLength)geodesicPlaying=false;
    updateGeodesicPlayback();
  }
  geodesicLastFrame=now;
}
function geodesicState(){return {enabled:geodesicEnabled,playing:geodesicPlaying,time:geodesicTime,length:geodesicLength,momentum:geodesicMomentum,torus:$('geodesicTorus').checked,start:geodesicQ.slice(),velocity:geodesicV.slice(),point:G.point(geodesicQ,geodesicV,geodesicMomentum,geodesicTime),paths:geodesicPaths.length,clipped:geodesicClipped,markerVisible:geodesicMovingMarker.visible,torusTriangles:geodesicTorusMesh.geometry.index?geodesicTorusMesh.geometry.index.count/3:0};}

// Exact Reeb-family position probability. Geometry is sampled intrinsically;
// the base density is analytic, and clipping never changes a dot's mass.
const Q=HopfQuantum, QUANTUM_COUNT=12288, QUANTUM_MAX=512;
let quantumEnabled=false,quantumN=16,quantumLimit=false,quantumPlaying=false;
let quantumDirty=true,quantumLastFrame=null,quantumProgress=Math.log(17),quantumVisibleCount=0;
let quantumA=HopfSweep.lift(S.point),quantumIntrinsic=new Float64Array(0);
const quantumPositions=new Float32Array(QUANTUM_COUNT*3),quantumGeometry=new THREE.BufferGeometry();
quantumGeometry.setAttribute('position',new THREE.BufferAttribute(quantumPositions,3).setUsage(THREE.DynamicDrawUsage));
quantumGeometry.setDrawRange(0,0);
const quantumMaterial=new THREE.ShaderMaterial({
  uniforms:{colour:{value:new THREE.Color()},dotSize:{value:3*renderer.getPixelRatio()},opacity:{value:.25}},
  vertexShader:`varying float vFade; uniform float dotSize;
    void main(){vFade=1.0-smoothstep(4.8,6.0,length(position));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=dotSize;}`,
  fragmentShader:`uniform vec3 colour; uniform float opacity; varying float vFade;
    void main(){float r=length(gl_PointCoord-vec2(.5));if(r>.5)discard;
      float a=(1.0-smoothstep(.25,.5,r))*opacity*vFade;if(a<.002)discard;
      gl_FragColor=vec4(colour,a);}`,
  transparent:true,depthTest:true,depthWrite:false
});
const quantumCloud=new THREE.Points(quantumGeometry,quantumMaterial);
quantumCloud.frustumCulled=false;quantumCloud.renderOrder=20;scene.add(quantumCloud);
const quantumBaseMaterial=new THREE.ShaderMaterial({
  uniforms:{target:{value:new THREE.Vector3(...S.point)},degree:{value:16},low:{value:new THREE.Color()},high:{value:new THREE.Color()}},
  vertexShader:`varying vec3 vBase;void main(){vBase=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`varying vec3 vBase;uniform vec3 target;uniform float degree;uniform vec3 low;uniform vec3 high;
    void main(){float s=clamp((1.0+dot(normalize(vBase),target))*.5,0.0,1.0);
      float relativeDensity=degree<.5?1.0:pow(s,degree);
      gl_FragColor=vec4(mix(low,high,relativeDensity),1.0);}`,
  depthTest:true,depthWrite:true
});
// The graticule is a separate depth-tested line layer. Its contrast follows
// the local density colour, so a uniform state still reads as a sphere without
// applying illumination to (and therefore changing) the quantitative map.
const quantumGridMaterial=new THREE.ShaderMaterial({
  uniforms:quantumBaseMaterial.uniforms,
  vertexShader:`varying vec3 vBase;void main(){vBase=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`varying vec3 vBase;uniform vec3 target;uniform float degree;uniform vec3 low;uniform vec3 high;
    void main(){float s=clamp((1.0+dot(normalize(vBase),target))*.5,0.0,1.0);
      float density=degree<.5?1.0:pow(s,degree);
      vec3 surface=mix(low,high,density);
      float luminance=dot(surface,vec3(.2126,.7152,.0722));
      vec3 ink=luminance<.38?vec3(.86,.95,.97):vec3(.10,.19,.23);
      gl_FragColor=vec4(ink,.38);}`,
  transparent:true,depthTest:true,depthWrite:false
});
function updateQuantumTheme(){
  const low=dark?'#182e3c':'#e9f2f5',high=dark?'#6ae0db':'#087886';
  quantumMaterial.uniforms.colour.value.set(dark?'#53d5d5':'#138f9b');
  quantumMaterial.uniforms.opacity.value=dark?.32:.28;
  quantumBaseMaterial.uniforms.low.value.set(low);quantumBaseMaterial.uniforms.high.value.set(high);
  $('quantumGradient').style.background='linear-gradient(90deg,'+low+','+high+')';
}
function updateQuantumReadout(){
  $('quantumBar').hidden=!quantumEnabled;
  $('quantumControls').hidden=!quantumEnabled;
  $('quantumFrequencyControl').hidden=quantumLimit;
  $('quantumRefinementControls').hidden=quantumLimit;
  $('quantumIntro').hidden=quantumLimit;
  $('quantumExplanation').hidden=!quantumEnabled;
  $('quantumN').value=quantumN;$('quantumNValue').textContent=quantumN;
  $('quantumN').disabled=quantumLimit;
  $('quantumPlay').disabled=quantumLimit;
  $('quantumPlay').textContent=quantumPlaying?'Pause':'Refine';
  $('quantumPlay').setAttribute('aria-pressed',String(quantumPlaying));
  $('quantumFiniteInfo').hidden=quantumLimit;
  $('quantumSampleHelp').hidden=quantumLimit;
  $('quantumEigenvalue').textContent=Q.eigenvalue(quantumN);
  $('quantumRadius').textContent=Q.radiusForMass(quantumN,.9).toFixed(3)+' rad';
  $('quantumPeak').textContent=quantumN+1;
  $('fibreKeyTitle').textContent=quantumEnabled?'Selected fibre · limiting orbit':'Selected fibre';
  quantumCloud.visible=quantumEnabled&&!quantumLimit;
  // Leave the narrow density peak visible around its selectable base point.
  marker.scale.setScalar(quantumEnabled&&!quantumLimit?.5:1);
  baseMesh.material=quantumEnabled&&!quantumLimit?quantumBaseMaterial:sphereMaterial;
  for(const graticule of baseGridLines)graticule.material=quantumEnabled&&!quantumLimit?quantumGridMaterial:baseGridMaterial;
  updateAxesAppearance();
  $('stage').classList.toggle('has-quantum',quantumEnabled);
  const message=quantumLimit?'Uniform probability along the fibre; a point mass downstairs.'
    :QUANTUM_COUNT.toLocaleString()+' equal-mass dots · '+(100*quantumVisibleCount/QUANTUM_COUNT).toFixed(1)+'% inside the projection cutoff.';
  if($('quantumStatus').textContent!==message)$('quantumStatus').textContent=message;
}
function rebuildQuantum(){
  quantumDirty=false;
  quantumA=HopfSweep.lift(S.point,quantumA);
  quantumBaseMaterial.uniforms.target.value.set(...S.point);
  quantumBaseMaterial.uniforms.degree.value=quantumN;
  quantumIntrinsic=Q.sample(quantumA,quantumN,QUANTUM_COUNT);
  quantumVisibleCount=0;
  const poleLimit=(CLIP*CLIP-1)/(CLIP*CLIP+1);
  for(let i=0;i<QUANTUM_COUNT;i++){
    const offset=4*i,w=quantumIntrinsic[offset+3];
    if(w>poleLimit)continue;
    const d=1-w,j=3*quantumVisibleCount++;
    quantumPositions[j]=quantumIntrinsic[offset]/d;
    quantumPositions[j+1]=quantumIntrinsic[offset+1]/d;
    quantumPositions[j+2]=quantumIntrinsic[offset+2]/d;
  }
  quantumGeometry.attributes.position.needsUpdate=true;
  quantumGeometry.setDrawRange(0,quantumVisibleCount);
  updateQuantumReadout();
}
function setQuantumN(value){
  quantumN=Math.max(0,Math.min(QUANTUM_MAX,Math.round(Number(value))));
  quantumProgress=Math.log(quantumN+1);quantumDirty=true;
  updateQuantumReadout();
}
$('quantumN').addEventListener('input',()=>{quantumPlaying=false;quantumLastFrame=null;setQuantumN($('quantumN').value);});
$('quantumPlay').addEventListener('click',()=>{
  if(quantumN===QUANTUM_MAX)setQuantumN(0);
  quantumPlaying=!quantumPlaying;quantumLastFrame=null;updateQuantumReadout();
});
$('quantumReset').addEventListener('click',()=>{
  quantumPlaying=false;quantumLimit=false;$('quantumLimit').checked=false;quantumLastFrame=null;setQuantumN(0);
});
$('quantumLimit').addEventListener('change',()=>{
  quantumLimit=$('quantumLimit').checked;quantumPlaying=false;quantumLastFrame=null;updateQuantumReadout();
});
$('quantumEnabled').addEventListener('change',()=>{
  quantumEnabled=$('quantumEnabled').checked;quantumPlaying=false;quantumLastFrame=null;
  quantumDirty=true;updateQuantumReadout();positionBaseView();
});
document.addEventListener('visibilitychange',()=>{quantumLastFrame=null;});
function animateQuantum(now){
  if(quantumEnabled&&!quantumLimit&&quantumPlaying){
    if(quantumLastFrame!==null){
      quantumProgress=Math.min(Math.log(QUANTUM_MAX+1),quantumProgress+Math.min(.1,(now-quantumLastFrame)/1000)*Math.log(QUANTUM_MAX+1)/8);
      const next=Math.round(Math.expm1(quantumProgress));
      if(next!==quantumN){quantumN=next;quantumDirty=true;}
      if(quantumProgress>=Math.log(QUANTUM_MAX+1)){quantumPlaying=false;updateQuantumReadout();}
    }
  }
  quantumLastFrame=now;
  if(quantumDirty&&quantumEnabled)rebuildQuantum();
}
function quantumState(){
  return {enabled:quantumEnabled,N:quantumN,eigenvalue:Q.eigenvalue(quantumN),limit:quantumLimit,playing:quantumPlaying,
    sampleCount:QUANTUM_COUNT,visibleCount:quantumVisibleCount,cloudVisible:quantumCloud.visible,
    heatmap:baseMesh.material===quantumBaseMaterial,basePoint:S.point.slice(),a:quantumA.slice(),
    radius90:Q.radiusForMass(quantumN,.9),drawCount:quantumGeometry.drawRange.count};
}

function fromSliders() {
  const latitude=Number($('latitude').value);
  S.longitude=Number($('longitude').value);
  movePin(HopfLatitudeSets.point(latitude,S.longitude));
}
$('latitude').addEventListener('input',fromSliders);$('longitude').addEventListener('input',fromSliders);
$('north').addEventListener('click',()=>movePin([0,0,1]));
$('south').addEventListener('click',()=>movePin([0,0,-1]));
$('equator').addEventListener('click',()=>movePin(HopfLatitudeSets.point(0,S.longitude)));
$('resetView').addEventListener('click',()=>{
  stopViewGestures();
  for(const c of [controls,baseControls]){
    const damping=c.enableDamping;
    c.enableDamping=false;c.update();c.object.up.set(0,0,1);c.reset();
    c.object.updateMatrixWorld();c.enableDamping=damping;
  }
});
// End preset strokes after their selection listener has recorded the move.
for(const id of ['north','equator','south']) $(id).addEventListener('click',endSweepStroke);
const media=window.matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const theme=$('theme').value;if(theme==='auto')document.documentElement.removeAttribute('data-theme');else document.documentElement.dataset.theme=theme;dark=theme==='dark'||(theme==='auto'&&media.matches);
  const css=getComputedStyle(document.documentElement),value=name=>css.getPropertyValue(name).trim();scene.background=new THREE.Color(value('--stage'));baseScene.background=new THREE.Color(value('--stage'));gridMaterial.color.set(value('--grid'));axesBaseColour.set(value('--muted'));baseGridMaterial.color.set(value('--muted'));sphereMaterial.color.set(value('--sphere'));updateSelection();S.pins.forEach((p,i)=>{if(i!==S.selectedPin)pinFibres[i].update(p);pinMarkers[i].material.color.copy(colourFor(p));});trails.forEach((item,i)=>{trailFibres[i].update(item.point);updateHistoryDot(trailMarkers[i],item.point,trailFibres[i].material.uniforms.opacity.value);});updateTracers();
  updateAxesAppearance();
  sweepMaterial.uniforms.opacity.value=dark?.25:.22;
  sweepPathMaterial.color.set(value('--accent'));
  sweepDirty=true;
  updateGeodesicTheme();
  updateQuantumTheme();
  refreshLatitudeSets();updateLatitudeSetControls();
}
$('theme').addEventListener('change',applyTheme);if(media.addEventListener)media.addEventListener('change',applyTheme);
function resize() {
  if($('intro').open)return;
  sizeExplorer($('view'));
}
function sizeExplorer(view) {
  // In short landscape layouts the camera controls sit beside the canvas.
  const main=$('stage'),base=$('baseStage'),w=view.clientWidth,h=view.clientHeight;
  if(!w||!h||!base.clientWidth||!base.clientHeight)return;
  renderer.setSize(w,h,false);camera.aspect=w/h;
  // The reset torus spans roughly 84% of the stage height horizontally.
  // In a small window, use whichever free rectangle fits the larger picture.
  const right=base.offsetLeft+base.offsetWidth,bottom=base.offsetTop+base.offsetHeight;
  const stacked=w<540 && (h-bottom-24)/.74 > w-right-30;
  const insetRight=stacked?0:right;
  const insetBottom=stacked?bottom:0;
  main.classList.toggle('stacked-inset',stacked);
  main.style.setProperty('--base-right',insetRight+'px');
  main.style.setProperty('--base-bottom',insetBottom+'px');
  const available=Math.max(1,Math.min(w-insetRight-30,(h-insetBottom-24)/.74));
  camera.zoom=controls.zoom0=Math.min(1,available/(.84*h));
  camera.setViewOffset(w,h,-insetRight/2,stacked?-insetBottom/2:-.06*h,w,h);
  camera.updateProjectionMatrix();
  baseRenderer.setSize(base.clientWidth,base.clientHeight,false);
  guideViewportHeight.value=baseRenderer.domElement.height;
  const aspect=base.clientWidth/base.clientHeight;
  baseCamera.left=-1.35*aspect;baseCamera.right=1.35*aspect;baseCamera.top=1.35;baseCamera.bottom=-1.35;baseCamera.updateProjectionMatrix();
}
// Browser zoom or a move to another display changes the pixel ratio.
function matchPixelRatio(){
  const ratio=Math.min(window.devicePixelRatio||1,2),scale=ratio/renderer.getPixelRatio();
  if(scale===1)return;
  for(const r of [renderer,baseRenderer])r.setPixelRatio(ratio);
  for(const {activeDashes,faintDashes} of latitudeSetGuides.values()){
    for(const dashes of [activeDashes,faintDashes])dashes.material.uniforms.size.value*=scale;
  }
  quantumMaterial.uniforms.dotSize.value*=scale;
  if(film)film.dirty=true;
  resize();
}
// Layer changes leave the base canvas in its permanent place in the stage.
function positionBaseView() { resize(); }
const resizeObserver=new ResizeObserver(resize);
resizeObserver.observe($('view'));resizeObserver.observe($('baseStage'));
updateQuantumReadout();positionBaseView();applyTheme();setTrailMode('off');updateSweepControls();
showSet(1);
// One temporary return point, independent of the solved example and of
// the sets and buffer objects currently owned by the renderer.
function captureSetup(){
  const orbit=c=>({eye:c.object.position.clone(),up:c.object.up.clone(),zoom:c.object.zoom,target:c.target.clone(),limit:c.maxDistance});
  return {
    sets:latitudeSets.map(s=>({...s})),selected:selectedLatitudeSetId,
    moving:[...rotations.keys()].map(s=>s.id),
    pins:S.pins.map(p=>p.slice()),pin:S.selectedPin,point:S.point.slice(),longitude:S.longitude,
    axes:$('axesEnabled').checked,below:arcScale.classList.contains('start-below'),
    view:orbit(controls),base:orbit(baseControls)
  };
}
function applySetup(state){
  stopViewGestures();
  // Finish any simultaneous pointer interaction without placing another pin.
  if(drag)endDrag({type:'pointercancel',pointerId:drag.id,stopImmediatePropagation(){}});
  if(arcDrag)endArcDrag({type:'pointercancel',pointerId:arcDrag.id});
  clearFibreMatch();
  rotations.clear();
  latitudeSets.splice(0,latitudeSets.length,...state.sets.map(s=>({...s})));
  selectedLatitudeSetId=state.selected;
  for(const set of latitudeSets)if(state.moving.includes(set.id))setRotating(set,true);
  S.pins=state.pins.map(p=>p.slice());S.selectedPin=state.pin;
  S.point=state.point.slice();S.longitude=state.longitude;
  $('axesEnabled').checked=state.axes;
  arcScale.classList.toggle('start-below',state.below);
  function restoreOrbit(c,saved){
    // Drain inertia before positioning. Zoom and the view offset come
    // from resize(), since the viewport may have changed in the meantime.
    const damping=c.enableDamping;
    c.enableDamping=false;c.reset();
    c.target.copy(saved.target);c.maxDistance=saved.limit;
    c.object.up.copy(saved.up);
    if(c===baseControls){c.object.zoom=saved.zoom;c.object.updateProjectionMatrix();}
    c.object.position.copy(saved.eye);c.update();c.object.updateMatrixWorld();c.enableDamping=damping;
  }
  restoreOrbit(controls,state.view);restoreOrbit(baseControls,state.base);
  updateAxesAppearance();updateSelection();refreshPins();
  refreshLatitudeSets();updateLatitudeSetControls();updateStartingView();
}
// A lesson can frame a camera and draw overlays. The ordinary explorer has no lesson.
const syncLesson=window.HopfLesson?.({
  $, M, S, scene, baseScene, camera, baseCamera, renderer, baseRenderer, controls,
  captureSetup, applySetup, makeFibre, active, pinMarkers, pinFibres, markerMaterial, FIBRE_CLIP,
  latitudeSets, latitudeSetGuides, selectedLatitudeSet, arcTrack, setArcEndpoint,
  refreshLatitudeSetArcGuide, refreshLatitudeSetSurface, updateBaseLabels,
  updateSelection, refreshPins, updateStartingView, selectPin, movePin, stopViewGestures,
  isDark:()=>dark, isDragging:()=>!!drag, setPairMode:enabled=>{linkPairActive=enabled;}
});
// A separate scene shares the existing WebGL context. A single instanced
// strip follows each projected circle. The soft light pass does not write
// depth, so the solid filaments still pass over and under one another.
function createIntroScene(){
  const movie=new THREE.Scene(),lens=new THREE.PerspectiveCamera(32,1,.05,90);
  const resolution=new THREE.Vector2(),origin=new THREE.Vector2();
  const background=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{resolution:{value:resolution},origin:{value:origin}},
    vertexShader:`void main(){gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform vec2 resolution,origin;
      float hash(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      void main(){
        vec2 xy=gl_FragCoord.xy/resolution;
        vec2 p=(xy-origin)*resolution/min(resolution.x,resolution.y);
        float r=dot(p,p);
        vec3 c=vec3(.014,.024,.060)+vec3(.008,.028,.050)*exp(-1.5*r);
        c+=vec3(.006,.095,.126)*exp(-6.*dot(p+vec2(.22,-.15),p+vec2(.22,-.15)));
        c+=vec3(.104,.035,.14)*exp(-5.*dot(p-vec2(.26,-.09),p-vec2(.26,-.09)));
        float grain=hash(gl_FragCoord.xy);
        c+=(grain-.5)*.013;
        vec2 cell=gl_FragCoord.xy/43.;
        float star=hash(floor(cell));
        vec2 delta=fract(cell)-.08-.84*vec2(hash(floor(cell)+7.),hash(floor(cell)+3.));
        c+=.39*vec3(.67,.89,1.)*smoothstep(.65,1.,star)*exp(-1250.*dot(delta,delta));
        gl_FragColor=vec4(c,1.);
      }`
  }));
  background.frustumCulled=false;background.renderOrder=-2;movie.add(background);
  const steps=256,capacity=168,shape=new THREE.InstancedBufferGeometry(),pos=[],indices=[];
  for(let i=0;i<=steps;i++){
    pos.push(i/steps,-1,0,i/steps,1,0);
    if(i<steps){const k=2*i;indices.push(k,k+2,k+1,k+1,k+2,k+3);}
  }
  shape.setIndex(indices);
  shape.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  function track(name,n=3){
    const data=new THREE.InstancedBufferAttribute(new Float32Array(capacity*n),n);
    data.setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute(name,data);return data;
  }
  const centres=track('centre'),basisA=track('basisA'),basisB=track('basisB'),
    tints=track('tint'),motion=track('motion',4),basePoints=track('basePoint',4);
  const palette=[0x49f5db,0x47ccff,0x6684ff,0xaf82ff,0xfc76c4,0xff977c,0xffda84,0x9fffcf]
    .map(hex=>new THREE.Color(hex));
  const ink=new THREE.Color();
  const uniforms={resolution:{value:resolution},lineScale:{value:1},distanceToEye:{value:1}};
  const vertexShader=`
    attribute vec3 centre,basisA,basisB,tint;
    attribute vec4 motion,basePoint;
    uniform vec2 resolution;
    uniform float lineScale,distanceToEye;
    varying vec3 pigment;
    varying float transverse,halfWidth,trail,light,depthCue;
    void main(){
      float f=position.x*motion.x;
      float a=6.2831853*(f+.115);
      vec3 p=centre+cos(a)*basisA+sin(a)*basisB;
      vec3 dp=-sin(a)*basisA+cos(a)*basisB;
      vec4 view=modelViewMatrix*vec4(p,1.);
      vec4 clip=projectionMatrix*view;
      vec4 d=projectionMatrix*modelViewMatrix*vec4(dp,0.);
      vec2 tangent=normalize((d.xy*clip.w-clip.xy*d.w)*resolution);
      float depth=distanceToEye/(-view.z);
      float travel=mix(motion.x,motion.w,smoothstep(.96,1.,motion.x));
      trail=f-travel;
      depthCue=clamp(.84+(depth-1.)*1.68,.36,1.15);
      float pulse=basePoint.w;
      light=motion.z*(1.+.5*pulse);
      pigment=mix(tint,vec3(1.),.16*pulse);
      halfWidth=max(.62,motion.y*lineScale*depth*.5)*(1.+.55*pulse);
      float extent=halfWidth+1.2;
      #ifdef HALO
        extent=halfWidth*7.5+4.;
      #endif
      transverse=position.y*extent;
      clip.xy+=vec2(-tangent.y,tangent.x)*transverse*2./resolution*clip.w;
      gl_Position=clip;
    }`;
  const fragmentShader=`
    varying vec3 pigment;
    varying float transverse,halfWidth,trail,light,depthCue;
    void main(){
      float x=abs(transverse);
      float v=transverse/halfWidth;
      float q=abs(fract(trail+.5)-.5);
      float spark=exp(-q*q*6500.);
      float sheen=pow(.5+.5*cos(6.2831853*(trail+.065)),9.);
      #ifdef HALO
        float falloff=x/(halfWidth+1.);
        float bloom=.155*exp(-falloff*falloff*.42)+.036*exp(-falloff*falloff*.065);
        bloom+=spark*.32*exp(-falloff*falloff*.115);
        gl_FragColor=vec4(pigment,bloom*light*depthCue);
      #else
        float coverage=1.-smoothstep(halfWidth-.72,halfWidth+.72,x);
        if(coverage*light<.025)discard;
        float tube=sqrt(max(0.,1.-v*v));
        float shine=exp(-12.*(v+.27)*(v+.27));
        vec3 col=pigment*(.51+.36*tube+.22*sheen);
        col=mix(col,vec3(1.),.26*shine+.15*sheen+.54*spark);
        gl_FragColor=vec4(col*depthCue,coverage*light);
      #endif
    }`;
  const passes=[false,true].map(halo=>{
    const mat=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      defines:halo?{HALO:1}:{},side:THREE.DoubleSide,transparent:true,
      depthWrite:!halo,blending:halo?THREE.AdditiveBlending:THREE.NormalBlending});
    const mesh=new THREE.Mesh(shape,mat); mesh.frustumCulled=false;mesh.renderOrder=halo?1:0;movie.add(mesh);
    return mat;
  });
  // A separate orthographic view in the same WebGL pass. The rows give the
  // explorer's initial right, up and eye directions in base-sphere coordinates.
  const globeUniforms={
    resolution:{value:resolution},globe:{value:new THREE.Vector3()},opacity:{value:0},
    transition:{value:0},
    baseView:{value:new THREE.Matrix3().set(1,0,0, 0,.6,.8, 0,-.8,.6)},pixelRatio:{value:1}
  };
  function overlay(geometry,order,vertexShader,fragmentShader){
    const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
      uniforms:globeUniforms,vertexShader,fragmentShader,transparent:true,
      depthTest:false,depthWrite:false,extensions:{derivatives:true}
    }));
    mesh.frustumCulled=false;mesh.renderOrder=order;movie.add(mesh);
    return mesh;
  }
  const globe=overlay(new THREE.PlaneGeometry(2,2),2,`
    uniform vec2 resolution;
    uniform vec3 globe;
    varying vec2 xy;
    void main(){
      xy=1.18*position.xy;
      gl_Position=vec4(2.*(globe.xy+globe.z*xy)/resolution-1.,0.,1.);
    }`,`
    uniform mat3 baseView;
    uniform vec3 globe;
    uniform float opacity,pixelRatio;
    varying vec2 xy;
    const float divisions=6./3.14159265; // grid every 30 degrees
    float grid(float angle){
      float d=abs(fract(angle+.5)-.5);
      return 1.-smoothstep(0.,max(.0001,fwidth(angle)*sqrt(pixelRatio)),d);
    }
    void main(){
      float r=length(xy),edge=(1.-r)*globe.z;
      vec3 n=vec3(xy,sqrt(max(0.,1.-r*r)));
      vec3 p=n*baseView;
      float meridian=grid(atan(p.y,p.x)*divisions)*smoothstep(.03,.24,length(p.xy));
      float latitude=grid(asin(clamp(p.z,-1.,1.))*divisions);
      float light=clamp(dot(n,vec3(-.52,.70,.49)),0.,1.);
      vec3 cyan=vec3(.52,.87,1.);
      vec3 body=mix(vec3(.026,.057,.13),vec3(.09,.25,.34),light);
      body+=cyan*(.19*max(meridian,latitude)+.22*pow(1.-n.z,3.));
      float rim=exp(-abs(edge)*.74);
      float halo=exp(-max(0.,r-1.)*24.);
      float inside=smoothstep(-.7,.7,edge);
      gl_FragColor=vec4(mix(cyan,body+.45*rim*cyan,inside),
        opacity*mix(.16*halo+.46*rim,1.,inside));
    }`);
  // The dot and its circle share the same instance data, including colour,
  // draw progress, highlight and fade. Keep the far hemisphere visible but dim.
  const dots=new THREE.InstancedBufferGeometry();
  dots.setIndex(globe.geometry.index);
  dots.setAttribute('position',globe.geometry.attributes.position);
  dots.setAttribute('basePoint',basePoints);
  dots.setAttribute('tint',tints);
  dots.setAttribute('motion',motion);
  const markers=overlay(dots,3,`
    attribute vec4 basePoint,motion;
    attribute vec3 tint;
    uniform mat3 baseView;
    uniform vec2 resolution;
    uniform vec3 globe;
    uniform float pixelRatio,opacity,transition;
    varying vec2 xy;
    varying vec3 pigment;
    varying float alpha,pulse;
    void main(){
      vec3 p=baseView*basePoint.xyz;
      float front=smoothstep(-.34,.34,p.z);
      float lead=smoothstep(2.1,5.9,motion.y);
      pulse=basePoint.w;
      pigment=mix(tint,vec3(1.),.16*pulse);
      alpha=opacity*motion.z*smoothstep(0.,.035,motion.x)*mix(.44+.42*lead,1.,front);
      float unit=clamp(globe.z/130.,.66*pixelRatio,1.5*pixelRatio);
      float size=unit*(motion.y+.45)*mix(.82,1.,front)*(1.+.55*pulse);
      // Meet the raised .055-radius pins, scaled by .82 in the explorer.
      size=mix(size,.055*.82*globe.z,transition);
      xy=position.xy*4.;
      vec2 centre=globe.xy+globe.z*p.xy*mix(1.,1.018,transition);
      gl_Position=vec4(2.*(centre+size*xy)/resolution-1.,0.,1.);
    }`,`
    varying vec2 xy;
    varying vec3 pigment;
    varying float alpha,pulse;
    void main(){
      float r=length(xy);
      float core=1.-smoothstep(.77,1.1,r);
      float halo=(.4+.48*pulse)*exp(-.35*r*r);
      vec3 col=mix(pigment,vec3(1.),.48*exp(-3.*r*r));
      gl_FragColor=vec4(col,alpha*max(core,halo));
    }`);
  const target=new THREE.Vector3();
  function render(frame,w,h,poster,landing,t=0){
    const {tilt,roll,centre,radius,rings,sphereOpacity}=frame;
    let {span,cx,cy,sphereX,sphereY,sphereRadius}=HopfIntro.layout(w,h,sphereOpacity,poster);
    lens.aspect=w/h;lens.zoom=1;
    const focal=h/(2*Math.tan(lens.fov*Math.PI/360));
    let dist=radius/Math.sin(Math.atan(span/(2*focal)));
    target.fromArray(centre);
    lens.position.set(0,-Math.sin(tilt),Math.cos(tilt)).multiplyScalar(dist).add(target);
    lens.up.set(0,Math.cos(tilt),Math.sin(tilt));
    lens.lookAt(target);lens.rotateZ(roll);
    const mix=THREE.MathUtils.lerp;
    if(landing){
      // Express the explorer's offset projection in full-window pixels.
      // Interpolate screen scale separately so the torus never balloons.
      const {main,base}=landing,p=camera.projectionMatrix.elements;
      const endDistance=camera.position.distanceTo(controls.target);
      const scale=mix(focal/dist,main.height*p[5]/(2*endDistance),t);
      dist=mix(dist,endDistance,t);
      lens.zoom=scale*dist/focal;
      lens.quaternion.slerp(camera.quaternion,t);
      lens.position.set(0,0,dist).applyQuaternion(lens.quaternion).add(target.lerp(controls.target,t));
      cx=mix(cx,(main.left+main.width*(1-p[8])/2)/w,t);
      cy=mix(cy,(main.top+main.height*(1+p[9])/2)/h,t);
      // Leave the globe room when a stacked pair moves side by side.
      if(w<.88*h&&!$('stage').classList.contains('stacked-inset'))cy+=.12*t*(1-t);
      sphereX=mix(sphereX,base.left+base.width/2,t);
      sphereY=mix(sphereY,base.top+base.height/2,t);
      sphereRadius=mix(sphereRadius,base.height*baseCamera.projectionMatrix.elements[5]/2,t);
    }
    lens.setViewOffset(w,h,(.5-cx)*w,(.5-cy)*h,w,h);
    renderer.getDrawingBufferSize(resolution);origin.set(cx,1-cy);
    const lineScale=Math.max(.58,Math.min(1.65,span/560));
    uniforms.lineScale.value=lineScale*resolution.x/w;
    globeUniforms.transition.value=t;
    uniforms.distanceToEye.value=dist;
    globe.visible=markers.visible=sphereOpacity>0;
    if(globe.visible){
      const ratio=resolution.x/w;
      globeUniforms.globe.value.set(sphereX*ratio,(h-sphereY)*ratio,sphereRadius*ratio);
      globeUniforms.opacity.value=sphereOpacity;
      globeUniforms.pixelRatio.value=ratio;
    }
    // Draw the solid rings first so a faint incoming strand cannot punch
    // a dark hole through a brighter one at a crossing.
    const visible=landing?HopfIntro.transitionRings(rings,landing.points,t)
      .sort((a,b)=>b.opacity-a.opacity):rings;
    shape.instanceCount=dots.instanceCount=visible.length;
    visible.forEach(({point,from,opacity},i)=>{
      const source=landing?rings[from]:rings[i];
      const {draw,width,hue,light,phase,pulse}=source||rings[0];
      const {center,u,v,radius:r}=M.circle(point);
      basePoints.setXYZW(i,...point,pulse);
      centres.setXYZ(i,...center);
      basisA.setXYZ(i,u[0]*r,u[1]*r,u[2]*r);
      basisB.setXYZ(i,v[0]*r,v[1]*r,v[2]*r);
      const x=hue*palette.length,k=Math.floor(x);
      ink.copy(palette[k]).lerp(palette[(k+1)%palette.length],x-k);
      if(landing)ink.lerp(colourFor(point),source?t:1);
      tints.setXYZ(i,ink.r,ink.g,ink.b);
      // Match the projected diameter of the explorer's .016-radius tubes.
      const diameter=landing?mix(width,.032*focal*lens.zoom/(dist*lineScale),t):width;
      motion.setXYZW(i,draw,diameter,opacity??light,phase);
    });
    for(const attr of [centres,basisA,basisB,tints,motion,basePoints])attr.needsUpdate=true;
    renderer.render(movie,lens);
  }
  function dispose(){
    shape.dispose();passes.forEach(mat=>mat.dispose());
    for(const mesh of [background,globe,markers]){
      mesh.geometry.dispose();mesh.material.dispose();
    }
  }
  return {render,dispose};
}
const intro=$('intro'),scrub=$('introScrub'),pauseButton=$('introPause');
const introClock=seconds=>'0:'+String(Math.floor(seconds)).padStart(2,'0');
let film=null;
// Keep the film's scrub range at 26 s. Only reaching the end in playback runs
// the extra second that brings the eight closing rings into the explorer.
function startTransition(){
  const preview=document.createElement('canvas');
  preview.setAttribute('aria-hidden','true');
  $('stage').prepend(preview);
  intro.dataset.transitioning='';
  pauseButton.parentElement.inert=true;
  $('introSkip').focus({preventScroll:true});
  // Replays can return to arbitrary tilted sets, projections and trails.
  // Dissolve into those as they are, without changing the user's setup.
  const sets=latitudeSets.filter(s=>s.enabled),set=sets[0];
  const atHome=[controls,baseControls].every(c=>c.object.position.distanceToSquared(c.position0)<1e-10&&
    c.target.distanceToSquared(c.target0)<1e-10&&c.object.up.z>.99999);
  // The film's globe lands on the standard view from above the equator.
  const equator=atHome&&!southPoleExample&&sets.length===1&&set.latitude===0&&set.poleLatitude===90&&
    !set.showArc&&set.count>0&&!S.pins.length&&!syncLesson;
  film.transition={preview,points:equator?HopfLatitudeSets.points(set):null};
}
function drawTransition(frame,w,h){
  const state=film.transition,{preview,points}=state;
  // The film and explorer share one WebGL canvas. Paint the stationary
  // explorer once underneath the dialog, and refresh it on layout changes.
  const main=preview.getBoundingClientRect(),base=$('base').getBoundingClientRect();
  if(!state.main||main.width!==state.main.width||main.height!==state.main.height||
      base.width!==state.base.width||base.height!==state.base.height){
    sizeExplorer(preview);
    drawExplorer(preview);
    preview.width=renderer.domElement.width;preview.height=renderer.domElement.height;
    preview.getContext('2d').drawImage(renderer.domElement,0,0);
    renderer.setSize(w,h,false);
  }
  state.main=main;state.base=base;
  const elapsed=film.time-HopfIntro.duration;
  const motion=points?THREE.MathUtils.smoothstep(elapsed,0,.8):0;
  film.artist.render(frame,w,h,false,points?state:null,motion);
  // Let the controls emerge once the two projections nearly coincide.
  intro.style.opacity=1-THREE.MathUtils.smoothstep(elapsed,points ? .68 : 0,1);
}
function setIntroPlaying(playing){
  film.playing=playing;film.last=null;
  pauseButton.dataset.playing=String(playing);
  const action=playing?'Pause':film.time>=HopfIntro.duration?'Replay':'Resume';
  pauseButton.title=action;pauseButton.setAttribute('aria-label',action);
}
function drawIntro(now){
  const w=intro.clientWidth,h=intro.clientHeight;
  if(!w||!h||document.hidden)return;
  if(film.playing){
    if(film.last!==null)film.time+=Math.min(.12,Math.max(0,now-film.last)/1000);
    film.last=now;
    if(film.time>=HopfIntro.duration+1){closeIntro();return;}
    if(film.time>=HopfIntro.duration&&!film.transition)startTransition();
  }
  if(film.w!==w||film.h!==h){
    film.w=w;film.h=h;film.dirty=true;
    renderer.setSize(w,h,false);
  }
  if(!film.playing&&!film.dirty)return;
  film.dirty=false;
  const frame=HopfIntro.frame(film.time,film.poster);
  if(film.transition)drawTransition(frame,w,h);
  else film.artist.render(frame,w,h,film.poster);
  if(film.poster)return;
  const caption=$('introCaption');
  if(caption.textContent!==frame.caption)caption.textContent=frame.caption;
  caption.style.opacity=frame.captionOpacity;
  scrub.value=film.time;
  const clock=introClock(film.time);
  if(film.clock!==clock){
    film.clock=clock;
    $('introTime').textContent=clock+' / '+introClock(HopfIntro.duration);
    scrub.setAttribute('aria-valuetext',Math.floor(film.time)+' of '+HopfIntro.duration+' seconds');
  }
}
function playIntro(){
  film.poster=false;film.time=0;
  $('introCover').hidden=true;$('introControls').hidden=false;
  setIntroPlaying(true);pauseButton.focus({preventScroll:true});
}
function openIntro(poster){
  if(film||arcDrag||drag||typeof intro.showModal!=='function')return;
  const view=$('view');
  stopViewGestures();
  film={artist:createIntroScene(),opened:performance.now(),playing:false,poster,time:0,
    dirty:true,mainEnabled:controls.enabled,baseEnabled:baseControls.enabled};
  clearFibreMatch();controls.enabled=baseControls.enabled=false;
  $('introCover').hidden=!poster;$('introControls').hidden=poster;
  view.removeAttribute('tabindex');view.removeAttribute('role');
  view.setAttribute('aria-hidden','true');intro.prepend(view);intro.showModal();
  if(!poster)playIntro();
  drawIntro(performance.now());
}
function closeIntro(){
  if(!film)return;
  const elapsed=performance.now()-film.opened,view=$('view');
  controls.enabled=film.mainEnabled;baseControls.enabled=film.baseEnabled;
  if(film.transition){
    film.transition.preview.remove();
    delete intro.dataset.transitioning;
    intro.style.opacity='';
    pauseButton.parentElement.inert=false;
  }
  $('stage').prepend(view);view.removeAttribute('aria-hidden');
  if(!lessonGestures)makeViewFocusable(view);
  intro.close();film.artist.dispose();film=null;
  // Return to the previous selections and playback times, including any
  // fading trail. The introduction never updates the explorer's geometry.
  rebaseRotations();
  geodesicLastFrame=quantumLastFrame=null;
  for(const item of trails)item.at+=elapsed;
  lastTrail+=elapsed;
  resize();$('introReplay').focus({preventScroll:true});
}
function toggleIntro(){
  if(film.transition)return;
  if(film.time>=HopfIntro.duration)film.time=0;
  setIntroPlaying(!film.playing);
}
$('introStart').addEventListener('click',playIntro);
$('introExplore').addEventListener('click',closeIntro);
$('introSkip').addEventListener('click',closeIntro);
$('introReplay').addEventListener('click',()=>openIntro(false));
pauseButton.addEventListener('click',toggleIntro);
scrub.addEventListener('input',()=>{
  if(film.transition)return;
  film.time=Number(scrub.value);film.dirty=true;setIntroPlaying(false);
});
intro.addEventListener('cancel',event=>{event.preventDefault();closeIntro();});
// Fragment navigation can focus the dialog after playIntro has focused Pause.
intro.addEventListener('focus',()=>{
  if(film&&!film.poster&&!film.transition)pauseButton.focus({preventScroll:true});
});
intro.addEventListener('keydown',event=>{
  if(!film||film.poster||event.code!=='Space'||event.target.tagName==='BUTTON')return;
  event.preventDefault();if(!event.repeat)toggleIntro();
});
document.addEventListener('visibilitychange',()=>{
  if(film){film.last=null;film.dirty=true;}
});
if(typeof intro.showModal==='function'){
  $('introReplay').hidden=false;
  // Watch intro starts playback. Only a direct visit needs the cover.
  if(location.hash==='#intro')openIntro(false);
  else if(!syncLesson&&!southPoleExample&&location.hash!=='#explore')openIntro(true);
}
// Direct lesson links reveal the question. Starting it stays optional.
if(syncLesson && location.hash==='#lesson' && $('lessonToggle').getAttribute('aria-expanded')==='false'){
  $('lessonToggle').click();
}
// A backgrounded tab must not skip the rest of the demonstration.
document.addEventListener('visibilitychange',()=>{
  rebaseRotations();
});
$('reference').addEventListener('toggle',()=>{
  if($('reference').open)$('reference').scrollIntoView({block:'nearest'});
});
if(southPoleExample)$('stageHint').textContent='Move the Latitude slider towards −90°.';
// Once exploration begins keep the foreground clear, especially at high zoom.
for(const [element,event] of [[$('stage'),'pointerdown'],[$('view'),'wheel'],[$('controlDock'),'input']]){
  element.addEventListener(event,()=>{$('stageHint').hidden=true;},{capture:true,once:true,passive:true});
}
function updateStartingView(){
  // A trail or sweep can outlive its pin. Keep its controls accessible.
  const hideMotion=!S.pins.length&&S.trailMode==='off'&&!sweepEnabled&&!sweepRowCount;
  const hasGeometry=$('stage').classList.contains('guided')||S.pins.length>0||latitudeSets.some(set=>set.enabled)||mainAxes.visible||
    (sweepEnabled&&sweepRowCount>1)||geodesicEnabled||quantumEnabled||
    tracerFibres.some(f=>f.mesh.visible)||trailFibres.some(f=>f.mesh.visible);
  const motion=$('motionControls'),hint=$('firstHint');
  if(motion.hidden!==hideMotion)motion.hidden=hideMotion;
  if(hint.hidden!==hasGeometry)hint.hidden=hasGeometry;
}
function animate(now) {
  requestAnimationFrame(animate);
  matchPixelRatio();
  if(film){drawIntro(now);if(film)return;}
  controls.update();
  animatePinRotation(now);
  syncLesson?.(now);
  for(let i=0;i<TRAIL_COUNT;i++) {
    const item=trails[i];
    const opacity=item&&S.trailMode==='fade'?.32*Math.max(0,1-(now-item.at)/2200):0;
    trailFibres[i].material.uniforms.opacity.value=opacity;
    trailFibres[i].mesh.visible=opacity>.005;
    trailMarkers[i].material.opacity=opacity;
    trailMarkers[i].visible=opacity>.005&&!samePoint(item.point,S.point);
  }
  for(let i=0;i<MAX_TRACERS;i++) {
    tracerMarkers[i].visible=S.trailMode==='keep'&&i<tracerPoints.length&&!samePoint(tracerPoints[i],S.point);
  }
  if(sweepDirty) rebuildSweep();
  animateGeodesic(now);
  animateQuantum(now);
  refreshFibreMatch(now);
  drawExplorer($('view'));
}
function drawExplorer(view){
  updateStartingView();
  if(latitudeSetPins.length)orientOpenPins();
  prepareFibreRendering();
  renderer.render(scene,camera);baseRenderer.render(baseScene,baseCamera);
  labelPositions(mainLabels,camera,view);labelPositions(baseLabels,baseCamera,$('baseStage'));
  updateBaseLabels();
}
requestAnimationFrame(animate);
window.HopfViewer={selectPoint:movePin,camera,baseCamera,controls,baseControls,getLatitudeSets,getLatitudeSetSurfaceState,getLatitudeSetArcState,getGeodesicState:geodesicState,getQuantumState:quantumState,getQuantumPositions:()=>Array.from(quantumPositions.slice(0,3*quantumVisibleCount)),getState:()=>({point:S.point.slice(),pins:S.pins.map(p=>p.slice()),latitudeSetVisiblePins:latitudeSetPins.filter(pin=>pin.included).length,latitudeSetOpenPins:latitudeSetPins.filter(pin=>!pin.included).length,trailMode:S.trailMode,selectedPin:S.selectedPin,tracerCount:S.tracerCount,tracerPoints:tracerPoints.map(p=>p.slice()),sweepEnabled,sweepRows:sweepRowCount,sweepStrokes:sweepPaths.length,sweepTriangles:sweepGeometry.index?sweepGeometry.index.count/3:0,dragging:!!drag,activeVertices:active.geometry.drawRange.count,theme:$('theme').value}),getFibrePositions:()=>Array.from(active.points),getHistoryDots:()=>({kept:tracerMarkers.map(m=>({visible:m.visible,opacity:m.material.opacity,point:m.position.toArray()})),fading:trailMarkers.map(m=>({visible:m.visible,opacity:m.material.opacity,point:m.position.toArray()}))}),renderers:[renderer,baseRenderer]};
})();
