# 專案交接工作日誌與同類專案推展手冊 (Handover Work Log & Reuse Guide)

> **專案名稱**：雲端記事牆 APP (Padlet 模式)  
> **最終交付版本**：`v2.7.1`（PWA 快取：`padlet-wall-app-v2.8` / GAS Deployment `@10`）  
> **最後更新日期**：2026-12-19  
> **文件目的**：完整記錄本專案從規劃、上線、Hotfix 排錯至 v2.6.0 多圖升級之工程歷程與架構經驗，作為後續維運交接及推展其他「Google Apps Script + Google Sheets + Google Drive + GitHub Pages」零成本應用專案之標準參考範本。

---

## 一、專案交付總覽與正式環境清冊

| 項目 | 識別資訊 / 連結 | 備註 |
| :--- | :--- | :--- |
| **線上正式站台 (Frontend)** | https://cs22study.github.io/clipboard-app/ | GitHub Pages 託管（`main` 分支自動發布） |
| **GitHub 儲存庫** | https://github.com/cs22study/clipboard-app | 雙軌版控來源 |
| **後端 Web App API** | `https://script.google.com/macros/s/AKfycbznuGd3oq8QhzY4av8deOdNUS-f9b-r_fDqMPZl0DnXIIOEd4Ca5KlfqPZGlJmsVqM10g/exec` | GAS Deployment `@10` |
| **GAS Script ID** | `1zmlLmbBDvjjds0KKQXogsL0VxL52Jjprj6dTBQzuZ1SCXMl5vikyDbZf` | 透過 `clasp` 同步更新 |
| **資料庫 Google 試算表** | `1n33bBAwBLvEuikyr0wRgWww8wsK5yYW33hcLYj7-STM` | 分頁隔離：`Padlet_Cards`、`Cards_{username}`、`Users_Registry`、`Admin_Settings` |
| **截圖照片 Google Drive** | `15Bo8djCeOuhexWLi-6sjr5uqmfk7IFfN` | 統一繼承「知道連結的使用者可檢視」權限 |
| **一般使用者操作手冊** | `docs/雲端記事牆APP_使用者操作手冊.docx` / `.pdf` | 含操作截圖、圖解步驟與常見 Q&A |

---

## 二、完整開發與維運工作日誌 (Chronological Work Log)

| 日期 | 階段 / 版本 | 關鍵交付事項 | 相關紀錄 / Commit / 部署 |
| :--- | :--- | :--- | :--- |
| `2026-11-01 ~ 11-10` | **Phase 1 (MVP 核心)** | 建立 Padlet 直式瀑布流分欄排版、主題新增與更名、文字與剪貼簿圖片貼文、刪除保護 PIN 與自訂排序（上移/下移/指定序號）。 | 初始架構建立 (`v1.0`) |
| `2026-11-11 ~ 11-12` | **Phase 2 (工具鏈落地)** | 整合 Node.js LTS + Clasp CLI 本機開發流；修正 Google Drive 父子目錄權限與無中斷覆蓋部署（`clasp deploy -i`）；建立 GitHub Pages 雙軌版控。 | `2ec4829`、`c66b9ef` |
| `2026-11-12` | **Phase 3 (多租戶與互動)** | 實作 `Users_Registry` 帳號註冊登入與 `Cards_{username}` 隔離分頁；新增 6 色便條紙、圖釘置頂 (`📌`)、愛心點讚 (`❤️`)、一鍵 Markdown 匯出及 `Admin_Settings` 回收筒還原；建立 `docs/00`～`07` Hub-and-Spoke 文件體系。 | `v2.1.0` |
| `2026-11-12` | **Hotfix #01 ～ #06** | 解決 DriveApp `setSharing` 權限例外（#01）、PowerShell `clasp.cmd` 執行限制（#02）、瀏覽器 Autofill 誤填搜尋框導致看板空白（#03/#06）、殭屍快取與一鍵回首頁（#04）、註冊表單 ID 不對齊（#05）、建立公用首頁與個人首頁雙模式無縫切換（#06）。 | `4355276`、`d6213de`、`42f05d1`、`8d82c60`、`36386c1` |
| `2026-11-29` | **Phase 4 (互動體驗升級)** | 新增主題封存與管理彈窗（`archiveTopic` / `unarchiveTopic`）、卡片快速複製新增 (`📋`)、同主題圖片燈箱輪播 (`‹ ›` / 鍵盤方向鍵)、HTML5 原生拖曳排序與跨欄移位（`moveCard`）、前端 Canvas WebP 壓縮（1600px / 0.85）、即時模糊搜尋 `<mark>` 高亮與 `#tag` 標籤快篩。 | `e0d79dc` (`v2.5.0` / clasp `@8`) |
| `2026-12-08` | **Phase 4.5 (單貼文多圖上傳)** | 因應使用者回報每則貼文僅限 1 張圖片不敷使用，設計並實作單貼文最多上傳 **10 張**照片/圖片：後端 `Code.gs` 新增 `MAX_IMAGES_PER_POST = 10`、`parseImageUrls` / `serializeImageUrls` 向下相容 `image_url` 與 `uploadImage` 端點；前端 `index.html` 實作多選/拖曳/`Ctrl+V` 多圖、批次 WebP 壓縮、縮圖調序/單張移除、超過 2.5MB 自動逐張預上傳、卡片拼貼相簿 (`+N`)、燈箱展平縮圖條與 Markdown 多圖匯出；通過 Node 模擬與線上 GET 驗證並發布。 | `d4c7946` (`v2.6.0` / clasp `@9`) |
| `2026-12-09` | **文件總結與使用者手冊** | 補齊架構藍圖與產品路線圖進度、撰寫本交接工作日誌，並製作一般使用者圖文操作手冊（`.docx` 與 `.pdf` 雙格式）。 | 交接結案 (`v2.6.0`) |
| `2026-12-19` | **Hotfix #07 (跨平台圖檔相容與登入體驗修復)** | 解決 Redmi Pad WebP 截圖無法在記事區開啟查看與 iPhone iOS (HEIC/HEIF) 圖檔不相容問題：新增 `file.type` 空值與副檔名推斷、iOS HEIC 雙軌解碼（原生 + 按需 `heic2any`）、iOS Safari Canvas 記憶體與長截圖尺寸防護、統一轉為通用 JPG/PNG/GIF 儲存；擴充 `Code.gs` 全圖檔 MIME 對應表；卡片與燈箱加入 `referrerpolicy="no-referrer"`、`draggable="false"`、Drive 多重縮圖備援網址自動重試與「開啟原圖」連結；另於帳號切換/登入與註冊密碼欄位新增檢視眼睛切換按鈕 (`togglePasswordVisibility`)；更新 `sw.js` 快取為 `padlet-wall-app-v2.7` 並通過 `tests/image-compat.test.mjs` 自動化測試（10/10 通過）。 | `v2.7.0` / clasp `@10` |
| `2026-12-19` | **Hotfix #07.1 (Redmi Pad Canvas 空白透明防呆與原圖直傳)** | 針對行動裝置 GPU 繪圖 readback 產生全透明空白圖檔風險，新增 `img.decode()` 等待、`willReadFrequently: true` 軟體 Canvas、`canvasHasVisiblePixels()` 空白畫面攔截，以及 $\le 1.2\text{ MB}$ 安全尺寸 JPG/PNG 原圖直傳機制；更新 `sw.js` 快取為 `padlet-wall-app-v2.8`，自動化測試擴充至 10/10 含子情境全數通過。 | `v2.7.1` / GitHub Pages |

---

## 三、核心架構經驗沉澱（同類專案可複用模式）

未來開發類似的「零花費雲端資料應用」時，建議直接沿用本專案已驗證成功的五大技術模式：

1. **GAS Web App 跨網域 Simple Request 模式**
   - 前端 `fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) })` 可避免瀏覽器送出 `OPTIONS` 預檢請求，徹底避開 GAS 302 重導向造成的 CORS 失敗。
2. **Google Drive 資料夾繼承權限 + 全球 CDN 直連**
   - 切勿在 Web App 執行期對單一檔案呼叫無保護的 `file.setSharing(...)`（極易引發 `存取遭拒：DriveApp`）。應改為設定上層資料夾共享權限，搭配 `https://lh3.googleusercontent.com/d/{fileId}` 顯示圖片。
   - 多檔同時寫入 Drive 時，檔名務必加入「時間戳 + 索引 + 亂數」避免同毫秒撞名。
3. **不破壞試算表結構的欄位擴充法（100% 向下相容）**
   - 例如由「單圖」擴充為「至多 10 圖」時，保留既有欄位順序，1 筆資料存純字串、多筆資料存 JSON 陣列字串（`parseImageUrls` / `serializeImageUrls`），並於 API 回傳同時保留舊欄位（`imageUrl`）與新欄位（`imageUrls`），可讓舊試算表資料零遷移成本無縫運作。
4. **前端 Canvas 壓縮 + 自適應分段上傳**
   - 由瀏覽器端以 Canvas 等比縮放（1600px）並轉為 WebP（0.85），將原圖體積縮減 85%～95%，確保 GAS 執行時間維持在 1～3 秒內。
   - 當單次新圖片 Base64 總量超過門檻（本案設為 `2.5 MB`）時，自動切換為 `uploadImage` 逐張預上傳並顯示進度文字，避免大型多圖請求逾時或超載；同時在 API 回傳成功後才關閉表單彈窗，確保網路異常時使用者資料不遺失。
5. **瀏覽器 Autofill 誤填防禦（針對含登入彈窗的單頁應用）**
   - 只要頁面存在登入表單與搜尋列，Chromium/Safari 極可能把帳號自動填入搜尋框導致看板過濾成 0 筆。應同時配置「頁面頂端隱藏誘餌輸入框」+「`type="search"` 專屬 `name`」+「`readonly` 聚焦解除」三重防禦。

---

## 四、同類新專案快速啟動檢查表 (New Project Kickoff Checklist)

若要將本專案架構複製推展至其他應用（例如：活動相簿牆、班級聯絡簿、設備巡檢紀錄牆、團隊靈感看板）：

1. **Google 雲端資源準備**
   - 建立專屬 Google Drive 圖片資料夾，設定共用權限為「知道連結的使用者都可以檢視」，取得 `PHOTO_FOLDER_ID`。
   - 建立空白 Google 試算表，取得 `SHEET_ID`。
2. **後端初始化與綁定**
   - 複製 `Code.gs` 與 `appsscript.json`，替換 `PHOTO_FOLDER_ID`、`SHEET_ID` 與工作表名稱常數。
   - 使用 `clasp create` 或修改 `.clasp.json` 的 `scriptId`，執行 `clasp push -f` 與 `clasp deploy` 取得固定 Web App URL。
3. **前端設定與 PWA 更名**
   - 更新 `index.html` 的 `GAS_URL`、頁面標題、主色系 CSS 變數與專屬 `localStorage` 前綴鍵值。
   - 更新 `manifest.json` 名稱與圖示（`icon-192.png`、`icon-512.png`），並更新 `sw.js` 的 `CACHE_NAME`。
4. **文件與測試同步**
   - 複製本專案 `docs/` 結構作為新專案 Hub-and-Spoke 規格中心，並建立對應自動化測試腳本驗證後端 CRUD 與前端渲染。

---

## 五、交接狀態與後續延伸建議

- **目前線上狀態**：`Code.gs`（`@9`）與 GitHub Pages（`d4c7946`）皆已同步上線並驗證正常。
- **Phase 5 待開發延伸項目**（詳見 [docs/05_TODO_LIST.md](file:///d:/志松資料/GAS程式AI運用小松資料區cs22study/線上筆記資料速記APP/docs/05_TODO_LIST.md)）：
  - 卡片留言討論串（`Comments`）
  - 單帳號多看板切換（Multi-Board）與分享權限矩陣（RBAC）
  - 離線 IndexedDB 同步佇列與深色模式
