# 北科學生議會｜常用連結

這是一個可以放在 Instagram 個人簡介的連結首頁。首頁和後台都使用原生 HTML、CSS 與 JavaScript，直接放到 GitHub Pages 即可使用。GitHub 儲存庫負責保存已發布內容和版本紀錄，無需建置或架設另一台伺服器。

## 第一次上線

1. 將本專案的內容放在 GitHub 儲存庫的 main 分支根目錄。確認根目錄可以看到 index.html、admin、assets、data。
2. 開啟儲存庫的 **Settings → Pages**。在 **Build and deployment** 選 **Deploy from a branch**，指定 **main / (root)**，按 **Save**。
3. 待 Pages 顯示 **Visit site** 後，開啟首頁，確認三個分類與外部連結。從頁尾「網站管理」開啟後台，也可以在首頁網址結尾加上 `admin/`。

專案使用相對網址，支援 `https://帳號.github.io/儲存庫/`。若部署到自訂網域，請在 `admin/github.js` 的 options.repository 填入 `帳號/儲存庫`。若預設分支不是 main，請同步調整 options.branch。勿將密碼、金鑰或權杖放進此檔。

## 日常編輯與發布

1. **管理連結**　按「新增連結」或點擊現有標題。分類可輸入任意名稱，首頁按第一筆顯示的順序排列各類別。使用上下按鈕排序、眼睛按鈕隱藏或顯示。連結會開啟新分頁，請貼完整網址。
2. **首頁外觀**　可更換頭像、名稱、英文、標語、Instagram 及配色。更換頭像時會在裝置中裁成正方形。點「儲存外觀」寫入草稿。首頁中 Instagram 資訊卡的網址可在「管理連結」另行更改。
3. **先預覽**　大螢幕右側可直接查看效果，手機按「預覽」。儲存草稿後關閉分頁，使用同一瀏覽器再開啟即可繼續。無痕模式、清除網站資料、更換裝置或網域可能會失去草稿。
4. **發布**　按右上「發布」，再選下列其中一種方式。唯有具備目標儲存庫寫入權限的管理員能實際更新首頁。任何人都可開啟靜態編輯器、修改自己裝置的副本。沒有共用密碼，也沒有存放私密內容的伺服器。
5. 等 GitHub Pages 完成部署，重整首頁確認。外部表單與雲端硬碟的共用權限由原單位維護，上線前請確認同學可開啟。首頁所列學權服務由學生會提供。

### 方式一　使用 GitHub 網頁

按「下載發布檔 links.json」，再從「使用 GitHub 網頁提交」前往專案的 data 資料夾。以 GitHub 帳號登入，確認檔名是 `links.json`，覆蓋原檔後按 **Commit changes**。若需多人審核，可先提交到新分支再開 Pull Request。提交前請先比對遠端版本，避免覆蓋其他人剛完成的更改。

### 方式二　從後台直接提交

在自己管理且已確認的網站使用。由管理者在 GitHub 的 **Settings → Developer settings → Personal access tokens → Fine-grained tokens** 建立有期限的授權，將 Repository access 限定在這個專案，給予 Contents 的 Read and write 權限。只在自有後台的發布視窗填入，按「確認發布至 GitHub」。權杖僅用於當次直接向 GitHub API 讀寫，程式不將它寫入本機儲存空間或專案。不要分享權杖或將它貼在訊息、網址、程式中。交接、遺失或懷疑外洩時，立即在 GitHub 撤銷。

後台會先比對 GitHub 的最新版，再以檔案 SHA 提交。版本不一致時請先匯出草稿，重新載入網站版本後手動合併內容。若分支受到保護，請改用網頁提交和 Pull Request。

## 備份、交接與移轉

- 「備份與還原」可匯出含隱藏連結的完整 JSON，請保存在團隊管理的位置。發布檔只包含目前顯示的項目。已經發布過的內容即使從首頁移除，也可能留在 Git 歷史紀錄中。請勿放個資或內部資料。
- 移轉前請先匯出草稿。取得議會 GitHub 權限後，可使用儲存庫 Settings → General → Transfer ownership。確認新擁有者接受移轉，檢查 Pages、分支與帳號權限，並測試新網址、連結和後台。若搬到另一個 GitHub Pages 位址，後台會根據網址推斷新專案，請核對發布視窗的目的地。
- 在新網址匯入草稿，檢查後發布。更新 Instagram 個人簡介、QR Code 和其他對外網址，撤銷原帳號的權杖。若有自訂網域，請一併調整網域和後台設定。
- 需復原已發布版本時，到 data/links.json 的 History 下載正確版本，從後台匯入，確認後再發布。

## 開發與維護

以 Python 3 在專案根目錄執行 `python -m http.server 8000 --bind 127.0.0.1`，用瀏覽器開啟 `http://127.0.0.1:8000/` 或 `http://127.0.0.1:8000/admin/`。本機會提供下載發布檔，不會直接向遠端寫入。使用 Node.js 22 以上可執行 `node --test tests/directory.test.mjs`，不必安裝套件。

| 路徑 | 內容 |
| --- | --- |
| index.html、assets/home.js | 公開頁入口 |
| data/links.json | 已發布的外觀與連結 |
| assets/common.js、assets/style.css | 表單驗證、分類導覽、分享與版面 |
| assets/campus.svg、taipei.svg、sky.svg、grain.svg | 校園意象、臺北天際線與紙感紋理 |
| admin/index.html、admin/admin.js、admin/admin.css | 編輯介面與本機草稿 |
| admin/github.js | 儲存庫解析、發布檔、GitHub 提交及版本比對 |

圖示使用 Lucide，授權見 LICENSE-icons.txt。頭像、標語與議會專題來自 [北科學生議會](https://www.instagram.com/ntut_sc/)。學權、自治法規及財務入口取自 [北科學生自治會公開連結](https://linktr.ee/ntut.su)。示意校景僅供版面裝飾。
