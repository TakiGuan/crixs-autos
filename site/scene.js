const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const car = document.querySelector('#car');
const motion = document.querySelector('#motion');
const statusLine = document.querySelector('#status');
const steps = [...document.querySelectorAll('#steps button')];
const messages = [
  'Simulation: a station slows down after every shift change.',
  'Simulation: the cloud records show a queue building up at handover.',
  'Simulation: after a staggered handover, the next shift starts without a queue.'
];
console.assert(steps.length === messages.length, 'Each stage needs an explanation');
let width, height, time = 0, rotation = 0, stage = -1, previous = 0, frame;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let paused = reduced.matches;

// Synthetic coastline silhouettes and routes, not plant locations.
const land = new Path2D('M10 32L27 14 70 10 95 24 77 41 61 46 51 65 36 47 21 44Z M49 62L72 65 90 76 63 111 59 94 49 77Z M101 9L127 4 112 28Z M122 48L138 33 135 22 151 11 166 22 201 9 261 24 230 36 210 60 200 53 205 70 188 55 177 70 167 49 151 45 152 36 140 43Z M118 48L143 45 155 64 168 62 149 97 140 95 135 72 118 68Z M214 83L236 75 252 94 225 100 214 94Z M207 64L235 70 232 75 210 70Z');
const dots = [];
const tau = Math.PI * 2;
for (let y = 0; y < 115; y += 1.35) {
  const latitude = (58 - y) * .022;
  const radius = Math.cos(latitude);
  for (let x = 0; x < 270; x += 1.25 / radius) {
    if (!ctx.isPointInPath(land, x, y)) continue;
    const longitude = (x / 270 - .58) * tau;
    dots.push([radius * Math.sin(longitude), Math.sin(latitude), radius * Math.cos(longitude)]);
  }
}
const routes = [[0,2],[2,4],[1,3],[3,5],[2,3],[0,1],[4,5]];
let started = 0;
function point(x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}
function draw() {
  ctx.clearRect(0, 0, width, height);
  const top = height * (width <= 650 ? .43 : .47);
  const radius = Math.max(width * .57, height * .8);
  const depth = height * .55;
  const center = width / 2;
  const surface = x => top + depth * (1 - Math.sqrt(1 - ((x-center)/radius)**2));
  for (let i = 1; i <= 96; i++) {
    point(width * ((i * .618) % 1), top * ((i * i * .023) % 1), i % 3 === 0 ? 1 : .6, '#84ceff99');
  }
  ctx.save();
  ctx.translate(center, top + depth);
  ctx.scale(radius, depth);
  const sea = ctx.createRadialGradient(0,0,0,0,0,1);
  sea.addColorStop(0,'#020f20');
  sea.addColorStop(.8,'#042b5c');
  sea.addColorStop(.96,'#005799');
  sea.addColorStop(1,'#38cbff');
  point(0,0,1,sea);
  ctx.restore();

  // Project the front hemisphere, tilting the north pole away from the viewer.
  const angle = tau * (rotation / 360 + time / 180);
  const sin = Math.sin(angle), cos = Math.cos(angle);
  ctx.fillStyle = '#62d6ffae';
  const size = Math.min(2.5, width / 245);
  for (const [x,y,z] of dots) {
    const front = z*cos - x*sin;
    if (.8*front - .6*y <= 0) continue;
    const py = top + depth * (1 - .8*y - .6*front);
    if (py < height) ctx.fillRect(center + radius*(x*cos + z*sin), py, size, size);
  }
  // Screen-space relays stay reachable even when the map is rotated.
  const sites = [.09,.22,.39,.59,.76,.91].map((u,i) => {
    const x = width * u;
    return [x, surface(x) + height * (.105 + .078 * (i % 2))];
  });
  const elapsed = time - started;
  const progress = paused ? 1 : Math.min(1, elapsed / 2.4);
  routes.forEach(([from,to], i) => {
    const [x,y] = sites[from], [end,bottom] = sites[to];
    const peak = top - height * (i < 4 ? .15 : .04);
    const active = stage > 0 && i < 2;
    ctx.beginPath(); ctx.moveTo(x,y);
    ctx.quadraticCurveTo((x+end)/2, peak, end,bottom);
    ctx.lineWidth = active ? 2.5 : 1.3;
    ctx.strokeStyle = active ? '#abf4ff' : '#69d7ff99'; ctx.stroke();
    const t = active ? (stage === 2 ? 1-progress : progress)*2-i : (time / 4 + i * .23) % 1;
    if (t < 0 || t > 1) return;
    const px = x+(end-x)*t, py = y*(1-t)**2 + 2*peak*t*(1-t) + bottom*t*t;
    if (active) point(px,py,13,'#63e4ff66');
    point(px,py,active ? 5 : 2.5,'#ecffff');
  });
  sites.forEach(([x,y], i) => {
    const selected = i === [0,4,0][stage];
    const color = selected ? '#ffd08a' : '#6ae4ff';
    point(x,y,selected ? 18 : 12,color+'44');
    point(x,y,selected ? 9 : 5,color);
    point(x,y,3,'white');
  });
  const fade = ctx.createLinearGradient(0, height*.79, 0, height);
  fade.addColorStop(0,'#020f2000'); fade.addColorStop(1,'#020f20');
  ctx.fillStyle = fade; ctx.fillRect(0,0,width,height);
}
new ResizeObserver(() => {
  const scale = Math.min(2, devicePixelRatio);
  width = canvas.clientWidth; height = canvas.clientHeight;
  canvas.width = width * scale; canvas.height = height * scale;
  ctx.setTransform(scale,0,0,scale,0,0);
  draw();
}).observe(canvas);
function animate(now) {
  if (now - previous >= 32) {
    time += Math.min(now - previous, 100) / 1000;
    previous = now;
    draw();
  }
  frame = requestAnimationFrame(animate);
}
function setPaused(value) {
  paused = value;
  document.body.classList.toggle('paused', paused);
  document.body.classList.toggle('playing', !paused);
  updateMotionLabel();
  cancelAnimationFrame(frame);
  if (!paused) frame = requestAnimationFrame(animate);
}
const chineseMessages = [
  '模拟场景：每次交接班后，同一个工位的生产节拍都会变慢。',
  '模拟场景：云端记录显示，交接班时数据开始积压。',
  '模拟场景：改为错峰交接班后，下一班开工时不再有积压。'
];
let chinese = false;
function updateMotionLabel() {
  motion.textContent = chinese ? (paused ? '播放动画' : '暂停动画') : (paused ? 'Play motion' : 'Pause motion');
}
function updateStatus() {
  statusLine.textContent = stage < 0
    ? (chinese ? '拖动地球或点击汽车。' : 'Drag the globe or tap the car to explore.')
    : (chinese ? chineseMessages : messages)[stage];
}
setupLanguage({
  title: 'Crixs — Taki Guan | 数字化制造', section: '个人简介', h1: '你好，我是 ', 'h1 em': 'Crixs。',
  'section p': 'Taki Guan，专注于汽车行业的数字化制造。',
  'section p + p': '从边缘到云端，从平台交付到持续运营，探索数据如何驱动生产改善。',
  canvas: '拖动或用方向键旋转地球', '#car': '显示汽车线框', '#steps': '探索模拟生产信号',
  '#steps button': '从事实出发', '#steps button:nth-child(2)': '追踪过程', '#steps button:last-child': '验证结果'
}, zh => { chinese = zh; updateMotionLabel(); updateStatus(); });
setPaused(paused);
motion.onclick = () => setPaused(!paused);
reduced.onchange = e => setPaused(e.matches);
function turn(angle) {
  rotation = Math.max(0, Math.min(359, angle));
  canvas.setAttribute('aria-valuenow', Math.round(rotation));
  draw();
}
canvas.onpointerdown = e => {
  if (!e.isPrimary) return;
  canvas.setPointerCapture(e.pointerId);
  const start = rotation;
  canvas.onpointermove = move => {
    if (move.pointerId === e.pointerId) turn((start + 360 + (move.clientX-e.clientX)*180/width) % 360);
  };
};
canvas.onlostpointercapture = () => canvas.onpointermove = null;
canvas.onkeydown = e => {
  const keys = {ArrowLeft:rotation-10, ArrowRight:rotation+10, ArrowDown:rotation-10, ArrowUp:rotation+10, Home:0, End:359};
  if (Object.hasOwn(keys,e.key)) { e.preventDefault(); turn(keys[e.key]); }
};
car.onclick = () => car.setAttribute('aria-pressed', car.getAttribute('aria-pressed') !== 'true');
steps.forEach((button, i) => {
  button.setAttribute('aria-pressed', 'false');
  button.onclick = () => {
    stage = i;
    started = time;
    steps.forEach((item, j) => item.setAttribute('aria-pressed', i === j));
    updateStatus();
    draw();
  };
});
