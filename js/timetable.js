let scheduleData = {}; // 課表記憶體

function generateTimetable() {
    const startHour = parseInt(document.getElementById('startTime').value);
    const endHour = parseInt(document.getElementById('endTime').value);
    const errorDiv = document.getElementById('error');
    const container = document.getElementById('tableContainer');

    // 💡 讀取左側控制鍵：是否包含星期六、日
    const weekendCheckbox = document.getElementById('includeWeekend');
    const includeWeekend = weekendCheckbox ? weekendCheckbox.checked : true;

    if (startHour >= endHour) { errorDiv.style.display = 'block'; container.innerHTML = ''; return; } 
    else { errorDiv.style.display = 'none'; }

    // 根據控制鍵，動態決定今天有哪些日子要畫出來
    let days = [];
    if (includeWeekend) {
        // 原本的需求：從週六排到週五
        days = [
            { name: "星期六", isWeekend: true, index: 0 },
            { name: "星期日", isWeekend: true, index: 1 },
            { name: "星期一", isWeekend: false, index: 2 },
            { name: "星期二", isWeekend: false, index: 3 },
            { name: "星期三", isWeekend: false, index: 4 },
            { name: "星期四", isWeekend: false, index: 5 },
            { name: "星期五", isWeekend: false, index: 6 }
        ];
    } else {
        // 隱藏週末：只留下週一到週五
        days = [
            { name: "星期一", isWeekend: false, index: 2 },
            { name: "星期二", isWeekend: false, index: 3 },
            { name: "星期三", isWeekend: false, index: 4 },
            { name: "星期四", isWeekend: false, index: 5 },
            { name: "星期五", isWeekend: false, index: 6 }
        ];
    }

    let html = '<table class="timetable-mode"><thead><tr><th>時間 / 星期</th>';
    
    // 💡 建立表頭，如果是週末就套用新寫的 .weekend-th 綠色樣式
    days.forEach(day => { 
        let thClass = day.isWeekend ? 'class="weekend-th"' : '';
        html += `<th ${thClass}>${day.name}</th>`; 
    });
    html += '</tr></thead><tbody>';

    for (let hour = startHour; hour < endHour; hour++) {
        html += `<tr><td class="row-header time-col">${hour}:00 ~ ${hour + 1}:00</td>`;
        days.forEach(day => {
            const key = `${hour}-${day.index}`;
            const saved = scheduleData[key] || { type: 'select', value: '' };
            html += `<td><div class="cell-container" id="container-${key}">${getCourseCellHtml(key, saved, 'timetable')}</div></td>`;
        });
        html += '</tr>';
    }
    container.innerHTML = html + '</tbody></table>';

    ensureTimetableStatsContainer();
    // 💡 執行時數統計（統計時也會智慧過濾掉隱藏的日子）
    updateTimetableStats(days);
}

function ensureTimetableStatsContainer() {
    const panel = document.getElementById('panel-timetable');
    if (panel && !document.getElementById('timetable-stats-section')) {
        const statsDiv = document.createElement('div');
        statsDiv.id = 'timetable-stats-section';
        statsDiv.style.marginTop = '20px';
        statsDiv.innerHTML = `
            <h3 style="font-size:1.1rem; color:#4a5568; margin-bottom:5px; border-top:1px dashed #e2e8f0; padding-top:15px;">📊 當週時數統計</h3>
            <div id="timetable-stats-content"></div>
        `;
        panel.appendChild(statsDiv);
    }
}

// 💡 智慧功能：統計時數，若週末被隱藏，則週末排好的課不列入當前總時數計算
function updateTimetableStats(activeDays) {
    const statsContainer = document.getElementById('timetable-stats-content');
    if (!statsContainer) return;

    // 💡 關鍵修正：每次重算時，必須嚴格去抓取 HTML 目前選取的最新起迄時間數字
    const startHour = parseInt(document.getElementById('startTime').value, 10);
    const endHour = parseInt(document.getElementById('endTime').value, 10);

    // 將當前有顯示的星期索引存成一個陣列，方便比對
    const activeIndices = (activeDays || []).map(d => d.index);

    let courseHours = {};
    let totalScheduled = 0;

    for (let key in scheduleData) {
        if (scheduleData[key] && scheduleData[key].value) {
            let courseName = scheduleData[key].value.trim();
            
            let keyParts = key.split('-');
            if (keyParts.length < 2) continue;
            
            let cellHour = parseInt(keyParts[0], 10);    // 💡 這是課表格子的「小時」
            let cellDayIndex = parseInt(keyParts[1], 10); // 這是課表格子的「星期」

            // 💡 核心過濾條件：格子必須同時落在 [當前顯示的星期] 且 介於 [開始時間 ~ 結束時間] 之間，才算數！
            if (cellHour >= startHour && cellHour < endHour) {
                if (courseName !== "" && (activeIndices.length === 0 || activeIndices.includes(cellDayIndex))) {
                    courseHours[courseName] = (courseHours[courseName] || 0) + 1;
                    totalScheduled += 1;
                }
            }
        }
    }

    let statsHtml = `
        <div style="background:#f7fafc; padding:10px; border-radius:6px; border:1px solid #e2e8f0; font-size:0.85rem; color:#4a5568; margin-bottom:10px;">
            當前畫面總時數：<strong>${totalScheduled}</strong> 小時
        </div>
        <ul style="padding-left:18px; font-size:0.9rem; color:#4a5568; margin:0; line-height:1.6;">
    `;

    for (let course in courseHours) {
        let colorStyle = "";
        if (course === '休息') colorStyle = "color:#38a169; font-weight:bold;";
        if (course === '自主學習' || course === '閱讀') colorStyle = "color:#3182ce; font-weight:bold;";
        if (course === '複習') colorStyle = "color:#8b4513; font-weight:bold;";
        if (course === '加強/測驗') colorStyle = "color:#e53e3e; font-weight:bold;";
        if (course === '彈性') colorStyle = "color:#dd6b20; font-weight:bold;";

        statsHtml += `<li><span style="${colorStyle}">${course}</span>: ${courseHours[course]} 小時</li>`;
    }

    if (totalScheduled === 0) {
        statsHtml += `<li style="color:#aaa; list-style:none; padding-left:0;">當前畫面無安排課程</li>`;
    }

    statsHtml += `</ul>`;
    statsContainer.innerHTML = statsHtml;
}
