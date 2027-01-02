// 아이패드 화면 버튼 + 게임패드(컨트롤러) → 게임에는 「키보드 · 마우스를 누른 것」으로 보내 줌.
// 게임 코드는 그대로이고, 게임은 padState(화면 종류, 손 x, 손 y) 로 상태만 알려 줌 (WebPad.cs).
(function () {
  var TITLE = 0, PLAY = 1, TALK = 2, MAP = 3, WINDOW = 4, FLY = 5;
  var stage = document.getElementById('stage'), canvas = document.getElementById('unity-canvas'), pad = document.getElementById('pad');
  var mode = TITLE, hand = { x: 0.5, y: 0.5 }, U = 1;

  // ---------- 화면 크기: PC 와 같은 16:9 로 가운데 ----------
  function fit() {
    var w = window.innerWidth, h = window.innerHeight, W = Math.min(w, h * 16 / 9), H = W * 9 / 16;
    stage.style.width = W + 'px'; stage.style.height = H + 'px';
    stage.style.left = (w - W) / 2 + 'px'; stage.style.top = (h - H) / 2 + 'px';
    U = H / 540; stage.style.setProperty('--u', U + 'px');
  }
  window.addEventListener('resize', fit); fit();

  // ---------- 소리: 사파리는 손으로 한 번 눌러야 소리가 켜짐 ----------
  var ctxs = [], AC = window.AudioContext || window.webkitAudioContext;
  if (AC) {
    var Wrapped = function (o) { var c = o ? new AC(o) : new AC(); ctxs.push(c); return c; };
    Wrapped.prototype = AC.prototype;
    window.AudioContext = window.webkitAudioContext = Wrapped;
  }
  function wake() { ctxs.forEach(function (c) { if (c.state !== 'running' && c.state !== 'closed') c.resume(); }); }
  ['touchend', 'pointerup', 'keydown'].forEach(function (n) { window.addEventListener(n, wake, true); });

  // ---------- 키보드 흉내 (여러 곳에서 같은 키를 눌러도 안 꼬이게 누른 수를 셈) ----------
  var CODE = { KeyA: 65, KeyD: 68, KeyS: 83, KeyW: 87, KeyQ: 81, KeyE: 69, KeyT: 84, KeyF: 70, KeyC: 67, KeyR: 82, KeyX: 88, Space: 32, ShiftLeft: 16, Tab: 9, Escape: 27, Digit1: 49, Digit2: 50, Digit3: 51, KeyI: 73, KeyG: 71, KeyV: 86, KeyB: 66 };
  var held = {};
  function key(code, down) {
    var n = held[code] || 0, m = Math.max(0, n + (down ? 1 : -1));
    held[code] = m;
    if ((n > 0) === (m > 0)) return;
    var k = code === 'Space' ? ' ' : code === 'ShiftLeft' ? 'Shift' : code.replace(/^Key|^Digit/, '').toLowerCase();
    if (code === 'Tab' || code === 'Escape') k = code;
    var e = new KeyboardEvent(m > 0 ? 'keydown' : 'keyup', { code: code, key: k, keyCode: CODE[code], which: CODE[code], bubbles: true, cancelable: true });
    canvas.dispatchEvent(e);
  }
  function tapKey(code) { key(code, true); setTimeout(function () { key(code, false); }, 80); }

  // ---------- 마우스 흉내 ----------
  var mouse = { x: 0, y: 0, b: 0 };
  function send(type, button) {
    canvas.dispatchEvent(new MouseEvent(type, { clientX: mouse.x, clientY: mouse.y, screenX: mouse.x, screenY: mouse.y, button: button, buttons: mouse.b, bubbles: true, cancelable: true, view: window }));
  }
  function moveTo(x, y) { if (Math.abs(x - mouse.x) < 0.5 && Math.abs(y - mouse.y) < 0.5) return; mouse.x = x; mouse.y = y; send('mousemove', 0); }
  function press(button, down) {
    var bit = button === 2 ? 2 : 1; if (!!(mouse.b & bit) === down) return;
    mouse.b = down ? mouse.b | bit : mouse.b & ~bit; send(down ? 'mousedown' : 'mouseup', button);
  }

  // ---------- 버튼 만들기 (자리는 960 x 540 기준) ----------
  var parts = [];
  function add(cls, x, y, w, h, label, modes) {
    var d = document.createElement('div'); d.className = cls; if (label) d.textContent = label;
    d.style.left = 'calc(' + x + ' * var(--u))'; d.style.top = 'calc(' + y + ' * var(--u))';
    d.style.width = 'calc(' + w + ' * var(--u))'; d.style.height = 'calc(' + h + ' * var(--u))';
    pad.appendChild(d); parts.push({ el: d, modes: modes }); return d;
  }
  function onHold(el, down, up, move) {
    var id = null;
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); if (id !== null) return; id = e.pointerId; try { el.setPointerCapture(id); } catch (x) { } el.classList.add('on'); down(e); });
    if (move) el.addEventListener('pointermove', function (e) { if (e.pointerId === id) { e.stopPropagation(); move(e); } });
    var end = function (e) { if (e && e.pointerId !== id) return; if (id === null) return; id = null; el.classList.remove('on'); up(); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { el.addEventListener(n, end); });
    el.release = function () { end(null); };
  }
  // 누르는 동안 키를 누르고 있는 버튼. 아주 짧게 톡 쳐도 게임이 알아채게 80ms 는 누름
  function keyBtn(cls, x, y, w, h, label, code, modes) {
    var el = add(cls, x, y, w, h, label, modes), t = 0;
    onHold(el, function () { t = performance.now(); key(code, true); }, function () { setTimeout(function () { key(code, false); }, Math.max(0, 80 - (performance.now() - t))); });
    return el;
  }
  function round(cx, cy, r, label, code) { return keyBtn('btn', cx - r, cy - r, r * 2, r * 2, label, code, [PLAY]); }

  // 이동 조이스틱: 왼쪽 아래 넓은 자리 아무 데나 누르면 거기가 가운데
  var moveArea = add('zone area', 0, 190, 330, 274, '', [PLAY, MAP, FLY]);
  var moveStick = add('stick', 58, 292, 130, 130, '', [PLAY, MAP, FLY]); moveStick.style.pointerEvents = 'none';
  var moveKnob = moveStick.appendChild(document.createElement('i')), mv = { x: 0, y: 0 }, base = null;
  var dirs = { KeyA: false, KeyD: false, KeyS: false, KeyW: false }, padMv = { x: 0, y: 0 };
  function local(e) { var r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / U, y: (e.clientY - r.top) / U }; }
  function knob(k, x, y, r) { k.style.transform = 'translate(calc(' + x * r + ' * var(--u)), calc(' + y * r + ' * var(--u)))'; }
  function placeMove(x, y) { moveStick.style.left = 'calc(' + (x - 65) + ' * var(--u))'; moveStick.style.top = 'calc(' + (y - 65) + ' * var(--u))'; }
  onHold(moveArea, function (e) { base = local(e); placeMove(base.x, base.y); moveStick.classList.add('on'); },
    function () { base = null; mv.x = mv.y = 0; knob(moveKnob, 0, 0, 0); placeMove(123, 357); moveStick.classList.remove('on'); },
    function (e) { var p = local(e), dx = (p.x - base.x) / 48, dy = (p.y - base.y) / 48, l = Math.max(1, Math.hypot(dx, dy)); mv.x = dx / l; mv.y = dy / l; knob(moveKnob, mv.x, mv.y, 40); });

  // 공격 조이스틱: 누르면 쏘고, 끄는 쪽으로 조준
  var face = 1, aim = { x: 1, y: 0 }, firing = false, padFire = false, padAim = null;
  var fire = add('stick', 786, 286, 124, 124, '', [PLAY]), fireKnob = fire.appendChild(document.createElement('i')); fireKnob.textContent = '공격';
  var fbase = null;
  onHold(fire, function (e) { fbase = local(e); firing = true; },
    function () { firing = false; fbase = null; knob(fireKnob, 0, 0, 0); },
    function (e) {
      var p = local(e), dx = p.x - fbase.x, dy = p.y - fbase.y, l = Math.hypot(dx, dy);
      if (l < 10) return;
      aim.x = dx / l; aim.y = dy / l; var k = Math.min(1, l / 42); knob(fireKnob, aim.x * k, aim.y * k, 38);
    });

  round(726, 432, 40, '점프', 'Space');
  round(700, 345, 32, '대시', 'ShiftLeft');
  round(764, 258, 27, 'F', 'KeyF');
  round(700, 284, 25, '회복', 'KeyC');
  round(652, 452, 27, '여우불', 'KeyV'); round(646, 392, 25, '각성', 'KeyB');      // 싸우는 가운데를 안 가리게 아래로 모음
  var scopeOn = false, scope = add('btn', 846, 222, 50, 50, '조준', [PLAY]);
  scope.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); scopeOn = !scopeOn; scope.classList.toggle('on', scopeOn); });
  // 게임이 그려 둔 칸을 그대로 누르기: Q 폭격 · E 저격 · T 플래시 · 무기 1 2 3 · 탄 칸 = 재장전
  keyBtn('zone', 12, 466, 54, 56, '', 'KeyQ', [PLAY]); keyBtn('zone', 68, 466, 54, 56, '', 'KeyE', [PLAY]); keyBtn('zone', 124, 466, 54, 56, '', 'KeyT', [PLAY]); keyBtn('zone', 180, 466, 54, 56, '', 'KeyG', [PLAY]);
  for (var i = 0; i < 3; i++) keyBtn('zone', 800 + i * 44, 422, 44, 36, '', 'Digit' + (i + 1), [PLAY]);
  keyBtn('zone', 798, 458, 152, 62, '', 'KeyR', [PLAY]);
  keyBtn('box', 750, 484, 42, 28, '탄종', 'KeyX', [PLAY]);
  keyBtn('box', 640, 10, 62, 32, '지도', 'Tab', [PLAY]);
  keyBtn('box', 570, 10, 62, 32, '가방', 'KeyI', [PLAY]);
  keyBtn('box', 640, 10, 78, 32, '건너뛰기', 'Tab', [TALK]);
  keyBtn('box', 710, 10, 62, 32, '메뉴', 'Escape', [PLAY]);
  keyBtn('box', 880, 10, 62, 32, '닫기', 'Escape', [MAP]);
  keyBtn('box', 792, 10, 78, 32, '크게/전체', 'Space', [MAP]);

  // 탄막 싸움 (순호): 왼쪽 스틱 = 여덟 방향, 쏘기는 저절로, 저속은 눌러 켜고 끄기, 봄
  var slowOn = false, slowBtn = add('btn', 764, 372, 84, 84, '저속', [FLY]);
  function setSlow(on) { if (slowOn === on) return; slowOn = on; slowBtn.classList.toggle('on', on); key('ShiftLeft', on); }
  slowBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); setSlow(!slowOn); });
  keyBtn('btn', 862, 400, 84, 84, '봄', 'KeyX', [FLY]);
  keyBtn('box', 880, 10, 62, 32, '메뉴', 'Escape', [FLY]);

  function show() {
    parts.forEach(function (p) {
      var on = p.modes.indexOf(mode) >= 0;
      if (!on && p.el.release) p.el.release();
      p.el.style.display = on ? 'flex' : 'none';
    });
  }
  window.padState = function (m, x, y) {
    hand.x = x; hand.y = y;
    if (m === mode) return;
    mode = m; if (m !== FLY) setSlow(false); press(0, false); press(2, false); show();
  };
  show();

  // ---------- 버튼이 아닌 곳: 그 자리를 마우스로 누른 것 (메뉴 · 대사 넘기기 · 게임 중엔 거기로 쏘기) ----------
  var finger = null, downAt = 0;
  pad.addEventListener('pointerdown', function (e) {
    e.preventDefault(); if (finger !== null) return;
    finger = e.pointerId; try { pad.setPointerCapture(finger); } catch (x) { }
    downAt = performance.now(); moveTo(e.clientX, e.clientY); press(0, true); canvas.focus();
  });
  pad.addEventListener('pointermove', function (e) {
    if (e.target !== pad) return;
    if (e.pointerId === finger || (finger === null && e.pointerType === 'mouse' && mode !== PLAY)) moveTo(e.clientX, e.clientY);
  });
  function lift(e) {
    if (e.pointerId !== finger) return;
    setTimeout(function () { finger = null; if (!firing && !padFire) press(0, false); }, Math.max(0, 80 - (performance.now() - downAt)));
  }
  pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift);
  ['contextmenu', 'gesturestart', 'dblclick', 'touchmove'].forEach(function (n) { document.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false }); });
  window.addEventListener('blur', function () { parts.forEach(function (p) { if (p.el.release) p.el.release(); }); press(0, false); press(2, false); });

  // ---------- 게임패드 (블루투스 컨트롤러): 왼쪽 스틱 이동, 오른쪽 스틱 조준, RT 공격, A 점프, B/RB 대시 ... ----------
  var GP = { 0: 'Space', 1: 'ShiftLeft', 5: 'ShiftLeft', 2: 'KeyR', 3: 'KeyF', 11: 'KeyC', 4: 'KeyQ', 6: 'KeyE', 8: 'Tab', 9: 'Escape', 10: 'KeyT', 12: 'Digit1', 14: 'Digit2', 15: 'Digit3', 13: 'KeyX' }, gpOld = {};
  function gamepad() {
    var list = navigator.getGamepads ? navigator.getGamepads() : [], g = null;
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].connected) { g = list[i]; break; }
    padMv.x = padMv.y = 0; padAim = null; padFire = false;
    for (var b in GP) {
      var on = !!(g && g.buttons[b] && g.buttons[b].pressed);
      if (on !== !!gpOld[b]) { gpOld[b] = on; key(GP[b], on); }
    }
    if (!g) return;
    if (Math.hypot(g.axes[0], g.axes[1]) > 0.3) { padMv.x = g.axes[0]; padMv.y = g.axes[1]; }
    var l = Math.hypot(g.axes[2] || 0, g.axes[3] || 0); if (l > 0.35) padAim = { x: g.axes[2] / l, y: g.axes[3] / l };
    padFire = !!(g.buttons[7] && g.buttons[7].pressed);
  }

  // ---------- 매 프레임 ----------
  function setDir(code, on) { if (dirs[code] !== on) { dirs[code] = on; key(code, on); } }
  function frame() {
    requestAnimationFrame(frame);
    gamepad();
    var x = mv.x + padMv.x, y = mv.y + padMv.y, fly = mode === FLY, move = mode === PLAY || mode === MAP || fly, dead = fly ? 0.35 : 0.6;
    setDir('KeyA', move && x < -0.3); setDir('KeyD', move && x > 0.3);
    setDir('KeyS', move && y > dead); setDir('KeyW', (mode === MAP || fly) && y < -dead);   // 게임 중 W 는 점프라서 지도에서만
    if (fly) { if (finger === null) press(0, true); return; }
    if (mode !== PLAY) return;
    if (padAim) { aim.x = padAim.x; aim.y = padAim.y; }
    if (Math.abs(x) > 0.3) face = x < 0 ? -1 : 1;
    if (finger === null) {
      if (!firing && !padFire && !padAim) { aim.x = face; aim.y = 0; }
      var r = stage.getBoundingClientRect(), hx = r.left + hand.x * r.width, hy = r.top + hand.y * r.height, d = 170 * U;
      moveTo(Math.min(r.right - 2, Math.max(r.left + 2, hx + aim.x * d)), Math.min(r.bottom - 2, Math.max(r.top + 2, hy + aim.y * d)));
      press(0, firing || padFire);
    }
    press(2, scopeOn);
  }
  requestAnimationFrame(frame);
})();
