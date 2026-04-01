/**
 * ─────────────────────────────────────────────────────────────────
 *  Thai Prompt Gallery — Google Sheets & Drive API Module
 *  File: api/google.js
 *
 *  วิธีตั้งค่า:
 *  1. ไปที่ https://console.cloud.google.com
 *  2. สร้างโปรเจกต์ใหม่ (หรือใช้โปรเจกต์เดิม)
 *  3. เปิดใช้งาน: Google Sheets API + Google Drive API
 *  4. สร้าง OAuth 2.0 Client ID (Web Application)
 *     - Authorized JavaScript origins: ใส่ URL เว็บคุณ (เช่น http://localhost:3000)
 *     - Authorized redirect URIs: ใส่ URL เว็บคุณ
 *  5. คัดลอก Client ID ใส่ใน CONFIG.CLIENT_ID ด้านล่าง
 *  6. สร้าง Google Sheet ใหม่ → คัดลอก Sheet ID จาก URL
 *     (URL รูปแบบ: docs.google.com/spreadsheets/d/{SHEET_ID}/edit)
 *     ใส่ ID ใน CONFIG.SHEET_ID
 *  7. สร้าง Google Drive Folder → คัดลอก Folder ID จาก URL
 *     ใส่ ID ใน CONFIG.DRIVE_FOLDER_ID
 * ─────────────────────────────────────────────────────────────────
 */

const CONFIG = {
  CLIENT_ID:       'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com',
  API_KEY:         'YOUR_GOOGLE_API_KEY',          // สร้างจาก Console → API Keys
  SHEET_ID:        'YOUR_GOOGLE_SHEET_ID',
  SHEET_NAME:      'Prompts',                       // ชื่อ sheet tab
  DRIVE_FOLDER_ID: 'YOUR_GOOGLE_DRIVE_FOLDER_ID',
  SCOPES:          'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file',
};

// ─── SHEET COLUMNS ────────────────────────────────────────────────
// Row 1 = header; data starts row 2
// A: id, B: category, C: name, D: short, E: prompt_base,
// F: tip, G: tags (comma-sep), H: sizes (comma-sep), I: views,
// J: pop_label, K: created_at, L: created_by
const HEADER_ROW = [
  'id','category','name','short','prompt_base',
  'tip','tags','sizes','views','pop_label',
  'created_at','created_by',
];

// ─────────────────────────────────────────────────────────────────
let _tokenClient   = null;
let _gapiInited    = false;
let _gisInited     = false;
let _isSignedIn    = false;

/** Load gapi + GIS scripts and init */
export async function initGoogleAPI() {
  await _loadScript('https://apis.google.com/js/api.js');
  await _loadScript('https://accounts.google.com/gsi/client');

  await new Promise((resolve) => {
    window.gapi.load('client', async () => {
      await window.gapi.client.init({
        apiKey: CONFIG.API_KEY,
        discoveryDocs: [
          'https://sheets.googleapis.com/$discovery/rest?version=v4',
          'https://www.googleapis.com/discovery/v1/apis/drive/v3/rest',
        ],
      });
      _gapiInited = true;
      resolve();
    });
  });

  _tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: CONFIG.CLIENT_ID,
    scope:     CONFIG.SCOPES,
    callback:  '', // set per-request
  });
  _gisInited = true;

  // Check if already have a valid token in session
  const savedToken = sessionStorage.getItem('gapi_token');
  if (savedToken) {
    window.gapi.client.setToken(JSON.parse(savedToken));
    _isSignedIn = true;
  }
}

/** Trigger Google sign-in / request access token */
export function signIn() {
  return new Promise((resolve, reject) => {
    _tokenClient.callback = async (resp) => {
      if (resp.error) { reject(new Error(resp.error)); return; }
      sessionStorage.setItem('gapi_token', JSON.stringify(window.gapi.client.getToken()));
      _isSignedIn = true;
      // Ensure header row exists
      await _ensureHeaderRow();
      resolve(true);
    };

    if (window.gapi.client.getToken() === null) {
      _tokenClient.requestAccessToken({ prompt: 'consent' });
    } else {
      _tokenClient.requestAccessToken({ prompt: '' });
    }
  });
}

export function signOut() {
  const token = window.gapi.client.getToken();
  if (token !== null) {
    window.google.accounts.oauth2.revoke(token.access_token);
    window.gapi.client.setToken('');
    sessionStorage.removeItem('gapi_token');
  }
  _isSignedIn = false;
}

export function isSignedIn() { return _isSignedIn; }
export function isReady()    { return _gapiInited && _gisInited; }

// ─────────────────────────────────────────────────────────────────
//  SHEETS  CRUD
// ─────────────────────────────────────────────────────────────────

/**
 * Append a new prompt row to Google Sheet
 * @param {Object} prompt  - prompt object from the form
 * @returns {Object}       - appended row data
 */
export async function appendPrompt(prompt) {
  _requireAuth();

  const row = [
    prompt.id          || _genId(),
    prompt.category,
    prompt.name,
    prompt.short,
    prompt.base,
    prompt.tip         || '',
    Array.isArray(prompt.tags)  ? prompt.tags.join(', ')  : prompt.tags  || '',
    Array.isArray(prompt.sizes) ? prompt.sizes.join(', ') : prompt.sizes || 'sq,port,land,story',
    prompt.views       || 0,
    prompt.pop         || '⭐ นิยม',
    new Date().toISOString(),
    prompt.createdBy   || 'user',
  ];

  const response = await window.gapi.client.sheets.spreadsheets.values.append({
    spreadsheetId:     CONFIG.SHEET_ID,
    range:             `${CONFIG.SHEET_NAME}!A:L`,
    valueInputOption:  'USER_ENTERED',
    insertDataOption:  'INSERT_ROWS',
    resource: { values: [row] },
  });

  return { success: true, data: response.result, row };
}

/**
 * Read all prompts from Google Sheet
 * @returns {Array} array of prompt objects
 */
export async function fetchAllPrompts() {
  _requireAuth();

  const response = await window.gapi.client.sheets.spreadsheets.values.get({
    spreadsheetId: CONFIG.SHEET_ID,
    range:         `${CONFIG.SHEET_NAME}!A2:L`,
  });

  const rows = response.result.values || [];
  return rows.map(_rowToPrompt);
}

/**
 * Update a prompt row by id
 * @param {string} id     - prompt id
 * @param {Object} updates - fields to update
 */
export async function updatePrompt(id, updates) {
  _requireAuth();

  // Find row number
  const rowNum = await _findRowById(id);
  if (!rowNum) throw new Error(`ไม่พบ prompt id: ${id}`);

  const current = await _getRow(rowNum);
  const merged  = { ..._rowToPrompt(current), ...updates };

  const updatedRow = [
    merged.id, merged.category, merged.name, merged.short, merged.base,
    merged.tip,
    Array.isArray(merged.tags)  ? merged.tags.join(', ')  : merged.tags,
    Array.isArray(merged.sizes) ? merged.sizes.join(', ') : merged.sizes,
    merged.views, merged.pop, merged.created_at,
    merged.created_by,
  ];

  await window.gapi.client.sheets.spreadsheets.values.update({
    spreadsheetId:    CONFIG.SHEET_ID,
    range:            `${CONFIG.SHEET_NAME}!A${rowNum}:L${rowNum}`,
    valueInputOption: 'USER_ENTERED',
    resource: { values: [updatedRow] },
  });

  return { success: true };
}

/**
 * Delete a prompt row by id (clears the row)
 * @param {string} id
 */
export async function deletePrompt(id) {
  _requireAuth();

  const rowNum = await _findRowById(id);
  if (!rowNum) throw new Error(`ไม่พบ prompt id: ${id}`);

  // Get row index for batchUpdate delete
  const sheetMeta = await window.gapi.client.sheets.spreadsheets.get({
    spreadsheetId: CONFIG.SHEET_ID,
  });
  const sheet = sheetMeta.result.sheets.find(s => s.properties.title === CONFIG.SHEET_NAME);
  const sheetId = sheet?.properties?.sheetId ?? 0;

  await window.gapi.client.sheets.spreadsheets.batchUpdate({
    spreadsheetId: CONFIG.SHEET_ID,
    resource: {
      requests: [{
        deleteDimension: {
          range: {
            sheetId:    sheetId,
            dimension:  'ROWS',
            startIndex: rowNum - 1,
            endIndex:   rowNum,
          },
        },
      }],
    },
  });

  return { success: true };
}

// ─────────────────────────────────────────────────────────────────
//  DRIVE  —  Save backup JSON
// ─────────────────────────────────────────────────────────────────

/**
 * Save a JSON snapshot of all prompts to Google Drive
 * @param {Array} prompts - array of prompt objects
 * @returns {Object} Drive file metadata
 */
export async function saveBackupToDrive(prompts) {
  _requireAuth();

  const content   = JSON.stringify({ exported_at: new Date().toISOString(), prompts }, null, 2);
  const filename  = `prompt-gallery-backup-${_dateStr()}.json`;
  const blob      = new Blob([content], { type: 'application/json' });
  const base64    = await _blobToBase64(blob);

  const metadata = {
    name:    filename,
    mimeType:'application/json',
    parents: [CONFIG.DRIVE_FOLDER_ID],
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob);

  const token   = window.gapi.client.getToken();
  const response= await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method:  'POST',
      headers: { Authorization: `Bearer ${token.access_token}` },
      body:    form,
    }
  );

  if (!response.ok) throw new Error('Drive upload failed: ' + response.statusText);
  const file = await response.json();
  return { success: true, file };
}

/**
 * Upload a thumbnail image to Google Drive
 * @param {File} imageFile  - image File object
 * @param {string} promptId - used in filename
 */
export async function uploadImageToDrive(imageFile, promptId) {
  _requireAuth();

  const filename = `thumb-${promptId}-${Date.now()}.${imageFile.name.split('.').pop()}`;
  const token    = window.gapi.client.getToken();

  const metadata = {
    name:    filename,
    parents: [CONFIG.DRIVE_FOLDER_ID],
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', imageFile);

  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,thumbnailLink',
    {
      method:  'POST',
      headers: { Authorization: `Bearer ${token.access_token}` },
      body:    form,
    }
  );

  if (!response.ok) throw new Error('Image upload failed: ' + response.statusText);
  const file = await response.json();

  // Make public
  await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}/permissions`, {
    method:  'POST',
    headers: {
      Authorization: `Bearer ${token.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ role: 'reader', type: 'anyone' }),
  });

  return { success: true, file, directUrl: `https://drive.google.com/uc?id=${file.id}` };
}

// ─────────────────────────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────────────────────────

function _requireAuth() {
  if (!_isSignedIn) throw new Error('กรุณาลงชื่อเข้าใช้ Google ก่อน');
}

function _genId() {
  return 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
}

function _dateStr() {
  return new Date().toISOString().slice(0, 10);
}

function _rowToPrompt(row) {
  if (!row) return null;
  return {
    id:         row[0] || '',
    category:   row[1] || '',
    name:       row[2] || '',
    short:      row[3] || '',
    base:       row[4] || '',
    tip:        row[5] || '',
    tags:       (row[6] || '').split(',').map(t => t.trim()).filter(Boolean),
    sizes:      (row[7] || 'sq,port,land,story').split(',').map(s => s.trim()).filter(Boolean),
    views:      parseInt(row[8]) || 0,
    pop:        row[9] || '⭐ นิยม',
    created_at: row[10] || '',
    created_by: row[11] || '',
  };
}

async function _ensureHeaderRow() {
  try {
    const res = await window.gapi.client.sheets.spreadsheets.values.get({
      spreadsheetId: CONFIG.SHEET_ID,
      range:         `${CONFIG.SHEET_NAME}!A1:L1`,
    });
    const firstRow = (res.result.values || [])[0];
    if (!firstRow || firstRow[0] !== 'id') {
      await window.gapi.client.sheets.spreadsheets.values.update({
        spreadsheetId:    CONFIG.SHEET_ID,
        range:            `${CONFIG.SHEET_NAME}!A1:L1`,
        valueInputOption: 'RAW',
        resource: { values: [HEADER_ROW] },
      });
    }
  } catch (e) { console.warn('_ensureHeaderRow:', e.message); }
}

async function _findRowById(id) {
  const res = await window.gapi.client.sheets.spreadsheets.values.get({
    spreadsheetId: CONFIG.SHEET_ID,
    range:         `${CONFIG.SHEET_NAME}!A:A`,
  });
  const col = res.result.values || [];
  for (let i = 1; i < col.length; i++) {
    if (col[i][0] === id) return i + 1; // 1-indexed, skip header
  }
  return null;
}

async function _getRow(rowNum) {
  const res = await window.gapi.client.sheets.spreadsheets.values.get({
    spreadsheetId: CONFIG.SHEET_ID,
    range:         `${CONFIG.SHEET_NAME}!A${rowNum}:L${rowNum}`,
  });
  return (res.result.values || [])[0] || [];
}

function _loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
    const s    = document.createElement('script');
    s.src      = src;
    s.onload   = resolve;
    s.onerror  = reject;
    document.head.appendChild(s);
  });
}

function _blobToBase64(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(blob);
  });
}
