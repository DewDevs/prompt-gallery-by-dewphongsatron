/**
 * ─────────────────────────────────────────────────────────────────
 *  Thai Prompt Gallery — app.js
 *  นำเข้า API module จาก api/google.js
 *  ใช้ ES Modules (type="module" ใน HTML)
 * ─────────────────────────────────────────────────────────────────
 */

import {
  initGoogleAPI, signIn, signOut,
  isSignedIn, isReady,
  appendPrompt, fetchAllPrompts,
  saveBackupToDrive
} from '../api/google.js';

// ─────────────────────────────────────────────────────────────────
//  DATA
// ─────────────────────────────────────────────────────────────────

const SIZES = [
  { id:'sq',    label:'1:1 สแควร์',   suffix:'square 1:1 ratio, --ar 1:1' },
  { id:'port',  label:'4:5 โพสต์',    suffix:'portrait 4:5 ratio, --ar 4:5' },
  { id:'land',  label:'16:9 แนวนอน',  suffix:'landscape 16:9 widescreen, --ar 16:9' },
  { id:'story', label:'9:16 สตอรี่',  suffix:'vertical story format 9:16, --ar 9:16' },
];

// Built-in categories (ข้อมูลเดิม)
const CATS = [
  { id:'beauty', label:'🌸 ความงาม & แฟชั่น',    short:'ความงาม',  bg:'linear-gradient(135deg,#f8b4c8,#e84393,#c0392b)', pop:'🔥 ฮิตมาก', popBg:'#FAECE7', popTx:'#712B13' },
  { id:'food',   label:'🍜 อาหารไทย & ร้านค้า',   short:'อาหาร',   bg:'linear-gradient(135deg,#f39c12,#e17055,#c0392b)', pop:'🔥 ฮิตมาก', popBg:'#FAEEDA', popTx:'#633806' },
  { id:'travel', label:'🏖️ ท่องเที่ยวไทย',        short:'ท่องเที่ยว',bg:'linear-gradient(135deg,#74b9ff,#0984e3,#1abc9c)', pop:'⭐ นิยม',   popBg:'#E6F1FB', popTx:'#0C447C' },
  { id:'anime',  label:'✨ อนิเมะ & แฟนอาร์ต',    short:'อนิเมะ',  bg:'linear-gradient(135deg,#a29bfe,#6c5ce7,#fd79a8)', pop:'🔥 ฮิตมาก', popBg:'#EEEDFE', popTx:'#3C3489' },
  { id:'home',   label:'🏡 บ้าน & ตกแต่งภายใน',   short:'บ้าน',    bg:'linear-gradient(135deg,#55efc4,#00b894,#0984e3)', pop:'⭐ นิยม',   popBg:'#E1F5EE', popTx:'#085041' },
  { id:'product',label:'🧸 สินค้า & โฆษณา',       short:'สินค้า',  bg:'linear-gradient(135deg,#fdcb6e,#e17055,#8e44ad)', pop:'🔥 ฮิตมาก', popBg:'#FAEEDA', popTx:'#633806' },
  { id:'cute',   label:'👶 น่ารัก & คาวาอี้',      short:'น่ารัก',  bg:'linear-gradient(135deg,#ffeaa7,#fd79a8,#a29bfe)', pop:'⭐ นิยม',   popBg:'#EAF3DE', popTx:'#27500A' },
  { id:'mystic', label:'🌙 จักรวาล & ไสยศาสตร์',  short:'ไสยศาสตร์',bg:'linear-gradient(135deg,#2d3436,#6c5ce7,#a29bfe)', pop:'📈 กำลังมา', popBg:'#EEEDFE', popTx:'#3C3489' },
  { id:'culture',label:'🎨 วัฒนธรรมไทย',          short:'วัฒนธรรม',bg:'linear-gradient(135deg,#f39c12,#d35400,#c0392b)', pop:'📈 กำลังมา', popBg:'#FAECE7', popTx:'#712B13' },
  { id:'health', label:'💪 สุขภาพ & ฟิตเนส',      short:'สุขภาพ',  bg:'linear-gradient(135deg,#1abc9c,#27ae60,#2ecc71)', pop:'⭐ นิยม',   popBg:'#E1F5EE', popTx:'#085041' },
  { id:'tech',   label:'🤖 เทคโนโลยี & ไซไฟ',     short:'เทคโนโลยี',bg:'linear-gradient(135deg,#2d3436,#0984e3,#00cec9)', pop:'📈 กำลังมา', popBg:'#E6F1FB', popTx:'#0C447C' },
  { id:'nature', label:'🌿 ธรรมชาติ & วิถีชีวิต',  short:'ธรรมชาติ',bg:'linear-gradient(135deg,#27ae60,#1e8449,#145a32)', pop:'⭐ นิยม',   popBg:'#EAF3DE', popTx:'#27500A' },
];

// Built-in prompts (imported from data file)
// NOTE: ข้อมูล prompt จะโหลดจาก js/data.js แยกต่างหาก
// และจะ merge กับ prompt ที่ user เพิ่มจาก Google Sheets

// ─────────────────────────────────────────────────────────────────
//  STATE
// ─────────────────────────────────────────────────────────────────

let activeCat    = 'all';
let searchQ      = '';
const selSize    = {};
window._bases    = {};

// User-added prompts (from Google Sheets)
let userPrompts  = [];

// ─────────────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────────────

function getCatInfo(catId) {
  return CATS.find(c => c.id === catId) || {
    label:'📁 อื่นๆ', short:'อื่นๆ',
    bg:'linear-gradient(135deg,#636e72,#2d3436)',
    pop:'⭐ นิยม', popBg:'#EEE', popTx:'#444',
  };
}

/** Merge built-in + user prompts */
function getAllPrompts() {
  const builtIn = window.BUILT_IN_PROMPTS || [];
  return [...builtIn, ...userPrompts];
}

function getFiltered() {
  let arr = getAllPrompts();
  if (activeCat !== 'all') arr = arr.filter(p => p.catId === activeCat);
  if (searchQ) arr = arr.filter(p =>
    p.name.toLowerCase().includes(searchQ) ||
    p.short.toLowerCase().includes(searchQ) ||
    (p.catLabel||'').toLowerCase().includes(searchQ) ||
    (p.tags||[]).some(t => t.toLowerCase().includes(searchQ))
  );
  return arr;
}

function buildPrompt(base, sizeId) {
  const sz = SIZES.find(s => s.id === sizeId) || SIZES[0];
  return base + ', ' + sz.suffix;
}

// ─────────────────────────────────────────────────────────────────
//  RENDER
// ─────────────────────────────────────────────────────────────────

function renderTabs() {
  const el = document.getElementById('tabs');
  const activeCats = ['all', ...new Set(getAllPrompts().map(p => p.catId))];
  const tabList = CATS.filter(c => activeCats.includes(c.id));

  el.innerHTML = `<button class="tab${activeCat==='all'?' on':''}" data-cat="all">ทั้งหมด</button>`;
  tabList.forEach(c => {
    el.innerHTML += `<button class="tab${activeCat===c.id?' on':''}" data-cat="${c.id}">${c.label}</button>`;
  });

  el.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => { activeCat = btn.dataset.cat; render(); });
  });
}

function renderGrid() {
  const arr = getFiltered();
  document.getElementById('sShown').textContent = arr.length;
  document.getElementById('sTotal').textContent = getAllPrompts().length;

  const catInfo = CATS.find(c => c.id === activeCat);
  document.getElementById('secLbl').textContent =
    activeCat === 'all' ? 'ทั้งหมด' : (catInfo ? catInfo.label : activeCat);

  const grid = document.getElementById('grid');
  if (!arr.length) {
    grid.innerHTML = '<div class="empty">ไม่พบ prompt ที่ตรงกับการค้นหา</div>';
    return;
  }

  grid.innerHTML = '';
  arr.forEach((p, i) => {
    const key  = `${p.catId}_${i}`;
    const cat  = getCatInfo(p.catId);
    if (!selSize[key]) selSize[key] = 'sq';
    const sId  = selSize[key];
    const fullP= buildPrompt(p.base, sId);
    const tipLines = (p.tip||'').split('\n');
    const views = (+(p.views||0) + Math.floor(Math.random()*5)).toLocaleString();
    const isUser = !!p._userAdded;

    window._bases[key] = p.base;

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="thumb" style="background:${cat.bg}">
        <div class="thumb-icon">${(cat.label||'').split(' ')[0]||'🖼️'}</div>
        <div class="thumb-meta">
          <span class="view-badge">👁 ${views}</span>
          ${isUser ? '<span class="user-badge">✏️ ของฉัน</span>' : ''}
        </div>
      </div>
      <div class="body">
        <div class="card-top">
          <div class="card-name">${p.name}</div>
          <span class="pop" style="background:${cat.popBg};color:${cat.popTx}">${cat.pop}</span>
        </div>
        <div class="card-short">${p.short}</div>
        ${p.tip ? `
        <div class="tip-box">
          <div class="tip-label">💡 คำแนะนำการใช้งาน</div>
          ${tipLines.map(l => `<div>${l}</div>`).join('')}
        </div>` : ''}
        <div class="size-row">
          <span class="size-lbl">ขนาด:</span>
          ${SIZES.map(s => `<button class="size-btn${sId===s.id?' sel':''}" data-key="${key}" data-size="${s.id}">${s.label}</button>`).join('')}
        </div>
        <div class="divider"></div>
        <div class="full-block" id="fp-${key}">${fullP}</div>
        <div class="actions">
          <button class="exp-btn" data-key="${key}">ดู prompt</button>
          <button class="copy-btn" id="cp-${key}" data-key="${key}">คัดลอก prompt ↗</button>
        </div>
      </div>
    `;

    // Wire events
    card.querySelectorAll('.size-btn').forEach(btn => {
      btn.addEventListener('click', () => setSize(btn.dataset.key, btn.dataset.size, btn));
    });
    card.querySelector('.exp-btn').addEventListener('click', (e) => toggleFull(e.target.dataset.key));
    card.querySelector('.copy-btn').addEventListener('click', (e) => doCopy(e.target.dataset.key));

    grid.appendChild(card);
  });
}

function setSize(key, sId, btn) {
  selSize[key] = sId;
  btn.closest('.size-row').querySelectorAll('.size-btn').forEach(b => b.classList.remove('sel'));
  btn.classList.add('sel');
  const fp = document.getElementById('fp-' + key);
  if (fp) fp.textContent = buildPrompt(window._bases[key]||'', sId);
}

function toggleFull(key) {
  const fp  = document.getElementById('fp-' + key);
  fp.classList.toggle('open');
  const btn = fp.closest('.body').querySelector('.exp-btn');
  btn.textContent = fp.classList.contains('open') ? 'ซ่อน prompt' : 'ดู prompt';
}

function doCopy(key) {
  const sId  = selSize[key] || 'sq';
  const text = buildPrompt(window._bases[key]||'', sId);
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.getElementById('cp-' + key);
    btn.textContent = 'คัดลอกแล้ว ✓';
    btn.classList.add('ok');
    setTimeout(() => { btn.textContent = 'คัดลอก prompt ↗'; btn.classList.remove('ok'); }, 1800);
  });
}

export function render() {
  renderTabs();
  renderGrid();
}

// ─────────────────────────────────────────────────────────────────
//  TOAST
// ─────────────────────────────────────────────────────────────────

export function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className   = 'show ' + type;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.className = ''; }, 3200);
}

// ─────────────────────────────────────────────────────────────────
//  MODAL — Add Prompt
// ─────────────────────────────────────────────────────────────────

let _tagList = [];

export function openAddModal() {
  _tagList = [];
  document.getElementById('addModal').classList.add('open');
  renderTagPills();
}

export function closeAddModal() {
  document.getElementById('addModal').classList.remove('open');
  document.getElementById('addForm').reset();
  _tagList = [];
  renderTagPills();
}

function renderTagPills() {
  const wrap = document.getElementById('tagWrap');
  const input= document.getElementById('tagInput');
  // Remove existing pills
  wrap.querySelectorAll('.tag-pill').forEach(el => el.remove());
  _tagList.forEach((tag, idx) => {
    const pill = document.createElement('span');
    pill.className = 'tag-pill';
    pill.innerHTML = `${tag}<button class="tag-pill-remove" data-idx="${idx}">×</button>`;
    pill.querySelector('.tag-pill-remove').addEventListener('click', () => {
      _tagList.splice(idx, 1);
      renderTagPills();
    });
    wrap.insertBefore(pill, input);
  });
}

function initTagInput() {
  const input = document.getElementById('tagInput');
  input.addEventListener('keydown', (e) => {
    if ((e.key === ',' || e.key === 'Enter') && input.value.trim()) {
      e.preventDefault();
      const tag = input.value.trim().replace(/,$/, '');
      if (tag && !_tagList.includes(tag)) { _tagList.push(tag); renderTagPills(); }
      input.value = '';
    }
    if (e.key === 'Backspace' && !input.value && _tagList.length) {
      _tagList.pop(); renderTagPills();
    }
  });
  document.getElementById('tagWrap').addEventListener('click', () => input.focus());
}

// Size checkboxes in modal
function initSizeChecks() {
  document.querySelectorAll('.size-check').forEach(label => {
    const cb = label.querySelector('input');
    cb.addEventListener('change', () => {
      label.classList.toggle('checked', cb.checked);
    });
  });
}

function getSelectedSizes() {
  return Array.from(document.querySelectorAll('.size-check input:checked')).map(cb => cb.value);
}

// ─────────────────────────────────────────────────────────────────
//  SUBMIT NEW PROMPT
// ─────────────────────────────────────────────────────────────────

async function handleSubmit(e) {
  e.preventDefault();

  const btn   = document.getElementById('submitBtn');
  const spinner = document.getElementById('submitSpinner');
  btn.disabled  = true;
  spinner.style.display = 'inline-block';

  const catId = document.getElementById('fCategory').value;
  const sizes = getSelectedSizes();
  if (sizes.length === 0) { showToast('กรุณาเลือกขนาดอย่างน้อย 1 ขนาด', 'error'); btn.disabled=false; spinner.style.display='none'; return; }

  const catInfo = getCatInfo(catId);

  const newPrompt = {
    id:       'u_' + Date.now().toString(36),
    catId,
    catLabel: catInfo.label,
    catShort: catInfo.short,
    name:     document.getElementById('fName').value.trim(),
    short:    document.getElementById('fShort').value.trim(),
    base:     document.getElementById('fBase').value.trim(),
    tip:      document.getElementById('fTip').value.trim(),
    tags:     _tagList,
    sizes,
    views:    0,
    pop:      catInfo.pop,
    popBg:    catInfo.popBg,
    popTx:    catInfo.popTx,
    bg:       catInfo.bg,
    _userAdded: true,
  };

  // Add to local list immediately for instant feedback
  userPrompts.push(newPrompt);
  render();
  closeAddModal();
  showToast('เพิ่ม prompt เรียบร้อย!', 'success');

  // Then sync to Google Sheets (non-blocking)
  if (isSignedIn()) {
    try {
      await appendPrompt(newPrompt);
      updateSyncBadge(true);
      showToast('บันทึกลง Google Sheets แล้ว ✓', 'success');
    } catch (err) {
      console.warn('Sheets sync failed:', err.message);
      showToast('เพิ่มในเครื่องแล้ว (Sheets: ' + err.message + ')', 'error');
    }
  } else {
    showToast('💡 เชื่อม Google เพื่อบันทึกถาวร', '');
  }

  btn.disabled  = false;
  spinner.style.display = 'none';
}

// ─────────────────────────────────────────────────────────────────
//  GOOGLE AUTH UI
// ─────────────────────────────────────────────────────────────────

function updateSyncBadge(synced) {
  const badge = document.getElementById('syncBadge');
  if (!badge) return;
  badge.className = 'sync-status ' + (synced ? 'synced' : 'offline');
  badge.textContent = synced ? '☁ ซิงค์แล้ว' : '○ ออฟไลน์';
}

async function handleGoogleAuth() {
  const btn = document.getElementById('googleAuthBtn');
  if (isSignedIn()) {
    signOut();
    btn.textContent = '🔗 เชื่อม Google';
    updateSyncBadge(false);
    showToast('ออกจากระบบ Google แล้ว');
    return;
  }
  try {
    btn.textContent = 'กำลังเชื่อม...';
    btn.disabled    = true;
    await signIn();
    btn.textContent = '✓ Google';
    btn.disabled    = false;
    updateSyncBadge(true);
    showToast('เชื่อม Google สำเร็จ!', 'success');

    // Load user's saved prompts from Sheets
    await loadUserPromptsFromSheets();
  } catch (err) {
    btn.textContent = '🔗 เชื่อม Google';
    btn.disabled    = false;
    showToast('ไม่สามารถเชื่อม Google: ' + err.message, 'error');
  }
}

async function loadUserPromptsFromSheets() {
  try {
    const sheetPrompts = await fetchAllPrompts();
    if (sheetPrompts.length) {
      const mapped = sheetPrompts.map(p => {
        const cat = getCatInfo(p.category);
        return {
          ...p,
          catId:    p.category,
          catLabel: cat.label,
          catShort: cat.short,
          bg:       cat.bg,
          pop:      cat.pop||'⭐ นิยม',
          popBg:    cat.popBg,
          popTx:    cat.popTx,
          _userAdded: true,
        };
      });
      userPrompts = mapped;
      render();
      showToast(`โหลด ${mapped.length} prompts จาก Sheets แล้ว`, 'success');
    }
  } catch (err) {
    console.warn('loadUserPrompts:', err.message);
  }
}

async function handleBackup() {
  if (!isSignedIn()) { showToast('กรุณาเชื่อม Google ก่อน', 'error'); return; }
  try {
    showToast('กำลังบันทึก backup...');
    await saveBackupToDrive(getAllPrompts());
    showToast('บันทึก backup ใน Drive แล้ว ✓', 'success');
  } catch (err) {
    showToast('Backup ล้มเหลว: ' + err.message, 'error');
  }
}

// ─────────────────────────────────────────────────────────────────
//  LIVE STATS
// ─────────────────────────────────────────────────────────────────

function jitter(base, pct) { return base + Math.floor((Math.random()-.5)*base*pct); }
function startLiveStats() {
  setInterval(() => {
    document.getElementById('onlineCount').textContent = jitter(247,.08) + ' คนออนไลน์อยู่';
    document.getElementById('totalViews').textContent  = 'ดูทั้งหมดวันนี้ ' + jitter(12438,.005).toLocaleString() + ' ครั้ง';
    document.getElementById('totalCopies').textContent = 'คัดลอกแล้ว ' + jitter(3821,.003).toLocaleString() + ' ครั้ง';
  }, 4000);
}

// ─────────────────────────────────────────────────────────────────
//  INIT
// ─────────────────────────────────────────────────────────────────

export async function init() {
  // Search
  document.getElementById('srch').addEventListener('input', e => {
    searchQ = e.target.value.toLowerCase().trim();
    renderGrid();
  });

  // Add button
  document.getElementById('btnAdd').addEventListener('click', openAddModal);

  // Modal close
  document.getElementById('modalClose').addEventListener('click', closeAddModal);
  document.getElementById('btnCancel').addEventListener('click', closeAddModal);
  document.getElementById('addModal').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeAddModal();
  });

  // Form submit
  document.getElementById('addForm').addEventListener('submit', handleSubmit);

  // Google auth button
  const gauthBtn = document.getElementById('googleAuthBtn');
  if (gauthBtn) gauthBtn.addEventListener('click', handleGoogleAuth);

  // Backup button
  const backupBtn = document.getElementById('backupBtn');
  if (backupBtn) backupBtn.addEventListener('click', handleBackup);

  // Tag input & size checks
  initTagInput();
  initSizeChecks();

  // Initial render
  render();
  startLiveStats();

  // Init Google API (non-blocking — don't block page load)
  try {
    await initGoogleAPI();
    updateSyncBadge(isSignedIn());
    if (isSignedIn()) await loadUserPromptsFromSheets();
  } catch (err) {
    console.warn('Google API init failed:', err.message);
  }
}
