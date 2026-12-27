/*
Required Notice: The Hopf fibration — Copyright © 2026 Steven Flynn.
PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
Embedded educational works: CC BY-NC 4.0 — https://creativecommons.org/licenses/by-nc/4.0/
*/
/* Deterministic view selection for already sampled fibres. No geometry changes.
 * Input: [{points:[[x,y,z],...],closed:boolean}], active fibre first.
 * options: currentDirection (target -> camera), fovRadians (limiting field of
 * view, horizontal or vertical), maxSegments (default 64), maxCurves (8).
 * Returns a unit direction, target, radius, fit distance and diagnostics.
 */
(function (root) {
  'use strict';
  const EPS=1e-10, TAU=2*Math.PI;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const length=a=>Math.hypot(a[0],a[1],a[2]);
  const unit=a=>{const n=length(a);return n>EPS?a.map(v=>v/n):[0,-1,0];};
  function safeDirection(d) {
    d=unit(d);
    // OrbitControls uses Z-up; leave room around its polar singularities.
    if(Math.abs(d[2])>.95) {
      const horizontal=Math.hypot(d[0],d[1]),scale=Math.sqrt(1-.95*.95);
      return [horizontal>EPS?d[0]*scale/horizontal:scale,horizontal>EPS?d[1]*scale/horizontal:0,Math.sign(d[2])*.95];
    }
    return d;
  }
  function prepareCurve(curve,segments) {
    const raw=(Array.isArray(curve)?curve:curve.points)||[];
    const p=[];
    for(const v of raw) if(v&&v.length>=3&&Number.isFinite(v[0])&&Number.isFinite(v[1])&&Number.isFinite(v[2])) {
      const q=[v[0],v[1],v[2]];
      if(!p.length||length(sub(q,p[p.length-1]))>EPS)p.push(q);
    }
    if(p.length<2)return null;
    const span=Math.max(...p.map(v=>length(sub(v,p[0]))));
    const touching=length(sub(p[0],p[p.length-1]))<Math.max(EPS,span*1e-5);
    const closed=typeof curve.closed==='boolean'?curve.closed:touching;
    if(touching)p.pop();
    if(p.length<2)return null;
    if(closed)p.push(p[0]);
    const cumulative=[0];
    for(let i=1;i<p.length;i++)cumulative.push(cumulative[i-1]+length(sub(p[i],p[i-1])));
    const total=cumulative[cumulative.length-1];
    if(total<EPS)return null;
    const count=Math.max(2,Math.min(segments,p.length-1)),points=[];
    let edge=0;
    for(let i=0;i<=count;i++) {
      const distance=total*i/count;
      while(edge<cumulative.length-2&&cumulative[edge+1]<distance)edge++;
      const fraction=(distance-cumulative[edge])/(cumulative[edge+1]-cumulative[edge]);
      points.push(p[edge].map((v,j)=>v+(p[edge+1][j]-v)*fraction));
    }
    const normal=[0,0,0];
    if(closed)for(let i=0;i<points.length-1;i++) {
      const n=cross(sub(points[i],points[0]),sub(points[i+1],points[0]));
      for(let j=0;j<3;j++)normal[j]+=n[j];
    }
    return {points,boundPoints:p,closed,preserveShape:!!curve.preserveShape,normal:length(normal)>EPS?unit(normal):null};
  }
  function prepare(curves,options) {
    const segments=Math.max(8,Math.min(96,options.maxSegments||64));
    const allPrepared=curves.map(c=>prepareCurve(c,segments)).filter(Boolean);
    const prepared=allPrepared.slice(0,Math.min(8,options.maxCurves||8));
    const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
    // Score at most eight curves, but fit every supplied curve using its full
    // samples. A late pin must not be cropped by the scoring-work limit.
    for(const c of allPrepared)for(const p of c.boundPoints)for(let j=0;j<3;j++){low[j]=Math.min(low[j],p[j]);high[j]=Math.max(high[j],p[j]);}
    const target=allPrepared.length?low.map((v,j)=>(v+high[j])/2):[0,0,0];
    let radius=0;for(const c of allPrepared)for(const p of c.boundPoints)radius=Math.max(radius,length(sub(p,target)));
    radius=Math.max(radius,.2);
    const fov=Math.max(.15,Math.min(1.4,options.fovRadians||40*Math.PI/180));
    const distance=1.08*radius/Math.sin(fov/2);
    return {curves:prepared,target,radius,distance};
  }
  function evaluate(data,direction) {
    const d=safeDirection(direction),forward=d.map(v=>-v),right=unit(cross(forward,[0,0,1])),up=cross(right,forward);
    const projected=data.curves.map(curve=>({closed:curve.closed,preserveShape:curve.preserveShape,points:curve.points.map(p=>{
      const q=sub(p,data.target),depth=data.distance-dot(q,d);
      return [dot(q,right)/depth,dot(q,up)/depth,depth];
    })}));
    const shapes=[];
    for(const c of projected)if(c.closed) {
      let area=0,perimeter=0;
      for(let i=0;i<c.points.length-1;i++) {const a=c.points[i],b=c.points[i+1];area+=a[0]*b[1]-a[1]*b[0];perimeter+=Math.hypot(b[0]-a[0],b[1]-a[1]);}
      shapes.push(perimeter>EPS?Math.min(1,TAU*Math.abs(area)/(perimeter*perimeter)):0);
    }
    // A time interval can run around a circle and end mid-way through another
    // lap. Preserve its two-dimensional spread without closing its endpoints
    // or adding a fictitious segment to the crossing calculation.
    for(const c of projected)if(!c.closed&&c.preserveShape){
      const n=c.points.length,m=c.points.reduce((s,p)=>[s[0]+p[0]/n,s[1]+p[1]/n],[0,0]);
      let xx=0,xy=0,yy=0;
      for(const p of c.points){const x=p[0]-m[0],y=p[1]-m[1];xx+=x*x;xy+=x*y;yy+=y*y;}
      shapes.push(xx+yy>EPS?Math.max(0,Math.min(1,4*(xx*yy-xy*xy)/((xx+yy)*(xx+yy)))):0);
    }
    let pairTotal=0,pairs=0,activeTotal=0,activePairs=0,crossings=0,minimumSin=1,minimumDepth=Infinity;
    for(let a=0;a<projected.length;a++)for(let b=a+1;b<projected.length;b++) {
      const A=projected[a].points,B=projected[b].points,qualities=[];
      for(let i=0;i<A.length-1;i++) {
        const x=A[i],xx=A[i+1],ax=xx[0]-x[0],ay=xx[1]-x[1],alen=Math.hypot(ax,ay);
        if(alen<EPS)continue;
        for(let j=0;j<B.length-1;j++) {
          const y=B[j],yy=B[j+1],bx=yy[0]-y[0],by=yy[1]-y[1],blen=Math.hypot(bx,by),det=ax*by-ay*bx;
          if(blen<EPS||Math.abs(det)<EPS*alen*blen)continue;
          const wx=y[0]-x[0],wy=y[1]-x[1],s=(wx*by-wy*bx)/det,t=(wx*ay-wy*ax)/det;
          // Half-open segments count a vertex crossing just once.
          if(s<0||s>=1||t<0||t>=1)continue;
          const gap=Math.abs(1/((1-s)/x[2]+s/xx[2])-1/((1-t)/y[2]+t/yy[2]));
          const sine=Math.min(1,Math.abs(det)/(alen*blen));
          qualities.push(sine*Math.min(1,gap/(.22*data.radius)));
          crossings++;minimumSin=Math.min(minimumSin,sine);minimumDepth=Math.min(minimumDepth,gap);
        }
      }
      let quality=0;
      if(qualities.length) {
        const mean=qualities.reduce((s,v)=>s+v,0)/qualities.length;
        quality=.6*Math.min(...qualities)+.4*mean;
        // Extra projected crossings make the same pair harder to follow.
        if(qualities.length>2)quality*=2/qualities.length;
        if(qualities.length===1&&projected[a].closed&&projected[b].closed)quality*=.3;
      }
      pairTotal+=quality;pairs++;if(a===0){activeTotal+=quality;activePairs++;}
    }
    const shapeMean=shapes.length?shapes.reduce((s,v)=>s+v,0)/shapes.length:0;
    const shapeMinimum=shapes.length?Math.min(...shapes):0;
    // The selected fibre's relationships matter most; all closed circles must
    // remain recognisable as loops instead of collapsing to edge-on lines.
    let score=.7*(activePairs?activeTotal/activePairs:0)+.3*(pairs?pairTotal/pairs:0)+.35*shapeMean+.35*shapeMinimum;
    if(projected.length===1&&!projected[0].closed&&!projected[0].preserveShape) {
      const points=projected[0].points;
      let span=0;for(let i=0;i<points.length;i++)for(let j=0;j<i;j++)span=Math.max(span,Math.hypot(points[i][0]-points[j][0],points[i][1]-points[j][1]));
      score=span*data.distance/data.radius;
    }
    return {score,crossings,minimumCrossingAngle:crossings?Math.asin(minimumSin):0,minimumDepthGap:crossings?minimumDepth:0,shapeMean,shapeMinimum};
  }
  function chooseFibreView(curves,options={}) {
    const data=prepare(curves,options),current=safeDirection(options.currentDirection||[4.4,-6.2,3.6]);
    const candidates=[current,safeDirection([4.4,-6.2,3.6])];
    for(let i=0;i<32;i++) {const z=.9*(1-2*(i+.5)/32),r=Math.sqrt(1-z*z),phi=i*Math.PI*(3-Math.sqrt(5));candidates.push([r*Math.cos(phi),r*Math.sin(phi),z]);}
    for(const curve of data.curves)if(curve.normal) {
      candidates.push(safeDirection(curve.normal));
      if(candidates.length<44)candidates.push(safeDirection(curve.normal.map(v=>-v)));
    }
    const baseline=evaluate(data,current);
    let best={direction:current,metrics:baseline},bestScore=baseline.score;
    for(const direction of candidates) {
      const metrics=evaluate(data,direction);
      // Prefer the current view when two choices are indistinguishable.
      const score=metrics.score-1e-5*(1-dot(direction,current));
      if(score>bestScore+1e-10){best={direction,metrics};bestScore=score;}
    }
    return {...best,target:data.target,radius:data.radius,distance:data.distance,score:best.metrics.score,previousScore:baseline.score,curveCount:data.curves.length};
  }
  function evaluateFibreView(curves,direction,options={}) {return evaluate(prepare(curves,options),direction);}
  // Match the landing canvas to the explorer's initial perspective, with Z up.
  const openingCamera=[4.4,-6.2,3.6];
  const eye=unit(openingCamera),right=unit(cross([0,0,1],eye)),up=cross(eye,right);
  const distance=length(openingCamera);
  function openingProjection(point){
    const depth=dot(point,eye),scale=distance/(distance-depth);
    return [scale*dot(point,right),-scale*dot(point,up),depth];
  }
  const api={chooseFibreView,evaluateFibreView,openingCamera,openingProjection};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.HopfClearAngle=api;
})(globalThis);
