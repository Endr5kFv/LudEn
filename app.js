 const ADMIN_ID = 5095630797;
const BOT_USERNAME = 'LudEn5Bot';
const SB_URL = 'https://' + 'bzhnrnkrsijvozxppejr.supabase.co';
const SB_KEY = 'sb_publishable_PplceRIxn1UE7wYT-1Q2YQ_FRxNTuV4';

let displayCurrency = 'GRAM'; // 'GRAM' или 'STARS'
let starRate = 50; // Базовый курс: 1.1 GRAM = 55 звезд (1 GRAM = 50 звезд)

let currentUser = { id: ADMIN_ID, username: '', first_name: 'Админ', photo_url: '' };
let st = {
  balance: 100, turnover: 0, best_win: 0, cases_opened: 0,
  shields: 0, coupons: 0, parts: 0, fog_hp: 1000, last_free_case: 0,
  inv: [], unl: { cases: true, kotost: false, artur: false, fog: false, misterp: false, svarshik: false },
  referrer_id: null, ref_earned: 0, is_banned: false
};

// Запрос живого курса TON/GRAM к Звёздам в реальном времени
async function updateLiveRate() {
  try {
    const res = await fetch('https://tonapi.io');
    const data = await res.json();
    const tonUsd = data && data.rates && data.rates.TON && data.rates.TON.prices && data.rates.TON.prices.USD;
    if (tonUsd) {
      // 1 Telegram Star ≈ $0.013–0.015 (при курсе 1.1 TON/GRAM = 55 звезд корректируем динамически)
      const calc = (tonUsd / 0.022);
      if (calc > 10 && calc < 500) starRate = Number(calc.toFixed(1));
    }
  } catch (e) {}
  ui();
}

function formatMoney(gramAmount) {
  const val = Number(gramAmount) || 0;
  if (displayCurrency === 'STARS') {
    return Math.round(val * starRate).toLocaleString('ru-RU');
  }
  return val.toFixed(1).replace('.0', '');
}

async function sbReq(path, method = 'GET', body = null) {
  const res = await fetch(SB_URL + '/rest/v1/' + path, {
    method,
    headers: {
      'apikey': SB_KEY,
      'Authorization': 'Bearer ' + SB_KEY,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation'
    },
    body: body ? JSON.stringify(body) : null
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
// Вспомогательная функция создания элементов
function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (k === 'className') node.className = v;
    else if (k === 'style') node.style.cssText = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, v);
  });
  children.forEach(c => {
    if (typeof c === 'string') node.appendChild(document.createTextNode(c));
    else if (c) node.appendChild(c);
  });
  return node;
}

function buildMissingScreens() {
  const root = document.getElementById('dynamic-root');
  if (!root) return;

  // 1. Вкладка Игры «Падающая кирка»
  const pickTab = el('div', { className: 'tab', id: 't-pick' }, [
    el('div', { className: 'pick-wrap' }, [
      el('div', { className: 'pick-top' }, [
        el('button', { className: 'b2', style: 'flex:0;padding:6px 12px', text: '← Назад', onClick: () => swTab('games') }),
        el('b', { id: 'pickStatus', text: '⛏️ Выбери ставку' }),
        el('button', { className: 'b2', style: 'flex:0;padding:6px 12px', text: '📜 Правила', onClick: () => document.getElementById('pickRulesMod').classList.add('on') })
      ]),
      el('canvas', { id: 'pickCanvas', width: '400', height: '380' }),
      el('div', { className: 'pick-ctrl' }, [
        el('button', { className: 'p-circle', id: 'pickTurboBtn', text: '⚡', onClick: togglePickTurbo }),
        el('button', { className: 'p-circle', text: '−', onClick: () => changePickBet(-5) }),
        el('div', { style: 'text-align:center' }, [
          el('div', { style: 'font-size:11px;color:var(--hint)', text: 'Ставка' }),
          el('b', { id: 'pickBetLbl', style: 'font-size:15px', text: '10 GRAM' })
        ]),
        el('button', { className: 'p-circle', text: '+', onClick: () => changePickBet(5) }),
        el('button', { className: 'p-spin', id: 'pickSpinBtn', text: '↻', onClick: startPickRound })
      ])
    ])
  ]);

  // 2. Вкладка Профиля
  const profTab = el('div', { className: 'tab', id: 't-prof' }, [
    el('div', { className: 'stat-card', style: 'display:flex;align-items:center;gap:14px' }, [
      el('div', { className: 'ava', id: 'pAva', text: '👤' }),
      el('div', {}, [
        el('div', { style: 'font-weight:800;font-size:17px', id: 'pName', text: 'Игрок' }),
        el('div', { style: 'font-size:12px;color:var(--hint)', id: 'pId', text: 'ID: ...' })
      ])
    ]),
    el('div', { className: 'row' }, [
      el('button', { className: 'btn', style: 'background:var(--green);color:#000', text: '➕ Пополнить', onClick: openDepositModal }),
      el('button', { className: 'b2', text: '➖ Вывести', onClick: () => notify('Вывод доступен от 1000 GRAM', 'err') })
    ]),
    el('div', { className: 'sec-t', text: '👥 Реферальная система (+5 GRAM обоим и 10% с игр)' }),
    el('div', { className: 'stat-card' }, [
      el('div', { style: 'font-size:13px;color:var(--hint);margin-bottom:8px', text: 'Ты и друг получите по +5 GRAM сразу + 10% с каждой его игры!' }),
      el('div', { style: 'font-size:13px;margin-bottom:10px' }, [
        'Заработано с рефералов: ',
        el('b', { style: 'color:var(--gold)', id: 'refEarn', text: '0 GRAM' })
      ]),
      el('div', { className: 'row', style: 'margin:0' }, [
        el('button', { className: 'btn', text: '📤 Пригласить друга', onClick: shareRef }),
        el('button', { className: 'b2', style: 'flex:0.6', text: '📋 Копия', onClick: copyRef })
      ])
    ]),
    el('div', { className: 'sec-t', text: 'Статистика и баффы' }),
    el('div', { className: 'stat-card' }, [
      el('div', { className: 'stat-row' }, [el('span', { style: 'color:var(--hint)', text: 'Общий оборот:' }), el('b', { id: 'stTurn', text: '0 GRAM' })]),
      el('div', { className: 'stat-row' }, [el('span', { style: 'color:var(--hint)', text: 'Лучший выигрыш:' }), el('b', { id: 'stBest', style: 'color:var(--gold)', text: '0 GRAM' })]),
      el('div', { className: 'stat-row' }, [el('span', { text: '🛡️ Щиты Котости:' }), el('b', { id: 'invSh', text: '0 шт.' })]),
      el('div', { className: 'stat-row' }, [el('span', { text: '🎟️ Купоны Артура:' }), el('b', { id: 'invCp', text: '0 шт.' })]),
      el('div', { className: 'stat-row' }, [el('span', { text: '⚙️ Детали Сварщика:' }), el('b', { id: 'invPt', text: '0 / 5' })])
    ]),
    el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin:16px 0 8px' }, [
      el('span', { className: 'sec-t', style: 'margin:0', text: '🎒 Инвентарь NFT' }),
      el('button', { id: 'sellAllBtn', style: 'background:rgba(255,71,87,.18);color:var(--red);border:1px solid var(--red);border-radius:10px;padding:6px 12px;font-size:12px;font-weight:800;cursor:pointer;display:none', text: 'Продать всё', onClick: askSellAll })
    ]),
    el('div', { className: 'stat-card' }, [
      el('div', { id: 'nftEmpty', style: 'font-size:13px;color:var(--hint);text-align:center', text: 'Инвентарь пуст. Открой кейс!' }),
      el('div', { className: 'nft-grid', id: 'nftGrid' })
    ]),
    el('div', { className: 'sec-t', text: 'Промокод' }),
    el('div', { className: 'row' }, [
      el('input', { type: 'text', className: 'inp', id: 'promoInp', placeholder: 'Введи промокод (напр. LUDEN)', style: 'margin:0' }),
      el('button', { className: 'btn', style: 'width:auto;padding:0 22px', text: 'ОК', onClick: usePromo })
    ]),
    el('button', { className: 'btn', id: 'adminOpenBtn', style: 'display:none;margin-top:16px;background:linear-gradient(135deg,#ff4757,#ff6b81)', text: '👑 Панель Администратора', onClick: () => document.getElementById('aMod').classList.add('on') })
  ]);

  // 3. Нижнее меню с сугробом для мобильных
  const dock = el('div', { className: 'bottom-dock' }, [
    el('div', { className: 'snow-cap' }),
    el('div', { className: 'nav-pill' }, [
      el('div', { className: 'nav-tab on', id: 'nav-games', text: 'Игры', onClick: () => swTab('games') }),
      el('div', { className: 'nav-tab', id: 'nav-cases', text: 'Кейсы', onClick: () => swTab('cases') }),
      el('div', { className: 'nav-tab', id: 'nav-npc', text: 'Задания', onClick: () => swTab('npc') }),
      el('div', { className: 'nav-tab', id: 'nav-top', text: 'Топ', onClick: () => swTab('top') })
    ])
  ]);

  root.append(pickTab, profTab, dock);
}
function buildModals() {
  const root = document.getElementById('dynamic-root');
  if (!root) return;

  // 1. Окно выбора валюты баланса (GRAM / Звёзды)
  const walletMod = el('div', { className: 'modal', id: 'walletMod' }, [
    el('div', { className: 'box' }, [
      el('h3', { style: 'margin:0 0 6px', text: 'Кошелёк LudEn' }),
      el('p', { id: 'rateInfo', style: 'color:var(--hint);font-size:12px;margin:0 0 14px', text: 'Курс: 1.1 GRAM = 55 ⭐' }),
      el('div', { className: 'cur-opt on', id: 'opt-GRAM', onClick: () => setCurrency('GRAM') }, [
        el('div', { style: 'display:flex;align-items:center;gap:10px' }, [
          el('span', { style: 'font-size:22px', text: '💎' }),
          el('div', {}, [el('b', { text: 'GRAM' }), el('div', { style: 'font-size:11px;color:var(--hint)', text: 'Основная валюта' })])
        ]),
        el('b', { id: 'wBalGram', style: 'color:var(--gold)', text: '100 GRAM' })
      ]),
      el('div', { className: 'cur-opt', id: 'opt-STARS', onClick: () => setCurrency('STARS') }, [
        el('div', { style: 'display:flex;align-items:center;gap:10px' }, [
          el('span', { style: 'font-size:22px', text: '⭐' }),
          el('div', {}, [el('b', { text: 'Telegram Stars' }), el('div', { style: 'font-size:11px;color:var(--hint)', text: 'Отображение в звёздах' })])
        ]),
        el('b', { id: 'wBalStars', style: 'color:var(--gold)', text: '5 000 ⭐' })
      ]),
      el('div', { className: 'row', style: 'margin-top:12px' }, [
        el('button', { className: 'btn', style: 'background:var(--green);color:#000', text: 'Пополнить', onClick: () => { cMod('walletMod'); openDepositModal(); } }),
        el('button', { className: 'b2', text: 'Закрыть', onClick: () => cMod('walletMod') })
      ])
    ])
  ]);

  // 2. Окно пополнения (Звёзды или GRAM)
  const depMod = el('div', { className: 'modal', id: 'depMod' }, [
    el('div', { className: 'box' }, [
      el('h3', { style: 'margin:0 0 10px', text: 'Пополнение баланса' }),
      el('div', { className: 'row' }, [
        el('button', { className: 'btn', id: 'depTabStars', text: '⭐ Звёзды', onClick: () => switchDepMethod('STARS') }),
        el('button', { className: 'b2', id: 'depTabGram', text: '💎 GRAM', onClick: () => switchDepMethod('GRAM') })
      ]),
      el('input', { type: 'number', className: 'inp', id: 'depAmountInp', value: '55', placeholder: 'Введите сумму', onInput: updateDepCalc }),
      el('div', { id: 'depCalcHint', style: 'font-size:13px;color:var(--gold);margin-bottom:12px;font-weight:700', text: 'К зачислению: +1.1 GRAM' }),
      el('div', { className: 'row' }, [
        el('button', { className: 'b2', text: 'Отмена', onClick: () => cMod('depMod') }),
        el('button', { className: 'btn', style: 'flex:2', text: 'Перейти к оплате', onClick: submitDeposit })
      ])
    ])
  ]);

  // 3. Правила игры «Падающая кирка»
  const pickRulesMod = el('div', { className: 'modal', id: 'pickRulesMod' }, [
    el('div', { className: 'box' }, [
      el('h3', { style: 'margin:0 0 8px', text: '⛏️ Правила «Падающей кирки»' }),
      el('div', { style: 'font-size:13px;line-height:1.45;color:#cfd6f2' }, [
        el('p', { text: '• Кирки: Деревянная (100 HP), Каменная (150 HP), Железная (200 HP), Алмазная (400 HP). Каждый удар тратит 1 HP. Если 7 раз подряд выпал Крест — на 8-й гарантирована кирка.' }),
        el('p', { text: '• Блоки: Земля и Камень (1 HP, x0), Мишка (5 HP, x0.01), Сердце (10 HP, x0.05), Звезда (15 HP, x0.2), TON (20 HP, x1), Плюшевый Пепе (30 HP, x5).' }),
        el('p', { text: '• Бонусы: Подарок-сюрприз (взрыв вокруг), Мухомор (рост кирки 1.5x → 2x → 2.5x на 3 сек), Улучшение (ремонт + апгрейд кирки).' })
      ]),
      el('button', { className: 'btn', text: 'Понятно', onClick: () => cMod('pickRulesMod') })
    ])
  ]);

  // 4. Диалог персонажа, Подтверждение продажи и Админ-панель
  const dMod = el('div', { className: 'modal', id: 'dMod' }, [
    el('div', { className: 'box' }, [
      el('div', { style: 'display:flex;align-items:center;gap:12px' }, [
        el('div', { className: 'ava', id: 'dAva' }),
        el('div', {}, [el('b', { id: 'dName' }), el('div', { style: 'font-size:12px;color:var(--hint)', id: 'dRole' })])
      ]),
      el('div', { className: 'speech', id: 'dTxt' }),
      el('div', { className: 'qbox', id: 'dQst' }),
      el('div', { className: 'row', id: 'dBtns' })
    ])
  ]);

  const sellMod = el('div', { className: 'modal', id: 'sellConfirmMod' }, [
    el('div', { className: 'box', style: 'text-align:center' }, [
      el('h3', { style: 'margin:0 0 8px', id: 'sellConfirmTitle', text: 'Продать?' }),
      el('p', { style: 'color:var(--hint);font-size:14px;margin-bottom:16px', id: 'sellConfirmText' }),
      el('div', { className: 'row' }, [
        el('button', { className: 'b2', text: 'Отмена', onClick: () => cMod('sellConfirmMod') }),
        el('button', { className: 'btn', style: 'background:var(--gold);color:#000', id: 'sellConfirmBtn', text: 'Да, продать' })
      ])
    ])
  ]);

  const aMod = el('div', { className: 'modal', id: 'aMod' }, [
    el('div', { className: 'box' }, [
      el('h3', { style: 'margin:0 0 10px', text: '👑 Админ-панель LudEn' }),
      el('input', { type: 'text', className: 'inp', id: 'aTarget', placeholder: 'ID или @username игрока (пусто = себе)' }),
      el('input', { type: 'number', className: 'inp', id: 'aAmt', value: '500', placeholder: 'Сумма GRAM' }),
      el('div', { className: 'row' }, [
        el('button', { className: 'b2', text: '+ Выдать GRAM', onClick: () => aCoin(1) }),
        el('button', { className: 'b-red', text: '- Забрать GRAM', onClick: () => aCoin(-1) })
      ]),
      el('div', { className: 'row' }, [
        el('button', { className: 'b2', text: '+1 Баффы', onClick: () => { st.shields++; st.coupons++; syncSave(); notify('Баффы выданы!', 'ok'); } }),
        el('button', { className: 'b2', text: 'Открыть игры', onClick: () => { Object.keys(st.unl).forEach(k => st.unl[k] = true); syncSave(); notify('Все игры открыты!', 'ok'); } })
      ]),
      el('div', { className: 'row' }, [
        el('button', { className: 'b-red', text: '🔨 Забанить', onClick: () => aBan(true) }),
        el('button', { className: 'b2', text: '✅ Разбанить', onClick: () => aBan(false) })
      ]),
      el('div', { className: 'sec-t', text: 'Создать промокод' }),
      el('input', { type: 'text', className: 'inp', id: 'newPromoCode', placeholder: 'Код (например: MELL2026)' }),
      el('div', { className: 'row' }, [
        el('input', { type: 'number', className: 'inp', id: 'newPromoReward', placeholder: 'Награда GRAM', value: '100', style: 'margin:0' }),
        el('input', { type: 'number', className: 'inp', id: 'newPromoUses', placeholder: 'Активаций', value: '10', style: 'margin:0' })
      ]),
      el('button', { className: 'btn', style: 'margin-top:8px;background:var(--green);color:#000', text: '➕ Создать промокод', onClick: createAdminPromo }),
      el('button', { className: 'btn', style: 'margin-top:12px', text: 'Закрыть админку', onClick: () => cMod('aMod') })
    ])
  ]);

  root.append(walletMod, depMod, pickRulesMod, dMod, sellMod, aMod);
}

// Все 33 NFT
const allNfts = [
  { name: 'Desk Calendar', img: 'img/NFT/Desk Calendar.webp', price: 4, c: '' },
  { name: 'B-Day Candle', img: 'img/NFT/B-Day Candle.webp', price: 5, c: '' },
  { name: 'Fresh Socks', img: 'img/NFT/Fresh Socks.webp', price: 6, c: '' },
  { name: 'Candy Cane', img: 'img/NFT/Candy Cane.webp', price: 7, c: '' },
  { name: 'Lol Pop', img: 'img/NFT/Lol Pop.webp', price: 8, c: '' },
  { name: 'Ice Cream', img: 'img/NFT/Ice Cream.webp', price: 9, c: '' },
  { name: 'Ice Cream Cone', img: 'img/NFT/Ice Cream Cone.webp', price: 10, c: '' },
  { name: 'Homemade Cake', img: 'img/NFT/Homemade Cake.webp', price: 12, c: '' },
  { name: 'Xmas Stocking', img: 'img/NFT/Xmas Stocking.webp', price: 14, c: '' },
  { name: 'Happy Brownie', img: 'img/NFT/Happy Brownie.webp', price: 16, c: '' },
  { name: 'Star Notepad', img: 'img/NFT/Star Notepad.webp', price: 18, c: '' },
  { name: 'Bow Tie', img: 'img/NFT/Bow Tie.webp', price: 22, c: 'rare' },
  { name: 'Bunny Muffin', img: 'img/NFT/Bunny Muffin.webp', price: 26, c: 'rare' },
  { name: 'Pet Snake', img: 'img/NFT/Pet Snake.webp', price: 30, c: 'rare' },
  { name: 'Lunar Snake', img: 'img/NFT/Lunar Snake.webp', price: 34, c: 'rare' },
  { name: 'Snake Box', img: 'img/NFT/Snake Box.webp', price: 38, c: 'rare' },
  { name: 'Snoop Dogg', img: 'img/NFT/Snoop Dogg.webp', price: 45, c: 'rare' },
  { name: 'Tama Gadget', img: 'img/NFT/Tama Gadget.webp', price: 52, c: 'rare' },
  { name: 'Surfboard', img: 'img/NFT/Surfboard.webp', price: 60, c: 'rare' },
  { name: 'Pretty Posy', img: 'img/NFT/Pretty Posy.webp', price: 70, c: 'rare' },
  { name: 'Backpack', img: 'img/NFT/Backpack.webp', price: 85, c: 'epic' },
  { name: 'Mask', img: 'img/NFT/Mask.webp', price: 100, c: 'epic' },
  { name: 'Mad Pumpkin', img: 'img/NFT/Mad Pumpkin.webp', price: 120, c: 'epic' },
  { name: 'Low Rider', img: 'img/NFT/Low Rider.webp', price: 145, c: 'epic' },
  { name: 'Pink Flamingo', img: 'img/NFT/Pink Flamingo.webp', price: 175, c: 'epic' },
  { name: 'Torch of Freedom', img: 'img/NFT/Torch of Freedom.webp', price: 210, c: 'epic' },
  { name: 'Artisan Brick', img: 'img/NFT/Artisan Brick.webp', price: 260, c: 'epic' },
  { name: 'Diamond Ring', img: 'img/NFT/Diamond Ring.webp', price: 320, c: 'epic' },
  { name: 'Light Sword', img: 'img/NFT/Light Sword.webp', price: 420, c: 'leg' },
  { name: 'Resistance Dog', img: 'img/NFT/Resistance Dog.webp', price: 580, c: 'leg' },
  { name: 'Money Pot', img: 'img/NFT/Money Pot.webp', price: 850, c: 'leg' },
  { name: 'Astral Shard', img: 'img/NFT/Astral Shard.webp', price: 1400, c: 'leg' },
  { name: 'Plush Pepe', img: 'img/NFT/Plush Pepe.webp', price: 4500, c: 'leg' }
];
const caseTypes = [
  { id: 'free', name: '🎁 Ежедневный', price: 0, sub: 'Бесплатно раз в 24ч',
    items: allNfts.slice(0, 8).map((it, i) => ({ item: it, w: 40 - i * 4 })) },
  { id: 'start', name: '📦 Стартовый', price: 18, sub: 'Сладости, Носки и Свечи',
    items: allNfts.slice(3, 13).map((it, i) => ({ item: it, w: 30 - i * 2 })) },
  { id: 'snake', name: '🐍 Змеиный микс', price: 45, sub: 'Змеи, Снуп Догг и Гаджеты',
    items: allNfts.slice(11, 21).map((it, i) => ({ item: it, w: 28 - i * 2 })) },
  { id: 'lux', name: '💎 Премиум', price: 160, sub: 'Тачки, Маски, Кольца и Мечи',
    items: allNfts.slice(20, 30).map((it, i) => ({ item: it, w: 26 - i * 2 })) },
  { id: 'pepe', name: '🐸 Охота на Пепе', price: 550, sub: 'Топовые артефакты и Пепе!',
    items: [
      { item: allNfts[27], w: 30 }, { item: allNfts[28], w: 26 },
      { item: allNfts[29], w: 20 }, { item: allNfts[30], w: 14 },
      { item: allNfts[31], w: 7.5 }, { item: allNfts[32], w: 2.5 }
    ] }
];

let selectedCaseId = 'free';
let isSpinning = false;
let depMethod = 'STARS';

function selectCase(id) {
  if (!isSpinning) {
    selectedCaseId = id;
    renderTapePreview();
    ui();
  }
}

function pickWeighted(items, boost = false) {
  let list = items.map(x => ({ ...x }));
  if (boost && list.length > 1) {
    list[0].w = Math.max(5, list[0].w * 0.4);
    list[list.length - 1].w *= 2.5;
  }
  const tot = list.reduce((a, x) => a + x.w, 0);
  let r = Math.random() * tot;
  for (let x of list) {
    if (r < x.w) return x.item;
    r -= x.w;
  }
  return list[0].item;
}

function renderTapePreview() {
  const c = caseTypes.find(x => x.id === selectedCaseId);
  const tape = document.getElementById('csTape');
  if (!tape) return;
  tape.style.transition = 'none';
  tape.style.transform = 'translateX(0px)';
  let h = '';
  for (let i = 0; i < 24; i++) {
    const it = c.items[i % c.items.length].item;
    h += `<div class="cs-item ${it.c}"><img src="${it.img}"><span>${it.name}</span></div>`;
  }
  tape.innerHTML = h;
}

// РУЛЕТКА С ОТКАТОМ НАЗАД КАК МАШИНА ПЕРЕД СТАРТОМ
async function startCaseSpin() {
  if (isSpinning) return;
  const c = caseTypes.find(x => x.id === selectedCaseId);

  if (c.id === 'free') {
    const left = 86400000 - (Date.now() - (st.last_free_case || 0));
    if (left > 0) { notify(`Бесплатный кейс через ${Math.ceil(left / 3600000)} ч.`, 'err'); return; }
    st.last_free_case = Date.now();
  } else {
    if (Number(st.balance) < c.price) { notify(`Не хватает GRAM! Нужно ${c.price} GRAM`, 'err'); return; }
    st.balance = Number(st.balance) - c.price;
    st.turnover = Number(st.turnover) + c.price;
    if (st.referrer_id) {
      try {
        const rr = await sbReq('players?id=eq.' + st.referrer_id);
        if (rr && rr.length > 0) {
          const b = Number((c.price * 0.1).toFixed(2));
          await sbReq('players?id=eq.' + st.referrer_id, 'PATCH', {
            balance: Number(rr[0].balance) + b,
            ref_earned: Number(rr[0].ref_earned || 0) + b
          });
        }
      } catch (e) {}
    }
  }

  st.cases_opened++;
  const uCp = (c.id !== 'free' && st.coupons > 0);
  if (uCp) st.coupons--;
  await syncSave();

  isSpinning = true;
  document.getElementById('spinCaseBtn').disabled = true;

  const winIdx = 46;
  const winItem = pickWeighted(c.items, uCp);
  const tape = document.getElementById('csTape');
  let h = '';
  for (let i = 0; i < 60; i++) {
    const it = (i === winIdx) ? winItem : pickWeighted(c.items, false);
    h += `<div class="cs-item ${it.c}"><img src="${it.img}"><span>${it.name}</span></div>`;
  }

  // Начинаем со смещения 48px, чтобы было куда откатиться назад
  tape.style.transition = 'none';
  tape.style.transform = 'translateX(-48px)';
  tape.innerHTML = h;

  const wrapW = document.querySelector('.cs-track-wrap').offsetWidth;
  const jitter = Math.floor(Math.random() * 44) - 22;
  const target = (winIdx * 104) + 47 - (wrapW / 2) + jitter;

  // Фаза 1: откат назад на 38px (до -10px) как машина перед рывком
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      tape.style.transition = 'transform 0.38s cubic-bezier(0.3, 0, 0.4, 1)';
      tape.style.transform = 'translateX(-10px)';
    });
  });

  // Фаза 2: плавный разгон, быстрый пролёт и мягкое торможение (5.9 сек)
  setTimeout(() => {
    tape.style.transition = 'transform 5.9s cubic-bezier(0.28, 0.06, 0.12, 1)';
    tape.style.transform = `translateX(-${target}px)`;
  }, 390);

  setTimeout(async () => {
    isSpinning = false;
    st.inv.unshift(winItem);
    if (winItem.price > st.best_win) st.best_win = winItem.price;
    if (c.price > 0 && winItem.price < c.price && st.shields > 0) {
      st.shields--;
      st.balance = Number(st.balance) + c.price;
      notify(`🛡️ Щит Котости вернул ${c.price} GRAM!`, 'ok');
    } else {
      notify(`🎉 Выпал подарок: ${winItem.name} (${winItem.price} GRAM)!`, 'ok');
    }
    await syncSave();
  }, 6380);
}

// КОШЕЛЁК, ЖИВОЙ КУРС И ПОПОЛНЕНИЕ
function openWalletModal() {
  document.getElementById('rateInfo').innerText = `Живой курс: 1.1 GRAM = ${(1.1 * starRate).toFixed(0)} ⭐ (1 GRAM = ${starRate} ⭐)`;
  document.getElementById('wBalGram').innerText = Number(st.balance).toFixed(1).replace('.0', '') + ' GRAM';
  document.getElementById('wBalStars').innerText = Math.round(Number(st.balance) * starRate).toLocaleString('ru-RU') + ' ⭐';
  document.getElementById('opt-GRAM').classList.toggle('on', displayCurrency === 'GRAM');
  document.getElementById('opt-STARS').classList.toggle('on', displayCurrency === 'STARS');
  document.getElementById('walletMod').classList.add('on');
}

function setCurrency(cur) {
  displayCurrency = cur;
  localStorage.setItem('ludCur_' + currentUser.id, cur);
  cMod('walletMod');
  ui();
  notify(cur === 'STARS' ? 'Баланс отображается в Звёздах ⭐' : 'Баланс отображается в GRAM 💎', 'ok');
}

function openDepositModal() {
  switchDepMethod('STARS');
  document.getElementById('depMod').classList.add('on');
}

function switchDepMethod(m) {
  depMethod = m;
  document.getElementById('depTabStars').className = m === 'STARS' ? 'btn' : 'b2';
  document.getElementById('depTabGram').className = m === 'GRAM' ? 'btn' : 'b2';
  document.getElementById('depAmountInp').value = m === 'STARS' ? '55' : '10';
  updateDepCalc();
}

function updateDepCalc() {
  const val = parseFloat(document.getElementById('depAmountInp').value) || 0;
  const grams = depMethod === 'STARS' ? (val / starRate) : val;
  document.getElementById('depCalcHint').innerText = `К зачислению: +${grams.toFixed(2).replace(/\.00$/, '')} GRAM`;
}

function submitDeposit() {
  const val = parseFloat(document.getElementById('depAmountInp').value) || 0;
  if (val <= 0) { notify('Введите корректную сумму!', 'err'); return; }
  cMod('depMod');
  const label = depMethod === 'STARS' ? `${val} ⭐` : `${val} GRAM`;
  notify(`Заявка на пополнение (${label}) создана! Для автооплаты подключим инвойс бота.`, 'ok');
}

// ПРОДАЖА ПОДАРКОВ С ЗАЩИТОЙ ОТ МИСКЛИКА
function askSellOne(idx) {
  const it = st.inv[idx];
  if (!it) return;
  document.getElementById('sellConfirmTitle').innerText = 'Продать подарок?';
  document.getElementById('sellConfirmText').innerHTML = `Вы уверены, что хотите продать <b>${it.name}</b> за <b>${it.price} GRAM</b>?`;
  document.getElementById('sellConfirmBtn').onclick = async () => {
    cMod('sellConfirmMod');
    st.inv.splice(idx, 1);
    st.balance = Number(st.balance) + it.price;
    await syncSave();
    notify(`Продано: ${it.name} (+${it.price} GRAM)`, 'ok');
  };
  document.getElementById('sellConfirmMod').classList.add('on');
}

function askSellAll() {
  if (!st.inv || !st.inv.length) return;
  const tot = st.inv.reduce((s, x) => s + x.price, 0);
  document.getElementById('sellConfirmTitle').innerText = 'Продать всё?';
  document.getElementById('sellConfirmText').innerHTML = `Вы уверены, что хотите продать весь инвентарь (<b>${st.inv.length} шт.</b>) за <b>${tot} GRAM</b>?`;
  document.getElementById('sellConfirmBtn').onclick = async () => {
    cMod('sellConfirmMod');
    st.inv = [];
    st.balance = Number(st.balance) + tot;
    await syncSave();
    notify(`Продано всё за +${tot} GRAM!`, 'ok');
  };
  document.getElementById('sellConfirmMod').classList.add('on');
}
// === ИГРА «ПАДАЮЩАЯ КИРКА» ===
let pickBet = 10;
let pickTurbo = false;
let pickRunning = false;
let pickMissStreak = 0;

const pickTypes = [
  { id: 'cross', name: 'Крест', hp: 0, color: '#ff4757', icon: '❌', w: 34 },
  { id: 'wood', name: 'Деревянная', hp: 100, color: '#cd853f', icon: '🪵', w: 28 },
  { id: 'stone', name: 'Каменная', hp: 150, color: '#95a5a6', icon: '🪨', w: 18 },
  { id: 'iron', name: 'Железная', hp: 200, color: '#dfe6e9', icon: '⚒️', w: 13 },
  { id: 'diamond', name: 'Алмазная', hp: 400, color: '#00d2d3', icon: '💎', w: 7 }
];

const blockTypes = [
  { id: 'dirt', hp: 1, mult: 0, color: '#6d4c41', icon: '🟫', w: 28 },
  { id: 'rock', hp: 1, mult: 0, color: '#636e72', icon: '🪨', w: 24 },
  { id: 'bear', hp: 5, mult: 0.01, color: '#b38867', icon: '🧸', w: 15 },
  { id: 'heart', hp: 10, mult: 0.05, color: '#e84393', icon: '❤️', w: 11 },
  { id: 'star', hp: 15, mult: 0.2, color: '#feca57', icon: '⭐', w: 7 },
  { id: 'ton', hp: 20, mult: 1.0, color: '#0984e3', icon: '💎', w: 4 },
  { id: 'pepe', hp: 30, mult: 5.0, color: '#2ed573', icon: '🐸', w: 1.5 },
  { id: 'gift', hp: 3, mult: 0, color: '#ff6b81', icon: '🎁', w: 3.5 },
  { id: 'shroom', hp: 3, mult: 0, color: '#a55eea', icon: '🍄', w: 3.5 },
  { id: 'upg', hp: 4, mult: 0, color: '#1dd1a1', icon: '⬆️', w: 2.5 }
];

function changePickBet(delta) {
  if (pickRunning) return;
  pickBet = Math.max(5, Math.min(500, pickBet + delta));
  document.getElementById('pickBetLbl').innerText = pickBet + ' GRAM';
}

function togglePickTurbo() {
  pickTurbo = !pickTurbo;
  const b = document.getElementById('pickTurboBtn');
  b.style.background = pickTurbo ? 'var(--gold)' : 'var(--card2)';
  b.style.color = pickTurbo ? '#000' : '#fff';
  notify(pickTurbo ? '⚡ Турбо-режим включён!' : 'Турбо-режим выключен', 'ok');
}

function rollPickaxe() {
  if (pickMissStreak >= 7) {
    pickMissStreak = 0;
    return pickTypes[1 + Math.floor(Math.random() * 4)];
  }
  const tot = pickTypes.reduce((a, x) => a + x.w, 0);
  let r = Math.random() * tot;
  for (let p of pickTypes) {
    if (r < p.w) {
      if (p.id === 'cross') pickMissStreak++;
      else pickMissStreak = 0;
      return p;
    }
    r -= p.w;
  }
  return pickTypes[1];
}

function makeMineGrid() {
  const cols = 7, rows = 14, grid = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const tot = blockTypes.reduce((a, x) => a + x.w, 0);
      let rnd = Math.random() * tot, chosen = blockTypes[0];
      for (let bt of blockTypes) {
        if (rnd < bt.w) { chosen = bt; break; }
        rnd -= bt.w;
      }
      row.push({ ...chosen, curHp: chosen.hp, alive: true });
    }
    grid.push(row);
  }
  return grid;
}

async function startPickRound() {
  if (pickRunning) return;
  if (Number(st.balance) < pickBet) { notify(`Нужно ${pickBet} GRAM для ставки!`, 'err'); return; }

  st.balance = Number(st.balance) - pickBet;
  st.turnover = Number(st.turnover) + pickBet;
  if (st.referrer_id) {
    try {
      const rr = await sbReq('players?id=eq.' + st.referrer_id);
      if (rr && rr.length > 0) {
        const b = Number((pickBet * 0.1).toFixed(2));
        await sbReq('players?id=eq.' + st.referrer_id, 'PATCH', {
          balance: Number(rr[0].balance) + b,
          ref_earned: Number(rr[0].ref_earned || 0) + b
        });
      }
    } catch (e) {}
  }
  await syncSave();

  pickRunning = true;
  document.getElementById('pickSpinBtn').disabled = true;
  const stEl = document.getElementById('pickStatus');
  stEl.innerText = '🎰 Крутим барабан кирки...';

  const result = rollPickaxe();
  const canvas = document.getElementById('pickCanvas');
  const ctx = canvas.getContext('2d');

  // Анимация барабана сверху (ускоренная в турбо)
  let spinStep = 0;
  const maxSteps = pickTurbo ? 8 : 18;
  const spinIv = setInterval(() => {
    const rndP = spinStep >= maxSteps ? result : pickTypes[spinStep % pickTypes.length];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(15,17,26,0.9)';
    ctx.fillRect(60, 40, 280, 90);
    ctx.strokeStyle = rndP.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(60, 40, 280, 90);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${rndP.icon} ${rndP.name}`, 200, 82);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = rndP.color;
    ctx.fillText(rndP.hp > 0 ? `Прочность: ${rndP.hp} HP` : 'Пусто!', 200, 110);

    if (++spinStep > maxSteps) {
      clearInterval(spinIv);
      if (result.id === 'cross') {
        stEl.innerText = `❌ Выпал Крест (${pickMissStreak}/7 до гаранта)`;
        pickRunning = false;
        document.getElementById('pickSpinBtn').disabled = false;
        notify('Выпал Крест! Попробуй ещё раз.', 'err');
      } else {
        runPickDrop(result);
      }
    }
  }, pickTurbo ? 40 : 75);
}

function runPickDrop(startPick) {
  const canvas = document.getElementById('pickCanvas');
  const ctx = canvas.getContext('2d');
  const stEl = document.getElementById('pickStatus');
  const grid = makeMineGrid();

  let curLevelIdx = pickTypes.findIndex(x => x.id === startPick.id);
  let hp = startPick.hp;
  let maxHp = startPick.hp;
  let px = 200, py = 70, vx = (Math.random() - 0.5) * 4, vy = 2;
  let scale = 1, growLevel = 0, growTimer = 0;
  let roundWin = 0, camY = 0, angle = 0;
  const cellW = canvas.width / 7, cellH = 44, startY = 135;

  function explodeAround(r0, c0) {
    for (let r = Math.max(0, r0 - 1); r <= Math.min(grid.length - 1, r0 + 1); r++) {
      for (let c = Math.max(0, c0 - 1); c <= Math.min(6, c0 + 1); c++) {
        const b = grid[r][c];
        if (b && b.alive) {
          b.alive = false;
          if (b.mult > 0) roundWin += pickBet * b.mult;
        }
      }
    }
  }

  const speedMult = pickTurbo ? 2 : 1;
  const loop = setInterval(async () => {
    for (let step = 0; step < speedMult; step++) {
      if (growTimer > 0) {
        growTimer--;
        if (growTimer === 0) { scale = 1; growLevel = 0; }
      }
      vy += 0.28;
      px += vx;
      py += vy;
      angle += 0.14;

      const rad = 18 * scale;
      if (px < rad) { px = rad; vx = Math.abs(vx) * 0.8; }
      if (px > canvas.width - rad) { px = canvas.width - rad; vx = -Math.abs(vx) * 0.8; }

      const targetCam = Math.max(0, py - 150);
      camY += (targetCam - camY) * 0.15;

      // Проверка столкновений с блоками шахты
      const rIdx = Math.floor((py + rad - startY) / cellH);
      const cIdx = Math.floor(px / cellW);

      if (rIdx >= 0 && rIdx < grid.length && cIdx >= 0 && cIdx < 7) {
        const b = grid[rIdx][cIdx];
        if (b && b.alive) {
          b.curHp--;
          hp--;
          vy = -3.8 - Math.random() * 1.5;
          vx = (Math.random() - 0.5) * 6;

          if (b.curHp <= 0) {
            b.alive = false;
            if (b.mult > 0) roundWin += pickBet * b.mult;
            if (b.id === 'gift') explodeAround(rIdx, cIdx);
            if (b.id === 'shroom') {
              growLevel = Math.min(3, growLevel + 1);
              scale = growLevel === 1 ? 1.5 : (growLevel === 2 ? 2.0 : 2.5);
              growTimer = 180;
            }
            if (b.id === 'upg') {
              curLevelIdx = Math.min(4, curLevelIdx + 1);
              maxHp = pickTypes[curLevelIdx].hp;
              hp = maxHp;
            }
          }
        }
      }

      if (hp <= 0 || py > startY + grid.length * cellH + 40) {
        clearInterval(loop);
        pickRunning = false;
        document.getElementById('pickSpinBtn').disabled = false;
        roundWin = Number(roundWin.toFixed(2));
        if (roundWin > 0) {
          st.balance = Number(st.balance) + roundWin;
          if (roundWin > st.best_win) st.best_win = roundWin;
          notify(`⛏️ Добыча из шахты: +${roundWin} GRAM!`, 'ok');
        } else {
          notify('Кирка сломалась! Попробуй ещё.', 'err');
        }
        stEl.innerText = `Итог: +${roundWin} GRAM`;
        await syncSave();
        return;
      }
    }

    // Отрисовка шахты и падающей кирки
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(0, -camY);

    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < 7; c++) {
        const b = grid[r][c];
        if (!b.alive) continue;
        const bx = c * cellW + 2, by = startY + r * cellH + 2;
        ctx.fillStyle = b.color;
        ctx.fillRect(bx, by, cellW - 4, cellH - 4);
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.icon, bx + (cellW - 4) / 2, by + 26);
        if (b.hp > 1) {
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 9px sans-serif';
          ctx.fillText(b.curHp, bx + cellW - 12, by + 11);
        }
      }
    }

    // Рисуем кирку
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.font = `${Math.round(32 * scale)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pickTypes[curLevelIdx].icon, 0, 0);
    ctx.restore();
    ctx.restore();

    stEl.innerText = `${pickTypes[curLevelIdx].icon} HP: ${hp}/${maxHp} | Выигрыш: ${roundWin.toFixed(2)} GRAM`;
  }, 16);
}
// === ПЕРСОНАЖИ, ИНТЕРФЕЙС И ЗАПУСК ===
const games = [
  { id: 'cases', n: 'NFT-Кейсы', i: '📦', o: 'Доступно сразу', k: 'cases' },
  { id: 'pick', n: 'Падающая кирка', i: '⛏️', o: 'Котость', k: 'kotost' },
  { id: 'balls', n: 'Шары (PVP)', i: '🎱', o: 'Котость', k: 'kotost' },
  { id: 'bj', n: 'Блэкджек', i: '🃏', o: 'Артур', k: 'artur' },
  { id: 'road', n: 'Дорога', i: '🐔', o: 'Артур', k: 'artur' },
  { id: 'mines', n: 'Мины', i: '💣', o: 'Фог', k: 'fog' },
  { id: 'mans', n: 'Особняк', i: '🚪', o: 'Фог', k: 'fog' },
  { id: 'storm', n: 'Шторм', i: '🌪️', o: 'Мистер П.', k: 'misterp' },
  { id: 'upg', n: 'Апгрейдер', i: '⚡', o: 'Мистер П.', k: 'misterp' },
  { id: 'rock', n: 'Ракетка', i: '🚀', o: 'Сварщик', k: 'svarshik' },
  { id: 'plink', n: 'Плинко', i: '🔴', o: 'Сварщик', k: 'svarshik' }
];

const npcs = [
  { id: 'kotost', n: 'Котость', r: 'Кирка и Шары • Щиты', a: '<img src="img/персонажи/kot.jpg">', sp: '«Мяу... Открой 3 кейса — открою Кирку, Шары и дам Щит.»', tq: 'Открыть 3 кейса', rw: 'Игры + 1 Щит 🛡️', ok: () => st.cases_opened >= 3 && !st.unl.kotost, pr: () => st.unl.kotost ? 'Открыто ✅' : `Кейсов: ${Math.min(st.cases_opened, 3)}/3`, cl: () => { st.unl.kotost = true; st.shields++; notify('Открыты Кирка и Шары + 🛡️ Щит!', 'ok'); } },
  { id: 'artur', n: 'Артур', r: 'Блэкджек и Дорога • Купоны', a: '<img src="img/персонажи/Artyr.jpg">', sp: '«Здарова! Подкопи 120 GRAM, чтобы я пустил тебя за стол.»', tq: 'Накопить 120 GRAM', rw: 'Игры + Купон 🎟️', ok: () => Number(st.balance) >= 120 && !st.unl.artur, pr: () => st.unl.artur ? 'Открыто ✅' : `Баланс: ${Number(st.balance).toFixed(0)}/120 GRAM`, cl: () => { st.unl.artur = true; st.coupons++; notify('Открыты Блэкджек и Дорога + 🎟️ Купон!', 'ok'); } },
  { id: 'fog', n: 'Фог', r: 'Босс • Мины и Особняк', a: '<img src="img/персонажи/fog.jpg">', sp: '«Р-Р-Р... ОСЛАБЬ МЕНЯ НА 200 ХП, ЕСЛИ СМЕЕШЬ ВОЙТИ...»', tq: 'Потратить 40 GRAM (-200 ХП)', rw: 'Мины и Особняк', ok: () => Number(st.balance) >= 40 && st.fog_hp > 0, pr: () => st.fog_hp <= 0 ? 'Повержен ✅' : `ХП Фога: ${st.fog_hp}/1000`, cl: () => { st.balance -= 40; st.fog_hp = Math.max(0, st.fog_hp - 200); st.unl.fog = true; notify('Удар нанесён (-200 ХП)!', 'ok'); } },
  { id: 'misterp', n: 'Мистер П.', r: 'Шторм и Апгрейдер', a: '🕵️', sp: '«Кто я — узнаешь позже. Что всегда растёт и не падает?»', tq: 'Выбери правильный ответ', rw: 'Шторм + Апгрейдер + 30 GRAM', ok: () => !st.unl.misterp, pr: () => st.unl.misterp ? 'Открыто ✅' : 'Ждёт ответа', isQuiz: true },
  { id: 'svarshik', n: 'Сварщик 5-курс', r: 'Ракетка и Плинко', a: '👨‍🏭', sp: '«Нужны детали для спасения гифтов! Скинь 80 GRAM.»', tq: 'Передать 80 GRAM (макс. 5)', rw: '+1 Деталь ⚙️ + Игры', ok: () => Number(st.balance) >= 80 && st.parts < 5, pr: () => st.parts >= 5 ? 'Собрано (5/5) ✅' : `Деталей: ${st.parts}/5`, cl: () => { st.balance -= 80; st.parts = Math.min(5, st.parts + 1); st.unl.svarshik = true; notify(`Деталь приварена (${st.parts}/5)!`, 'ok'); } }
];

function ui() {
  const banEl = document.getElementById('banSc');
  if (banEl) banEl.classList.toggle('on', !!st.is_banned);

  const curIcon = document.getElementById('curIcon');
  const scEl = document.getElementById('sc');
  if (curIcon) curIcon.innerText = displayCurrency === 'STARS' ? '⭐' : '💎';
  if (scEl) scEl.innerText = formatMoney(st.balance);

  if (document.getElementById('refEarn')) document.getElementById('refEarn').innerText = Number(st.ref_earned || 0).toFixed(1) + ' GRAM';
  if (document.getElementById('stTurn')) document.getElementById('stTurn').innerText = Number(st.turnover).toFixed(0) + ' GRAM';
  if (document.getElementById('stBest')) document.getElementById('stBest').innerText = Number(st.best_win).toFixed(0) + ' GRAM';
  if (document.getElementById('invSh')) document.getElementById('invSh').innerText = st.shields + ' шт.';
  if (document.getElementById('invCp')) document.getElementById('invCp').innerText = st.coupons + ' шт.';
  if (document.getElementById('invPt')) document.getElementById('invPt').innerText = st.parts + ' / 5';

  const curC = caseTypes.find(x => x.id === selectedCaseId);
  if (curC && document.getElementById('curCaseName')) {
    document.getElementById('curCaseName').innerText = curC.name;
    document.getElementById('curCaseSub').innerText = curC.sub;
    const sb = document.getElementById('spinCaseBtn');
    if (!isSpinning && sb) {
      if (curC.id === 'free') {
        const l = 86400000 - (Date.now() - (st.last_free_case || 0));
        if (l > 0) { sb.innerText = `ЧЕРЕЗ ${Math.floor(l / 3600000)}Ч ${Math.floor((l % 3600000) / 60000)}М`; sb.disabled = true; }
        else { sb.innerText = 'ОТКРЫТЬ БЕСПЛАТНО (24Ч)'; sb.disabled = false; }
      } else { sb.innerText = `ОТКРЫТЬ ЗА ${curC.price} GRAM`; sb.disabled = false; }
    }
  }

  const cList = document.getElementById('casesList');
  if (cList) {
    cList.innerHTML = caseTypes.map(c => `<div class="case-card ${c.id === selectedCaseId ? 'sel' : ''}" onclick="selectCase('${c.id}')"><b style="font-size:14px;display:block">${c.name}</b><span style="font-size:11px;color:var(--hint);margin-top:3px;display:block">${c.sub}</span><span class="case-price">${c.price === 0 ? 'БЕСПЛАТНО' : c.price + ' GRAM'}</span></div>`).join('');
  }

  const hasInv = st.inv && st.inv.length > 0;
  if (document.getElementById('nftEmpty')) document.getElementById('nftEmpty').style.display = hasInv ? 'none' : 'block';
  if (document.getElementById('sellAllBtn')) document.getElementById('sellAllBtn').style.display = hasInv ? 'block' : 'none';
  if (document.getElementById('nftGrid')) {
    document.getElementById('nftGrid').innerHTML = (st.inv || []).map((it, idx) => `<div class="nft-item"><img src="${it.img}"><span style="font-weight:700;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%">${it.name}</span><button class="sell-mini" onclick="askSellOne(${idx})">Продать ${it.price}</button></div>`).join('');
  }

  if (document.getElementById('gGrid')) {
    document.getElementById('gGrid').innerHTML = games.map(g => {
      const u = st.unl[g.k];
      return `<div class="tile ${u ? '' : 'lock'}" onclick="selG('${g.id}','${g.n}','${g.o}',${u})">${u ? '' : '<div class="cross">✕</div>'}<span style="font-size:28px;margin-bottom:4px;display:block">${g.i}</span><b style="font-size:13px;display:block">${g.n}</b><span style="font-size:11px;color:var(--hint)">${u ? 'Открыто' : g.o}</span></div>`;
    }).join('');
  }

  if (document.getElementById('nList')) {
    document.getElementById('nList').innerHTML = npcs.map(n => `<div class="npc" onclick="openN('${n.id}')"><div class="ava">${n.a}</div><div style="flex:1"><b style="font-size:15px;display:block">${n.n}</b><span style="font-size:12px;color:var(--hint);display:block">${n.r}</span><span style="font-size:12px;color:#a29bfe;font-weight:700;margin-top:3px;display:block">${n.pr()}</span>${n.id === 'fog' ? `<div class="hp"><div class="hp-f" style="width:${st.fog_hp / 10}%"></div></div>` : ''}</div></div>`).join('');
  }
}

function selG(id, n, o, u) {
  if (!u) { notify(`❌ Игра «${n}» закрыта! (${o})`, 'err'); return; }
  if (id === 'cases') { swTab('cases'); return; }
  if (id === 'pick') { swTab('pick'); return; }
  if (id === 'balls') { openPvpGame(); return; }
  notify(`✅ Режим «${n}» разблокирован! Скоро добавим механику.`, 'ok');
}

function openN(id) {
  const n = npcs.find(x => x.id === id);
  document.getElementById('dAva').innerHTML = n.a; document.getElementById('dName').innerText = n.n;
  document.getElementById('dRole').innerText = n.r; document.getElementById('dTxt').innerText = n.sp;
  document.getElementById('dQst').innerHTML = `<b>${n.tq}</b><br><span style="color:var(--hint)">${n.rw} (${n.pr()})</span>`;
  const btns = document.getElementById('dBtns');
  if (n.isQuiz && !st.unl.misterp) btns.innerHTML = `<button class="b2" onclick="cMod('dMod')">Уйти</button><button class="btn" style="flex:1" onclick="ansQuiz(true)">Номер сезона</button><button class="b2" style="flex:1" onclick="ansQuiz(false)">Мой баланс</button>`;
  else {
    btns.innerHTML = `<button class="b2" onclick="cMod('dMod')">Закрыть</button><button class="btn" style="flex:2" id="dAct">${n.ok() ? 'Выполнить / Открыть' : 'Недоступно'}</button>`;
    const b = document.getElementById('dAct'); b.disabled = !n.ok();
    b.onclick = async () => { n.cl(); await syncSave(); cMod('dMod'); };
  }
  document.getElementById('dMod').classList.add('on');
}

async function ansQuiz(r) {
  cMod('dMod');
  if (r) { st.unl.misterp = true; st.balance = Number(st.balance) + 30; await syncSave(); notify('Верно! Шторм и Апгрейдер открыты (+30 GRAM)', 'ok'); }
  else notify('Неверно! Подумай ещё.', 'err');
}

function swTab(t) {
  document.querySelectorAll('.tab').forEach(x => x.classList.remove('on'));
  document.querySelectorAll('.nav-tab, .pc-tab').forEach(x => x.classList.remove('on'));
  const targetTab = document.getElementById('t-' + t);
  if (targetTab) targetTab.classList.add('on');
  const nb = document.getElementById('nav-' + t);
  const pb = document.getElementById('pc-' + t);
  if (nb) nb.classList.add('on');
  if (pb) pb.classList.add('on');
  if (t === 'top') loadLeaderboard();
}

// НАСТОЯЩИЙ ОНЛАЙН В РЕАЛЬНОМ ВРЕМЕНИ
async function pingOnline() {
  try {
    const activeAfter = Date.now() - 120000;
    await sbReq('players?id=eq.' + currentUser.id, 'PATCH', { last_free_case: Date.now() });
    const onlineRows = await sbReq('players?select=id&last_free_case=gt.' + activeAfter);
    const cnt = Math.max(1, (onlineRows && onlineRows.length) || 1);
    const elCnt = document.getElementById('onlineCnt');
    if (elCnt) elCnt.innerText = cnt;
  } catch (e) {}
}

// ИНИЦИАЛИЗАЦИЯ ПРИ ЗАГРУЗКЕ
window.addEventListener('load', async () => {
  buildMissingScreens();
  buildModals();

  const tg = window.Telegram && window.Telegram.WebApp;
  let startParam = '';
  if (tg) {
    tg.ready(); tg.expand();
    if (typeof tg.requestFullscreen === 'function') tg.requestFullscreen();
        if (tg.initDataUnsafe && tg.initDataUnsafe.user) {
      const u = tg.initDataUnsafe.user;
      currentUser = { id: u.id, username: u.username || '', first_name: u.first_name || 'Игрок', photo_url: u.photo_url || '' };
    }
    startParam = (tg.initDataUnsafe && tg.initDataUnsafe.start_param) || '';
  }

  displayCurrency = localStorage.getItem('ludCur_' + currentUser.id) || 'GRAM';
  const localData = localStorage.getItem('ludSave_v14_' + currentUser.id);
  if (localData) st = { ...st, ...JSON.parse(localData) };

  if (currentUser.photo_url) {
    if (document.getElementById('topAva')) document.getElementById('topAva').innerHTML = `<img src="${currentUser.photo_url}">`;
    if (document.getElementById('pAva')) document.getElementById('pAva').innerHTML = `<img src="${currentUser.photo_url}">`;
  }
  if (document.getElementById('pName')) document.getElementById('pName').innerText = currentUser.first_name + (currentUser.username ? ' (@' + currentUser.username + ')' : '');
  if (document.getElementById('pId')) document.getElementById('pId').innerText = 'ID: ' + currentUser.id;
  if (currentUser.id === ADMIN_ID && document.getElementById('adminOpenBtn')) document.getElementById('adminOpenBtn').style.display = 'block';

  renderTapePreview();
  ui();
  updateLiveRate();

  try {
    const rows = await sbReq('players?id=eq.' + currentUser.id);
    if (rows && rows.length > 0) {
      st = { ...st, ...rows[0] };
      localStorage.setItem('ludSave_v14_' + currentUser.id, JSON.stringify(st));
      await sbReq('players?id=eq.' + currentUser.id, 'PATCH', { username: currentUser.username, first_name: currentUser.first_name });
    } else {
      let refId = null;
      if (startParam.startsWith('ref_')) {
        const p = parseInt(startParam.replace('ref_', ''));
        if (p && p !== currentUser.id) refId = p;
      }
      if (refId) {
        st.balance = Number(st.balance) + 5; st.referrer_id = refId;
        const rr = await sbReq('players?id=eq.' + refId);
        if (rr && rr.length > 0) await sbReq('players?id=eq.' + refId, 'PATCH', { balance: Number(rr[0].balance) + 5, ref_earned: Number(rr[0].ref_earned || 0) + 5 });
        notify('Бонус по реф-ссылке: +5 GRAM!', 'ok');
      }
      await sbReq('players', 'POST', [{ id: currentUser.id, username: currentUser.username, first_name: currentUser.first_name, ...st }]);
    }
    ui();
    loadLeaderboard();
    pingOnline();
    setInterval(pingOnline, 20000);
  } catch (e) {}
});
let toastTmr = null;
function notify(msg, type = '') {
  const t = document.getElementById('toast');
  if (!t) return;
  t.innerText = msg; t.className = 'toast show ' + type;
  clearTimeout(toastTmr); toastTmr = setTimeout(() => t.classList.remove('show'), 3200);
}
function cMod(id) { const m = document.getElementById(id); if (m) m.classList.remove('on'); }
let balTaps = 0, balTmr = null;
function tapBal() {
  balTaps++; clearTimeout(balTmr); balTmr = setTimeout(() => balTaps = 0, 1500);
  if (balTaps >= 5 && currentUser.id === ADMIN_ID) { balTaps = 0; document.getElementById('aMod').classList.add('on'); }
}
function getRefLink() { return 'https://t.me' + '/' + BOT_USERNAME + '?startapp=ref_' + currentUser.id; }
function copyRef() { navigator.clipboard.writeText(getRefLink()); notify('Реф-ссылка скопирована!', 'ok'); }
function shareRef() {
  const tg = window.Telegram && window.Telegram.WebApp;
  const url = 'https://t.me' + '/share/url?url=' + encodeURIComponent(getRefLink()) + '&text=' + encodeURIComponent('Залетай в LudEn и получи +5 GRAM!');
  if (tg) tg.openTelegramLink(url); else copyRef();
}
async function syncSave() {
  localStorage.setItem('ludSave_v14_' + currentUser.id, JSON.stringify(st));
  ui();
  try {
    await sbReq('players?id=eq.' + currentUser.id, 'PATCH', {
      balance: st.balance, turnover: st.turnover, best_win: st.best_win,
      cases_opened: st.cases_opened, shields: st.shields, coupons: st.coupons,
      parts: st.parts, fog_hp: st.fog_hp, inv: st.inv, unl: st.unl, is_banned: st.is_banned
    });
  } catch (e) {}
}
async function loadLeaderboard() {
  try {
    const data = await sbReq('players?select=id,first_name,username,turnover&order=turnover.desc&limit=20');
    document.getElementById('lbList').innerHTML = data.map((r, idx) => `<div class="lb-item ${r.id === currentUser.id ? 'lb-me' : ''}"><div><b>#${idx + 1}</b> ${r.first_name || r.username || ('ID ' + r.id)}</div><div style="font-weight:800;color:var(--gold)">${Number(r.turnover).toFixed(0)} GRAM</div></div>`).join('');
  } catch (e) {}
}
async function findTargetUser(raw) {
  if (!raw || raw == currentUser.id) return { id: currentUser.id, data: st };
  const clean = raw.replace('@', ''), path = /^\d+$/.test(clean) ? ('players?id=eq.' + clean) : ('players?username=ilike.' + clean);
  const rows = await sbReq(path); return (rows && rows.length > 0) ? { id: rows[0].id, data: rows[0] } : null;
}
async function aCoin(s) {
  const raw = document.getElementById('aTarget').value.trim(), v = parseFloat(document.getElementById('aAmt').value) || 0, t = await findTargetUser(raw);
  if (!t) { notify('Игрок не найден!', 'err'); return; }
  const nb = Math.max(0, Number(t.data.balance) + v * s);
  if (t.id === currentUser.id) { st.balance = nb; await syncSave(); } else await sbReq('players?id=eq.' + t.id, 'PATCH', { balance: nb });
  notify(`Баланс ${t.data.first_name || t.id}: ${nb} GRAM`, 'ok');
}
async function aBan(s) {
  const raw = document.getElementById('aTarget').value.trim(), t = await findTargetUser(raw);
  if (!t) { notify('Игрок не найден!', 'err'); return; }
  if (t.id === currentUser.id) { st.is_banned = s; await syncSave(); } else await sbReq('players?id=eq.' + t.id, 'PATCH', { is_banned: s });
  notify(s ? 'Игрок забанен!' : 'Игрок разбанен!', s ? 'err' : 'ok');
}
async function createAdminPromo() {
  const code = document.getElementById('newPromoCode').value.trim().toUpperCase(), reward = parseFloat(document.getElementById('newPromoReward').value) || 0, uses = parseInt(document.getElementById('newPromoUses').value) || 1;
  if (!code || reward <= 0) { notify('Введи код и награду!', 'err'); return; }
  try { await sbReq('promos', 'POST', [{ code, reward, uses_left: uses }]); document.getElementById('newPromoCode').value = ''; notify(`Промокод ${code} на ${reward} GRAM (${uses} актов) создан!`, 'ok'); }
  catch (e) { notify('Ошибка создания', 'err'); }
}
async function usePromo() {
  const code = document.getElementById('promoInp').value.trim().toUpperCase(); if (!code) return;
  const used = JSON.parse(localStorage.getItem('usedPromos_' + currentUser.id) || '[]');
  if (used.includes(code)) { notify('Ты уже вводил этот промокод!', 'err'); return; }
  if (code === 'LUDEN') { used.push(code); localStorage.setItem('usedPromos_' + currentUser.id, JSON.stringify(used)); st.balance = Number(st.balance) + 100; await syncSave(); document.getElementById('promoInp').value = ''; notify('Промокод LUDEN активирован: +100 GRAM!', 'ok'); return; }
  try {
    const rows = await sbReq('promos?code=eq.' + code);
    if (!rows || rows.length === 0 || rows[0].uses_left <= 0) { notify('Промокод не найден или закончился!', 'err'); return; }
    const p = rows[0]; await sbReq('promos?code=eq.' + code, 'PATCH', { uses_left: p.uses_left - 1 });
    used.push(code); localStorage.setItem('usedPromos_' + currentUser.id, JSON.stringify(used)); st.balance = Number(st.balance) + Number(p.reward);
    await syncSave(); document.getElementById('promoInp').value = ''; notify(`Промокод ${code} активирован: +${p.reward} GRAM!`, 'ok');
  } catch (e) { notify('Ошибка проверки промокода', 'err'); }
}
buildMissingScreens();
buildModals();
renderTapePreview();
ui();
const admBtn = document.getElementById('adminOpenBtn');
if (admBtn && Number(currentUser.id) === ADMIN_ID) admBtn.style.display = 'block';
// === ОБНОВЛЁННАЯ «ПАДАЮЩАЯ КИРКА» С ТВОИМИ 6 КАРТИНКАМИ ===
const pickImages = {};
const pickList = [
  { id: 'cross', name: 'Крест', hp: 0, color: '#ff4757', icon: '❌', w: 32, file: '' },
  { id: 'wood', name: 'Деревянная', hp: 100, color: '#cd853f', icon: '🪵', w: 26, file: 'img/Кирка/Wooden_Pickaxe_JE3_BE3.png' },
  { id: 'stone', name: 'Каменная', hp: 150, color: '#95a5a6', icon: '🪨', w: 18, file: 'img/Кирка/Stone_Pickaxe_JE2_BE2.png' },
  { id: 'iron', name: 'Железная', hp: 200, color: '#dfe6e9', icon: '⚒️', w: 12, file: 'img/Кирка/Iron_Pickaxe_JE3_BE2.png' },
  { id: 'gold', name: 'Золотая', hp: 250, color: '#feca57', icon: '✨', w: 7, file: 'img/Кирка/Golden_Pickaxe_JE4_BE3.png' },
  { id: 'diamond', name: 'Алмазная', hp: 350, color: '#00d2d3', icon: '💎', w: 3.5, file: 'img/Кирка/Diamond_Pickaxe_JE3_BE3.png' },
  { id: 'netherite', name: 'Незеритовая', hp: 500, color: '#a55eea', icon: '🔥', w: 1.5, file: 'img/Кирка/Netherite_Pickaxe_JE3_BE2.png' }
];
pickList.forEach(p => { if (p.file) { const im = new Image(); im.src = p.file; pickImages[p.id] = im; } });

// Реалистичный баланс шахты: 82% земля/камень/руда, 18% редкие подарки и бонусы
const mineBlocks2D = [
  { id: 'dirt', hp: 1, mult: 0, color: '#795548', top: '#4caf50', icon: '', w: 42 },
  { id: 'rock', hp: 2, mult: 0, color: '#7f8c8d', top: '#95a5a6', icon: '', w: 32 },
  { id: 'ore', hp: 3, mult: 0.02, color: '#636e72', top: '#00cec9', icon: '🔹', w: 8 },
  { id: 'bear', hp: 5, mult: 0.05, color: '#8d6e63', top: '#d7ccc8', icon: '🧸', w: 5 },
  { id: 'heart', hp: 8, mult: 0.15, color: '#c2185b', top: '#f48fb1', icon: '❤️', w: 4 },
  { id: 'star', hp: 12, mult: 0.4, color: '#f57f17', top: '#fff59d', icon: '⭐', w: 2.5 },
  { id: 'ton', hp: 18, mult: 1.5, color: '#0277bd', top: '#81d4fa', icon: '💎', w: 1.5 },
  { id: 'pepe', hp: 25, mult: 6.0, color: '#2e7d32', top: '#a5d6a7', icon: '🐸', w: 0.5 },
  { id: 'gift', hp: 3, mult: 0, color: '#d81b60', top: '#ff80ab', icon: '🎁', w: 1.8 },
  { id: 'shroom', hp: 3, mult: 0, color: '#6a1b9a', top: '#ea80fc', icon: '🍄', w: 1.5 },
  { id: 'upg', hp: 4, mult: 0, color: '#00695c', top: '#64ffda', icon: '⬆️', w: 1.2 }
];

rollPickaxe = function() {
  if (pickMissStreak >= 7) { pickMissStreak = 0; return pickList[1 + Math.floor(Math.random() * 6)]; }
  const tot = pickList.reduce((a, x) => a + x.w, 0);
  let r = Math.random() * tot;
  for (let p of pickList) { if (r < p.w) { pickMissStreak = p.id === 'cross' ? pickMissStreak + 1 : 0; return p; } r -= p.w; }
  return pickList[1];
};

makeMineGrid = function() {
  const cols = 7, rows = 18, grid = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const pool = r === 0 ? [mineBlocks2D[0]] : mineBlocks2D;
      const tot = pool.reduce((a, x) => a + x.w, 0);
      let rnd = Math.random() * tot, chosen = pool[0];
      for (let bt of pool) { if (rnd < bt.w) { chosen = bt; break; } rnd -= bt.w; }
      row.push({ ...chosen, curHp: chosen.hp, alive: true, hasGrass: r === 0 });
    }
    grid.push(row);
  }
  return grid;
};

runPickDrop = function(startPick) {
  const canvas = document.getElementById('pickCanvas'), ctx = canvas.getContext('2d'), stEl = document.getElementById('pickStatus');
  ctx.imageSmoothingEnabled = false;
  const grid = makeMineGrid();
  let curIdx = pickList.findIndex(x => x.id === startPick.id);
  let hp = startPick.hp, maxHp = startPick.hp;
  let px = 200, py = 75, vx = (Math.random() - 0.5) * 4, vy = 2;
  let scale = 1, growLevel = 0, growTimer = 0, roundWin = 0, camY = 0, angle = 0;
  const cellW = canvas.width / 7, cellH = 46, startY = 135;

  function explode(r0, c0) {
    for (let r = Math.max(0, r0 - 1); r <= Math.min(grid.length - 1, r0 + 1); r++)
      for (let c = Math.max(0, c0 - 1); c <= Math.min(6, c0 + 1); c++) {
        const b = grid[r][c];
        if (b && b.alive) { b.alive = false; if (b.mult > 0) roundWin += pickBet * b.mult; }
      }
  }

  const speed = pickTurbo ? 2 : 1;
  const loop = setInterval(async () => {
    for (let s = 0; s < speed; s++) {
      if (growTimer > 0 && --growTimer === 0) { scale = 1; growLevel = 0; }
      vy += 0.28; px += vx; py += vy; angle += 0.14;
      const rad = 20 * scale;
      if (px < rad) { px = rad; vx = Math.abs(vx) * 0.8; }
      if (px > canvas.width - rad) { px = canvas.width - rad; vx = -Math.abs(vx) * 0.8; }
      camY += (Math.max(0, py - 150) - camY) * 0.15;

      const rIdx = Math.floor((py + rad - startY) / cellH), cIdx = Math.floor(px / cellW);
      if (rIdx >= 0 && rIdx < grid.length && cIdx >= 0 && cIdx < 7) {
        const b = grid[rIdx][cIdx];
        if (b && b.alive) {
          b.curHp--; hp--;
          vy = -3.8 - Math.random() * 1.4; vx = (Math.random() - 0.5) * 6;
          if (b.curHp <= 0) {
            b.alive = false;
            if (b.mult > 0) roundWin += pickBet * b.mult;
            if (b.id === 'gift') explode(rIdx, cIdx);
            if (b.id === 'shroom') { growLevel = Math.min(3, growLevel + 1); scale = [1, 1.5, 2, 2.5][growLevel]; growTimer = 180; }
            if (b.id === 'upg') { curIdx = Math.min(pickList.length - 1, curIdx + 1); maxHp = pickList[curIdx].hp; hp = maxHp; }
          }
        }
      }
      if (hp <= 0 || py > startY + grid.length * cellH + 40) {
        clearInterval(loop); pickRunning = false; document.getElementById('pickSpinBtn').disabled = false;
        roundWin = Number(roundWin.toFixed(2));
        if (roundWin > 0) { st.balance = Number(st.balance) + roundWin; if (roundWin > st.best_win) st.best_win = roundWin; notify(`⛏️ Добыто: +${roundWin} GRAM!`, 'ok'); }
        else notify('Кирка сломалась! Попробуй ещё.', 'err');
        stEl.innerText = `Итог: +${roundWin} GRAM`; await syncSave(); return;
      }
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save(); ctx.translate(0, -camY);
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < 7; c++) {
        const b = grid[r][c]; if (!b.alive) continue;
        const bx = c * cellW + 1, by = startY + r * cellH + 1, bw = cellW - 2, bh = cellH - 2;
        ctx.fillStyle = b.color; ctx.fillRect(bx, by, bw, bh);
        // 2D-верхняя кромка (трава для верхнего слоя или блик породы)
        ctx.fillStyle = b.hasGrass ? '#2ecc71' : b.top;
        ctx.fillRect(bx, by, bw, b.hasGrass ? 8 : 4);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.strokeRect(bx, by, bw, bh);
        if (b.icon) { ctx.font = '19px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(b.icon, bx + bw / 2, by + 29); }
        if (b.hp > 1 && b.icon) { ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'; ctx.fillText(b.curHp, bx + bw - 10, by + 12); }
      }
    }

    // Отрисовка твоей пиксельной кирки
    ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
    const sz = Math.round(40 * scale), curPick = pickList[curIdx], img = pickImages[curPick.id];
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    } else {
      ctx.font = `${sz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(curPick.icon, 0, 0);
    }
    ctx.restore(); ctx.restore();
    stEl.innerText = `${curPick.name} (${hp}/${maxHp} HP) | +${roundWin.toFixed(2)} GRAM`;
  }, 16);
};
// === КРУГЛЫЙ ПИКСЕЛЬНЫЙ БАРАБАН В СТИЛЕ РЕФЕРЕНСА ===
function drawPickDrum(ctx, w, h, curItem, nextItem, offsetRatio) {
  ctx.clearRect(0, 0, w, h);
  // Небо и пиксельные облака/остров на фоне
  const sky = ctx.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#6bb5ff'); sky.addColorStop(1, '#bce0fd');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, 260);

  // Пиксельный парящий остров слева сверху
  ctx.fillStyle = '#689f38'; ctx.fillRect(22, 36, 76, 10);
  ctx.fillStyle = '#795548'; ctx.fillRect(30, 46, 60, 14); ctx.fillRect(42, 60, 36, 10);

  // Пиксельная земля и камень снизу под барабаном
  const cellW = w / 7, startY = 248;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 7; c++) {
      const bx = c * cellW, by = startY + r * 44;
      const isStone = (r > 1 && (c + r) % 2 === 0);
      ctx.fillStyle = isStone ? '#8d99ae' : '#c86d2d';
      ctx.fillRect(bx + 1, by + 1, cellW - 2, 42);
      if (r === 0) {
        ctx.fillStyle = '#4cd137'; ctx.fillRect(bx + 1, by + 1, cellW - 2, 9);
        ctx.fillStyle = '#44bd32'; ctx.fillRect(bx + 6, by + 10, 12, 4);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.strokeRect(bx + 1, by + 1, cellW - 2, 42);
    }
  }

  // Круглый металлический барабан по центру
  const cx = w / 2, cy = 178, R = 66;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = '#1e2235'; ctx.fill();
  ctx.lineWidth = 10; ctx.strokeStyle = '#3b4262'; ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = '#141724'; ctx.stroke();

  // Внутреннее окно барабана (обрезка по кругу)
  ctx.beginPath(); ctx.arc(cx, cy, R - 7, 0, Math.PI * 2); ctx.clip();

  const drawSlot = (item, yPos) => {
    if (!item) return;
    const img = pickImages[item.id];
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, cx - 28, yPos - 28, 56, 56);
    } else if (item.id === 'cross') {
      ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 18, yPos - 18); ctx.lineTo(cx + 18, yPos + 18);
      ctx.moveTo(cx + 18, yPos - 18); ctx.lineTo(cx - 18, yPos + 18); ctx.stroke();
    } else {
      ctx.font = '38px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(item.icon, cx, yPos);
    }
  };

  const shift = offsetRatio * 95;
  drawSlot(curItem, cy + shift);
  if (nextItem) drawSlot(nextItem, cy - 95 + shift);
  ctx.restore();

  // Две зелёные треугольные стрелки по бокам барабана
  ctx.fillStyle = '#2ed573'; ctx.strokeStyle = '#10ac84'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - R + 16, cy); ctx.lineTo(cx - R + 2, cy - 10); ctx.lineTo(cx - R + 2, cy + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + R - 16, cy); ctx.lineTo(cx + R - 2, cy - 10); ctx.lineTo(cx + R - 2, cy + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
}
// === ЗАПУСК ПРОКРУТКИ КРУГЛОГО БАРАБАНА И ПАНЕЛЬ КАК НА РЕФЕРЕНСЕ ===
function stylePickPanel() {
  const ctrl = document.querySelector('.pick-ctrl');
  if (!ctrl) return;
  ctrl.style.cssText = 'padding:14px 16px;background:linear-gradient(180deg,#1c1612,#120e0b);border-top:2px solid #3a2c20;display:flex;flex-direction:column;gap:10px';
  ctrl.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;width:100%">
      <div style="display:flex;flex-direction:column;gap:8px">
        <button class="p-circle" id="pickTurboBtn" onclick="togglePickTurbo()" title="Турбо">≫</button>
        <button class="p-circle" onclick="document.getElementById('pickRulesMod').classList.add('on')" title="Правила">📜</button>
      </div>
      <div style="display:flex;align-items:center;gap:14px">
        <button class="p-circle" style="width:46px;height:46px;font-size:22px" onclick="changePickBet(-5)">−</button>
        <button class="p-spin" id="pickSpinBtn" style="width:74px;height:74px;font-size:30px;background:rgba(255,255,255,.08);border:3px solid #fff" onclick="startPickRound()">↻</button>
        <button class="p-circle" style="width:46px;height:46px;font-size:22px" onclick="changePickBet(5)">+</button>
      </div>
      <div style="width:42px"></div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;padding-top:4px;border-top:1px solid rgba(255,255,255,.08)">
      <div><div style="font-size:10px;color:var(--hint);font-weight:800">БАЛАНС (${displayCurrency})</div><b id="pickBalLbl" style="font-size:15px">${formatMoney(st.balance)}</b></div>
      <div style="text-align:right"><div style="font-size:10px;color:var(--hint);font-weight:800">СТАВКА</div><b id="pickBetLbl" style="font-size:15px;color:var(--gold)">${pickBet} GRAM</b></div>
    </div>
  `;
  const c = document.getElementById('pickCanvas');
  if (c) {
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    drawPickDrum(ctx, c.width, c.height, pickList[0], null, 0);
  }
}

const origUi = ui;
ui = function() {
  origUi();
  const pb = document.getElementById('pickBalLbl');
  if (pb) pb.innerText = formatMoney(st.balance);
  const pbet = document.getElementById('pickBetLbl');
  if (pbet) pbet.innerText = pickBet + ' GRAM';
};

startPickRound = async function() {
  if (pickRunning) return;
  if (Number(st.balance) < pickBet) { notify(`Нужно ${pickBet} GRAM для ставки!`, 'err'); return; }

  st.balance = Number(st.balance) - pickBet;
  st.turnover = Number(st.turnover) + pickBet;
  if (st.referrer_id) {
    try {
      const rr = await sbReq('players?id=eq.' + st.referrer_id);
      if (rr && rr.length > 0) {
        const b = Number((pickBet * 0.1).toFixed(2));
        await sbReq('players?id=eq.' + st.referrer_id, 'PATCH', {
          balance: Number(rr[0].balance) + b,
          ref_earned: Number(rr[0].ref_earned || 0) + b
        });
      }
    } catch (e) {}
  }
  await syncSave();

  pickRunning = true;
  const spinBtn = document.getElementById('pickSpinBtn');
  if (spinBtn) spinBtn.disabled = true;
  const stEl = document.getElementById('pickStatus');
  if (stEl) stEl.innerText = '🎰 Крутим барабан...';

  const result = rollPickaxe();
  const canvas = document.getElementById('pickCanvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Формируем ленту слотов внутри круглого барабана
  const steps = pickTurbo ? 10 : 22;
  const reel = [];
  for (let i = 0; i < steps; i++) reel.push(pickList[i % pickList.length]);
  reel.push(result);

  let idx = 0, prog = 0;
  const speed = pickTurbo ? 0.28 : 0.14;

  const anim = setInterval(() => {
    prog += speed;
    if (prog >= 1) {
      prog = 0;
      idx++;
    }
    if (idx >= reel.length - 1) {
      clearInterval(anim);
      drawPickDrum(ctx, canvas.width, canvas.height, result, null, 0);
      setTimeout(() => {
        if (result.id === 'cross') {
          if (stEl) stEl.innerText = `❌ Крест (${pickMissStreak}/7 до гаранта)`;
          pickRunning = false;
          if (spinBtn) spinBtn.disabled = false;
          notify('Выпал Крест! Крути ещё.', 'err');
        } else {
          if (stEl) stEl.innerText = `${result.name} (${result.hp} HP)!`;
          runPickDrop(result);
        }
      }, pickTurbo ? 180 : 420);
      return;
    }
    drawPickDrum(ctx, canvas.width, canvas.height, reel[idx], reel[idx + 1], prog);
  }, 16);
};

stylePickPanel();
// === БЕСКОНЕЧНАЯ ШАХТА, 7 ВИДОВ РУДЫ И РЕДКИЕ ПОДАРКИ ===
const infiniteBlocks = [
  { id: 'dirt', name: 'Земля', hp: 1, mult: 0, color: '#795548', speck: '#5d4037', icon: '', w: 34 },
  { id: 'rock', name: 'Камень', hp: 2, mult: 0, color: '#7f8c8d', speck: '#636e72', icon: '', w: 28 },
  { id: 'coal', name: 'Уголь', hp: 2, mult: 0.02, color: '#636e72', speck: '#1e272e', icon: '⚫', w: 8 },
  { id: 'iron', name: 'Железо', hp: 3, mult: 0.05, color: '#636e72', speck: '#f5cd79', icon: '⚪', w: 6 },
  { id: 'gold', name: 'Золото', hp: 4, mult: 0.12, color: '#636e72', speck: '#feca57', icon: '🟡', w: 4.5 },
  { id: 'redstone', name: 'Редстоун', hp: 5, mult: 0.20, color: '#636e72', speck: '#ff4757', icon: '🔴', w: 3.5 },
  { id: 'lapis', name: 'Лазурит', hp: 5, mult: 0.30, color: '#636e72', speck: '#0984e3', icon: '🔵', w: 2.5 },
  { id: 'diamond', name: 'Алмаз', hp: 7, mult: 0.60, color: '#636e72', speck: '#00d2d3', icon: '💠', w: 1.5 },
  { id: 'emerald', name: 'Изумруд', hp: 9, mult: 1.20, color: '#636e72', speck: '#2ed573', icon: '💚', w: 0.8 },
  { id: 'bear', name: 'Мишка', hp: 5, mult: 0.05, color: '#8d6e63', speck: '#d7ccc8', icon: '🧸', w: 2.8 },
  { id: 'heart', name: 'Сердце', hp: 8, mult: 0.15, color: '#c2185b', speck: '#f48fb1', icon: '❤️', w: 2.2 },
  { id: 'star', name: 'Звезда', hp: 12, mult: 0.40, color: '#f57f17', speck: '#fff59d', icon: '⭐', w: 1.4 },
  { id: 'ton', name: 'TON', hp: 18, mult: 1.50, color: '#0277bd', speck: '#81d4fa', icon: '💎', w: 0.8 },
  { id: 'pepe', name: 'Пепе', hp: 25, mult: 6.00, color: '#2e7d32', speck: '#a5d6a7', icon: '🐸', w: 0.3 },
  { id: 'gift', name: 'Сюрприз', hp: 3, mult: 0, color: '#d81b60', speck: '#ff80ab', icon: '🎁', w: 1.4 },
  { id: 'shroom', name: 'Мухомор', hp: 1, mult: 0, color: '#6a1b9a', speck: '#ea80fc', icon: '🍄', w: 1.3 },
  { id: 'upg', name: 'Апгрейд', hp: 1, mult: 0, color: '#00695c', speck: '#64ffda', icon: '⬆️', w: 1.0 }
];

function genMineRow(rowIdx) {
  const row = [], pool = rowIdx === 0 ? [infiniteBlocks[0]] : infiniteBlocks;
  const tot = pool.reduce((a, x) => a + x.w, 0);
  for (let c = 0; c < 7; c++) {
    let rnd = Math.random() * tot, chosen = pool[0];
    for (let bt of pool) { if (rnd < bt.w) { chosen = bt; break; } rnd -= bt.w; }
    row.push({ ...chosen, curHp: chosen.hp, alive: true, hasGrass: rowIdx === 0 });
  }
  return row;
}

// Обновляем окно Правил с учётом всех 7 руд
const rulesBox = document.querySelector('#pickRulesMod .box div');
if (rulesBox) {
  rulesBox.innerHTML = `
    <p>• <b>Кирки:</b> Деревянная (100 HP), Каменная (150 HP), Железная (200 HP), Золотая (250 HP), Алмазная (350 HP), Незеритовая (500 HP).</p>
    <p>• <b>Руды:</b> ⚫ Уголь (x0.02), ⚪ Железо (x0.05), 🟡 Золото (x0.12), 🔴 Редстоун (x0.20), 🔵 Лазурит (x0.30), 💠 Алмаз (x0.60), 💚 Изумруд (x1.20).</p>
    <p>• <b>Редкие подарки и бонусы:</b> 🧸 Мишка (x0.05), ❤️ Сердце (x0.15), ⭐ Звезда (x0.40), 💎 TON (x1.50), 🐸 Пепе (x6.00), 🎁 Взрыв вокруг, 🍄 Рост кирки, ⬆️ Ремонт и апгрейд.</p>
  `;
}

runPickDrop = function(startPick) {
  const canvas = document.getElementById('pickCanvas'), ctx = canvas.getContext('2d'), stEl = document.getElementById('pickStatus');
  ctx.imageSmoothingEnabled = false;
  const grid = [];
  for (let r = 0; r < 16; r++) grid.push(genMineRow(r));

  let curIdx = pickList.findIndex(x => x.id === startPick.id);
  let hp = startPick.hp, maxHp = startPick.hp;
  let px = 200, py = 178, vx = (Math.random() - 0.5) * 4, vy = 2;
  let scale = 1, growLevel = 0, growTimer = 0, roundWin = 0, camY = 0, angle = 0;
  const cellW = canvas.width / 7, cellH = 44, startY = 248;

  function explode(r0, c0) {
    for (let r = Math.max(0, r0 - 1); r <= Math.min(grid.length - 1, r0 + 1); r++)
      for (let c = Math.max(0, c0 - 1); c <= Math.min(6, c0 + 1); c++) {
        const b = grid[r][c];
        if (b && b.alive) { b.alive = false; if (b.mult > 0) roundWin += pickBet * b.mult; }
      }
  }

  const speed = pickTurbo ? 2 : 1;
  const loop = setInterval(async () => {
    for (let s = 0; s < speed; s++) {
      if (growTimer > 0 && --growTimer === 0) { scale = 1; growLevel = 0; }
      vy += 0.28; px += vx; py += vy; angle += 0.14;
      const rad = 20 * scale;
      if (px < rad) { px = rad; vx = Math.abs(vx) * 0.8; }
      if (px > canvas.width - rad) { px = canvas.width - rad; vx = -Math.abs(vx) * 0.8; }
      camY += (Math.max(0, py - 160) - camY) * 0.15;

      const rIdx = Math.floor((py + rad - startY) / cellH), cIdx = Math.floor(px / cellW);
      // Бесконечно достраиваем новые ряды шахты впереди кирки!
      while (grid.length <= rIdx + 12) grid.push(genMineRow(grid.length));

      if (rIdx >= 0 && cIdx >= 0 && cIdx < 7) {
        const b = grid[rIdx][cIdx];
        if (b && b.alive) {
          b.curHp--; hp--;
          vy = -3.8 - Math.random() * 1.4; vx = (Math.random() - 0.5) * 6;
          if (b.curHp <= 0) {
            b.alive = false;
            if (b.mult > 0) roundWin += pickBet * b.mult;
            if (b.id === 'gift') explode(rIdx, cIdx);
            if (b.id === 'shroom') { growLevel = Math.min(3, growLevel + 1); scale = [1, 1.5, 2, 2.5][growLevel]; growTimer = 180; }
            if (b.id === 'upg') { curIdx = Math.min(pickList.length - 1, curIdx + 1); maxHp = pickList[curIdx].hp; hp = maxHp; }
          }
        }
      }
      if (hp <= 0) {
        clearInterval(loop); pickRunning = false;
        const sb = document.getElementById('pickSpinBtn'); if (sb) sb.disabled = false;
        roundWin = Number(roundWin.toFixed(2));
        if (roundWin > 0) { st.balance = Number(st.balance) + roundWin; if (roundWin > st.best_win) st.best_win = roundWin; notify(`⛏️ Добыто: +${roundWin} GRAM!`, 'ok'); }
        else notify('Кирка сломалась! Попробуй ещё.', 'err');
        stEl.innerText = `Итог: +${roundWin} GRAM`; await syncSave(); return;
      }
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save(); ctx.translate(0, -camY);

    // Небо сверху шахты
    ctx.fillStyle = '#74b9ff'; ctx.fillRect(0, 0, canvas.width, startY);

    const firstVis = Math.max(0, Math.floor((camY - startY) / cellH) - 1);
    const lastVis = Math.min(grid.length - 1, Math.ceil((camY + canvas.height - startY) / cellH) + 1);

    for (let r = firstVis; r <= lastVis; r++) {
      for (let c = 0; c < 7; c++) {
        const b = grid[r][c]; if (!b.alive) continue;
        const bx = c * cellW + 1, by = startY + r * cellH + 1, bw = cellW - 2, bh = cellH - 2;
        ctx.fillStyle = b.color; ctx.fillRect(bx, by, bw, bh);
        if (b.hasGrass) {
          ctx.fillStyle = '#4cd137'; ctx.fillRect(bx, by, bw, 9);
        } else if (b.speck) {
          // Пиксельные вкрапления руды по блоку
          ctx.fillStyle = b.speck;
          ctx.fillRect(bx + 8, by + 8, 7, 7);
          ctx.fillRect(bx + bw - 16, by + 12, 8, 6);
          ctx.fillRect(bx + 14, by + bh - 14, 7, 7);
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.strokeRect(bx, by, bw, bh);
        if (b.icon && !['coal','iron','gold','redstone','lapis','diamond','emerald'].includes(b.id)) {
          ctx.font = '19px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(b.icon, bx + bw / 2, by + 28);
        }
        if (b.hp > 1 && b.id !== 'rock') {
          ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'right';
          ctx.fillText(b.curHp, bx + bw - 4, by + 11);
        }
      }
    }

    ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
    const sz = Math.round(40 * scale), curPick = pickList[curIdx], img = pickImages[curPick.id];
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    else { ctx.font = `${sz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(curPick.icon, 0, 0); }
    ctx.restore(); ctx.restore();

    stEl.innerText = `${curPick.name} (${hp}/${maxHp} HP) | +${roundWin.toFixed(2)} GRAM`;
  }, 16);
};
// === ЕДИНАЯ ВАЛЮТА (GRAM / ЗВЁЗДЫ) ВО ВСЕЙ ИГРЕ + 10 ВЕРХНИХ РЯДОВ ЗЕМЛИ И КАМНЯ ===
function fmtPrice(gramVal) {
  const n = Number(gramVal) || 0;
  if (displayCurrency === 'STARS') return Math.round(n * starRate).toLocaleString('ru-RU') + ' ⭐';
  return n.toFixed(1).replace(/\.0$/, '') + ' GRAM';
}

// Первые 10 рядов (0..9) — чисто трава, земля и камень; с 10-го ряда — руды и редкие призы
genMineRow = function(rowIdx) {
  const row = [];
  let pool;
  if (rowIdx <= 3) pool = [infiniteBlocks[0]]; // Ряды 0-3: земля (0-й с травой)
  else if (rowIdx <= 9) pool = [infiniteBlocks[1]]; // Ряды 4-9: чистый камень
  else pool = infiniteBlocks; // С 10-го ряда: руда и призы

  const tot = pool.reduce((a, x) => a + x.w, 0);
  for (let c = 0; c < 7; c++) {
    let rnd = Math.random() * tot, chosen = pool[0];
    for (let bt of pool) { if (rnd < bt.w) { chosen = bt; break; } rnd -= bt.w; }
    row.push({ ...chosen, curHp: chosen.hp, alive: true, hasGrass: rowIdx === 0 });
  }
  return row;
};

// Пересчёт всех цен, кнопок, инвентаря, ставок и Топа в выбранную валюту (GRAM или ⭐)
const prevUiWithPick = ui;
ui = function() {
  prevUiWithPick();

  if (document.getElementById('refEarn')) document.getElementById('refEarn').innerText = fmtPrice(st.ref_earned || 0);
  if (document.getElementById('stTurn')) document.getElementById('stTurn').innerText = fmtPrice(st.turnover);
  if (document.getElementById('stBest')) document.getElementById('stBest').innerText = fmtPrice(st.best_win);

  const curC = caseTypes.find(x => x.id === selectedCaseId);
  const sb = document.getElementById('spinCaseBtn');
  if (curC && sb && !isSpinning && curC.id !== 'free') {
    sb.innerText = `ОТКРЫТЬ ЗА ${fmtPrice(curC.price)}`;
  }

  const cList = document.getElementById('casesList');
  if (cList) {
    cList.innerHTML = caseTypes.map(c => `<div class="case-card ${c.id === selectedCaseId ? 'sel' : ''}" onclick="selectCase('${c.id}')"><b style="font-size:14px;display:block">${c.name}</b><span style="font-size:11px;color:var(--hint);margin-top:3px;display:block">${c.sub}</span><span class="case-price">${c.price === 0 ? 'БЕСПЛАТНО' : fmtPrice(c.price)}</span></div>`).join('');
  }

  const nftGrid = document.getElementById('nftGrid');
  if (nftGrid && st.inv) {
    nftGrid.innerHTML = st.inv.map((it, idx) => `<div class="nft-item"><img src="${it.img}"><span style="font-weight:700;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%">${it.name}</span><button class="sell-mini" onclick="askSellOne(${idx})">Продать ${fmtPrice(it.price)}</button></div>`).join('');
  }

  const pbet = document.getElementById('pickBetLbl');
  if (pbet) pbet.innerText = fmtPrice(pickBet);
};

loadLeaderboard = async function() {
  try {
    const data = await sbReq('players?select=id,first_name,username,turnover&order=turnover.desc&limit=20');
    document.getElementById('lbList').innerHTML = data.map((r, idx) => `<div class="lb-item ${r.id === currentUser.id ? 'lb-me' : ''}"><div><b>#${idx + 1}</b> ${r.first_name || r.username || ('ID ' + r.id)}</div><div style="font-weight:800;color:var(--gold)">${fmtPrice(r.turnover)}</div></div>`).join('');
  } catch (e) {}
};

ui();
// === ЧЕСТНАЯ АВТОРИЗАЦИЯ ИГРОКА И ОБЩИЙ ТОП ИЗ SUPABASE ===
async function initRealUser() {
  const tg = window.Telegram && window.Telegram.WebApp;
  let realUser = null;
  if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) {
    realUser = tg.initDataUnsafe.user;
  }

  if (realUser && realUser.id) {
    currentUser = {
      id: Number(realUser.id),
      username: realUser.username || '',
      first_name: realUser.first_name || 'Игрок',
      photo_url: realUser.photo_url || ''
    };
  } else {
    // Если открыто не из Telegram, создаём уникальный гостевой ID, а не админский
    let guestId = localStorage.getItem('ludGuestId');
    if (!guestId) {
      guestId = Math.floor(100000000 + Math.random() * 899999999);
      localStorage.setItem('ludGuestId', guestId);
    }
    currentUser = { id: Number(guestId), username: '', first_name: 'Гость', photo_url: '' };
  }

  // Строго скрываем админку у всех, кроме ADMIN_ID (5095630797)
  const isAdmin = (Number(currentUser.id) === Number(ADMIN_ID));
  const admBtn = document.getElementById('adminOpenBtn');
  if (admBtn) admBtn.style.display = isAdmin ? 'block' : 'none';
  if (!isAdmin) cMod('aMod');

  // Обновляем шапку и Профиль реальными данными этого аккаунта
  if (currentUser.photo_url) {
    if (document.getElementById('topAva')) document.getElementById('topAva').innerHTML = `<img src="${currentUser.photo_url}">`;
    if (document.getElementById('pAva')) document.getElementById('pAva').innerHTML = `<img src="${currentUser.photo_url}">`;
  }
  if (document.getElementById('pName')) document.getElementById('pName').innerText = currentUser.first_name + (currentUser.username ? ' (@' + currentUser.username + ')' : '');
  if (document.getElementById('pId')) document.getElementById('pId').innerText = 'ID: ' + currentUser.id;

  // Загружаем или создаём профиль этого игрока в Supabase
  try {
    const rows = await sbReq('players?id=eq.' + currentUser.id);
    if (rows && rows.length > 0) {
      st = { ...st, ...rows[0] };
      await sbReq('players?id=eq.' + currentUser.id, 'PATCH', {
        username: currentUser.username,
        first_name: currentUser.first_name
      });
    } else {
      st = {
        balance: 100, turnover: 0, best_win: 0, cases_opened: 0,
        shields: 0, coupons: 0, parts: 0, fog_hp: 1000, last_free_case: 0,
        inv: [], unl: { cases: true, kotost: false, artur: false, fog: false, misterp: false, svarshik: false },
        referrer_id: null, ref_earned: 0, is_banned: false
      };
      const startParam = (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || '';
      if (startParam.startsWith('ref_')) {
        const refId = parseInt(startParam.replace('ref_', ''));
        if (refId && refId !== currentUser.id) {
          st.balance = 105;
          st.referrer_id = refId;
          const rr = await sbReq('players?id=eq.' + refId);
          if (rr && rr.length > 0) {
            await sbReq('players?id=eq.' + refId, 'PATCH', {
              balance: Number(rr[0].balance) + 5,
              ref_earned: Number(rr[0].ref_earned || 0) + 5
            });
          }
          notify('Бонус по реф-ссылке: +5 GRAM!', 'ok');
        }
      }
      await sbReq('players', 'POST', [{
        id: currentUser.id,
        username: currentUser.username,
        first_name: currentUser.first_name,
        ...st
      }]);
    }
  } catch (e) {}

  ui();
  loadLeaderboard();
}
pickList[0].w = 68;   // Крест — 68%
pickList[1].w = 14;   // Деревянная — 14%
pickList[2].w = 8;    // Каменная — 8%
pickList[3].w = 5;    // Железная — 5%
pickList[4].w = 3;    // Золотая — 3%
pickList[5].w = 1.5;  // Алмазная — 1.5%
pickList[6].w = 0.5;  // Незеритовая — 0.5%

initRealUser();
// === ПОДКЛЮЧЕНИЕ РЕАЛЬНЫХ 2D-ТЕКСТУР ЗЕМЛИ, ТРАВЫ И КАМНЯ ===
const texDirt  = new Image(); texDirt.src  = 'img/Кирка/1008533095.webp';
const texStone = new Image(); texStone.src = 'img/Кирка/5823103225.png';
const texGrass = new Image(); texGrass.src = 'img/Кирка/5a428173b2a34af67b...jpg'; // впиши полное имя третьего файла из папки img/Кирка/

const origRunPick = runPickDrop;
runPickDrop = function(startPick) {
  const canvas = document.getElementById('pickCanvas'), ctx = canvas.getContext('2d'), stEl = document.getElementById('pickStatus');
  ctx.imageSmoothingEnabled = false;
  const grid = [];
  for (let r = 0; r < 16; r++) grid.push(genMineRow(r));

  let curIdx = pickList.findIndex(x => x.id === startPick.id);
  let hp = startPick.hp, maxHp = startPick.hp;
  let px = 200, py = 178, vx = (Math.random() - 0.5) * 4, vy = 2;
  let scale = 1, growLevel = 0, growTimer = 0, roundWin = 0, camY = 0, angle = 0;
  const cellW = canvas.width / 7, cellH = 44, startY = 248;

  function explode(r0, c0) {
    for (let r = Math.max(0, r0 - 1); r <= Math.min(grid.length - 1, r0 + 1); r++)
      for (let c = Math.max(0, c0 - 1); c <= Math.min(6, c0 + 1); c++) {
        const b = grid[r][c];
        if (b && b.alive) { b.alive = false; if (b.mult > 0) roundWin += pickBet * b.mult; }
      }
  }

  const speed = pickTurbo ? 2 : 1;
  const loop = setInterval(async () => {
    for (let s = 0; s < speed; s++) {
      if (growTimer > 0 && --growTimer === 0) { scale = 1; growLevel = 0; }
      vy += 0.28; px += vx; py += vy; angle += 0.14;
      const rad = 20 * scale;
      if (px < rad) { px = rad; vx = Math.abs(vx) * 0.8; }
      if (px > canvas.width - rad) { px = canvas.width - rad; vx = -Math.abs(vx) * 0.8; }
      camY += (Math.max(0, py - 160) - camY) * 0.15;

      const rIdx = Math.floor((py + rad - startY) / cellH), cIdx = Math.floor(px / cellW);
      while (grid.length <= rIdx + 12) grid.push(genMineRow(grid.length));

      if (rIdx >= 0 && cIdx >= 0 && cIdx < 7) {
        const b = grid[rIdx][cIdx];
        if (b && b.alive) {
          b.curHp--; hp--;
          vy = -3.8 - Math.random() * 1.4; vx = (Math.random() - 0.5) * 6;
          if (b.curHp <= 0) {
            b.alive = false;
            if (b.mult > 0) roundWin += pickBet * b.mult;
            if (b.id === 'gift') explode(rIdx, cIdx);
            if (b.id === 'shroom') { growLevel = Math.min(3, growLevel + 1); scale = [1, 1.5, 2, 2.5][growLevel]; growTimer = 180; }
            if (b.id === 'upg') { curIdx = Math.min(pickList.length - 1, curIdx + 1); maxHp = pickList[curIdx].hp; hp = maxHp; }
          }
        }
      }
      if (hp <= 0) {
        clearInterval(loop); pickRunning = false;
        const sb = document.getElementById('pickSpinBtn'); if (sb) sb.disabled = false;
        roundWin = Number(roundWin.toFixed(2));
        if (roundWin > 0) { st.balance = Number(st.balance) + roundWin; if (roundWin > st.best_win) st.best_win = roundWin; notify(`⛏️ Добыто: +${fmtPrice(roundWin)}!`, 'ok'); }
        else notify('Кирка сломалась! Попробуй ещё.', 'err');
        stEl.innerText = `Итог: +${fmtPrice(roundWin)}`; await syncSave(); return;
      }
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save(); ctx.translate(0, -camY);
    ctx.fillStyle = '#74b9ff'; ctx.fillRect(0, 0, canvas.width, startY);

    const firstVis = Math.max(0, Math.floor((camY - startY) / cellH) - 1);
    const lastVis = Math.min(grid.length - 1, Math.ceil((camY + canvas.height - startY) / cellH) + 1);
    const ores = ['coal','iron','gold','redstone','lapis','diamond','emerald'];

    for (let r = firstVis; r <= lastVis; r++) {
      for (let c = 0; c < 7; c++) {
        const b = grid[r][c]; if (!b.alive) continue;
        const bx = c * cellW, by = startY + r * cellH, bw = cellW, bh = cellH;

        // Выбираем твою реальную текстуру (трава, земля или камень для камня и всех руд)
        let tex = null;
        if (b.hasGrass) tex = texGrass;
        else if (b.id === 'dirt') tex = texDirt;
        else if (b.id === 'rock' || ores.includes(b.id)) tex = texStone;

        if (tex && tex.complete && tex.naturalWidth > 0) {
          ctx.drawImage(tex, bx, by, bw, bh);
        } else {
          ctx.fillStyle = b.color; ctx.fillRect(bx, by, bw, bh);
        }

        // Если это руда — рисуем пиксельные вкрапления поверх камня
        if (ores.includes(b.id) && b.speck) {
          ctx.fillStyle = b.speck;
          ctx.fillRect(bx + 8, by + 9, 7, 6);
          ctx.fillRect(bx + bw - 17, by + 11, 8, 6);
          ctx.fillRect(bx + 12, by + bh - 15, 7, 7);
          ctx.fillRect(bx + bw - 15, by + bh - 13, 6, 6);
        }

        ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.strokeRect(bx, by, bw, bh);
        if (b.icon && !ores.includes(b.id)) {
          ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(b.icon, bx + bw / 2, by + 29);
        }
        if (b.hp > 1 && b.id !== 'rock') {
          ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'right';
          ctx.fillText(b.curHp, bx + bw - 4, by + 11);
        }
      }
    }

    ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
    const sz = Math.round(40 * scale), curPick = pickList[curIdx], img = pickImages[curPick.id];
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    else { ctx.font = `${sz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(curPick.icon, 0, 0); }
    ctx.restore(); ctx.restore();

    stEl.innerText = `${curPick.name} (${hp}/${maxHp} HP) | +${fmtPrice(roundWin)}`;
  }, 16);
};
// === ФИНАЛЬНЫЙ ФИКС «ПАДАЮЩЕЙ КИРКИ» (ТЕКСТУРЫ НА БАРАБАНЕ + СМЕШАННЫЕ БЛОКИ + БЫСТРЫЙ СПИН) ===
function getBlockTex(b, ores) {
  if (b.hasGrass && typeof texGrass !== 'undefined' && texGrass.complete && texGrass.naturalWidth > 0) return texGrass;
  if ((b.hasGrass || b.id === 'dirt') && typeof texDirt !== 'undefined' && texDirt.complete && texDirt.naturalWidth > 0) return texDirt;
  if ((b.id === 'rock' || ores.includes(b.id)) && typeof texStone !== 'undefined' && texStone.complete && texStone.naturalWidth > 0) return texStone;
  return null;
}

genMineRow = function(rowIdx) {
  const row = [];
  for (let c = 0; c < 7; c++) {
    let chosen;
    if (rowIdx === 0) chosen = infiniteBlocks[0];
    else if (rowIdx <= 9) {
      const stoneChance = 0.18 + (rowIdx * 0.065);
      chosen = Math.random() < stoneChance ? infiniteBlocks[1] : infiniteBlocks[0];
    } else {
      const tot = infiniteBlocks.reduce((a, x) => a + x.w, 0);
      let rnd = Math.random() * tot;
      chosen = infiniteBlocks[0];
      for (let bt of infiniteBlocks) { if (rnd < bt.w) { chosen = bt; break; } rnd -= bt.w; }
    }
    row.push({ ...chosen, curHp: chosen.hp, alive: true, hasGrass: rowIdx === 0 });
  }
  return row;
};

drawPickDrum = function(ctx, w, h, curItem, nextItem, offsetRatio) {
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  const sky = ctx.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#6bb5ff'); sky.addColorStop(1, '#bce0fd');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, 260);

  ctx.fillStyle = '#689f38'; ctx.fillRect(22, 36, 76, 10);
  ctx.fillStyle = '#795548'; ctx.fillRect(30, 46, 60, 14); ctx.fillRect(42, 60, 36, 10);

  const cellW = w / 7, startY = 248;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 7; c++) {
      const bx = c * cellW, by = startY + r * 44;
      const isStone = (r > 0 && ((c + r) % 2 === 0 || r >= 2));
      const fake = { id: isStone ? 'rock' : 'dirt', color: isStone ? '#7f8c8d' : '#795548', hasGrass: r === 0 };
      const tx = getBlockTex(fake, []);
      if (tx) {
        ctx.drawImage(tx, bx, by, cellW, 44);
        if (r === 0 && tx !== texGrass) { ctx.fillStyle = '#4cd137'; ctx.fillRect(bx, by, cellW, 9); }
      } else {
        ctx.fillStyle = fake.color; ctx.fillRect(bx, by, cellW, 44);
        if (r === 0) { ctx.fillStyle = '#4cd137'; ctx.fillRect(bx, by, cellW, 9); }
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.strokeRect(bx, by, cellW, 44);
    }
  }

  const cx = w / 2, cy = 178, R = 66;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = '#1e2235'; ctx.fill();
  ctx.lineWidth = 10; ctx.strokeStyle = '#3b4262'; ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = '#141724'; ctx.stroke();

  ctx.beginPath(); ctx.arc(cx, cy, R - 7, 0, Math.PI * 2); ctx.clip();
  const drawSlot = (item, yPos) => {
    if (!item) return;
    const img = pickImages[item.id];
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, cx - 28, yPos - 28, 56, 56);
    else if (item.id === 'cross') {
      ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 18, yPos - 18); ctx.lineTo(cx + 18, yPos + 18);
      ctx.moveTo(cx + 18, yPos - 18); ctx.lineTo(cx - 18, yPos + 18); ctx.stroke();
    } else {
      ctx.font = '38px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(item.icon, cx, yPos);
    }
  };
  const shift = offsetRatio * 95;
  drawSlot(curItem, cy + shift);
  if (nextItem) drawSlot(nextItem, cy - 95 + shift);
  ctx.restore();

  ctx.fillStyle = '#2ed573'; ctx.strokeStyle = '#10ac84'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - R + 16, cy); ctx.lineTo(cx - R + 2, cy - 10); ctx.lineTo(cx - R + 2, cy + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + R - 16, cy); ctx.lineTo(cx + R - 2, cy - 10); ctx.lineTo(cx + R - 2, cy + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
};

startPickRound = async function() {
  if (pickRunning) return;
  if (Number(st.balance) < pickBet) { notify(`Нужно ${fmtPrice(pickBet)} для ставки!`, 'err'); return; }

  st.balance = Number(st.balance) - pickBet;
  st.turnover = Number(st.turnover) + pickBet;
  if (st.referrer_id) {
    try {
      const rr = await sbReq('players?id=eq.' + st.referrer_id);
      if (rr && rr.length > 0) {
        const b = Number((pickBet * 0.1).toFixed(2));
        await sbReq('players?id=eq.' + st.referrer_id, 'PATCH', {
          balance: Number(rr[0].balance) + b,
          ref_earned: Number(rr[0].ref_earned || 0) + b
        });
      }
    } catch (e) {}
  }
  await syncSave();

  pickRunning = true;
  const spinBtn = document.getElementById('pickSpinBtn');
  if (spinBtn) spinBtn.disabled = true;
  const stEl = document.getElementById('pickStatus');
  if (stEl) stEl.innerText = '🎰 Крутим...';

  const result = rollPickaxe();
  const canvas = document.getElementById('pickCanvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const steps = pickTurbo ? 4 : 9;
  const reel = [];
  for (let i = 0; i < steps; i++) reel.push(pickList[i % pickList.length]);
  reel.push(result);

  let idx = 0, prog = 0;
  const speed = pickTurbo ? 0.38 : 0.25;

  const anim = setInterval(() => {
    prog += speed;
    if (prog >= 1) { prog = 0; idx++; }
    if (idx >= reel.length - 1) {
      clearInterval(anim);
      drawPickDrum(ctx, canvas.width, canvas.height, result, null, 0);
      setTimeout(() => {
        if (result.id === 'cross') {
          if (stEl) stEl.innerText = `❌ Крест (${pickMissStreak}/7)`;
          pickRunning = false;
          if (spinBtn) spinBtn.disabled = false;
          notify('Выпал Крест! Крути ещё.', 'err');
        } else {
          if (stEl) stEl.innerText = `${result.name} (${result.hp} HP)`;
          runPickDrop(result);
        }
      }, pickTurbo ? 100 : 220);
      return;
    }
    drawPickDrum(ctx, canvas.width, canvas.height, reel[idx], reel[idx + 1], prog);
  }, 16);
};

stylePickPanel();
const pCtrl = document.querySelector('.pick-ctrl');
if (pCtrl) pCtrl.style.paddingBottom = '95px';
const pSt = document.getElementById('pickStatus');
if (pSt) pSt.style.cssText = 'font-size:13px;text-align:center;flex:1;padding:0 6px';
// === ПК-ОФОРМЛЕНИЕ В СТИЛЕ РЕФЕРЕНСА + ТЕКСТУРЫ НА БАРАБАНЕ ===
texGrass.src = 'img/Кирка/5a428173b2a34af67b0f9ac4a292cbf7.jpg';

const pickStyleFix = document.createElement('style');
pickStyleFix.textContent = `
  @media(min-width:768px){
    #t-pick{max-width:100%!important;padding:0!important;background:radial-gradient(circle at 18% 50%,rgba(124,105,239,.16),transparent 42%),radial-gradient(circle at 82% 50%,rgba(46,213,115,.12),transparent 42%),#0b0d14;position:relative;overflow:hidden}
    #t-pick::before,#t-pick::after{content:'LudEn';position:absolute;top:50%;transform:translateY(-50%);font-size:54px;font-weight:900;letter-spacing:4px;color:rgba(124,105,239,.14);pointer-events:none}
    #t-pick::before{left:8%}
    #t-pick::after{right:8%}
    #t-pick .pick-wrap{max-width:440px;height:calc(100vh - 82px);border-radius:0;border-top:none;border-bottom:none;display:flex;flex-direction:column;box-shadow:0 0 50px rgba(0,0,0,.85)}
    #t-pick #pickCanvas{flex:1;height:auto!important}
  }
`;
document.head.appendChild(pickStyleFix);

let pickMuted = false;
function togglePickMute() {
  pickMuted = !pickMuted;
  const mb = document.getElementById('pickMuteBtn');
  if (mb) mb.innerText = pickMuted ? '🔇' : '🔊';
}

stylePickPanel = function() {
  const ctrl = document.querySelector('.pick-ctrl');
  if (!ctrl) return;
  const isMob = window.innerWidth < 768;
  ctrl.style.cssText = `padding:12px 16px ${isMob ? '92px' : '16px'};background:linear-gradient(180deg,#1c1612,#120e0b);border-top:2px solid #3a2c20;display:flex;flex-direction:column;gap:8px`;
  ctrl.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;width:100%">
      <div style="display:flex;flex-direction:column;gap:8px">
        <button class="p-circle" id="pickTurboBtn" onclick="togglePickTurbo()" title="Турбо">≫</button>
        <button class="p-circle" onclick="document.getElementById('pickRulesMod').classList.add('on')" title="Правила">📜</button>
      </div>
      <div style="display:flex;align-items:center;gap:14px">
        <button class="p-circle" style="width:46px;height:46px;font-size:22px;border-radius:12px" onclick="changePickBet(-5)">−</button>
        <button class="p-spin" id="pickSpinBtn" style="width:76px;height:76px;font-size:32px;background:rgba(255,255,255,.07);border:3px solid #fff" onclick="startPickRound()">↻</button>
        <button class="p-circle" style="width:46px;height:46px;font-size:22px;border-radius:12px" onclick="changePickBet(5)">+</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;justify-content:flex-end">
        <div style="height:42px"></div>
        <button class="p-circle" id="pickMuteBtn" onclick="togglePickMute()" title="Звук">🔊</button>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;width:100%;padding-top:4px">
      <div><div style="font-size:10px;color:#b8b0a8;font-weight:800">БАЛАНС (${displayCurrency})</div><b id="pickBalLbl" style="font-size:15px">${formatMoney(st.balance)}</b></div>
      <div style="text-align:right"><div style="font-size:10px;color:#b8b0a8;font-weight:800">СТАВКА</div><b id="pickBetLbl" style="font-size:15px;color:var(--gold)">${fmtPrice(pickBet)}</b></div>
    </div>
  `;
};

drawPickDrum = function(ctx, w, h, curItem, nextItem, offsetRatio) {
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;

  // Небо и дальние горы
  const sky = ctx.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#6bb5ff'); sky.addColorStop(1, '#bce0fd');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, 260);

  ctx.fillStyle = 'rgba(130, 175, 220, 0.55)';
  ctx.beginPath(); ctx.moveTo(0, 248); ctx.lineTo(95, 165); ctx.lineTo(195, 248); ctx.fill();
  ctx.beginPath(); ctx.moveTo(180, 248); ctx.lineTo(310, 130); ctx.lineTo(400, 210); ctx.lineTo(400, 248); ctx.fill();

  // Парящий остров слева сверху с подарочком
  ctx.fillStyle = '#689f38'; ctx.fillRect(22, 42, 78, 10);
  ctx.fillStyle = '#795548'; ctx.fillRect(30, 52, 62, 15); ctx.fillRect(42, 67, 38, 10);
  ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🎁', 60, 38);

  // Реальные текстуры травы, земли и камня под барабаном
  const cellW = w / 7, startY = 248;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 7; c++) {
      const bx = c * cellW, by = startY + r * 44;
      const isStone = (r > 0 && ((c + r) % 2 === 0 || r >= 2));
      const tx = r === 0 ? texGrass : (isStone ? texStone : texDirt);
      if (tx && tx.complete && tx.naturalWidth > 0) {
        ctx.drawImage(tx, bx, by, cellW, 44);
      } else {
        ctx.fillStyle = isStone ? '#7f8c8d' : '#795548'; ctx.fillRect(bx, by, cellW, 44);
        if (r === 0) { ctx.fillStyle = '#4cd137'; ctx.fillRect(bx, by, cellW, 9); }
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.strokeRect(bx, by, cellW, 44);
    }
  }

  // Круглый барабан с красными шевронами сверху/снизу и зелёными стрелками по бокам
  const cx = w / 2, cy = 178, R = 68;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = '#1e2235'; ctx.fill();
  ctx.lineWidth = 11; ctx.strokeStyle = '#464f70'; ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = '#141724'; ctx.stroke();

  // Красные шевроны ^ и v на ободе барабана
  ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 10, cy - R + 12); ctx.lineTo(cx, cy - R + 5); ctx.lineTo(cx + 10, cy - R + 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 10, cy + R - 12); ctx.lineTo(cx, cy + R - 5); ctx.lineTo(cx + 10, cy + R - 12); ctx.stroke();

  ctx.beginPath(); ctx.arc(cx, cy, R - 8, 0, Math.PI * 2); ctx.clip();
  const drawSlot = (item, yPos) => {
    if (!item) return;
    const img = pickImages[item.id];
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, cx - 28, yPos - 28, 56, 56);
    else if (item.id === 'cross') {
      ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 18, yPos - 18); ctx.lineTo(cx + 18, yPos + 18);
      ctx.moveTo(cx + 18, yPos - 18); ctx.lineTo(cx - 18, yPos + 18); ctx.stroke();
    } else {
      ctx.font = '38px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(item.icon, cx, yPos);
    }
  };
  const shift = offsetRatio * 95;
  drawSlot(curItem, cy + shift);
  if (nextItem) drawSlot(nextItem, cy - 95 + shift);
  ctx.restore();

  ctx.fillStyle = '#2ed573'; ctx.strokeStyle = '#10ac84'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - R + 16, cy); ctx.lineTo(cx - R + 2, cy - 10); ctx.lineTo(cx - R + 2, cy + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + R - 16, cy); ctx.lineTo(cx + R - 2, cy - 10); ctx.lineTo(cx + R - 2, cy + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
};

stylePickPanel();
setTimeout(() => {
  const c = document.getElementById('pickCanvas');
  if (c) drawPickDrum(c.getContext('2d'), c.width, c.height, pickList[0], null, 0);
}, 300);
// === ШИРОКИЙ ПК-РЕЖИМ БЕЗ РАСТЯЖЕНИЯ (ИДЕАЛЬНЫЙ КРУГ И КВАДРАТНЫЕ БЛОКИ) ===
pickStyleFix.textContent = `
  @media(min-width:768px){
    #t-pick{max-width:100%!important;padding:0!important;background:radial-gradient(circle at 12% 50%,rgba(124,105,239,.18),transparent 38%),radial-gradient(circle at 88% 50%,rgba(46,213,115,.14),transparent 38%),#0b0d14;position:relative;overflow:hidden}
    #t-pick::before,#t-pick::after{content:'LudEn';position:absolute;top:50%;transform:translateY(-50%);font-size:42px;font-weight:900;letter-spacing:3px;color:rgba(124,105,239,.16);pointer-events:none}
    #t-pick::before{left:3%}
    #t-pick::after{right:3%}
    #t-pick .pick-wrap{max-width:740px;width:92%;height:calc(100vh - 96px);border-radius:0;border-top:none;border-bottom:none;display:flex;flex-direction:column;box-shadow:0 0 60px rgba(0,0,0,.9)}
    #t-pick #pickCanvas{flex:1;width:100%;height:100%!important;min-height:0}
  }
`;

function syncPickCanvasSize() {
  const c = document.getElementById('pickCanvas');
  if (!c) return;
  const rect = c.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0 && (c.width !== Math.round(rect.width) || c.height !== Math.round(rect.height))) {
    c.width = Math.round(rect.width);
    c.height = Math.round(rect.height);
  }
  if (!pickRunning) {
    drawPickDrum(c.getContext('2d'), c.width, c.height, pickList[0], null, 0);
  }
}

window.addEventListener('resize', () => { stylePickPanel(); syncPickCanvasSize(); });
const origSwTab = swTab;
swTab = function(t) {
  origSwTab(t);
  if (t === 'pick') setTimeout(() => { stylePickPanel(); syncPickCanvasSize(); }, 40);
};

// Адаптивная отрисовка барабана и квадратных блоков под любую ширину экрана
drawPickDrum = function(ctx, w, h, curItem, nextItem, offsetRatio) {
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;

  const cols = Math.max(7, Math.round(w / 56));
  const cellW = w / cols;
  const cellH = cellW; // Строго квадратные блоки!
  const startY = Math.round(h * 0.56);

  // Небо и горы
  const sky = ctx.createLinearGradient(0, 0, 0, startY);
  sky.addColorStop(0, '#6bb5ff'); sky.addColorStop(1, '#bce0fd');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, startY + 4);

  ctx.fillStyle = 'rgba(130, 175, 220, 0.5)';
  ctx.beginPath(); ctx.moveTo(0, startY); ctx.lineTo(w * 0.24, startY * 0.62); ctx.lineTo(w * 0.48, startY); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w * 0.42, startY); ctx.lineTo(w * 0.76, startY * 0.48); ctx.lineTo(w, startY * 0.82); ctx.lineTo(w, startY); ctx.fill();

  // Парящий остров слева сверху с подарочком
  const islX = Math.round(w * 0.08), islY = Math.round(startY * 0.22);
  ctx.fillStyle = '#689f38'; ctx.fillRect(islX, islY, 82, 10);
  ctx.fillStyle = '#795548'; ctx.fillRect(islX + 8, islY + 10, 66, 15); ctx.fillRect(islX + 20, islY + 25, 42, 10);
  ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🎁', islX + 41, islY - 4);

  // Квадратные 2D-блоки земли, травы и камня под барабаном
  const rowsVis = Math.ceil((h - startY) / cellH) + 1;
  for (let r = 0; r < rowsVis; r++) {
    for (let c = 0; c < cols; c++) {
      const bx = c * cellW, by = startY + r * cellH;
      const isStone = (r > 0 && ((c + r) % 2 === 0 || r >= 2));
      const tx = r === 0 ? texGrass : (isStone ? texStone : texDirt);
      if (tx && tx.complete && tx.naturalWidth > 0) {
        ctx.drawImage(tx, bx, by, cellW, cellH);
      } else {
        ctx.fillStyle = isStone ? '#7f8c8d' : '#795548'; ctx.fillRect(bx, by, cellW, cellH);
        if (r === 0) { ctx.fillStyle = '#4cd137'; ctx.fillRect(bx, by, cellW, 9); }
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.strokeRect(bx, by, cellW, cellH);
    }
  }

  // Идеально круглый барабан прямо над землёй
  const R = Math.min(72, Math.round(startY * 0.34));
  const cx = w / 2, cy = startY - R - 4;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = '#1e2235'; ctx.fill();
  ctx.lineWidth = 11; ctx.strokeStyle = '#464f70'; ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = '#141724'; ctx.stroke();

  ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 10, cy - R + 12); ctx.lineTo(cx, cy - R + 5); ctx.lineTo(cx + 10, cy - R + 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 10, cy + R - 12); ctx.lineTo(cx, cy + R - 5); ctx.lineTo(cx + 10, cy + R - 12); ctx.stroke();

  ctx.beginPath(); ctx.arc(cx, cy, R - 8, 0, Math.PI * 2); ctx.clip();
  const drawSlot = (item, yPos) => {
    if (!item) return;
    const img = pickImages[item.id];
    const isz = Math.round(R * 0.82);
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, cx - isz / 2, yPos - isz / 2, isz, isz);
    else if (item.id === 'cross') {
      ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 18, yPos - 18); ctx.lineTo(cx + 18, yPos + 18);
      ctx.moveTo(cx + 18, yPos - 18); ctx.lineTo(cx - 18, yPos + 18); ctx.stroke();
    } else {
      ctx.font = '38px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(item.icon, cx, yPos);
    }
  };
  const shift = offsetRatio * (R * 1.45);
  drawSlot(curItem, cy + shift);
  if (nextItem) drawSlot(nextItem, cy - (R * 1.45) + shift);
  ctx.restore();

  ctx.fillStyle = '#2ed573'; ctx.strokeStyle = '#10ac84'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - R + 16, cy); ctx.lineTo(cx - R + 2, cy - 10); ctx.lineTo(cx - R + 2, cy + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + R - 16, cy); ctx.lineTo(cx + R - 2, cy - 10); ctx.lineTo(cx + R - 2, cy + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
};

// Шахта при падении кирки тоже адаптируется под широкое поле с квадратными блоками
runPickDrop = function(startPick) {
  const canvas = document.getElementById('pickCanvas'), ctx = canvas.getContext('2d'), stEl = document.getElementById('pickStatus');
  syncPickCanvasSize();
  ctx.imageSmoothingEnabled = false;

  const w = canvas.width, h = canvas.height;
  const cols = Math.max(7, Math.round(w / 56));
  const cellW = w / cols, cellH = cellW;
  const startY = Math.round(h * 0.56);

  function makeWideRow(rIdx) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      let chosen;
      if (rIdx === 0) chosen = infiniteBlocks[0];
      else if (rIdx <= 9) {
        const stoneChance = 0.18 + (rIdx * 0.065);
        chosen = Math.random() < stoneChance ? infiniteBlocks[1] : infiniteBlocks[0];
      } else {
        const tot = infiniteBlocks.reduce((a, x) => a + x.w, 0);
        let rnd = Math.random() * tot;
        chosen = infiniteBlocks[0];
        for (let bt of infiniteBlocks) { if (rnd < bt.w) { chosen = bt; break; } rnd -= bt.w; }
      }
      row.push({ ...chosen, curHp: chosen.hp, alive: true, hasGrass: rIdx === 0 });
    }
    return row;
  }

  const grid = [];
  for (let r = 0; r < 16; r++) grid.push(makeWideRow(r));

  let curIdx = pickList.findIndex(x => x.id === startPick.id);
  let hp = startPick.hp, maxHp = startPick.hp;
  let px = w / 2, py = startY - 65, vx = (Math.random() - 0.5) * 5, vy = 2;
  let scale = 1, growLevel = 0, growTimer = 0, roundWin = 0, camY = 0, angle = 0;

  function explode(r0, c0) {
    for (let r = Math.max(0, r0 - 1); r <= Math.min(grid.length - 1, r0 + 1); r++)
      for (let c = Math.max(0, c0 - 1); c <= Math.min(cols - 1, c0 + 1); c++) {
        const b = grid[r][c];
        if (b && b.alive) { b.alive = false; if (b.mult > 0) roundWin += pickBet * b.mult; }
      }
  }

  const speed = pickTurbo ? 2 : 1;
  const loop = setInterval(async () => {
    for (let s = 0; s < speed; s++) {
      if (growTimer > 0 && --growTimer === 0) { scale = 1; growLevel = 0; }
      vy += 0.28; px += vx; py += vy; angle += 0.14;
      const rad = (cellW * 0.44) * scale;
      if (px < rad) { px = rad; vx = Math.abs(vx) * 0.8; }
      if (px > w - rad) { px = w - rad; vx = -Math.abs(vx) * 0.8; }
      camY += (Math.max(0, py - h * 0.42) - camY) * 0.15;

      const rIdx = Math.floor((py + rad - startY) / cellH), cIdx = Math.floor(px / cellW);
      while (grid.length <= rIdx + 12) grid.push(makeWideRow(grid.length));

      if (rIdx >= 0 && cIdx >= 0 && cIdx < cols) {
        const b = grid[rIdx][cIdx];
        if (b && b.alive) {
          b.curHp--; hp--;
          vy = -3.8 - Math.random() * 1.4; vx = (Math.random() - 0.5) * 6.5;
          if (b.curHp <= 0) {
            b.alive = false;
            if (b.mult > 0) roundWin += pickBet * b.mult;
            if (b.id === 'gift') explode(rIdx, cIdx);
            if (b.id === 'shroom') { growLevel = Math.min(3, growLevel + 1); scale = [1, 1.5, 2, 2.5][growLevel]; growTimer = 180; }
            if (b.id === 'upg') { curIdx = Math.min(pickList.length - 1, curIdx + 1); maxHp = pickList[curIdx].hp; hp = maxHp; }
          }
        }
      }
      if (hp <= 0) {
        clearInterval(loop); pickRunning = false;
        const sb = document.getElementById('pickSpinBtn'); if (sb) sb.disabled = false;
        roundWin = Number(roundWin.toFixed(2));
        if (roundWin > 0) { st.balance = Number(st.balance) + roundWin; if (roundWin > st.best_win) st.best_win = roundWin; notify(`⛏️ Добыто: +${fmtPrice(roundWin)}!`, 'ok'); }
        else notify('Кирка сломалась! Попробуй ещё.', 'err');
        stEl.innerText = `Итог: +${fmtPrice(roundWin)}`; await syncSave(); return;
      }
    }

    ctx.clearRect(0, 0, w, h);
    ctx.save(); ctx.translate(0, -camY);
    ctx.fillStyle = '#74b9ff'; ctx.fillRect(0, 0, w, startY);

    const firstVis = Math.max(0, Math.floor((camY - startY) / cellH) - 1);
    const lastVis = Math.min(grid.length - 1, Math.ceil((camY + h - startY) / cellH) + 1);
    const ores = ['coal','iron','gold','redstone','lapis','diamond','emerald'];

    for (let r = firstVis; r <= lastVis; r++) {
      for (let c = 0; c < cols; c++) {
        const b = grid[r][c]; if (!b.alive) continue;
        const bx = c * cellW, by = startY + r * cellH;
        const tx = r === 0 ? texGrass : ((b.id === 'rock' || ores.includes(b.id)) ? texStone : (b.id === 'dirt' ? texDirt : null));
        if (tx && tx.complete && tx.naturalWidth > 0) ctx.drawImage(tx, bx, by, cellW, cellH);
        else { ctx.fillStyle = b.color; ctx.fillRect(bx, by, cellW, cellH); }

        if (ores.includes(b.id) && b.speck) {
          ctx.fillStyle = b.speck;
          ctx.fillRect(bx + 9, by + 10, 8, 7); ctx.fillRect(bx + cellW - 19, by + 12, 9, 7);
          ctx.fillRect(bx + 14, by + cellH - 17, 8, 8); ctx.fillRect(bx + cellW - 17, by + cellH - 15, 7, 7);
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.strokeRect(bx, by, cellW, cellH);
        if (b.icon && !ores.includes(b.id)) {
          ctx.font = `${Math.round(cellW * 0.45)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(b.icon, bx + cellW / 2, by + cellH * 0.66);
        }
        if (b.hp > 1 && b.id !== 'rock') {
          ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'right';
          ctx.fillText(b.curHp, bx + cellW - 5, by + 13);
        }
      }
    }

    ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
    const sz = Math.round(cellW * 0.92 * scale), curPick = pickList[curIdx], img = pickImages[curPick.id];
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    else { ctx.font = `${sz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(curPick.icon, 0, 0); }
    ctx.restore(); ctx.restore();

    stEl.innerText = `${curPick.name} (${hp}/${maxHp} HP) | +${fmtPrice(roundWin)}`;
  }, 16);
};

stylePickPanel();
syncPickCanvasSize();
// === ЧЕСТНАЯ ФИЗИКА И 4-ТОЧЕЧНЫЕ ХИТБОКСЫ КИРКИ + ПОЛНЫЙ ВИД БАЛАНСА СНИЗУ ===
const origStylePick = stylePickPanel;
stylePickPanel = function() {
  origStylePick();
  const ctrl = document.querySelector('.pick-ctrl');
  if (ctrl && window.innerWidth >= 768) ctrl.style.padding = '8px 16px 10px';
};
stylePickPanel();

runPickDrop = function(startPick) {
  const canvas = document.getElementById('pickCanvas'), ctx = canvas.getContext('2d'), stEl = document.getElementById('pickStatus');
  syncPickCanvasSize();
  ctx.imageSmoothingEnabled = false;

  const w = canvas.width, h = canvas.height;
  const cols = Math.max(7, Math.round(w / 56));
  const cellW = w / cols, cellH = cellW;
  const startY = Math.round(h * 0.56);

  function makeWideRow(rIdx) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      let chosen;
      if (rIdx === 0) chosen = infiniteBlocks[0];
      else if (rIdx <= 9) {
        const stoneChance = 0.18 + (rIdx * 0.065);
        chosen = Math.random() < stoneChance ? infiniteBlocks[1] : infiniteBlocks[0];
      } else {
        const tot = infiniteBlocks.reduce((a, x) => a + x.w, 0);
        let rnd = Math.random() * tot;
        chosen = infiniteBlocks[0];
        for (let bt of infiniteBlocks) { if (rnd < bt.w) { chosen = bt; break; } rnd -= bt.w; }
      }
      row.push({ ...chosen, curHp: chosen.hp, alive: true, hasGrass: rIdx === 0 });
    }
    return row;
  }

  const grid = [];
  for (let r = 0; r < 16; r++) grid.push(makeWideRow(r));

  let curIdx = pickList.findIndex(x => x.id === startPick.id);
  let hp = startPick.hp, maxHp = startPick.hp;
  let px = w / 2, py = startY - cellH * 0.8, vx = (Math.random() - 0.5) * 4.5, vy = 2.5;
  let scale = 1, growLevel = 0, growTimer = 0, roundWin = 0, camY = 0, angle = 0;

  function explode(r0, c0) {
    for (let r = Math.max(0, r0 - 1); r <= Math.min(grid.length - 1, r0 + 1); r++)
      for (let c = Math.max(0, c0 - 1); c <= Math.min(cols - 1, c0 + 1); c++) {
        const b = grid[r][c];
        if (b && b.alive) { b.alive = false; if (b.mult > 0) roundWin += pickBet * b.mult; }
      }
  }

  function hitBlockAt(x, y, side) {
    const rIdx = Math.floor((y - startY) / cellH);
    const cIdx = Math.floor(x / cellW);
    while (grid.length <= rIdx + 12) grid.push(makeWideRow(grid.length));
    if (rIdx < 0 || cIdx < 0 || cIdx >= cols) return false;
    const b = grid[rIdx][cIdx];
    if (!b || !b.alive) return false;

    b.curHp--;
    hp--;

    if (side === 'bottom') {
      py = startY + rIdx * cellH - (cellW * 0.42 * scale);
      vy = -2.3 - Math.random() * 0.9; // Мягкий невысокий отскок вверх
      vx += (Math.random() - 0.5) * 2.8;
    } else if (side === 'top') {
      py = startY + (rIdx + 1) * cellH + (cellW * 0.42 * scale);
      vy = Math.abs(vy) * 0.6;
    } else if (side === 'left') {
      px = (cIdx + 1) * cellW + (cellW * 0.42 * scale);
      vx = Math.abs(vx) * 0.85 + 0.8;
    } else if (side === 'right') {
      px = cIdx * cellW - (cellW * 0.42 * scale);
      vx = -Math.abs(vx) * 0.85 - 0.8;
    }

    vx = Math.max(-5.5, Math.min(5.5, vx));

    if (b.curHp <= 0) {
      b.alive = false;
      if (b.mult > 0) roundWin += pickBet * b.mult;
      if (b.id === 'gift') explode(rIdx, cIdx);
      if (b.id === 'shroom') { growLevel = Math.min(3, growLevel + 1); scale = [1, 1.45, 1.85, 2.2][growLevel]; growTimer = 180; }
      if (b.id === 'upg') { curIdx = Math.min(pickList.length - 1, curIdx + 1); maxHp = pickList[curIdx].hp; hp = maxHp; }
    }
    return true;
  }

  const speed = pickTurbo ? 2 : 1;
  const loop = setInterval(async () => {
    for (let s = 0; s < speed; s++) {
      if (growTimer > 0 && --growTimer === 0) { scale = 1; growLevel = 0; }

      vy = Math.min(9.5, vy + 0.22); // Плавная гравитация без пролёта сквозь блоки
      px += vx;
      const rad = (cellW * 0.42) * scale;

      // Проверка левого и правого хитбокса при движении по X
      if (px < rad) { px = rad; vx = Math.abs(vx) * 0.85; }
      else if (px > w - rad) { px = w - rad; vx = -Math.abs(vx) * 0.85; }
      else if (vx > 0) hitBlockAt(px + rad, py, 'right');
      else if (vx < 0) hitBlockAt(px - rad, py, 'left');

      py += vy;
      angle += (vx >= 0 ? 0.12 : -0.12);

      // Не даём кирке улететь высоко вверх в небо!
      const ceilingY = startY - cellH * 2.2;
      if (py < ceilingY) { py = ceilingY; vy = Math.abs(vy) * 0.5; }

      // Проверка нижнего и верхнего хитбокса при движении по Y
      if (vy > 0) hitBlockAt(px, py + rad, 'bottom');
      else if (vy < 0) hitBlockAt(px, py - rad, 'top');

      camY += (Math.max(0, py - h * 0.42) - camY) * 0.16;

      if (hp <= 0) {
        clearInterval(loop); pickRunning = false;
        const sb = document.getElementById('pickSpinBtn'); if (sb) sb.disabled = false;
        roundWin = Number(roundWin.toFixed(2));
        if (roundWin > 0) { st.balance = Number(st.balance) + roundWin; if (roundWin > st.best_win) st.best_win = roundWin; notify(`⛏️ Добыто: +${fmtPrice(roundWin)}!`, 'ok'); }
        else notify('Кирка сломалась! Попробуй ещё.', 'err');
        stEl.innerText = `Итог: +${fmtPrice(roundWin)}`; await syncSave(); return;
      }
    }

    ctx.clearRect(0, 0, w, h);
    ctx.save(); ctx.translate(0, -camY);
    ctx.fillStyle = '#74b9ff'; ctx.fillRect(0, 0, w, startY);

    const firstVis = Math.max(0, Math.floor((camY - startY) / cellH) - 1);
    const lastVis = Math.min(grid.length - 1, Math.ceil((camY + h - startY) / cellH) + 1);
    const ores = ['coal','iron','gold','redstone','lapis','diamond','emerald'];

    for (let r = firstVis; r <= lastVis; r++) {
      for (let c = 0; c < cols; c++) {
        const b = grid[r][c]; if (!b.alive) continue;
        const bx = c * cellW, by = startY + r * cellH;
        const tx = r === 0 ? texGrass : ((b.id === 'rock' || ores.includes(b.id)) ? texStone : (b.id === 'dirt' ? texDirt : null));
        if (tx && tx.complete && tx.naturalWidth > 0) ctx.drawImage(tx, bx, by, cellW, cellH);
        else { ctx.fillStyle = b.color; ctx.fillRect(bx, by, cellW, cellH); }

        if (ores.includes(b.id) && b.speck) {
          ctx.fillStyle = b.speck;
          ctx.fillRect(bx + 9, by + 10, 8, 7); ctx.fillRect(bx + cellW - 19, by + 12, 9, 7);
          ctx.fillRect(bx + 14, by + cellH - 17, 8, 8); ctx.fillRect(bx + cellW - 17, by + cellH - 15, 7, 7);
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.strokeRect(bx, by, cellW, cellH);
        if (b.icon && !ores.includes(b.id)) {
          ctx.font = `${Math.round(cellW * 0.45)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(b.icon, bx + cellW / 2, by + cellH * 0.66);
        }
        if (b.hp > 1 && b.id !== 'rock') {
          ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'right';
          ctx.fillText(b.curHp, bx + cellW - 5, by + 13);
        }
      }
    }

    ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
    const sz = Math.round(cellW * 1.15 * scale), curPick = pickList[curIdx], img = pickImages[curPick.id];
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    else { ctx.font = `${sz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(curPick.icon, 0, 0); }
    ctx.restore(); ctx.restore();

    stEl.innerText = `${curPick.name} (${hp}/${maxHp} HP) | +${fmtPrice(roundWin)}`;
  }, 16);
};
// === ЕСТЕСТВЕННАЯ ФИЗИКА ОТСКОКОВ (БЕЗ ПИНГ-ПОНГА ОТ СТЕНОК) ===
const origDropWithWalls = runPickDrop;
runPickDrop = function(startPick) {
  const canvas = document.getElementById('pickCanvas'), ctx = canvas.getContext('2d'), stEl = document.getElementById('pickStatus');
  syncPickCanvasSize();
  ctx.imageSmoothingEnabled = false;

  const w = canvas.width, h = canvas.height;
  const cols = Math.max(7, Math.round(w / 56));
  const cellW = w / cols, cellH = cellW;
  const startY = Math.round(h * 0.56);

  function makeWideRow(rIdx) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      let chosen;
      if (rIdx === 0) chosen = infiniteBlocks[0];
      else if (rIdx <= 9) {
        const stoneChance = 0.18 + (rIdx * 0.065);
        chosen = Math.random() < stoneChance ? infiniteBlocks[1] : infiniteBlocks[0];
      } else {
        const tot = infiniteBlocks.reduce((a, x) => a + x.w, 0);
        let rnd = Math.random() * tot;
        chosen = infiniteBlocks[0];
        for (let bt of infiniteBlocks) { if (rnd < bt.w) { chosen = bt; break; } rnd -= bt.w; }
      }
      row.push({ ...chosen, curHp: chosen.hp, alive: true, hasGrass: rIdx === 0 });
    }
    return row;
  }

  const grid = [];
  for (let r = 0; r < 16; r++) grid.push(makeWideRow(r));

  let curIdx = pickList.findIndex(x => x.id === startPick.id);
  let hp = startPick.hp, maxHp = startPick.hp;
  let px = w / 2, py = startY - cellH * 0.8, vx = (Math.random() - 0.5) * 3.2, vy = 2.4;
  let scale = 1, growLevel = 0, growTimer = 0, roundWin = 0, camY = 0, angle = 0;

  function explode(r0, c0) {
    for (let r = Math.max(0, r0 - 1); r <= Math.min(grid.length - 1, r0 + 1); r++)
      for (let c = Math.max(0, c0 - 1); c <= Math.min(cols - 1, c0 + 1); c++) {
        const b = grid[r][c];
        if (b && b.alive) { b.alive = false; if (b.mult > 0) roundWin += pickBet * b.mult; }
      }
  }

  function hitBlockAt(x, y, side) {
    const rIdx = Math.floor((y - startY) / cellH);
    const cIdx = Math.floor(x / cellW);
    while (grid.length <= rIdx + 12) grid.push(makeWideRow(grid.length));
    if (rIdx < 0 || cIdx < 0 || cIdx >= cols) return false;
    const b = grid[rIdx][cIdx];
    if (!b || !b.alive) return false;

    b.curHp--;
    hp--;

    const rad = (cellW * 0.38) * scale;
    if (side === 'bottom') {
      py = startY + rIdx * cellH - rad;
      vy = -2.1 - Math.random() * 0.7;
      vx = vx * 0.75 + (Math.random() - 0.5) * 1.6;
    } else if (side === 'top') {
      py = startY + (rIdx + 1) * cellH + rad;
      vy = Math.abs(vy) * 0.4;
    } else if (side === 'left') {
      px = (cIdx + 1) * cellW + rad;
      vx = Math.abs(vx) * 0.42; // Гасим боковой удар вместо пинг-понга
    } else if (side === 'right') {
      px = cIdx * cellW - rad;
      vx = -Math.abs(vx) * 0.42;
    }

    vx = Math.max(-4.2, Math.min(4.2, vx));

    if (b.curHp <= 0) {
      b.alive = false;
      if (b.mult > 0) roundWin += pickBet * b.mult;
      if (b.id === 'gift') explode(rIdx, cIdx);
      if (b.id === 'shroom') { growLevel = Math.min(3, growLevel + 1); scale = [1, 1.45, 1.85, 2.2][growLevel]; growTimer = 180; }
      if (b.id === 'upg') { curIdx = Math.min(pickList.length - 1, curIdx + 1); maxHp = pickList[curIdx].hp; hp = maxHp; }
    }
    return true;
  }

  const speed = pickTurbo ? 2 : 1;
  const loop = setInterval(async () => {
    for (let s = 0; s < speed; s++) {
      if (growTimer > 0 && --growTimer === 0) { scale = 1; growLevel = 0; }

      vy = Math.min(9.0, vy + 0.23);
      vx *= 0.992; // Лёгкое сопротивление воздуха
      px += vx;
      const rad = (cellW * 0.38) * scale;

      if (px < rad) { px = rad; vx = Math.abs(vx) * 0.45; }
      else if (px > w - rad) { px = w - rad; vx = -Math.abs(vx) * 0.45; }
      else if (vx > 0) hitBlockAt(px + rad, py, 'right');
      else if (vx < 0) hitBlockAt(px - rad, py, 'left');

      py += vy;
      angle += (vx * 0.045) + (vx >= 0 ? 0.05 : -0.05);

      const ceilingY = startY - cellH * 2.0;
      if (py < ceilingY) { py = ceilingY; vy = Math.abs(vy) * 0.4; }

      if (vy > 0) hitBlockAt(px, py + rad, 'bottom');
      else if (vy < 0) hitBlockAt(px, py - rad, 'top');

      camY += (Math.max(0, py - h * 0.42) - camY) * 0.16;

      if (hp <= 0) {
        clearInterval(loop); pickRunning = false;
        const sb = document.getElementById('pickSpinBtn'); if (sb) sb.disabled = false;
        roundWin = Number(roundWin.toFixed(2));
        if (roundWin > 0) { st.balance = Number(st.balance) + roundWin; if (roundWin > st.best_win) st.best_win = roundWin; notify(`⛏️ Добыто: +${fmtPrice(roundWin)}!`, 'ok'); }
        else notify('Кирка сломалась! Попробуй ещё.', 'err');
        stEl.innerText = `Итог: +${fmtPrice(roundWin)}`; await syncSave(); return;
      }
    }

    ctx.clearRect(0, 0, w, h);
    ctx.save(); ctx.translate(0, -camY);
    ctx.fillStyle = '#74b9ff'; ctx.fillRect(0, 0, w, startY);

    const firstVis = Math.max(0, Math.floor((camY - startY) / cellH) - 1);
    const lastVis = Math.min(grid.length - 1, Math.ceil((camY + h - startY) / cellH) + 1);
    const ores = ['coal','iron','gold','redstone','lapis','diamond','emerald'];

    for (let r = firstVis; r <= lastVis; r++) {
      for (let c = 0; c < cols; c++) {
        const b = grid[r][c]; if (!b.alive) continue;
        const bx = c * cellW, by = startY + r * cellH;
        const tx = r === 0 ? texGrass : ((b.id === 'rock' || ores.includes(b.id)) ? texStone : (b.id === 'dirt' ? texDirt : null));
        if (tx && tx.complete && tx.naturalWidth > 0) ctx.drawImage(tx, bx, by, cellW, cellH);
        else { ctx.fillStyle = b.color; ctx.fillRect(bx, by, cellW, cellH); }

        if (ores.includes(b.id) && b.speck) {
          ctx.fillStyle = b.speck;
          ctx.fillRect(bx + 9, by + 10, 8, 7); ctx.fillRect(bx + cellW - 19, by + 12, 9, 7);
          ctx.fillRect(bx + 14, by + cellH - 17, 8, 8); ctx.fillRect(bx + cellW - 17, by + cellH - 15, 7, 7);
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.strokeRect(bx, by, cellW, cellH);
        if (b.icon && !ores.includes(b.id)) {
          ctx.font = `${Math.round(cellW * 0.45)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(b.icon, bx + cellW / 2, by + cellH * 0.66);
        }
        if (b.hp > 1 && b.id !== 'rock') {
          ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'right';
          ctx.fillText(b.curHp, bx + cellW - 5, by + 13);
        }
      }
    }

    ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
    const sz = Math.round(cellW * 1.15 * scale), curPick = pickList[curIdx], img = pickImages[curPick.id];
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    else { ctx.font = `${sz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(curPick.icon, 0, 0); }
    ctx.restore(); ctx.restore();

    stEl.innerText = `${curPick.name} (${hp}/${maxHp} HP) | +${fmtPrice(roundWin)}`;
  }, 16);
};
// === ВЕРСТАК ДЛЯ БЛОКА УЛУЧШЕНИЯ (ОДНОКРАТНАЯ АВТО-ОБРЕЗКА БЕЗ ТОРМОЗОВ) ===
const rawCraft = new Image();
rawCraft.src = 'img/Кирка/upcraft.png';
let texCraftTile = null;

rawCraft.onload = function() {
  const off = document.createElement('canvas');
  off.width = 64; off.height = 64;
  const octx = off.getContext('2d');
  octx.imageSmoothingEnabled = false;
  octx.drawImage(rawCraft, 4, 4, rawCraft.naturalWidth * 0.46, rawCraft.naturalHeight * 0.46, 0, 0, 64, 64);
  texCraftTile = off;
};

const upgObj = infiniteBlocks.find(x => x.id === 'upg');
if (upgObj) upgObj.icon = '';

// Перехватываем drawImage, чтобы вместо зелёного квадрата блока upg рисовать текстуру верстака
const _origFillRect = CanvasRenderingContext2D.prototype.fillRect;
CanvasRenderingContext2D.prototype.fillRect = function(x, y, w, h) {
  if (this.fillStyle === '#00695c' && texCraftTile && w > 20 && h > 20) {
    this.drawImage(texCraftTile, x, y, w, h);
    return;
  }
  _origFillRect.call(this, x, y, w, h);
};
// === КОМПАКТНАЯ НИЖНЯЯ ПАНЕЛЬ С КНОПКОЙ ЗВУКА И БЕЗ ОБРЕЗКИ ===
stylePickPanel = function() {
  const ctrl = document.querySelector('.pick-ctrl');
  if (!ctrl) return;
  const isMob = window.innerWidth < 768;
  ctrl.style.cssText = `padding:8px 14px ${isMob ? '94px' : '12px'};background:linear-gradient(180deg,#1c1612,#120e0b);border-top:2px solid #3a2c20;display:flex;flex-direction:column;gap:6px;flex-shrink:0`;
  ctrl.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;width:100%">
      <div style="display:flex;gap:8px">
        <button class="p-circle" id="pickTurboBtn" style="width:38px;height:38px" onclick="togglePickTurbo()" title="Турбо">≫</button>
        <button class="p-circle" style="width:38px;height:38px" onclick="document.getElementById('pickRulesMod').classList.add('on')" title="Правила">📜</button>
      </div>
      <div style="display:flex;align-items:center;gap:12px">
        <button class="p-circle" style="width:42px;height:42px;font-size:20px;border-radius:12px" onclick="changePickBet(-5)">−</button>
        <button class="p-spin" id="pickSpinBtn" style="width:62px;height:62px;font-size:26px;background:rgba(255,255,255,.07);border:3px solid #fff" onclick="startPickRound()">↻</button>
        <button class="p-circle" style="width:42px;height:42px;font-size:20px;border-radius:12px" onclick="changePickBet(5)">+</button>
      </div>
      <div style="display:flex;justify-content:flex-end;width:84px">
        <button class="p-circle" id="pickMuteBtn" style="width:38px;height:38px" onclick="togglePickMute()" title="Звук">${pickMuted ? '🔇' : '🔊'}</button>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;width:100%;padding-top:2px">
      <div><div style="font-size:10px;color:#b8b0a8;font-weight:800">БАЛАНС (${displayCurrency})</div><b id="pickBalLbl" style="font-size:14px">${formatMoney(st.balance)}</b></div>
      <div style="text-align:right"><div style="font-size:10px;color:#b8b0a8;font-weight:800">СТАВКА</div><b id="pickBetLbl" style="font-size:14px;color:var(--gold)">${fmtPrice(pickBet)}</b></div>
    </div>
  `;
  const tb = document.getElementById('pickTurboBtn');
  if (tb && pickTurbo) { tb.style.background = 'var(--gold)'; tb.style.color = '#000'; }
};

stylePickPanel();
syncPickCanvasSize();
// === ЖЕСТКИЙ ФИКС ВЫСОТЫ ПАНЕЛИ НА ПК ===
const pcBottomFix = document.createElement('style');
pcBottomFix.textContent = `
  @media(min-width:768px){
    #t-pick .pick-wrap{height:calc(100vh - 122px)!important}
    #t-pick .pick-ctrl{padding:6px 14px 8px!important;gap:4px!important}
  }
`;
document.head.appendChild(pcBottomFix);
stylePickPanel();
setTimeout(syncPickCanvasSize, 60);
pcBottomFix.textContent = `
  @media(min-width:768px){
    #t-pick .pick-wrap{height:100%!important}
    #t-pick .pick-ctrl{padding:6px 14px 10px!important;gap:4px!important}
  }
`;
setTimeout(syncPickCanvasSize, 60);
// === ЧЕСТНЫЙ РАНДОМ БЕЗ ГАРАНТА И БЕЗ СЧЁТЧИКА (1/7) ===
rollPickaxe = function() {
  const tot = pickList.reduce((a, x) => a + x.w, 0);
  let r = Math.random() * tot;
  for (let p of pickList) {
    if (r < p.w) return p;
    r -= p.w;
  }
  return pickList[0];
};

// Перехватываем обновление текста, чтобы убрать "(1/7)" при выпадении Креста
const pickStatusEl = document.getElementById('pickStatus');
if (pickStatusEl) {
  const obs = new MutationObserver(() => {
    if (pickStatusEl.innerText.includes('Крест (')) {
      pickStatusEl.innerText = '❌ Крест';
    }
  });
  obs.observe(pickStatusEl, { childList: true, characterData: true, subtree: true });
}
// === ТОЧНАЯ ОБРЕЗКА ВЕРСТАКА (БЕЗ ЗАХВАТА НИЖНЕЙ И ПРАВОЙ ГРАНИ) ===
rawCraft.onload = function() {
  const off = document.createElement('canvas');
  off.width = 64; off.height = 64;
  const octx = off.getContext('2d');
  octx.imageSmoothingEnabled = false;
  octx.drawImage(rawCraft, 16, 16, rawCraft.naturalWidth * 0.39, rawCraft.naturalHeight * 0.39, 0, 0, 64, 64);
  texCraftTile = off;
};
if (rawCraft.complete && rawCraft.naturalWidth > 0) rawCraft.onload();
// === АВТО-ВЫБОР ГРАНИ С ИНСТРУМЕНТАМИ ИЗ UPCRAFT.PNG ===
rawCraft.onload = function() {
  const w = rawCraft.naturalWidth, h = rawCraft.naturalHeight;
  const off = document.createElement('canvas');
  off.width = 64; off.height = 64;
  const octx = off.getContext('2d');
  octx.imageSmoothingEnabled = false;
  // Берём верхнюю правую грань (где в атласе обычно лежит боковина с пилой и молотком)
  octx.drawImage(rawCraft, w * 0.52, h * 0.04, w * 0.44, h * 0.44, 0, 0, 64, 64);
  texCraftTile = off;
};
if (rawCraft.complete && rawCraft.naturalWidth > 0) rawCraft.onload();
// === ПИКСЕЛЬНЫЙ ВЕРСТАК С ИНСТРУМЕНТАМИ (16x16) ===
(function() {
  const off = document.createElement('canvas');
  off.width = 16; off.height = 16;
  const c = off.getContext('2d');
  // Фон дубовых досок
  c.fillStyle = '#b88746'; c.fillRect(0, 0, 16, 16);
  c.fillStyle = '#9c6f34'; c.fillRect(0, 7, 16, 1); c.fillRect(0, 11, 16, 1); c.fillRect(0, 15, 16, 1);
  // Тёмная верхняя кромка верстака (сетка крафта)
  c.fillStyle = '#5c3a18'; c.fillRect(0, 0, 16, 4);
  c.fillStyle = '#8c5d2b'; c.fillRect(1, 1, 14, 2);
  c.fillStyle = '#3d250e'; c.fillRect(5, 0, 1, 4); c.fillRect(10, 0, 1, 4);
  // Пила слева (серое лезвие + тёмная ручка)
  c.fillStyle = '#2d3436'; c.fillRect(2, 5, 3, 2);
  c.fillStyle = '#dfe6e9'; c.fillRect(3, 7, 2, 6);
  c.fillStyle = '#b2bec3'; c.fillRect(4, 8, 1, 5);
  // Молоток/щипцы справа
  c.fillStyle = '#2d3436'; c.fillRect(10, 5, 4, 2);
  c.fillStyle = '#636e72'; c.fillRect(11, 7, 2, 6);
  // Тёмная рамка по краям блока
  c.strokeStyle = '#4a2e12'; c.lineWidth = 1; c.strokeRect(0.5, 0.5, 15, 15);
  texCraftTile = off;
})();
// === БЕСШОВНАЯ ШАХТА И ВЫЛЕТ КИРКИ ПРЯМО ИЗ БАРАБАНА ===
let sharedMineGrid = [];

function buildSharedMineGrid(cols) {
  const g = [];
  for (let r = 0; r < 24; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      let chosen;
      if (r === 0) chosen = infiniteBlocks[0];
      else if (r <= 9) {
        const stoneChance = 0.18 + (r * 0.065);
        chosen = Math.random() < stoneChance ? infiniteBlocks[1] : infiniteBlocks[0];
      } else {
        const tot = infiniteBlocks.reduce((a, x) => a + x.w, 0);
        let rnd = Math.random() * tot;
        chosen = infiniteBlocks[0];
        for (let bt of infiniteBlocks) { if (rnd < bt.w) { chosen = bt; break; } rnd -= bt.w; }
      }
      row.push({ ...chosen, curHp: chosen.hp, alive: true, hasGrass: r === 0 });
    }
    g.push(row);
  }
  return g;
}

function drawSkyAndScenery(ctx, w, startY) {
  const sky = ctx.createLinearGradient(0, 0, 0, startY);
  sky.addColorStop(0, '#6bb5ff'); sky.addColorStop(1, '#bce0fd');
  ctx.fillStyle = sky; ctx.fillRect(0, -400, w, startY + 404);

  ctx.fillStyle = 'rgba(130, 175, 220, 0.5)';
  ctx.beginPath(); ctx.moveTo(0, startY); ctx.lineTo(w * 0.24, startY * 0.62); ctx.lineTo(w * 0.48, startY); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w * 0.42, startY); ctx.lineTo(w * 0.76, startY * 0.48); ctx.lineTo(w, startY * 0.82); ctx.lineTo(w, startY); ctx.fill();

  const islX = Math.round(w * 0.08), islY = Math.round(startY * 0.22);
  ctx.fillStyle = '#689f38'; ctx.fillRect(islX, islY, 82, 10);
  ctx.fillStyle = '#795548'; ctx.fillRect(islX + 8, islY + 10, 66, 15); ctx.fillRect(islX + 20, islY + 25, 42, 10);
  ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🎁', islX + 41, islY - 4);
}

function drawDrumBody(ctx, w, startY, curItem, nextItem, offsetRatio) {
  const R = Math.min(72, Math.round(startY * 0.34));
  const cx = w / 2, cy = startY - R - 4;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = '#1e2235'; ctx.fill();
  ctx.lineWidth = 11; ctx.strokeStyle = '#464f70'; ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = '#141724'; ctx.stroke();

  ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 10, cy - R + 12); ctx.lineTo(cx, cy - R + 5); ctx.lineTo(cx + 10, cy - R + 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 10, cy + R - 12); ctx.lineTo(cx, cy + R - 5); ctx.lineTo(cx + 10, cy + R - 12); ctx.stroke();

  ctx.beginPath(); ctx.arc(cx, cy, R - 8, 0, Math.PI * 2); ctx.clip();
  const drawSlot = (item, yPos) => {
    if (!item) return;
    const img = pickImages[item.id];
    const isz = Math.round(R * 0.82);
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, cx - isz / 2, yPos - isz / 2, isz, isz);
    else if (item.id === 'cross') {
      ctx.strokeStyle = '#ff4757'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 18, yPos - 18); ctx.lineTo(cx + 18, yPos + 18);
      ctx.moveTo(cx + 18, yPos - 18); ctx.lineTo(cx - 18, yPos + 18); ctx.stroke();
    } else if (item.icon) {
      ctx.font = '38px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(item.icon, cx, yPos);
    }
  };
  const shift = offsetRatio * (R * 1.45);
  drawSlot(curItem, cy + shift);
  if (nextItem) drawSlot(nextItem, cy - (R * 1.45) + shift);
  ctx.restore();

  ctx.fillStyle = '#2ed573'; ctx.strokeStyle = '#10ac84'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - R + 16, cy); ctx.lineTo(cx - R + 2, cy - 10); ctx.lineTo(cx - R + 2, cy + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + R - 16, cy); ctx.lineTo(cx + R - 2, cy - 10); ctx.lineTo(cx + R - 2, cy + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
}

drawPickDrum = function(ctx, w, h, curItem, nextItem, offsetRatio) {
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  const cols = Math.max(7, Math.round(w / 56));
  const cellW = w / cols, cellH = cellW;
  const startY = Math.round(h * 0.56);

  if (!sharedMineGrid.length || sharedMineGrid[0].length !== cols) {
    sharedMineGrid = buildSharedMineGrid(cols);
  }

  drawSkyAndScenery(ctx, w, startY);

  const rowsVis = Math.ceil((h - startY) / cellH) + 1;
  for (let r = 0; r < rowsVis; r++) {
    for (let c = 0; c < cols; c++) {
      const b = sharedMineGrid[r][c];
      const bx = c * cellW, by = startY + r * cellH;
      const tx = r === 0 ? texGrass : (b.id === 'rock' ? texStone : texDirt);
      if (tx && tx.complete && tx.naturalWidth > 0) ctx.drawImage(tx, bx, by, cellW, cellH);
      else { ctx.fillStyle = b.color; ctx.fillRect(bx, by, cellW, cellH); }
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.strokeRect(bx, by, cellW, cellH);
    }
  }

  drawDrumBody(ctx, w, startY, curItem, nextItem, offsetRatio);
};

runPickDrop = function(startPick) {
  const canvas = document.getElementById('pickCanvas'), ctx = canvas.getContext('2d'), stEl = document.getElementById('pickStatus');
  syncPickCanvasSize();
  ctx.imageSmoothingEnabled = false;

  const w = canvas.width, h = canvas.height;
  const cols = Math.max(7, Math.round(w / 56));
  const cellW = w / cols, cellH = cellW;
  const startY = Math.round(h * 0.56);
  const R = Math.min(72, Math.round(startY * 0.34));

  // Берём ТУ ЖЕ САМУЮ сетку, которая стояла под барабаном!
  const grid = (sharedMineGrid.length && sharedMineGrid[0].length === cols) ? sharedMineGrid : buildSharedMineGrid(cols);
  // Сразу генерируем свежую шахту для следующего спина
  sharedMineGrid = [];

  function appendWideRow(rIdx) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const tot = infiniteBlocks.reduce((a, x) => a + x.w, 0);
      let rnd = Math.random() * tot, chosen = infiniteBlocks[0];
      for (let bt of infiniteBlocks) { if (rnd < bt.w) { chosen = bt; break; } rnd -= bt.w; }
      row.push({ ...chosen, curHp: chosen.hp, alive: true, hasGrass: false });
    }
    return row;
  }

  let curIdx = pickList.findIndex(x => x.id === startPick.id);
  let hp = startPick.hp, maxHp = startPick.hp;
  // Стартуем ровно из центра барабана!
  let px = w / 2, py = startY - R - 4, vx = (Math.random() - 0.5) * 3.0, vy = 1.8;
  let scale = 1, growLevel = 0, growTimer = 0, roundWin = 0, camY = 0, angle = 0;

  function explode(r0, c0) {
    for (let r = Math.max(0, r0 - 1); r <= Math.min(grid.length - 1, r0 + 1); r++)
      for (let c = Math.max(0, c0 - 1); c <= Math.min(cols - 1, c0 + 1); c++) {
        const b = grid[r][c];
        if (b && b.alive) { b.alive = false; if (b.mult > 0) roundWin += pickBet * b.mult; }
      }
  }

  function hitBlockAt(x, y, side) {
    const rIdx = Math.floor((y - startY) / cellH), cIdx = Math.floor(x / cellW);
    while (grid.length <= rIdx + 12) grid.push(appendWideRow(grid.length));
    if (rIdx < 0 || cIdx < 0 || cIdx >= cols) return false;
    const b = grid[rIdx][cIdx];
    if (!b || !b.alive) return false;

    b.curHp--; hp--;
    const rad = (cellW * 0.38) * scale;
    if (side === 'bottom') { py = startY + rIdx * cellH - rad; vy = -2.1 - Math.random() * 0.7; vx = vx * 0.75 + (Math.random() - 0.5) * 1.6; }
    else if (side === 'top') { py = startY + (rIdx + 1) * cellH + rad; vy = Math.abs(vy) * 0.4; }
    else if (side === 'left') { px = (cIdx + 1) * cellW + rad; vx = Math.abs(vx) * 0.42; }
    else if (side === 'right') { px = cIdx * cellW - rad; vx = -Math.abs(vx) * 0.42; }
    vx = Math.max(-4.2, Math.min(4.2, vx));

    if (b.curHp <= 0) {
      b.alive = false;
      if (b.mult > 0) roundWin += pickBet * b.mult;
      if (b.id === 'gift') explode(rIdx, cIdx);
      if (b.id === 'shroom') { growLevel = Math.min(3, growLevel + 1); scale = [1, 1.45, 1.85, 2.2][growLevel]; growTimer = 180; }
      if (b.id === 'upg') { curIdx = Math.min(pickList.length - 1, curIdx + 1); maxHp = pickList[curIdx].hp; hp = maxHp; }
    }
    return true;
  }

  const speed = pickTurbo ? 3 : 1;
  const loop = setInterval(async () => {
    for (let s = 0; s < speed; s++) {
      if (growTimer > 0 && --growTimer === 0) { scale = 1; growLevel = 0; }
      vy = Math.min(9.0, vy + 0.23); vx *= 0.992; px += vx;
      const rad = (cellW * 0.38) * scale;
      if (px < rad) { px = rad; vx = Math.abs(vx) * 0.45; }
      else if (px > w - rad) { px = w - rad; vx = -Math.abs(vx) * 0.45; }
      else if (vx > 0) hitBlockAt(px + rad, py, 'right');
      else if (vx < 0) hitBlockAt(px - rad, py, 'left');

      py += vy; angle += (vx * 0.045) + (vx >= 0 ? 0.05 : -0.05);
      const ceilingY = startY - cellH * 2.2;
      if (py < ceilingY) { py = ceilingY; vy = Math.abs(vy) * 0.4; }
      if (vy > 0) hitBlockAt(px, py + rad, 'bottom');
      else if (vy < 0) hitBlockAt(px, py - rad, 'top');

      camY += (Math.max(0, py - h * 0.42) - camY) * 0.16;

      if (hp <= 0) {
        clearInterval(loop); pickRunning = false;
        const sb = document.getElementById('pickSpinBtn'); if (sb) sb.disabled = false;
        roundWin = Number(roundWin.toFixed(2));
        if (roundWin > 0) { st.balance = Number(st.balance) + roundWin; if (roundWin > st.best_win) st.best_win = roundWin; notify(`⛏️ Добыто: +${fmtPrice(roundWin)}!`, 'ok'); }
        else notify('Кирка сломалась! Попробуй ещё.', 'err');
        stEl.innerText = `Итог: +${fmtPrice(roundWin)}`; await syncSave(); return;
      }
    }

    ctx.clearRect(0, 0, w, h);
    ctx.save(); ctx.translate(0, -camY);

    // Небо, горы, остров и пустой барабан остаются наверху мира и плавно уезжают с камерой!
    drawSkyAndScenery(ctx, w, startY);
    drawDrumBody(ctx, w, startY, { icon: '' }, null, 0);

    const firstVis = Math.max(0, Math.floor((camY - startY) / cellH) - 1);
    const lastVis = Math.min(grid.length - 1, Math.ceil((camY + h - startY) / cellH) + 1);
    const ores = ['coal','iron','gold','redstone','lapis','diamond','emerald'];

    for (let r = firstVis; r <= lastVis; r++) {
      for (let c = 0; c < cols; c++) {
        const b = grid[r][c]; if (!b.alive) continue;
        const bx = c * cellW, by = startY + r * cellH;
        const tx = r === 0 ? texGrass : (b.id === 'upg' && texCraftTile ? texCraftTile : ((b.id === 'rock' || ores.includes(b.id)) ? texStone : (b.id === 'dirt' ? texDirt : null)));
        if (tx && tx.complete && tx.naturalWidth > 0) ctx.drawImage(tx, bx, by, cellW, cellH);
        else { ctx.fillStyle = b.color; ctx.fillRect(bx, by, cellW, cellH); }

        if (ores.includes(b.id) && b.speck) {
          ctx.fillStyle = b.speck;
          ctx.fillRect(bx + 9, by + 10, 8, 7); ctx.fillRect(bx + cellW - 19, by + 12, 9, 7);
          ctx.fillRect(bx + 14, by + cellH - 17, 8, 8); ctx.fillRect(bx + cellW - 17, by + cellH - 15, 7, 7);
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.strokeRect(bx, by, cellW, cellH);
        if (b.icon && !ores.includes(b.id)) {
          ctx.font = `${Math.round(cellW * 0.45)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(b.icon, bx + cellW / 2, by + cellH * 0.66);
        }
        if (b.hp > 1 && b.id !== 'rock') {
          ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'right';
          ctx.fillText(b.curHp, bx + cellW - 5, by + 13);
        }
      }
    }

    ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
    const sz = Math.round(cellW * 1.15 * scale), curPick = pickList[curIdx], img = pickImages[curPick.id];
    if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    else { ctx.font = `${sz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(curPick.icon, 0, 0); }
    ctx.restore(); ctx.restore();

    stEl.innerText = `${curPick.name} (${hp}/${maxHp} HP) | +${fmtPrice(roundWin)}`;
  }, 16);
};

syncPickCanvasSize();
const oreImages = {
  coal:      Object.assign(new Image(), { src: 'img/Кирка/frame_000.png' }),
  iron:      Object.assign(new Image(), { src: 'img/Кирка/Iron_Ore.webp' }),
  copper:    Object.assign(new Image(), { src: 'img/Кирка/frame_004.png' }),
  gold:      Object.assign(new Image(), { src: 'img/Кирка/frame_006.png' }),
  lapis:     Object.assign(new Image(), { src: 'img/Кирка/frame_008.png' }),
  redstone:  Object.assign(new Image(), { src: 'img/Кирка/frame_010.png' }),
  emerald:   Object.assign(new Image(), { src: 'img/Кирка/frame_012.png' }),
  diamond:   Object.assign(new Image(), { src: 'img/Кирка/frame_014.png' })
};
// === ПРЯМАЯ ОТРИСОВКА КАРТИНОК РУД (БЕЗ ПЕРЕХВАТА RGB) ===
const _prevFillRectOreFix = CanvasRenderingContext2D.prototype.fillRect;
CanvasRenderingContext2D.prototype.fillRect = function(x, y, w, h) {
  const rgbMap = {
    'rgb(30, 39, 46)': oreImages.coal,
    'rgb(245, 205, 121)': oreImages.iron,
    'rgb(225, 112, 85)': oreImages.copper,
    'rgb(254, 202, 87)': oreImages.gold,
    'rgb(9, 132, 227)': oreImages.lapis,
    'rgb(255, 71, 87)': oreImages.redstone,
    'rgb(46, 213, 115)': oreImages.emerald,
    'rgb(0, 210, 211)': oreImages.diamond
  };
  const im = rgbMap[this.fillStyle];
  if (im && w === 8 && h === 7 && im.complete && im.naturalWidth > 0) {
    const cols = Math.max(7, Math.round(this.canvas.width / 56));
    const cellSize = this.canvas.width / cols;
    this.drawImage(im, x - 9, y - 10, cellSize, cellSize);
    return;
  }
  if (im && ((w === 9 && h === 7) || (w === 8 && h === 8) || (w === 7 && h === 7))) return;
  _prevFillRectOreFix.call(this, x, y, w, h);
};
// === ПРЯМОЕ ПОДКЛЮЧЕНИЕ 8 ТЕКСТУР РУД БЕЗ ПЕРЕХВАТА FILLRECT ===
const directOres = {
  coal:     Object.assign(new Image(), { src: 'img/Кирка/frame_000.png' }),
  iron:     Object.assign(new Image(), { src: 'img/Кирка/Iron_Ore.webp' }),
  copper:   Object.assign(new Image(), { src: 'img/Кирка/frame_004.png' }),
  gold:     Object.assign(new Image(), { src: 'img/Кирка/frame_006.png' }),
  lapis:    Object.assign(new Image(), { src: 'img/Кирка/frame_008.png' }),
  redstone: Object.assign(new Image(), { src: 'img/Кирка/frame_010.png' }),
  emerald:  Object.assign(new Image(), { src: 'img/Кирка/frame_012.png' }),
  diamond:  Object.assign(new Image(), { src: 'img/Кирка/frame_014.png' })
};

const pickAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playPickSound(type) {
  if (typeof pickMuted !== 'undefined' && pickMuted) return;
  try {
    if (pickAudioCtx.state === 'suspended') pickAudioCtx.resume();
    const now = pickAudioCtx.currentTime;
    if (type === 'hit') {
      const osc = pickAudioCtx.createOscillator(), gain = pickAudioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(150 + Math.random() * 45, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.055);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain); gain.connect(pickAudioCtx.destination);
      osc.start(now); osc.stop(now + 0.06);
    } else if (type === 'break') {
      const osc = pickAudioCtx.createOscillator(), gain = pickAudioCtx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(110 + Math.random() * 30, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.09);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain); gain.connect(pickAudioCtx.destination);
      osc.start(now); osc.stop(now + 0.095);
    } else if (type === 'coin') {
      [587.33, 880].forEach((freq, idx) => {
        const osc = pickAudioCtx.createOscillator(), gain = pickAudioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.055);
        gain.gain.setValueAtTime(0.14, now + idx * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.14);
        osc.connect(gain); gain.connect(pickAudioCtx.destination);
        osc.start(now + idx * 0.055); osc.stop(now + idx * 0.055 + 0.15);
      });
    } else if (type === 'upg') {
      [440, 554.37, 659.25, 880].forEach((freq, idx) => {
        const osc = pickAudioCtx.createOscillator(), gain = pickAudioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);
        gain.gain.setValueAtTime(0.15, now + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.12);
        osc.connect(gain); gain.connect(pickAudioCtx.destination);
        osc.start(now + idx * 0.05); osc.stop(now + idx * 0.05 + 0.13);
      });
    } else if (type === 'tnt') {
      const bufSize = pickAudioCtx.sampleRate * 0.42;
      const buf = pickAudioCtx.createBuffer(1, bufSize, pickAudioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.8);
      const noise = pickAudioCtx.createBufferSource();
      noise.buffer = buf;
      const filter = pickAudioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(260, now);
      filter.frequency.exponentialRampToValueAtTime(45, now + 0.4);
      const gain = pickAudioCtx.createGain();
      gain.gain.setValueAtTime(0.38, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      noise.connect(filter); filter.connect(gain); gain.connect(pickAudioCtx.destination);
      noise.start(now);
    } else if (type === 'toolBreak') {
      const bufSize = pickAudioCtx.sampleRate * 0.24;
      const buf = pickAudioCtx.createBuffer(1, bufSize, pickAudioCtx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        const env = (i < bufSize * 0.35 || i > bufSize * 0.5) ? Math.pow(1 - i / bufSize, 1.2) : 0.1;
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const noise = pickAudioCtx.createBufferSource();
      noise.buffer = buf;
      const filter = pickAudioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.24);
      const gain = pickAudioCtx.createGain();
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      noise.connect(filter); filter.connect(gain); gain.connect(pickAudioCtx.destination);
      noise.start(now);
    }
  } catch (e) {}
}
runPickDrop = function(startPick) {
  const canvas = document.getElementById('pickCanvas'), ctx = canvas.getContext('2d'), stEl = document.getElementById('pickStatus');
  syncPickCanvasSize(); ctx.imageSmoothingEnabled = false;
  const w = canvas.width, h = canvas.height, cols = Math.max(7, Math.round(w / 56)), cellW = w / cols, cellH = cellW;
  const startY = Math.round(h * 0.56), R = Math.min(72, Math.round(startY * 0.34));
  const grid = (sharedMineGrid.length && sharedMineGrid[0].length === cols) ? sharedMineGrid : buildSharedMineGrid(cols);
  sharedMineGrid = [];
  function appendWideRow() {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const tot = infiniteBlocks.reduce((a, x) => a + x.w, 0);
      let rnd = Math.random() * tot, chosen = infiniteBlocks[0];
      for (let bt of infiniteBlocks) { if (rnd < bt.w) { chosen = bt; break; } rnd -= bt.w; }
      const bHp = (chosen.id === 'shroom' || chosen.id === 'upg') ? 1 : chosen.hp;
      row.push({ ...chosen, hp: bHp, curHp: bHp, alive: true, hasGrass: false });
    }
    return row;
  }
  let curIdx = pickList.findIndex(x => x.id === startPick.id), hp = startPick.hp, maxHp = startPick.hp;
  let px = w / 2, py = startY - R - 4, vx = (Math.random() - 0.5) * 3.0, vy = 1.8;
  let scale = 1, growLevel = 0, growTimer = 0, roundWin = 0, camY = 0, angle = 0;
  let popups = [], shards = [], breaking = false, breakTimer = 0;
  function explode(r0, c0) {
    playPickSound('tnt');
    while (grid.length <= r0 + 5) grid.push(appendWideRow());
    for (let r = Math.max(0, r0 - 2); r <= Math.min(grid.length - 1, r0 + 2); r++) {
      for (let c = Math.max(0, c0 - 2); c <= Math.min(cols - 1, c0 + 2); c++) {
        const dist = Math.hypot(r - r0, c - c0);
        if (dist > 2.45 || (dist > 1.45 && Math.random() > 0.55)) continue;
        const b = grid[r][c];
        if (b && b.alive) {
          b.alive = false;
          if (b.mult > 0) {
            const gain = pickBet * b.mult; roundWin += gain;
            popups.push({ x: c * cellW + cellW / 2, y: startY + r * cellH + cellH / 2, val: '+' + formatMoney(gain), life: 45 });
          }
        }
      }
    }
  }
  function hitBlockAt(x, y, side) {
    const rIdx = Math.floor((y - startY) / cellH), cIdx = Math.floor(x / cellW);
    while (grid.length <= rIdx + 12) grid.push(appendWideRow());
    if (rIdx < 0 || cIdx < 0 || cIdx >= cols) return false;
    const b = grid[rIdx][cIdx];
    if (!b || !b.alive) return false;
    if (b.id === 'shroom' || b.id === 'upg') { b.hp = 1; b.curHp = 1; }
    b.curHp--; hp--;
    const rad = (cellW * 0.38) * scale;
    if (side === 'bottom') { py = startY + rIdx * cellH - rad; vy = -2.1 - Math.random() * 0.7; vx = vx * 0.75 + (Math.random() - 0.5) * 1.6; }
    else if (side === 'top') { py = startY + (rIdx + 1) * cellH + rad; vy = Math.abs(vy) * 0.4; }
    else if (side === 'left') { px = (cIdx + 1) * cellW + rad; vx = Math.abs(vx) * 0.42; }
    else if (side === 'right') { px = cIdx * cellW - rad; vx = -Math.abs(vx) * 0.42; }
    vx = Math.max(-4.2, Math.min(4.2, vx));
    if (b.curHp <= 0) {
      b.alive = false;
      if (b.mult > 0) {
        const gain = pickBet * b.mult; roundWin += gain;
        popups.push({ x: cIdx * cellW + cellW / 2, y: startY + rIdx * cellH + cellH / 2, val: '+' + formatMoney(gain), life: 45 });
        playPickSound('coin');
      } else if (b.id === 'gift') explode(rIdx, cIdx);
      else if (b.id === 'shroom' || b.id === 'upg') playPickSound('upg');
      else playPickSound('break');
      if (b.id === 'shroom') { growLevel = Math.min(3, growLevel + 1); scale = [1, 1.45, 1.85, 2.2][growLevel]; growTimer = 180; }
      if (b.id === 'upg') { curIdx = Math.min(pickList.length - 1, curIdx + 1); maxHp = pickList[curIdx].hp; hp = maxHp; }
    } else playPickSound('hit');
    return true;
  }
  function spawnBreakShards(pickObj) {
    const col = pickObj.color || '#dfe6e9';
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.4, spd = 2.2 + Math.random() * 4.5;
      shards.push({ x: px + (Math.random() - 0.5) * 14, y: py + (Math.random() - 0.5) * 14, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 2.5, sz: 5 + Math.floor(Math.random() * 5), color: i % 3 === 0 ? '#6d4c41' : col });
    }
  }
  const speed = pickTurbo ? 3 : 1;
  const loop = setInterval(async () => {
    if (!breaking) {
      for (let s = 0; s < speed; s++) {
        if (growTimer > 0 && --growTimer === 0) { scale = 1; growLevel = 0; }
        vy = Math.min(9.0, vy + 0.23); vx *= 0.992; px += vx;
        const rad = (cellW * 0.38) * scale;
        if (px < rad) { px = rad; vx = Math.abs(vx) * 0.45; }
        else if (px > w - rad) { px = w - rad; vx = -Math.abs(vx) * 0.45; }
        else if (vx > 0) hitBlockAt(px + rad, py, 'right');
        else if (vx < 0) hitBlockAt(px - rad, py, 'left');
        py += vy; angle += (vx * 0.045) + (vx >= 0 ? 0.05 : -0.05);
        const ceilingY = startY - cellH * 2.2;
        if (py < ceilingY) { py = ceilingY; vy = Math.abs(vy) * 0.4; }
        if (vy > 0) hitBlockAt(px, py + rad, 'bottom');
        else if (vy < 0) hitBlockAt(px, py - rad, 'top');
        camY += (Math.max(0, py - h * 0.42) - camY) * 0.16;
        if (hp <= 0) { breaking = true; breakTimer = 34; popups = []; playPickSound('toolBreak'); spawnBreakShards(pickList[curIdx]); break; }
      }
    } else {
      breakTimer--;
      shards.forEach(sh => { sh.vy += 0.32; sh.x += sh.vx; sh.y += sh.vy; });
      if (breakTimer <= 0) {
        clearInterval(loop); pickRunning = false;
        const sb = document.getElementById('pickSpinBtn'); if (sb) sb.disabled = false;
        roundWin = Number(roundWin.toFixed(2));
        if (roundWin > 0) { st.balance = Number(st.balance) + roundWin; if (roundWin > st.best_win) st.best_win = roundWin; notify(`⛏️ Добыто: +${fmtPrice(roundWin)}!`, 'ok'); }
        else notify('Кирка сломалась! Попробуй ещё.', 'err');
        stEl.innerText = `Итог: +${fmtPrice(roundWin)}`; await syncSave(); return;
      }
    }
    ctx.clearRect(0, 0, w, h); ctx.save(); ctx.translate(0, -camY);
    drawSkyAndScenery(ctx, w, startY); drawDrumBody(ctx, w, startY, { icon: '' }, null, 0);
    const firstVis = Math.max(0, Math.floor((camY - startY) / cellH) - 1), lastVis = Math.min(grid.length - 1, Math.ceil((camY + h - startY) / cellH) + 1);
    const ores = ['coal','iron','copper','gold','lapis','redstone','emerald','diamond'];
    for (let r = firstVis; r <= lastVis; r++) {
      for (let c = 0; c < cols; c++) {
        const b = grid[r][c], bx = c * cellW, by = startY + r * cellH;
        ctx.fillStyle = r <= 9 ? '#3b2416' : '#262930'; ctx.fillRect(bx, by, cellW, cellH);
        ctx.fillStyle = r <= 9 ? '#2d1b10' : '#1d2026'; ctx.fillRect(bx + 6, by + 6, 8, 8); ctx.fillRect(bx + cellW - 16, by + cellH - 16, 10, 10);
        if (!b.alive) continue;
        const oreTex = directOres[b.id];
        const tx = r === 0 ? texGrass : (oreTex && oreTex.complete && oreTex.naturalWidth > 0 ? oreTex : (b.id === 'upg' && texCraftTile ? texCraftTile : ((b.id === 'rock' || ores.includes(b.id)) ? texStone : (b.id === 'dirt' ? texDirt : null))));
        if (tx && tx.complete && tx.naturalWidth > 0) ctx.drawImage(tx, bx, by, cellW, cellH);
        else { ctx.fillStyle = b.color; ctx.fillRect(bx, by, cellW, cellH); }
        ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.strokeRect(bx, by, cellW, cellH);
        if (b.icon && !ores.includes(b.id)) { ctx.font = `${Math.round(cellW * 0.45)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(b.icon, bx + cellW / 2, by + cellH * 0.66); }
        if (b.curHp < b.hp) {
          const stage = Math.min(7, Math.floor((1 - b.curHp / b.hp) * 8)), pxW = cellW / 16, pxH = cellH / 16;
          const crackMap = ['7,7|8,8','6,6|9,7|7,9','5,5|6,7|9,6|10,8|8,10','4,4|5,6|10,5|11,7|6,10|9,11','3,3|4,5|7,4|11,4|12,6|5,11|10,12','2,3|3,6|6,2|12,3|13,5|4,12|8,13|11,11','2,2|5,3|9,2|13,4|13,9|3,13|7,14|12,13','1,2|4,1|11,1|14,3|14,8|2,14|6,14|13,14|8,6|7,11'];
          ctx.fillStyle = 'rgba(15, 15, 15, 0.72)';
          for (let s = 0; s <= stage; s++) crackMap[s].split('|').forEach(pair => { const [gx, gy] = pair.split(',').map(Number); ctx.fillRect(Math.floor(bx + gx * pxW), Math.floor(by + gy * pxH), Math.ceil(pxW), Math.ceil(pxH)); });
        }
      }
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i]; p.y -= 0.75; p.life--; ctx.save(); ctx.globalAlpha = Math.min(1, p.life / 15);
      ctx.font = '900 14px monospace, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(p.val, p.x, p.y); ctx.fillStyle = '#ffffff'; ctx.fillText(p.val, p.x, p.y); ctx.restore();
      if (p.life <= 0) popups.splice(i, 1);
    }
    if (!breaking) {
      ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
      const sz = Math.round(cellW * 1.15 * scale), curPick = pickList[curIdx], img = pickImages[curPick.id];
      if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
      else { ctx.font = `${sz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(curPick.icon, 0, 0); }
      ctx.restore();
    } else shards.forEach(sh => { ctx.fillStyle = sh.color; ctx.fillRect(sh.x, sh.y, sh.sz, sh.sz); });
    ctx.restore();
    stEl.innerText = breaking ? `💥 Кирка сломалась! | +${fmtPrice(roundWin)}` : `${pickList[curIdx].name} (${hp}/${maxHp} HP) | +${fmtPrice(roundWin)}`;
  }, 16);
};

const realCraftImg = new Image();
realCraftImg.src = 'img/Кирка/upcraft.png?v=3';
realCraftImg.onload = function() {
  texCraftTile = realCraftImg;
};
setInterval(() => {
  if (realCraftImg.complete && realCraftImg.naturalWidth > 0) texCraftTile = realCraftImg;
}, 500);
runPickDrop = function(startPick) {
  const canvas = document.getElementById('pickCanvas'), ctx = canvas.getContext('2d'), stEl = document.getElementById('pickStatus');
  syncPickCanvasSize(); ctx.imageSmoothingEnabled = false;
  const w = canvas.width, h = canvas.height, cols = Math.max(7, Math.round(w / 56)), cellW = w / cols, cellH = cellW;
  const startY = Math.round(h * 0.56), R = Math.min(72, Math.round(startY * 0.34));
  const grid = (sharedMineGrid.length && sharedMineGrid[0].length === cols) ? sharedMineGrid : buildSharedMineGrid(cols);
  sharedMineGrid = [];
  function appendWideRow() {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const tot = infiniteBlocks.reduce((a, x) => a + x.w, 0);
      let rnd = Math.random() * tot, chosen = infiniteBlocks[0];
      for (let bt of infiniteBlocks) { if (rnd < bt.w) { chosen = bt; break; } rnd -= bt.w; }
      const bHp = (chosen.id === 'shroom' || chosen.id === 'upg') ? 1 : chosen.hp;
      row.push({ ...chosen, hp: bHp, curHp: bHp, alive: true, hasGrass: false });
    }
    return row;
  }
  let curIdx = pickList.findIndex(x => x.id === startPick.id), hp = startPick.hp, maxHp = startPick.hp;
  let px = w / 2, py = startY - R - 4, vx = (Math.random() - 0.5) * 3.0, vy = 1.8;
  let scale = 1, growLevel = 0, growTimer = 0, roundWin = 0, camY = 0, angle = 0;
  let popups = [], shards = [], breaking = false, breakTimer = 0;
  function explode(r0, c0) {
    playPickSound('tnt');
    while (grid.length <= r0 + 5) grid.push(appendWideRow());
    for (let r = Math.max(0, r0 - 2); r <= Math.min(grid.length - 1, r0 + 2); r++) {
      for (let c = Math.max(0, c0 - 2); c <= Math.min(cols - 1, c0 + 2); c++) {
        const dist = Math.hypot(r - r0, c - c0);
        if (dist > 2.45 || (dist > 1.45 && Math.random() > 0.55)) continue;
        const b = grid[r][c];
        if (b && b.alive) {
          b.alive = false;
          if (b.mult > 0) {
            const gain = pickBet * b.mult; roundWin += gain;
            popups.push({ x: c * cellW + cellW / 2, y: startY + r * cellH + cellH / 2, val: '+' + formatMoney(gain), life: 45 });
          }
        }
      }
    }
  }
  function hitBlockAt(x, y, side) {
    const rIdx = Math.floor((y - startY) / cellH), cIdx = Math.floor(x / cellW);
    while (grid.length <= rIdx + 12) grid.push(appendWideRow());
    if (rIdx < 0 || cIdx < 0 || cIdx >= cols) return false;
    const b = grid[rIdx][cIdx];
    if (!b || !b.alive) return false;
    if (b.id === 'shroom' || b.id === 'upg') { b.hp = 1; b.curHp = 1; }
    b.curHp--; hp--;
    const rad = (cellW * 0.38) * scale;
    if (side === 'bottom') { py = startY + rIdx * cellH - rad; vy = -2.1 - Math.random() * 0.7; vx = vx * 0.75 + (Math.random() - 0.5) * 1.6; }
    else if (side === 'top') { py = startY + (rIdx + 1) * cellH + rad; vy = Math.abs(vy) * 0.4; }
    else if (side === 'left') { px = (cIdx + 1) * cellW + rad; vx = Math.abs(vx) * 0.42; }
    else if (side === 'right') { px = cIdx * cellW - rad; vx = -Math.abs(vx) * 0.42; }
    vx = Math.max(-4.2, Math.min(4.2, vx));
    if (b.curHp <= 0) {
      b.alive = false;
      if (b.mult > 0) {
        const gain = pickBet * b.mult; roundWin += gain;
        popups.push({ x: cIdx * cellW + cellW / 2, y: startY + rIdx * cellH + cellH / 2, val: '+' + formatMoney(gain), life: 45 });
        playPickSound('coin');
      } else if (b.id === 'gift') explode(rIdx, cIdx);
      else if (b.id === 'shroom' || b.id === 'upg') playPickSound('upg');
      else playPickSound('break');
      if (b.id === 'shroom') { growLevel = 1; scale = 1.45; growTimer = 180; }
      if (b.id === 'upg') {
        if (curIdx < pickList.length - 1) { curIdx++; maxHp = pickList[curIdx].hp; hp = maxHp; }
        else { hp = Math.min(maxHp, hp + 20); }
      }
    } else playPickSound('hit');
    return true;
  }
  function spawnBreakShards(pickObj) {
    const col = pickObj.color || '#dfe6e9';
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.4, spd = 2.2 + Math.random() * 4.5;
      shards.push({ x: px + (Math.random() - 0.5) * 14, y: py + (Math.random() - 0.5) * 14, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 2.5, sz: 5 + Math.floor(Math.random() * 5), color: i % 3 === 0 ? '#6d4c41' : col });
    }
  }
  const loop = setInterval(async () => {
    if (!breaking) {
      const speed = pickTurbo ? 3 : 1;
      for (let s = 0; s < speed; s++) {
        if (growTimer > 0 && --growTimer === 0) { scale = 1; growLevel = 0; }
        vy = Math.min(9.0, vy + 0.23); vx *= 0.992; px += vx;
        const rad = (cellW * 0.38) * scale;
        if (px < rad) { px = rad; vx = Math.abs(vx) * 0.45; }
        else if (px > w - rad) { px = w - rad; vx = -Math.abs(vx) * 0.45; }
        else if (vx > 0) hitBlockAt(px + rad, py, 'right');
        else if (vx < 0) hitBlockAt(px - rad, py, 'left');
        py += vy; angle += (vx * 0.045) + (vx >= 0 ? 0.05 : -0.05);
        const ceilingY = startY - cellH * 2.2;
        if (py < ceilingY) { py = ceilingY; vy = Math.abs(vy) * 0.4; }
        if (vy > 0) hitBlockAt(px, py + rad, 'bottom');
        else if (vy < 0) hitBlockAt(px, py - rad, 'top');
        camY += (Math.max(0, py - h * 0.42) - camY) * 0.16;
        if (hp <= 0) { breaking = true; breakTimer = 34; popups = []; playPickSound('toolBreak'); spawnBreakShards(pickList[curIdx]); break; }
      }
    } else {
      breakTimer--;
      shards.forEach(sh => { sh.vy += 0.32; sh.x += sh.vx; sh.y += sh.vy; });
      if (breakTimer <= 0) {
        clearInterval(loop); pickRunning = false;
        const sb = document.getElementById('pickSpinBtn'); if (sb) sb.disabled = false;
        roundWin = Number(roundWin.toFixed(2));
        if (roundWin > 0) { st.balance = Number(st.balance) + roundWin; if (roundWin > st.best_win) st.best_win = roundWin; notify(`⛏️ Добыто: +${fmtPrice(roundWin)}!`, 'ok'); }
        else notify('Кирка сломалась! Попробуй ещё.', 'err');
        stEl.innerText = `Итог: +${fmtPrice(roundWin)}`; await syncSave(); return;
      }
    }
    ctx.clearRect(0, 0, w, h); ctx.save(); ctx.translate(0, -camY);
    drawSkyAndScenery(ctx, w, startY); drawDrumBody(ctx, w, startY, { icon: '' }, null, 0);
    const firstVis = Math.max(0, Math.floor((camY - startY) / cellH) - 1), lastVis = Math.min(grid.length - 1, Math.ceil((camY + h - startY) / cellH) + 1);
    const ores = ['coal','iron','copper','gold','lapis','redstone','emerald','diamond'];
    for (let r = firstVis; r <= lastVis; r++) {
      for (let c = 0; c < cols; c++) {
        const b = grid[r][c], bx = c * cellW, by = startY + r * cellH;
        ctx.fillStyle = r <= 9 ? '#3b2416' : '#262930'; ctx.fillRect(bx, by, cellW, cellH);
        ctx.fillStyle = r <= 9 ? '#2d1b10' : '#1d2026'; ctx.fillRect(bx + 6, by + 6, 8, 8); ctx.fillRect(bx + cellW - 16, by + cellH - 16, 10, 10);
        if (!b.alive) continue;
        const oreTex = directOres[b.id];
        const tx = r === 0 ? texGrass : (oreTex && oreTex.complete && oreTex.naturalWidth > 0 ? oreTex : (b.id === 'upg' && texCraftTile ? texCraftTile : ((b.id === 'rock' || ores.includes(b.id)) ? texStone : (b.id === 'dirt' ? texDirt : null))));
        if (tx && tx.complete && tx.naturalWidth > 0) ctx.drawImage(tx, bx, by, cellW, cellH);
        else { ctx.fillStyle = b.color; ctx.fillRect(bx, by, cellW, cellH); }
        ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.strokeRect(bx, by, cellW, cellH);
        if (b.icon && !ores.includes(b.id)) { ctx.font = `${Math.round(cellW * 0.45)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(b.icon, bx + cellW / 2, by + cellH * 0.66); }
        if (b.curHp < b.hp) {
          const stage = Math.min(7, Math.floor((1 - b.curHp / b.hp) * 8)), pxW = cellW / 16, pxH = cellH / 16;
          const crackMap = ['7,7|8,8','6,6|9,7|7,9','5,5|6,7|9,6|10,8|8,10','4,4|5,6|10,5|11,7|6,10|9,11','3,3|4,5|7,4|11,4|12,6|5,11|10,12','2,3|3,6|6,2|12,3|13,5|4,12|8,13|11,11','2,2|5,3|9,2|13,4|13,9|3,13|7,14|12,13','1,2|4,1|11,1|14,3|14,8|2,14|6,14|13,14|8,6|7,11'];
          ctx.fillStyle = 'rgba(15, 15, 15, 0.72)';
          for (let s = 0; s <= stage; s++) crackMap[s].split('|').forEach(pair => { const [gx, gy] = pair.split(',').map(Number); ctx.fillRect(Math.floor(bx + gx * pxW), Math.floor(by + gy * pxH), Math.ceil(pxW), Math.ceil(pxH)); });
        }
      }
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i]; p.y -= 0.75; p.life--; ctx.save(); ctx.globalAlpha = Math.min(1, p.life / 15);
      ctx.font = '900 14px monospace, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(p.val, p.x, p.y); ctx.fillStyle = '#ffffff'; ctx.fillText(p.val, p.x, p.y); ctx.restore();
      if (p.life <= 0) popups.splice(i, 1);
    }
    if (!breaking) {
      ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
      const sz = Math.round(cellW * 1.15 * scale), curPick = pickList[curIdx], img = pickImages[curPick.id];
      if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
      else { ctx.font = `${sz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(curPick.icon, 0, 0); }
      ctx.restore();
    } else shards.forEach(sh => { ctx.fillStyle = sh.color; ctx.fillRect(sh.x, sh.y, sh.sz, sh.sz); });
    ctx.restore();
    stEl.innerText = breaking ? `💥 Кирка сломалась! | +${fmtPrice(roundWin)}` : `${pickList[curIdx].name} (${hp}/${maxHp} HP) | +${fmtPrice(roundWin)}`;
  }, 16);
};
(function initLiveOnlineAndPlayerSync() {
  const sessKey = 'luden_sess_' + (localStorage.getItem('luden_sid') || (() => {
    const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('luden_sid', id);
    return id;
  })());

  async function ensurePlayerInDb() {
    try {
      const uid = Number((typeof currentUser !== 'undefined' && currentUser?.id) ? currentUser.id : (st?.id || st?.tg_id || 0));
      if (!uid || typeof sbReq !== 'function') return;
      const rows = await sbReq(`players?id=eq.${uid}`);
      if (!rows || !rows.length) {
        const uname = st?.username || currentUser?.username || ('Player_' + String(uid).slice(-4));
        const fname = st?.first_name || currentUser?.first_name || uname;
        await sbReq('players', 'POST', {
          id: uid,
          username: uname,
          first_name: fname,
          balance: Number(st?.balance ?? 50),
          turnover: Number(st?.turnover ?? 0),
          best_win: Number(st?.best_win ?? 0),
          cases_opened: Number(st?.cases_opened ?? 0),
          shields: Number(st?.shields ?? 0),
          coupons: Number(st?.coupons ?? 0),
          welder_parts: Number(st?.welder_parts ?? 0),
          ref_earned: Number(st?.ref_earned ?? 0)
        });
      }
    } catch (e) {}
  }

  async function pingOnline() {
    try {
      if (typeof sbReq !== 'function') return;
      const uid = Number((typeof currentUser !== 'undefined' && currentUser?.id) ? currentUser.id : (st?.id || st?.tg_id || 0)) || null;
      await sbReq('online_sessions?on_conflict=session_id', 'POST', {
        session_id: sessKey,
        tg_id: uid,
        updated_at: new Date().toISOString()
      });
      const cutoff = new Date(Date.now() - 90000).toISOString();
      const active = await sbReq(`online_sessions?updated_at=gte.${encodeURIComponent(cutoff)}&select=session_id`);
      const cnt = Math.max(1, Array.isArray(active) ? active.length : 1);
      document.querySelectorAll('*').forEach(el => {
        if (el.children.length === 0 && /^\d+\s+онлайн$/i.test(el.textContent.trim())) {
          el.textContent = `${cnt} онлайн`;
        }
      });
    } catch (e) {}
  }

  setTimeout(() => { ensurePlayerInDb(); pingOnline(); }, 1200);
  setInterval(pingOnline, 15000);
})();
(function fixGlobalSyncAndTop() {
  function resolveStableUser() {
    const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user;
    if (tgUser && tgUser.id) {
      return {
        id: Number(tgUser.id),
        username: tgUser.username || tgUser.first_name || ('User_' + String(tgUser.id).slice(-4)),
        first_name: tgUser.first_name || tgUser.username || 'Игрок'
      };
    }
    let gid = localStorage.getItem('luden_guest_uid');
    if (!gid) {
      gid = String(Math.floor(8000000000 + Math.random() * 1900000000));
      localStorage.setItem('luden_guest_uid', gid);
    }
    return {
      id: Number(gid),
      username: 'Guest_' + gid.slice(-4),
      first_name: 'Гость ' + gid.slice(-4)
    };
  }

  const u = resolveStableUser();
  if (typeof st === 'object' && st) {
    st.id = u.id;
    if (!st.username || st.username === 'Игрок') st.username = u.username;
    if (!st.first_name) st.first_name = u.first_name;
  }

  window.syncSave = async function() {
    try {
      const uid = Number(st?.id || u.id);
      if (!uid) return;
      st.id = uid;
      try { localStorage.setItem('luden_st_' + uid, JSON.stringify(st)); } catch (e) {}
      if (typeof ui === 'function') ui();

      const payload = {
        id: uid,
        username: st.username || u.username,
        first_name: st.first_name || u.first_name,
        balance: Number(Number(st.balance || 0).toFixed(2)),
        turnover: Number(Number(st.turnover || 0).toFixed(2)),
        best_win: Number(Number(st.best_win || 0).toFixed(2)),
        cases_opened: Number(st.cases_opened || 0),
        shields: Number(st.shields || 0),
        coupons: Number(st.coupons || 0),
        welder_parts: Number(st.welder_parts || 0),
        ref_earned: Number(Number(st.ref_earned || 0).toFixed(2))
      };

      await fetch(`${SB_URL}/rest/v1/players?on_conflict=id`, {
        method: 'POST',
        headers: {
          'apikey': SB_KEY,
          'Authorization': 'Bearer ' + SB_KEY,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates,return=representation'
        },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      console.error('syncSave err:', e);
    }
  };
  async function loadFromDbOnBoot() {
    try {
      const uid = Number(st?.id || u.id);
      const res = await fetch(`${SB_URL}/rest/v1/players?id=eq.${uid}`, {
        headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY }
      });
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const dbRow = rows[0];
        Object.assign(st, dbRow);
        st.id = uid;
        if (typeof ui === 'function') ui();
      } else {
        await window.syncSave();
      }
    } catch (e) {}
  }

  async function refreshTopLeaderboard() {
    try {
      const res = await fetch(`${SB_URL}/rest/v1/players?order=turnover.desc&limit=20`, {
        headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY }
      });
      const list = await res.json();
      if (!Array.isArray(list)) return;
      const box = document.getElementById('topList') || document.getElementById('leaderList') || document.querySelector('#t-top .list, #t-top');
      if (box && box.id !== 't-top') {
        box.innerHTML = list.map((p, i) => `
          <div class="stat-row" style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:var(--card);border:1px solid var(--brd);border-radius:12px;margin-bottom:8px;">
            <div><b>#${i + 1} ${p.username || p.first_name || ('ID' + p.id)}</b><div style="font-size:11px;color:var(--hint);">Оборот: ${fmtPrice(p.turnover || 0)}</div></div>
            <b style="color:var(--gold);">${fmtPrice(p.balance || 0)}</b>
          </div>`).join('');
      }
    } catch (e) {}
  }

  setTimeout(loadFromDbOnBoot, 600);
  setInterval(() => {
    if (document.getElementById('t-top')?.classList.contains('on')) refreshTopLeaderboard();
  }, 3000);
})();
const _prevSelG = selG;
selG = function(id, n, o, u) {
  if (!u) { notify(`🔒 Игра «${n}» закрыта! (${o})`, 'err'); return; }
  if (id === 'road') { openRoadGame(); return; }
  return _prevSelG(id, n, o, u);
};
