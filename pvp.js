let pvpRound = null;
let pvpBets = [];
let pvpHistory = [];
let pvpPollTimer = null;
let pvpAnimating = false;
let pvpBetInputVal = 10;
const PVP_COLORS = ['#7c69ef', '#2ed573', '#ff4757', '#ffa502', '#1e90ff', '#ff6b81', '#eccc68', '#00d2d3'];

function getPvpMyId() {
  return String((typeof currentUser !== 'undefined' && currentUser?.id) ? currentUser.id : (st?.id || st?.tg_id || 0));
}

function openPvpGame() {
  document.querySelectorAll('.tab').forEach(el => el.classList.remove('on'));
  let scr = document.getElementById('t-pvp');
  if (!scr) {
    scr = document.createElement('div');
    scr.id = 't-pvp';
    scr.className = 'tab';
    document.getElementById('dynamic-root').appendChild(scr);
  }
  scr.classList.add('on');
  renderPvpLayout(scr);
  startPvpSync();
}

function closePvpGame() {
  if (pvpPollTimer) { clearInterval(pvpPollTimer); pvpPollTimer = null; }
  if (typeof swTab === 'function') swTab('games');
}

function renderPvpLayout(scr) {
  scr.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <button onclick="closePvpGame()" style="background:#1c2033;color:#fff;border:1px solid #2a2f47;border-radius:10px;padding:7px 12px;font-weight:700;">← Назад</button>
      <div id="pvpHeaderBank" style="font-weight:900;font-size:15px;color:#fff;">Банк #— • 0 GRAM</div>
      <button onclick="document.getElementById('pvpRulesMod').style.display='flex'" style="background:#1c2033;color:#fff;border:1px solid #2a2f47;border-radius:10px;padding:7px 11px;font-weight:800;">?</button>
    </div>
    <div style="position:relative;border-radius:16px;overflow:hidden;border:1px solid #2a2f47;background:#131624;margin-bottom:10px;">
      <canvas id="pvpCanvas" width="380" height="320" style="width:100%;height:290px;display:block;"></canvas>
      <div id="pvpCenterCircle" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:74px;height:74px;border-radius:50%;background:#121524;border:3px solid #7c69ef;box-shadow:0 0 22px rgba(124,105,239,0.55);display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;">
        <div id="pvpTimerNum" style="font-size:22px;font-weight:900;color:#fff;line-height:1;">Ждём</div>
        <div id="pvpTimerSub" style="font-size:9px;color:#8f96b3;margin-top:2px;">игроков</div>
      </div>
    </div>
    <div id="pvpPlayersStrip" style="display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;margin-bottom:10px;"></div>
    <div style="background:#161929;border:1px solid #2a2f47;border-radius:14px;padding:12px;margin-bottom:10px;">
      <div style="display:flex;gap:6px;margin-bottom:8px;">
        <input id="pvpBetInp" type="number" value="10" min="1" step="1" oninput="pvpBetInputVal=Math.max(1,Number(this.value)||1);updatePvpCalc()" style="flex:1;background:#0f121e;border:1px solid #2a2f47;border-radius:10px;color:#fff;padding:9px 12px;font-weight:800;font-size:15px;">
        <button onclick="setPvpBetPreset(0.5)" style="background:#22273e;color:#fff;border:none;border-radius:10px;padding:0 11px;font-weight:800;">½</button>
        <button onclick="setPvpBetPreset(2)" style="background:#22273e;color:#fff;border:none;border-radius:10px;padding:0 11px;font-weight:800;">2×</button>
        <button onclick="setPvpBetPreset('max')" style="background:#22273e;color:#fff;border:none;border-radius:10px;padding:0 11px;font-weight:800;">МАКС</button>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:10px;">
        ${[5, 25, 100, 500].map(v => `<button onclick="pvpBetInputVal=${v};document.getElementById('pvpBetInp').value=${v};updatePvpCalc()" style="flex:1;background:#1d2236;color:#cfd6f0;border:1px solid #2a2f47;border-radius:8px;padding:6px 0;font-weight:700;font-size:12px;">${v}</button>`).join('')}
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#8f96b3;margin-bottom:4px;">
        <span>Ваша ставка в банке:</span><b id="pvpMyStake" style="color:#fff;">0 GRAM</b>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#8f96b3;margin-bottom:10px;">
        <span>Доля / Выигрыш после ставки:</span><b id="pvpMyChance" style="color:#2ed573;">0% / +0 GRAM</b>
      </div>
      <button id="pvpPlaceBtn" onclick="placePvpBet()" style="width:100%;background:linear-gradient(135deg,#7c69ef,#5e48e8);color:#fff;border:none;border-radius:12px;padding:12px;font-weight:900;font-size:15px;box-shadow:0 4px 16px rgba(124,105,239,0.4);">Поставить 10 GRAM</button>
      <button id="pvpCancelBtn" onclick="cancelSoloPvpRound()" style="display:none;width:100%;margin-top:8px;background:#2a1d28;color:#ff6b81;border:1px solid #4d2638;border-radius:10px;padding:9px;font-weight:700;font-size:13px;">Отменить ожидание и вернуть ставку</button>
    </div>
    <div style="background:#161929;border:1px solid #2a2f47;border-radius:14px;padding:10px;">
      <div style="font-size:12px;font-weight:800;color:#8f96b3;margin-bottom:6px;">Последние банки</div>
      <div id="pvpHistoryList" style="display:flex;flex-direction:column;gap:6px;"></div>
    </div>
    <div id="pvpRulesMod" onclick="if(event.target===this)this.style.display='none'" style="display:none;position:fixed;inset:0;background:rgba(8,10,18,0.82);z-index:9999;align-items:center;justify-content:center;padding:16px;">
      <div style="background:#181c2e;border:1px solid #2e3552;border-radius:18px;padding:18px;max-width:340px;width:100%;color:#fff;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <b style="font-size:17px;">Как играть в Шары PVP</b>
          <button onclick="document.getElementById('pvpRulesMod').style.display='none'" style="background:#252b45;color:#fff;border:none;border-radius:50%;width:28px;height:28px;">✕</button>
        </div>
        <div style="font-size:13px;line-height:1.45;color:#cfd6f0;display:flex;flex-direction:column;gap:8px;">
          <div style="background:#20253d;padding:10px;border-radius:10px;"><b>1.</b> Сделайте ставку — она попадает в общий банк. Чем больше ставка, тем больше ваше поле на арене.</div>
          <div style="background:#20253d;padding:10px;border-radius:10px;"><b>2.</b> Когда в банке двое, идёт отсчёт <b>30 с</b>. Пока он идёт, ставку можно добавить.</div>
          <div style="background:#20253d;padding:10px;border-radius:10px;"><b>3.</b> Шайба летит и отскакивает от бортов. В чьём поле она остановится, тот <b>забирает банк</b>.</div>
          <div style="background:#20253d;padding:10px;border-radius:10px;"><b>4.</b> Не набралось двух игроков — раунд отменяется, ставка возвращается на баланс.</div>
        </div>
      </div>
    </div>`;
}
function setPvpBetPreset(mode) {
  const bal = Math.floor(Number(st.balance) || 0);
  pvpBetInputVal = mode === 'max' ? Math.max(1, bal) : Math.max(1, Math.floor(pvpBetInputVal * mode));
  document.getElementById('pvpBetInp').value = pvpBetInputVal;
  updatePvpCalc();
}
function getAggregatedPvpPlayers() {
  const map = new Map();
  for (const b of pvpBets) {
    const key = String(b.tg_id);
    if (!map.has(key)) map.set(key, { tg_id: b.tg_id, username: b.username, color: b.color, amount: 0 });
    map.get(key).amount += Number(b.amount);
  }
  return Array.from(map.values());
}
function updatePvpCalc() {
  const players = getAggregatedPvpPlayers(), total = players.reduce((s, p) => s + p.amount, 0), myId = getPvpMyId();
  const myObj = players.find(p => String(p.tg_id) === myId), myCur = myObj ? myObj.amount : 0;
  const add = Math.max(1, Number(pvpBetInputVal) || 1), nextTotal = total + add;
  const nextPct = nextTotal > 0 ? ((myCur + add) / nextTotal * 100).toFixed(1) : '100';
  const myEl = document.getElementById('pvpMyStake'), chEl = document.getElementById('pvpMyChance'), btn = document.getElementById('pvpPlaceBtn');
  if (myEl) myEl.innerText = `${fmtPrice(myCur)}`;
  if (chEl) chEl.innerText = `${nextPct}% / +${fmtPrice(nextTotal)}`;
  if (btn) btn.innerText = `Поставить ${fmtPrice(add)}`;
}
async function sbPvpReq(path, opts = {}) {
  try {
    const method = opts.method || 'GET';
    const body = opts.body ? JSON.parse(opts.body) : null;
    if (typeof sbReq === 'function') {
      const res = await sbReq(path, method, body);
      return Array.isArray(res) ? res : (res ? [res] : []);
    }
    const res = await fetch(`${SB_URL}/rest/v1/${path}`, {
      method,
      headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
      body: body ? JSON.stringify(body) : null
    });
    if (!res.ok) { notify('Ошибка БД: ' + (await res.text()).slice(0, 60), 'err'); return null; }
    return await res.json();
  } catch (e) {
    notify('PVP БД: ' + (e.message || e).slice(0, 65), 'err');
    return null;
  }
}
async function ensureActivePvpRound() {
  let rows = await sbPvpReq('pvp_rounds?status=in.(waiting,counting,rolling)&order=id.desc&limit=1');
  if (!rows || !rows.length) {
    const seed = Math.floor(100000 + Math.random() * 899999);
    rows = await sbPvpReq('pvp_rounds', { method: 'POST', body: JSON.stringify({ status: 'waiting', seed }) });
  }
  pvpRound = rows && rows[0] ? rows[0] : null;
  if (pvpRound) {
    const bets = await sbPvpReq(`pvp_bets?round_id=eq.${pvpRound.id}&order=id.asc`);
    pvpBets = bets || [];
  }
  const hist = await sbPvpReq('pvp_rounds?status=eq.finished&order=id.desc&limit=5');
  pvpHistory = hist || [];
}
function startPvpSync() {
  if (pvpPollTimer) clearInterval(pvpPollTimer);
  syncPvpState();
  pvpPollTimer = setInterval(syncPvpState, 1500);
}
async function syncPvpState() {
  if (!document.getElementById('t-pvp')?.classList.contains('on')) return;
  await ensureActivePvpRound();
  if (!pvpRound) return;
  const players = getAggregatedPvpPlayers(), total = players.reduce((s, p) => s + p.amount, 0), myId = getPvpMyId();
  const hdr = document.getElementById('pvpHeaderBank');
  if (hdr) hdr.innerText = `Банк #${pvpRound.id} • ${fmtPrice(total)}`;
  const soloCancel = document.getElementById('pvpCancelBtn'), iAmIn = players.some(p => String(p.tg_id) === myId);
  if (soloCancel) soloCancel.style.display = (pvpRound.status === 'waiting' && players.length === 1 && iAmIn) ? 'block' : 'none';
  const tNum = document.getElementById('pvpTimerNum'), tSub = document.getElementById('pvpTimerSub'), cWrap = document.getElementById('pvpCenterCircle');
  if (pvpRound.status === 'waiting') {
    if (cWrap) cWrap.style.display = 'flex';
    if (tNum) tNum.innerText = players.length === 0 ? 'Старт' : '1 / 2';
    if (tSub) tSub.innerText = 'ждём соперника';
    if (players.length >= 2) {
      await sbPvpReq(`pvp_rounds?id=eq.${pvpRound.id}&status=eq.waiting`, { method: 'PATCH', body: JSON.stringify({ status: 'counting', started_at: new Date().toISOString() }) });
    }
  } else if (pvpRound.status === 'counting') {
    if (cWrap) cWrap.style.display = 'flex';
    const elapsed = (Date.now() - new Date(pvpRound.started_at).getTime()) / 1000, left = Math.max(0, Math.ceil(30 - elapsed));
    if (tNum) tNum.innerText = left;
    if (tSub) tSub.innerText = 'секунд';
    if (left <= 0 && !pvpAnimating) {
      await sbPvpReq(`pvp_rounds?id=eq.${pvpRound.id}&status=eq.counting`, { method: 'PATCH', body: JSON.stringify({ status: 'rolling', total_bank: total }) });
      runPvpPuckRoll(pvpRound, players, total);
    }
  } else if (pvpRound.status === 'rolling' && !pvpAnimating) {
    if (cWrap) cWrap.style.display = 'none';
    runPvpPuckRoll(pvpRound, players, total);
  }
  renderPvpPlayersStrip(players, total); renderPvpHistory(); updatePvpCalc();
  if (!pvpAnimating) drawPvpVoronoiArena(players, total, null);
}
async function placePvpBet() {
  if (!pvpRound) { await ensureActivePvpRound(); if (!pvpRound) return notify('Нет связи с базой раундов', 'err'); }
  if (pvpRound.status === 'rolling' || pvpAnimating) return notify('Дождитесь окончания текущего розыгрыша!', 'err');
  const amt = Math.max(1, Number(pvpBetInputVal) || 1);
  if (Number(st.balance) < amt) return notify('Недостаточно GRAM на балансе!', 'err');
  const players = getAggregatedPvpPlayers(), myId = getPvpMyId();
  const existing = players.find(p => String(p.tg_id) === myId);
  const color = existing ? existing.color : PVP_COLORS[players.length % PVP_COLORS.length];
  const uname = st.username || st.first_name || ('ID' + myId.slice(-4));
  st.balance = Number((Number(st.balance) - amt).toFixed(2));
  await syncSave();
  await sbPvpReq('pvp_bets', { method: 'POST', body: JSON.stringify({ round_id: pvpRound.id, tg_id: Number(myId), username: uname, color, amount: amt }) });
  notify(`Ставка ${fmtPrice(amt)} принята!`, 'ok');
  await syncPvpState();
}
async function cancelSoloPvpRound() {
  if (!pvpRound || pvpRound.status !== 'waiting') return;
  const players = getAggregatedPvpPlayers(), myId = getPvpMyId();
  if (players.length !== 1 || String(players[0].tg_id) !== myId) return;
  const refund = players[0].amount;
  await sbPvpReq(`pvp_rounds?id=eq.${pvpRound.id}&status=eq.waiting`, { method: 'PATCH', body: JSON.stringify({ status: 'cancelled' }) });
  st.balance = Number((Number(st.balance) + refund).toFixed(2));
  await syncSave();
  notify(`Раунд отменён, ${fmtPrice(refund)} возвращены!`, 'ok');
  await syncPvpState();
}
function buildVoronoiCells(players, total, W, H) {
  if (!players.length || total <= 0) return [];
  const cx = W / 2, cy = H / 2, rad = Math.min(W, H) * 0.31;
  let accAngle = -Math.PI / 2;
  return players.map(p => {
    const share = p.amount / total, midAngle = accAngle + share * Math.PI;
    accAngle += share * Math.PI * 2;
    return { ...p, share, sx: cx + Math.cos(midAngle) * rad * (1 - share * 0.45), sy: cy + Math.sin(midAngle) * rad * (1 - share * 0.45), weight: Math.pow(share, 0.72) * 140 };
  });
}
function getVoronoiOwnerAt(x, y, sites) {
  let best = null, bestScore = -Infinity;
  for (const s of sites) { const score = s.weight - Math.hypot(x - s.sx, y - s.sy); if (score > bestScore) { bestScore = score; best = s; } }
  return best;
}
function drawPvpVoronoiArena(players, total, puckObj) {
  const cv = document.getElementById('pvpCanvas');
  if (!cv) return;
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  if (!players.length) {
    ctx.fillStyle = '#8f96b3'; ctx.font = '700 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Сделайте первую ставку, чтобы открыть арену', W / 2, H / 2 + 58);
    return;
  }
  const sites = buildVoronoiCells(players, total, W, H), step = 4;
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
    const owner = getVoronoiOwnerAt(x + 2, y + 2, sites);
    if (owner) { ctx.fillStyle = owner.color; ctx.globalAlpha = 0.34; ctx.fillRect(x, y, step, step); }
  }
  ctx.globalAlpha = 1;
  for (const s of sites) {
    ctx.beginPath(); ctx.arc(s.sx, s.sy, 24, 0, Math.PI * 2); ctx.fillStyle = '#141829'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = s.color; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(s.username).slice(0, 2).toUpperCase(), s.sx, s.sy);
    ctx.font = '700 10px sans-serif'; ctx.fillStyle = '#e2e8f0'; ctx.fillText(fmtPrice(s.amount), s.sx, s.sy + 33);
  }
  if (puckObj) {
    ctx.beginPath(); ctx.arc(puckObj.x, puckObj.y, 11, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 16; ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = 3; ctx.strokeStyle = '#7c69ef'; ctx.stroke();
  }
}
async function runPvpPuckRoll(roundObj, players, total) {
  if (pvpAnimating || !players.length) return;
  pvpAnimating = true;
  const cWrap = document.getElementById('pvpCenterCircle');
  if (cWrap) cWrap.style.display = 'none';
  let s = roundObj.seed || 123456;
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  let roll = rnd() * total, winner = players[players.length - 1];
  for (const p of players) { if (roll <= p.amount) { winner = p; break; } roll -= p.amount; }
  const cv = document.getElementById('pvpCanvas'), W = cv ? cv.width : 380, H = cv ? cv.height : 320;
  const sites = buildVoronoiCells(players, total, W, H), winSite = sites.find(x => String(x.tg_id) === String(winner.tg_id)) || sites[0];
  let px = W / 2, py = H / 2; const ang = rnd() * Math.PI * 2; let vx = Math.cos(ang) * 9.5, vy = Math.sin(ang) * 9.5, frames = 0, maxFrames = 170;
  const anim = setInterval(async () => {
    frames++;
    if (frames < maxFrames - 45) {
      px += vx; py += vy;
      if (px < 14 || px > W - 14) { vx = -vx; px = Math.max(14, Math.min(W - 14, px)); }
      if (py < 14 || py > H - 14) { vy = -vy; py = Math.max(14, Math.min(H - 14, py)); }
      vx *= 0.992; vy *= 0.992;
    } else { px += (winSite.sx - px) * 0.11; py += (winSite.sy - py) * 0.11; }
    drawPvpVoronoiArena(players, total, { x: px, y: py });
    if (frames >= maxFrames) {
      clearInterval(anim);
      await sbPvpReq(`pvp_rounds?id=eq.${roundObj.id}&status=eq.rolling`, { method: 'PATCH', body: JSON.stringify({ status: 'finished', winner_tg_id: winner.tg_id, winner_name: winner.username, total_bank: total }) });
      if (String(winner.tg_id) === getPvpMyId()) {
        st.balance = Number((Number(st.balance) + total).toFixed(2));
        if (total > st.best_win) st.best_win = total;
        await syncSave(); notify(`🏆 Вы забрали банк ${fmtPrice(total)}!`, 'ok');
      } else notify(`Победил ${winner.username} (${fmtPrice(total)})`, 'err');
      setTimeout(() => { pvpAnimating = false; syncPvpState(); }, 2200);
    }
  }, 16);
}
function renderPvpPlayersStrip(players, total) {
  const box = document.getElementById('pvpPlayersStrip');
  if (!box) return;
  box.innerHTML = players.map(p => `<div style="min-width:78px;background:#161929;border:1px solid ${p.color};border-radius:10px;padding:6px 8px;text-align:center;"><div style="font-size:11px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.username}</div><div style="font-size:11px;font-weight:900;color:${p.color};">${fmtPrice(p.amount)}</div><div style="font-size:10px;color:#8f96b3;">${total > 0 ? ((p.amount / total) * 100).toFixed(1) : '0'}%</div></div>`).join('');
}
function renderPvpHistory() {
  const box = document.getElementById('pvpHistoryList');
  if (!box) return;
  box.innerHTML = pvpHistory.map(h => `<div style="display:flex;justify-content:space-between;align-items:center;background:#101320;padding:7px 10px;border-radius:9px;font-size:12px;"><span>🏆 <b style="color:#fff;">${h.winner_name || 'Игрок'}</b> <span style="color:#8f96b3;">#${h.id}</span></span><b style="color:#2ed573;">+${fmtPrice(h.total_bank)}</b></div>`).join('') || 'Пока нет завершённых банков';
}
function buildVoronoiCells(players, total, W, H) {
  if (!players.length || total <= 0) return [];
  const cx = W / 2, cy = H / 2, rad = Math.min(W, H) * 0.32;
  let accAngle = -Math.PI / 2;
  return players.map(p => {
    const share = p.amount / total, midAngle = accAngle + share * Math.PI;
    accAngle += share * Math.PI * 2;
    const dist = players.length === 1 ? 82 : rad * (1 - share * 0.35);
    const ang = players.length === 1 ? Math.PI : midAngle;
    return { ...p, share, sx: cx + Math.cos(ang) * dist, sy: cy + Math.sin(ang) * dist, weight: Math.pow(share, 0.72) * 160 };
  });
}

function drawPvpVoronoiArena(players, total, puckObj) {
  const cv = document.getElementById('pvpCanvas');
  if (!cv) return;
  if (cv.clientWidth && cv.width !== cv.clientWidth) cv.width = cv.clientWidth;
  if (cv.clientHeight && cv.height !== cv.clientHeight) cv.height = cv.clientHeight;
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  if (!players.length) {
    ctx.fillStyle = '#8f96b3'; ctx.font = '700 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Сделайте первую ставку, чтобы открыть арену', W / 2, H / 2 + 58);
    return;
  }
  const sites = buildVoronoiCells(players, total, W, H), step = 4;
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
    const owner = getVoronoiOwnerAt(x + 2, y + 2, sites);
    if (owner) { ctx.fillStyle = owner.color; ctx.globalAlpha = 0.34; ctx.fillRect(x, y, step, step); }
  }
  ctx.globalAlpha = 1;
  for (const s of sites) {
    ctx.beginPath(); ctx.arc(s.sx, s.sy, 24, 0, Math.PI * 2); ctx.fillStyle = '#141829'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = s.color; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(s.username).slice(0, 2).toUpperCase(), s.sx, s.sy);
    ctx.font = '700 10px sans-serif'; ctx.fillStyle = '#e2e8f0'; ctx.fillText(fmtPrice(s.amount), s.sx, s.sy + 33);
  }
  if (puckObj) {
    ctx.beginPath(); ctx.arc(puckObj.x, puckObj.y, 11, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 16; ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = 3; ctx.strokeStyle = '#7c69ef'; ctx.stroke();
  }
}
async function syncPvpState() {
  if (pvpAnimating || !document.getElementById('t-pvp')?.classList.contains('on')) return;
  await ensureActivePvpRound();
  if (!pvpRound || pvpAnimating) return;

  const players = getAggregatedPvpPlayers(), total = players.reduce((s, p) => s + p.amount, 0), myId = getPvpMyId();
  const hdr = document.getElementById('pvpHeaderBank');
  if (hdr) hdr.innerText = `Банк #${pvpRound.id} • ${fmtPrice(total)}`;

  const soloCancel = document.getElementById('pvpCancelBtn'), iAmIn = players.some(p => String(p.tg_id) === myId);
  if (soloCancel) soloCancel.style.display = (pvpRound.status === 'waiting' && players.length === 1 && iAmIn) ? 'block' : 'none';

  const tNum = document.getElementById('pvpTimerNum'), tSub = document.getElementById('pvpTimerSub'), cWrap = document.getElementById('pvpCenterCircle');

  if (pvpRound.status === 'waiting') {
    if (cWrap) cWrap.style.display = 'flex';
    if (tNum) tNum.innerText = players.length === 0 ? 'Старт' : '1 / 2';
    if (tSub) tSub.innerText = 'ждём соперника';
    if (players.length >= 2) {
      await sbPvpReq(`pvp_rounds?id=eq.${pvpRound.id}&status=eq.waiting`, { method: 'PATCH', body: JSON.stringify({ status: 'counting', started_at: new Date().toISOString() }) });
    }
  } else if (pvpRound.status === 'counting') {
    if (cWrap) cWrap.style.display = 'flex';
    const elapsed = (Date.now() - new Date(pvpRound.started_at).getTime()) / 1000, left = Math.max(0, Math.ceil(30 - elapsed));
    if (tNum) tNum.innerText = left;
    if (tSub) tSub.innerText = 'секунд';
    if (left <= 0) {
      await sbPvpReq(`pvp_rounds?id=eq.${pvpRound.id}&status=eq.counting`, { method: 'PATCH', body: JSON.stringify({ status: 'rolling', total_bank: total }) });
      runPvpPuckRoll(pvpRound, players, total);
      return;
    }
  } else if (pvpRound.status === 'rolling') {
    runPvpPuckRoll(pvpRound, players, total);
    return;
  }

  renderPvpPlayersStrip(players, total); renderPvpHistory(); updatePvpCalc();
  drawPvpVoronoiArena(players, total, null, []);
}

function buildVoronoiCells(players, total, W, H) {
  if (!players.length || total <= 0) return [];
  const cx = W / 2, cy = H / 2, rx = W * 0.27, ry = H * 0.25;
  let accAngle = -Math.PI * 0.75;
  return players.map((p, idx) => {
    const share = p.amount / total, midAngle = accAngle + share * Math.PI;
    accAngle += share * Math.PI * 2;
    const spread = players.length === 1 ? 0.55 : (1.15 - share * 0.45);
    const sx = players.length === 1 ? cx - 95 : cx + Math.cos(midAngle) * rx * spread;
    const sy = players.length === 1 ? cy : cy + Math.sin(midAngle) * ry * spread;
    return { ...p, share, sx, sy, weight: Math.pow(share, 0.72) * (Math.min(W, H) * 0.58) };
  });
}

function drawPvpVoronoiArena(players, total, puckObj, trail = []) {
  const cv = document.getElementById('pvpCanvas');
  if (!cv) return;
  if (cv.clientWidth && cv.width !== cv.clientWidth) cv.width = cv.clientWidth;
  if (cv.clientHeight && cv.height !== cv.clientHeight) cv.height = cv.clientHeight;
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  if (!players.length) {
    ctx.fillStyle = '#8f96b3'; ctx.font = '700 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Сделайте первую ставку, чтобы открыть арену', W / 2, H / 2 + 58);
    return;
  }
  const sites = buildVoronoiCells(players, total, W, H), step = 4;
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
    const owner = getVoronoiOwnerAt(x + 2, y + 2, sites);
    if (owner) { ctx.fillStyle = owner.color; ctx.globalAlpha = 0.36; ctx.fillRect(x, y, step, step); }
  }
  ctx.globalAlpha = 1;
  for (const s of sites) {
    ctx.beginPath(); ctx.arc(s.sx, s.sy, 25, 0, Math.PI * 2); ctx.fillStyle = '#141829'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = s.color; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(s.username).slice(0, 2).toUpperCase(), s.sx, s.sy);
    ctx.font = '700 10px sans-serif'; ctx.fillStyle = '#e2e8f0'; ctx.fillText(fmtPrice(s.amount), s.sx, s.sy + 34);
  }
  if (trail.length > 1) {
    for (let i = 1; i < trail.length; i++) {
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.strokeStyle = `rgba(255, 255, 255, ${(i / trail.length) * 0.55})`;
      ctx.lineWidth = (i / trail.length) * 10;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
  if (puckObj) {
    ctx.beginPath(); ctx.arc(puckObj.x, puckObj.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 18; ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = 3; ctx.strokeStyle = '#7c69ef'; ctx.stroke();
  }
}

async function runPvpPuckRoll(roundObj, players, total) {
  if (pvpAnimating || !players.length) return;
  pvpAnimating = true;
  const cWrap = document.getElementById('pvpCenterCircle');
  if (cWrap) cWrap.style.display = 'none';

  let s = roundObj.seed || 123456;
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  let roll = rnd() * total, winner = players[players.length - 1];
  for (const p of players) { if (roll <= p.amount) { winner = p; break; } roll -= p.amount; }

  const cv = document.getElementById('pvpCanvas'), W = cv ? (cv.clientWidth || cv.width) : 380, H = cv ? (cv.clientHeight || cv.height) : 290;
  const sites = buildVoronoiCells(players, total, W, H), winSite = sites.find(x => String(x.tg_id) === String(winner.tg_id)) || sites[0];

  let px = W / 2, py = H / 2;
  const ang = rnd() * Math.PI * 2;
  let vx = Math.cos(ang) * 11, vy = Math.sin(ang) * 11;
  let frames = 0, maxFrames = 210, trail = [];

  const anim = setInterval(async () => {
    frames++;
    if (frames < maxFrames - 55) {
      px += vx; py += vy;
      if (px < 16 || px > W - 16) { vx = -vx; px = Math.max(16, Math.min(W - 16, px)); }
      if (py < 16 || py > H - 16) { vy = -vy; py = Math.max(16, Math.min(H - 16, py)); }
      vx *= 0.994; vy *= 0.994;
    } else {
      px += (winSite.sx - px) * 0.09;
      py += (winSite.sy - py) * 0.09;
    }
    trail.push({ x: px, y: py });
    if (trail.length > 16) trail.shift();
    drawPvpVoronoiArena(players, total, { x: px, y: py }, trail);

    if (frames >= maxFrames) {
      clearInterval(anim);
      await sbPvpReq(`pvp_rounds?id=eq.${roundObj.id}&status=eq.rolling`, { method: 'PATCH', body: JSON.stringify({ status: 'finished', winner_tg_id: winner.tg_id, winner_name: winner.username, total_bank: total }) });
      if (String(winner.tg_id) === getPvpMyId()) {
        st.balance = Number((Number(st.balance) + total).toFixed(2));
        if (total > st.best_win) st.best_win = total;
        await syncSave();
        notify(`🏆 Вы забрали банк ${fmtPrice(total)}!`, 'ok');
      } else {
        notify(`Победил ${winner.username} (${fmtPrice(total)})`, 'err');
      }
      setTimeout(() => { pvpAnimating = false; syncPvpState(); }, 2500);
    }
  }, 16);
}
async function placePvpBet() {
  if (!pvpRound) { await ensureActivePvpRound(); if (!pvpRound) return notify('Нет связи с базой раундов', 'err'); }
  if (pvpRound.status === 'rolling' || pvpAnimating) return notify('Дождитесь окончания текущего розыгрыша!', 'err');
  const amt = Math.max(1, Number(pvpBetInputVal) || 1);
  if (Number(st.balance) < amt) return notify('Недостаточно GRAM на балансе!', 'err');
  const players = getAggregatedPvpPlayers(), myId = getPvpMyId();
  const existing = players.find(p => String(p.tg_id) === myId);
  const color = existing ? existing.color : PVP_COLORS[players.length % PVP_COLORS.length];
  const uname = st.username || st.first_name || ('ID' + myId.slice(-4));
  st.balance = Number((Number(st.balance) - amt).toFixed(2));
  st.turnover = Number((Number(st.turnover || 0) + amt).toFixed(2));
  await syncSave();
  await sbPvpReq('pvp_bets', { method: 'POST', body: JSON.stringify({ round_id: pvpRound.id, tg_id: Number(myId), username: uname, color, amount: amt }) });
  notify(`Ставка ${fmtPrice(amt)} принята!`, 'ok');
  await syncPvpState();
}
