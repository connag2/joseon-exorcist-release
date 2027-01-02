// 서설 홈페이지. 버전과 업데이트 내역은 배포 파일에서 바로 읽어 와서, 게임이 올라가면 저절로 바뀜
var RAW = 'https://raw.githubusercontent.com/connag2/joseon-exorcist-release/main/';

fetch(RAW + 'latest2.txt').then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
  var m = t.match(/^version=(\S+)/m);
  if (m) document.getElementById('ver').textContent = ' · 버전 ' + m[1];
}).catch(function () {});

// 맨 위 두 버전만 보여 줌. 못 읽으면 원래 있던 링크가 그대로 남음
fetch(RAW + 'changelog.txt').then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
  var box = document.getElementById('log'), more = box.firstElementChild, list = null, n = 0;
  t.split(/\r?\n/).some(function (line) {
    var v = line.match(/^\s*\[([\d.]+)\]\s*(.*)$/);
    if (v) {
      if (++n > 2) return true;
      var h = document.createElement('h3'), d = document.createElement('time');
      h.textContent = v[1]; d.textContent = v[2].trim(); h.appendChild(d);
      list = document.createElement('ul');
      box.insertBefore(h, more); box.insertBefore(list, more);
    } else if (list && /^\s*-/.test(line)) {
      var li = document.createElement('li');
      li.textContent = line.replace(/^\s*-\s*/, ''); list.appendChild(li);
    }
  });
  if (n) more.firstElementChild.textContent = '지난 내역 모두 보기';
}).catch(function () {});

// 첫 화면의 눈. 게임처럼 네모난 눈송이
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var c = document.getElementById('snow'), g = c.getContext('2d'), w, h, last = 0, seen = true, flakes = [];
  function size() { w = c.width = c.clientWidth; h = c.height = c.clientHeight; }
  size(); addEventListener('resize', size);
  for (var i = 0; i < 70; i++) flakes.push({ x: Math.random(), y: Math.random(), s: 2 + Math.floor(Math.random() * 3), v: 18 + Math.random() * 34, p: Math.random() * 6 });
  function draw(t) {
    if (!seen) return;
    var dt = Math.min(0.05, (t - last) / 1000); last = t;
    g.clearRect(0, 0, w, h); g.fillStyle = '#e8edfb';
    flakes.forEach(function (f) {
      f.y += f.v * dt / h; f.x -= f.v * 0.35 * dt / w;
      if (f.y > 1) { f.y = -0.02; f.x = Math.random() * 1.2; }
      if (f.x < -0.02) f.x = 1;
      g.globalAlpha = 0.25 + f.s * 0.13;
      g.fillRect(Math.round(f.x * w + Math.sin(t / 900 + f.p) * 5), Math.round(f.y * h), f.s, f.s);
    });
    requestAnimationFrame(draw);
  }
  new IntersectionObserver(function (e) { var was = seen; seen = e[0].isIntersecting; if (seen && !was) requestAnimationFrame(draw); }).observe(c);
  requestAnimationFrame(draw);
})();
