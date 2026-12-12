// node engine.test.mjs — checks the behavior engine against Kao's design rules
import assert from 'node:assert/strict';
import { CFG, FACES, KEYS, createKao } from './engine.js';

const T = CFG.tickMs;
const day = (h, m = 0) => h * 60 + m;                       // clock in minutes
function run(k, ms, input = {}, each) {
  let o;
  for (let t = 0; t < ms; t += T) { o = k.tick(T, { clockMin: day(12), ...input }); each?.(o); input = { ...input, pat: input.pat, loud: false, showcase: false, power: false }; }
  return o;
}
const booted = (opts) => { const k = createKao({ seed: 1, ...opts }); run(k, 4000); return k; };
function until(k, pred, max = 20000, input = {}) {
  for (let t = 0; t < max; t += T) { const o = k.tick(T, { clockMin: day(12), ...input }); if (pred(o)) return o; }
  throw new Error('condition never met');
}
const inLimits = (o) => ['pan', 'tilt', 'ears'].forEach((s) => assert.ok(o.servo[s] >= CFG.limits[s][0] && o.servo[s] <= CFG.limits[s][1], `${s} ${o.servo[s]}`));
const tests = {
  'faces in KEYS exist'() {
    for (const [, , , , f] of KEYS) if (f) assert.ok(FACES[f], f);
    assert.equal(FACES.startled, '(◎ω◎)!');
  },
  'boot attaches ears, tilt, pan 300 ms apart, then hello'() {
    const k = createKao({ seed: 1 }), seen = [];
    let hello = false;
    run(k, 2500, {}, (o) => { for (const s of ['ears', 'tilt', 'pan']) if (o.attached[s] && !seen.some(([x]) => x === s)) seen.push([s, o.ms]); if (o.state === 'hello') hello = true; });
    const order = seen.map(([s]) => s), at = seen.map(([, t]) => t);
    assert.deepEqual(order, ['ears', 'tilt', 'pan']);
    assert.ok(at[1] - at[0] >= 300 && at[2] - at[1] >= 300, at.join());
    assert.ok(hello);
  },
  'servo targets are clamped'() {
    const k = booted();
    k.setTarget('pan', 200, 'fast'); k.setTarget('tilt', -50, 'fast'); k.setTarget('ears', 90, 'fast');
    const o = run(k, 2000);
    assert.deepEqual([o.servo.pan, o.servo.tilt, o.servo.ears], [90, -20, 55]);
  },
  'two big moves never start in the same instant'() {
    const k = booted(), first = {};
    const o = until(k, (q) => !q.anyMoving);
    k.setTarget('pan', o.servo.pan > 0 ? o.servo.pan - 60 : o.servo.pan + 60, 'fast'); k.setTarget('tilt', o.servo.tilt > 0 ? -18 : 18, 'fast');
    run(k, 600, {}, (o) => { for (const s of ['pan', 'tilt']) if (first[s] === undefined && o.moving[s]) first[s] = o.ms; });
    assert.ok(Math.abs(first.pan - first.tilt) >= CFG.staggerMs, JSON.stringify(first));
  },
  'microphone muted while moving and 200 ms after; loud sound ignored then'() {
    const k = booted();
    let o = run(k, 40, { pat: true });
    assert.equal(o.state, 'happy');
    assert.ok(o.micMuted);
    o = k.tick(T, { clockMin: day(12), loud: true });
    assert.notEqual(o.state, 'startled');
    let stop = null, pair = null, seen = false;
    run(k, 4000, {}, (q) => { if (pair) return; if (q.anyMoving) { seen = true; stop = null; } else if (seen && stop === null) stop = q.ms; else if (stop !== null && !q.micMuted) pair = [stop, q.ms]; });
    assert.ok(pair && pair[1] - pair[0] >= CFG.micMuteAfterMs && pair[1] - pair[0] <= CFG.micMuteAfterMs + T, String(pair));
    until(k, (q) => !q.micMuted);
    o = k.tick(T, { clockMin: day(12), loud: true });
    assert.equal(o.state, 'startled');
  },
  'pat gives happy, a long pat content, release goes back to idle'() {
    const k = booted();
    assert.equal(run(k, 100, { pat: true }).state, 'happy');
    assert.equal(run(k, 2500, { pat: true }).state, 'content');
    assert.equal(run(k, 100, { pat: true }).servo.ears, CFG.ears.content);
    assert.equal(run(k, 4000, { pat: false }).state, 'idle');
  },
  'night brings sleepy and a dim screen; morning startled, then hello'() {
    const k = booted();
    run(k, 200, { clockMin: day(22, 59) });
    let o = run(k, 100, { clockMin: day(23, 1) });
    assert.equal(o.state, 'sleepy');
    o = run(k, 15000, { clockMin: day(23, 30) });
    assert.ok(Math.abs(o.bright - CFG.nightBright) < 0.01, o.bright);
    assert.equal(o.servo.ears, CFG.ears.sleepy);
    assert.ok(!o.attached.pan, 'servos rest at night');
    o = run(k, 100, { clockMin: day(7, 1) + 1440 });
    assert.equal(o.faceKey, 'startled');
    o = run(k, 1500, { clockMin: day(7, 2) + 1440 });
    assert.equal(o.state, 'hello');
    assert.ok(run(k, 3000, { clockMin: day(7, 5) + 1440 }).bright > 0.99);
  },
  'clock dragged back across night start wakes it up'() {
    const k = booted();
    run(k, 2000, { clockMin: day(23, 30) });
    const o = run(k, 2500, { clockMin: day(21) });
    assert.ok(['startled', 'hello', 'idle'].includes(o.state), o.state);
  },
  'lonely after 30 min without input, sad after 2 h without a pat, a pat fixes both'() {
    const k = booted();
    let o = run(k, 200, { clockMin: day(12, 31) });
    assert.equal(o.state, 'lonely');
    o = run(k, 2000, { clockMin: day(14, 1) });
    assert.equal(o.state, 'sad');
    assert.equal(run(k, 2000, { clockMin: day(14, 1) }).servo.ears, 55);
    assert.equal(run(k, 60, { clockMin: day(14, 2), pat: true }).state, 'happy');
  },
  'spam: pats and loud sounds keep limits and end in tired'() {
    const k = booted();
    let tired = false;
    for (let i = 0; i < 60; i++) {
      run(k, 60, { pat: true }, inLimits);
      run(k, 200, { loud: i % 3 === 0 }, (o) => { inLimits(o); if (o.state === 'tired') tired = true; });
    }
    assert.ok(tired);
  },
  'tired: servos rest, then idle'() {
    const k = booted();
    for (let i = 0; i < CFG.tiredReactions; i++) { run(k, 60, { pat: true }); run(k, 300); }
    let o = run(k, 3000);
    assert.equal(o.state, 'tired');
    assert.ok(!o.attached.tilt);
    assert.equal(run(k, 200, { pat: true }).face, FACES.happy, 'pat while tired: the face only');
    o = run(k, CFG.tiredRestMs + 3000);
    assert.equal(o.state, 'idle');
  },
  'showcase plays KEYS and stops without snapping'() {
    const k = booted();
    k.tick(T, { clockMin: day(12), showcase: true });
    const faces = new Set();
    let o = run(k, 9000, {}, (q) => faces.add(q.faceKey));
    assert.ok(o.showcase && faces.has('startled') && faces.has('happy'), [...faces].join());
    const before = o.servo;
    o = k.tick(T, { clockMin: day(12), showcase: true });
    assert.equal(o.showcase, false);
    assert.equal(o.state, 'idle');
    for (const s of ['pan', 'tilt', 'ears']) assert.ok(Math.abs(o.servo[s] - before[s]) <= Math.ceil(CFG.maxSpeed[s] * T / 1000), s);
  },
  'power off detaches everything and blanks the screen'() {
    const k = booted();
    const o = run(k, 100, { power: true });
    assert.equal(o.state, 'off');
    assert.equal(o.bright, 0);
    assert.ok(!o.attached.pan && !o.attached.tilt && !o.attached.ears);
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n     ', e.message); }
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
