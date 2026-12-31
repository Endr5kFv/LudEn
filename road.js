let roadState = {
  active: false,
  diff: 'medium',
  bet: 10,
  step: 0,
  camX: 0,
  charId: 'kotost',
  cars: [],
  crashedStep: -1,
  animFrame: null
};
const ROAD_DIFFS = {
  easy:   { name: 'Лёгкая',  winProb: 0.88, mults: [1.04, 1.11, 1.19, 1.28, 1.38, 1.50, 1.64, 1.80, 1.98, 2.20, 2.50, 2.90] },
  medium: { name: 'Средняя', winProb: 0.78, mults: [1.08, 1.22, 1.38, 1.57, 1.79, 2.06, 2.38, 2.76, 3.22, 3.80, 4.55, 5.50] },
  hard:   { name: 'Тяжёлая', winProb: 0.65, mults: [1.22, 1.55, 1.98, 2.55, 3.30, 4.35, 5.80, 7.80, 10.5, 14.5, 20.0, 28.0] },
  hardcore:{ name: 'Хардкор',winProb: 0.48, mults: [1.55, 2.50, 4.10, 6.80, 11.5, 19.5, 33.0, 56.0, 95.0, 160.0] }
};
const ROAD_CHARS = [
  { id: 'kotost', name: 'Котость', color: '#7c69ef', ear: '#a29bfe', icon: '🐱' },
  { id: 'arthur', name: 'Артур',   color: '#2ed573', ear: '#7bed9f', icon: '🦊' },
  { id: 'fog',    name: 'Фог',     color: '#00d2d3', ear: '#48dbfb', icon: '👻' },
  { id: 'mrp',    name: 'Мистер П.',color: '#ffa502', ear: '#ffda79', icon: '🎩' },
  { id: 'welder', name: 'Сварщик', color: '#ff4757', ear: '#ff6b81', icon: '溶接' }
];
function playRoadSound(type) {
  if (typeof pickMuted !== 'undefined' && pickMuted) return;
  try {
    const ctxA = typeof getPickAudio === 'function' ? getPickAudio() : new (window.AudioContext || window.webkitAudioContext)();
    const now = ctxA.currentTime;
    if (type === 'step') {
      const o = ctxA.createOscillator(), g = ctxA.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(320 + roadState.step * 28, now);
      o.frequency.exponentialRampToValueAtTime(520 + roadState.step * 28, now + 0.08);
      g.gain.setValueAtTime(0.14, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      o.connect(g); g.connect(ctxA.destination); o.start(now); o.stop(now + 0.095);
    } else if (type === 'cash') {
      [587.33, 783.99, 1046.5].forEach((f, i) => {
        const o = ctxA.createOscillator(), g = ctxA.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(f, now + i * 0.06);
        g.gain.setValueAtTime(0.16, now + i * 0.06); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.16);
        o.connect(g); g.connect(ctxA.destination); o.start(now + i * 0.06); o.stop(now + i * 0.06 + 0.17);
      });
    } else if (type === 'crash') {
      const o = ctxA.createOscillator(), g = ctxA.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(190, now); o.frequency.exponentialRampToValueAtTime(42, now + 0.35);
      g.gain.setValueAtTime(0.28, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      o.connect(g); g.connect(ctxA.destination); o.start(now); o.stop(now + 0.37);
    }
  } catch (e) {}
}
function openRoadGame() {
  document.querySelectorAll('.tab').forEach(el => el.classList.remove('on'));
  let scr = document.getElementById('t-road');
  if (!scr) {
    scr = document.createElement('div');
    scr.id = 't-road';
    scr.className = 'tab';
    document.getElementById('dynamic-root').appendChild(scr);
  }
  scr.classList.add('on');
  if (st?.char) roadState.charId = st.char;
  renderRoadLayout(scr);
  startRoadRenderLoop();
}
function closeRoadGame() {
  if (roadState.animFrame) { cancelAnimationFrame(roadState.animFrame); roadState.animFrame = null; }
  if (typeof swTab === 'function') swTab('games');
}
function renderRoadLayout(scr) {
  scr.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <button onclick="closeRoadGame()" style="background:#1c2033;color:#fff;border:1px solid #2a2f47;border-radius:10px;padding:7px 12px;font-weight:700;">← Назад</button>
      <div style="font-weight:900;font-size:15px;color:#fff;">🛣️ Дорога</div>
      <div style="display:flex;gap:5px;">
        ${ROAD_CHARS.map(c => `<button onclick="roadState.charId='${c.id}';renderRoadLayout(document.getElementById('t-road'))" style="background:${roadState.charId===c.id?'#7c69ef':'#1c2033'};border:1px solid #2a2f47;border-radius:8px;padding:4px 7px;font-size:13px;">${c.id==='welder'?'🛠️':c.icon}</button>`).join('')}
      </div>
    </div>
    <div style="position:relative;border-radius:16px;overflow:hidden;border:1px solid #2a2f47;background:#262b3d;margin-bottom:10px;">
      <canvas id="roadCanvas" width="380" height="250" style="width:100%;height:240px;display:block;"></canvas>
    </div>
    <div style="background:#161929;border:1px solid #2a2f47;border-radius:14px;padding:12px;">
      <div style="display:flex;gap:6px;margin-bottom:8px;">
        <input id="roadBetInp" type="number" value="${roadState.bet}" min="1" step="1" ${roadState.active?'disabled':''} oninput="roadState.bet=Math.max(1,Number(this.value)||1);updateRoadButtons()" style="flex:1;background:#0f121e;border:1px solid #2a2f47;border-radius:10px;color:#fff;padding:9px 12px;font-weight:800;font-size:15px;">
        <button onclick="setRoadPreset(0.5)" ${roadState.active?'disabled':''} style="background:#22273e;color:#fff;border:none;border-radius:10px;padding:0 11px;font-weight:800;">½</button>
        <button onclick="setRoadPreset(2)" ${roadState.active?'disabled':''} style="background:#22273e;color:#fff;border:none;border-radius:10px;padding:0 11px;font-weight:800;">2×</button>
        <button onclick="setRoadPreset('max')" ${roadState.active?'disabled':''} style="background:#22273e;color:#fff;border:none;border-radius:10px;padding:0 11px;font-weight:800;">МАКС</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px;">
        ${Object.entries(ROAD_DIFFS).map(([k, v]) => `<button onclick="if(!roadState.active){roadState.diff='${k}';roadState.step=0;roadState.camX=0;roadState.crashedStep=-1;renderRoadLayout(document.getElementById('t-road'));}" style="background:${roadState.diff===k?'#7c69ef':'#1d2236'};color:#fff;border:1px solid ${roadState.diff===k?'#9b8cf5':'#2a2f47'};border-radius:9px;padding:7px 2px;font-weight:800;font-size:11px;">${v.name}</button>`).join('')}
      </div>
      <div id="roadActionBox"></div>
    </div>`;
  updateRoadButtons();
}
function setRoadPreset(mode) {
  if (roadState.active) return;
  const bal = Math.floor(Number(st.balance) || 0);
  roadState.bet = mode === 'max' ? Math.max(1, bal) : Math.max(1, Math.floor(roadState.bet * mode));
  const inp = document.getElementById('roadBetInp');
  if (inp) inp.value = roadState.bet;
  updateRoadButtons();
}
function updateRoadButtons() {
  const box = document.getElementById('roadActionBox');
  if (!box) return;
  const cfg = ROAD_DIFFS[roadState.diff];
  if (!roadState.active) {
    box.innerHTML = `<button onclick="startRoadRound()" style="width:100%;background:linear-gradient(135deg,#3b66f5,#2952e3);color:#fff;border:none;border-radius:12px;padding:13px;font-weight:900;font-size:15px;box-shadow:0 4px 16px rgba(59,102,245,0.4);">Начать игру (${fmtPrice(roadState.bet)})</button>`;
  } else {
    const curMult = roadState.step > 0 ? cfg.mults[roadState.step - 1] : 1;
    const winSum = Number((roadState.bet * curMult).toFixed(2));
    box.innerHTML = `<div style="display:flex;gap:8px;">
      <button onclick="stepRoadForward()" style="flex:1;background:linear-gradient(135deg,#7c69ef,#5e48e8);color:#fff;border:none;border-radius:12px;padding:13px;font-weight:900;font-size:14px;">Шаг вперёд →</button>
      ${roadState.step > 0 ? `<button onclick="cashoutRoadRound()" style="flex:1;background:linear-gradient(135deg,#2ed573,#20bf6b);color:#0f1914;border:none;border-radius:12px;padding:13px;font-weight:900;font-size:14px;">Забрать ${fmtPrice(winSum)}</button>` : ''}
    </div>`;
  }
}
async function startRoadRound() {
  if (roadState.active) return;
  const bet = Math.max(1, Number(roadState.bet) || 1);
  if (Number(st.balance) < bet) return notify('Недостаточно GRAM на балансе!', 'err');
  st.balance = Number((Number(st.balance) - bet).toFixed(2));
  st.turnover = Number((Number(st.turnover || 0) + bet).toFixed(2));
  await syncSave();
  roadState.bet = bet;
  roadState.active = true;
  roadState.step = 0;
  roadState.camX = 0;
  roadState.crashedStep = -1;
  roadState.cars = [];
  renderRoadLayout(document.getElementById('t-road'));
}
async function stepRoadForward() {
  if (!roadState.active) return;
  const cfg = ROAD_DIFFS[roadState.diff];
  const nextStep = roadState.step + 1;
  const survived = Math.random() < cfg.winProb;
  if (survived) {
    roadState.step = nextStep;
    playRoadSound('step');
    if (roadState.step >= cfg.mults.length) {
      await cashoutRoadRound();
    } else {
      updateRoadButtons();
    }
  } else {
    roadState.active = false;
    roadState.crashedStep = nextStep;
    roadState.cars.push({ lane: nextStep, y: -60, vy: 15, color: '#ff4757', killer: true });
    playRoadSound('crash');
    notify('💥 Сбила машина! Ставка сгорела.', 'err');
    renderRoadLayout(document.getElementById('t-road'));
  }
}
async function cashoutRoadRound() {
  if (!roadState.active || roadState.step <= 0) return;
  const cfg = ROAD_DIFFS[roadState.diff];
  const mult = cfg.mults[roadState.step - 1];
  const win = Number((roadState.bet * mult).toFixed(2));
  roadState.active = false;
  st.balance = Number((Number(st.balance) + win).toFixed(2));
  if (win > st.best_win) st.best_win = win;
  await syncSave();
  playRoadSound('cash');
  notify(`🏆 Вы забрали ${fmtPrice(win)} (×${mult})!`, 'ok');
  renderRoadLayout(document.getElementById('t-road'));
}
function startRoadRenderLoop() {
  if (roadState.animFrame) cancelAnimationFrame(roadState.animFrame);
  function draw() {
    const cv = document.getElementById('roadCanvas');
    if (!cv || !document.getElementById('t-road')?.classList.contains('on')) return;
    if (cv.clientWidth && cv.width !== cv.clientWidth) cv.width = cv.clientWidth;
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    const cfg = ROAD_DIFFS[roadState.diff];
    const startW = 92, laneW = 78;
    const targetCam = Math.max(0, (roadState.step - 1) * laneW);
    roadState.camX += (targetCam - roadState.camX) * 0.14;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(-roadState.camX, 0);
    // Тротуар старта
    ctx.fillStyle = '#cfd8dc'; ctx.fillRect(0, 0, startW, H);
    ctx.fillStyle = '#90a4ae'; ctx.fillRect(startW - 8, 0, 8, H);
    ctx.fillStyle = '#ff9f43'; ctx.fillRect(22, 22, 48, 30);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('LUDEN', 46, 40);
    // Полосы дороги и люки
    for (let i = 0; i < cfg.mults.length; i++) {
      const lx = startW + i * laneW, cx = lx + laneW / 2, stepNum = i + 1;
      ctx.fillStyle = '#343a4e'; ctx.fillRect(lx, 0, laneW, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2; ctx.setLineDash([12, 12]);
      ctx.beginPath(); ctx.moveTo(lx + laneW, 0); ctx.lineTo(lx + laneW, H); ctx.stroke(); ctx.setLineDash([]);
      // Люк
      const passed = roadState.step >= stepNum;
      ctx.beginPath(); ctx.arc(cx, H * 0.56, 25, 0, Math.PI * 2);
      ctx.fillStyle = passed ? '#2ed573' : '#1e2230'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = passed ? '#7bed9f' : '#57606f'; ctx.stroke();
      // Плашка множителя
      ctx.fillStyle = passed ? '#2ed573' : '#eef2f7';
      ctx.beginPath(); ctx.roundRect(cx - 26, H * 0.56 + 31, 52, 20, 6); ctx.fill();
      ctx.fillStyle = '#121524'; ctx.font = '900 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('×' + cfg.mults[i].toFixed(2), cx, H * 0.56 + 44);
      // Дорожный конус на пройденных полосах позади игрока
      if (passed && roadState.step > stepNum) {
        ctx.fillStyle = '#ff6b35';
        ctx.beginPath(); ctx.moveTo(cx, H * 0.25 - 12); ctx.lineTo(cx - 10, H * 0.25 + 10); ctx.lineTo(cx + 10, H * 0.25 + 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(cx - 6, H * 0.25 - 2, 12, 4);
      }
    }
    // Декоративные машины по свободным полосам
    if (Math.random() < 0.04 && roadState.cars.length < 4) {
      const rndLane = roadState.step + 1 + Math.floor(Math.random() * 4);
      if (rndLane <= cfg.mults.length && rndLane !== roadState.crashedStep) {
        const cols = ['#ffa502', '#1e90ff', '#a29bfe', '#2ed573'];
        roadState.cars.push({ lane: rndLane, y: -55, vy: 5 + Math.random() * 3, color: cols[Math.floor(Math.random() * cols.length)], killer: false });
      }
    }
    for (let i = roadState.cars.length - 1; i >= 0; i--) {
      const car = roadState.cars[i];
      car.y += car.vy;
      const cx = startW + (car.lane - 1) * laneW + laneW / 2;
      ctx.fillStyle = car.color;
      ctx.beginPath(); ctx.roundRect(cx - 18, car.y, 36, 56, 8); ctx.fill();
      ctx.fillStyle = '#1e272e'; ctx.fillRect(cx - 14, car.y + 12, 28, 12); ctx.fillRect(cx - 14, car.y + 36, 28, 8);
      ctx.fillStyle = '#fff200'; ctx.fillRect(cx - 14, car.y + 52, 7, 4); ctx.fillRect(cx + 7, car.y + 52, 7, 4);
      if (car.y > H + 70) roadState.cars.splice(i, 1);
    }
    // Персонаж
    const ch = ROAD_CHARS.find(x => x.id === roadState.charId) || ROAD_CHARS[0];
    const px = roadState.step === 0 ? startW / 2 : startW + (roadState.step - 1) * laneW + laneW / 2;
    const py = H * 0.56 - 4;
    ctx.beginPath(); ctx.arc(px, py, 20, 0, Math.PI * 2);
    ctx.fillStyle = ch.color; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ch.id === 'welder' ? '🛠️' : ch.icon, px, py + 1);
    ctx.restore();
    roadState.animFrame = requestAnimationFrame(draw);
  }
  roadState.animFrame = requestAnimationFrame(draw);
}
async function stepRoadForward() {
  if (!roadState.active) return;
  const cfg = ROAD_DIFFS[roadState.diff];
  const nextStep = roadState.step + 1;
  const survived = Math.random() < cfg.winProb;
  if (survived) {
    roadState.step = nextStep;
    playRoadSound('step');
    if (roadState.step >= cfg.mults.length) {
      await cashoutRoadRound();
    } else {
      updateRoadButtons();
    }
  } else {
    roadState.active = false;
    roadState.crashedStep = nextStep;
    roadState.cars.push({ lane: nextStep, y: -60, vy: 7.5, color: '#ff4757', killer: true });
    playRoadSound('crash');
    notify('💥 Сбила машина! Ставка сгорела.', 'err');
    renderRoadLayout(document.getElementById('t-road'));
  }
}

function startRoadRenderLoop() {
  if (roadState.animFrame) cancelAnimationFrame(roadState.animFrame);
  function draw() {
    const cv = document.getElementById('roadCanvas');
    if (!cv || !document.getElementById('t-road')?.classList.contains('on')) return;
    if (cv.clientWidth && cv.width !== cv.clientWidth) cv.width = cv.clientWidth;
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    const cfg = ROAD_DIFFS[roadState.diff];
    const startW = 92, laneW = 78;
    const targetCam = Math.max(0, (roadState.step - 1) * laneW);
    roadState.camX += (targetCam - roadState.camX) * 0.14;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(-roadState.camX, 0);
    ctx.fillStyle = '#cfd8dc'; ctx.fillRect(0, 0, startW, H);
    ctx.fillStyle = '#90a4ae'; ctx.fillRect(startW - 8, 0, 8, H);
    ctx.fillStyle = '#ff9f43'; ctx.fillRect(22, 22, 48, 30);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('LUDEN', 46, 40);
    for (let i = 0; i < cfg.mults.length; i++) {
      const lx = startW + i * laneW, cx = lx + laneW / 2, stepNum = i + 1;
      ctx.fillStyle = '#343a4e'; ctx.fillRect(lx, 0, laneW, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2; ctx.setLineDash([12, 12]);
      ctx.beginPath(); ctx.moveTo(lx + laneW, 0); ctx.lineTo(lx + laneW, H); ctx.stroke(); ctx.setLineDash([]);
      const passed = roadState.step >= stepNum;
      ctx.beginPath(); ctx.arc(cx, H * 0.56, 25, 0, Math.PI * 2);
      ctx.fillStyle = passed ? '#2ed573' : '#1e2230'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = passed ? '#7bed9f' : '#57606f'; ctx.stroke();
      ctx.fillStyle = passed ? '#2ed573' : '#eef2f7';
      ctx.beginPath(); ctx.roundRect(cx - 26, H * 0.56 + 31, 52, 20, 6); ctx.fill();
      ctx.fillStyle = '#121524'; ctx.font = '900 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('×' + cfg.mults[i].toFixed(2), cx, H * 0.56 + 44);
      if (passed && roadState.step > stepNum) {
        ctx.fillStyle = '#ff6b35';
        ctx.beginPath(); ctx.moveTo(cx, H * 0.25 - 12); ctx.lineTo(cx - 10, H * 0.25 + 10); ctx.lineTo(cx + 10, H * 0.25 + 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(cx - 6, H * 0.25 - 2, 12, 4);
      }
    }
    if (Math.random() < 0.025 && roadState.cars.length < 3) {
      const rndLane = roadState.step + 1 + Math.floor(Math.random() * 4);
      if (rndLane <= cfg.mults.length && rndLane !== roadState.crashedStep) {
        const cols = ['#ffa502', '#1e90ff', '#a29bfe', '#2ed573'];
        roadState.cars.push({ lane: rndLane, y: -55, vy: 1.8 + Math.random() * 1.2, color: cols[Math.floor(Math.random() * cols.length)], killer: false });
      }
    }
    for (let i = roadState.cars.length - 1; i >= 0; i--) {
      const car = roadState.cars[i];
      car.y += car.vy;
      const cx = startW + (car.lane - 1) * laneW + laneW / 2;
      ctx.fillStyle = car.color;
      ctx.beginPath(); ctx.roundRect(cx - 18, car.y, 36, 56, 8); ctx.fill();
      ctx.fillStyle = '#1e272e'; ctx.fillRect(cx - 14, car.y + 12, 28, 12); ctx.fillRect(cx - 14, car.y + 36, 28, 8);
      ctx.fillStyle = '#fff200'; ctx.fillRect(cx - 14, car.y + 52, 7, 4); ctx.fillRect(cx + 7, car.y + 52, 7, 4);
      if (car.y > H + 70) roadState.cars.splice(i, 1);
    }
    const ch = ROAD_CHARS.find(x => x.id === roadState.charId) || ROAD_CHARS[0];
    const px = roadState.step === 0 ? startW / 2 : startW + (roadState.step - 1) * laneW + laneW / 2;
    const py = H * 0.56 - 4;
    ctx.beginPath(); ctx.arc(px, py, 20, 0, Math.PI * 2);
    ctx.fillStyle = ch.color; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ch.id === 'welder' ? '🛠️' : ch.icon, px, py + 1);
    ctx.restore();
    roadState.animFrame = requestAnimationFrame(draw);
  }
  roadState.animFrame = requestAnimationFrame(draw);
}
