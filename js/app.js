let currentTab = 'timetable';

// 初始化下拉選單資料
function initAllSelects() {
    // 💡 修改：週課表時間初始化範圍擴展至 24:00
    const startSelect = document.getElementById('startTime');
    const endSelect = document.getElementById('endTime');
    startSelect.innerHTML = '';
    endSelect.innerHTML = '';
    for (let i = 6; i <= 23; i++) {
        startSelect.innerHTML += `<option value="${i}" ${i===8?'selected':''}>${i}:00</option>`;
    }
    for (let i = 7; i <= 24; i++) {
        endSelect.innerHTML += `<option value="${i}" ${i===17?'selected':''}>${i}:00</option>`;
    }

    // 課程進度表日期初始化 (2026年)
    const startDataSelect = document.getElementById('startDate');
    const endDateSelect = document.getElementById('endDate');
    let dateLoop = new Date('2026-01-03');
    const endOfYear = new Date('2026-12-30');

    startDataSelect.innerHTML = '';
    endDateSelect.innerHTML = '';
    while (dateLoop <= endOfYear) {
        let dateStr = dateLoop.toISOString().split('T')[0];
        let startSelected = dateStr === '2026-09-05' ? 'selected' : '';
        let endSelected = dateStr === '2026-12-26' ? 'selected' : '';
        startDataSelect.innerHTML += `<option value="${dateStr}" ${startSelected}>${dateStr} (六)</option>`;
        endDateSelect.innerHTML += `<option value="${dateStr}" ${endSelected}>${dateStr} (六)</option>`;
        dateLoop.setDate(dateLoop.getDate() + 7);
    }

    // 3. 📌 新增：重要記事選單初始化 (年份支援 2024 到 2030)
    const noteStartYear = document.getElementById('noteStartYear');
    const noteEndYear = document.getElementById('noteEndYear');
    const noteInputYear = document.getElementById('noteInputYear');
    const noteInputMonth = document.getElementById('noteInputMonth');
    const noteInputDay = document.getElementById('noteInputDay');

    if (noteStartYear && noteEndYear && noteInputYear) {
        noteStartYear.innerHTML = ''; 
        noteEndYear.innerHTML = ''; 
        noteInputYear.innerHTML = '';
        for (let y = 2024; y <= 2030; y++) {
            let sSelected = (y === 2026) ? 'selected' : '';
            let eSelected = (y === 2027) ? 'selected' : '';
            noteStartYear.innerHTML += `<option value="${y}" ${sSelected}>${y} 年</option>`;
            noteEndYear.innerHTML += `<option value="${y}" ${eSelected}>${y} 年</option>`;
            noteInputYear.innerHTML += `<option value="${y}" ${sSelected}>${y}年</option>`;
        }
    }

    if (noteInputMonth) {
        noteInputMonth.innerHTML = '';
        for (let m = 1; m <= 12; m++) { noteInputMonth.innerHTML += `<option value="${m}">${m}月</option>`; }
    }

    if (noteInputDay) {
        noteInputDay.innerHTML = '';
        for (let d = 1; d <= 31; d++) { noteInputDay.innerHTML += `<option value="${d}">${d}日</option>`; }
    }
    
    // 💡 初始化週計畫的下拉選單週數
    if (typeof updateTodoWeekSelectOptions === 'function') updateTodoWeekSelectOptions();
}

// 智慧切換頁籤
function switchTab(tabName) {
    currentTab = tabName;
    document.getElementById('tab-timetable').classList.toggle('active', tabName === 'timetable');
    document.getElementById('tab-progress').classList.toggle('active', tabName === 'progress');
    document.getElementById('tab-learning').classList.toggle('active', tabName === 'learning');
    document.getElementById('tab-notes').classList.toggle('active', tabName === 'notes');
    document.getElementById('tab-todo').classList.toggle('active', tabName === 'todo'); // 補高亮
    
    document.getElementById('panel-timetable').style.display = tabName === 'timetable' ? 'block' : 'none';
    document.getElementById('panel-progress').style.display = tabName === 'progress' ? 'block' : 'none';
    document.getElementById('panel-learning').style.display = tabName === 'learning' ? 'block' : 'none';
    document.getElementById('panel-notes').style.display = tabName === 'notes' ? 'block' : 'none';
    document.getElementById('panel-todo').style.display = tabName === 'todo' ? 'block' : 'none'; // 補面板
    
    if (tabName === 'todo' && typeof updateTodoWeekSelectOptions === 'function') {
        updateTodoWeekSelectOptions();
    }

    refreshActiveTable();
}

function refreshActiveTable() {
    // 💡 智慧標題對接：完美對齊你的 HTML id="tableTitle"
    const titleEl = document.getElementById('tableTitle');
    
    if (currentTab === 'timetable') {
        if (titleEl) titleEl.innerHTML = "📅 週課表時間配置管理";
        generateTimetable();
    } 
    else if (currentTab === 'progress') {
        if (titleEl) titleEl.innerHTML = "📊 學期課程進度排程表";
        generateProgressTable();
    } 
    else if (currentTab === 'learning') {
        if (titleEl) titleEl.innerHTML = "📚 課程學習單 / 教材庫存管理";
        generateLearningSheetTable();
    } 
    else if (currentTab === 'notes') {
        if (titleEl) titleEl.innerHTML = "📌 歷年行事曆重要記事本";
        generateImportantNotesTable();
    } 
    else {
        // 💡 只有當切換到「每日代辦清單」時，才動態計算並顯示帶有週次與日期的精美標題
        if (titleEl) {
            let startShow = "";
            let endShow = "";
            if (typeof weekStartDate !== 'undefined' && typeof weekEndDate !== 'undefined') {
                let sD = new Date(weekStartDate);
                startShow = `${sD.getMonth() + 1}/${sD.getDate()}`;
                
                // 完美配合你的「includeWeekend」設定來動態顯示標題日期範圍
                const includeWeekend = document.getElementById('includeWeekend') ? document.getElementById('includeWeekend').checked : true;
                let displayEnd = new Date(sD);
                displayEnd.setDate(displayEnd.getDate() + (includeWeekend ? 6 : 4));
                endShow = `${displayEnd.getMonth() + 1}/${displayEnd.getDate()}`;
            }
            
            // 動態組裝週次
            let currentWeekNum = typeof selectedWeek !== 'undefined' ? selectedWeek : 1;
            titleEl.innerHTML = `📋 第 ${currentWeekNum} 週待辦事項清單 <span style="font-size:1.1rem; color:#718096; font-weight:normal;">(${startShow} ~ ${endShow})</span>`;
        }
        generateWeeklyTodoTable();
    }
}

// 💡 智慧功能：將資料永久儲存至瀏覽器的 LocalStorage
function saveAllData() {
    localStorage.setItem('timetable_scheduleData', JSON.stringify(scheduleData));
    localStorage.setItem('timetable_progressData', JSON.stringify(progressData));
    localStorage.setItem('timetable_learningSheetData', JSON.stringify(learningSheetData));
    localStorage.setItem('timetable_importantNotesData', JSON.stringify(importantNotesData));
    localStorage.setItem('timetable_todoCheckStateData', JSON.stringify(todoCheckStateData));
    
    const settings = {
        startTime: document.getElementById('startTime').value,
        endTime: document.getElementById('endTime').value,
        startDate: document.getElementById('startDate').value,
        endDate: document.getElementById('endDate').value,
        noteStartYear: document.getElementById('noteStartYear').value,
        noteEndYear: document.getElementById('noteEndYear').value,
        includeWeekend: document.getElementById('includeWeekend') ? document.getElementById('includeWeekend').checked : true
    };
    localStorage.setItem('timetable_settings', JSON.stringify(settings));
}

// 💡 智慧功能：網頁開啟時，自動將以前填好的資料倒回去
function loadAllData() {
    try {
        if (localStorage.getItem('timetable_scheduleData')) {
            scheduleData = JSON.parse(localStorage.getItem('timetable_scheduleData'));
        }
        if (localStorage.getItem('timetable_progressData')) {
            progressData = JSON.parse(localStorage.getItem('timetable_progressData'));
        }
        if (localStorage.getItem('timetable_learningSheetData')) {
            learningSheetData = JSON.parse(localStorage.getItem('timetable_learningSheetData'));
        }
        if (localStorage.getItem('timetable_importantNotesData')) {
            importantNotesData = JSON.parse(localStorage.getItem('timetable_importantNotesData'));
        }
        if (localStorage.getItem('timetable_todoCheckStateData')) {
            todoCheckStateData = JSON.parse(localStorage.getItem('timetable_todoCheckStateData'));
        }

        if (localStorage.getItem('timetable_settings')) {
            const settings = JSON.parse(localStorage.getItem('timetable_settings'));
            if (settings.startTime && document.getElementById('startTime')) document.getElementById('startTime').value = settings.startTime;
            if (settings.endTime && document.getElementById('endTime')) document.getElementById('endTime').value = settings.endTime;
            if (settings.startDate && document.getElementById('startDate')) document.getElementById('startDate').value = settings.startDate;
            if (settings.endDate && document.getElementById('endDate')) document.getElementById('endDate').value = settings.endDate;
            if (settings.noteStartYear && document.getElementById('noteStartYear')) document.getElementById('noteStartYear').value = settings.noteStartYear;
            if (settings.noteEndYear && document.getElementById('noteEndYear')) document.getElementById('noteEndYear').value = settings.noteEndYear;
            if (settings.includeWeekend !== undefined && document.getElementById('includeWeekend')) {
                document.getElementById('includeWeekend').checked = settings.includeWeekend;
            }
        }
    } catch (error) {
        // 💡 如果過去累積的快取資料有衝突導致當機，這裡會自動捕捉，並在主控台印出錯誤，而不會讓網頁變空白
        console.error("資料讀取發生衝突，已自動切換回預設值：", error);
    }
}

// 🗑️ 一鍵清空資料
function clearAllSystemData() {
    if (confirm('確定要清空所有表格內的所有內容嗎？此動作無法復原！')) {
        localStorage.clear();
        scheduleData = {};
        progressData = {};
        learningSheetData = [];
        importantNotesData = [];
        todoCheckStateData = {};
        
        // 重新初始化回預設狀態
        if (typeof initAllSelects === 'function') initAllSelects();
        refreshActiveTable();
        alert('資料已成功清空！');
    }
}

// 🗑️ 新增功能：個別清空「週課表」
function clearTimetableData() {
    if (confirm('確定要清空【週課表】內的所有課程配置嗎？這將會同步清除本週待辦與打勾記憶，此動作無法復原！')) {
        // 移除 LocalStorage 快取
        localStorage.removeItem('timetable_scheduleData');
        localStorage.removeItem('timetable_todoCheckStateData');
        
        // 重置記憶體變數
        scheduleData = {};
        todoCheckStateData = {};
        
        // 儲存設定並同步刷新
        saveAllData();
        refreshActiveTable();
        alert('週課表資料已單獨清空！');
    }
}

// 🗑️ 新增功能：個別清空「課程學習單」
function clearLearningSheetData() {
    if (confirm('確定要清空【課程學習單】內的教材庫存與應上時數嗎？這將不會影響您的週課表，此動作無法復原！')) {
        // 移除 LocalStorage 快取
        localStorage.removeItem('timetable_learningSheetData');
        
        // 重置變數
        learningSheetData = [];
        
        // 儲存設定並同步刷新
        saveAllData();
        refreshActiveTable();
        alert('課程學習單資料已單獨清空！');
    }
}

// 備份下載打包優化
function exportDataToFile() {
    const backupData = {
        scheduleData, progressData, learningSheetData, importantNotesData, todoCheckStateData
    };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute("href", dataStr);
    dlAnchor.setAttribute("download", `智慧教務系統全備份_${new Date().toISOString().split('T')[0]}.json`);
    dlAnchor.click(); 
    dlAnchor.remove();
}

// 💡 智慧功能：當使用者點選匯入按鈕時，自動觸發隱藏的實體檔案選取視窗
function triggerImportFile() {
    const fileInput = document.getElementById('importFileInput');
    if (fileInput) {
        fileInput.click(); // 模擬點擊
    }
}

// 💡 核心功能：讀取上傳的 JSON 備份檔，進行嚴格解析並覆蓋本地資料
function importDataFromFile(event) {
    const file = event.target.files[0];
    if (!file) return;

    // 安全防護：確認檔案是不是備份時產生的 JSON 格式
    if (file.type !== "application/json" && !file.name.endsWith('.json')) {
        alert("匯入失敗！請選擇正確的 .json 格式備份檔案。");
        // 清空選擇器，讓同一個檔案可以重複選取測試
        event.target.value = '';
        return;
    }

    if (!confirm("⚠️ 注意：匯入備份將會完全『覆蓋』您目前網頁上的所有課表、進度與待辦打勾狀態！確定要繼續嗎？")) {
        event.target.value = '';
        return;
    }

    // 建立 HTML5 原生檔案讀取引擎
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            // 將檔案內的純文字轉回 JavaScript 物件結構
            const importedData = JSON.parse(e.target.result);
            
            // 智慧防護：嚴格檢查這個 JSON 檔是不是我們系統專屬的備份，防止塞入無關的壞掉檔案
            if (!importedData.scheduleData && !importedData.progressData && !importedData.learningSheetData) {
                throw new Error("此檔案非合法的教務系統備份檔");
            }

            // 1. 還原核心記憶體變數（相容防呆：若備份檔內缺乏某欄位，則自動給予空值/空陣列）
            scheduleData = importedData.scheduleData || {};
            progressData = importedData.progressData || {};
            learningSheetData = importedData.learningSheetData || [];
            importantNotesData = importedData.importantNotesData || [];
            todoCheckStateData = importedData.todoCheckStateData || {};

            // 2. 智慧同步：將剛剛還原的所有變數，立刻烙印、寫入瀏覽器的 LocalStorage 快取中
            saveAllData();

            // 3. 還原成功後的提示，並自動刷新網頁畫面讓所有欄位無痛對帳復原
            alert("🎉 智慧備份資料已完美還原！網頁將自動重新整理載入最新狀態。");
            window.location.reload(); 

        } catch (error) {
            console.error("備份還原失敗：", error);
            alert("🚨 檔案解析發生致命錯誤！可能檔案內容已被損壞或格式不符。");
        } finally {
            // 清空選擇器指針
            event.target.value = '';
        }
    };

    // 啟動引擎讀取檔案
    reader.readAsText(file);
}

// 綁定動態事件監聽
function handleCourseSelectChange(selectEl) {
    const key = selectEl.getAttribute('data-key'); 
    const mode = selectEl.getAttribute('data-mode'); 
    const val = selectEl.value;
    let targetData = (mode === 'timetable') ? scheduleData : progressData;
    if (val === 'CUSTOM') {
        targetData[key] = { type: 'custom', value: '' }; refreshActiveTable();
        setTimeout(() => { document.getElementById(`container-${key}`).querySelector('input').focus(); }, 50);
    } else {
        targetData[key] = { type: 'select', value: val };
        if (mode === 'timetable' && typeof updateTimetableStats === 'function') updateTimetableStats();
    }
    saveAllData();
}

function handleCourseInput(inputEl) {
    const key = inputEl.getAttribute('data-key'); const mode = inputEl.getAttribute('data-mode'); 
    const val = inputEl.value;
    let targetData = (mode === 'timetable') ? scheduleData : progressData;
    targetData[key] = (val.trim() === '') ? { type: 'select', value: '' } : { type: 'custom', value: val };
    if (mode === 'timetable' && typeof updateTimetableStats === 'function') updateTimetableStats();
    saveAllData();
}

// 變更原有的資料儲存接點（當使用者在進度表或學習單打字、點選時，自動觸發存檔）
function saveProgressText(weekIndex, field, value) {
    progressData[`${weekIndex}-${field}`] = value;
    saveAllData();
}

function getCourseCellHtml(key, saved, mode) {
    if (saved.type === 'custom') {
        return `<input type="text" class="cell-input" value="${saved.value}" data-key="${key}" data-mode="${mode}" oninput="handleCourseInput(this)" placeholder="請輸入...">`;
    } else {
        let colorClass = 'color-default';
        if(saved.value === '休息') colorClass = 'color-rest';
        if(saved.value === '自主學習') colorClass = 'color-study';
        if(saved.value === '彈性') colorClass = 'color-flex';
        if(saved.value === '複習') colorClass = 'color-review';
        if(saved.value === '加強/測驗') colorClass = 'color-test';
        if(saved.value === '閱讀') colorClass = 'color-read';

        return `<select class="cell-select ${colorClass}" data-key="${key}" data-mode="${mode}" onchange="handleCourseSelectChange(this)">
                    <option value="" ${saved.value===''?'selected':''}>- 未設定 -</option>
                    <option value="休息" ${saved.value==='休息'?'selected':''}>休息</option>
                    <option value="自主學習" ${saved.value==='自主學習'?'selected':''}>自主學習</option>
                    <option value="複習" ${saved.value==='複習'?'selected':''}>複習</option>
                    <option value="加強/測驗" ${saved.value==='加強/測驗'?'selected':''}>加強/測驗</option>
                    <option value="閱讀" ${saved.value==='閱讀'?'selected':''}>閱讀</option>
                    <option value="彈性" ${saved.value==='彈性'?'selected':''}>彈性</option>
                    <option value="CUSTOM">✍️ 自行輸入...</option>
                </select>`;
    }
}

function onTimeRangeChange() {
    // 1. 先儲存最新的時間與六日設定到 LocalStorage 快取中
    if (typeof saveAllData === 'function') saveAllData();

    // 2. 智慧強制重算背景的所有時數數據，確保數據必定更新
    if (typeof updateLearningSheetStats === 'function') {
        updateLearningSheetStats(); 
    }
    if (typeof updateProgressHoursReconciliation === 'function') {
        updateProgressHoursReconciliation(); 
    }

    // 3. 根據日誌內 100% 精準的 currentTab 變數，原地刷新對應表格
    if (typeof currentTab !== 'undefined') {
        if (currentTab === 'timetable' && typeof generateTimetable === 'function') {
            generateTimetable(); // 🎯 這行執行時，會順便帶動剛剛更新好的 updateTimetableStats 函式！
        } 
        else if (currentTab === 'progress' && typeof generateProgressTable === 'function') {
            generateProgressTable(); 
        } 
        else if (currentTab === 'learning' && typeof generateLearningSheetTable === 'function') {
            generateLearningSheetTable(); 
        } 
        else if (currentTab === 'notes' && typeof generateImportantNotesTable === 'function') {
            generateImportantNotesTable(); 
        } 
        else if (typeof generateWeeklyTodoTable === 'function') {
            generateWeeklyTodoTable(); 
        }
    }
}

window.onload = function() { 
    initAllSelects();   // 1. 初始化基礎選單
    loadAllData();      // 2. 讀取 LocalStorage 舊資料
    refreshActiveTable(); // 3. 直接渲染當前分頁（課表）
};
