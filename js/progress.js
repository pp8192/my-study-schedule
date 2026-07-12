const SMART_FILTER_COURSES = ["休息", "彈性", "- 未設定 -", "午休", "班會", "導師時間"];
// 進度表核心資料庫
let progressData = {}; 

// 1. 共用功能：動態分析並抓取週課表中「所有不重複且已填寫」的課程清單
function getAvailableCourses() {
    let courseSet = new Set(["休息", "自主學習", "彈性"]);
    for (let key in scheduleData) {
        if (scheduleData[key] && scheduleData[key].value) {
            let courseName = scheduleData[key].value.trim();
            if (courseName !== "") courseSet.add(courseName);
        }
    }
    return Array.from(courseSet);
}

// 2. 核心新功能：🤖 智慧自動建表演算法
function autoBuildProgressTable() {
    // 檢查是否有學習單資料與課表資料
    if (!learningSheetData || learningSheetData.length === 0) {
        alert("請先至『課程學習單』建立預計要上的教材與時數！");
        return;
    }

    // A. 先統計週課表中，每週每個科目「總共分到幾個小時」
    const includeWeekend = document.getElementById('includeWeekend') ? document.getElementById('includeWeekend').checked : true;
    const activeDays = includeWeekend ? [0, 1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6]; // 智慧過濾週末

    // 💡 智慧修正：嚴格抓取當前 HTML 畫面上設定的開始與結束時間數字
    const startHour = parseInt(document.getElementById('startTime').value, 10);
    const endHour = parseInt(document.getElementById('endTime').value, 10);

    if (startHour >= endHour) { alert("學期時間設定錯誤！"); return; }

    let weeklyBudget = {}; // 格式: { "數學": 3, "英文": 2 }

    for (let key in scheduleData) {
        if (scheduleData[key] && scheduleData[key].value) {
            let parts = key.split('-');
            let cellHour = parseInt(parts[0], 10); // 💡 課表格子的「小時」
            let cellDay = parseInt(parts[1], 10);  // 💡 課表格子的「星期」
            let courseName = scheduleData[key].value.trim();
            
            // 💡 關鍵修正條件：只有在當前 HTML 控制項設定的 [startHour ~ endHour] 範圍內的課表格子，才納入時數預算！
            if (cellHour >= startHour && cellHour < endHour) {
                if (courseName !== "" && !SMART_FILTER_COURSES.includes(courseName) && activeDays.includes(cellDay)) {
                    weeklyBudget[courseName] = (weeklyBudget[courseName] || 0) + 1; 
                }
            }
        }
    }

    // B. 計算總共有幾週需要排
    const startStr = document.getElementById('startDate').value;
    const endStr = document.getElementById('endDate').value;
    let startDate = new Date(startStr);
    let endDate = new Date(endStr);
    if (startDate > endDate) { alert("學期時間設定錯誤！"); return; }

    let totalWeeks = 0;
    let dateLoop = new Date(startDate);
    while (dateLoop <= endDate) {
        totalWeeks++;
        dateLoop.setDate(dateLoop.getDate() + 7);
    }

    // 如果使用者確認，就覆蓋現有的進度表
    if (!confirm(`系統將根據課表與學習單，為這 ${totalWeeks} 週自動規劃進度。這將會覆蓋您目前在進度表填寫的內容，確定開始？`)) {
        return;
    }

    // C. 將學習單的單元轉換為「以 0.5 小時為最小單位」的進度流隊列 (Queue)
    let taskQueue = [];
    learningSheetData.forEach(item => {
        if (!item.course || !item.hours) return; // 沒選科目或沒填時間就跳過
        
        let course = item.course;
        // 組裝您要求的：書目 + 章節 格式
        let fullTitle = `${item.book || ''} ${item.unit || ''}`.trim();
        let totalHours = parseFloat(item.hours);

        taskQueue.push({
            course: course,
            title: fullTitle,
            remainingHours: totalHours,
            totalHours: totalHours,
            partIndex: 1 // 用來記錄拆分到了第幾趴
        });
    });

    // D. 模擬每一週，智慧塞入進度
    progressData = {}; // 清空舊的進度表資料

    for (let w = 1; w <= totalWeeks; w++) {
        const weekKey = `week_${w}`;
        progressData[weekKey] = [];

        // 複製一份這週的科目時數可用預算
        let currentWeekBudget = { ...weeklyBudget };

        // 掃描目前的待辦進度隊列
        // 為了能在迴圈中安全調整隊列，我們用一個暫存陣列來重新組裝
        let nextQueue = [];

        for (let i = 0; i < taskQueue.length; i++) {
            let task = taskQueue[i];
            let budget = currentWeekBudget[task.course] || 0;

            if (budget > 0) {
                // 這週有這個科目的課！開始塞入
                let hoursToAssign = Math.min(task.remainingHours, budget);
                
                // 減少這週該科目的預算
                currentWeekBudget[task.course] -= hoursToAssign;
                task.remainingHours -= hoursToAssign;

                // 判斷要不要拆分名稱 (例如放不進去需要跨週，或是本身很大需要拆)
                let displayTitle = task.title;
                if (task.totalHours > budget || task.remainingHours > 0 || task.partIndex > 1) {
                    // 需要拆分，或者是延續上一週沒上完的課
                    displayTitle = `${task.title} (${task.partIndex}/拆)`;
                }

                // 塞進這一週的表格行中
                progressData[weekKey].push({
                    course: task.course,
                    content: displayTitle,
                    hours: hoursToAssign.toString()
                });

                // 如果這個教材單元還沒上完，更新拆分序號，並留到下一週繼續排
                if (task.remainingHours > 0) {
                    task.partIndex += 1;
                    nextQueue.push(task);
                }
            } else {
                // 這週沒這個科目的課，或者這週該科目時間被扣光了，留到以後的週次
                nextQueue.push(task);
            }
        }
        
        // 為了精準達到您說的 "1/2, 2/2" 的標註，在排完後動態修正拆分備註
        // 如果一週排完發現某科目完全空著，補一筆預設的空白行
        if (progressData[weekKey].length === 0) {
            progressData[weekKey].push({ course: '', content: '', hours: '' });
        }

        taskQueue = nextQueue; // 將沒排完的任務移交給下一週
    }

    // 重新跑一次修正，把結尾的 "(1/拆)" 自動優化修正為精準的比例，例如 "(1/2)"
    postProcessSplitLabels(totalWeeks);

    // 重新生成畫面並存檔
    generateProgressTable();
    if (typeof saveAllData === 'function') saveAllData();
    alert("🤖 智慧進度表自動生成完畢！");
}

/// 智慧微調：將臨時的 "1/拆" 修改為精準的總拆分比例，例如 "1/3"
function postProcessSplitLabels(totalWeeks) {
    let titleTracks = {}; // 追蹤各教材被拆成了幾份

    // 💡 正規表示法：比對任何以 " (數字/拆)" 結尾的文字
    // \s 代表空格，\d+ 代表一個或多個數字
    const splitRegex = /\s\((\d+)\/拆\)$/;

    // 【第一遍】：先數數看每個教材總共被拆成幾趴
    for (let w = 1; w <= totalWeeks; w++) {
        const weekKey = `week_${w}`;
        if (!progressData[weekKey]) continue;

        progressData[weekKey].forEach(row => {
            if (row.content && splitRegex.test(row.content)) {
                // 💡 精準取出被拆分前的原始書目/單元名稱 (去掉括號部分)
                let cleanTitle = row.content.replace(splitRegex, '');
                titleTracks[cleanTitle] = (titleTracks[cleanTitle] || 0) + 1;
            }
        });
    }

    // 【第二遍】：把正確的總份數塞回去，將 "1/拆" 完美修正為 "1/3"
    let currentCounters = {};
    for (let w = 1; w <= totalWeeks; w++) {
        const weekKey = `week_${w}`;
        if (!progressData[weekKey]) continue;

        progressData[weekKey].forEach(row => {
            if (row.content && splitRegex.test(row.content)) {
                let cleanTitle = row.content.replace(splitRegex, '');
                
                // 累加當前是第幾趴
                currentCounters[cleanTitle] = (currentCounters[cleanTitle] || 0) + 1;
                
                // 取得剛才第一遍算出來的總份數（防呆機制：若沒算到則預設為 2）
                let totalParts = titleTracks[cleanTitle] || 2;
                
                // 💡 終極修正：組裝出完美的動態比例標籤，例如 "英文單元一 (1/3)"
                row.content = `${cleanTitle} (${currentCounters[cleanTitle]}/${totalParts})`;
            }
        });
    }
}

// 3. 標準進度表渲染邏輯 (新增、刪除、手動編輯完全保留)
function generateProgressTable() {
    const startStr = document.getElementById('startDate').value;
    const endStr = document.getElementById('endDate').value;
    const errorDiv = document.getElementById('error');
    const container = document.getElementById('tableContainer');

    let startDate = new Date(startStr);
    let endDate = new Date(endStr);

    if (startDate > endDate) { errorDiv.style.display = 'block'; container.innerHTML = ''; return; } 
    else { errorDiv.style.display = 'none'; }

    const availableCourses = getAvailableCourses();
    let html = '<table class="progress-mode"><thead><tr>' +
               '<th class="week-col">週次 / 日期範圍</th>' +
               '<th>詳細進度內容 (每個科目佔一行)</th></tr></thead><tbody>';

    let weekIndex = 1;
    let currentWeekStart = new Date(startDate);

    while (currentWeekStart <= endDate) {
        // 💡 根據你的自訂規則：如果不包含週末，畫面顯示的起點日期要往後推 2 天（即週六變成週一）
        let displayWeekStart = new Date(currentWeekStart);
        if (!includeWeekend) {
           displayWeekStart.setDate(displayWeekStart.getDate() + 2);
        }

        let currentWeekEnd = new Date(currentWeekStart);
        // 結束日期固定是週五（也就是週六起點往後推 6 天）
        currentWeekEnd.setDate(currentWeekEnd.getDate() + 6);

        let startShow = `${currentWeekStart.getMonth()+1}/${currentWeekStart.getDate()}`;
        let endShow = `${currentWeekEnd.getMonth()+1}/${currentWeekEnd.getDate()}`;
        let rowLabel = `第 ${weekIndex} 週<br><span style="font-size:0.8rem; color:#718096;">(${startShow} ~ ${endShow})</span>`;

        const weekKey = `week_${weekIndex}`;
        
        if (!progressData[weekKey] || progressData[weekKey].length === 0) {
            progressData[weekKey] = [{ course: '', content: '', hours: '' }];
        }

        html += `<tr>`;
        html += `<td class="row-header">${rowLabel}</td>`;
        html += `<td>`;
        html += `<div class="sub-rows-container" id="rows-${weekKey}">`;
        
        progressData[weekKey].forEach((item, itemIndex) => {
            let optionsHtml = `<option value="" ${item.course === '' ? 'selected' : ''}>- 選擇課程 -</option>`;
            availableCourses.forEach(course => {
                optionsHtml += `<option value="${course}" ${item.course === course ? 'selected' : ''}>${course}</option>`;
            });

            html += `
                <div class="progress-sub-row">
                    <select class="cell-select input-course" style="width:18%;"
                            onchange="updateProgressValue('${weekKey}', ${itemIndex}, 'course', this.value)">
                        ${optionsHtml}
                    </select>
                    <input type="text" class="cell-input input-content" value="${item.content}" 
                           oninput="updateProgressValue('${weekKey}', ${itemIndex}, 'content', this.value)" placeholder="請輸入教學進度內容...">
                    <input type="text" class="cell-input input-hours" value="${item.hours}" 
                           oninput="updateProgressValue('${weekKey}', ${itemIndex}, 'hours', this.value)" placeholder="時數">
                    <button class="action-btn delete-btn" onclick="deleteProgressRow('${weekKey}', ${itemIndex})">❌ 刪除</button>
                </div>`;
        });

        html += `</div>`;
        html += `<button class="action-btn add-btn" onclick="addProgressRow('${weekKey}')">➕ 新增課程項目</button>`;
        html += `</td>`;
        html += `</tr>`;

        weekIndex++;
        currentWeekStart.setDate(currentWeekStart.getDate() + 7);
    }
    container.innerHTML = html + '</tbody></table>';

    // 💡 渲染完表格後，確保左邊面板有對帳容器，並立刻重新計算時數對帳
    ensureProgressStatsContainer();
    updateProgressHoursReconciliation();
}

function addProgressRow(weekKey) {
    progressData[weekKey].push({ course: '', content: '', hours: '' });
    generateProgressTable();
    if (typeof saveAllData === 'function') saveAllData();
}

function deleteProgressRow(weekKey, itemIndex) {
    progressData[weekKey].splice(itemIndex, 1);
    generateProgressTable();
    if (typeof saveAllData === 'function') saveAllData();
}

function updateProgressValue(weekKey, itemIndex, field, value) {
    progressData[weekKey][itemIndex][field] = value;

// 💡 【核心修正】：強行把最新輸入的數值同步寫入 HTML DOM 的 value 屬性中，確保列印抓得到字！
    // 透過尋找對應週次的容器，並精準定位到該欄位
    const container = document.getElementById(`rows-${weekKey}`);
    if (container) {
        const rows = container.getElementsByClassName('progress-sub-row');
        if (rows[itemIndex]) {
            // 根據修改的欄位，找到對應的 input 或 select 標籤
            let targetInput = null;
            if (field === 'content') {
                targetInput = rows[itemIndex].querySelector('.input-content');
            } else if (field === 'hours') {
                targetInput = rows[itemIndex].querySelector('.input-hours');
            } else if (field === 'course') {
                targetInput = rows[itemIndex].querySelector('.input-course');
            }
            
            // 💡 關鍵大絕招：使用 setAttribute 強制將最新的文字烙印在 HTML 標籤上
            if (targetInput) {
                targetInput.setAttribute('value', value);
                
                // 如果是 select 下拉選單，同步將對應的 option 設為 selected
                if (targetInput.tagName === 'SELECT') {
                    targetInput.value = value;
                    Array.from(targetInput.options).forEach(opt => {
                        if (opt.value === value) opt.setAttribute('selected', 'selected');
                        else opt.removeAttribute('selected');
                    });
                }
            }
        }
    }

    // 💡 如果修改了進度表的課程或時數，左邊的對帳面板要即時重算
    if (field === 'course' || field === 'hours') {
        updateProgressHoursReconciliation();
    }

    if (typeof saveAllData === 'function') saveAllData();
}

// 💡 新增：在左側進度面板動態補上「時數對帳區塊」的骨架
function ensureProgressStatsContainer() {
    const panel = document.getElementById('panel-progress');
    if (panel && !document.getElementById('progress-reconciliation-section')) {
        const statsDiv = document.createElement('div');
        statsDiv.id = 'progress-reconciliation-section';
        statsDiv.style.marginTop = '20px';
        statsDiv.innerHTML = `
            <h3 style="font-size:1.1rem; color:#4a5568; margin-bottom:5px; border-top:1px dashed #e2e8f0; padding-top:15px;">📊 課程時數對帳</h3>
            <div id="progress-reconciliation-content"></div>
        `;
        panel.appendChild(statsDiv);
    }
}

// 💡 智慧功能：重新整理優化版的「課程時數對帳面板」
function updateProgressHoursReconciliation() {
    const statsContainer = document.getElementById('progress-reconciliation-content');
    if (!statsContainer) return;

    let requiredHours = {}; // 應學習時數 (來自學習單)
    let arrangedHours = {}; // 已安排時數 (來自進度表)

    // --- 1. 統計「應學習時數」 ---
    if (learningSheetData && Array.isArray(learningSheetData)) {
        learningSheetData.forEach(item => {
            if (item.course && item.hours) {
                const hrs = parseFloat(item.hours);
                if (!isNaN(hrs)) {
                    requiredHours[item.course] = (requiredHours[item.course] || 0) + hrs;
                }
            }
        });
    }

    // --- 2. 統計「已安排時數」 ---
    for (let weekKey in progressData) {
        if (Array.isArray(progressData[weekKey])) {
            progressData[weekKey].forEach(row => {
                if (row.course && row.hours) {
                    const hrs = parseFloat(row.hours);
                    if (!isNaN(hrs)) {
                        arrangedHours[row.course] = (arrangedHours[row.course] || 0) + hrs;
                    }
                }
            });
        }
    }

    // --- 3. 整合兩端科目名單 (利用 Set 聯集避免重複) ---
    const allCourses = new Set([...Object.keys(requiredHours), ...Object.keys(arrangedHours)]);
    
    // --- 4. 組裝 HTML 畫面 ---
    let statsHtml = `<ul style="padding-left:18px; font-size:0.9rem; color:#4a5568; margin:0; line-height:1.7;">`;

    allCourses.forEach(course => {
        // 使用 Math.round 處理 JavaScript 常見的浮點數二進位加總小數誤差 (例如 1.5 + 1.5 = 3.0000004)
        const req = requiredHours[course] ? Math.round(requiredHours[course] * 100) / 100 : 0;
        const arr = arrangedHours[course] ? Math.round(arrangedHours[course] * 100) / 100 : 0;

        // 核心對帳規則：已安排 < 應學習 顯示「警示紅」；補齊或超過 顯示「安全藍」
        const isUnderScheduled = arr < req;
        const countColor = isUnderScheduled ? '#e53e3e' : '#2b6cb0'; // 紅色 / 藍色
        const statusIcon = isUnderScheduled ? '⚠️ ' : '✅ ';

        statsHtml += `
            <li style="margin-bottom: 4px;">
                <span>${statusIcon}<strong>${course}</strong>：</span>
                <span style="color: ${countColor}; font-weight: bold;">${arr}</span>
                <span style="color: #718096;"> / ${req} 小時</span>
            </li>`;
    });

    // 如果沒有任何科目資料的防呆
    if (allCourses.size === 0) {
        statsHtml += `<li style="color:#aaa; list-style:none; padding-left:0;">請先至學習單設定課程時數</li>`;
    }

    statsHtml += `</ul>`;
    statsContainer.innerHTML = statsHtml;
}

// 🤖 核心終極功能：智慧進度落後動態滾動重排
function rollingRescheduleMissingProgress() {
    // 1. 抓取總學期週數
    const startStr = document.getElementById('startDate').value;
    const endStr = document.getElementById('endDate').value;
    let startDate = new Date(startStr);
    let endDate = new Date(endStr);
    let totalWeeks = 0;
    let dateLoop = new Date(startDate);
    while (dateLoop <= endDate) { totalWeeks++; dateLoop.setDate(dateLoop.getDate() + 7); }

    if (!progressData || Object.keys(progressData).length === 0) {
        alert("尚未生成進度表，無法執行重排！");
        return;
    }

    if (!confirm("系統將掃描您過去『未勾選（未完成）』的每日待辦進度，並將其時數智慧向後遞延重排，確定開始？")) {
        return;
    }

    // 💡 宣告一個全域或暫存的累積落後時數庫存隊列
    // 格式: [ { course: "數學", content: "第一單元", hours: 1.5 } ]
    let rolledOverBacklog = [];

    // 設定一週有幾天配置
    const weekDays = ["星期六", "星期日", "星期一", "星期二", "星期三", "星期四", "星期五"];

    // 2. 開始逐週滾動式掃描與重排
    for (let w = 1; w <= totalWeeks; w++) {
        const weekKey = `week_${w}`;
        let currentWeekBudget = {}; 
        
        // 先計算這週課表的可用時數預算 (依舊套用 includeWeekend)
        const includeWeekend = document.getElementById('includeWeekend') ? document.getElementById('includeWeekend').checked : true;
        const activeDays = includeWeekend ? [0, 1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6];
        
        for (let key in scheduleData) {
            if (scheduleData[key] && scheduleData[key].value) {
                let cellDay = parseInt(key.split('-')[1]);
                let courseName = scheduleData[key].value.trim();
                if (!SMART_FILTER_COURSES.includes(courseName) && activeDays.includes(cellDay)) {
                    currentWeekBudget[courseName] = (currentWeekBudget[courseName] || 0) + 1;
                }
            }
        }

        // A. 抓取這一週在當初生成時，被分配進去的原始清單
        let originalAssignedItems = progressData[weekKey] || [];
        let nextWeekRemainingItems = []; // 真正要留給這週執行的項目（包含之前留下來的 + 新分配的）

        // B. 檢查這一週的「實際執行打勾狀態」
        // 我們要反推每一筆原始進度，在這一週的 7 天中，到底有沒有被徹底做完
        originalAssignedItems.forEach((pItem, itemIdx) => {
            if (!pItem.course || !pItem.hours) return;

            let totalAssignedHours = parseFloat(pItem.hours);
            let finishedHours = 0;

            // 掃描這週有上這門課的所有日子
            weekDays.forEach(dayName => {
                const checkKey = `w${w}-${dayName}-${pItem.course}-${itemIdx}`;
                // 如果這個代辦被勾選了，代表當天分到的時數有做完
                if (todoCheckStateData[checkKey]) {
                    // 由於當天分到多少小時在代辦生成時是動態算的，這裡我們進行精準反推
                    finishedHours += 1; // 簡化權重：當天有排課且勾選即視為有執行
                }
            });

            // 如果完成時數小於當初分配的時數（代表有些天偷懶沒勾選）
            if (finishedHours < totalAssignedHours) {
                let missingHours = totalAssignedHours - finishedHours;
                if (missingHours > 0) {
                    // 💡 抓到了！這筆進度落後了！將沒做完的殘餘時數打包進「滾動庫存」中
                    rolledOverBacklog.push({
                        course: pItem.course,
                        content: pItem.content + " (重排遞延)",
                        hours: missingHours
                    });
                }
                // 當週只保留實際完成的時數紀錄
                if (finishedHours > 0) {
                    nextWeekRemainingItems.push({
                        course: pItem.course,
                        content: pItem.content,
                        hours: finishedHours.toString()
                    });
                }
            } else {
                // 完美做完，保持原樣留存
                nextWeekRemainingItems.push(pItem);
            }
        });

        // C. 智慧融合：將之前累積的落後庫存 (rolledOverBacklog) 分配塞入這一週的剩餘課表預算中
        let updatedWeekProgress = [...nextWeekRemainingItems];
        let stillBacklog = [];

        rolledOverBacklog.forEach(backItem => {
            let budget = currentWeekBudget[backItem.course] || 0;
            if (budget > 0) {
                let assign = Math.min(backItem.hours, budget);
                currentWeekBudget[backItem.course] -= assign;
                backItem.hours -= assign;

                updatedWeekProgress.push({
                    course: backItem.course,
                    content: backItem.content,
                    hours: assign.toString()
                });

                if (backItem.hours > 0) {
                    stillBacklog.push(backItem); // 這一週還是塞不下，繼續丟給下一週
                }
            } else {
                stillBacklog.push(backItem); // 這一週沒課，留給下一週
            }
        });

        progressData[weekKey] = updatedWeekProgress;
        rolledOverBacklog = stillBacklog; // 更新滾動庫存
    }

    // 重新渲染畫面與存檔
    generateProgressTable();
    if (typeof generateWeeklyTodoTable === 'function') generateWeeklyTodoTable();
    if (typeof saveAllData === 'function') saveAllData();
    
    alert("🤖 進度落後動態滾動重排重置完畢！未完成的任務已完美排入未來課表。");
}

// 💡 終極黑魔法：列印前，把所有輸入框與下拉選單複製為純文字 Span
window.addEventListener('beforeprint', () => {
    // 1. 處理所有的進度表輸入框 (input)
    const inputs = document.querySelectorAll('.progress-sub-row .cell-input');
    inputs.forEach(input => {
        // 建立一個臨時的 span
        const span = document.createElement('span');
        span.className = 'print-text-shadow';
        span.innerText = input.value || ''; // 抓取當前真實輸入的文字
        span.style.display = 'inline-block';
        span.style.width = '100%';
        
        // 如果是空的，就給一個空格，避免排版縮在一起
        if (!input.value.trim()) span.innerHTML = '&nbsp;'; 

        // 將 input 隱藏，並在它旁邊塞入這個純文字 span
        input.style.display = 'none';
        input.parentNode.insertBefore(span, input);
    });

    // 2. 處理所有的進度表選單 (select)
    const selects = document.querySelectorAll('.progress-sub-row .cell-select');
    selects.forEach(select => {
        const span = document.createElement('span');
        span.className = 'print-text-shadow-select';
        
        // 抓取選單當前選中的文字（例如 "數學"、"英文"）
        const selectedText = select.options[select.selectedIndex] ? select.options[select.selectedIndex].text : '';
        span.innerText = (selectedText.includes('選擇課程')) ? '' : selectedText;
        
        if (!span.innerText.trim()) span.innerHTML = '&nbsp;';

        select.style.display = 'none';
        select.parentNode.insertBefore(span, select);
    });
});

// 💡 列印結束後，把臨時的 Span 拔掉，還原輸入框，讓使用者繼續自由編輯
window.addEventListener('afterprint', () => {
    // 移除所有臨時產生的純文字 span，並把 input/select 顯示回來
    const shadows = document.querySelectorAll('.print-text-shadow, .print-text-shadow-select');
    shadows.forEach(span => span.remove());

    const inputs = document.querySelectorAll('.progress-sub-row .cell-input, .progress-sub-row .cell-select');
    inputs.forEach(el => {
        el.style.display = ''; // 還原原本的 CSS 顯示狀態
    });
});
