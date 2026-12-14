# 北科學生議會｜常用連結

採用 GitHub Pages、Google 登入與議會獨立的 Supabase 專案。首頁下方的「網站管理」連至 `admin/`。日常更新連結不需要登入 GitHub。

## 更新首頁

1. 使用已授權的 Google 帳號登入。建議使用 Safari 或 Chrome。
2. 在「連結」新增或修改項目，按「儲存連結」。用箭頭排序、眼睛圖示切換顯示狀態。在「外觀」修改後記得儲存外觀。
3. 確認已存入雲端並核對手機預覽。若其他人已先存檔，請匯出手上的草稿，再重新載入並合併變更。
4. 按「發布」與「確認發布」。訪客重新開啟首頁便可讀到新版，隱藏項目留在草稿中。
5. 「統計」顯示今日、近七天、近三十天及累計點擊。以臺北時間換日，從啟用時開始計算。重複點擊會累計，瀏覽器阻擋、連線失敗或自動化流量都可能影響數字。
6. 「備份」可下載包含隱藏項目的 JSON。妥善保存，勿提交至公開儲存庫。匯入會替換共用草稿，請先備份。

## 成員交接

| 身分 | 草稿、外觀、預覽、統計及備份 | 發布 | 成員管理 |
| --- | --- | --- | --- |
| 編輯者 | 可以 | — | — |
| 發布者 | 可以 | 可以 | — |
| 最高管理員 | 可以 | 可以 | 可以 |

在「成員」輸入正確的 Google 主信箱，選擇權限後確認。系統不會寄信，請自行提供後台網址。若 Google 測試狀態擋下登入，請在 Google Auth Platform 的「目標對象」將成員加入測試使用者。

首次驗證後會綁定該帳號的 Google 識別碼。本人無法移除或降級自己。交接時先讓接任者登入確認，再由接任者移除上一屆的權限。僅使用可確認持有權的 Google 帳號，信箱重新配發時請重新核對。登入憑證只保留在頁面記憶體中，完成後請登出。連線失敗或登入逾時時請先匯出草稿。

## 技術維護

- GitHub Pages 使用 main 分支根目錄。網站不需打包。使用 Node.js 22 以上執行 `node --test tests/directory.test.mjs`。
- `assets/campus.svg` 與 `assets/taipei.svg` 依北科紅樓及正門外觀繪製。議會頭像為 `assets/congress.jpg`。圖示授權見 LICENSE-icons.txt。
- `data/links.json` 是初始的公開資料快照。網站讀取雲端已發布內容。修改資料格式時，請同步更新 `assets/common.js` 與 `backend/index.ts`，再重新部署函式。
- `backend/setup.sql` 只在全新資料庫初始化一次。請勿在使用中的資料庫重跑。初次設定時，在私人 SQL 編輯器執行 `insert into public.sc_members(email,role) values ('owner@example.org','owner');`，先替換為真正的小寫信箱。不要把名單或憑證寫進此儲存庫。
- 以 `backend/index.ts` 部署 Supabase Edge Function `council`。此函式自行核對 Google 簽章、發行者、用戶端、期限、nonce、信箱及帳號識別碼。只為此函式關閉舊版 Supabase JWT 檢查。三張資料表均啟用 RLS，訪客和一般客戶端不能直接讀寫。Supabase 金鑰只在伺服器端讀取。
- Google 公開用戶端 ID 位於 `admin/github.js`、`backend/index.ts`。換網域時，請同步更新 Google Auth Platform 的 JavaScript 來源與函式的來源清單，部署並驗證後再移除停用的舊來源。更換 Supabase 專案時，請同步調整 `assets/common.js` 與兩份 HTML 的 CSP。
- GitHub、Google Cloud、Supabase 的擁有權與網站「最高管理員」分開管理。交接時請分別確認這些平台的管理權限、聯絡信箱與備份。
