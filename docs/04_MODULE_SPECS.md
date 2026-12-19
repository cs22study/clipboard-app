# 各模組開發細節規格書 (Module Specifications)

> **架構定位**：Spoke 詳細規格庫  
> **適用情境**：在各新開 Session 進行單一模組開發、優化或修復時提供完整指引。

---

## 📑 模組目錄

- [M01: 帳號認證與多租戶工作表分派模組 (Auth & Multi-tenant Isolation)](#m01-帳號認證與多租戶工作表分派模組)
- [M02: Padlet 瀑布流欄位渲染引擎 (Shelf & Waterfall Engine)](#m02-padlet-瀑布流欄位渲染引擎)
- [M03: 雲端媒體庫與 CDN 轉換模組 (Media Vault & CDN Sync)](#m03-雲端媒體庫與-cdn-轉換模組)
- [M04: 便條紙自訂外觀與高階互動模組 (Palette, Pin & Likes)](#m04-便條紙自訂外觀與高階互動模組)
- [M05: 刪除防護、管理員控制台與軟刪除回收筒 (Admin & Trash Recovery)](#m05-刪除防護管理員控制台與軟刪除回收筒)
- [M06: Markdown 結構化備份匯出模組 (Markdown Exporter)](#m06-markdown-結構化備份匯出模組)
- [M07: 主題欄位動態管理模組 (Topic Management)](#m07-主題欄位動態管理模組)

---

## M01: 帳號認證與多租戶工作表分派模組

### 1.1 功能目標
允許不同使用者透過簡單帳號與密碼註冊/登入。登入後，使用者所有操作完全重定向至屬於該帳號的專屬工作表（如 `Cards_username`），確保各使用者資料 100% 獨立隔離且互不干擾。

### 1.2 資料結構與工作表
- **工作表名稱**：`Users_Registry`
- **結構**：
  | 欄位 | 名稱 | 說明 |
  | :--- | :--- | :--- |
  | A | `user_id` | 唯一帳號識別碼 (如 `usr_1794451200000`) |
  | B | `username` | 登入帳號名稱 (英數小寫) |
  | C | `password_hash` | 密碼雜湊或加密字串 |
  | D | `display_name` | 使用者暱稱 |
  | E | `role` | 角色 (`user` 或 `admin`) |
  | F | `created_at` | 註冊 ISO 時間 |
  | G | `tab_name` | 對應專屬工作表名稱 (如 `Cards_xiesong`) |

### 1.3 後端核心邏輯 (`Code.gs`)
- `resolveSheetForUser(username)`：
  1. 若 `username` 為空或訪客，回傳 `Padlet_Cards`。
  2. 若 `username` 存在，檢查試算表是否已有 `Cards_{username}`。
  3. 若無該分頁，即刻建立新分頁並填寫 13 欄標準標題行：
     `["id", "topic", "title", "content", "img_url", "tags", "password", "order", "created_at", "is_deleted", "color", "is_pinned", "likes"]`
  4. 回傳該專屬工作表物件。

### 1.4 前端狀態管理
- 登入狀態暫存於 `localStorage`：
  - `currentUser`: 存放目前使用者物件 `{ username, displayName, role }`。
- 頂部導航列動態顯示「歡迎，`{displayName}`！」與「登出」按鈕。未登入時顯示「登入 / 註冊」按鈕。

---

## M02: Padlet 瀑布流欄位渲染引擎

### 1.1 功能目標
提供類似 Padlet 的 Shelf 直式分欄排版。不同主題（Topic）並列橫向排列，各主題下方卡片垂直縱向無限向下堆疊。

### 1.2 排序與渲染規範
1. **分組演算法**：
   - 從後端撈取目前使用者的全部卡片資料 (`is_deleted == FALSE`)。
   - 依照 `topic` 欄位進行分組。若有空主題，預設歸入「通用筆記」。
2. **多重優先級排序 (Multi-level Sort)**：
   - 第一優先級：`is_pinned == true` 置頂優先。
   - 第二優先級：`order` 數值由小到大排序。
   - 第三優先級：`created_at` 時間戳記倒序（新卡片在前）。
3. **安全渲染規範 (XSS 防禦)**：
   - 標題與內文一律以 `escapeHtml(card.title)`、`escapeHtml(card.content)` 轉換後再輸出。
   - 連結偵測採用正規表示式匹配 `(https?://[^\s]+)`，轉換為帶有 `target="_blank" rel="noopener noreferrer"` 的安全 `<a>` 標籤。

---

## M03: 雲端媒體庫與 CDN 轉換模組

### 1.1 功能目標
使用者在新增筆記時，可直接透過剪貼簿貼上截圖（Ctrl+V），系統自動轉化並上傳至指定 Google Drive 資料夾，並生成全球 CDN 高速載入網址。

### 1.2 檔案與資料夾路徑鎖定
- **專案主目錄**：`線上筆記資料速記APP` (ID: `14LNISHVvM8h5oaVx4bKbTgnNcRqeQcmW`)
- **截圖儲存目錄**：`雲端記事牆資料截圖照片` (ID: `15Bo8djCeOuhexWLi-6sjr5uqmfk7IFfN`)

### 1.3 轉換邏輯與安全防護
1. 前端取得 `data:image/png;base64,...`，提取純 Base64 字串傳送至後端 `createPost`。
2. 後端使用 `Utilities.base64Decode(cleanBase64)` 解碼為二進位 Blob。
3. 存入指定資料夾，檔名規範：`post_{timestamp}_{rand}.png`。
4. 網址轉換：
   ```javascript
   const imgUrl = "https://lh3.googleusercontent.com/d/" + file.getId();
   ```
5. **避坑措施**：嚴禁執行 `file.setSharing(...)`，避免 Google Drive 權限拒絕例外；改由資料夾統一繼承公開權限。

---

## M04: 便條紙自訂外觀與高階互動模組

### 1.1 6 色便條紙色盤 (Palette)
支援在發布與編輯卡片時挑選底色，對應 CSS 變數：
- **預設白 (White)**：`#ffffff`（邊框 `#e2e8f0`）
- **檸檬黃 (Yellow)**：`#fef9c3`（邊框 `#fef08a`）
- **薄荷綠 (Green)**：`#dcfce7`（邊框 `#bbf7d0`）
- **天際藍 (Blue)**：`#e0f2fe`（邊框 `#bae6fd`）
- **櫻花粉 (Pink)**：`#fce7f3`（邊框 `#fbcfe8`）
- **薰衣草紫 (Purple)**：`#f3e8ff`（邊框 `#e9d5ff`）

### 1.2 釘選置頂功能 (Pin-to-Top)
- **API Action**：`togglePin`
- **邏輯**：點擊卡片右上角 `📌` 圖示，若目前未釘選則設為 `true`，已釘選則設為 `false`。
- **UI 呈現**：釘選卡片帶有金色圖釘徽章、外框呈現立體金色陰影，並立即提升至該欄最頂端。

### 1.3 愛心互動點讚 (Like Counter)
- **API Action**：`toggleLike`
- **邏輯**：
  - 前端樂觀更新：點擊瞬間愛心紅化，數字即刻 +1。
  - 後端原子累加：於專屬工作表鎖定該列，將第 13 欄 `likes` 數值加一並回傳最新計數。
  - 本地狀態防止重複連擊：使用者點擊狀態快取於 `localStorage`。

---

## M05: 刪除防護、管理員控制台與軟刪除回收筒

### 1.1 刪除安全流程
1. 卡片建立時，使用者可自訂專屬「刪除保護密碼」（存於第 7 欄）。
2. 使用者點擊「刪除」垃圾桶圖示時，彈跳確認對話框要求輸入密碼。
3. 後端比對：
   - 若符合建立時設定之密碼 $\rightarrow$ 核准。
   - 若輸入總管理者密碼 (`master_pin`，預設 `8888`) $\rightarrow$ 一律特權核准。
   - 否則回傳錯誤：「密碼不正確，存取遭拒」。

### 1.2 軟刪除與後台回收筒 (Trash Recovery)
- 刪除操作僅將第 10 欄 `is_deleted` 設為 `TRUE`，絕不實體銷毀行資料。
- 總管理員後台具備「檢視回收筒」功能，可調用 `getTrashCards` 讀取所有被刪除之記事。
- 支援 `restorePost` 一鍵將 `is_deleted` 還原為 `FALSE`，無痛復原資料。

---

## M06: Markdown 結構化備份匯出模組

### 1.1 功能目標
提供純前端免連網的一鍵資料匯出功能。點擊「匯出備份 (Markdown)」按鈕，將當前畫面中所有主題與筆記轉換為完整格式的 `.md` 檔案供使用者下載至本機存檔。

### 1.2 格式生成規範
```markdown
# 雲端記事牆備份 - [使用者名稱 / 看板]
> 匯出時間：2026-11-12 12:00:00
> 總主題數：2 | 總記事數：5

---

## 📌 [主題名稱 1] (共 3 則)

### 1. 筆記標題 (📌 已置頂 | ❤️ 5)
- **建立時間**：2026-11-12 10:00:00
- **標籤**：`#生活` `#筆記`
- **圖片**：![附圖](https://lh3.googleusercontent.com/d/xxx)

筆記詳細內容文字...

---
```

---

## M07: 主題欄位動態管理模組

### 1.1 功能目標
- 支援直接點擊主題欄位標題旁的「✏️ 重新命名」，在線更新主題名稱。
- 呼叫後端 `renameTopic` Action，批次將該工作表內所有屬於舊主題的卡片更新為新主題名稱。
- 支援「新增主題欄位」卡片，使用者可預先定義主題分類名稱。

---

## 4.6 主題封存與隱藏管理 (Archive & Hide Topic Module)

- **核心目標**：避免主題過多造成畫面無限向右橫向蔓延。
- **介面入口**：
  - 各主題直列標頭右側新增 `📦` (封存主題) 按鈕。
  - 頂部導覽列新增 `📦 封存 (N)` 按鈕，顯示目前空間已封存的主題數量並開啟管理彈窗。
- **資料儲存機制**：
  - 於 `Admin_Settings` 試算表以 `archived_topics_{sheetName}` 鍵值儲存 JSON 字串陣列（如 `["已完成專案","2026舊主題"]`）。
  - 後端提供 `archiveTopic` 與 `unarchiveTopic` 雙向 API。
- **恢復機制**：
  - 開啟「已封存主題管理」彈窗，可檢視每個封存主題的卡片總數。
  - 點擊「♻️ 解除封存」即可即時將該主題還原回主要看板，並透過平滑滾動與綠色高亮動畫引導定位。

---

## 4.7 卡片快速複製新增模組 (Duplicate Note Module)

- **核心目標**：減少重複輸入主題與共通內文之文字撰打成本。
- **介面操作**：
  - 每張卡片右上角動作列新增 `📋` (複製) 按鈕。
  - 點擊後自動喚起「新增記事卡片」彈窗，自動代入所屬主題、標題 (副本)、內文與便利貼底色。
  - 游標自動聚焦於內文末端，使用者微調後即可一鍵發布。

---

## 4.8 同主題圖片燈箱輪播模組 (Lightbox Carousel Module)

- **核心目標**：方便使用者依序查閱同主題下關聯的活動截圖或照片。
- **輪播體驗**：
  - 點擊卡片附圖放大時，燈箱自動聚合該主題下所有具有附圖的卡片清單。
  - 畫面兩側提供半透明懸浮 `‹` 與 `›` 導覽切換按鈕。
  - 底部呈現「主題標籤 + 記事標題/摘要 + 張數計數器 (例如: 3 / 8)」。
  - 支援全鍵盤快速鍵操控：`←` 鍵上一張、`→` 鍵下一張、`Esc` 鍵關閉燈箱。

---

## 4.9 HTML5 拖曳排序與跨欄移位引擎 (HTML5 Drag & Drop Engine)

- **核心目標**：實現自由拖曳排版卡片，具備看板級互動流暢度。
- **事件驅動架構**：
  - `dragstart` / `dragend`：卡片賦予 `draggable="true"`，拖曳時套用半透明 Ghost 樣式與降低透明度。
  - `dragover` / `dragenter` / `dragleave`：動態計算滑鼠垂直座標，在目標卡片上方或下方插入藍色落點指示線 (`.drop-indicator-line`)，目標主題欄位自動加上綠色外框高亮。
  - `drop`：即時計算新落點序號與目標主題。
- **雙軌資料同步 (Optimistic UI)**：
  - 前端以 60fps 樂觀更新 (Optimistic Update) 記憶體與畫面重整，完全無延遲卡頓。
  - 背景非同步呼叫後端 `moveCard` API，後端自動更新卡片主題並重新緊湊編排連續序號。

---

## 4.10 跨平台通用圖片解碼與壓縮模組 (Universal Cross-Platform Image Pipeline)

- **核心目標**：零伺服器負擔、支援 Android / Redmi Pad (`.webp` 截圖與長截圖)、iPhone iOS (`.heic` / `.heif`) 與各式圖檔（JPG/PNG/GIF/BMP/AVIF/SVG/TIFF/ICO），確保所有裝置皆可順利上傳與檢視。
- **上傳與轉檔管線 (`index.html`)**：
  - 監聽檔案選取、拖曳與 `Ctrl + V` 剪貼簿貼上，同時比對 `file.type` 與副檔名（解決行動裝置檔案選擇器回傳空 MIME Type 問題）。
  - 支援 iPhone HEIC/HEIF：優先採用瀏覽器原生解碼，若為非 Safari 瀏覽器導致原生解碼失敗，自動按需載入 `heic2any` 轉換為標準影像後再進 Canvas。
  - Canvas 安全尺寸計算：支援標準圖檔（最大邊 1600px）與高比例長截圖（最大高度 2800px），並限制總像素 $\le 3.6\text{M}$ 以避開 iOS Safari Canvas 記憶體上限，完成後主動釋放 Canvas 記憶體。
  - 依透明度自動決定輸出格式：不透明圖片填白底匯出為通用 **JPEG (0.86)**，具透明通道者匯出為 **PNG**，小於 $3.5\text{ MB}$ 之 **GIF** 保留動圖格式，徹底避免裝置不支援 WebP/HEIC 預覽的問題。
- **後端 MIME 解析與防破圖備援 (`Code.gs` + `index.html`)**：
  - `Code.gs` 的 `parseImageDataUri()` 完整對應常見與行動裝置圖片 MIME 與副檔名（`.jpg`、`.png`、`.webp`、`.gif`、`.heic`、`.heif`、`.avif`、`.bmp`、`.svg`、`.tiff`、`.ico`）。
  - 前端卡片與燈箱圖片全面加入 `referrerpolicy="no-referrer"`、`draggable="false"`、Drive 多重備援網址自動切換（`lh3.googleusercontent.com/d/{id}` $\to$ `drive.google.com/thumbnail?id={id}&sz=w1600` $\to$ `=w1600` $\to$ `uc?export=view`），並於燈箱提供「🔗 開啟原圖」按鈕與破圖備援面板，確保既有與新上傳圖片皆可正常點擊開啟查看。

---

## 4.11 即時模糊搜尋高亮與 #tag 標籤快篩模組 (Fuzzy Search & Tag Filter)

- **核心目標**：在巨量記事中快速定位資訊。
- **關鍵字動態高亮**：
  - 搜尋列鍵入文字時，卡片標題、主題與內文匹配字串自動包裹 `<mark class="search-highlight">` 黃色高亮。
- **#標籤 (Hashtag) 快篩**：
  - 內文中的 `#[\u4e00-\u9fa5\w]+` 自動轉換為可點擊的綠色標籤藥丸 (`.tag-pill`)。
  - 點擊標籤藥丸自動在搜尋框帶入該標籤，秒級過濾出全站所有標註該標籤之卡片。

---

## 4.12 單貼文多圖上傳與相簿輪播模組 (Multi-Image Upload & Gallery)

- **核心目標**：解除單則筆記僅能附帶 1 張圖片的限制，支援單次新增與編輯最多上傳 **10 張**照片或圖片（`MAX_IMAGES_PER_POST = 10`），並保持與舊版單圖資料 100% 向下相容。
- **資料庫儲存相容規範 (`Code.gs`)**：
  - 仍沿用第 6 欄 `image_url` 儲存，無須變更試算表欄位數：
    - 0 張圖：空字串 `""`
    - 1 張圖：維持純網址字串 `"https://lh3.googleusercontent.com/d/..."`
    - 2～10 張圖：以 JSON 字串陣列儲存 `'["https://...","https://..."]'`
  - 後端提供 `parseImageUrls()` 與 `serializeImageUrls()` 解析序列化，API 回傳同時提供 `imageUrl`（首圖，向下相容）與 `imageUrls`（完整陣列）。
- **前端多圖選取、排序與自適應上傳 (`index.html`)**：
  - 支援 `<input type="file" multiple>` 一次多選、檔案拖曳至預覽區 (`drop`)、以及 `Ctrl + V` 剪貼簿貼上，累加至多 10 張。
  - 每張圖片自動經過 Canvas WebP（1600px / 0.85）壓縮，預覽網格支援 `#1 封面` 標示、左右調序 (`◀` / `▶`)、單張刪除 (`✕`) 與一鍵清空；編輯既有卡片時可保留已上傳圖片並混搭新增或移除。
  - **自適應傳送策略**：若新圖總 Base64 傳輸量 $\le 2.5\text{ MB}$，於 `createPost` / `updatePost` 單次原子寫入；若超過 $2.5\text{ MB}$，自動改以 `uploadImage` 逐張預上傳並顯示進度（`上傳圖片中 (X / Y)...`），避免單次請求過大。
- **卡片相簿與燈箱體驗**：
  - 卡片列表：1 張圖維持全寬 `.card-img`；2～4 張圖呈現拼貼網格；5～10 張圖於第 4 格顯示 `+N` 遮罩與右上角 `🖼️ X 張` 徽章。
  - 燈箱輪播：將同主題下每張卡片的多張圖片展平納入輪播序列，標題標示 `(圖 k/m)` 並於下方提供可點擊縮圖條。
  - Markdown 匯出：依序輸出該卡片所有附圖。
