// 💡 統一風格：改為獨立檔案私有資料庫
let todoCheckStateData = {};

function generateWeeklyTodoTable() {
    const container = document.getElementById('tableContainer');
    const selectEl = document.getElementById('todoWeekSelect');
    if (!container || !selectEl) return;

    const selectedWeek = parseInt(selectEl.value) || 1;
    const startStr = document.getElementById('startDate').value;

    let startDate = new Date(startStr);
    if (isNaN(startDate.getTime())) {
        container.innerHTML = '<p style="color:#aaa;">請先在左側面板設定正確的學期開始日期。</p>';
        return;
    }

    // 計算所選週次的精確開始與結束日期
    let weekStartDate = new Date(startDate);
    weekStartDate.setDate(weekStartDate.getDate() + (selectedWeek - 1) * 7);
    
    let weekEndDate = new Date(weekStartDate);
    weekEndDate.setDate(weekEndDate.getDate() + 6);

    // 格式化表頭大標題
    let startShow = `${weekStartDate.getMonth()+1}/${weekStartDate.getDate()}`;
    let endShow = `${weekEndDate.getMonth()+1}/${weekEndDate.getDate()}`;
    document.getElementById('tableTitle').innerText = `📋 第 ${selectedWeek} 週待辦事項清單 (${startShow} ~ ${endShow})`;

    const weekDaysConfig = [
        { name: "周六", index: 0 }, { name: "周日", index: 1 }, { name: "周一", index: 2 },
        { name: "周二", index: 3 }, { name: "周三", index: 4 }, { name: "周四", index: 5 }, { name: "周五", index: 6 }
    ];

    // A. 抓取「課程進度表」在這一週排了哪些科目與進度內容
    let thisWeekProgress = {}; 
    const weekKey = `week_${selectedWeek}`;
    if (progressData && progressData[weekKey]) {
        // 💡 使用 JSON 轉型來確保深拷貝，避免修改到原始 progressData
        thisWeekProgress = JSON.parse(JSON.stringify(progressData[weekKey]));
    }

    // 🔍 除錯專用：在控制台印出當前關鍵資料
    console.log("=== 檢查重要記事資料庫 ===", importantNotesData);

    // B. 抓取「重要記事」，只要日期大於或等於本週第一天即顯示
    let thisWeekNotes = [];
    if (importantNotesData && Array.isArray(importantNotesData)) {
    
        // 💡 取得本週第一天 (weekStartDate) 的純年月日數字
        let startD = new Date(weekStartDate);
    
        // 建立絕對精準的「本週起點」時間戳記（當天凌晨 00:00:00）
        let startTimestamp = new Date(startD.getFullYear(), startD.getMonth(), startD.getDate(), 0, 0, 0, 0).getTime();

        importantNotesData.forEach(note => {
            // 強制將字串型態的 year, month, day 轉為安全的十進位整數
            let y = parseInt(note.year, 10);
            let m = parseInt(note.month, 10);
            let d = parseInt(note.day, 10);
        
            // 安全防護：如果有任何一個欄位不是數字，就跳過這筆
            if (isNaN(y) || isNaN(m) || isNaN(d)) return;

            // 將記事時間設定在當天中午 12:00，完美避開跨時區干擾
            let noteDate = new Date(y, m - 1, d, 12, 0, 0, 0);
            let noteTimestamp = noteDate.getTime();
        
            // 💡 核心邏輯修改：只要大於或等於本週第一天，就符合顯示條件！
            if (noteTimestamp >= startTimestamp) {
                thisWeekNotes.push({
                    // 💡 排序改用整體的毫秒時間戳記，這樣跨月份、跨年份的未來記事才能正確由近到遠排序
                    timestamp: noteTimestamp,
                    text: `📌 [${y}/${m}/${d}] ${note.content}` // 文字加上年份，方便識別未來記事
                });
            }
        });
    
        // 💡 排序邏輯優化：依時間戳記從小到大排序（最接近本週的在最上面）
        thisWeekNotes.sort((a, b) => a.timestamp - b.timestamp);
    }

    // C. 統計「週課表」在每天每個科目各有幾小時
    let dailyClassHours = {0:{}, 1:{}, 2:{}, 3:{}, 4:{}, 5:{}, 6:{}};
    if (scheduleData) {
        // 💡 嚴格抓取當前控制項的開始與結束時間
        const startHour = parseInt(document.getElementById('startTime').value, 10);
        const endHour = parseInt(document.getElementById('endTime').value, 10);

        for (let key in scheduleData) {
            if (scheduleData[key] && scheduleData[key].value) {
                let parts = key.split('-');
                let cellHour = parseInt(parts[0], 10); // 格子的小時
                let dIndex = parseInt(parts[1], 10);   // 格子的星期
                let courseName = scheduleData[key].value.trim();
            
                // 💡 關鍵過濾：只有介於目前 HTML 設定的時間區間內，才加入每日代辦統計
                if (cellHour >= startHour && cellHour < endHour) {
                    if (courseName !== "" && !SMART_FILTER_COURSES.includes(courseName) && dailyClassHours[dIndex]) {
                        dailyClassHours[dIndex][courseName] = (dailyClassHours[dIndex][courseName] || 0) + 1;
                    }
                }
            }
        }
    }

    // D. 開始組裝交叉比對完後的精美雙欄表格 HTML
    let html = '<table class="todo-table-mode"><thead><tr>' +
               '<th style="width: 55%;">每日進度待辦事項 (自動配對生成)</th>' +
               '<th style="width: 45%;">本週重要記事 (紀錄)</th></tr></thead><tbody><tr>';

    // --- 左欄：每日代辦清單生成 ---
    html += `<td style="text-align: left; vertical-align: top; padding: 15px;">`;

    // 💡 【新增功能：本週進度達成率計算】
    let totalCheckboxCount = 0;
    let checkedCheckboxCount = 0;

    // 第一遍先偷偷計算這一週總共有多少任務、多少已被打勾
    let tempDateLoop = new Date(weekStartDate);
    weekDaysConfig.forEach(day => {
        const includeWeekend = document.getElementById('includeWeekend') ? document.getElementById('includeWeekend').checked : true;
        const activeDays = includeWeekend ? [0, 1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6];
        if (!activeDays.includes(day.index)) return;

        let todayClasses = dailyClassHours[day.index] || {};
        for (let course in todayClasses) {
            if (SMART_FILTER_COURSES.includes(course)) continue; // 💡 套用智慧過濾

            if (Array.isArray(thisWeekProgress)) {
                let availableHours = todayClasses[course];
                for (let i = 0; i < thisWeekProgress.length; i++) {
                    let progressItem = thisWeekProgress[i];
                    if (progressItem.course === course && parseFloat(progressItem.hours) > 0) {
                        let consumedHours = Math.min(availableHours, parseFloat(progressItem.hours));
                        availableHours -= consumedHours;
                    
                        // 記錄總數
                        totalCheckboxCount++;
                        const checkKey = `w${selectedWeek}-${day.name}-${course}-${i}`;
                        if (todoCheckStateData[checkKey]) {
                            checkedCheckboxCount++;
                        }
                        if (availableHours <= 0) break;
                    }
                }
            }
        }
    });

    // 💡 建立進度條 HTML
    let completionRate = totalCheckboxCount > 0 ? Math.round((checkedCheckboxCount / totalCheckboxCount) * 100) : 0;
    html += `
    <div class="weekly-progress-bar-container" style="background: #edf2f7; padding: 12px; border-radius: 8px; margin-bottom: 15px; border: 1px solid #e2e8f0;">
        <div style="display: flex; justify-content: space-between; font-size: 0.9rem; margin-bottom: 6px; font-weight: bold; color: #2d3748;">
            <span>⚡ 本週進度達成率</span>
            <span style="color: #2b6cb0;">${completionRate}% (${checkedCheckboxCount}/${totalCheckboxCount})</span>
        </div>
        <div style="width: 100%; background: #cbd5e0; height: 10px; border-radius: 5px; overflow: hidden;">
            <div style="width: ${completionRate}%; background: linear-gradient(90deg, #4299e1, #3182ce); height: 100%; transition: width 0.3s ease;"></div>
        </div>
    </div>
    `;

    // 重置指標，開始繪製原本的每日清單畫面
    let currentLoopDate = new Date(weekStartDate);
    const includeWeekend = document.getElementById('includeWeekend') ? document.getElementById('includeWeekend').checked : true;
    const activeDays = includeWeekend ? [0, 1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6];

    // 深拷貝一份用來真正渲染畫面的進度庫存
    if (progressData && progressData[`week_${selectedWeek}`]) {
        thisWeekProgress = JSON.parse(JSON.stringify(progressData[`week_${selectedWeek}`]));    
    }

    weekDaysConfig.forEach(day => {
        let mShow = currentLoopDate.getMonth() + 1;
        let dShow = currentLoopDate.getDate();
        
        // 💡 智慧連動：如果當前關閉週末，且目前這個配置屬於自訂的週六(0)或週日(1)，則跳過
        if (!activeDays.includes(day.index)) {
            currentLoopDate.setDate(currentLoopDate.getDate() + 1);
            return; 
        }

        html += `<div class="todo-day-group">`;
        html += `<div class="todo-date-title">[${day.name}] ${mShow}/${dShow}</div>`;
        
        let todayClasses = dailyClassHours[day.index] || {};
        let hasTaskToday = false;

        // 💡 遍歷今天課表有的科目
        for (let course in todayClasses) {
            if (SMART_FILTER_COURSES.includes(course)) continue;
        
            let availableHours = todayClasses[course]; // 當天課表該科目總時數
            if (availableHours <= 0) continue;

            // 💡 到 thisWeekProgress 陣列中尋找符合該科目的進度項目
            if (Array.isArray(thisWeekProgress)) {
                for (let i = 0; i < thisWeekProgress.length; i++) {
                    let progressItem = thisWeekProgress[i];
                    let itemHours = parseFloat(progressItem.hours) || 0;

                    // 如果科目相符，且該進度項目還有剩餘時數
                    if (progressItem.course === course && itemHours > 0) {
                        let currentBeforeConsume = itemHours; 
                        let consumedHours = Math.min(availableHours, progressItem.hours);

                        // 3. 扣減進度庫存與當天課表時數
                        itemHours -= consumedHours;
                        progressItem.hours -= consumedHours;
                        availableHours -= consumedHours; 
        
                        let suffixNote = "";
                        if (currentBeforeConsume > consumedHours) {
                            suffixNote = ` <span style="color: #718096; font-size: 0.85rem;">-- ${consumedHours.toFixed(1)}/${currentBeforeConsume.toFixed(1)}</span>`;
                        }

                        // 建立全網頁唯一的勾選狀態 Key
                        // 💡 注意：因為同科目可能在一週內出現多次，加上 progressItem 的 ID 或索引可以避免 Key 重複
                        const checkKey = `w${selectedWeek}-${day.name}-${course}-${i}`;
                        const isChecked = todoCheckStateData[checkKey] ? 'checked' : '';

                        // 💡 修改點：當使用者在代辦清單點擊打勾時，動態重刷進度條
                        html += `
                        <div class="todo-item-row">
                            <input type="checkbox" class="todo-checkbox" ${isChecked} onclick="toggleTodoItemStatus('${checkKey}', this.checked); generateWeeklyTodoTable();">
                            <span class="todo-item-text">
                                <strong>[${consumedHours.toFixed(1)}]</strong> 
                                <span style="color:#2b6cb0;">[${course}]</span> ${progressItem.content}${suffixNote}
                            </span>
                        </div>`;
                    
                        hasTaskToday = true;
                        if (availableHours <= 0) break;
                    }
                }
            }
        }

        if (!hasTaskToday) {
            html += `<div style="color: #a0aec0; font-size: 0.85rem; padding-left: 5px;">🎉 今日無排定進度科目項目</div>`;
        }
        
        html += `</div>`;
        currentLoopDate.setDate(currentLoopDate.getDate() + 1);
    });
    html += `</td>`;

    // --- 右欄：重要記事歸帳顯示 ---
    html += `<td style="text-align: left; vertical-align: top; padding: 15px; background-color: #fcfcfc;">`;
    if (thisWeekNotes.length > 0) {
        thisWeekNotes.forEach(note => {
            html += `<div class="todo-record-row">${note.text}</div>`;
        });
    } else {
        html += `<div style="color: #aaa; font-style: italic; text-align: center; margin-top: 20px; font-size:0.9rem;">本週行事曆暫無重要記事</div>`;
    }
    html += `</td></tr></tbody></table>`;
    
    container.innerHTML = html;
}

// 💡 新增：打勾狀態儲存與防斷電持久化機制
function toggleTodoItemStatus(checkKey, isChecked) {
    todoCheckStateData[checkKey] = isChecked;
    if (typeof saveAllData === 'function') saveAllData(); // 呼叫 app.js 的全域存檔
}

// 動態更新左側選單的週數選項
function updateTodoWeekSelectOptions() {
    const startStr = document.getElementById('startDate').value;
    const endStr = document.getElementById('endDate').value;
    const select = document.getElementById('todoWeekSelect');
    if (!select) return;

    let startDate = new Date(startStr);
    let endDate = new Date(endStr);
    
    let totalWeeks = 0;
    if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime()) && startDate <= endDate) {
        let dateLoop = new Date(startDate);
        while (dateLoop <= endDate) {
            totalWeeks++;
            dateLoop.setDate(dateLoop.getDate() + 7);
        }
    }

    let oldVal = select.value;
    select.innerHTML = '';
    for (let w = 1; w <= totalWeeks; w++) {
        select.innerHTML += `<option value="${w}">第 ${w} 週</option>`;
    }
    // 還原使用者上次選取的週數
    if (oldVal && parseInt(oldVal) <= totalWeeks) {
        select.value = oldVal;
    } else {
        select.value = "1";
    }
}
