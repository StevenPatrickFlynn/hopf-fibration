/*
Required Notice: The Hopf fibration — Copyright © 2026 Steven Flynn.
PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
Embedded educational works: CC BY-NC 4.0 — https://creativecommons.org/licenses/by-nc/4.0/
*/
/* A swept Hopf surface, using the page's h(z1,z2) convention.
 * Each stroke is a separate array of unit base points; no triangles join strokes.
 * Rows should be spaced with resampleBetween before calling build.
 */
(function(root){
  'use strict';
  const TAU=2*Math.PI;
  const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function normalise(p){
    if(!p||p.length<3||!Number.isFinite(p[0])||!Number.isFinite(p[1])||!Number.isFinite(p[2]))return null;
    const n=Math.hypot(p[0],p[1],p[2]);
    return n>0?[p[0]/n,p[1]/n,p[2]/n]:null;
  }
  function rotateLift(q,t){
    const c=Math.cos(t),s=Math.sin(t);
    return [q[0]*c-q[1]*s,q[0]*s+q[1]*c,q[2]*c-q[3]*s,q[2]*s+q[3]*c];
  }
  function lift(point,previous){
    const p=normalise(point);
    if(!p)throw new RangeError('A Hopf lift needs a nonzero finite base point.');
    const [a,b,c]=p;
    let q;
    // Two nonsingular local sections; phase alignment hides their equatorial seam.
    if(c>=0){const r=Math.sqrt((1+c)/2);q=[r,0,a/(2*r),-b/(2*r)];}
    else {const r=Math.sqrt((1-c)/2);q=[a/(2*r),b/(2*r),r,0];}
    if(previous){
      const re=previous[0]*q[0]+previous[1]*q[1]+previous[2]*q[2]+previous[3]*q[3];
      const im=previous[0]*q[1]-previous[1]*q[0]+previous[2]*q[3]-previous[3]*q[2];
      const overlap=Math.hypot(re,im);
      if(overlap>1e-12){
        const co=re/overlap,si=-im/overlap;
        q=[q[0]*co-q[1]*si,q[0]*si+q[1]*co,q[2]*co-q[3]*si,q[2]*si+q[3]*co];
      }
      // Antipodal base points have zero overlap. Their lift has no preferred
      // alignment; resampleBetween supplies the intervening path instead.
    }
    const n=Math.hypot(...q);
    return q.map(x=>x/n);
  }
  function resampleBetween(from,to,maxAngle=.035){
    const p=normalise(from),q=normalise(to);
    if(!p||!q)throw new RangeError('A base path needs finite nonzero endpoints.');
    if(!Number.isFinite(maxAngle)||maxAngle<=0)throw new RangeError('maxAngle must be positive.');
    const cosine=Math.max(-1,Math.min(1,dot3(p,q))),axis=cross(p,q),sine=Math.hypot(...axis),angle=Math.atan2(sine,cosine);
    if(angle<1e-12)return [q];
    const count=Math.ceil(angle/maxAngle);
    if(count>4096)throw new RangeError('This path step would need more than 4096 samples.');
    let tangent;
    if(sine>1e-12){const v=cross(axis,p),n=Math.hypot(...v);tangent=v.map(x=>x/n);}
    else {
      // A deterministic great semicircle when the endpoints are antipodal.
      let least=0;for(let j=1;j<3;j++)if(Math.abs(p[j])<Math.abs(p[least]))least=j;
      const e=[0,0,0];e[least]=1;const v=cross(p,e),n=Math.hypot(...v);tangent=v.map(x=>x/n);
    }
    const result=[];
    for(let i=1;i<=count;i++){
      if(i===count){result.push(q);continue;}
      const t=angle*i/count,co=Math.cos(t),si=Math.sin(t);
      result.push(normalise(p.map((x,j)=>x*co+tangent[j]*si)));
    }
    return result;
  }
  function build(paths,options={}){
    const segments=Math.max(8,Math.min(256,Math.floor(Number.isFinite(options.segments)?options.segments:128)));
    const maxRows=Math.max(1,Math.min(512,Math.floor(Number.isFinite(options.maxRows)?options.maxRows:256)));
    const clipRadius=options.clipRadius===undefined?6:options.clipRadius;
    if(!Number.isFinite(clipRadius)||clipRadius<=0)throw new RangeError('clipRadius must be positive and finite.');
    const strokes=[];
    for(let inputPathIndex=0;inputPathIndex<paths.length;inputPathIndex++){
      let points=[];
      for(const value of paths[inputPathIndex]||[]){
        const p=normalise(value);
        if(!p){if(points.length)strokes.push({points,inputPathIndex});points=[];continue;}
        const last=points[points.length-1];
        if(!last||Math.hypot(p[0]-last[0],p[1]-last[1],p[2]-last[2])>1e-12)points.push(p);
      }
      if(points.length)strokes.push({points,inputPathIndex});
    }
    let rows=strokes.reduce((n,s)=>n+s.points.length,0),truncated=rows>maxRows;
    // Keep the newest bounded tail, preserving every surviving stroke boundary.
    while(rows>maxRows&&strokes.length){
      const remove=Math.min(rows-maxRows,strokes[0].points.length);
      strokes[0].points.splice(0,remove);rows-=remove;
      if(!strokes[0].points.length)strokes.shift();
    }
    const width=segments+1,positions=new Float32Array(rows*width*3),s3=new Float64Array(rows*width*4),valid=new Uint8Array(rows*width);
    const rowBases=[],rowLifts=[],rowOffsets=[],pathRanges=[];
    const indexList=[],limit=(clipRadius*clipRadius-1)/(clipRadius*clipRadius+1);
    let row=0;
    for(const stroke of strokes){
      const startRow=row;let previous=null;
      for(const p of stroke.points){
        const q=lift(p,previous);previous=q;rowBases.push(p);rowLifts.push(q);rowOffsets.push(row*width);
        for(let j=0;j<=segments;j++){
          const t=TAU*j/segments,co=j===segments?1:Math.cos(t),si=j===segments?0:Math.sin(t),vertex=row*width+j,at=vertex*4;
          const x0=q[0]*co-q[1]*si,x1=q[0]*si+q[1]*co,x2=q[2]*co-q[3]*si,x3=q[2]*si+q[3]*co;
          s3[at]=x0;s3[at+1]=x1;s3[at+2]=x2;s3[at+3]=x3;
          if(x3<=limit&&1-x3>0){const d=1-x3,k=vertex*3;positions[k]=x0/d;positions[k+1]=x1/d;positions[k+2]=x2/d;valid[vertex]=1;}
        }
        row++;
      }
      pathRanges.push({startRow,rowCount:row-startRow,inputPathIndex:stroke.inputPathIndex});
      for(let r=startRow;r<row-1;r++)for(let j=0;j<segments;j++){
        const a=r*width+j,b=a+1,c=a+width,d=c+1;
        if(!valid[a]||!valid[b]||!valid[c]||!valid[d])continue;
        const vertices=[a,b,c,d];let minimumDot=1,maximumFourth=-Infinity;
        for(let k=0;k<4;k++){
          const u=vertices[k]*4;maximumFourth=Math.max(maximumFourth,s3[u+3]);
          for(let l=0;l<k;l++){
            const v=vertices[l]*4;
            const inner=s3[u]*s3[v]+s3[u+1]*s3[v+1]+s3[u+2]*s3[v+2]+s3[u+3]*s3[v+3];
            minimumDot=Math.min(minimumDot,inner);
          }
        }
        // Any positive barycentric combination of these unit S3 vertices has
        // norm >= sqrt(minimumDot). This upper bound on its fourth coordinate
        // therefore excludes the entire patch, including edges, from the cap
        // projecting outside the ball. It deliberately drops a narrow extra
        // boundary strip instead of joining across the point at infinity.
        if(minimumDot<=0)continue;
        const fourthBound=maximumFourth<=0?maximumFourth:maximumFourth/Math.sqrt(minimumDot);
        if(fourthBound>limit)continue;
        indexList.push(a,c,b,b,c,d);
      }
    }
    return {positions,indices:new Uint32Array(indexList),rowBases,rowLifts,rowOffsets,pathRanges,segments,truncated};
  }
  const api={lift,rotateLift,resampleBetween,build};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.HopfSweep=api;
})(globalThis);
