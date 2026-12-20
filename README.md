![alt text](image.png)
# Eisenhower Matrix｜艾森豪矩陣任務管理

用原生 HTML、CSS、JavaScript 製作的任務管理工具。以艾森豪矩陣將任務分成「重要／緊急」四個象限，介面參考 Apple macOS 與「提醒事項」的設計風格。

🔗 **線上體驗**：https://github.com/jose43000878-hub/eisenhower-matrix

![screenshot](screenshot.png)

## 功能

- **四象限矩陣**：重要・不緊急、重要・緊急、不重要・不緊急、不重要・緊急
- **拖曳任務**：待分類區、四個象限、垃圾桶之間自由拖曳
- **群組 ＞ 專案 ＞ 任務 ＞ 分支任務**：左側欄管理，專案可自訂顏色，可縮排成分支任務
- **圓形勾選框**：勾選後以專案顏色填滿
- **垃圾桶**：拖入即完成並封存，可還原，清空前會二次確認
- **完成統計**：本月／今年完成任務圓餅圖，可依專案或群組檢視
- **個人化設定**：三種字體大小、深色／淺色主題
- **自動儲存**：資料保存在瀏覽器，重新整理不會遺失
- **響應式版面**：支援桌面、平板、手機

## 在本機執行

需要安裝 [Python 3](https://www.python.org/)。

- **Windows**：雙擊 `start.bat`
- 或在資料夾中執行：

  ```
  python server.py
  ```

  然後開啟 http://localhost:8000/

## 專案結構

```
eisenhower-matrix/
├── index.html    頁面結構
├── style.css     介面與動畫
├── script.js     任務、拖曳、儲存、統計等邏輯
├── server.py     本機啟動器（Python 內建 http.server）
└── start.bat     Windows 一鍵啟動
```

## 技術

HTML5 Drag and Drop、LocalStorage、SVG（手繪圓餅圖）、CSS Variables（主題切換）、Media Queries。沒有使用任何框架或函式庫，也沒有後端。

## 資料與隱私

所有資料只存在你自己的瀏覽器（LocalStorage），不會上傳到任何伺服器。不同裝置與瀏覽器之間**不會同步**，清除瀏覽器資料時也會一併刪除。