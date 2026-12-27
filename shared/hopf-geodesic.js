/*
Required Notice: The Hopf fibration — Copyright © 2026 Steven Flynn.
PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
Embedded educational works: CC BY-NC 4.0 — https://creativecommons.org/licenses/by-nc/4.0/
*/
/* Round S3, H_q = {q, iq}^perp, |v|=1, lambda = p(iq).
 * gamma(t) = exp(-i lambda t) [q cos(wt) + (v+i lambda q) sin(wt)/w],
 * w=sqrt(1+lambda^2). This is not the flat Heisenberg metric in R3.
 * Chang–Markina–Vasil'ev, arXiv:1009.4789, Theorem 1.
 * Keep the intrinsic state independent of all display/projection choices.
 */
(function(root){
  'use strict';
  const J=q=>[-q[1],q[0],-q[3],q[2]];
  const phase=(q,t)=>{const c=Math.cos(t),s=Math.sin(t),iq=J(q);return q.map((x,i)=>c*x+s*iq[i]);};
  function initial(q,direction=0){
    const e=[-q[2],q[3],q[0],-q[1]];
    return phase(e,direction);
  }
  function point(q,v,lambda,t){
    const w=Math.hypot(1,lambda),c=Math.cos(w*t),s=Math.sin(w*t)/w,iq=J(q);
    return phase(q.map((x,i)=>c*x+s*(v[i]+lambda*iq[i])),-lambda*t);
  }
  function velocity(q,v,lambda,t){
    const w=Math.hypot(1,lambda),c=Math.cos(w*t),s=Math.sin(w*t),iq=J(q);
    const b=q.map((x,i)=>c*x+s*(v[i]+lambda*iq[i])/w);
    const ib=J(b);
    return phase(q.map((x,i)=>-w*s*x+c*(v[i]+lambda*iq[i])-lambda*ib[i]),-lambda*t);
  }
  function circle(q,v,lambda,segments=192){
    const period=Math.PI/Math.hypot(1,lambda),points=[];
    for(let i=0;i<=segments;i++)points.push(root.HopfMath.hopf(point(q,v,lambda,period*i/segments)));
    points[points.length-1]=points[0].slice();
    return {points,period};
  }
  function sample(q,v,lambda,duration,clipRadius=6){
    if(!Number.isFinite(duration)||duration<=0||duration>64||!Number.isFinite(lambda)||Math.abs(lambda)>16)
      throw new RangeError('Geodesic display parameters exceed the sampling budget.');
    if(!Number.isFinite(clipRadius)||clipRadius<=0)throw new RangeError('A positive clip radius is required.');
    const limit=(clipRadius*clipRadius-1)/(clipRadius*clipRadius+1),paths=[];
    let current=null,clipped=false;
    const evaluate=t=>({t,q:point(q,v,lambda,t)});
    const project=s=>root.HopfMath.project(s.q);
    function omit(){current=null;clipped=true;}
    function append(a,b,pa,pb){
      if(!current||Math.abs(current.times[current.times.length-1]-a.t)>1e-10){
        current={points:[pa],times:[a.t]};paths.push(current);
      }
      current.points.push(pb);current.times.push(b.t);
    }
    function visit(a,b,depth){
      const dt=b.t-a.t,insideA=a.q[3]<=limit,insideB=b.q[3]<=limit;
      // |gamma'|=1 bounds the change in the fourth coordinate. An interval
      // wholly outside the visible cap must not be joined across infinity.
      if(!insideA&&!insideB&&Math.min(a.q[3],b.q[3])-dt/2>limit){omit();return;}
      const mid=evaluate((a.t+b.t)/2);
      if(insideA&&insideB&&mid.q[3]<=limit){
        const pa=project(a),pb=project(b),pm=project(mid);
        const chord=Math.hypot(...pa.map((x,i)=>x-pb[i]));
        const error=Math.hypot(...pm.map((x,i)=>x-(pa[i]+pb[i])/2));
        // The coordinate Lipschitz bound also protects an unsampled cap
        // excursion when all three sampled points happen to be visible.
        const safelyInside=Math.max(a.q[3],mid.q[3],b.q[3])+dt/4<=limit;
        if(chord<=.075&&error<=.0012&&(safelyInside||dt<1e-7)){
          append(a,b,pa,pb);return;
        }
      }
      if(depth>=22||dt<1e-8){omit();return;}
      visit(a,mid,depth+1);visit(mid,b,depth+1);
    }
    const count=Math.ceil(duration*Math.max(40,12*Math.hypot(1,lambda)));
    let a=evaluate(0);
    for(let i=1;i<=count;i++){const b=evaluate(duration*i/count);visit(a,b,0);a=b;}
    return {paths,clipped};
  }
  function torus(q,v,lambda,options={}){
    const rows=options.rows||128,segments=options.segments||128,clipRadius=options.clipRadius||6;
    const w=Math.hypot(1,lambda),period=Math.PI/w,holonomy=Math.PI-lambda*period;
    const width=segments+1,positions=new Float32Array((rows+1)*width*3);
    const s3=new Float64Array((rows+1)*width*4),valid=new Uint8Array((rows+1)*width),indices=[];
    const limit=(clipRadius*clipRadius-1)/(clipRadius*clipRadius+1);
    for(let i=0;i<=rows;i++){
      // Remove the accumulated fibre phase to close the section exactly.
      const section=i===rows?q:phase(point(q,v,lambda,period*i/rows),-holonomy*i/rows);
      for(let j=0;j<=segments;j++){
        const p=phase(section,j===segments?0:2*Math.PI*j/segments),n=i*width+j;
        s3.set(p,n*4);
        if(p[3]<=limit){positions.set(root.HopfMath.project(p),n*3);valid[n]=1;}
      }
    }
    for(let i=0;i<rows;i++)for(let j=0;j<segments;j++){
      const a=i*width+j,b=a+1,c=a+width,d=c+1,quad=[a,b,c,d];
      if(quad.some(n=>!valid[n]))continue;
      let minimumDot=1,maximumFourth=-Infinity;
      for(let k=0;k<4;k++){
        const u=quad[k]*4;maximumFourth=Math.max(maximumFourth,s3[u+3]);
        for(let l=0;l<k;l++){
          const z=quad[l]*4;let dot=0;for(let m=0;m<4;m++)dot+=s3[u+m]*s3[z+m];
          minimumDot=Math.min(minimumDot,dot);
        }
      }
      if(minimumDot<=0||(maximumFourth>0?maximumFourth/Math.sqrt(minimumDot):maximumFourth)>limit)continue;
      indices.push(a,c,b,b,c,d);
    }
    return {positions,indices:new Uint32Array(indices),s3,rows,segments};
  }
  root.HopfGeodesic={J,phase,initial,point,velocity,circle,sample,torus};
})(globalThis);
