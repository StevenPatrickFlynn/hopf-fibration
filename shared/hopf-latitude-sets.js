/*
Required Notice: The Hopf fibration — Copyright © 2026 Steven Flynn.
PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
Embedded educational works: CC BY-NC 4.0 — https://creativecommons.org/licenses/by-nc/4.0/
*/
/* Pure base-sphere geometry. All input angles are degrees. The tangent frame
 * follows pole latitude/longitude continuously, retaining longitude at poles. */
(function(root){
  'use strict';
  const radians=Math.PI/180;
  const MAX_COUNT=56;
  const equator={poleLatitude:90,poleLongitude:0,bearing:0,latitude:0,phase:22.5,count:8};
  const finite=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  function point(latitude,longitude){
    const lat=clamp(finite(latitude),-90,90),lon=finite(longitude)*radians;
    if(Math.abs(lat)===90)return [0,0,Math.sign(lat)];
    const a=lat*radians,c=Math.cos(a);
    return [c*Math.cos(lon),c*Math.sin(lon),Math.sin(a)];
  }
  function frame(poleLatitude,poleLongitude){
    const a=clamp(finite(poleLatitude),-90,90)*radians,b=finite(poleLongitude)*radians;
    return {pole:point(poleLatitude,poleLongitude),e:[-Math.sin(a)*Math.cos(b),-Math.sin(a)*Math.sin(b),Math.cos(a)],f:[Math.sin(b),-Math.cos(b),0]};
  }
  function sample(definition,angle){
    const {pole,e,f}=frame(definition.poleLatitude,definition.poleLongitude);
    const lat=clamp(finite(definition.latitude),-90,90);
    if(Math.abs(lat)===90)return pole.map(x=>Math.sign(lat)*x);
    angle+=finite(definition.bearing)*radians;
    const s=Math.sin(lat*radians),c=Math.cos(lat*radians),u=Math.cos(angle),v=Math.sin(angle);
    return pole.map((x,k)=>s*x+c*(u*e[k]+v*f[k]));
  }
  // Dragging carries the zero-angle direction along with the pole. The
  // extra bearing keeps an open strip rigid even across the longitude seam.
  function rotatedFrame(definition,from,to){
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    function reflect(v,n){
      const twice=2*dot(v,n);
      return v.map((x,i)=>x-twice*n[i]);
    }
    // Two reflections give the shortest rotation from one unit vector
    // to the other. At antipodes choose a perpendicular half-turn axis.
    let mid=from.map((x,i)=>x+to[i]);
    if(Math.hypot(...mid)<1e-10){
      mid=Math.abs(from[0])<.8?[0,-from[2],from[1]]:[-from[1],from[0],0];
    }
    const length=Math.hypot(...mid);
    mid=mid.map(x=>x/length);
    const rotate=v=>reflect(reflect(v,from),mid);
    const pole=rotate(point(definition.poleLatitude,definition.poleLongitude));
    const zero=rotate(sample({...definition,latitude:0},0));
    const flat=Math.hypot(pole[0],pole[1]);
    const poleLatitude=Math.atan2(pole[2],flat)/radians;
    const poleLongitude=flat<1e-12?definition.poleLongitude:Math.atan2(pole[1],pole[0])/radians;
    const {e,f}=frame(poleLatitude,poleLongitude);
    const bearing=Math.atan2(dot(zero,f),dot(zero,e))/radians;
    return {poleLatitude,poleLongitude,bearing};
  }
  function pinCount(definition){
    const requested=clamp(Math.round(finite(definition.count,equator.count)),0,MAX_COUNT);
    return Math.abs(finite(definition.latitude))>=90?Math.min(1,requested):requested;
  }
  function pinAngle(definition,j,count){return finite(definition.phase)+360*j/count;}
  function points(definition){
    const count=pinCount(definition);
    return Array.from({length:count},(_,j)=>atAngle(definition,pinAngle(definition,j,count)));
  }
  // The two handles measure angles in the moving arc frame. Compare pins
  // in that frame so the same ones stay filled through a complete turn.
  function pinMask(definition){
    const {start,span,closed}=arcInterval(definition),count=pinCount(definition);
    return Array.from({length:count},(_,j)=>{
      if(closed||Math.abs(finite(definition.latitude))>=90)return true;
      const offset=((pinAngle(definition,j,count)-finite(definition.arcOffset)-start)%360+360)%360;
      return offset<=span+1e-10||360-offset<1e-10;
    });
  }
  function circle(definition,segments=96){
    const count=clamp(Math.round(finite(segments,96)),3,512),phase=finite(definition.phase)*radians;
    const result=Array.from({length:count},(_,j)=>sample(definition,phase+2*Math.PI*j/count));
    result.push(result[0].slice());return result;
  }
  function atAngle(definition,angle){return sample(definition,finite(angle)*radians);}
  function arcPoint(definition,angle){return atAngle(definition,finite(angle)+finite(definition.arcOffset));}
  function arcInterval(definition){
    const a=clamp(finite(definition.arcStart),0,360),b=clamp(finite(definition.arcEnd,360),0,360);
    const start=Math.min(a,b),end=Math.max(a,b),span=end-start;
    return {start,end,span,closed:span===360};
  }
  function arc(definition,segments=192){
    const interval=arcInterval(definition),degenerate=interval.span===0||Math.abs(clamp(finite(definition.latitude),-90,90))===90;
    if(degenerate)return {...interval,degenerate,points:[arcPoint(definition,interval.start)]};
    const count=Math.max(1,Math.ceil(clamp(Math.round(finite(segments,192)),3,512)*interval.span/360));
    const points=Array.from({length:count+1},(_,j)=>arcPoint(definition,interval.start+interval.span*j/count));
    points[count]=interval.closed?points[0].slice():arcPoint(definition,interval.end);
    return {...interval,degenerate,points};
  }
  function surface(definition,options={}){
    return surfaceMesh(definition,options);
  }
  function strip(definition,options={}){
    const interval=arcInterval(definition);
    return {...surfaceMesh(definition,options,interval),...interval};
  }
  function surfaceMesh(definition,options,interval=null){
    const fullRows=clamp(Math.round(finite(options.rows,96)),8,192),segments=clamp(Math.round(finite(options.segments,96)),8,192);
    const closed=interval===null||interval.closed,rows=closed?fullRows:Math.max(1,Math.ceil(fullRows*interval.span/360));
    const clipRadius=options.clipRadius===undefined?6:Number(options.clipRadius);
    if(!Number.isFinite(clipRadius)||clipRadius<=0)throw new RangeError('clipRadius must be positive and finite.');
    if(Math.abs(clamp(finite(definition.latitude),-90,90))===90||interval?.span===0)
      return {positions:new Float32Array(0),indices:new Uint32Array(0),s3:new Float64Array(0),rowBases:[],rows,segments,closed,degenerate:true};
    // Only the arc determines the surface, independently of its pins. An open arc keeps
    // its independently lifted end row. Only a complete circle removes the
    // accumulated fibre phase and identifies its first and last base rows.
    const rowBases=closed?circle({...definition,phase:0},rows):Array.from({length:rows+1},(_,i)=>arcPoint(definition,interval.start+interval.span*i/rows)),lifts=[];
    if(!closed)rowBases[rows]=arcPoint(definition,interval.end);
    let previous=null;
    for(const base of rowBases){previous=root.HopfSweep.lift(base,previous);lifts.push(previous);}
    const first=lifts[0],last=lifts[rows];
    const re=first.reduce((sum,x,k)=>sum+x*last[k],0);
    const im=first[0]*last[1]-first[1]*last[0]+first[2]*last[3]-first[3]*last[2];
    const holonomy=closed?Math.atan2(im,re):0,width=segments+1;
    const positions=new Float32Array((rows+1)*width*3),s3=new Float64Array((rows+1)*width*4),valid=new Uint8Array((rows+1)*width),indices=[];
    const limit=(clipRadius*clipRadius-1)/(clipRadius*clipRadius+1);
    for(let i=0;i<=rows;i++){
      const section=closed&&i===rows?first:root.HopfSweep.rotateLift(lifts[i],-holonomy*i/rows);
      for(let j=0;j<=segments;j++){
        const vertex=i*width+j;
        if((closed&&i===rows)||j===segments){
          const source=closed&&i===rows?j:i*width;
          s3.set(s3.subarray(4*source,4*source+4),4*vertex);positions.set(positions.subarray(3*source,3*source+3),3*vertex);valid[vertex]=valid[source];continue;
        }
        const q=root.HopfSweep.rotateLift(section,2*Math.PI*j/segments);
        s3.set(q,4*vertex);
        if(q[3]<=limit&&1-q[3]>0){const d=1-q[3];positions.set([q[0]/d,q[1]/d,q[2]/d],3*vertex);valid[vertex]=1;}
      }
    }
    for(let i=0;i<rows;i++)for(let j=0;j<segments;j++){
      const a=i*width+j,b=a+1,c=a+width,d=c+1,quad=[a,b,c,d];
      if(quad.some(vertex=>!valid[vertex]))continue;
      let minimumDot=1,maximumFourth=-Infinity;
      for(let k=0;k<4;k++){
        const u=4*quad[k];maximumFourth=Math.max(maximumFourth,s3[u+3]);
        for(let l=0;l<k;l++){
          const v=4*quad[l];let inner=0;for(let m=0;m<4;m++)inner+=s3[u+m]*s3[v+m];
          minimumDot=Math.min(minimumDot,inner);
        }
      }
      // As in HopfSweep, bound the fourth coordinate of the entire normalized
      // positive cone over the quad. Discard a boundary strip rather than draw
      // any triangle through the excluded stereographic cap or infinity.
      if(minimumDot<=0||(maximumFourth>0?maximumFourth/Math.sqrt(minimumDot):maximumFourth)>limit)continue;
      indices.push(a,c,b,b,c,d);
    }
    return {positions,indices:new Uint32Array(indices),s3,rowBases,rows,segments,closed,degenerate:false};
  }
  root.HopfLatitudeSets={MAX_COUNT,equator,point,frame,rotatedFrame,points,pinMask,circle,atAngle,arcPoint,arcInterval,arc,surface,strip};
})(globalThis);
