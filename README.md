# 📖 Thai Prompt Gallery — คู่มือการตั้งค่า

## 📁 โครงสร้างไฟล์

```
prompt-gallery/
├── index.html          ← หน้าหลัก
├── css/
│   └── styles.css      ← ไฟล์ CSS ทั้งหมด
├── js/
│   ├── app.js          ← Logic หลัก + Modal + UI
│   └── data.js         ← ข้อมูล Prompt ในตัว (built-in)
├── api/
│   └── google.js       ← Google Sheets & Drive API module
└── README.md           ← คู่มือนี้
```

---

## 🚀 เริ่มใช้งานแบบง่าย (ไม่ต้องเชื่อม Google)

1. วางโฟลเดอร์ทั้งหมดบนเว็บเซิร์ฟเวอร์ หรือเปิดด้วย Live Server (VS Code)
2. เปิด `index.html` ผ่าน HTTP (ไม่สามารถเปิดผ่าน `file://` ได้เพราะใช้ ES Modules)
3. ใช้งานได้เลย — prompt ทั้งหมดจะแสดง, สามารถเพิ่ม prompt ใหม่ได้ (เก็บในหน่วยความจำ)

> **หมายเหตุ:** หากไม่เชื่อม Google, prompt ที่เพิ่มใหม่จะหายเมื่อรีเฟรชหน้า

---

## ☁️ ตั้งค่า Google Sheets + Drive (บันทึกถาวร)

### ขั้นตอนที่ 1: สร้าง Google Cloud Project

1. ไปที่ [Google Cloud Console](https://console.cloud.google.com)
2. คลิก **"Select a project"** → **"New Project"**
3. ตั้งชื่อโปรเจกต์ (เช่น `prompt-gallery`) → คลิก **Create**

### ขั้นตอนที่ 2: เปิด API ที่จำเป็น

1. ไปที่ **APIs & Services** → **Library**
2. ค้นหาและเปิดใช้งาน:
   - ✅ **Google Sheets API**
   - ✅ **Google Drive API**

### ขั้นตอนที่ 3: สร้าง OAuth 2.0 Client ID

1. ไปที่ **APIs & Services** → **Credentials**
2. คลิก **"+ Create Credentials"** → **"OAuth client ID"**
3. เลือก Application type: **Web application**
4. ตั้งชื่อ (เช่น `Prompt Gallery Web`)
5. เพิ่ม **Authorized JavaScript origins:**
   - `http://localhost:3000` (สำหรับ development)
   - `https://yourdomain.com` (สำหรับ production)
6. เพิ่ม **Authorized redirect URIs** (เหมือนกัน)
7. คลิก **Create** → คัดลอก **Client ID**

### ขั้นตอนที่ 4: สร้าง API Key

1. **APIs & Services** → **Credentials** → **"+ Create Credentials"** → **"API key"**
2. คัดลอก API Key
3. (แนะนำ) คลิก **"Restrict key"** → จำกัดเฉพาะ Sheets API และ Drive API

### ขั้นตอนที่ 5: สร้าง Google Sheet

1. ไปที่ [Google Sheets](https://sheets.google.com) → สร้าง Spreadsheet ใหม่
2. ตั้งชื่อ sheet tab (แถบล่าง) เป็น `Prompts`
3. คัดลอก **Sheet ID** จาก URL:
   ```
   https://docs.google.com/spreadsheets/d/[SHEET_ID_ที่นี่]/edit
   ```

### ขั้นตอนที่ 6: สร้าง Google Drive Folder

1. ไปที่ [Google Drive](https://drive.google.com) → สร้างโฟลเดอร์ใหม่ (เช่น `Prompt Gallery`)
2. เปิดโฟลเดอร์ → คัดลอก **Folder ID** จาก URL:
   ```
   https://drive.google.com/drive/folders/[FOLDER_ID_ที่นี่]
   ```

### ขั้นตอนที่ 7: ใส่ค่าใน api/google.js

เปิดไฟล์ `api/google.js` แก้ไขส่วน CONFIG:

```javascript
const CONFIG = {
  CLIENT_ID:       'xxxxxxxxxx.apps.googleusercontent.com',  // ← ใส่ Client ID
  API_KEY:         'AIzaSyXXXXXXXXXXXXXXXXXX',              // ← ใส่ API Key
  SHEET_ID:        '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms', // ← ใส่ Sheet ID
  SHEET_NAME:      'Prompts',                                 // ชื่อ tab (อย่าเปลี่ยนถ้าตั้งตามข้อ 5)
  DRIVE_FOLDER_ID: '1-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',    // ← ใส่ Folder ID
  // ...
};
```

---

## 📊 โครงสร้าง Google Sheet

ระบบจะสร้าง header row อัตโนมัติเมื่อ login ครั้งแรก:

| A: id | B: category | C: name | D: short | E: prompt_base | F: tip | G: tags | H: sizes | I: views | J: pop_label | K: created_at | L: created_by |
|-------|-------------|---------|----------|----------------|--------|---------|----------|----------|--------------|---------------|----------------|

---

## 🌐 Deploy บนเว็บ

### GitHub Pages (ฟรี)
```bash
# 1. สร้าง repository บน GitHub
# 2. อัปโหลดไฟล์ทั้งหมด
# 3. Settings → Pages → Source: Deploy from branch → main
# 4. เว็บจะพร้อมที่ https://username.github.io/repo-name
```

### Netlify (ฟรี + ง่าย)
1. ไปที่ [Netlify](https://netlify.com) → Sign up
2. ลาก folder `prompt-gallery/` ไปวางในหน้า dashboard
3. เว็บพร้อมใช้งานทันที!

### Vercel (ฟรี)
```bash
npm i -g vercel
cd prompt-gallery
vercel
```

---

## 🛠️ การใช้งาน API Module (สำหรับนักพัฒนา)

```javascript
import {
  initGoogleAPI,    // เริ่มต้น Google API
  signIn,           // ล็อกอิน Google
  signOut,          // ออกจากระบบ
  isSignedIn,       // ตรวจสอบสถานะ
  appendPrompt,     // เพิ่ม prompt ใน Sheet
  fetchAllPrompts,  // ดึง prompt ทั้งหมดจาก Sheet
  updatePrompt,     // แก้ไข prompt
  deletePrompt,     // ลบ prompt
  saveBackupToDrive,// บันทึก JSON backup ใน Drive
  uploadImageToDrive// อัปโหลดรูป thumbnail ใน Drive
} from './api/google.js';

// ตัวอย่างการใช้งาน
await initGoogleAPI();
await signIn();

// เพิ่ม prompt ใหม่
const result = await appendPrompt({
  category: 'beauty',
  name: 'Portrait แสงทอง',
  short: 'ภาพบุคคลสวย',
  base: 'Close-up portrait, golden hour...',
  tip: 'เหมาะสำหรับ: โปรไฟล์ร้านค้า',
  tags: ['Portrait', 'Golden Hour'],
  sizes: ['sq', 'port', 'land', 'story'],
});

// ดึง prompt ทั้งหมด
const prompts = await fetchAllPrompts();
```

---

## ❓ FAQ

**Q: ทำไมต้องเปิดผ่าน HTTP ไม่ใช่ file://?**  
A: เพราะใช้ ES Modules (`type="module"`) และ Google API ต้องการ HTTP origin

**Q: Google จะเห็นข้อมูลของฉันไหม?**  
A: ข้อมูลเก็บใน Google Sheet และ Drive ของคุณเอง Anthropic/Claude ไม่มีการเข้าถึง

**Q: ถ้าเพิ่ม prompt แล้วปิดหน้าจะหายไหม?**  
A: ถ้าเชื่อม Google แล้ว จะบันทึกลง Sheets ถาวร ถ้าไม่ได้เชื่อม จะหายเมื่อรีเฟรช

**Q: เพิ่มหมวดหมู่ใหม่ได้ไหม?**  
A: ได้ แก้ไข array `CATS` ใน `js/app.js` และเพิ่ม `<option>` ใน `index.html`
