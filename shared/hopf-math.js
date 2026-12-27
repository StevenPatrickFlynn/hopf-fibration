/*
Required Notice: The Hopf fibration — Copyright © 2026 Steven Flynn.
PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
Embedded educational works: CC BY-NC 4.0 — https://creativecommons.org/licenses/by-nc/4.0/
*/
/* Pure geometry, also loaded by src/check_hopf.cjs without a browser. */
(function (root) {
  'use strict';
  const TAU = 2 * Math.PI;
  function parameters(p) {
    const c = Math.max(-1, Math.min(1, p[2])), horizontal = Math.hypot(p[0], p[1]);
    const r1 = c < 0 ? horizontal / Math.sqrt(2 * (1 - c)) : Math.sqrt((1 + c) / 2);
    const r2 = c > 0 ? horizontal / Math.sqrt(2 * (1 + c)) : Math.sqrt((1 - c) / 2);
    const phi = Math.atan2(p[1], p[0]);
    return {r1, r2, phi, cosine: Math.cos(phi), sine: Math.sin(phi)};
  }
  function fibrePoint(p, t) {
    const {r1,r2,phi} = parameters(p), s = t - phi;
    return [r1*Math.cos(t), r1*Math.sin(t), r2*Math.cos(s), r2*Math.sin(s)];
  }
  function hopf(q) { const [a,b,c,d]=q; return [2*(a*c+b*d),2*(b*c-a*d),a*a+b*b-c*c-d*d]; }
  function project(q) { const d=1-q[3]; return [q[0]/d,q[1]/d,q[2]/d]; }
  function inverseProject(p) { const s=p[0]*p[0]+p[1]*p[1]+p[2]*p[2],d=1+s; return [2*p[0]/d,2*p[1]/d,2*p[2]/d,(s-1)/d]; }
  function circle(p) {
    const {r1,r2,cosine,sine}=parameters(p);
    if(r1===0) return {kind:'line',origin:[0,0,0],direction:[0,0,1]};
    const f=[-sine,cosine,0];
    return {kind:'circle',center:f.map(x=>x*r2/r1),radius:1/r1,u:[r1*cosine,r1*sine,r2],v:f};
  }
  function sampleVisible(p, clipRadius, segments, output) {
    const {r1,r2,cosine,sine}=parameters(p);
    segments=Math.max(1,Math.min(Math.floor(segments),Math.floor(output.length/6)));
    if(!Number.isFinite(clipRadius)||clipRadius<=0||output.length<6) return 0;
    if(r1===0) {
      for(let i=0;i<segments;i++) { const j=6*i; output[j]=output[j+1]=output[j+3]=output[j+4]=0; output[j+2]=-clipRadius+2*clipRadius*i/segments; output[j+5]=-clipRadius+2*clipRadius*(i+1)/segments; }
      return 2*segments;
    }
    const d=r1/(1+r2);
    if(clipRadius<d) return 0;
    const thetaMax=r2===0 ? Math.PI : 2*Math.asin(Math.min(1,.5*r1*Math.sqrt(Math.max(0,(clipRadius*clipRadius-d*d)/r2))));
    const ex=r1*cosine,ey=r1*sine,fx=-sine,fy=cosine;
    function vertex(theta,offset) {
      const along=Math.sin(theta)/r1, across=2*Math.pow(Math.sin(theta/2),2)/r1-d;
      output[offset]=ex*along+fx*across; output[offset+1]=ey*along+fy*across; output[offset+2]=r2*along;
    }
    for(let i=0;i<segments;i++) { vertex(-thetaMax+2*thetaMax*i/segments,6*i); vertex(-thetaMax+2*thetaMax*(i+1)/segments,6*i+3); }
    return 2*segments;
  }
  root.HopfMath={parameters,fibrePoint,hopf,project,inverseProject,circle,sampleVisible,TAU};
})(globalThis);
