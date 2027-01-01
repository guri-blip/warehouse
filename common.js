/* 네 화면이 함께 쓰는 것: 접속 키, 시트 저장·읽기, 소리, QR 카메라, 번호판 */
(() => {
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  /* 카카오톡 안에서 열면 카메라가 막힐 수 있어서 휴대폰 기본 브라우저로 넘겨요 */
  if (/KAKAOTALK/i.test(navigator.userAgent)) location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href);

  const m = /[#&]k=([\w-]+)/.exec(location.hash);
  if (m) store.set('wh-key', m[1]);
  const KEY = m ? m[1] : store.get('wh-key') || '';
  if (KEY && !m) history.replaceState(null, '', '#k=' + KEY); // 홈 화면에 추가해도 열리도록

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const APP = navigator.standalone || matchMedia('(display-mode: standalone)').matches; // 홈 화면 아이콘으로 열었을 때

  async function api(op, body = {}) {
    if (!KEY) return { ok: false, badKey: true, msg: '받은 링크로 다시 들어와 주세요' };
    const c = new AbortController(), t = setTimeout(() => c.abort(), 40000);
    try {
      const r = await fetch(window.API_URL, { method: 'POST', body: JSON.stringify({ ...body, op, key: KEY }), signal: c.signal });
      return await r.json();
    } catch (e) { return { ok: false, net: true, msg: navigator.onLine ? '저장 서버가 대답하지 않아요' : '인터넷이 끊겼어요' }; }
    finally { clearTimeout(t); }
  }
  const uid = () => Date.now().toString(36) + '-' + [...crypto.getRandomValues(new Uint8Array(9))].map(b => b.toString(36).padStart(2, '0')).join('');

  let AC;
  function wake() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state == 'suspended') AC.resume(); } catch (e) {} }
  function beep(ok = true) {
    try {
      wake(); const play = (f, at, len) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.value = .1; o.connect(g); g.connect(AC.destination); o.start(AC.currentTime + at); o.stop(AC.currentTime + at + len); };
      ok ? play(1800, 0, .12) : (play(420, 0, .16), play(420, .22, .16));
    } catch (e) {}
    if (!ok) try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (e) {}
  }
  document.addEventListener('pointerdown', wake, { once: true });

  const css = document.createElement('style');
  css.textContent = `.scn{position:fixed;inset:0;z-index:20;background:#0b0e13;color:#fff;display:flex;flex-direction:column;font:700 20px/1.35 "Noto Sans KR",system-ui,sans-serif}
.scn .hd{padding:14px 16px;text-align:center;font-size:24px;font-weight:800;min-height:64px}
.scn .vw{position:relative;flex:1;min-height:0;overflow:hidden;background:#000}
.scn video{width:100%;height:100%;object-fit:cover;display:block}
.scn .fr{position:absolute;left:50%;top:50%;width:min(64vw,300px);aspect-ratio:1;transform:translate(-50%,-50%);border:5px solid #fff;border-radius:22px;box-shadow:0 0 0 200vmax rgba(0,0,0,.35)}
.scn.good .fr{border-color:#22c55e;background:rgba(34,197,94,.35)}.scn.bad .fr{border-color:#ef4444;background:rgba(239,68,68,.35)}
.scn .ms{padding:12px 16px;min-height:62px;text-align:center;font-size:21px}.scn.good .ms{background:#15803d}.scn.bad .ms{background:#b91c1c}
.scn .bt{display:flex;gap:8px;padding:10px 12px 18px}.scn button,.scn label{flex:1;min-height:60px;border-radius:14px;border:0;font:inherit;background:#2a303a;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;cursor:pointer;padding:4px 8px}
.scn .ok{flex:2;background:#fff;color:#111827;font-size:22px}.scn .no{position:absolute;inset:0;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;padding:20px;text-align:center;background:#0b0e13}
.scn [hidden]{display:none}
.scn .no label{flex:none;background:#1f63b0;padding:0 26px;font-size:23px}.scn input[type=file]{position:absolute;opacity:0;width:1px;height:1px}
.np{position:fixed;inset:0;z-index:21;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;font:700 20px "Noto Sans KR",system-ui,sans-serif;color:#111827}
.np>div{background:#fff;width:100%;max-width:480px;border-radius:20px 20px 0 0;padding:16px 14px 20px;display:flex;flex-direction:column;gap:12px}
.np b{font-size:34px;letter-spacing:2px;text-align:center;border:2px solid #e5e7eb;border-radius:12px;padding:8px}.np .g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.np button{min-height:60px;border:0;border-radius:12px;background:#f3f4f6;font:800 26px "Noto Sans KR",sans-serif;color:inherit}`;
  document.head.append(css);

  const readG = t => { const x = /[GT]\d{7}/.exec(String(t).toUpperCase()); return x ? x[0] : null; };
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  function decode(src, sw, sh, box, max) { // box: 가운데에서 읽을 넓이 비율
    const side = Math.min(sw, sh) * box, w = box < 1 ? side : sw, h = box < 1 ? side : sh, k = Math.min(1, max / Math.max(w, h));
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    cx.drawImage(src, (sw - w) / 2, (sh - h) / 2, w, h, 0, 0, cv.width, cv.height);
    const im = cx.getImageData(0, 0, cv.width, cv.height), r = window.jsQR(im.data, im.width, im.height, { inversionAttempts: 'dontInvert' });
    return r && r.data;
  }

  /* 카메라 화면. title(): 위 안내, on(번호): {ok,msg}, full(): 다 찍었으면 true */
  function scan({ title, on, full, closed }) {
    wake();
    const el = document.createElement('div'); el.className = 'scn';
    el.innerHTML = `<div class="hd"></div><div class="vw"><video playsinline muted autoplay></video><div class="fr"></div></div><div class="ms" role="status">네모 안에 QR을 맞춰 주세요</div><div class="bt"><button data-x="num">번호 치기</button><button data-x="light" hidden>불 켜기</button><button class="ok" data-x="end">다 찍었어요</button></div>`;
    document.body.append(el);
    const $ = s => el.querySelector(s), video = $('video'); let stream, live = true, last = '', lastAt = 0, tm, lamp = false, det = null, n = 0;
    const head = () => { $('.hd').textContent = title(); };
    const end = () => { if (!live) return; live = false; clearTimeout(tm); stream && stream.getTracks().forEach(t => t.stop()); el.remove(); document.removeEventListener('visibilitychange', vis); closed && closed(); };
    const got = q => {
      const r = on(q); beep(r.ok); $('.ms').textContent = r.msg; el.classList.remove('good', 'bad'); void el.offsetWidth; el.classList.add(r.ok ? 'good' : 'bad');
      clearTimeout(tm); tm = setTimeout(() => el.classList.remove('good', 'bad'), r.ok ? 900 : 2200); head();
      if (full && full()) setTimeout(end, 700);
    };
    const seen = t => { // 같은 QR을 계속 비추고 있을 때는 한 번만
      const q = readG(t), now = Date.now(); if (!t || full && full()) return;
      const id = q || 'x'; if (id == last && now - lastAt < 1500) { lastAt = now; return; }
      if (el.classList.contains('bad') && now - lastAt < 900) return;
      last = id; lastAt = now;
      q ? got(q) : got2('우리 라벨의 QR이 아니에요');
    };
    const got2 = msg => { beep(false); $('.ms').textContent = msg; el.classList.add('bad'); clearTimeout(tm); tm = setTimeout(() => el.classList.remove('bad'), 1800); };
    async function loop() {
      if (!live) return;
      if (video.readyState >= 2 && video.videoWidth) {
        let t = null;
        try { if (det) { const r = await det.detect(video); const g = r.find(x => readG(x.rawValue)) || r[0]; t = g && g.rawValue; } else { n++; t = decode(video, video.videoWidth, video.videoHeight, n % 2 ? .72 : 1, n % 2 ? 640 : 900); } } catch (e) { det = null; }
        if (live && t) seen(t);
      }
      setTimeout(loop, det ? 90 : 60);
    }
    async function open() {
      try {
        if (!navigator.mediaDevices) throw new Error('none');
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
        if (!live) return s.getTracks().forEach(t => t.stop());
        stream = s; video.srcObject = s; await video.play().catch(() => {});
        const tr = s.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {};
        if (cap.torch) $('[data-x=light]').hidden = false;
        if (cap.focusMode && cap.focusMode.includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
      } catch (e) { noCam(e); }
    }
    function noCam(e) { // 카메라 화면이 안 열리면 사진으로 찍어요
      if ($('.no')) return; const d = document.createElement('div'); d.className = 'no';
      d.innerHTML = `<div>${e && e.name == 'NotAllowedError' ? '카메라가 막혀 있어요.<br>' + (APP ? '휴대폰 설정에서 이 앱의 카메라를 허용해 주세요' : '주소창 왼쪽 단추 → 카메라 → 허용') : '카메라 화면을 열 수 없어요.'}</div><label>사진으로 찍기<input type="file" accept="image/*" capture="environment"></label>`;
      $('.vw').append(d);
      d.querySelector('input').addEventListener('change', async ev => {
        const f = ev.target.files[0]; if (!f) return; ev.target.value = '';
        try { const im = await createImageBitmap(f); let t = null; for (const [b, mx] of [[1, 1400], [.7, 1000], [1, 800], [.45, 900]]) { t = decode(im, im.width, im.height, b, mx); if (t) break; } last = ''; t ? seen(t) : got2('QR이 안 보여요. 더 가까이 찍어 주세요'); } catch (x) { got2('사진을 읽지 못했어요'); }
      });
    }
    const vis = async () => { if (document.hidden) { stream && stream.getTracks().forEach(t => t.stop()); stream = null; } else if (live && !stream && !$('.no')) open(); };
    document.addEventListener('visibilitychange', vis);
    el.addEventListener('click', e => {
      const x = e.target.closest('[data-x]'); if (!x) return;
      if (x.dataset.x == 'end') end();
      if (x.dataset.x == 'num') keypad(got);
      if (x.dataset.x == 'light') { lamp = !lamp; stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: lamp }] }).catch(() => {}); x.textContent = lamp ? '불 끄기' : '불 켜기'; }
    });
    (async () => { try { if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) det = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) {} loop(); })();
    el.end = end; head(); open();
    return { end };
  }

  function keypad(on) {
    let v = ''; const el = document.createElement('div'); el.className = 'np';
    el.innerHTML = `<div><span>QR 아래 번호를 치세요</span><b></b><div class="g">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '지움', 0, '확인'].map(k => `<button data-n="${k}" ${k == '확인' ? 'style="background:var(--mode,#1f4fd6);color:#fff;font-size:22px"' : k == '지움' ? 'style="font-size:20px"' : ''}>${k}</button>`).join('')}</div><button data-n="닫기" style="min-height:50px;font-size:18px">닫기</button></div>`;
    const show = () => { el.querySelector('b').textContent = 'G' + v.padStart(7, '·'); };
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-n]'); if (!b) return; const k = b.dataset.n;
      if (k == '닫기') return el.remove(); if (k == '지움') v = v.slice(0, -1); else if (k == '확인') { if (!+v) return; el.remove(); return on('G' + v.padStart(7, '0')); } else if (v.length < 7 && (v || k != '0')) v += k; show();
    });
    show(); document.body.append(el);
  }

  /* 휴대폰 뒤로가기 키: 앱을 닫지 않고 앞 화면으로 가요.
     depth(): 첫 화면에서 몇 단계 들어왔는지, step(): 한 단계 뒤로 (첫 화면이면 false), last(): 첫 화면에서 눌렀을 때 안내.
     브라우저는 손으로 누른 뒤에 쌓은 기록만 뒤로가기로 인정해서, 누를 때마다 넉넉히 쌓아 둬요 */
  function backKey({ depth, step, last }) {
    const at = () => (history.state && history.state.wd) || 0, over = () => document.querySelectorAll('.np,.scn').length;
    let skip = false;
    document.addEventListener('click', () => setTimeout(() => { if (skip) return; for (let i = at() + 1, n = depth() + over() + 4; i <= n; i++) history.pushState({ wd: i }, ''); }));
    addEventListener('popstate', () => {
      if (skip) { skip = false; return; }
      const np = document.querySelector('.np'), cam = document.querySelector('.scn');
      if (np) return np.remove();
      if (cam) return cam.end();
      if (step()) return;
      if (at()) { skip = true; history.go(-at()); } // 다음 뒤로가기에서 닫히게
      last();
    });
  }

  /* 종류 목록은 시트 "기준수량" 한 곳에서 와요(루이 12-31). 줄을 하나 적으면 라벨·입출고·대시보드에 모두 나와요. KB는 시트를 읽기 전에 쓰는 처음 값.
     의류에 새 종류를 적어도 의류로 세도록 이름을 CLOTH에 모아요 (Code.gs 의 clothSet 과 같게). 미분류는 늘 하나씩 */
  const SEAS = ['봄', '여름', '가을', '겨울'], KORD = ['의류혼합', '잡화', '외투', '신발', '스카프', '목도리'], nonC = s => ['잡화', '신발', s == '겨울' ? '목도리' : '스카프'];
  const KB = { ...Object.fromEntries(SEAS.map(s => [s, { 의류: s == '겨울' ? ['의류혼합', '외투'] : ['의류혼합'], 비의류: nonC(s) }])), 미분류: { 의류: ['의류혼합'], 비의류: ['잡화'] } };
  let KN = KB; const CLOTH = new Set(['의류혼합', '외투']), cloth = k => CLOTH.has(k);
  function setKinds(qty, more) {
    const R = Object.keys(qty || {}).map(k => k.split('|')).filter(r => r.length == 4 && r[0] == '개인' && SEAS.includes(r[1]) && ['의류', '비의류'].includes(r[2]) && r[3] && !/[()]/.test(r[3])), non = new Set(R.filter(r => r[2] == '비의류').map(r => r[3]));
    (more || []).concat(R.filter(r => r[2] == '의류' && r[3] != '혼합').map(r => r[3])).forEach(k => { if (!non.has(k)) CLOTH.add(k); }); if (!R.length) return;
    const at = k => KORD.includes(k) ? KORD.indexOf(k) : 99;
    KN = { 미분류: KB.미분류 }; SEAS.forEach(s => { KN[s] = {}; ['의류', '비의류'].forEach(c => { const L = R.filter(r => r[1] == s && r[2] == c && (c == '비의류' || r[3] == '혼합' || !non.has(r[3]))).map(r => kindIn(c, r[3])); KN[s][c] = [...new Set([kindIn(c, '혼합'), ...L])].sort((a, b) => at(a) - at(b)); }); });
  }
  const kindsOf = (c, s) => ((KN[s] || {})[c] || []).slice(), kindMax = () => Math.max(3, ...Object.values(KN).flatMap(x => [x.의류.length, x.비의류.length])); // kindMax: 계절을 바꿔도 줄 수가 안 변하게
  const allKinds = () => ['혼합', ...[...new Set(SEAS.flatMap(s => ['의류', '비의류'].flatMap(c => KN[s][c])))].filter(k => k != '의류혼합' && k != '잡화').sort((a, b) => (KORD.indexOf(a) + 1 || 99) - (KORD.indexOf(b) + 1 || 99))];
  const kindIn = (c, k) => k == '혼합' ? c == '의류' ? '의류혼합' : '잡화' : k;
  /* 합계용 분류 (Code.gs 의 grp 와 같게). 비의류 혼합의 안쪽 이름은 '잡화'지만 화면에는 "혼합"으로 적고, 분류는 "생활"이에요. 기증파트너는 의류·비의류와 나란한 별도 분류예요 */
  const GROUPS = ['의류', '잡화', '생활', '문화', '건강미용', '식품', '기증파트너'];
  const grp = b => b.g == '기증파트너' || b.o == '기업' && b.k != '종이박스' && GROUPS.includes(b.g) ? b.g : cloth(b.k) || b.k == '종이박스' && b.c == '의류' ? '의류' : b.o == '기업' ? GROUPS.slice(1).includes(b.g) ? b.g : '' : ['신발', '목도리', '스카프'].includes(b.k) ? '잡화' : '생활';
  const kindShow = k => k == '의류혼합' || k == '잡화' ? '혼합' : k;
  window.W = { setKinds, kindsOf, kindMax, allKinds, cloth, GROUPS, grp, kindShow, api, uid, beep, wake, scan, keypad, backKey, store, KEY, kindIn, num: q => +String(q).slice(1) + (String(q)[0] == 'T' ? 9e7 : 0), /* T = 테스트 QR, Code.gs 의 num 과 같게 */ code: n => 'G' + String(n).padStart(7, '0') };
})();
