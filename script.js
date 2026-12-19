/* ==========================================
   1. 資料：所有任務都存在這個陣列裡
   ========================================== */
let tasks = [];          // 任務清單（陣列 = 一排東西）
let editingId = null;    // 目前正在修改哪一張便條紙（null = 沒有）
let completedTasks = []; // 已完成任務的紀錄（拖到垃圾桶的任務會放這裡）
let draggedId = null;    // 目前正在拖曳的任務編號（null = 沒有在拖）
let lastMovedId = null;  // 剛剛被放下的任務編號（用來播放彈出動畫）
let lastToggledId = null; // 剛剛被勾選的任務編號（用來播放勾選動畫）
let settings = {         // 使用者的設定
  fontSize: "medium",    // small / medium / large
  theme: "dark"          // dark / light
};
let groups = [];         // 群組：{ id, name }
let projects = [];       // 專案：{ id, groupId, name, color }
let selection = { type: "all", id: null };   // 左側目前選的範圍：all / group / project
let entityDraft = null;    // 正在編輯的群組／專案的暫存資料
let pendingConfirm = null; // 確認視窗按「確定」後要執行的動作
let completionLog = [];       // 完成紀錄：清空垃圾桶後仍保留 { projectId, completedAt }
let statsPeriod = "month";    // 統計範圍：month（本月）或 year（今年）
let statsGroupBy = "project"; // 統計方式：project（依專案）或 group（依群組）
/* ==========================================
   2. 抓取網頁上的元素（之後要操作它們）
   ========================================== */
const dateInput   = document.getElementById("task-date");
const timeInput   = document.getElementById("task-time");
const nameInput   = document.getElementById("task-name");
const addBtn      = document.getElementById("add-btn");
const inboxList   = document.querySelector(".inbox");
const inboxCount  = document.getElementById("inbox-count");
const totalCount  = document.getElementById("total-count");
const currentDate = document.getElementById("current-date");
const quadrantEls = document.querySelectorAll(".quadrant");
const trashZone   = document.getElementById("trash-zone");
const trashIcon   = trashZone.querySelector(".trash-icon");
const trashBadge  = document.getElementById("trash-badge");
const settingsBtn   = document.getElementById("settings-btn");
const settingsModal = document.getElementById("settings-modal");
const settingsClose = document.getElementById("settings-close");
const fontOptions   = document.getElementById("font-options");
const themeOptions  = document.getElementById("theme-options");
const completedList = document.getElementById("completed-list");
const emptyTrashBtn = document.getElementById("empty-trash-btn");
const statTotal     = document.getElementById("stat-total");
const statCompleted = document.getElementById("stat-completed");
const confirmModal  = document.getElementById("confirm-modal");
const confirmText   = document.getElementById("confirm-text");
const confirmCancel = document.getElementById("confirm-cancel");
const confirmOk     = document.getElementById("confirm-ok");
const saveStatus    = document.getElementById("save-status");
const pageTitle   = document.getElementById("page-title");
const sidebarList = document.getElementById("sidebar-list");
const addGroupBtn      = document.getElementById("add-group-btn");
const addProjectBtn    = document.getElementById("add-project-btn");
const confirmTitle     = document.getElementById("confirm-title");
const entityModal      = document.getElementById("entity-modal");
const entityTitle      = document.getElementById("entity-title");
const entityName       = document.getElementById("entity-name");
const entityGroupField = document.getElementById("entity-group-field");
const entityGroup      = document.getElementById("entity-group");
const entityColorField = document.getElementById("entity-color-field");
const entityColors     = document.getElementById("entity-colors");
const entityDelete     = document.getElementById("entity-delete");
const entityCancel     = document.getElementById("entity-cancel");
const entitySave       = document.getElementById("entity-save");
const taskProject      = document.getElementById("task-project");
const statsPeriodEl  = document.getElementById("stats-period");
const statsGroupByEl = document.getElementById("stats-groupby");
const statsBody      = document.getElementById("stats-body");

/* ==========================================
   3. 小工具函式
   ========================================== */

// 數字補零：5 變成 "05"
function pad(n) {
  return String(n).padStart(2, "0");
}

// 取得今天日期，格式 2026-12-18
function getTodayString() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// 取得現在時間，格式 14:30
function getNowTimeString() {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// 防止使用者輸入的文字被當成 HTML 程式碼（安全措施）
function escapeHTML(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// 讓輸入框閃一下紅框，提示「這裡不能空白」
function showInputError(input) {
  input.classList.add("input-error");
  input.focus();
  setTimeout(() => input.classList.remove("input-error"), 600);
}

/* ==========================================
   4. 產生便條紙的 HTML
   ========================================== */

// 查某個專案的顏色（找不到就用預設色）
function getProjectColor(projectId) {
  const project = projects.find(p => p.id === projectId);
  return project ? project.color : DEFAULT_COLOR;
}

// 一般狀態的便條紙
function createNormalCard(task) {
  const classes = [
    "task-card",
    task.done ? "is-done" : "",
    task.id === lastMovedId ? "just-dropped" : "",
    task.id === lastToggledId && task.done ? "just-checked" : ""
  ].join(" ");

  // 分支任務不能單獨拖曳（它會跟著主任務走）
  const draggable = task.parentId ? "false" : "true";

  // 主任務顯示分支的完成進度，例如「分支 1/3」
  const children = tasks.filter(t => t.parentId === task.id);
  const progress = children.length
    ? ` · 分支 ${children.filter(c => c.done).length}/${children.length}`
    : "";

  // 縮排按鈕：分支任務顯示「←」，可以縮排的主任務顯示「→」
  let indentButton = "";
  if (task.parentId) {
    indentButton = `<button type="button" class="icon-btn" data-action="outdent" title="取消縮排">←</button>`;
  } else if (findIndentParent(task)) {
    indentButton = `<button type="button" class="icon-btn" data-action="indent" title="縮排：變成上一個任務的分支">→</button>`;
  }

  return `
    <div class="${classes}" data-id="${task.id}" draggable="${draggable}"
         style="--check-color: ${getProjectColor(task.projectId)}">
      <div class="task-main">
        <input type="checkbox" class="task-check" data-action="toggle"
               ${task.done ? "checked" : ""}>
        <div class="task-info">
          <p class="task-title">${escapeHTML(task.name)}</p>
          <p class="task-meta">${task.date} · ${task.time}${progress}</p>
        </div>
      </div>
      <div class="task-actions">
        ${indentButton}
        <button type="button" class="icon-btn" data-action="edit" title="修改">✎</button>
        <button type="button" class="icon-btn danger" data-action="delete" title="刪除">✕</button>
      </div>
    </div>
  `;
}

// 修改狀態的便條紙（裡面是輸入框）
function createEditCard(task) {
  return `
    <div class="task-card editing" data-id="${task.id}">
      <div class="task-edit">
        <input type="text" class="edit-name" value="${escapeHTML(task.name)}" maxlength="100">
        <div class="edit-row">
          <input type="date" class="edit-date" value="${task.date}">
          <input type="time" class="edit-time" value="${task.time}">
        </div>
        <div class="edit-buttons">
          <button type="button" class="small-btn" data-action="cancel">取消</button>
          <button type="button" class="small-btn primary" data-action="save">儲存</button>
        </div>
      </div>
    </div>
  `;
}

function createCard(task) {
  return task.id === editingId ? createEditCard(task) : createNormalCard(task);
}

/* ==========================================
   5. 畫面更新：根據 tasks 陣列重畫所有任務
   ========================================== */

// 把「屬於某個區域」的任務畫進那個區域
// 把「屬於某個區域」的任務畫進那個區域
function renderList(listEl, quadrantId, emptyMessage) {
  const items = getVisibleTasks().filter(task => task.quadrant === quadrantId);

  if (items.length === 0) {
    listEl.innerHTML = `<p class="empty-text">${emptyMessage}</p>`;
    return 0;
  }

  const scopeProjects = getOrderedScopeProjects();

  // 只看單一專案：不需要分組標題，直接列出
  if (scopeProjects.length <= 1) {
    listEl.innerHTML = createTaskTrees(items);
    return items.length;
  }

  // 看群組或全部：依專案分組，每組有標題，組與組之間有分隔線
  let html = "";
  scopeProjects.forEach(project => {
    const projectItems = items.filter(task => task.projectId === project.id);
    if (projectItems.length === 0) return;

    html += `
      <section class="project-section">
        <h4 class="project-label">
          <span class="color-dot" style="background-color: ${project.color}"></span>
          <span class="project-label-text">${escapeHTML(getProjectLabel(project))}</span>
        </h4>
        ${createTaskTrees(projectItems)}
      </section>
    `;
  });

  listEl.innerHTML = html;
  return items.length;
}

function render() {
  // 右側待分類區
  const inboxTotal = renderList(inboxList, "inbox", "新增的任務會先出現在這裡");
  inboxCount.textContent = inboxTotal;

  // 四個象限
  quadrantEls.forEach(quadrant => {
    const id = quadrant.dataset.quadrant;
    const listEl = quadrant.querySelector(".task-list");
    const countEl = quadrant.querySelector(".count");
    countEl.textContent = renderList(listEl, id, "把任務拖曳到這裡");
  });

  // 頂部任務總數
    totalCount.textContent = `任務 ${getVisibleTasks().length}`;

  // 垃圾桶右上角的已完成數量
    trashBadge.textContent = completedTasks.length;
  trashBadge.classList.toggle("show", completedTasks.length > 0);
  
  // 左側欄與標題
  renderSidebar();
  renderHeader();
  renderProjectSelect();

    // 同步更新設定視窗裡的數字和已完成清單
  renderSettings();


  // 每次畫面更新，就順便存檔（所有操作都會經過這裡）
  saveData();
}

/* ==========================================
   6. 任務的動作：新增、勾選、修改、刪除
   ========================================== */

function addTask() {
  const name = nameInput.value.trim();   // trim() 去掉前後空白

  if (name === "") {
    showInputError(nameInput);           // 名稱不可為空
    return;
  }

  // 新任務放進「下拉選單選的專案」
  const projectId = Number(taskProject.value);
  if (!projects.some(p => p.id === projectId)) {
    alert("請先選擇專案。");
    return;
  }

  const task = {
    id: Date.now(),
    name: name,
    date: dateInput.value || getTodayString(),
    time: timeInput.value || getNowTimeString(),
    projectId: projectId,
    quadrant: "inbox",
    done: false
  };

  tasks.push(task);

  // 如果新任務的專案不在目前看的範圍裡，就切換過去，讓你馬上看到它
  if (!getScopeProjects().some(p => p.id === projectId)) {
    selection = { type: "project", id: projectId };
  }

  nameInput.value = "";                  // 新增後清空名稱
  nameInput.focus();
  render();
}

function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  task.done = !task.done;                // true 變 false，false 變 true

  if (task.done) {
    task.completedAt = Date.now();       // 完成：記下完成時間
  } else {
    delete task.completedAt;             // 取消完成：刪掉完成時間
  }

  lastToggledId = id;                    // 讓這張卡片播放勾選動畫
  render();
  lastToggledId = null;                  // 動畫只播一次
}

function startEdit(id) {
  editingId = id;
  render();
}

function cancelEdit() {
  editingId = null;
  render();
}

function saveEdit(id, card) {
  const nameEl = card.querySelector(".edit-name");
  const name = nameEl.value.trim();

  if (name === "") {
    showInputError(nameEl);
    return;
  }

  const task = tasks.find(t => t.id === id);
  task.name = name;
  task.date = card.querySelector(".edit-date").value || task.date;
  task.time = card.querySelector(".edit-time").value || task.time;

  editingId = null;
  render();
}

function deleteTask(id) {
  const childCount = tasks.filter(t => t.parentId === id).length;
  const message = childCount > 0
    ? `確定要刪除這個任務嗎？它的 ${childCount} 個分支任務也會一併刪除。`
    : "確定要刪除這個任務嗎？";

  if (!confirm(message)) return;

  // 留下「不是它自己、也不是它的分支」的任務
  tasks = tasks.filter(t => t.id !== id && t.parentId !== id);
  render();
}

/* ==========================================
   7. 事件：偵測使用者的操作
   ========================================== */

// 按下「新增任務」按鈕
addBtn.addEventListener("click", addTask);

// 在名稱欄按 Enter 也可以新增
nameInput.addEventListener("keydown", event => {
  if (event.key === "Enter" && !isImeComposing(event)) addTask();
});

// 便條紙上的按鈕（勾選、修改、刪除、儲存、取消）
// 因為便條紙會一直重畫，所以我們監聽整個網頁，再看點到的是誰
document.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const card = button.closest(".task-card");
  const id = Number(card.dataset.id);

  switch (button.dataset.action) {
    case "toggle":  toggleTask(id);  break;
    case "edit":    startEdit(id);   break;
    case "delete":  deleteTask(id);  break;
    case "save":    saveEdit(id, card); break;
    case "cancel":  cancelEdit();    break;
    case "indent":  indentTask(id);  break;
    case "outdent": outdentTask(id); break;
  }
});

// 修改狀態下：Enter = 儲存，Esc = 取消
document.addEventListener("keydown", event => {
  if (!event.target.classList.contains("edit-name")) return;
  if (isImeComposing(event)) return;
  const card = event.target.closest(".task-card");

  if (event.key === "Enter") saveEdit(Number(card.dataset.id), card);
  if (event.key === "Escape") cancelEdit();
});
/* ==========================================
   7.5 拖曳功能（Phase 4 新增）
   ========================================== */

// 把任務移到另一個區域（"inbox" 或 "1"～"4"）
function moveTask(id, quadrant) {
  const task = tasks.find(t => t.id === id);
  if (!task || task.parentId || task.quadrant === quadrant) return;   // 分支不能單獨搬家

  task.quadrant = quadrant;
  tasks.forEach(t => {                       // 它的分支任務一起搬
    if (t.parentId === id) t.quadrant = quadrant;
  });

  lastMovedId = id;
  render();
  lastMovedId = null;
}

// 拖到垃圾桶：完成任務（連同它的分支一起移到已完成紀錄）
function completeTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task || task.parentId) return;

  // family = 主任務 + 它所有的分支
  const family = tasks.filter(t => t.id === id || t.parentId === id);
  const now = Date.now();
  family.forEach(t => {
    t.done = true;
    if (!t.completedAt) t.completedAt = now;
  });

  completedTasks.push(...family);
  tasks = tasks.filter(t => !family.includes(t));
  render();
  playTrashAnimation();
}

// 垃圾桶的完成動畫：跳一下 + 圖示變成 ✓
function playTrashAnimation() {
  trashZone.classList.add("trash-success");
  trashIcon.textContent = "✓";
  setTimeout(() => {
    trashZone.classList.remove("trash-success");
    trashIcon.textContent = "🗑";
  }, 700);
}

// 找出「滑鼠現在指著哪個可以放東西的區域」
function getDropZone(event) {
  if (!(event.target instanceof Element)) return null;
  return event.target.closest(".quadrant, .inbox, .trash-zone");
}

// 清除所有高亮效果
function clearHighlights() {
  document.querySelectorAll(".drag-over").forEach(el => {
    el.classList.remove("drag-over");
  });
}

// 1) 開始拖曳
document.addEventListener("dragstart", event => {
  if (!(event.target instanceof Element)) return;
  const card = event.target.closest(".task-card");
  if (!card) return;

  draggedId = Number(card.dataset.id);
  event.dataTransfer.setData("text/plain", String(draggedId)); // Firefox 需要這行
  event.dataTransfer.effectAllowed = "move";

  // 稍微延遲一下再變半透明，拖曳時才會看到完整的卡片
  setTimeout(() => card.classList.add("dragging"), 0);
});

// 2) 拖曳經過某個區域
document.addEventListener("dragover", event => {
  if (draggedId === null) return;
  const zone = getDropZone(event);
  if (!zone) return;

  event.preventDefault();                  // 沒有這行，瀏覽器不允許「放下」
  event.dataTransfer.dropEffect = "move";

  if (!zone.classList.contains("drag-over")) {
    clearHighlights();
    zone.classList.add("drag-over");       // 目標區域高亮
  }
});

// 3) 拖曳離開某個區域
document.addEventListener("dragleave", event => {
  const zone = getDropZone(event);
  // 只有「真的離開整個區域」才取消高亮（移到區域內的子元素不算）
  if (zone && !zone.contains(event.relatedTarget)) {
    zone.classList.remove("drag-over");
  }
});

// 4) 放下
document.addEventListener("drop", event => {
  if (draggedId === null) return;
  const zone = getDropZone(event);
  if (!zone) return;

  event.preventDefault();
  clearHighlights();

  const id = draggedId;
  draggedId = null;

  if (zone.classList.contains("trash-zone")) {
    completeTask(id);                       // 垃圾桶 = 完成
  } else {
    moveTask(id, zone.dataset.quadrant);    // 其他區域 = 移動
  }
});

// 5) 拖曳結束（包含「按 Esc 取消」或「放在沒有效的地方」）
document.addEventListener("dragend", () => {
  draggedId = null;
  clearHighlights();
  document.querySelectorAll(".dragging").forEach(el => {
    el.classList.remove("dragging");
  });
});
/* ==========================================
   7.6 設定功能（Phase 5 新增）
   ========================================== */

// 三種字體大小對應的實際數值
const FONT_SIZES = {
  small: "14px",
  medium: "16px",
  large: "18px"
};

// 把 settings 套用到畫面上
function applySettings() {
  // 字體大小：改掉 CSS 變數 --font-size，整個介面會跟著縮放
  document.documentElement.style.setProperty("--font-size", FONT_SIZES[settings.fontSize]);

  // 主題：在 <html> 上貼 data-theme 標籤，CSS 會根據它換顏色
  document.documentElement.dataset.theme = settings.theme;

  // 讓目前選中的按鈕亮起來
  fontOptions.querySelectorAll("button").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.font === settings.fontSize);
  });
    themeOptions.querySelectorAll("button").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.setTheme === settings.theme);
  });

  saveData();   // 設定改變也要存
}

// 更新設定視窗裡的統計數字和「已完成清單」
function renderSettings() {
  statTotal.textContent = tasks.length;
  statCompleted.textContent = completedTasks.length;
  emptyTrashBtn.disabled = completedTasks.length === 0;   // 沒東西可清就把按鈕變灰
    renderStats();       // 更新統計圖

  if (completedTasks.length === 0) {
    completedList.innerHTML = `<p class="empty-text">還沒有已完成的任務</p>`;
    return;
  }

  // 清單只列出「主任務」，它的分支任務顯示在底下
  const ids = completedTasks.map(t => t.id);
  const topLevel = completedTasks.filter(t => !t.parentId || !ids.includes(t.parentId));

  // [...topLevel].reverse()：複製一份再反轉，讓最新完成的排最上面
  completedList.innerHTML = [...topLevel].reverse().map(task => {
    const children = completedTasks.filter(t => t.parentId === task.id);
    return `
      <div class="completed-item">
        <div class="completed-info">
          <p class="task-title">${escapeHTML(task.name)}</p>
          <p class="task-meta">${task.date} · ${task.time}</p>
          ${children.map(child => `
            <p class="task-meta completed-sub">└ ${escapeHTML(child.name)}</p>
          `).join("")}
        </div>
        <button type="button" class="small-btn" data-restore="${task.id}">還原</button>
      </div>
    `;
  }).join("");
}

// 打開、關閉視窗
function openModal(modal) {
  modal.classList.add("open");
}

function closeModal(modal) {
  modal.classList.remove("open");
}

// 還原已完成任務：連同分支一起放回原本的區域，並變回「未完成」
function restoreTask(id) {
  const task = completedTasks.find(t => t.id === id);
  if (!task) return;

  task.parentId = null;      // 被單獨還原的一定是主任務
  const family = completedTasks.filter(t => t.id === id || t.parentId === id);

  completedTasks = completedTasks.filter(t => !family.includes(t));
  family.forEach(t => {
    t.done = false;
    delete t.completedAt;
  });
  tasks.push(...family);
  render();
}

// 第一步：問使用者「確定嗎？」
function askEmptyTrash() {
  askConfirm({
    title: "確定要清空垃圾桶嗎？",
    text: `將永久刪除 ${completedTasks.length} 個已完成任務，此動作無法復原。`,
    okLabel: "確定清空",
    onOk: emptyTrash
  });
}

// 第二步：使用者按了「確定清空」，才真的刪掉
function emptyTrash() {
  // 先把完成紀錄留下來（只留專案和完成時間），統計圖才不會因為清空而變少
  completedTasks.forEach(task => {
    completionLog.push({
      projectId: task.projectId,
      completedAt: task.completedAt
    });
  });

  completedTasks = [];
  closeModal(confirmModal);
  render();
}

/* ----- 設定視窗的事件 ----- */

// 開啟設定視窗
settingsBtn.addEventListener("click", () => {
  renderSettings();
  openModal(settingsModal);
});

// 關閉設定視窗：按 ✕，或點視窗外面的暗色背景
settingsClose.addEventListener("click", () => closeModal(settingsModal));
settingsModal.addEventListener("click", event => {
  if (event.target === settingsModal) closeModal(settingsModal);
});

// 確認視窗：取消、確定、點背景
confirmCancel.addEventListener("click", () => closeModal(confirmModal));
confirmOk.addEventListener("click", () => {
  if (pendingConfirm) pendingConfirm();   // 執行「事先存起來的動作」
});
confirmModal.addEventListener("click", event => {
  if (event.target === confirmModal) closeModal(confirmModal);
});

// 按 Esc：由上到下依序關閉（確認視窗 → 編輯視窗 → 設定視窗）
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (confirmModal.classList.contains("open")) {
    closeModal(confirmModal);
  } else if (entityModal.classList.contains("open")) {
    closeModal(entityModal);
  } else if (settingsModal.classList.contains("open")) {
    closeModal(settingsModal);
  }
});

// 選字體大小
fontOptions.addEventListener("click", event => {
  const btn = event.target.closest("button");
  if (!btn) return;
  settings.fontSize = btn.dataset.font;
  applySettings();
});

// 選主題
themeOptions.addEventListener("click", event => {
  const btn = event.target.closest("button");
  if (!btn) return;
  settings.theme = btn.dataset.setTheme;
  applySettings();
});

// 還原按鈕、清空按鈕
completedList.addEventListener("click", event => {
  const btn = event.target.closest("[data-restore]");
  if (!btn) return;
  restoreTask(Number(btn.dataset.restore));
});

emptyTrashBtn.addEventListener("click", askEmptyTrash);
/* ==========================================
   7.7 資料保存：LocalStorage（Phase 8A 升級版）
   ========================================== */

// 名稱不變，這樣你之前存的舊資料會被自動升級，不會消失
const STORAGE_KEY = "eisenhower-matrix-v1";

const VALID_QUADRANTS = ["inbox", "1", "2", "3", "4"];
const DEFAULT_COLOR = "#5b8def";

function isValidTask(task) {
  return (
    task !== null &&
    typeof task === "object" &&
    typeof task.id === "number" &&
    typeof task.name === "string"
  );
}

function isValidGroup(group) {
  return (
    group !== null &&
    typeof group === "object" &&
    typeof group.id === "number" &&
    typeof group.name === "string"
  );
}

function isValidProject(project) {
  return (
    project !== null &&
    typeof project === "object" &&
    typeof project.id === "number" &&
    typeof project.groupId === "number" &&
    typeof project.name === "string"
  );
}

function cleanTask(task) {
  const cleaned = {
    ...task,
    date: typeof task.date === "string" ? task.date : getTodayString(),
    time: typeof task.time === "string" ? task.time : getNowTimeString(),
    quadrant: VALID_QUADRANTS.includes(task.quadrant) ? task.quadrant : "inbox",
    done: task.done === true
  };

  // 已完成的任務一定要有完成時間（舊資料沒有，就用「現在」補上）
  if (cleaned.done && typeof cleaned.completedAt !== "number") {
    cleaned.completedAt = Date.now();
  }
  return cleaned;
}

function cleanProject(project) {
  return {
    id: project.id,
    groupId: project.groupId,
    name: project.name,
    // 顏色必須是 #rrggbb 格式，否則用預設色（避免亂塞東西進畫面）
    color: /^#[0-9a-f]{6}$/i.test(project.color) ? project.color : DEFAULT_COLOR
  };
}

// 確保資料結構完整：沒有群組就補一個、任務沒有專案就補上……
function ensureStructure() {
  if (groups.length === 0) {
    groups = [{ id: Date.now(), name: "我的群組" }];
  }
  if (projects.length === 0) {
    projects = [{
      id: Date.now() + 1,
      groupId: groups[0].id,
      name: "一般任務",
      color: DEFAULT_COLOR
    }];
  }

  // 專案指到不存在的群組 → 放進第一個群組
  projects.forEach(project => {
    if (!groups.some(g => g.id === project.groupId)) {
      project.groupId = groups[0].id;
    }
  });

  // 任務指到不存在的專案（包含舊資料沒有 projectId）→ 放進第一個專案
  const fixTasks = list => list.forEach(task => {
    if (!projects.some(p => p.id === task.projectId)) {
      task.projectId = projects[0].id;
    }
  });
  fixTasks(tasks);
  fixTasks(completedTasks);

  // 左側選的範圍已經不存在 → 回到「全部」
  const selectionOk =
    selection.type === "all" ||
    (selection.type === "group" && groups.some(g => g.id === selection.id)) ||
    (selection.type === "project" && projects.some(p => p.id === selection.id));
    if (!selectionOk) {
    selection = { type: "all", id: null };
  }

  // 分支任務檢查：主任務必須存在、只能一層、專案和象限要和主任務一致
  const fixSubtasks = list => {
    const ids = list.map(t => t.id);

    // 第一步：找不到主任務的（或舊資料沒有 parentId 的），一律變成主任務
    list.forEach(t => {
      if (!ids.includes(t.parentId)) t.parentId = null;
    });

    // 第二步：主任務自己不能也是別人的分支；分支要和主任務同專案、同象限
    list.forEach(t => {
      if (t.parentId === null) return;
      const parent = list.find(p => p.id === t.parentId);
      if (parent.parentId !== null) {
        t.parentId = null;
        return;
      }
      t.projectId = parent.projectId;
      t.quadrant = parent.quadrant;
    });
  };
   fixSubtasks(tasks);
  fixSubtasks(completedTasks);

  // 完成紀錄：專案已經不存在的，就丟掉
  completionLog = completionLog.filter(entry =>
    projects.some(p => p.id === entry.projectId)
  );
}

// 存檔
function saveData() {
  try {
        const data = {
      version: 2,
      groups,
      projects,
      tasks,
      completedTasks,
      completionLog,
      settings,
      selection
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

    saveStatus.textContent = `已開啟 · ${new Date().toLocaleTimeString("zh-TW")}`;
    saveStatus.classList.remove("save-error");
  } catch (error) {
    saveStatus.textContent = "儲存失敗";
    saveStatus.classList.add("save-error");
    console.error("儲存失敗：", error);
  }
}

// 讀檔
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;

    const data = JSON.parse(raw);

    if (Array.isArray(data.groups)) {
      groups = data.groups.filter(isValidGroup);
    }
    if (Array.isArray(data.projects)) {
      projects = data.projects.filter(isValidProject).map(cleanProject);
    }
    if (Array.isArray(data.tasks)) {
      tasks = data.tasks.filter(isValidTask).map(cleanTask);
    }
        if (Array.isArray(data.completedTasks)) {
      // 垃圾桶裡的任務一律視為「已完成」
      completedTasks = data.completedTasks
        .filter(isValidTask)
        .map(task => cleanTask({ ...task, done: true }));
    }
        if (Array.isArray(data.completionLog)) {
      completionLog = data.completionLog.filter(entry =>
        entry !== null &&
        typeof entry === "object" &&
        typeof entry.projectId === "number" &&
        typeof entry.completedAt === "number"
      );
    }
    if (data.settings) {
      if (FONT_SIZES[data.settings.fontSize]) {
        settings.fontSize = data.settings.fontSize;
      }
      if (data.settings.theme === "dark" || data.settings.theme === "light") {
        settings.theme = data.settings.theme;
      }
    }
    if (data.selection && ["all", "group", "project"].includes(data.selection.type)) {
      selection = {
        type: data.selection.type,
        id: typeof data.selection.id === "number" ? data.selection.id : null
      };
    }
  } catch (error) {
    console.error("讀取失敗，使用預設資料：", error);
  }
}
/* ==========================================
   7.8 左側欄與範圍篩選（Phase 8A 新增）
   ========================================== */

// 目前選的範圍裡，包含哪些專案？
function getScopeProjects() {
  if (selection.type === "project") {
    return projects.filter(p => p.id === selection.id);
  }
  if (selection.type === "group") {
    return projects.filter(p => p.groupId === selection.id);
  }
  return projects;   // "all"：全部專案
}

// 目前範圍裡看得到的任務
function getVisibleTasks() {
  const projectIds = getScopeProjects().map(p => p.id);
  return tasks.filter(task => projectIds.includes(task.projectId));
}

// 算某幾個專案底下有幾個任務
function countTasks(projectIds) {
  return tasks.filter(task => projectIds.includes(task.projectId)).length;
}

// 畫出左側欄
function renderSidebar() {
  const isActive = (type, id) =>
    selection.type === type && selection.id === id ? "active" : "";

  let html = `
    <button type="button" class="nav-item nav-all ${isActive("all", null)}" data-nav="all">
      <span class="nav-name">全部任務</span>
      <span class="nav-count">${tasks.length}</span>
    </button>
  `;

  groups.forEach(group => {
    const groupProjects = projects.filter(p => p.groupId === group.id);
    const groupCount = countTasks(groupProjects.map(p => p.id));

    html += `
      <div class="nav-group">
        <div class="nav-row">
          <button type="button" class="nav-item nav-group-title ${isActive("group", group.id)}"
                  data-nav="group" data-id="${group.id}">
            <span class="nav-name">${escapeHTML(group.name)}</span>
            <span class="nav-count">${groupCount}</span>
          </button>
          <button type="button" class="icon-btn nav-edit"
                  data-edit="group" data-id="${group.id}" title="編輯群組">✎</button>
        </div>
    `;

    groupProjects.forEach(project => {
      html += `
        <div class="nav-row">
          <button type="button" class="nav-item nav-project ${isActive("project", project.id)}"
                  data-nav="project" data-id="${project.id}">
            <span class="color-dot" style="background-color: ${project.color}"></span>
            <span class="nav-name">${escapeHTML(project.name)}</span>
            <span class="nav-count">${countTasks([project.id])}</span>
          </button>
          <button type="button" class="icon-btn nav-edit"
                  data-edit="project" data-id="${project.id}" title="編輯專案">✎</button>
        </div>
      `;
    });

    html += `</div>`;
  });

  sidebarList.innerHTML = html;
}

// 更新左上角標題：換成目前選的名稱
function renderHeader() {
  let title = "全部任務";
  let color = "";

  if (selection.type === "group") {
    const group = groups.find(g => g.id === selection.id);
    if (group) title = group.name;
  } else if (selection.type === "project") {
    const project = projects.find(p => p.id === selection.id);
    if (project) {
      title = project.name;
      color = project.color;     // 專案標題用專案的顏色
    }
  }

  pageTitle.textContent = title;
  pageTitle.style.color = color;       // 空字串 = 恢復預設顏色
  document.title = `${title} · Eisenhower Matrix`;
}

// 點左側欄的項目
sidebarList.addEventListener("click", event => {
  const item = event.target.closest("[data-nav]");
  if (!item) return;

  const type = item.dataset.nav;
  selection = {
    type: type,
    id: type === "all" ? null : Number(item.dataset.id)
  };
  editingId = null;      // 切換範圍時，結束正在進行的修改
  render();
});
/* ==========================================
   7.9 群組與專案管理（Phase 8B 新增）
   ========================================== */

// 專案可以選的 8 種顏色
const PROJECT_COLORS = [
  "#ff6b6b", "#ff9f43", "#f4c542", "#5fcf8a",
  "#4fc3d9", "#5b8def", "#a07cf0", "#f47fae"
];

// 是不是正在用輸入法組字（注音、拼音選字時按 Enter 不該當成「送出」）
function isImeComposing(event) {
  return event.isComposing || event.keyCode === 229;
}

// 算某幾個專案底下有幾個進行中、幾個已完成的任務
function countByProjects(projectIds) {
  return {
    active: tasks.filter(t => projectIds.includes(t.projectId)).length,
    completed: completedTasks.filter(t => projectIds.includes(t.projectId)).length
  };
}

// 通用確認視窗：告訴它要問什麼、按確定要做什麼
function askConfirm({ title, text, okLabel, onOk }) {
  confirmTitle.textContent = title;
  confirmText.textContent = text;
  confirmOk.textContent = okLabel;
  pendingConfirm = onOk;              // 先把「要做的動作」存起來
  openModal(confirmModal);
}

/* ----- 編輯視窗 ----- */

// 打開編輯視窗
// kind: "group" 或 "project"；mode: "new"（新增）或 "edit"（編輯）
function openEntityEditor(kind, mode, id = null) {
  const kindName = kind === "group" ? "群組" : "專案";

  let name = "";
  let color = PROJECT_COLORS[projects.length % PROJECT_COLORS.length];  // 新專案輪流用不同顏色
  let groupId = groups[0].id;

  if (mode === "edit") {
    if (kind === "group") {
      name = groups.find(g => g.id === id).name;
    } else {
      const project = projects.find(p => p.id === id);
      name = project.name;
      color = project.color;
      groupId = project.groupId;
    }
  } else if (kind === "project") {
    // 新增專案：預設放進「目前選的群組」
    if (selection.type === "group") {
      groupId = selection.id;
    } else if (selection.type === "project") {
      const current = projects.find(p => p.id === selection.id);
      if (current) groupId = current.groupId;
    }
  }

  entityDraft = { kind, mode, id, color };

  entityTitle.textContent = `${mode === "new" ? "新增" : "編輯"}${kindName}`;
  entityName.value = name;
  entityName.placeholder = `${kindName}名稱`;

  // 群組不需要「所屬群組」和「顏色」；新增時不需要「刪除」
  entityGroupField.classList.toggle("is-hidden", kind !== "project");
  entityColorField.classList.toggle("is-hidden", kind !== "project");
  entityDelete.classList.toggle("is-hidden", mode === "new");

  entityGroup.innerHTML = groups.map(g => `
    <option value="${g.id}" ${g.id === groupId ? "selected" : ""}>${escapeHTML(g.name)}</option>
  `).join("");

  renderColorPicker();
  openModal(entityModal);
  setTimeout(() => {          // 等視窗淡入後再把游標放進名稱欄
    entityName.focus();
    entityName.select();
  }, 50);
}

// 畫出 8 個顏色圓點
function renderColorPicker() {
  entityColors.innerHTML = PROJECT_COLORS.map(color => `
    <button type="button"
            class="color-swatch ${color === entityDraft.color ? "selected" : ""}"
            data-color="${color}"
            style="background-color: ${color}"
            aria-label="${color}"></button>
  `).join("");
}

// 按「儲存」
function saveEntity() {
  const name = entityName.value.trim();
  if (name === "") {
    showInputError(entityName);
    return;
  }

  const { kind, mode, id, color } = entityDraft;

  if (kind === "group") {
    if (mode === "new") {
      const group = { id: Date.now(), name: name };
      groups.push(group);
      selection = { type: "group", id: group.id };      // 新增後直接切過去
    } else {
      groups.find(g => g.id === id).name = name;
    }
  } else {
    const groupId = Number(entityGroup.value);
    if (mode === "new") {
      const project = { id: Date.now(), groupId: groupId, name: name, color: color };
      projects.push(project);
      selection = { type: "project", id: project.id };
    } else {
      const project = projects.find(p => p.id === id);
      project.name = name;
      project.groupId = groupId;
      project.color = color;
    }
  }

  editingId = null;
  closeModal(entityModal);
  render();
}

/* ----- 刪除 ----- */

// 按「刪除」：先檢查能不能刪，再跳出確認視窗
function askDeleteEntity() {
  const { kind, id } = entityDraft;

  if (kind === "group") {
    if (groups.length <= 1) {
      alert("至少要保留一個群組。");
      return;
    }
    if (projects.filter(p => p.groupId !== id).length === 0) {
      alert("刪除後至少要保留一個專案，請先在其他群組建立專案。");
      return;
    }

    const group = groups.find(g => g.id === id);
    const projectIds = projects.filter(p => p.groupId === id).map(p => p.id);
    const count = countByProjects(projectIds);

    askConfirm({
      title: `刪除群組「${group.name}」？`,
      text: `這會一併刪除群組裡的 ${projectIds.length} 個專案，以及 ${count.active} 個任務（另有 ${count.completed} 個已完成任務）。此動作無法復原。`,
      okLabel: "確定刪除",
      onOk: () => deleteGroup(id)
    });
  } else {
    if (projects.length <= 1) {
      alert("至少要保留一個專案。");
      return;
    }

    const project = projects.find(p => p.id === id);
    const count = countByProjects([id]);

    askConfirm({
      title: `刪除專案「${project.name}」？`,
      text: `這會一併刪除 ${count.active} 個任務（另有 ${count.completed} 個已完成任務）。此動作無法復原。`,
      okLabel: "確定刪除",
      onOk: () => deleteProject(id)
    });
  }
}

function deleteGroup(id) {
  const projectIds = projects.filter(p => p.groupId === id).map(p => p.id);
  tasks = tasks.filter(t => !projectIds.includes(t.projectId));
  completedTasks = completedTasks.filter(t => !projectIds.includes(t.projectId));
  projects = projects.filter(p => p.groupId !== id);
  groups = groups.filter(g => g.id !== id);
  finishDelete();
}

function deleteProject(id) {
  tasks = tasks.filter(t => t.projectId !== id);
  completedTasks = completedTasks.filter(t => t.projectId !== id);
  projects = projects.filter(p => p.id !== id);
  finishDelete();
}

function finishDelete() {
  closeModal(confirmModal);
  closeModal(entityModal);
  ensureStructure();     // 如果左側選的東西被刪掉了，會自動回到「全部任務」
  editingId = null;
  render();
}

/* ----- 事件 ----- */

addGroupBtn.addEventListener("click", () => openEntityEditor("group", "new"));
addProjectBtn.addEventListener("click", () => openEntityEditor("project", "new"));

// 側欄上的 ✎ 按鈕
sidebarList.addEventListener("click", event => {
  const editBtn = event.target.closest("[data-edit]");
  if (!editBtn) return;
  openEntityEditor(editBtn.dataset.edit, "edit", Number(editBtn.dataset.id));
});

// 選顏色
entityColors.addEventListener("click", event => {
  const swatch = event.target.closest("[data-color]");
  if (!swatch) return;
  entityDraft.color = swatch.dataset.color;
  renderColorPicker();
});

entitySave.addEventListener("click", saveEntity);
entityCancel.addEventListener("click", () => closeModal(entityModal));
entityDelete.addEventListener("click", askDeleteEntity);

entityModal.addEventListener("click", event => {
  if (event.target === entityModal) closeModal(entityModal);
});

entityName.addEventListener("keydown", event => {
  if (event.key === "Enter" && !isImeComposing(event)) saveEntity();
});
/* ==========================================
   7.10 專案選單與分組（Phase 8C 新增）
   ========================================== */

let lastSelectionKey = "";   // 記住上一次左側選了什麼，用來判斷「是不是換了範圍」

// 目前範圍裡的專案，順序和左側欄一致（先依群組，再依專案）
function getOrderedScopeProjects() {
  const scopeIds = getScopeProjects().map(p => p.id);
  return groups.flatMap(group =>
    projects.filter(p => p.groupId === group.id && scopeIds.includes(p.id))
  );
}

// 分組標題的文字：看「全部」時加上群組名稱，其他時候只顯示專案名稱
function getProjectLabel(project) {
  if (selection.type !== "all") return project.name;
  const group = groups.find(g => g.id === project.groupId);
  return group ? `${group.name} › ${project.name}` : project.name;
}

// 更新「新增任務」表單裡的專案下拉選單
function renderProjectSelect() {
  const previous = Number(taskProject.value);   // 先記住目前選的

  // 每個群組一個 <optgroup>（下拉選單裡的分類標題）
  taskProject.innerHTML = groups.map(group => {
    const options = projects
      .filter(p => p.groupId === group.id)
      .map(p => `<option value="${p.id}">${escapeHTML(p.name)}</option>`)
      .join("");
    return options
      ? `<optgroup label="${escapeHTML(group.name)}">${options}</optgroup>`
      : "";
  }).join("");

  // 還原剛才的選擇（如果那個專案還存在）
  if (projects.some(p => p.id === previous)) {
    taskProject.value = String(previous);
  }

  // 如果左側欄換了範圍，下拉選單就跟著跳到那個範圍的第一個專案
  const key = `${selection.type}-${selection.id}`;
  if (key !== lastSelectionKey) {
    lastSelectionKey = key;
    const scopeProjects = getOrderedScopeProjects();
    if (selection.type !== "all" && scopeProjects.length > 0) {
      taskProject.value = String(scopeProjects[0].id);
    }
  }
}
/* ==========================================
   7.11 分支任務（Phase 10 新增）
   ========================================== */

// 把一組任務畫成「主任務 + 底下縮排的分支任務」
function createTaskTrees(items) {
  const ids = items.map(t => t.id);

  // 主任務：沒有 parentId，或它的主任務不在這一組裡（保險用）
  const topLevel = items.filter(t => !t.parentId || !ids.includes(t.parentId));

  return topLevel.map(parent => {
    const children = items.filter(t => t.parentId === parent.id);
    const childrenHTML = children.length
      ? `<div class="subtask-list">${children.map(createCard).join("")}</div>`
      : "";
    return `<div class="task-group">${createCard(parent)}${childrenHTML}</div>`;
  }).join("");
}

// 找出「這個任務縮排後，要掛在哪個主任務底下」
// 規則：同專案、同象限，畫面上緊鄰上方的那個主任務。找不到就回傳 null（不能縮排）
function findIndentParent(task) {
  // 已經是分支，或自己底下有分支，就不能再縮排（只允許一層）
  if (task.parentId || tasks.some(t => t.parentId === task.id)) return null;

  const siblings = tasks.filter(t =>
    t.projectId === task.projectId &&
    t.quadrant === task.quadrant &&
    !t.parentId
  );
  const index = siblings.findIndex(t => t.id === task.id);
  return index > 0 ? siblings[index - 1] : null;
}

// 縮排：變成上一個任務的分支
function indentTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  const parent = findIndentParent(task);
  if (!parent) return;

  task.parentId = parent.id;
  task.quadrant = parent.quadrant;
  render();
}

// 取消縮排：變回一般任務，並緊接在原本的主任務下方
function outdentTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task || !task.parentId) return;

  const parentId = task.parentId;
  task.parentId = null;

  // 把它搬到「主任務和它其他分支」的後面，取消縮排後才不會跑到別的地方
  tasks = tasks.filter(t => t.id !== id);
  let insertAt = tasks.findIndex(t => t.id === parentId);
  tasks.forEach((t, i) => {
    if (t.parentId === parentId) insertAt = i;    // 記住最後一個分支的位置
  });
  tasks.splice(insertAt + 1, 0, task);            // 插到它的後面

  render();
}
/* ==========================================
   7.12 完成統計（Phase 11 新增）
   ========================================== */

// 某個時間，是不是落在「本月」或「今年」？
function isInPeriod(timestamp, period) {
  const date = new Date(timestamp);
  const now = new Date();

  if (date.getFullYear() !== now.getFullYear()) return false;   // 不是今年，一定不算
  if (period === "year") return true;                           // 今年：年份相同就算
  return date.getMonth() === now.getMonth();                    // 本月：月份也要相同
}

// 收集所有「完成紀錄」
function getCompletedRecords() {
  // 1) 還在矩陣裡、但已經勾選完成的任務
  const checked = tasks.filter(t => t.done && typeof t.completedAt === "number");
  // 2) 垃圾桶裡的任務
  const trashed = completedTasks.filter(t => typeof t.completedAt === "number");
  // 3) 清空垃圾桶後留下的完成紀錄
  return [...checked, ...trashed, ...completionLog];
}

// 算出圓餅圖每一塊的資料：[{ label, color, value }]
function buildStatsSlices() {
  const records = getCompletedRecords().filter(r => isInPeriod(r.completedAt, statsPeriod));
  const slices = [];

  if (statsGroupBy === "project") {
    projects.forEach(project => {
      const count = records.filter(r => r.projectId === project.id).length;
      if (count > 0) {
        slices.push({ label: project.name, color: project.color, value: count });
      }
    });
  } else {
    groups.forEach((group, index) => {
      const projectIds = projects.filter(p => p.groupId === group.id).map(p => p.id);
      const count = records.filter(r => projectIds.includes(r.projectId)).length;
      if (count > 0) {
        // 群組沒有自己的顏色，就依順序從調色盤輪流取
        const color = PROJECT_COLORS[index % PROJECT_COLORS.length];
        slices.push({ label: group.name, color: color, value: count });
      }
    });
  }

  slices.sort((a, b) => b.value - a.value);     // 多的排前面
  return slices;
}

// 畫圓餅圖（SVG）
function buildPieSVG(slices, total) {
  const radius = 25;                             // 圓的半徑
  const circumference = 2 * Math.PI * radius;    // 圓周長
  const gap = slices.length > 1 ? 1.5 : 0;       // 扇形之間留一點細縫
  let offset = 0;                                // 目前畫到圓周的哪個位置

  const circles = slices.map(slice => {
    const length = (slice.value / total) * circumference;   // 這一塊佔多長
    const dash = Math.max(length - gap, 0);

    const html = `
      <circle cx="50" cy="50" r="${radius}" fill="none"
              stroke="${slice.color}" stroke-width="${radius * 2}"
              stroke-dasharray="${dash} ${circumference - dash}"
              stroke-dashoffset="${-offset}"
              transform="rotate(-90 50 50)">
        <title>${escapeHTML(slice.label)}：${slice.value} 項</title>
      </circle>
    `;
    offset += length;                            // 下一塊從這裡接著畫
    return html;
  }).join("");

  return `<svg viewBox="0 0 100 100" class="pie" role="img" aria-label="完成任務圓餅圖">${circles}</svg>`;
}

// 更新統計區塊
function renderStats() {
  // 讓目前選中的切換按鈕亮起來
  statsPeriodEl.querySelectorAll("button").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.period === statsPeriod);
  });
  statsGroupByEl.querySelectorAll("button").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.groupby === statsGroupBy);
  });

  const slices = buildStatsSlices();
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const periodText = statsPeriod === "month" ? "本月" : "今年";

  if (total === 0) {
    statsBody.innerHTML = `<p class="empty-text stats-empty">${periodText}還沒有完成的任務</p>`;
    return;
  }

  statsBody.innerHTML = `
    <div class="stats-chart">${buildPieSVG(slices, total)}</div>
    <div class="stats-legend">
      <p class="stats-total">${periodText}共完成 <strong>${total}</strong> 項</p>
      ${slices.map(slice => `
        <div class="legend-item">
          <span class="color-dot" style="background-color: ${slice.color}"></span>
          <span class="legend-name">${escapeHTML(slice.label)}</span>
          <span class="legend-value">${slice.value} 項 · ${Math.round(slice.value / total * 100)}%</span>
        </div>
      `).join("")}
    </div>
  `;
}

// 切換「本月／今年」
statsPeriodEl.addEventListener("click", event => {
  const btn = event.target.closest("button");
  if (!btn) return;
  statsPeriod = btn.dataset.period;
  renderStats();
});

// 切換「依專案／依群組」
statsGroupByEl.addEventListener("click", event => {
  const btn = event.target.closest("button");
  if (!btn) return;
  statsGroupBy = btn.dataset.groupby;
  renderStats();
});
/* ==========================================
   7.13 小優化（Phase 12 新增）
   ========================================== */

// 更新頂部的日期
function updateCurrentDate() {
  currentDate.textContent = new Date().toLocaleDateString("zh-TW", {
    year: "numeric", month: "long", day: "numeric", weekday: "long"
  });
}

// 網頁開著放了一整晚，回到分頁時日期也會更新
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) updateCurrentDate();
});

// 點垃圾桶：打開設定視窗，並捲動到「垃圾桶管理」
function openTrashManager() {
  renderSettings();
  openModal(settingsModal);
  trashSection.scrollIntoView({ block: "start" });
}

trashZone.addEventListener("click", openTrashManager);

trashZone.addEventListener("keydown", event => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    openTrashManager();
  }
});
/* ==========================================
   8. 啟動：網頁一打開就執行
   ========================================== */
function init() {
   loadData();                           
   ensureStructure();
   applySettings();                       
  dateInput.value = getTodayString();    // 日期預設為今天
  timeInput.value = getNowTimeString();  // 時間預設為現在

  updateCurrentDate();

  render();
}

init();