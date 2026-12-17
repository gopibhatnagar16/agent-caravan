/* Caravan character engine. No dependencies.
   Caravan.create(el, {shape, expr, state, preset, size}) -> instance
   instance.expr(name) · .state(name|null) · .preset(name) · .look(x,y|null) · .replay()
   Caravan.still(bool) forces the still (reduced-motion) version everywhere. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  let UID = 0;

  /* ---------- springs ---------- */
  const PRESETS = {
    gentle: { f: 2.2, z: 0.72, label: 'Gentle', note: 'soft, a touch slow' },
    bouncy: { f: 3.4, z: 0.42, label: 'Bouncy', note: 'friendly overshoot' },
    snappy: { f: 6.0, z: 0.82, label: 'Snappy', note: 'quick, settles fast' },
    stiff:  { f: 16,  z: 1.0,  label: 'Stiff',  note: 'no give at all' }
  };
  class Spring {
    constructor(v) { this.v = v; this.t = v; this.vel = 0; }
    step(dt, f, z) {
      const w = 2 * Math.PI * f;
      this.vel += (-w * w * (this.v - this.t) - 2 * z * w * this.vel) * dt;
      this.v += this.vel * dt;
    }
    snap() { this.v = this.t; this.vel = 0; }
  }

  /* ---------- shapes (viewBox 0 0 240 168, ground at y 140, facing right) ---------- */
  function dome(cx, w, h, b, lean) {
    const x0 = cx - w / 2, x1 = cx + w / 2, top = b - h, px = cx + lean * w, r = Math.min(11, w * 0.16);
    return `M${x0 + r},${b} L${x1 - r},${b} Q${x1},${b} ${x1},${b - r} L${x1},${b - h * 0.46} ` +
      `C${x1},${top + h * 0.1} ${px + w * 0.3},${top} ${px},${top} ` +
      `C${px - w * 0.34},${top} ${x0},${top + h * 0.22} ${x0},${b - h * 0.38} L${x0},${b - r} Q${x0},${b} ${x0 + r},${b} Z`;
  }
  // a level, symmetric dome for front-facing use (opt-in: facing:'front')
  function frontDome(cx, w, h, b) {
    const x0 = cx - w / 2, x1 = cx + w / 2, top = b - h, r = Math.min(11, w * 0.16);
    return `M${x0 + r},${b} L${x1 - r},${b} Q${x1},${b} ${x1},${b - r} L${x1},${b - h * 0.44} ` +
      `C${x1},${top + h * 0.12} ${cx + w * 0.3},${top} ${cx},${top} ` +
      `C${cx - w * 0.3},${top} ${x0},${top + h * 0.12} ${x0},${b - h * 0.44} L${x0},${b - r} Q${x0},${b} ${x0 + r},${b} Z`;
  }
  function rrect(x, y, w, h, r) {
    return `M${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} H${x + r} Q${x},${y + h} ${x},${y + h - r} V${y + r} Q${x},${y} ${x + r},${y} Z`;
  }
  const SHAPES = {
    dome: {
      name: 'Dome', lead: { d: dome(120, 112, 104, 140, 0.1), cx: 120, eyes: [[116, 97], [151, 97]] },
      followers: [], prop: [170, 120]
    },
    wagon: {
      name: 'Wagon', lead: { d: dome(130, 172, 88, 130, 0.04), cx: 130, eyes: [[160, 92], [188, 92]] },
      followers: [], wheels: [[78, 136, 12], [182, 136, 12]], prop: [210, 112]
    },
    links: {
      name: 'Links', lead: { d: rrect(150, 62, 66, 78, 26), cx: 183, eyes: [[174, 100], [200, 100]] },
      followers: [{ d: rrect(100, 80, 56, 60, 21), cx: 128 }, { d: rrect(60, 96, 44, 44, 16), cx: 82 }],
      prop: [212, 122]
    }
  };
  SHAPES.convoy = SHAPES.dome; // old name
  SHAPES.front = { name: 'Front', lead: { d: frontDome(120, 108, 104, 140), cx: 120, eyes: [[102, 95], [138, 95]] }, followers: [], prop: [170, 120], arm: [163, 110], tightBox: '44 18 152 128' };

  /* ---------- colour: saffron is the default again (17 Dec, after a short violet try); marigold was v1 ---------- */
  const HUES = {
    saffron:  { body: ['#DC4F00', '#F9730C', '#FFB27A', '#FFE4D0'], core: '#D44A00', pin: '#F9730C' },
    marigold: { body: ['#E86E00', '#F59312', '#FFC765', '#FFE6B5'], core: '#E25E00', pin: '#F5A524' },
    indigo:   { body: ['#1E2A8A', '#3448C4', '#91A5EE', '#DDE4FB'], core: '#18227A', pin: '#3448C4', shadow: '#141A4A' },
    violet:   { body: ['#3E28A8', '#6248DC', '#B0A1F4', '#E8E3FD'], core: '#33208F', pin: '#6248DC', shadow: '#1E1450' }
  };
  const ERR = { body: ['#8E1510', '#D0281D', '#F2867C', '#FDE3E0'], core: '#7A120D' }; // errors are red, matching --cv-err
  const OK = { body: ['#168A45', '#2DBE62', '#9BE8B4', '#EAFBF0'], core: '#147A3D' }; // success is green, matching --cv-ok
  let defaultHue = 'saffron';

  /* ---------- expressions ---------- */
  /* arc > 0 cuts from below (smiling ∩ eyes); arc < 0 cuts from above (content ◡ eyes) */
  const E = o => Object.assign({ w: 20, h: 31, n: 2, lt: 0, lb: 0, tilt: 0, arc: 0, dx: 0, dy: 0, rot: 0 }, o);
  const both = o => ({ L: E(o), R: E(o) });
  const EXPR = {
    idle:      { ...both({}), blink: true },
    happy:     { ...both({ w: 27, h: 27, arc: 1, dy: -2 }), body: { sy: 1.03, ok: 1 }, kick: { lead: -170, f0: -120, f1: -100 } },
    thinking:  { L: E({ h: 30, dy: -1 }), R: E({ w: 21, h: 26, lt: 0.5, lb: 0.12, tilt: -14 }), gaze: [-5, -6], body: { rot: -3, coreX: -14, coreY: -12 }, blink: true },
    waiting:   { ...both({ w: 22, h: 28, lt: 0.5, dy: 1 }), gaze: [0, 2], blink: true },
    surprised: { ...both({ w: 27, h: 36, n: 2.1, dy: -3 }), body: { sy: 1.06, sx: 0.965 }, kick: { lead: -110 } },
    sad:       { L: E({ w: 21, h: 28, lt: 0.44, tilt: -30, dy: 4 }), R: E({ w: 21, h: 28, lt: 0.44, tilt: 30, dy: 4 }), gaze: [0, 4], body: { rot: -3, sy: 0.955, y: 3, dim: 1 }, fx: [-6, -11] },
    done:      { ...both({ w: 29, h: 27, arc: 1, dy: -3 }), gaze: [1, -2], body: { sy: 1.045, sx: 0.98, rot: 3, ok: 1, spark: 1 }, kick: { lead: -210, f0: -190, f1: -170 } },
    celebrate: { ...both({ w: 29, h: 27, arc: 1, dy: -3 }), gaze: [0, -3], body: { sy: 1.05, sx: 0.975, ok: 1, spark: 1 }, kick: { lead: -260 } },
    relieved:  { ...both({ w: 26, h: 24, arc: 1, dy: 0 }), gaze: [0, 1], body: { sy: 0.99, sx: 1.01, ok: 1 }, kick: { lead: -60 } },
    excited:   { ...both({ w: 26, h: 35, n: 2.1, dy: -3 }), gaze: [0, -2], body: { sy: 1.05, sx: 0.97, spark: 0.7 }, kick: { lead: -150 } },
    wave:      { ...both({ w: 26, h: 26, arc: 1, dy: -2 }), body: { sy: 1.02 }, kick: { lead: -120 },
      loop(t, o) { const on = (t % 2.8) < 1.8; o.arm = 1; o.armRot = on ? 24 + Math.sin(t * 10) * 18 : 18; o.rot = on ? Math.sin(t * 10) * 1.2 : 0; } },
    thanks:    { ...both({ w: 26, h: 22, arc: 1, dy: 1 }), body: { sy: 1 }, kick: { lead: -60 },
      loop(t, o) { const p = (t % 2.6) / 2.6, bow = p < 0.45 ? Math.sin(Math.PI * p / 0.45) : 0; o.bowY = bow * 7; o.bowS = bow * 0.045; } },
    wink:      { L: E({ w: 27, h: 27, arc: 1 }), R: E({}), kick: { lead: -80 } },
    focused:   { L: E({ w: 26, h: 12, n: 2.6, rot: 12, dy: 2 }), R: E({ w: 26, h: 12, n: 2.6, rot: -12, dy: 2 }) }
  };

  /* ---------- agent states (loops) ---------- */
  const STATES = {
    finding:  { label: 'Finding stays…', tone: 'work', expr: 'idle', prop: 'map',
      beh(t, o) { const s = Math.sin(t * 1.7); o.gx = s * 4.5; o.gy = 1; o.coreX = s * 10; },
      kicks: [{ who: 'lead', every: 1.7, at: 0.2, v: -60 }] },
    checking: { label: "Checking with Rohan's Claude…", tone: 'work', expr: 'idle', prop: null,
      beh(t, o) { const back = (t % 1.5) < 0.75; o.gx = back ? -4.5 : 3.5; o.gy = 0.5; o.rot = back ? -1.5 : 0.5; o.coreX = back ? -14 : 8; },
      kicks: [{ who: 'lead', every: 1.5, at: 0.8, v: -70 }] },
    holding:  { label: 'Holding seats…', tone: 'work', expr: 'idle', prop: 'ticket', eye: { lt: 0.2 },
      beh(t, o) { o.gx = 2; },
      kicks: [{ who: 'pulse', every: 1.5, at: 0.2, v: -0.9 }] },
    waiting:  { label: 'Waiting on you', tone: 'need', expr: 'waiting', prop: null,
      beh(t, o) { o.breathe = Math.sin(t * 1.6) * 0.014; },
      kicks: [] },
    booked:   { label: 'Booked', tone: 'ok', expr: 'done', prop: 'suitcase',
      beh() {},
      kicks: [{ who: 'lead', every: 2.6, at: 0.1, v: -200 }, { who: 'lead', every: 2.6, at: 0.55, v: -110 }] },
    failed:   { label: 'Something went wrong', tone: 'err', expr: 'sad', prop: null,
      beh() {},
      kicks: [{ who: 'sigh', every: 3.6, at: 1.2, v: 0.7 }] },
    /* group moments */
    others:   { label: 'Waiting on 4 friends', tone: 'wait', expr: 'idle', prop: null,
      beh(t, o) { const p = (t % 5) / 5; o.gx = p < 0.5 ? 7 : -3; o.gy = -5; o.rot = Math.sin(t * 0.9) * 1.2; o.eyes = { w: 18, h: 26 }; },
      kicks: [] },
    yes:      { label: "Rohan's in", tone: 'ok', expr: 'idle', prop: null,
      beh(t, o) { if ((t % 2.4) < 0.9) { o.eyes = { w: 27, h: 27, arc: 1, dy: -2 }; o.ok = 1; } },
      kicks: [{ who: 'pulse', every: 2.4, at: 0.05, v: 1.1 }, { who: 'lead', every: 2.4, at: 0.05, v: -90 }] },
    allin:    { label: "Everyone's in", tone: 'ok', expr: 'celebrate', prop: null,
      beh() {},
      kicks: [{ who: 'lead', every: 2.4, at: 0.1, v: -190 }, { who: 'lead', every: 2.4, at: 0.5, v: -140 }, { who: 'lead', every: 2.4, at: 0.85, v: -90 }] },
    nudging:  { label: 'Nudging the group…', tone: 'work', expr: 'idle', prop: null,
      beh(t, o) { o.rot = 4; o.gx = 5; o.gy = 1; },
      kicks: [{ who: 'lead', every: 1.8, at: 0.1, v: -70 }, { who: 'lead', every: 1.8, at: 0.32, v: -70 }] },
    voting:   { label: 'Counting votes…', tone: 'work', expr: 'idle', prop: null,
      beh(t, o) { const l = Math.floor(t / 0.9) % 2 === 0; o.gx = l ? -5 : 5; o.gy = 0; o.coreX = l ? -12 : 12; },
      kicks: [] },
    private:  { label: 'Only you see this', tone: 'quiet', expr: 'idle', prop: null,
      beh(t, o) { o.gx = -6; o.gy = 2; o.rot = -3; o.eyes = { w: 26, h: 20, arc: -1, dy: 2 }; o.noBlink = true; },
      kicks: [] },
    handoff:  { label: 'Sent to your Claude', tone: 'work', expr: 'idle', prop: 'ticket',
      beh(t, o) { const p = (t % 2.6) / 2.6, out = Math.max(0, (p - 0.25) / 0.45); o.propX = Math.min(1, out) * 46; o.propO = p < 0.7 ? 1 : 0; o.gx = 2 + Math.min(1, out) * 4; },
      kicks: [{ who: 'lead', every: 2.6, at: 0.6, v: -60 }] }
  };

  /* ---------- props (drawn around 0,0) ---------- */
  function propMarkup(id, pin) {
    return {
      map: `<g transform="rotate(-8)">
        <path d="M-23,-14 L-8,-18 L-8,17 L-23,21Z" fill="url(#${id}pp)"/>
        <path d="M-8,-18 L8,-14 L8,21 L-8,17Z" fill="url(#${id}pp2)"/>
        <path d="M8,-14 L23,-18 L23,17 L8,21Z" fill="url(#${id}pp)"/>
        <path d="M-19,12 C-12,2 -5,10 1,2 S13,-6 17,-10" fill="none" stroke="#1A1A18" stroke-width="1.5" stroke-dasharray="2.2 2.6" stroke-linecap="round"/>
        <circle cx="17" cy="-10" r="3.4" fill="${pin}" stroke="#1A1A18" stroke-width="1"/></g>`,
      ticket: `<g transform="rotate(-10)">
        <path d="M-24,-13 H-11 A3,3 0 0 0 -5,-13 H24 V-4 A4,4 0 0 0 24,4 V13 H-5 A3,3 0 0 0 -11,13 H-24 V4 A4,4 0 0 0 -24,-4Z" fill="url(#${id}ink)"/>
        <line x1="-8" y1="-9" x2="-8" y2="9" stroke="#fff" stroke-opacity=".55" stroke-width="1.3" stroke-dasharray="1.6 2.2"/>
        <rect x="-1" y="-6" width="18" height="2.6" rx="1.3" fill="#fff" fill-opacity=".85"/>
        <rect x="-1" y="0" width="11" height="2.6" rx="1.3" fill="#fff" fill-opacity=".45"/>
        <circle cx="-17" cy="0" r="3.2" fill="${pin}"/></g>`,
      suitcase: `<g transform="rotate(-6)">
        <path d="M-7,-15 V-19 Q-7,-22 -4,-22 H4 Q7,-22 7,-19 V-15" fill="none" stroke="#1A1A18" stroke-width="2.2"/>
        <rect x="-19" y="-15" width="38" height="29" rx="6" fill="url(#${id}pp)" stroke="#1A1A18" stroke-width="1.3"/>
        <line x1="-9" y1="-15" x2="-9" y2="14" stroke="#1A1A18" stroke-width="1.3"/>
        <line x1="9" y1="-15" x2="9" y2="14" stroke="#1A1A18" stroke-width="1.3"/>
        <g class="tick"><circle cx="16" cy="-15" r="8" fill="#1A1A18"/><path d="M12.4,-15 l2.4,2.4 l4.6,-4.8" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></g></g>`
    };
  }

  /* ---------- superellipse ---------- */
  function superPath(w, h, n) {
    const a = w / 2, b = h / 2, e = 2 / n, pts = [];
    for (let i = 0; i < 44; i++) {
      const th = (i / 44) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      pts.push(((Math.sign(c) * Math.pow(Math.abs(c), e)) * a).toFixed(2) + ',' + ((Math.sign(s) * Math.pow(Math.abs(s), e)) * b).toFixed(2));
    }
    return 'M' + pts.join('L') + 'Z';
  }

  const EYE_KEYS = ['w', 'h', 'n', 'lt', 'lb', 'tilt', 'arc', 'dx', 'dy', 'rot'];
  const RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  let forceStill = false;
  const all = new Set();

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  /* ---------- instance ---------- */
  function create(host, opts = {}) {
    const id = 'cv' + (++UID);
    const shape = SHAPES[opts.facing === 'front' && (!opts.shape || opts.shape === 'dome') ? 'front' : (opts.shape || 'dome')];
    const hue = HUES[opts.hue || defaultHue];
    const inst = {
      id, host, shape, exprName: opts.expr || 'idle', stateName: opts.state || null,
      presetName: opts.preset || 'bouncy', t0: performance.now(), lookAt: null, kicked: {}, visible: true,
      nextBlink: performance.now() / 1000 + 1.2 + Math.random() * 2.5, blinkEnd: 0, propName: null
    };
    const S = v => new Spring(v);
    inst.b = { y: S(0), sx: S(1), sy: S(1), rot: S(0), coreX: S(0), coreY: S(0), dim: S(0), ok: S(0), spark: S(0), arm: S(0), gx: S(0), gy: S(0), prop: S(0), blink: S(0), pulse: S(0) };
    inst.eyes = [0, 1].map(() => { const o = {}; EYE_KEYS.forEach(k => o[k] = S(E({})[k])); return o; });
    inst.f = shape.followers.map(() => ({ y: S(0), sy: S(1), fx: S(0) }));

    const svg = el('svg', { viewBox: opts.tight ? (shape.tightBox || '56 28 128 118') : '0 0 240 168', class: 'cv-svg', role: 'img', 'aria-label': opts.label || 'Caravan' });
    svg.innerHTML = `<defs>
      <radialGradient id="${id}g" cx="62%" cy="72%" r="82%"><stop offset="0" stop-color="${hue.body[0]}"/><stop offset=".46" stop-color="${hue.body[1]}"/><stop offset=".8" stop-color="${hue.body[2]}"/><stop offset="1" stop-color="${hue.body[3]}"/></radialGradient>
      <radialGradient id="${id}ge" cx="62%" cy="72%" r="82%"><stop offset="0" stop-color="${ERR.body[0]}"/><stop offset=".46" stop-color="${ERR.body[1]}"/><stop offset=".8" stop-color="${ERR.body[2]}"/><stop offset="1" stop-color="${ERR.body[3]}"/></radialGradient>
      <radialGradient id="${id}go" cx="62%" cy="72%" r="82%"><stop offset="0" stop-color="${OK.body[0]}"/><stop offset=".46" stop-color="${OK.body[1]}"/><stop offset=".8" stop-color="${OK.body[2]}"/><stop offset="1" stop-color="${OK.body[3]}"/></radialGradient>
      <radialGradient id="${id}gf" cx="60%" cy="75%" r="85%"><stop offset="0" stop-color="${hue.body[1]}"/><stop offset=".6" stop-color="${hue.body[2]}"/><stop offset="1" stop-color="${hue.body[3]}"/></radialGradient>
      <linearGradient id="${id}rim" x1="0" y1="0" x2=".7" y2=".9"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="${id}pp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#ECEAE2"/></linearGradient>
      <linearGradient id="${id}pp2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F4F2EA"/><stop offset="1" stop-color="#DCD9CE"/></linearGradient>
      <linearGradient id="${id}ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3B3B37"/><stop offset="1" stop-color="#151514"/></linearGradient>
      <radialGradient id="${id}eg"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <pattern id="${id}dots" width="2.3" height="2.3" patternUnits="userSpaceOnUse"><circle cx="1.15" cy="1.15" r=".82" fill="#fff"/></pattern>
      <filter id="${id}blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="15"/></filter>
      <filter id="${id}halo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.6"/></filter>
      <filter id="${id}sh" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="4"/></filter>
      <clipPath id="${id}clip"><path d="${shape.lead.d}"/></clipPath>
      <mask id="${id}m" maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="168"></mask>
    </defs>`;
    const mask = svg.querySelector('mask');
    const shadow = el('ellipse', { cx: shape.lead.cx - (shape.followers.length ? 30 : 0), cy: 143, rx: shape.followers.length ? 92 : 64, ry: 5, fill: hue.shadow || '#2A2010', opacity: '.14', filter: `url(#${id}sh)` }, svg);

    const wheels = (shape.wheels || []).map(([x, y, r]) => {
      const g = el('g', {}, svg);
      el('circle', { cx: x, cy: y, r, fill: `url(#${id}ink)` }, g);
      el('circle', { cx: x, cy: y, r: r * 0.36, fill: '#F7F7F4', opacity: '.9' }, g);
      el('line', { x1: x - r * 0.7, y1: y, x2: x + r * 0.7, y2: y, stroke: '#F7F7F4', 'stroke-width': 1.6, 'stroke-opacity': '.5' }, g);
      return { g, x, y };
    });

    const fG = shape.followers.map(f => {
      const g = el('g', {}, svg);
      el('path', { d: f.d, fill: `url(#${id}gf)` }, g);
      el('path', { d: f.d, fill: `url(#${id}rim)`, stroke: '#fff', 'stroke-opacity': '.55', 'stroke-width': '.9' }, g);
      return g;
    });

    const lead = el('g', {}, svg);
    const armG = shape.arm ? el('g', { opacity: 0 }, lead) : null;
    if (armG) { el('rect', { x: -9, y: -46, width: 18, height: 50, rx: 9, fill: hue.body[1] }, armG); el('rect', { x: -9, y: -46, width: 18, height: 50, rx: 9, fill: `url(#${id}rim)` }, armG); }
    el('path', { d: shape.lead.d, fill: `url(#${id}g)` }, lead);
    const coreG = el('g', { 'clip-path': `url(#${id}clip)` }, lead);
    const core = el('ellipse', { rx: 34, ry: 26, fill: hue.core, opacity: '.75', filter: `url(#${id}blur)` }, coreG);
    const okG = el('g', { opacity: 0 }, lead); // green body for success, faded in by the "ok" spring
    el('path', { d: shape.lead.d, fill: `url(#${id}go)` }, okG);
    const okCore = el('ellipse', { rx: 34, ry: 26, fill: OK.core, opacity: '.7', filter: `url(#${id}blur)`, 'clip-path': `url(#${id}clip)` }, okG);
    const errG = el('g', { opacity: 0 }, lead); // red body for errors, faded in by the "dim" spring
    el('path', { d: shape.lead.d, fill: `url(#${id}ge)` }, errG);
    const errCore = el('ellipse', { rx: 34, ry: 26, fill: ERR.core, opacity: '.75', filter: `url(#${id}blur)`, 'clip-path': `url(#${id}clip)` }, errG);
    el('path', { d: shape.lead.d, fill: `url(#${id}rim)`, stroke: '#fff', 'stroke-opacity': '.6', 'stroke-width': '1' }, lead);

    // eye mask parts
    const eyeParts = shape.lead.eyes.map(() => {
      const g = el('g', {}, mask);
      return {
        g, shape: el('path', { fill: '#fff' }, g), top: el('rect', { fill: '#000', x: -40, width: 80 }, g),
        bot: el('rect', { fill: '#000', x: -40, width: 80, height: 60 }, g), cut: el('ellipse', { fill: '#000' }, g)
      };
    });
    const eyesG = el('g', {}, lead);
    const haloG = el('g', { filter: `url(#${id}halo)`, opacity: '.8' }, eyesG);
    el('rect', { x: 0, y: 0, width: 240, height: 168, fill: '#fff', mask: `url(#${id}m)` }, haloG);
    const glowG = el('g', { mask: `url(#${id}m)` }, eyesG);
    const glows = shape.lead.eyes.map(() => el('ellipse', { fill: `url(#${id}eg)` }, glowG));
    const dots = el('rect', { x: 0, y: 0, width: 240, height: 168, fill: `url(#${id}dots)`, mask: `url(#${id}m)` }, eyesG);

    const STAR = 'M0,-7 Q1.1,-1.1 7,0 Q1.1,1.1 0,7 Q-1.1,1.1 -7,0 Q-1.1,-1.1 0,-7Z';
    const sparkG = el('g', { opacity: 0 }, lead); // little glints for done / celebrate / excited
    const sparks = [[158, 54, 1.35], [145, 44, 0.75], [80, 62, 0.8]].map(([x, y, k]) => ({ x, y, k, n: el('path', { d: STAR, fill: '#fff' }, sparkG) }));
    const propG = el('g', { opacity: 0 }, lead);
    inst.propHtml = propMarkup(id, hue.pin);

    host.appendChild(svg);
    Object.assign(inst, { armRot: 0, svg, lead, armG, fG, core, sparkG, sparks, okG, okCore, errG, errCore, eyeParts, glows, propG, shadow, wheels, haloG, dots, tier: null, tight: !!opts.tight });

    /* size tiers: full (>= 96px) dot-matrix eyes + halo · small (44-95) solid eyes + halo · glyph (< 44) solid eyes, no shadow or props */
    const setTier = () => {
      const w = host.getBoundingClientRect().width || 120;
      const tier = opts.tier || (w < 44 ? 'glyph' : w < 96 ? 'small' : 'full');
      if (tier === inst.tier) return;
      inst.tier = tier;
      dots.setAttribute('fill', tier === 'full' ? `url(#${id}dots)` : '#fff');
      haloG.style.display = tier === 'glyph' ? 'none' : '';
      shadow.style.display = tier === 'glyph' || inst.tight ? 'none' : '';
      propG.style.display = tier === 'glyph' ? 'none' : '';
      inst.eyeScale = tier === 'glyph' ? 1.3 : tier === 'small' ? 1.18 : 1;
      haloG.setAttribute('opacity', tier === 'full' ? '.8' : '.4');
      core.setAttribute('opacity', tier === 'full' ? '.75' : '.95');
      svg.dataset.tier = tier;
    };
    setTier();
    if ('ResizeObserver' in window) new ResizeObserver(setTier).observe(host);

    /* one-shot: play a state for ms, then go to `then` (a state or expression name) */
    inst.moment = (name, ms, then) => {
      clearTimeout(inst._mt); inst.state(name);
      inst._mt = setTimeout(() => { if (!then) inst.state(null); else if (STATES[then]) inst.state(then); else inst.expr(then); }, ms);
      return inst;
    };

    inst.expr = name => { inst.exprName = name; inst.stateName = null; enterKick(inst); setProp(inst, null); return inst; };
    inst.state = name => {
      inst.stateName = name; inst.kicked = {}; inst.t0 = performance.now();
      inst.exprName = name ? STATES[name].expr : 'idle';
      setProp(inst, name ? STATES[name].prop : null); enterKick(inst); return inst;
    };
    inst.preset = name => { inst.presetName = name; return inst; };
    inst.look = (x, y) => { inst.lookAt = x == null ? null : [x, y]; return inst; };
    inst.replay = () => { inst.kicked = {}; inst.t0 = performance.now(); enterKick(inst); return inst; };
    inst.destroy = () => { all.delete(inst); svg.remove(); };

    if (inst.stateName) inst.state(inst.stateName); else enterKick(inst);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !inst.visible) inst.nextBlink = performance.now() / 1000 + 1.2 + Math.random() * 2.5; inst.visible = e.isIntersecting; })).observe(host);
    all.add(inst);
    host._cv = inst; // so a page can reach a character it didn't create
    render(inst);
    return inst;
  }

  function setProp(inst, name) {
    if (name === inst.propName) return;
    inst.propName = name;
    if (!name) { inst.b.prop.t = 0; return; }
    inst.propG.innerHTML = inst.propHtml[name];
    inst.b.prop.v = 0; inst.b.prop.t = 1;
  }

  function isStill() { return forceStill || RM.matches; }

  function enterKick(inst) {
    if (isStill()) return;
    const k = EXPR[inst.exprName].kick; if (!k) return;
    if (k.lead) inst.b.y.vel += k.lead;
    if (k.f0 && inst.f[0]) setTimeout(() => inst.f[0].y.vel += k.f0, 110);
    if (k.f1 && inst.f[1]) setTimeout(() => inst.f[1].y.vel += k.f1, 220);
  }

  /* ---------- per-frame targets ---------- */
  function targets(inst, t) {
    const ex = EXPR[inst.exprName], st = inst.stateName ? STATES[inst.stateName] : null;
    const body = Object.assign({ y: 0, sx: 1, sy: 1, rot: 0, coreX: 0, coreY: 0, dim: 0, ok: 0, spark: 0 }, ex.body || {});
    const o = {};
    if (st && st.beh) st.beh(isStill() ? 0.6 : t, o);
    if (!st && ex.loop) ex.loop(isStill() ? 0.6 : t, o);
    const gaze = ex.gaze || [0, 0];
    let gx = o.gx != null ? o.gx : gaze[0], gy = o.gy != null ? o.gy : gaze[1];
    if (inst.lookAt) { gx = inst.lookAt[0]; gy = inst.lookAt[1]; }
    const b = inst.b;
    b.y.t = body.y + (o.bowY || 0); b.rot.t = body.rot + (o.rot || 0);
    b.sy.t = body.sy + (o.breathe || 0) - (o.bowS || 0); b.sx.t = body.sx - (o.breathe || 0) * 0.6;
    b.coreX.t = body.coreX + (o.coreX || 0) + gx * 2; b.coreY.t = body.coreY + gy * 2;
    b.dim.t = body.dim; b.ok.t = o.ok != null ? o.ok : body.ok; b.spark.t = body.spark; b.gx.t = gx; b.gy.t = gy;
    const fx = o.fx || ex.fx || [0, 0];
    inst.f.forEach((f, i) => { f.fx.t = fx[i] || 0; f.y.t = b.y.v * 0.55; f.sy.t = 1 + (b.sy.v - 1) * 0.5; });
    const eyeOv = st && st.eye;
    inst.eyes.forEach((e, i) => {
      const d = i ? ex.R : ex.L; EYE_KEYS.forEach(k => e[k].t = d[k]);
      if (eyeOv) Object.keys(eyeOv).forEach(k => e[k].t = Math.max(e[k].t, eyeOv[k]));
      if (o.eyes) Object.keys(o.eyes).forEach(k => e[k].t = o.eyes[k]);
    });
    b.arm.t = o.arm || 0; inst.armRot = o.armRot || 0;
    inst.propX = o.propX || 0; inst.propO = o.propO == null ? 1 : o.propO;
    return { blink: ex.blink && !o.noBlink && !(o.eyes && o.eyes.arc) && !(st && st.tone === 'ok'), kicks: st ? st.kicks : null };
  }

  function step(inst, now, dt) {
    const t = (now - inst.t0) / 1000;
    const p = PRESETS[inst.presetName];
    const tg = targets(inst, t);
    if (isStill()) {
      Object.values(inst.b).forEach(s => s.snap()); inst.b.blink.t = 0; inst.b.blink.snap(); inst.b.pulse.snap();
      inst.eyes.forEach(e => EYE_KEYS.forEach(k => e[k].snap()));
      inst.f.forEach(f => { f.fx.snap(); f.y.t = 0; f.y.snap(); f.sy.snap(); });
      return;
    }
    // periodic kicks
    if (tg.kicks) tg.kicks.forEach((k, i) => {
      const n = Math.floor((t - k.at) / k.every);
      if (n >= 0 && inst.kicked[i] !== n) {
        inst.kicked[i] = n;
        if (k.who === 'lead') inst.b.y.vel += k.v;
        else if (k.who === 'pulse') inst.b.pulse.vel += k.v * 10;
        else if (k.who === 'sigh') inst.b.pulse.vel += k.v * 6;
        else if (k.who === 'f0' && inst.f[0]) inst.f[0].y.vel += k.v;
        else if (k.who === 'f1' && inst.f[1]) inst.f[1].y.vel += k.v;
      }
    });
    // blink
    const sec = now / 1000;
    if (tg.blink && sec > inst.nextBlink) { inst.b.blink.t = 1; inst.blinkEnd = sec + 0.09; inst.nextBlink = sec + 2.6 + Math.random() * 2.4; }
    if (sec > inst.blinkEnd) inst.b.blink.t = 0;
    const sub = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (const k in inst.b) {
        const sp = inst.b[k];
        if (k === 'blink') sp.step(h, 18, 1);
        else if (k === 'pulse') sp.step(h, p.f * 1.4, Math.min(1, p.z + 0.1));
        else sp.step(h, p.f, p.z);
      }
      inst.eyes.forEach(e => EYE_KEYS.forEach(k => e[k].step(h, p.f * 1.7, Math.min(1, p.z + 0.08))));
      inst.f.forEach(f => { f.y.step(h, p.f * 0.9, p.z); f.sy.step(h, p.f, p.z); f.fx.step(h, p.f * 0.8, p.z); });
    }
  }

  /* ---------- draw ---------- */
  function render(inst) {
    const { b, shape } = inst, cx = shape.lead.cx, base = 140;
    const vel = b.y.vel, stretch = Math.max(-0.07, Math.min(0.09, -vel * 0.00045));
    const sy = b.sy.v + stretch - b.pulse.v * 0.02, sx = b.sx.v - stretch * 0.7 + b.pulse.v * 0.016;
    const y = Math.max(-40, Math.min(b.y.v, 6));
    if (inst.armG) {
      const av = Math.max(0, Math.min(1, b.arm.v)), [ax, ay] = shape.arm;
      inst.armG.setAttribute('opacity', av > 0.02 ? 1 : 0);
      inst.armG.setAttribute('transform', `translate(${ax + 6 * av},${ay + (1 - av) * 22}) rotate(${40 + (inst.armRot - 40) * av})`);
    }
    inst.lead.setAttribute('transform', `translate(${cx},${base + y}) rotate(${b.rot.v}) scale(${sx},${sy}) translate(${-cx},${-base})`);
    const d = Math.max(0, Math.min(1, b.dim.v));
    inst.errG.setAttribute('opacity', d.toFixed(3));
    const sp = Math.max(0, Math.min(1, b.spark.v)), tw = isStill() ? 0 : performance.now() / 1000;
    inst.sparkG.setAttribute('opacity', (sp * (inst.tier === 'glyph' ? 0 : 1)).toFixed(3));
    inst.sparks.forEach((g, i) => g.n.setAttribute('transform', `translate(${g.x},${g.y}) rotate(${tw * 40 * (i % 2 ? -1 : 1)}) scale(${(g.k * sp * (0.85 + 0.25 * Math.sin(tw * 5 + i * 2))).toFixed(3)})`));
    inst.okG.setAttribute('opacity', Math.max(0, Math.min(1, b.ok.v)).toFixed(3));
    inst.lead.style.filter = '';
    inst.fG.forEach((g, i) => {
      const f = inst.f[i], fcx = shape.followers[i].cx, fv = f.y.vel, fst = Math.max(-0.08, Math.min(0.1, -fv * 0.0005));
      g.setAttribute('transform', `translate(${fcx + f.fx.v},${base + Math.min(f.y.v, 5)}) scale(${1 - fst * 0.6},${f.sy.v + fst}) translate(${-fcx},${-base})`);
      g.style.filter = inst.lead.style.filter;
    });
    inst.wheels.forEach(w => w.g.setAttribute('transform', `translate(0,${Math.min(b.y.v, 3) * 0.3}) rotate(${(performance.now() / 12) % 360 * (inst.stateName && STATES[inst.stateName].tone === 'work' && !isStill() ? 1 : 0)},${w.x},${w.y})`));
    const lift = Math.max(0, -b.y.v);
    inst.shadow.setAttribute('rx', Math.max(30, (shape.followers.length ? 92 : 64) - lift * 1.2));
    inst.shadow.setAttribute('opacity', Math.max(0.04, 0.14 - lift * 0.004).toFixed(3));
    inst.core.setAttribute('cx', shape.lead.eyes[0][0] + 10 + b.coreX.v);
    inst.core.setAttribute('cy', 108 + b.coreY.v);
    inst.okCore.setAttribute('cx', shape.lead.eyes[0][0] + 10 + b.coreX.v); inst.okCore.setAttribute('cy', 108 + b.coreY.v);
    inst.errCore.setAttribute('cx', shape.lead.eyes[0][0] + 10 + b.coreX.v); inst.errCore.setAttribute('cy', 108 + b.coreY.v);

    const blink = Math.max(0, Math.min(1, b.blink.v));
    shape.lead.eyes.forEach(([ex, ey], i) => {
      const e = {}; EYE_KEYS.forEach(k => e[k] = inst.eyes[i][k].v);
      const es = inst.eyeScale || 1, w = Math.max(1, e.w * es), h = Math.max(1, e.h * es);
      const p = inst.eyeParts[i];
      const X = ex + e.dx + b.gx.v, Y = ey + e.dy + b.gy.v;
      p.g.setAttribute('transform', `translate(${X},${Y}) rotate(${e.rot})`);
      p.shape.setAttribute('d', superPath(w, h, Math.max(1.4, e.n)));
      const lt = Math.abs(e.arc) > 0.4 ? e.lt : Math.max(e.lt, blink * 1.05);
      // lids stay as wide as their own eye, so one eye's lid never cuts the other eye
      p.top.setAttribute('x', -w * 0.62); p.top.setAttribute('width', w * 1.24);
      p.top.setAttribute('y', -h / 2 - h * 0.6); p.top.setAttribute('height', h * 0.6 + Math.max(0, lt) * h);
      p.bot.setAttribute('x', -w * 0.62); p.bot.setAttribute('width', w * 1.24); p.bot.setAttribute('height', h);
      p.top.setAttribute('transform', `rotate(${e.tilt})`);
      p.bot.setAttribute('y', h / 2 - Math.max(0, e.lb) * h);
      const a = Math.max(-1, Math.min(1, e.arc)), sg = a < 0 ? -1 : 1;
      p.cut.setAttribute('cx', 0); p.cut.setAttribute('cy', sg * h * (1.35 - Math.abs(a) * 0.9));
      p.cut.setAttribute('rx', w * 0.7); p.cut.setAttribute('ry', h * 0.5);
      const gl = inst.glows[i];
      gl.setAttribute('cx', X); gl.setAttribute('cy', Y); gl.setAttribute('rx', w * 0.55); gl.setAttribute('ry', h * 0.55);
    });

    const pv = b.prop.v, [px, py] = shape.prop;
    inst.propG.setAttribute('opacity', (Math.max(0, Math.min(1, pv * 1.4)) * (inst.propO == null ? 1 : inst.propO) * (1 - Math.min(1, (inst.propX || 0) / 52))).toFixed(2));
    inst.propG.setAttribute('transform', `translate(${px + (inst.propX || 0)},${py + (1 - pv) * 14}) scale(${Math.max(0.01, (0.6 + pv * 0.4) * 1.45)}) rotate(${(1 - pv) * -24})`);
    const tick = inst.propG.querySelector('.tick');
    if (tick) tick.setAttribute('opacity', inst.stateName === 'booked' ? 1 : 0);
  }

  /* ---------- ticker ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    all.forEach(inst => { if (!inst.visible && !isStill()) return; step(inst, now, dt); render(inst); });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.Caravan = {
    create, PRESETS, EXPR, STATES, SHAPES, HUES,
    hue(name) { defaultHue = name; },
    still(v) { forceStill = !!v; document.documentElement.classList.toggle('cv-still', isStill()); },
    isStill
  };
  RM.addEventListener && RM.addEventListener('change', () => document.documentElement.classList.toggle('cv-still', isStill()));
  document.documentElement.classList.toggle('cv-still', RM.matches);
})();
