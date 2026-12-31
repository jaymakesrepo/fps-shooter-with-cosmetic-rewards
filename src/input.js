// Keyboard and mouse, touch, and gamepad, all turned into the same few wishes.
import { clamp, hyp, sat } from './util.js';

const HOLD = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyC: 'crouch', KeyX: 'crouch', Space: 'jump' };
const TAP = { Space: 'jump', KeyR: 'reload', KeyE: 'act', KeyF: 'heal', KeyG: 'charge', KeyQ: 'wall', KeyV: 'knife', KeyT: 'inspect', KeyM: 'map', Tab: 'map', KeyZ: 'point', KeyB: 'emote', KeyN: 'view', Digit1: 's1', Digit2: 's2', Digit3: 's3', Digit4: 's0', Digit5: 's4', Digit6: 's5', Digit7: 's6', Digit8: 's7', Digit9: 's8', Digit0: 's9', KeyP: 'pause', Escape: 'pause' };
const PAD = ['jump', null, 'padx', 'next', 'charge', 'wall', null, null, 'map', 'pause', null, 'knife', 'heal', 'emote', 'padl', 'view'];

export class Input {
  constructor(root, hud) {
    this.root = root; this.padEl = hud; this.live = false; this.keys = new Set(); this.taps = []; this.lx = 0; this.ly = 0; this.m = [false, false, false]; this.press = false; this.locked = false; this.free = false; this.kind = 'mouse';
    this.stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 }; this.look = { id: null, x: 0, y: 0 }; this.t = { fire: false, ads: false, crouch: false, jump: false }; this.gp = { x: 0, y: 0, lx: 0, ly: 0, fire: false, ads: false, sprint: false, crouch: false, jump: false }; this.was = []; this.edge = 0; this.onpause = () => {}; this.onkind = () => {};
    const on = (el, ev, f, o) => el.addEventListener(ev, f, o);
    on(window, 'keydown', (e) => {
      if (!this.live || e.metaKey || e.ctrlKey || e.altKey) return; const h = HOLD[e.code], t = TAP[e.code]; if (h || t) e.preventDefault(); if (h) this.keys.add(h); if (t && !e.repeat) this.taps.push(t); this.#mode('mouse');
    });
    on(window, 'keyup', (e) => { const h = HOLD[e.code]; if (h) this.keys.delete(h); });
    on(window, 'blur', () => { this.clear(); if (this.live) this.onpause(); });
    on(document, 'visibilitychange', () => { if (document.hidden && this.live) this.onpause(); });
    on(root, 'contextmenu', (e) => e.preventDefault());
    on(document, 'pointerlockchange', () => { const l = document.pointerLockElement === root; if (this.locked && !l && this.live) this.onpause(); this.locked = l; if (l) this.free = false; });
    on(document, 'pointerlockerror', () => { this.free = true; });
    on(root, 'mousedown', (e) => { if (!this.live) return; e.preventDefault(); this.#mode('mouse'); this.m[e.button] = true; if (e.button === 0) this.press = true; if (e.button === 1) this.taps.push('point'); if (!this.locked) this.lock(); });
    on(window, 'mouseup', (e) => { this.m[e.button] = false; });
    on(window, 'mousemove', (e) => {
      if (!this.live || this.kind === 'touch') return; if (this.locked || this.free) { const k = 0.0021; if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) { this.lx += e.movementX * k; this.ly += e.movementY * k; } }
      const w = innerWidth, b = Math.min(70, w * 0.08); this.edge = this.free && !this.locked ? (e.clientX < b ? -(1 - e.clientX / b) : e.clientX > w - b ? 1 - (w - e.clientX) / b : 0) : 0;
    });
    on(root, 'wheel', (e) => { if (!this.live) return; e.preventDefault(); const now = performance.now(); if (now - (this.wt || 0) < 90) return; this.wt = now; this.taps.push(e.deltaY > 0 ? 'next' : 'prev'); }, { passive: false });
    this.#touch(root, hud);
    // Whichever you press the menus with is what you are about to play with.
    on(window, 'pointerdown', (e) => { if (!this.live) this.#mode(e.pointerType === 'touch' ? 'touch' : 'mouse'); }, true);
  }
  #mode(k) { if (k !== this.kind) { this.kind = k; this.onkind(k); } }
  // Ask for the mouse. Only ever called from a click or key press; some places refuse.
  lock() {
    if (this.kind === 'touch' || this.locked) return; const el = this.root; if (!el.requestPointerLock) { this.free = true; return; }
    const plain = () => { try { const p = el.requestPointerLock(); p?.catch?.(() => { this.free = true; }); } catch { this.free = true; } };
    try { const p = el.requestPointerLock({ unadjustedMovement: true }); if (p?.catch) p.catch((e) => (e?.name === 'NotSupportedError' ? plain() : (this.free = true))); } catch { plain(); }
  }
  unlock() { this.edge = 0; if (document.pointerLockElement) { this.locked = false; document.exitPointerLock(); } }   // not locked from now on, though the browser takes a moment to say so: by then you may have gone on playing
  clear() { this.keys.clear(); this.m = [false, false, false]; this.press = false; this.taps.length = 0; this.lx = this.ly = 0; this.edge = 0; Object.assign(this.t, { fire: false, ads: false, crouch: false, jump: false }); this.stick.x = this.stick.y = 0; this.stick.id = this.look.id = null; this.#knob(); }

  // ---- thumbs ---------------------------------------------------------------------
  #knob() { const s = this.stick, el = this.knobEl || (this.knobEl = this.padEl.querySelector('.stick')); el.style.setProperty('--x', s.x.toFixed(3)); el.style.setProperty('--y', (-s.y).toFixed(3)); el.classList.toggle('on', s.id !== null); if (s.id !== null) { el.style.left = `${s.ox}px`; el.style.top = `${s.oy}px`; } else el.style.left = el.style.top = ''; }
  #touch(root, hud) {
    const down = (e) => {
      if (e.pointerType !== 'touch' || !this.live) return; e.preventDefault(); this.#mode('touch'); const b = e.target.closest?.('[data-act]');
      if (b) { const a = b.dataset.act; b.classList.add('on'); b.setPointerCapture?.(e.pointerId); if (a in this.t) { if (a === 'ads') this.t.ads = !this.t.ads; else this.t[a] = true; if (a === 'fire') this.press = true; if (a === 'jump') this.taps.push('jump'); } else this.taps.push(a); if (a === 'fire' || a === 'ads') this.look.id === null && Object.assign(this.look, { id: e.pointerId, x: e.clientX, y: e.clientY }); const up = (q) => { if (q.pointerId !== e.pointerId) return; b.classList.toggle('on', a === 'ads' && this.t.ads); if (a in this.t && a !== 'ads') this.t[a] = false; if (this.look.id === e.pointerId) this.look.id = null; b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); return; }
      if (e.clientX < innerWidth * 0.44 && this.stick.id === null) { Object.assign(this.stick, { id: e.pointerId, ox: clamp(e.clientX, 62, innerWidth), oy: clamp(e.clientY, 62, innerHeight - 62), x: 0, y: 0 }); this.#knob(); } else if (this.look.id === null) Object.assign(this.look, { id: e.pointerId, x: e.clientX, y: e.clientY });
    };
    for (const el of [root, hud]) el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch') return; const s = this.stick, l = this.look;
      if (e.pointerId === s.id) { const R = 52; let x = (e.clientX - s.ox) / R, y = (s.oy - e.clientY) / R; const d = hyp(x, y); if (d > 1) { x /= d; y /= d; } s.x = x; s.y = y; s.far = d; this.#knob(); }
      if (e.pointerId === l.id) { const dx = e.clientX - l.x, dy = e.clientY - l.y, sp = Math.min(1.9, 0.9 + hyp(dx, dy) * 0.045); this.lx += dx * 0.0052 * sp; this.ly += dy * 0.0044 * sp; l.x = e.clientX; l.y = e.clientY; }
    });
    const up = (e) => { if (e.pointerId === this.stick.id) { this.stick.id = null; this.stick.x = this.stick.y = this.stick.far = 0; this.#knob(); } if (e.pointerId === this.look.id) this.look.id = null; }; window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }

  // ---- gamepad ----------------------------------------------------------------------
  #pads(dt) {
    let p = null; try { for (const q of navigator.getGamepads?.() || []) if (q?.connected && q.axes.length >= 4) { p = q; break; } } catch { return; } const g = this.gp; if (!p) { g.x = g.y = 0; g.fire = g.ads = g.sprint = g.crouch = g.jump = false; return; }
    const dz = (x, y, d) => { const l = hyp(x, y), k = l < d ? 0 : sat((l - d) / (1 - d)) / l; return [x * k, y * k]; }, [mx, my] = dz(p.axes[0], p.axes[1], 0.16), [lx, ly] = dz(p.axes[2], p.axes[3], 0.12), b = (i) => (p.buttons[i]?.value || 0) > 0.4; g.x = mx; g.y = -my; const c = (v) => v * Math.abs(v) ** 0.7; this.lx += c(lx) * dt * 3.5; this.ly += c(ly) * dt * 2.3;
    const f = b(7); if (f && !g.fire) this.press = true; g.fire = f; g.ads = b(6); if (b(10)) g.sprint = true; if (hyp(mx, my) < 0.3) g.sprint = false; g.crouch = b(1); g.jump = b(0); PAD.forEach((a, i) => { const d = b(i); if (d && !this.was[i] && a) this.taps.push(a); this.was[i] = d; }); if (f || hyp(mx, my) > 0.2 || hyp(lx, ly) > 0.2) this.#mode('pad');
  }

  // The same pad read as a way round the menus, one nudge at a time.
  nudge(dt) {
    let p = null; try { for (const q of navigator.getGamepads?.() || []) if (q?.connected && q.axes.length >= 2) { p = q; break; } } catch { return null; } if (!p) return null;
    const b = (i) => (p.buttons[i]?.value || 0) > 0.4, ax = (i) => (Math.abs(p.axes[i]) > 0.6 ? Math.sign(p.axes[i]) : 0), x = b(14) ? -1 : b(15) ? 1 : ax(0), y = b(12) ? -1 : b(13) ? 1 : ax(1), k = `${x} ${y}`, o = { x: 0, y: 0, ok: b(0) && !this.was[0], back: b(1) && !this.was[1], start: b(9) && !this.was[9] };
    if (k !== this.nk) { this.nk = k; this.nt = 0.42; o.x = x; o.y = y; } else if ((x || y) && (this.nt -= dt) < 0) { this.nt = 0.13; o.x = x; o.y = y; }
    for (let i = 0; i < 17; i++) this.was[i] = b(i); if (o.x || o.y || o.ok || o.back || o.start) { this.#mode('pad'); return o; } return null;
  }

  // Everything wanted this frame. Look comes back in radians before sensitivity.
  poll(dt) {
    this.#pads(dt); const k = this.keys, g = this.gp, s = this.stick; let x = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0) + s.x + g.x, y = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0) + s.y + g.y; const d = hyp(x, y); if (d > 1) { x /= d; y /= d; } if (this.edge) this.lx += this.edge * Math.abs(this.edge) * dt * 2.6;
    const o = { x, y, lx: this.lx, ly: this.ly, fire: this.m[0] || this.t.fire || g.fire, press: this.press, ads: this.m[2] || this.t.ads || g.ads, sprint: k.has('sprint') || g.sprint || (s.far || 0) > 0.96, crouch: k.has('crouch') || this.t.crouch || g.crouch, jump: k.has('jump') || this.t.jump || g.jump, taps: this.taps.splice(0) }; this.lx = this.ly = 0; this.press = false; return o;
  }
}
