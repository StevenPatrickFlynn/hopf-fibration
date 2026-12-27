/*
Required Notice: The Hopf fibration — Copyright © 2026 Steven Flynn.
PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
Embedded educational works: CC BY-NC 4.0 — https://creativecommons.org/licenses/by-nc/4.0/
*/
/* Exact Reeb-family eigenfunctions for the unit round-horizontal S3.
 * All densities use normalized round volume; the base uses dA/(4 pi).
 * Samples carry equal intrinsic probability, before display projection/clipping.
 */
(function(root){
  'use strict';
  const TAU=2*Math.PI,clamp01=x=>Math.max(0,Math.min(1,x));
  function level(N){
    if(!Number.isSafeInteger(N)||N<0)throw new RangeError('The eigenfunction degree must be a nonnegative integer.');
    return N;
  }
  function unit(a){
    if(!a||a.length!==4||!Array.from(a).every(Number.isFinite))throw new TypeError('A fibre representative needs four finite coordinates.');
    const length=Math.hypot(...a);
    if(!(length>0))throw new RangeError('A fibre representative cannot be zero.');
    return Array.from(a,x=>x/length);
  }
  function pairing(q,a){
    return [q[0]*a[0]+q[1]*a[1]+q[2]*a[2]+q[3]*a[3],
      q[1]*a[0]-q[0]*a[1]+q[3]*a[2]-q[2]*a[3]];
  }
  function density(q,a,N){
    level(N);const z=pairing(q,unit(a)),s=clamp01(z[0]*z[0]+z[1]*z[1]);
    return (N+1)*Math.pow(s,N);
  }
  function eigenfunction(q,a,N){
    level(N);if(N===0)return [1,0];
    const z=pairing(q,unit(a)),r=Math.min(1,Math.hypot(...z));
    if(r===0)return [0,0];
    const amplitude=Math.sqrt(N+1)*Math.pow(r,N),phase=N*Math.atan2(z[1],z[0]);
    return [amplitude*Math.cos(phase),amplitude*Math.sin(phase)];
  }
  function baseDensity(b,p,N){
    level(N);return (N+1)*Math.pow(clamp01((1+b[0]*p[0]+b[1]*p[1]+b[2]*p[2])/2),N);
  }
  function radicalInverse(index,base){
    let value=0,scale=1/base;
    while(index>0){value+=(index%base)*scale;index=Math.floor(index/base);scale/=base;}
    return value;
  }
  function sample(a,N,count){
    level(N);a=unit(a);
    if(!Number.isSafeInteger(count)||count<0)throw new RangeError('The sample count must be a nonnegative integer.');
    const points=new Float64Array(4*count),e=[-a[2],a[3],a[0],-a[1]];
    for(let i=0;i<count;i++){
      // The same three quantiles identify each dot at every degree. The dots
      // represent probability, not trajectories or an evolution in time.
      const u=radicalInverse(i+1,2),transverse=-Math.expm1(Math.log(u)/(N+1));
      const r=Math.sqrt(1-transverse),s=Math.sqrt(transverse);
      const alpha=TAU*radicalInverse(i+1,3),beta=TAU*radicalInverse(i+1,5);
      const c=r*Math.cos(alpha),d=r*Math.sin(alpha),f=s*Math.cos(beta),g=s*Math.sin(beta);
      points[4*i]=c*a[0]-d*a[1]+f*e[0]-g*e[1];
      points[4*i+1]=d*a[0]+c*a[1]+g*e[0]+f*e[1];
      points[4*i+2]=c*a[2]-d*a[3]+f*e[2]-g*e[3];
      points[4*i+3]=d*a[2]+c*a[3]+g*e[2]+f*e[3];
    }
    return points;
  }
  function eigenvalue(N){return 2*level(N);}
  function radiusForMass(N,mass){
    level(N);
    if(!Number.isFinite(mass)||mass<0||mass>1)throw new RangeError('Probability mass must lie between zero and one.');
    return Math.asin(Math.sqrt(-Math.expm1(Math.log1p(-mass)/(N+1))));
  }
  root.HopfQuantum={density,eigenfunction,baseDensity,sample,eigenvalue,radiusForMass};
})(globalThis);
