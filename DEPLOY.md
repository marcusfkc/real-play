# REAL PLAY — 人性試煉
四人、十回合，虛擬本金 100 萬。無需 GPS、無需註冊。Node.js 20+，零第三方 npm 依賴。

## 本地運行
`npm start`，瀏覽器開啟 http://localhost:3000 。同一 Wi-Fi 可用主機區域網 IP:3000；跨網絡須部署到公開 HTTPS 主機。用不同瀏覽器/私人視窗模擬不同玩家。

## 公開部署
將整個目錄放入自己的 Git repository，選用支援長駐 Node.js 程序的主機（例如 Render），設定啟動命令 `npm start`，環境採用 Node.js 20 或以上，服務會讀取 PORT。使用主機分配的 HTTPS 網址邀請朋友；主機需要維持單一實例，因為房間存於記憶體。未包含已部署網址，費用及免費額度以主機當時條款為準。

## 玩法
4 人輪換配對；每回合 60 秒談判、20 秒秘密選擇、15 秒揭曉（最後一輪直接結算）。逾時預設合作；同分並列勝出。所有行動結算後才公開；私訊只傳送雙方。房主可用規則型 AI 補足四人；公開配對需要有其他在線玩家，否則建立新等候房。每秒 HTTP 同步，不使用 WebSocket。重新整理可恢復同一分頁會話；關閉分頁後可能需要重新加入。房主離開等候房轉移給其他真人；遊戲開始後退出者逾時自動選擇。

## 限制
記憶體資料：重啟即清空，房間一小時無活動清除。未實作持久化排行榜、內置語音/視像、AI 談判聊天、秘密交易或突發事件；可另用語音通話軟件。公開配對未具備正式 moderation、帳戶、全域流量限制；只建議小型朋友測試。所有貨幣均為虛擬積分，無充值、提款或真錢。測試不是跨設備或公網測試。

## V2
2–4 人設定、可移除或補足 AI；三人全互動平均基本收益，兩人固定對手，四人輪換。連續互相合作獎勵 1/2/3 萬封頂；秘密契約單方違約賠 2 萬；復仇每局一次，雙方背叛時額外 2 萬；第十回合基本收益及獎勵翻倍，契約賠償固定。伺服器重啟會清空舊房間。

## V3 alpha
New route /syndicate, classic remains /. No external dependencies or paid services. 12 strategy cards, 10 roles, 3 modes, 2–10 players; direct WebRTC without TURN/STUN (same-network or compatible direct connections only, 5–10 private pairs only); text fallback. In-memory state, local browser stats. Not production hardened. Remaining: 36-card expansion, faction win rules, leadership elections, additional events, independent balancing, persistent leaderboards, reporting, reliable cross-network voice, real-device playtesting.
