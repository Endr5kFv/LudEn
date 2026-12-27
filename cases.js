// === МОДУЛЬ КЕЙСОВ: ПЛАВНАЯ РУЛЕТКА CS2 И 8 ТЕМАТИЧЕСКИХ БОКСОВ ===
(function() {
  const cCss = document.createElement('style');
  cCss.textContent = `
    .cs-drop-preview{display:flex;gap:8px;overflow-x:auto;padding:8px 2px 4px;margin-top:10px;border-top:1px solid rgba(255,255,255,.07)}
    .cs-prev-chip{flex-shrink:0;background:var(--bg);border:1px solid #2a2f47;border-radius:12px;padding:6px 8px;text-align:center;width:74px}
    .cs-prev-chip.rare{border-bottom:2px solid #0984e3}
    .cs-prev-chip.epic{border-bottom:2px solid #a55eea}
    .cs-prev-chip.leg{border-bottom:2px solid var(--gold)}
    .cs-prev-chip img{width:34px;height:34px;object-fit:contain;display:block;margin:0 auto 3px}
    .cs-prev-chip span{font-size:9px;font-weight:700;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cs-item.win-glow{box-shadow:0 0 22px var(--gold);border:2px solid var(--gold)!important;transform:scale(1.05);transition:transform .25s}
  `;
  document.head.appendChild(cCss);

  // Расширенный список из 8 кейсов на все 33 NFT
  window.caseTypes = [
    { id: 'free', name: '🎁 Ежедневный', sub: 'Раз в 24 часа', price: 0, minP: 0, maxP: 30 },
    { id: 'start', name: '🎒 Стартовый', sub: 'Базовый лут', price: 12, minP: 4, maxP: 26 },
    { id: 'snake', name: '🐍 Змеиный бокс', sub: 'Змеи и бабочки', price: 35, minP: 18, maxP: 60 },
    { id: 'summer', name: '🏄‍♂️ Летний вайб', sub: 'Чилл и гаджеты', price: 65, minP: 34, maxP: 100 },
    { id: 'mystic', name: '🎃 Мистический', sub: 'Редкие артефакты', price: 130, minP: 70, maxP: 210 },
    { id: 'lux', name: '🏎️ Люкс-гараж', sub: 'Тачки и бриллианты', price: 240, minP: 120, maxP: 420 },
    { id: 'epic', name: '⚔️ Эпический', sub: 'Оружие и мешки', price: 480, minP: 260, maxP: 1400 },
    { id: 'pepe', name: '👑 Королевский', sub: 'Шанс на Plush Pepe', price: 1100, minP: 420, maxP: 4500 }
  ];

  window.getCasePool = function(caseObj) {
    const pool = allNfts.filter(x => x.price >= caseObj.minP && x.price <= caseObj.maxP);
    return pool.length ? pool : allNfts.slice(0, 10);
  };

  window.pickWeightedNft = function(pool, casePrice) {
    // Взвешенный рандом: предметы дешевле или около цены кейса падают чаще, джекпоты — реже
    const base = Math.max(8, casePrice);
    const weights = pool.map(it => Math.pow(base / Math.max(4, it.price), 1.35));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < pool.length; i++) {
      if (r < weights[i]) return pool[i];
      r -= weights[i];
    }
    return pool[0];
  };
})();
// === ЧАСТЬ 2: ПЛАВНАЯ АНИМАЦИЯ РУЛЕТКИ И ПРЕДПРОСМОТР СОДЕРЖИМОГО КЕЙСА ===
function renderCaseContentsPreview() {
  const arena = document.querySelector('.case-arena');
  if (!arena) return;
  let prevBox = document.getElementById('csDropPreview');
  if (!prevBox) {
    prevBox = document.createElement('div');
    prevBox.id = 'csDropPreview';
    prevBox.className = 'cs-drop-preview';
    arena.appendChild(prevBox);
  }
  const curC = caseTypes.find(x => x.id === selectedCaseId) || caseTypes[0];
  const pool = getCasePool(curC);
  prevBox.innerHTML = pool.map(it => `
    <div class="cs-prev-chip ${it.c || ''}">
      <img src="${it.img}">
      <span>${it.name}</span>
      <span style="color:var(--gold);font-size:9px">${fmtPrice(it.price)}</span>
    </div>
  `).join('');
}

window.renderTapePreview = function() {
  const tape = document.getElementById('csTape');
  if (!tape) return;
  const curC = caseTypes.find(x => x.id === selectedCaseId) || caseTypes[0];
  const pool = getCasePool(curC);
  const items = [];
  for (let i = 0; i < 16; i++) items.push(pool[i % pool.length]);
  tape.style.transform = 'translateX(0px)';
  tape.innerHTML = items.map(it => `
    <div class="cs-item ${it.c || ''}">
      <img src="${it.img}">
      <span>${it.name}</span>
    </div>
  `).join('');
  renderCaseContentsPreview();
};

const origSelectCase = window.selectCase;
window.selectCase = function(id) {
  if (typeof isSpinning !== 'undefined' && isSpinning) return;
  selectedCaseId = id;
  const curC = caseTypes.find(x => x.id === id) || caseTypes[0];
  if (document.getElementById('curCaseName')) document.getElementById('curCaseName').innerText = curC.name;
  if (document.getElementById('curCaseSub')) document.getElementById('curCaseSub').innerText = curC.sub;
  ui();
  renderTapePreview();
};

window.startCaseSpin = async function() {
  if (typeof isSpinning !== 'undefined' && isSpinning) return;
  const curC = caseTypes.find(x => x.id === selectedCaseId) || caseTypes[0];
  const btn = document.getElementById('spinCaseBtn');

  if (curC.id === 'free') {
    const now = Date.now();
    const diff = 86400000 - (now - (st.last_free_case || 0));
    if (diff > 0) {
      const hrs = Math.ceil(diff / 3600000);
      notify(`Ежедневный кейс будет доступен через ~${hrs} ч.`, 'err');
      return;
    }
    st.last_free_case = now;
  } else {
    if (Number(st.balance) < curC.price) {
      notify(`Не хватает средств! Нужно ${fmtPrice(curC.price)}`, 'err');
      return;
    }
    st.balance = Number(st.balance) - curC.price;
    st.turnover = Number(st.turnover) + curC.price;
    if (st.referrer_id) {
      try {
        const rr = await sbReq('players?id=eq.' + st.referrer_id);
        if (rr && rr.length > 0) {
          const b = Number((curC.price * 0.1).toFixed(2));
          await sbReq('players?id=eq.' + st.referrer_id, 'PATCH', {
            balance: Number(rr[0].balance) + b,
            ref_earned: Number(rr[0].ref_earned || 0) + b
          });
        }
      } catch (e) {}
    }
  }

  st.cases_opened = (st.cases_opened || 0) + 1;
  await syncSave();

  isSpinning = true;
  if (btn) btn.disabled = true;

  const pool = getCasePool(curC);
  const winItem = pickWeightedNft(pool, curC.price);

  // Собираем ленту из 48 карточек; победная строго на 40-й позиции
  const winIdx = 40;
  const reel = [];
  for (let i = 0; i < 48; i++) {
    if (i === winIdx) reel.push(winItem);
    else reel.push(pool[Math.floor(Math.random() * pool.length)]);
  }

  const tape = document.getElementById('csTape');
  const wrap = tape.parentElement;
  tape.style.transition = 'none';
  tape.style.transform = 'translateX(0px)';
  tape.innerHTML = reel.map((it, idx) => `
    <div class="cs-item ${it.c || ''}" id="csSlot_${idx}">
      <img src="${it.img}">
      <span>${it.name}</span>
    </div>
  `).join('');

  // Точный расчёт координат до центра победной карточки
  const itemFullW = 104; // 94px ширина + 10px gap
  const wrapCenter = wrap.clientWidth / 2;
  const jitter = (Math.random() - 0.5) * 44; // Небольшой случайный сдвиг внутри победной карточки
  const targetX = (winIdx * itemFullW + 47) - wrapCenter + jitter;

  const startTime = performance.now();
  const backDur = 360;   // Фаза 1: плавный откат назад (360 мс)
  const spinDur = 4400;  // Фаза 2: разгон и мягкое торможение (4.4 сек)
  const backDist = 52;   // На сколько пикселей откатываем назад

  function animateReel(now) {
    const elapsed = now - startTime;

    if (elapsed < backDur) {
      // Плавный откат назад по синусоиде
      const p = elapsed / backDur;
      const easeBack = Math.sin(p * Math.PI * 0.5);
      tape.style.transform = `translateX(${easeBack * backDist}px)`;
      requestAnimationFrame(animateReel);
      return;
    }

    const spinElapsed = elapsed - backDur;
    if (spinElapsed < spinDur) {
      const t = spinElapsed / spinDur;
      // Квинтическая кривая замедления (плавный старт после отката + долгое мягкое торможение)
      const easeOut = 1 - Math.pow(1 - t, 4.2);
      const curX = backDist - easeOut * (targetX + backDist);
      tape.style.transform = `translateX(${curX}px)`;
      requestAnimationFrame(animateReel);
      return;
    }

    // Финиш на победной карточке
    tape.style.transform = `translateX(${-targetX}px)`;
    const winCard = document.getElementById('csSlot_' + winIdx);
    if (winCard) winCard.classList.add('win-glow');

    setTimeout(async () => {
      st.inv = st.inv || [];
      st.inv.push({ name: winItem.name, img: winItem.img, price: winItem.price, c: winItem.c || '' });
      if (winItem.price > st.best_win) st.best_win = winItem.price;
      isSpinning = false;
      if (btn) btn.disabled = false;
      notify(`🎉 Выпал подарок: ${winItem.name} (${fmtPrice(winItem.price)})!`, 'ok');
      await syncSave();
    }, 350);
  }

  requestAnimationFrame(animateReel);
};

// Инициализируем обновлённые кейсы при загрузке
ui();
renderTapePreview();
// === УНИКАЛЬНЫЙ ДРОП ДЛЯ КАЖДОГО ИЗ 8 КЕЙСОВ + СЕТКА 4x2 НА ПК ===
const gridFix = document.createElement('style');
gridFix.textContent = `@media(min-width:768px){.cases-list{grid-template-columns:repeat(4,1fr)!important;gap:12px}}`;
document.head.appendChild(gridFix);

const exactCasePools = {
  free: ['Desk Calendar', 'B-Day Candle', 'Fresh Socks', 'Candy Cane', 'Lol Pop', 'Ice Cream', 'Pet Snake'],
  start: ['Desk Calendar', 'B-Day Candle', 'Fresh Socks', 'Candy Cane', 'Lol Pop', 'Ice Cream', 'Ice Cream Cone', 'Homemade Cake', 'Xmas Stocking', 'Happy Brownie'],
  snake: ['Pet Snake', 'Lunar Snake', 'Snake Box', 'Bow Tie', 'Tama Gadget', 'Snoop Dogg', 'Pretty Posy'],
  summer: ['Surfboard', 'Pretty Posy', 'Snoop Dogg', 'Tama Gadget', 'Backpack', 'Mask', 'Mad Pumpkin'],
  mystic: ['Mad Pumpkin', 'Mask', 'Backpack', 'Torch of Freedom', 'Low Rider', 'Pink Flamingo', 'Artisan Brick'],
  lux: ['Low Rider', 'Pink Flamingo', 'Artisan Brick', 'Diamond Ring', 'Light Sword', 'Resistance Dog'],
  epic: ['Artisan Brick', 'Diamond Ring', 'Light Sword', 'Resistance Dog', 'Money Pot', 'Astral Shard'],
  pepe: ['Light Sword', 'Resistance Dog', 'Money Pot', 'Astral Shard', 'Plush Pepe']
};

window.getCasePool = function(caseObj) {
  const names = exactCasePools[caseObj.id] || exactCasePools.start;
  const matched = allNfts.filter(it => names.includes(it.name));
  return matched.length ? matched : allNfts.slice(0, 10);
};

// Перепривязываем клики и отрисовку 8 кейсов
document.addEventListener('click', (e) => {
  const card = e.target.closest('.case-card');
  if (!card) return;
  const title = card.querySelector('b')?.innerText || '';
  const found = caseTypes.find(c => title.includes(c.name.replace(/^[^\s]+\s/, '')));
  if (found) {
    selectedCaseId = found.id;
    document.getElementById('curCaseName').innerText = found.name;
    document.getElementById('curCaseSub').innerText = found.sub;
    ui();
    renderTapePreview();
  }
}, true);

ui();
renderTapePreview();
// === ПРИНУДИТЕЛЬНАЯ ОТРИСОВКА 8 НОВЫХ КЕЙСОВ В UI() ===
const _prevUiBeforeCases = window.ui;
window.ui = function() {
  if (_prevUiBeforeCases) _prevUiBeforeCases();
  const cList = document.getElementById('casesList');
  if (cList && window.caseTypes) {
    cList.innerHTML = window.caseTypes.map(c => `
      <div class="case-card ${c.id === selectedCaseId ? 'sel' : ''}" onclick="selectCase('${c.id}')">
        <b style="font-size:14px;display:block">${c.name}</b>
        <span style="font-size:11px;color:var(--hint);margin-top:3px;display:block">${c.sub}</span>
        <span class="case-price">${c.price === 0 ? 'БЕСПЛАТНО' : fmtPrice(c.price)}</span>
      </div>
    `).join('');
  }
  const curC = window.caseTypes && window.caseTypes.find(x => x.id === selectedCaseId);
  const sb = document.getElementById('spinCaseBtn');
  if (curC && sb && !isSpinning && curC.id !== 'free') {
    sb.innerText = `ОТКРЫТЬ ЗА ${fmtPrice(curC.price)}`;
  }
};

window.selectCase = function(id) {
  if (typeof isSpinning !== 'undefined' && isSpinning) return;
  selectedCaseId = id;
  const curC = window.caseTypes.find(x => x.id === id) || window.caseTypes[0];
  if (document.getElementById('curCaseName')) document.getElementById('curCaseName').innerText = curC.name;
  if (document.getElementById('curCaseSub')) document.getElementById('curCaseSub').innerText = curC.sub;
  window.ui();
  renderTapePreview();
};

window.ui();
renderTapePreview();
// === РЕАЛЬНЫЕ ЦЕНЫ ФЛОРА С МАРКЕТА MRKT ДЛЯ ВСЕХ NFT И КЕЙСОВ ===
const mrktFloorPrices = {
  'Lunar Snake': 7.63,
  'Lol Pop': 7.71,
  'Snake Box': 7.73,
  'Candy Cane': 7.75,
  'B-Day Candle': 7.91,
  'Pet Snake': 8.14,
  'Homemade Cake': 8.43,
  'Desk Calendar': 8.67,
  'Fresh Socks': 8.90,
  'Ice Cream': 9.08,
  'Ice Cream Cone': 9.40,
  'Xmas Stocking': 9.80,
  'Bow Tie': 10.04,
  'Happy Brownie': 10.50,
  'Light Sword': 12.14,
  'Pretty Posy': 14.50,
  'Tama Gadget': 15.80,
  'Snoop Dogg': 16.50,
  'Surfboard': 17.20,
  'Backpack': 18.40,
  'Mad Pumpkin': 19.23,
  'Mask': 21.50,
  'Torch of Freedom': 26.00,
  'Pink Flamingo': 7.71,
  'Artisan Brick': 48.95,
  'Low Rider': 55.63,
  'Diamond Ring': 58.80,
  'Astral Shard': 174.92,
  'Money Pot': 212.05,
  'Resistance Dog': 672.89,
  'Plush Pepe': 10200
};

allNfts.forEach(it => {
  if (mrktFloorPrices[it.name] !== undefined) {
    it.price = mrktFloorPrices[it.name];
  }
});

// Пересчитываем честные цены 8 кейсов под реальный прайс MRKT
window.caseTypes = [
  { id: 'free', name: '🎁 Ежедневный', sub: 'Раз в 24 часа', price: 0 },
  { id: 'start', name: '🎒 Стартовый', sub: 'Базовый лут MRKT', price: 9 },
  { id: 'snake', name: '🐍 Змеиный бокс', sub: 'Змеи, Бабочка и Фламинго', price: 11 },
  { id: 'summer', name: '🏄‍♂️ Летний вайб', sub: 'Снуп Догг, Гаджет и Тыква', price: 18 },
  { id: 'mystic', name: '🎃 Мистический', sub: 'Маски, Факел и Тыква', price: 24 },
  { id: 'lux', name: '🏎️ Люкс-гараж', sub: 'Тачки и Кольцо с бриллиантом', price: 55 },
  { id: 'epic', name: '⚔️ Эпический', sub: 'Осколок, Мешок и Пёс', price: 240 },
  { id: 'pepe', name: '👑 Королевский', sub: 'Охота на Plush Pepe (10 200)', price: 950 }
];

window.ui();
renderTapePreview();

