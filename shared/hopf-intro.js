/*
Required Notice: The Hopf fibration — Copyright © 2026 Steven Flynn.
PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
Embedded educational works: CC BY-NC 4.0 — https://creativecommons.org/licenses/by-nc/4.0/
*/
// The film moves points on the base sphere. Each thread uses HopfMath.circle,
// the same stereographic circle as the interactive viewer. Time is in seconds.
(function(root){
  const {TAU}=HopfMath,duration=26,timelineEnd=28;
  // Cue times are player seconds, independent of the eased animation clock.
  const captions=[
    [0,2.6,'Each fibre of the Hopf map is a circle.'],
    [2.6,4.7,'Any two fibres link once.'],
    [4.7,7.2,'Each point on the sphere picks out one fibre.'],
    [7.2,10.4,'What lies above a circle on the sphere?'],
    [10.4,13.2,'Its fibres fit together to form a torus.'],
    [13.2,17,'Any two circle fibres still link once.'],
    [17,22,'The fibres over any simple closed curve on the sphere form a torus.']
  ];
  function ease(a,b,t){
    const x=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return x*x*(3-2*x);
  }
  function frame(seconds,poster=false){
    // Ease through the middle a little faster without cutting any keyframes.
    // The opening pair and the final four seconds play at their original speed.
    const elapsed=Math.max(0,Math.min(duration,seconds));
    const t=poster?13:elapsed+(timelineEnd-duration)*ease(5,22,elapsed),rings=[];
    const step=(a,b)=>ease(a,b,t);
    const sphereOpacity=poster?0:ease(3.9,4.85,elapsed);
    const crowd=step(6.85,11.9),bloom=step(14,18),unwind=step(22,26.8);
    const ripple=step(16,20)*(1-step(21.4,25.5));
    // Settle at the same half-spacing as Set 1 (up to a cyclic shift).
    const spin=-.32+.17*t+.6*step(2,6)+.9*step(9,18);
    const turn=poster?0:spin+(15*TAU/16-spin)*step(25,timelineEnd);
    function circle(angle,z,draw,width,hue,light,phase,pulse=0){
      if(draw<=0||light<=0)return;
      const r=Math.sqrt(1-z*z);
      rings.push({point:[r*Math.cos(angle),r*Math.sin(angle),z],draw,width,
        hue:hue-Math.floor(hue),light,phase,pulse});
    }
    // Two antipodal points lead two fans of fibres. At the end only the
    // eight equally spaced members of the opening latitude set remain.
    const count=72;
    for(let i=0;i<count;i++){
      const f=i/count,offset=f%.5,lead=offset===0,keep=i%9===0;
      // Hold the two completed fibres until each has lit up with its point.
      const start=lead?(i===0?0:1.95):6.85+offset*8.2;
      const draw=poster?1:step(start,start+1.82);
      const pulse=lead&&!poster?1-ease(0,.54,Math.abs(elapsed-(i===0?5.1:6.1))):0;
      const a=TAU*f+turn;
      const z=poster?.05+.16*Math.sin(3*a+.4):
        (.26*step(9,13)-.23*bloom+.25*ripple*Math.sin(4*a-1.5*t))*(1-unwind);
      const shine=keep?1:1-step(22.8+offset*3,25.6+offset*2);
      const width=poster?1.9+1.25*Math.pow(Math.cos(4*a),8):
        2.05+(lead?4*(1-crowd):0)+(keep?2.6*unwind:0);
      circle(a,z,draw,width,f+.035+.043*Math.sin(t*.55),shine,
        .105*t+f*2+.21*Math.sin(2*a),pulse);
    }
    // Adjacent latitudes separate and twist, then fall away. The small
    // longitude offsets keep every base point distinct throughout.
    for(const sign of [-1,1]){
      const n=48;
      for(let i=0;i<n;i++){
        const f=(i+(sign===1?.32:.68))/n,a=TAU*f+turn;
        const opacity=poster?.67:step(13.5+f*1.6,16+f*1.6)*(1-step(21.7+f,24.4+f));
        const z=poster?(sign===1?.50:-.24)+.10*Math.sin(3*a+.2):
          .26-.23*bloom+sign*(.08+.31*bloom)+.20*ripple*Math.sin(4*a-1.5*t+sign*.9);
        circle(a,z,1,poster?1.05:1.35,f+.05+sign*.09,opacity,.092*t+f*3+sign*.3);
      }
    }
    const caption=!poster&&captions.find(([a,b])=>elapsed>=a&&elapsed<b);
    return {rings,sphereOpacity,
      tilt:poster?.60:.60-.38*step(1.7,5.1)-.08*step(4.8,9)+1.06*step(8.9,13.7)
        -1.11*step(13.5,19.6)+1.12*step(19.6,25.5)-.1*unwind,
      roll:poster?-.46:-.29+.055*t+.28*Math.sin(t*.71),
      radius:poster?2.74:1.59+.86*step(1.25,3.9)-.40*step(9.1,13.6)
        +1.27*step(13.6,17.5)+.48*ripple-.87*step(22,26.8),
      centre:poster?[0,0,0]:HopfMath.circle(rings[0]?.point||[1,0,0]).center.map(v=>v*(1-step(1.25,3.9))),
      caption:caption?caption[2]:'',
      captionOpacity:caption?ease(caption[0],caption[0]+.3,elapsed)*(1-ease(caption[1]-.3,caption[1],elapsed)):0
    };
  }
  // Both lists go anticlockwise around the equator. Match each member of
  // the sparser set to its nearest neighbour in the denser set. This keeps
  // the moving points in cyclic order while the others fade in place.
  function transitionRings(startRings,targets,progress){
    const starts=startRings.map(ring=>ring.point),adding=starts.length<=targets.length;
    const dense=adding?targets:starts,sparse=adding?starts:targets;
    const angle=(a,b)=>Math.atan2(a[0]*b[1]-a[1]*b[0],a[0]*b[0]+a[1]*b[1]);
    const n=dense.length,match=Array(n).fill(-1);
    sparse.forEach((point,i)=>{
      // Round exact half-steps forward, including across the longitude seam.
      const index=Math.round(angle(dense[0],point)*n/TAU+1e-10);
      match[(index+n)%n]=i;
    });
    return dense.map((point,i)=>{
      const from=adding?match[i]:i,to=adding?i:match[i];
      if(match[i]===-1)return {point,from,to,opacity:adding?progress:1-progress};
      const a=starts[from],b=targets[to];
      const theta=Math.atan2(a[1],a[0])+progress*angle(a,b);
      point=progress===0?a:progress===1?b:[Math.cos(theta),Math.sin(theta),0];
      return {point,from,to,opacity:1};
    });
  }
  // The sphere sits to the left of the fibres or above them on tall screens.
  // Use a fixed caption allowance so that line wraps never move the cameras.
  function layout(w,h,opacity,poster=false){
    if(poster){
      const tall=w<=h;
      return {span:tall?Math.min(.82*w,.51*h):Math.min(.49*w,.87*h),cx:tall?.5:.699,cy:tall?.30:.49};
    }
    const solo=Math.min(.86*w,.655*h,Math.max(120,h-156));
    const stacked=w<.88*h;
    // On narrow landscape screens the final 20px caption wraps to two lines.
    const compact=h<=530&&w>=Math.max(520,h);
    const caption=compact?(w<640?60:36):84;
    const bar=44+Math.min(40,Math.max(15,.032*h));
    const height=Math.max(100,h-2*bar-caption);
    // In units of the fibre view's diameter, reserve .56 for the globe
    // and .16 for the gap. Centre the pair between the playback controls.
    const size=stacked?Math.min(.86*w,height/1.72):Math.min(.91*w/1.72,height,.655*h);
    const middle=(h-caption)/2;
    const shift=1-(1-opacity)**3;
    return {
      span:solo+(size-solo)*shift,
      cx:.5+(stacked?0:.36*size/w)*shift,
      cy:.438+((middle+(stacked?.36*size:0))/h-.438)*shift,
      sphereX:w/2-(stacked?0:.58*size),sphereY:middle-(stacked?.58*size:0),
      sphereRadius:.28*size
    };
  }
  root.HopfIntro={frame,duration,transitionRings,layout};
})(globalThis);
