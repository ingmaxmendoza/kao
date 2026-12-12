// Kao's behavior engine: what the ESP32 firmware will do, as one tick() every 20 ms.
// No DOM, so the page and `node engine.test.mjs` both drive it. To port to C++: CFG -> constants,
// state names -> an enum, the step lists -> const arrays, tick() -> loop() with millis().

export const CFG = {
  tickMs: 20,
  limits: { pan: [-90, 90], tilt: [-20, 20], ears: [0, 55] },   // tilt + looks up; ears 0 upright .. 55 flat outward
  maxSpeed: { pan: 60 / 0.17, tilt: 60 / 0.17, ears: 60 / 0.1 }, // deg/s: MG996R 0.17 s/60°, MG90S 0.10 s/60° at 4.8 V
  speed: { slow: 40, normal: 150 },                              // deg/s; 'fast' = maxSpeed
  bigDeg: 15, staggerMs: 60,                                     // never start two big moves at the same instant
  micMuteAfterMs: 200,                                           // loud-sound trigger muted while moving and after
  attachGapMs: 300,                                              // power-on: ears, tilt, pan, one at a time
  blinkMs: [3000, 6000], blinkLenMs: 120,
  lookMs: [4000, 9000], lookPan: [-40, 40], lookTilt: [-4, 8],
  playMs: [5000, 12000],                                         // idle and lonely: plays by itself this often
  home: { pan: [-10, 10], tilt: [0, 4] },                        // back to idle: a random point near the middle
  searchPan: [25, 55], searchTilt: [2, 10], searchPauseMs: [400, 800],   // looking for a sound: glance side to side, a stop at each
  startledMs: 900, happyMs: 2200, contentAfterMs: 1500, contentLingerMs: 1500,
  curiousLingerMs: 800, helloMs: 2600, wakeMs: 500, faceOnlyMs: 1500,
  loudLevel: 0.9, steadyLevel: 0.35, steadyMs: 2000,             // levels the page's buttons stand for, 0..1
  lonelyMin: 30, napMin: 90, sadMin: 480,                        // clock minutes: lonely after 30 without input, naps after 90 more of being lonely
                                                                 // (never sad while napping); sad = 8 h with people around but no pat
  tiredReactions: 15, tiredWindowMs: 180000, tiredRestMs: 60000, // real time: it's about the servos
  nightBright: 0.35, dimMs: 10000, brightenMs: 400,
  ears: { idle: 0, content: 15, lonely: 20, tired: 30, sleepy: 45, sad: 55 },
  settings: { bright: 1, nightStart: 23 * 60, nightEnd: 7 * 60, threshold: 0.6 },
};

export const FACES = {
  idle: '(・ω・)', blink: '(－ω－)', startled: '(◎ω◎)!', listening: '( ・ω・)', curious: '(・ω・)?',
  happy: '(≧ω≦)', content: '(˘ω˘)', sad: '(；ω；)', sleepy: '(－ω－)', hello: '(・ω・)ﾉ',
  tired: '(；´ω`)', lonely: '(´・ω・`)',
};

// showcase = the 17.8 s choreography of the renders (cad/render.py KEYS): s, pan, tilt, ears, face (null = keep), brightness
export const KEYS = [
  [0.0, 0, 0, 0, 'idle', 1], [1.0, 18, 3, 0, null, 1], [1.5, 18, 3, 0, 'blink', 1], [1.62, 18, 3, 0, 'idle', 1],
  [2.4, -12, 0, 0, null, 1], [2.9, -12, 0, 0, null, 1], [3.0, -12, 0, 0, 'startled', 1],
  [3.25, -38, 9, 18, null, 1], [3.45, -38, 9, 0, null, 1], [4.3, -38, 9, 0, 'listening', 1],
  [4.5, -38, 7, 12, null, 1], [4.65, -38, 7, 0, null, 1], [4.8, -38, 7, 12, null, 1], [4.95, -38, 7, 0, null, 1],
  [5.8, -20, 14, 0, 'curious', 1], [6.8, 0, 16, 0, null, 1], [7.4, 0, 16, 0, 'happy', 1],
  [7.65, 0, -8, 10, null, 1], [7.9, 0, 6, 0, null, 1], [8.15, 0, -8, 10, null, 1], [8.4, 0, 6, 0, null, 1],
  [8.7, 0, 2, 8, null, 1], [8.85, 0, 2, 0, null, 1], [9.4, 8, 0, 15, 'content', 1], [10.5, 8, 0, 15, null, 1],
  [10.6, 8, 0, 15, 'sad', 1], [11.8, -6, -18, 55, null, 1], [12.6, -6, -18, 55, null, 1],
  [12.7, -6, -18, 55, 'sleepy', 1], [14.2, 0, -14, 45, null, 0.35], [14.8, 0, -14, 45, null, 0.35],
  [14.9, 0, -14, 45, 'startled', 1], [15.1, 0, 4, 0, null, 1], [15.5, 0, 4, 0, 'hello', 1],
  [15.8, 12, 4, 0, null, 1], [16.1, -12, 4, 0, null, 1], [16.4, 10, 3, 0, null, 1], [16.7, 0, 0, 0, null, 1],
  [17.0, 0, 0, 0, 'idle', 1], [17.8, 0, 0, 0, null, 1],
];
// playing alone (idle and lonely): [ms, pan, tilt, ears, face, speed], null = keep; pan is mirrored at random
export const PLAYS = {
  'chases a bug': [[0, 20, 8, 0, 'curious', 'normal'], [700, 40, 12, 0, null, 'fast'], [1100, 15, 5, 0, null, 'fast'], [1500, 35, 10, 0, null, 'fast'], [2000, 35, -12, 10, 'happy', 'fast'], [2400, 35, 4, 0, null, 'normal']],
  'plays peekaboo': [[0, null, -18, 40, 'blink', 'slow'], [1800, null, 12, 0, 'happy', 'fast'], [2600, null, 6, 0, null, 'normal']],
  'hums to itself': [[0, -12, 0, 10, 'content', 'slow'], [900, 12, 2, 10, null, 'slow'], [1800, -12, 0, 10, null, 'slow'], [2700, 12, 2, 10, null, 'slow'], [3600, 0, 0, 10, null, 'slow']],
  'flicks its ears': [[0, null, 6, 0, 'happy', 'fast'], [150, null, null, 25, null, 'fast'], [300, null, null, 0, null, 'fast'], [450, null, null, 25, null, 'fast'], [600, null, null, 0, null, 'fast'], [900, null, null, 25, null, 'fast'], [1050, null, null, 0, null, 'fast']],
  'looks for someone': [[0, -60, 6, 0, 'listening', 'slow'], [2200, 60, 6, 0, null, 'slow'], [5600, 0, 2, 0, 'curious', 'normal']],
  'stretches': [[0, null, 18, 45, 'blink', 'slow'], [1500, null, -4, 0, 'content', 'normal'], [1800, null, 4, 0, null, 'fast'], [1950, null, -4, 0, null, 'fast'], [2100, null, 2, 0, null, 'fast']],
};
const SHOW_S = KEYS[KEYS.length - 1][0];
const SERVOS = ['ears', 'tilt', 'pan'];                         // also the power-on attach order
const REACTIONS = new Set(['startled', 'happy', 'curious']);   // what counts toward tired

export function createKao({ seed = 7, pose = { pan: 0, tilt: -10, ears: 30 } } = {}) {
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const between = ([a, b]) => a + (b - a) * rnd();
  const clamp = (k, v) => Math.max(CFG.limits[k][0], Math.min(CFG.limits[k][1], Math.round(v)));

  const sv = {};
  for (const k of SERVOS) sv[k] = { pos: pose[k], target: pose[k], speed: CFG.speed.normal, acc: 0, attached: false, moving: false };
  let ms = 0, state = 'boot', since = 0, steps = [], restAfter = false, lastAttach = -1e9;
  let face = 'idle', faceSince = 0, override = null, bright = 1, brightTarget = 1, power = true, show = null;
  let lastBig = { ms: -1e9, k: null }, lastMoveEnd = -1e9, wasMoving = false;
  let clock = null, lastInput = 0, lastPat = 0, prevPat = false, steadySince = null, steadyOff = null, patOff = null;
  let reactions = [], settings = { ...CFG.settings }, event = null;

  const setT = (k, deg, sp = 'normal') => {
    const v = sv[k];
    if (!v.attached) { v.target = v.pos; v.attached = true; }   // attaching makes a servo jump to its command: command where it is
    v.target = clamp(k, deg);
    v.speed = sp === 'fast' ? CFG.maxSpeed[k] : Math.min(CFG.speed[sp], CFG.maxSpeed[k]);
  };
  const detachAll = () => { for (const k of SERVOS) sv[k].attached = false; };
  const anyPending = () => SERVOS.some((k) => sv[k].attached && (sv[k].moving || sv[k].pos !== sv[k].target));
  const showFace = (f) => { if (f !== face) { face = f; faceSince = ms; } };
  const react = () => {
    reactions = reactions.filter((t) => ms - t < CFG.tiredWindowMs).concat(ms);
    return reactions.length >= CFG.tiredReactions;
  };

  // each behavior: face, then steps {at ms, pan/tilt/ears, sp} relative to entering it
  function enter(name) {
    state = name; since = ms; steps = []; restAfter = false; override = null; playUntil = 0;
    const p = sv.pan.pos;
    const away = (d) => (Math.abs(p + d) > CFG.limits.pan[1] - 5 ? p - d : p + d);
    switch (name) {
      case 'idle': showFace('idle'); nextPlay = ms + between(CFG.playMs); steps = [{ at: 0, pan: between(CFG.home.pan), tilt: between(CFG.home.tilt), ears: 0, sp: 'slow' }]; idleNext(true); break;
      case 'startled': showFace('startled'); steps = [{ at: 0, tilt: 9, ears: 18, sp: 'fast' }, { at: 200, ears: 0, sp: 'fast' }]; break;   // flinch in place: it can't know where
      case 'listening': showFace('listening'); listenEnd = search(rnd() < 0.5 ? 2 : 3); break;
      case 'curious': { showFace('listening'); const end = search(2); steps.push({ at: end, tilt: 14, ears: 0, face: 'curious', sp: 'normal' }); break; }
      case 'happy': showFace('happy'); steps = [[0, -8, 10], [250, 6, 0], [500, -8, 10], [750, 6, 0], [1050, 2, 8], [1200, 2, 0]].map(([at, tilt, ears]) => ({ at, tilt, ears, sp: 'fast' })); break;
      case 'content': showFace('content'); steps = [{ at: 0, pan: away(8), tilt: 0, ears: CFG.ears.content, sp: 'slow' }]; break;
      case 'sad': showFace('sad'); steps = [{ at: 0, pan: p - 6, tilt: -18, ears: CFG.ears.sad, sp: 'slow' }]; break;
      case 'lonely': showFace('lonely'); nextPlay = ms + between(CFG.playMs); steps = [{ at: 0, tilt: -10, ears: CFG.ears.lonely, sp: 'slow' }]; break;
      case 'tired': showFace('tired'); reactions = []; restAfter = true; steps = [{ at: 0, tilt: -12, ears: CFG.ears.tired, sp: 'slow' }]; break;
      case 'sleepy': case 'nap': showFace('sleepy'); restAfter = true; brightTarget = CFG.nightBright; steps = [{ at: 0, pan: 0, tilt: -14, ears: CFG.ears.sleepy, sp: 'slow' }]; break;
      case 'wake': showFace('happy'); brightTarget = 1; lastInput = lastPat = clock; steps = [{ at: 0, tilt: 4, ears: 0, sp: 'normal' }]; break;
      case 'hello': showFace('hello'); brightTarget = 1; steps = [[0, null, 4], [300, 12], [600, -12], [900, 10], [1200, 0, 0]].map(([at, pan, tilt]) => ({ at, pan: pan ?? undefined, tilt, ears: 0, sp: 'normal' })); break;
      case 'boot': detachAll(); lastAttach = -1e9; showFace('idle'); bright = 0; brightTarget = 1; break;
      case 'off': detachAll(); show = null; showFace('idle'); bright = brightTarget = 0; break;
      case 'manual': showFace('idle'); break;
    }
    if (REACTIONS.has(name) && react()) enter('tired');
  }
  // look for a sound: one microphone can't tell direction, so glance from side to side, an ear twitch at each stop.
  // Steps from now; returns when the last stop ends (ms after entering the state).
  function search(n) {
    let at = 0, pan = sv.pan.pos, side = rnd() < 0.5 ? -1 : 1;
    for (let i = 0; i < n; i++, side = -side) {
      const next = side * between(CFG.searchPan), arrive = at + (Math.abs(next - pan) / CFG.speed.normal) * 1000;
      steps.push({ at, pan: next, tilt: between(CFG.searchTilt), sp: 'normal' }, { at: arrive + 100, ears: 12, sp: 'fast' }, { at: arrive + 250, ears: 0, sp: 'fast' });
      at = arrive + between(CFG.searchPauseMs);
      pan = next;
    }
    return at;
  }
  let nextLook = 0, nextBlink = 0, nextPlay = 0, playUntil = 0, listenEnd = 0;
  function idleNext(first) {
    if (first || ms >= nextLook) {
      if (!first) {
        steps.push({ at: ms - since, pan: between(CFG.lookPan), tilt: between(CFG.lookTilt), sp: 'slow' });
        if (rnd() < 0.25) steps.push({ at: ms - since + 300, ears: 8, sp: 'fast' }, { at: ms - since + 450, ears: 0, sp: 'fast' });
      }
      nextLook = ms + between(CFG.lookMs);
    }
    if (first) nextBlink = ms + between(CFG.blinkMs);
  }
  // one random play routine, then back to the state's own pose and face (idle or lonely)
  function play() {
    const names = Object.keys(PLAYS), name = names[Math.floor(rnd() * names.length)], m = rnd() < 0.5 ? -1 : 1, t0 = ms - since;
    const keys = PLAYS[name], end = keys[keys.length - 1][0] + 600;
    for (const [at, pan, tilt, ears, f, sp] of keys) steps.push({ at: t0 + at, pan: pan === null ? undefined : pan * m, tilt: tilt ?? undefined, ears: ears ?? undefined, face: f ?? undefined, sp });
    steps.push({ at: t0 + end, tilt: state === 'lonely' ? -10 : 0, ears: CFG.ears[state], face: state, sp: 'slow' });
    playUntil = ms + end; nextPlay = playUntil + between(CFG.playMs);
    event = `Kao ${name}`;
  }

  function showcase() {
    const t = ((ms - show) / 1000) % SHOW_S;
    let i = 0;
    while (KEYS[i + 1][0] <= t) i++;
    const a = KEYS[i], b = KEYS[i + 1], u = (t - a[0]) / (b[0] - a[0]);
    const lerp = (j) => a[j] + (b[j] - a[j]) * u;
    setT('pan', lerp(1), 'fast'); setT('tilt', lerp(2), 'fast'); setT('ears', lerp(3), 'fast');
    brightTarget = bright = lerp(5);
    let f = null;
    for (let j = i; j >= 0 && !f; j--) f = KEYS[j][4];
    if (f !== face) { showFace(f); if (REACTIONS.has(f) && react()) { show = null; enter('tired'); } }
  }

  function stepServos(dt) {
    for (const k of SERVOS) {
      const v = sv[k];
      if (!v.attached || v.pos === v.target) { v.moving = false; v.acc = 0; continue; }
      if (!v.moving && Math.abs(v.target - v.pos) > CFG.bigDeg) {
        if (ms - lastBig.ms < CFG.staggerMs && lastBig.k !== k) continue;   // wait: another big move just started
        lastBig = { ms, k };
      }
      v.moving = true;
      v.acc += dt;
      const stepMs = 1000 / v.speed, dir = Math.sign(v.target - v.pos);
      while (v.acc >= stepMs && v.pos !== v.target) { v.pos += dir; v.acc -= stepMs; }   // 1° steps, like servo.write()
    }
    const moving = anyPending();
    if (wasMoving && !moving) lastMoveEnd = ms;
    wasMoving = moving;
  }

  const isNight = (m) => {
    const { nightStart: a, nightEnd: b } = settings, d = ((m % 1440) + 1440) % 1440;
    return a > b ? d >= a || d < b : d >= a && d < b;
  };

  function tick(dt, input = {}) {
    ms += dt;
    event = null;
    const inp = { pat: false, loud: false, steady: false, showcase: false, power: false, ...input };
    if (inp.settings) settings = { ...settings, ...inp.settings };
    const c = inp.clockMin ?? clock ?? 0;
    if (clock === null || c < clock) { lastInput = Math.min(lastInput, c); lastPat = Math.min(lastPat, c); if (clock === null) lastInput = lastPat = c; }
    clock = c;

    if (inp.power) { if (power) { power = false; enter('off'); } else { power = true; enter('boot'); } }
    const patEdge = inp.pat && !prevPat;
    prevPat = inp.pat;
    if (inp.pat || inp.loud || inp.steady || inp.settings) lastInput = clock;
    if (inp.pat) lastPat = clock;
    steadySince = inp.steady ? steadySince ?? ms : null;
    const micMuted = anyPending() || ms - lastMoveEnd < CFG.micMuteAfterMs;
    let loud = inp.loud && CFG.loudLevel >= settings.threshold;
    if (loud && micMuted && power && state !== 'boot') { loud = false; event = 'Loud sound ignored: microphone muted while servos move'; }
    const steady = steadySince !== null && ms - steadySince >= CFG.steadyMs && CFG.steadyLevel >= settings.threshold / 2;

    if (power && state !== 'boot') {
      if (inp.showcase) {
        if (show !== null) { show = null; enter('idle'); }
        else if (state !== 'sleepy' && state !== 'tired') { show = ms; state = 'showcase'; }
      }
      if (show !== null && (patEdge || loud)) { show = null; enter('idle'); }
      if (state === 'manual' && (patEdge || loud)) enter('idle');
      const night = isNight(clock);
      if (night && state !== 'sleepy' && state !== 'manual') { show = null; enter('sleepy'); }
      else if (!night && state === 'sleepy') enter('wake');
    }

    const age = ms - since;
    if (!power) { /* off: nothing */ }
    else if (state === 'boot') {
      const next = SERVOS.find((k) => !sv[k].attached);
      if (next && ms - lastAttach >= CFG.attachGapMs) { setT(next, 0, 'fast'); lastAttach = ms; }
      if (!next && !anyPending()) enter('hello');
    } else if (state === 'showcase') showcase();
    else if (state === 'manual') { /* servos go where setTarget sent them */ }
    else if (state === 'sleepy') {
      if (patEdge || loud) { setT('ears', CFG.ears.sleepy - 10, 'fast'); steps.push({ at: age + 200, ears: CFG.ears.sleepy, sp: 'fast' }); restAfter = true; }
    } else if (state === 'nap') {
      if (patEdge || loud || steady) { enter('wake'); if (loud) showFace('startled'); }   // someone's back: happy (startled if loud), then hello
    } else if (state === 'tired') {
      if (patEdge) override = { f: 'happy', until: ms + CFG.faceOnlyMs };
      else if (loud) override = { f: 'startled', until: ms + CFG.faceOnlyMs };
      if (age >= CFG.tiredRestMs) enter('idle');
    } else {
      if (loud) enter('startled');
      else if (patEdge && state !== 'happy' && state !== 'content') enter('happy');   // more pats: same petting session, no new nod, no new reaction
      else if (steady && (state === 'idle' || state === 'listening' || state === 'lonely')) enter('curious');
      else {
        const quiet = clock - lastInput, unpatted = clock - lastPat;
        if (state === 'startled' && age >= CFG.startledMs) enter('listening');
        else if ((state === 'listening' && age >= listenEnd) || (state === 'hello' && age >= CFG.helloMs)) enter('idle');
        else if (state === 'wake' && age >= CFG.wakeMs) enter('hello');
        else if (state === 'happy' && inp.pat && age >= CFG.contentAfterMs) enter('content');
        else if (state === 'happy' && !inp.pat && age >= CFG.happyMs) enter('idle');
        else if (state === 'content') { patOff = inp.pat ? null : patOff ?? ms; if (patOff !== null && ms - patOff >= CFG.contentLingerMs) { patOff = null; enter('idle'); } }
        else if (state === 'curious') { steadyOff = inp.steady ? null : steadyOff ?? ms; if (steadyOff !== null && ms - steadyOff >= CFG.curiousLingerMs) { steadyOff = null; enter('idle'); } }
        else if ((state === 'idle' || state === 'lonely' || state === 'sad') && quiet >= CFG.lonelyMin + CFG.napMin) enter('nap');   // nobody around: nap, never sad
        else if ((state === 'idle' || state === 'lonely') && unpatted >= CFG.sadMin) enter('sad');
        else if (state === 'idle' && quiet >= CFG.lonelyMin) enter('lonely');
        else if ((state === 'idle' || state === 'lonely') && ms >= nextPlay) play();
        else if (state === 'idle' && ms >= playUntil) {   // while playing: no looks, no blinks
          idleNext(false);
          if (ms >= nextBlink) { showFace('blink'); nextBlink = ms + CFG.blinkLenMs + between(CFG.blinkMs); }
          else if (face === 'blink' && ms - faceSince >= CFG.blinkLenMs) showFace('idle');
        }
      }
    }

    while (steps.length && ms - since >= steps[0].at) {
      const st = steps.shift();
      for (const k of SERVOS) if (st[k] !== undefined) setT(k, st[k], st.sp);
      if (st.face) showFace(st.face);
    }
    stepServos(dt);
    if (restAfter && !steps.length && !anyPending() && SERVOS.some((k) => sv[k].attached)) detachAll();   // servos rest

    const rate = dt / (brightTarget < bright ? CFG.dimMs : CFG.brightenMs);
    bright = brightTarget < bright ? Math.max(brightTarget, bright - rate) : Math.min(brightTarget, bright + rate);
    if (override && ms >= override.until) override = null;
    const f = override ? override.f : face;
    return {
      ms, state, showcase: show !== null, power, event,
      faceKey: f, face: FACES[f], faceMs: override ? ms - (override.until - CFG.faceOnlyMs) : ms - faceSince,
      bright: power ? bright * settings.bright : 0, settings: { ...settings },
      servo: { pan: sv.pan.pos, tilt: sv.tilt.pos, ears: sv.ears.pos },
      target: { pan: sv.pan.target, tilt: sv.tilt.target, ears: sv.ears.target },
      attached: { pan: sv.pan.attached, tilt: sv.tilt.attached, ears: sv.ears.attached },
      moving: { pan: sv.pan.moving, tilt: sv.tilt.moving, ears: sv.ears.moving },
      anyMoving: anyPending(), micMuted: anyPending() || ms - lastMoveEnd < CFG.micMuteAfterMs,
      night: isNight(clock), quietMin: clock - lastInput, unpattedMin: clock - lastPat,
    };
  }

  // bench test, like the servo calibration tool: drive one servo directly; any pat or loud sound resumes
  function setTarget(k, deg, sp = 'normal') { if (state !== 'manual') { show = null; enter('manual'); } setT(k, deg, sp); }
  return { tick, setTarget, resume: () => enter('idle') };
}
