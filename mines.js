// === ЧАСТЬ 2: ИНТЕРФЕЙС, РУЧНОЙ/АВТО РЕЖИМЫ И ТАБЛИЦА КОЭФФИЦИЕНТОВ «МИН» ===
window.mState = {
  betType: 'BAL', mode: 'MANUAL', betGram: 10, nftIdx: -1, mines: 3,
  turbo: false, active: false, autoRunning: false, autoRounds: 5,
  autoSelected: [], board: [], opened: [], lockedBetGram: 0
};
function buildMinesScreen() {
  const root = document.getElementById('dynamic-root');
  if (!root || document.getElementById('t-mines')) return;

  const tab = document.createElement('div');
  tab.className = 'tab';
  tab.id = 't-mines';
  tab.innerHTML = `
    <div class="m-wrap">
      <div class="m-top">
        <button class="b2" style="flex:0;padding:6px 12px" onclick="swTab('games')">← Назад</button>
        <div class="m-mult-pill" id="mMultPill">×1.00 → 0</div>
        <div style="display:flex;gap:6px">
          <button class="b2" id="mTurboBtn" style="flex:0;padding:6px 10px" onclick="toggleMinesTurbo()" title="Быстрый режим">⚡</button>
          <button class="b2" style="flex:0;padding:6px 10px" onclick="openMinesInfo()" title="Таблица коэффициентов">❓</button>
        </div>
      </div>

      <div class="m-grid" id="mGrid"></div>

      <div class="m-panel">
        <div class="m-seg">
          <button id="mTabBal" class="on" onclick="setMinesBetType('BAL')">💎 Балансом</button>
          <button id="mTabNft" onclick="setMinesBetType('NFT')">🎁 Подарком</button>
        </div>

        <div id="mBalControls">
          <div class="m-bet-row">
            <span id="mCurSym" style="font-size:15px">💎</span>
            <input type="number" id="mBetInp" value="10" oninput="onMinesBetInput()">
            <button class="m-qbtn" onclick="mulMinesBet(0.5)">½</button>
            <button class="m-qbtn" onclick="mulMinesBet(2)">2×</button>
            <button class="m-qbtn" onclick="maxMinesBet()">МАКС</button>
          </div>
        </div>

        <div id="mNftControls" style="display:none">
          <div class="m-nft-bar" id="mNftList"></div>
        </div>

        <div style="display:flex;gap:8px;align-items:center">
          <div class="m-cnt-box" style="flex:1">
            <span style="font-size:12px;color:var(--hint);font-weight:800">💣 Мин:</span>
            <div style="display:flex;align-items:center;gap:10px">
              <button class="m-qbtn" style="padding:5px 10px;font-size:14px" onclick="changeMinesCount(-1)">−</button>
              <b id="mMinesLbl" style="font-size:15px;min-width:20px;text-align:center">3</b>
              <button class="m-qbtn" style="padding:5px 10px;font-size:14px" onclick="changeMinesCount(1)">+</button>
            </div>
          </div>

          <div class="m-seg" style="flex:1;margin:0">
            <button id="mModeMan" class="on" onclick="setMinesMode('MANUAL')">Ручная</button>
            <button id="mModeAuto" onclick="setMinesMode('AUTO')">Авто</button>
          </div>
        </div>

        <div id="mAutoControls" style="display:none">
          <div class="m-cnt-box">
            <span style="font-size:12px;color:var(--hint);font-weight:800">Раундов авто-игры:</span>
            <div style="display:flex;align-items:center;gap:8px">
              <button class="m-qbtn" onclick="changeAutoRounds(-5)">−5</button>
              <b id="mAutoRoundsLbl" style="font-size:14px">5</b>
              <button class="m-qbtn" onclick="changeAutoRounds(5)">+5</button>
            </div>
          </div>
        </div>

        <button class="btn" id="mMainBtn" onclick="onMinesMainClick()">Начать игру</button>
      </div>
    </div>
  `;
  root.appendChild(tab);

  const infoMod = document.createElement('div');
  infoMod.className = 'modal';
  infoMod.id = 'minesInfoMod';
  infoMod.innerHTML = `
    <div class="box">
      <h3 style="margin:0 0 8px">💣 Множители и шансы (<span id="mInfoMinesCnt">3</span> мин)</h3>
      <p style="font-size:12px;color:var(--hint);margin:0 0 10px">Открывай кристаллы 💎 и забирай выигрыш в любой момент до попадания на мину.</p>
      <div id="mOddsTable" style="max-height:46vh;overflow-y:auto;display:flex;flex-direction:column;gap:6px"></div>
      <button class="btn" style="margin-top:12px" onclick="cMod('minesInfoMod')">Понятно</button>
    </div>
  `;
  root.appendChild(infoMod);
}

function renderMinesUI() {
  buildMinesScreen();
  const s = window.mState;
  const isStars = (typeof displayCurrency !== 'undefined' && displayCurrency === 'STARS');
  const symEl = document.getElementById('mCurSym');
  if (symEl) symEl.innerText = isStars ? '⭐' : '💎';

  const inp = document.getElementById('mBetInp');
  if (inp && document.activeElement !== inp) {
    inp.value = isStars ? Math.round(s.betGram * starRate) : s.betGram;
  }

  document.getElementById('mMinesLbl').innerText = s.mines;
  document.getElementById('mAutoRoundsLbl').innerText = s.autoRounds;
  document.getElementById('mTabBal').classList.toggle('on', s.betType === 'BAL');
  document.getElementById('mTabNft').classList.toggle('on', s.betType === 'NFT');
  document.getElementById('mBalControls').style.display = s.betType === 'BAL' ? 'block' : 'none';
  document.getElementById('mNftControls').style.display = s.betType === 'NFT' ? 'block' : 'none';
  document.getElementById('mModeMan').classList.toggle('on', s.mode === 'MANUAL');
  document.getElementById('mModeAuto').classList.toggle('on', s.mode === 'AUTO');
  document.getElementById('mAutoControls').style.display = s.mode === 'AUTO' ? 'block' : 'none';

  const tb = document.getElementById('mTurboBtn');
  if (tb) { tb.style.background = s.turbo ? 'var(--gold)' : 'var(--card2)'; tb.style.color = s.turbo ? '#000' : '#fff'; }

  // Список NFT для ставки подарком
  if (s.betType === 'NFT') {
    const bar = document.getElementById('mNftList');
    if (!st.inv || st.inv.length === 0) {
      bar.innerHTML = '<div style="font-size:12px;color:var(--hint);padding:6px">В инвентаре нет подарков</div>';
    } else {
      if (s.nftIdx < 0 || s.nftIdx >= st.inv.length) s.nftIdx = 0;
      bar.innerHTML = st.inv.map((it, idx) => `
        <div class="m-nft-chip ${idx === s.nftIdx ? 'on' : ''}" onclick="selectMinesNft(${idx})">
          <img src="${it.img}">
          <div><div>${it.name}</div><div style="color:var(--gold);font-size:11px">${fmtPrice(it.price)}</div></div>
        </div>
      `).join('');
    }
  }

  // Плашка множителя сверху
  const baseBet = s.active ? s.lockedBetGram : getCurrentMinesBetGram();
  const curMult = s.active ? calcMinesMult(s.mines, s.opened.length) : calcMinesMult(s.mines, 1);
  const nextMult = calcMinesMult(s.mines, s.opened.length + 1);
  const potWin = baseBet * curMult;
  document.getElementById('mMultPill').innerText = s.active
    ? `×${curMult.toFixed(2)} → ${fmtPrice(potWin)} (след. ×${nextMult.toFixed(2)})`
    : `1-й шаг: ×${curMult.toFixed(2)} → ${fmtPrice(baseBet * curMult)}`;

  // Отрисовка сетки 5x5
  const gridEl = document.getElementById('mGrid');
  let cellsHtml = '';
  for (let i = 0; i < 25; i++) {
    const isOpened = s.opened.includes(i);
    const isAutoSel = (s.mode === 'AUTO' && !s.active && s.autoSelected.includes(i));
    let cls = 'm-cell';
    let icon = '';

    if (s.active) {
      if (isOpened) {
        cls += ' gem';
        icon = '💎';
      }
    } else if (s.board.length === 25) {
      // Показ всего поля после завершения раунда
      if (isOpened && s.board[i] === 'mine') { cls += ' boom'; icon = '💣'; }
      else if (isOpened && s.board[i] === 'gem') { cls += ' gem'; icon = '💎'; }
      else { cls += ' dim'; icon = s.board[i] === 'mine' ? '💣' : '💎'; }
    } else if (isAutoSel) {
      cls += ' auto-sel';
      icon = '🎯';
    }

    cellsHtml += `<div class="${cls}" onclick="onMinesCellClick(${i})">${icon}</div>`;
  }
  gridEl.innerHTML = cellsHtml;

  // Главная кнопка действия
  const btn = document.getElementById('mMainBtn');
  if (s.autoRunning) {
    btn.style.background = 'var(--red)';
    btn.innerText = '⏹ Остановить авто-игру';
  } else if (s.active) {
    btn.style.background = 'linear-gradient(135deg,#2ed573,#10ac84)';
    btn.style.color = '#000';
    btn.disabled = s.opened.length === 0;
    btn.innerText = s.opened.length === 0 ? 'Открой любую клетку' : `Забрать ${fmtPrice(potWin)}`;
  } else {
    btn.style.background = 'linear-gradient(135deg,#8b78ff,#6c5ce7)';
    btn.style.color = '#fff';
    btn.disabled = false;
    btn.innerText = s.mode === 'AUTO' ? `Запустить авто (${s.autoRounds} раундов)` : 'Начать игру';
  }
}

function getCurrentMinesBetGram() {
  const s = window.mState;
  if (s.betType === 'NFT') {
    return (st.inv && st.inv[s.nftIdx]) ? Number(st.inv[s.nftIdx].price) : 0;
  }
  return Number(s.betGram) || 0;
}

window.toggleMinesTurbo = function() {
  mState.turbo = !mState.turbo;
  notify(mState.turbo ? '⚡ Быстрый режим в «Минах» включён' : 'Обычный режим', 'ok');
  renderMinesUI();
};

window.openMinesInfo = function() {
  const m = mState.mines;
  document.getElementById('mInfoMinesCnt').innerText = m;
  const maxSafe = 25 - m;
  let html = '';
  for (let k = 1; k <= maxSafe; k++) {
    const mult = calcMinesMult(m, k);
    let prob = 1;
    for (let i = 0; i < k; i++) prob *= (25 - m - i) / (25 - i);
    html += `<div class="stat-row"><span>Шаг ${k} (${(prob * 100).toFixed(1)}%)</span><b style="color:var(--gold)">×${mult.toFixed(2)}</b></div>`;
  }
  document.getElementById('mOddsTable').innerHTML = html;
  document.getElementById('minesInfoMod').classList.add('on');
};

window.setMinesBetType = function(t) {
  if (mState.active || mState.autoRunning) return;
  mState.betType = t;
  renderMinesUI();
};

window.selectMinesNft = function(idx) {
  if (mState.active || mState.autoRunning) return;
  mState.nftIdx = idx;
  renderMinesUI();
};

window.onMinesBetInput = function() {
  if (mState.active || mState.autoRunning) return;
  const val = parseFloat(document.getElementById('mBetInp').value) || 0;
  const isStars = (typeof displayCurrency !== 'undefined' && displayCurrency === 'STARS');
  mState.betGram = isStars ? Number((val / starRate).toFixed(2)) : val;
  renderMinesUI();
};

window.mulMinesBet = function(k) {
  if (mState.active || mState.autoRunning) return;
  mState.betGram = Math.max(1, Number((mState.betGram * k).toFixed(1)));
  renderMinesUI();
};

window.maxMinesBet = function() {
  if (mState.active || mState.autoRunning) return;
  mState.betGram = Math.max(1, Number(Number(st.balance).toFixed(1)));
  renderMinesUI();
};

window.changeMinesCount = function(d) {
  if (mState.active || mState.autoRunning) return;
  mState.mines = Math.max(1, Math.min(24, mState.mines + d));
  if (mState.autoSelected.length > 25 - mState.mines) mState.autoSelected = [];
  renderMinesUI();
};

window.setMinesMode = function(mode) {
  if (mState.active || mState.autoRunning) return;
  mState.mode = mode;
  mState.board = [];
  renderMinesUI();
};

window.changeAutoRounds = function(d) {
  if (mState.autoRunning) return;
  mState.autoRounds = Math.max(1, Math.min(50, mState.autoRounds + d));
  renderMinesUI();
};

function generateMinesBoard(minesCnt) {
  const arr = Array(25).fill('gem');
  let placed = 0;
  while (placed < minesCnt) {
    const r = Math.floor(Math.random() * 25);
    if (arr[r] !== 'mine') { arr[r] = 'mine'; placed++; }
  }
  return arr;
}

async function chargeMinesBet() {
  const s = window.mState;
  const bet = getCurrentMinesBetGram();
  if (bet <= 0) { notify('Укажи ставку или выбери подарок!', 'err'); return false; }

  if (s.betType === 'NFT') {
    if (!st.inv || !st.inv[s.nftIdx]) { notify('Подарок не найден!', 'err'); return false; }
    st.inv.splice(s.nftIdx, 1);
  } else {
    if (Number(st.balance) < bet) { notify(`Не хватает средств! Нужно ${fmtPrice(bet)}`, 'err'); return false; }
    st.balance = Number(st.balance) - bet;
  }

  st.turnover = Number(st.turnover) + bet;
  if (st.referrer_id) {
    try {
      const rr = await sbReq('players?id=eq.' + st.referrer_id);
      if (rr && rr.length > 0) {
        const b = Number((bet * 0.1).toFixed(2));
        await sbReq('players?id=eq.' + st.referrer_id, 'PATCH', {
          balance: Number(rr[0].balance) + b,
          ref_earned: Number(rr[0].ref_earned || 0) + b
        });
      }
    } catch (e) {}
  }
  s.lockedBetGram = bet;
  await syncSave();
  return true;
}
window.onMinesMainClick = async function() {
  const s = window.mState;
  if (s.autoRunning) {
    s.autoRunning = false;
    renderMinesUI();
    return;
  }

  if (s.active) {
    if (s.opened.length === 0) return;
    const win = Number((s.lockedBetGram * calcMinesMult(s.mines, s.opened.length)).toFixed(2));
    s.active = false;
    st.balance = Number(st.balance) + win;
    if (win > st.best_win) st.best_win = win;
    notify(`💎 Забрано в «Минах»: +${fmtPrice(win)}!`, 'ok');
    await syncSave();
    renderMinesUI();
    return;
  }

  if (s.mode === 'AUTO') {
    if (s.autoSelected.length === 0) { notify('Выбери хотя бы 1 клетку на поле для авто-игры!', 'err'); return; }
    runMinesAutoLoop();
    return;
  }

  if (!(await chargeMinesBet())) return;
  s.board = generateMinesBoard(s.mines);
  s.opened = [];
  s.active = true;
  renderMinesUI();
};

window.onMinesCellClick = async function(idx) {
  const s = window.mState;
  if (s.autoRunning) return;

  if (!s.active) {
    if (s.mode === 'AUTO') {
      const pos = s.autoSelected.indexOf(idx);
      if (pos >= 0) s.autoSelected.splice(pos, 1);
      else if (s.autoSelected.length < 25 - s.mines) s.autoSelected.push(idx);
      else notify('Выбрано максимум безопасных клеток!', 'err');
      renderMinesUI();
    }
    return;
  }

  if (s.opened.includes(idx)) return;
  s.opened.push(idx);

  if (s.board[idx] === 'mine') {
    s.active = false;
    notify('💥 Бабах! Ты попал на мину.', 'err');
    renderMinesUI();
    return;
  }

  if (s.opened.length >= 25 - s.mines) {
    const win = Number((s.lockedBetGram * calcMinesMult(s.mines, s.opened.length)).toFixed(2));
    s.active = false;
    st.balance = Number(st.balance) + win;
    if (win > st.best_win) st.best_win = win;
    notify(`🏆 Все алмазы найдены! +${fmtPrice(win)}!`, 'ok');
    await syncSave();
  }
  renderMinesUI();
};

async function runMinesAutoLoop() {
  const s = window.mState;
  s.autoRunning = true;
  let left = s.autoRounds;
  renderMinesUI();

  while (s.autoRunning && left > 0) {
    if (!(await chargeMinesBet())) break;
    s.board = generateMinesBoard(s.mines);
    s.opened = [];
    let hitMine = false;

    for (let cell of s.autoSelected) {
      s.opened.push(cell);
      if (s.board[cell] === 'mine') {
        hitMine = true;
        break;
      }
    }

    if (!hitMine && s.opened.length > 0) {
      const win = Number((s.lockedBetGram * calcMinesMult(s.mines, s.opened.length)).toFixed(2));
      st.balance = Number(st.balance) + win;
      if (win > st.best_win) st.best_win = win;
      await syncSave();
    }

    left--;
    renderMinesUI();
    await new Promise(r => setTimeout(r, s.turbo ? 260 : 650));
  }

  s.autoRunning = false;
  renderMinesUI();
  notify('Авто-игра в «Минах» завершена!', 'ok');
}

const prevSelGForMines = window.selG;
window.selG = function(id, n, o, u) {
  if (id === 'mines') {
    if (!u) { notify(`❌ Игра «${n}» закрыта! (${o})`, 'err'); return; }
    swTab('mines');
    renderMinesUI();
    return;
  }
  if (prevSelGForMines) prevSelGForMines(id, n, o, u);
};

const prevUiForMines = window.ui;
window.ui = function() {
  if (prevUiForMines) prevUiForMines();
  if (document.getElementById('t-mines')?.classList.contains('on')) renderMinesUI();
};
if (!window.mState) {
  window.mState = {
    betType: 'BAL', mode: 'MANUAL', betGram: 10, nftIdx: -1, mines: 3,
    turbo: false, active: false, autoRunning: false, autoRounds: 5,
    autoSelected: [], board: [], opened: [], lockedBetGram: 0
  };
}
if (!window.calcMinesMult) {
  window.calcMinesMult = function(minesCount, gemsOpened) {
    if (gemsOpened <= 0) return 1.0;
    let prob = 1.0;
    for (let i = 0; i < gemsOpened; i++) prob *= (25 - minesCount - i) / (25 - i);
    return Number((0.96 / prob).toFixed(2));
  };
}
// === ГАРАНТИРОВАННАЯ ОТРИСОВКА ЭКРАНА «💣 МИНЫ» ===
function ensureMinesReady() {
  const root = document.getElementById('dynamic-root');
  if (!root) return;
  if (!document.getElementById('t-mines')) {
    const tab = document.createElement('div');
    tab.className = 'tab';
    tab.id = 't-mines';
    tab.innerHTML = `
      <div class="m-wrap">
        <div class="m-top">
          <button class="b2" style="flex:0;padding:6px 12px" onclick="swTab('games')">← Назад</button>
          <div class="m-mult-pill" id="mMultPill">×1.00 → 0</div>
          <div style="display:flex;gap:6px">
            <button class="b2" id="mTurboBtn" style="flex:0;padding:6px 10px" onclick="toggleMinesTurbo()">⚡</button>
            <button class="b2" style="flex:0;padding:6px 10px" onclick="openMinesInfo()">❓</button>
          </div>
        </div>
        <div class="m-grid" id="mGrid"></div>
        <div class="m-panel">
          <div class="m-seg">
            <button id="mTabBal" class="on" onclick="setMinesBetType('BAL')">💎 Балансом</button>
            <button id="mTabNft" onclick="setMinesBetType('NFT')">🎁 Подарком</button>
          </div>
          <div id="mBalControls">
            <div class="m-bet-row">
              <span id="mCurSym" style="font-size:15px">💎</span>
              <input type="number" id="mBetInp" value="10" oninput="onMinesBetInput()">
              <button class="m-qbtn" onclick="mulMinesBet(0.5)">½</button>
              <button class="m-qbtn" onclick="mulMinesBet(2)">2×</button>
              <button class="m-qbtn" onclick="maxMinesBet()">МАКС</button>
            </div>
          </div>
          <div id="mNftControls" style="display:none"><div class="m-nft-bar" id="mNftList"></div></div>
          <div style="display:flex;gap:8px;align-items:center">
            <div class="m-cnt-box" style="flex:1">
              <span style="font-size:12px;color:var(--hint);font-weight:800">💣 Мин:</span>
              <div style="display:flex;align-items:center;gap:10px">
                <button class="m-qbtn" style="padding:5px 10px;font-size:14px" onclick="changeMinesCount(-1)">−</button>
                <b id="mMinesLbl" style="font-size:15px;min-width:20px;text-align:center">3</b>
                <button class="m-qbtn" style="padding:5px 10px;font-size:14px" onclick="changeMinesCount(1)">+</button>
              </div>
            </div>
            <div class="m-seg" style="flex:1;margin:0">
              <button id="mModeMan" class="on" onclick="setMinesMode('MANUAL')">Ручная</button>
              <button id="mModeAuto" onclick="setMinesMode('AUTO')">Авто</button>
            </div>
          </div>
          <div id="mAutoControls" style="display:none">
            <div class="m-cnt-box">
              <span style="font-size:12px;color:var(--hint);font-weight:800">Раундов авто-игры:</span>
              <div style="display:flex;align-items:center;gap:8px">
                <button class="m-qbtn" onclick="changeAutoRounds(-5)">−5</button>
                <b id="mAutoRoundsLbl" style="font-size:14px">5</b>
                <button class="m-qbtn" onclick="changeAutoRounds(5)">+5</button>
              </div>
            </div>
          </div>
          <button class="btn" id="mMainBtn" onclick="onMinesMainClick()">Начать игру</button>
        </div>
      </div>
    `;
    root.appendChild(tab);
  }
  if (!document.getElementById('minesInfoMod')) {
    const infoMod = document.createElement('div');
    infoMod.className = 'modal';
    infoMod.id = 'minesInfoMod';
    infoMod.innerHTML = `
      <div class="box">
        <h3 style="margin:0 0 8px">💣 Множители и шансы (<span id="mInfoMinesCnt">3</span> мин)</h3>
        <div id="mOddsTable" style="max-height:46vh;overflow-y:auto;display:flex;flex-direction:column;gap:6px"></div>
        <button class="btn" style="margin-top:12px" onclick="cMod('minesInfoMod')">Понятно</button>
      </div>
    `;
    root.appendChild(infoMod);
  }
}

window.renderMinesUI = function() {
  ensureMinesReady();
  const s = window.mState;
  const isStars = (typeof displayCurrency !== 'undefined' && displayCurrency === 'STARS');
  document.getElementById('mCurSym').innerText = isStars ? '⭐' : '💎';
  const inp = document.getElementById('mBetInp');
  if (inp && document.activeElement !== inp) inp.value = isStars ? Math.round(s.betGram * starRate) : s.betGram;
  document.getElementById('mMinesLbl').innerText = s.mines;
  document.getElementById('mAutoRoundsLbl').innerText = s.autoRounds;
  document.getElementById('mTabBal').classList.toggle('on', s.betType === 'BAL');
  document.getElementById('mTabNft').classList.toggle('on', s.betType === 'NFT');
  document.getElementById('mBalControls').style.display = s.betType === 'BAL' ? 'block' : 'none';
  document.getElementById('mNftControls').style.display = s.betType === 'NFT' ? 'block' : 'none';
  document.getElementById('mModeMan').classList.toggle('on', s.mode === 'MANUAL');
  document.getElementById('mModeAuto').classList.toggle('on', s.mode === 'AUTO');
  document.getElementById('mAutoControls').style.display = s.mode === 'AUTO' ? 'block' : 'none';

  const tb = document.getElementById('mTurboBtn');
  if (tb) { tb.style.background = s.turbo ? 'var(--gold)' : 'var(--card2)'; tb.style.color = s.turbo ? '#000' : '#fff'; }

  if (s.betType === 'NFT') {
    const bar = document.getElementById('mNftList');
    if (!st.inv || st.inv.length === 0) bar.innerHTML = '<div style="font-size:12px;color:var(--hint);padding:6px">В инвентаре нет подарков</div>';
    else {
      if (s.nftIdx < 0 || s.nftIdx >= st.inv.length) s.nftIdx = 0;
      bar.innerHTML = st.inv.map((it, idx) => `<div class="m-nft-chip ${idx === s.nftIdx ? 'on' : ''}" onclick="selectMinesNft(${idx})"><img src="${it.img}"><div><div>${it.name}</div><div style="color:var(--gold);font-size:11px">${fmtPrice(it.price)}</div></div></div>`).join('');
    }
  }

  const baseBet = s.active ? s.lockedBetGram : getCurrentMinesBetGram();
  const curMult = s.active ? calcMinesMult(s.mines, s.opened.length) : calcMinesMult(s.mines, 1);
  const nextMult = calcMinesMult(s.mines, s.opened.length + 1);
  const potWin = baseBet * curMult;
  document.getElementById('mMultPill').innerText = s.active
    ? `×${curMult.toFixed(2)} → ${fmtPrice(potWin)} (след. ×${nextMult.toFixed(2)})`
    : `1-й шаг: ×${curMult.toFixed(2)} → ${fmtPrice(baseBet * curMult)}`;

  let cellsHtml = '';
  for (let i = 0; i < 25; i++) {
    const isOpened = s.opened.includes(i);
    const isAutoSel = (s.mode === 'AUTO' && !s.active && s.autoSelected.includes(i));
    let cls = 'm-cell', icon = '';
    if (s.active) { if (isOpened) { cls += ' gem'; icon = '💎'; } }
    else if (s.board.length === 25) {
      if (isOpened && s.board[i] === 'mine') { cls += ' boom'; icon = '💣'; }
      else if (isOpened && s.board[i] === 'gem') { cls += ' gem'; icon = '💎'; }
      else { cls += ' dim'; icon = s.board[i] === 'mine' ? '💣' : '💎'; }
    } else if (isAutoSel) { cls += ' auto-sel'; icon = '🎯'; }
    cellsHtml += `<div class="${cls}" onclick="onMinesCellClick(${i})">${icon}</div>`;
  }
  document.getElementById('mGrid').innerHTML = cellsHtml;

  const btn = document.getElementById('mMainBtn');
  if (s.autoRunning) { btn.style.background = 'var(--red)'; btn.innerText = '⏹ Остановить авто-игру'; }
  else if (s.active) {
    btn.style.background = 'linear-gradient(135deg,#2ed573,#10ac84)'; btn.style.color = '#000';
    btn.disabled = s.opened.length === 0;
    btn.innerText = s.opened.length === 0 ? 'Открой любую клетку' : `Забрать ${fmtPrice(potWin)}`;
  } else {
    btn.style.background = 'linear-gradient(135deg,#8b78ff,#6c5ce7)'; btn.style.color = '#fff';
    btn.disabled = false;
    btn.innerText = s.mode === 'AUTO' ? `Запустить авто (${s.autoRounds} раундов)` : 'Начать игру';
  }
};
window.selG = function(id, n, o, u) {
  if (id === 'mines') {
    if (!u) { notify(`❌ Игра «${n}» закрыта! (${o})`, 'err'); return; }
    ensureMinesReady();
    renderMinesUI();
    swTab('mines');
    return;
  }
  if (typeof prevSelGForMines === 'function') prevSelGForMines(id, n, o, u);
};
// === ПРИНУДИТЕЛЬНЫЕ СТИЛИ ДЛЯ «💣 МИН» (СЕТКА 5x5 И ПАНЕЛЬ) ===
(function() {
  const mCss = document.createElement('style');
  mCss.textContent = `
    .m-wrap{max-width:440px;margin:0 auto;display:flex;flex-direction:column;gap:12px}
    .m-top{display:flex;justify-content:space-between;align-items:center;background:var(--card);padding:10px 14px;border-radius:16px;border:1px solid #2a2f47;gap:8px}
    .m-mult-pill{background:var(--card2);padding:6px 12px;border-radius:12px;font-weight:800;font-size:12px;color:var(--gold);border:1px solid rgba(254,202,87,.25);text-align:center;flex:1}
    .m-grid{display:grid!important;grid-template-columns:repeat(5,1fr)!important;gap:8px!important;background:var(--card);padding:12px;border-radius:20px;border:1px solid #2a2f47;width:100%}
    .m-cell{aspect-ratio:1/1!important;min-height:52px;background:var(--card2);border:1px solid #353b59;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:26px;cursor:pointer;transition:transform .12s,background .15s,border-color .15s;box-shadow:0 4px 0 #151826}
    .m-cell:hover{border-color:var(--acc)}
    .m-cell:active{transform:translateY(2px)}
    .m-cell.auto-sel{border:2px solid var(--acc);background:rgba(124,105,239,.25)}
    .m-cell.gem{background:linear-gradient(180deg,#1b3b2b,#132a1f);border-color:var(--green);box-shadow:0 0 14px rgba(46,213,115,.25);cursor:default}
    .m-cell.boom{background:linear-gradient(180deg,#4a1920,#2e0f14);border-color:var(--red);box-shadow:0 0 16px rgba(255,71,87,.35);cursor:default}
    .m-cell.dim{opacity:.42;cursor:default}
    .m-panel{background:var(--card);padding:14px;border-radius:20px;border:1px solid #2a2f47;display:flex;flex-direction:column;gap:10px}
    .m-seg{display:flex;background:var(--bg);padding:4px;border-radius:14px;gap:4px}
    .m-seg button{flex:1;padding:8px;border:none;border-radius:10px;background:transparent;color:var(--hint);font-weight:800;font-size:12px;cursor:pointer}
    .m-seg button.on{background:var(--card2);color:#fff}
    .m-bet-row{display:flex;align-items:center;gap:6px;background:var(--bg);padding:8px 12px;border-radius:14px;border:1px solid #2a2f47}
    .m-bet-row input{flex:1;min-width:0;background:transparent;border:none;color:#fff;font-weight:800;font-size:15px;outline:none}
    .m-qbtn{padding:6px 10px;border:none;border-radius:8px;background:var(--card2);color:#cfd6f2;font-weight:800;font-size:11px;cursor:pointer}
    .m-cnt-box{display:flex;align-items:center;justify-content:space-between;background:var(--bg);padding:8px 12px;border-radius:14px;border:1px solid #2a2f47}
    .m-nft-bar{display:flex;gap:8px;overflow-x:auto;padding:4px 0}
    .m-nft-chip{flex-shrink:0;display:flex;align-items:center;gap:6px;padding:6px 10px;border-radius:12px;background:var(--bg);border:1px solid #2a2f47;cursor:pointer;font-size:12px;font-weight:700}
    .m-nft-chip.on{border-color:var(--gold);background:rgba(254,202,87,.15)}
    .m-nft-chip img{width:28px;height:28px;object-fit:contain}
  `;
  document.head.appendChild(mCss);
})();

