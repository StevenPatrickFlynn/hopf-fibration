/*
Required Notice: The Hopf fibration — Copyright © 2026 Steven Flynn.
PolyForm Noncommercial 1.0.0 — https://polyformproject.org/licenses/noncommercial/1.0.0
Embedded educational works: CC BY-NC 4.0 — https://creativecommons.org/licenses/by-nc/4.0/
*/
// Project the upper right quarter of a circle from its top onto its horizontal diameter line.
(() => {
  'use strict';
  const get = id => document.getElementById('projection-' + id);
  const angle = get('angle'), ray = get('ray'), point = get('point');
  const image = get('image'), label = get('label'), description = get('desc');
  const cx = ray.x1.baseVal.value, top = ray.y1.baseVal.value;
  const cy = image.cy.baseVal.value, radius = cy - top;

  function project() {
    const degrees = angle.valueAsNumber, t = degrees * Math.PI / 180;
    const atTop = degrees === 90;
    const px = cx + radius * Math.cos(t), py = cy - radius * Math.sin(t);
    // cos(t)/(1 - sin(t)) = tan(pi/4 + t/2). The top has no finite image.
    const distance = atTop ? Infinity : Math.tan(Math.PI / 4 + t / 2);
    const x = cx + radius * distance;
    const edge = 396, visible = x <= edge - 9;
    point.setAttribute('transform', 'translate(' + px + ' ' + py + ')');
    point.querySelector('text').textContent = atTop ? '' : 'Point';
    ray.setAttribute('visibility', atTop ? 'hidden' : 'visible');
    ray.setAttribute('x2', Math.min(x, edge));
    ray.setAttribute('y2', top + Math.min(radius, (edge - cx) / distance));
    image.setAttribute('visibility', visible ? 'visible' : 'hidden');
    image.setAttribute('cx', visible ? x : edge);
    label.setAttribute('x', visible ? Math.max(230, Math.min(x, 360)) : 300);
    label.textContent = atTop ? 'No image' : visible ? 'Image' : 'Image off screen →';
    const status = atTop ? 'At the top. There is no image.' :
      degrees === 0 ? 'The point and its image coincide on the horizontal line.' :
      degrees + ' degrees above the horizontal. The image is ' + distance.toFixed(2) +
        ' radii to the right of the centre.' + (visible ? '' : ' It is off screen.');
    angle.setAttribute('aria-valuetext', status);
    description.textContent = status;
  }
  angle.parentElement.hidden = false;
  angle.addEventListener('input', project);
  window.addEventListener('pageshow', project);
  project();
})();

// Draw the same equatorial set from the same viewpoint as the WebGL explorer.
// The landing page needs only a canvas and the local geometry library.
(() => {
  'use strict';
  const canvas = document.getElementById('portrait');
  const count = document.getElementById('count');
  const output = document.getElementById('number');
  const links = document.querySelectorAll('.actions a');
  const ctx = canvas.getContext('2d');
  const { circle, TAU } = HopfMath;

  function draw() {
    const n = Number(count.value);
    output.value = n;
    for (const link of links) link.search = '?fibres=' + n;
    const segments = [];
    const steps = 240;
    const co = Math.cos, si = Math.sin;
    const zoom = 220;
    const line = 5 + 8 * (1 - n / HopfLatitudeSets.MAX_COUNT);
    for (const p of HopfLatitudeSets.points({...HopfLatitudeSets.equator, count:n})) {
      const c = circle(p);
      const hue = (Math.atan2(p[1],p[0]) * 360 / TAU + 360) % 360;
      let from;
      for (let k = 0; k <= steps; k++) {
        const t = k * TAU / steps;
        const point = c.center.map((v,j) =>
          v + c.radius * (co(t) * c.u[j] + si(t) * c.v[j]));
        const [x,y,depth] = HopfClearAngle.openingProjection(point);
        const to = [600 + zoom * x, 390 + zoom * y, depth];
        if (from) segments.push({ from, to, hue, depth:(from[2]+to[2])/2 });
        from = to;
      }
    }
    segments.sort((a,b) => a.depth - b.depth);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.lineCap = 'round';
    for (const { from, to, hue, depth } of segments) {
      ctx.beginPath();
      ctx.moveTo(from[0],from[1]);
      ctx.lineTo(to[0],to[1]);
      ctx.lineWidth = line * (1 + depth * .06);
      const lightness = 46 - 8 * depth + 5 * co((hue - 260) * TAU / 360);
      ctx.strokeStyle = 'hsl(' + hue + ', 67%, ' + lightness + '%)';
      ctx.stroke();
    }
  }
  count.addEventListener('input',draw);
  window.addEventListener('pageshow',() => { if (count.value !== output.value) draw(); });
  draw();
})();
