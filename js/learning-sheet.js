// 學習單核心資料庫 (結構微調：將 rangeStart, rangeEnd 合併為單一的 unit)
let learningSheetData = []; 

function generateLearningSheetTable() {
    const container = document.getElementById('tableContainer');
    
    // 1. 動態抓取週課表目前有的不重複課程
    const availableCourses = typeof getAvailableCourses === 'function' ? getAvailableCourses() : ["休息", "自主學習", "彈性"];

    // 2. 如果資料庫是空的，預設給它一行空白的學習單項目
    if (learningSheetData.length === 0) {
        learningSheetData.push({ course: '', book: '', unit: '', hours: '' });
    }

    // 3. 開始組裝 HTML 表格 (表頭修改為：單元 / 章節)
    let html = '<table class="learning-sheet-mode"><thead><tr>' +
               '<th class="col-course">課程</th>' +
               '<th>書目 / 課本</th>' +
               '<th>單元 / 章節</th>' +
               '<th class="col-hours">單元時數</th>' +
               '<th class="col-action">操作</th></tr></thead><tbody>';

    learningSheetData.forEach((item, index) => {
        // 組裝課程下拉選單
        let courseOptions = `<option value="" ${item.course === '' ? 'selected' : ''}>- 選擇課程 -</option>`;
        availableCourses.forEach(course => {
            courseOptions += `<option value="${course}" ${item.course === course ? 'selected' : ''}>${course}</option>`;
        });

        // 組裝時數下拉選單 (1 ~ 6 小時)
        const hourOptions = ['', '1', '2', '3', '4', '5', '6'];
        let hoursOptionsHtml = `<option value="" ${item.hours === '' ? 'selected' : ''}>- 請選擇 -</option>`;
        hourOptions.slice(1).forEach(h => {
            hoursOptionsHtml += `<option value="${h}" ${item.hours === h ? 'selected' : ''}>${h} 小時</option>`;
        });

        html += `<tr>
            <td>
                <select class="cell-select" onchange="updateLearningSheetValue(${index}, 'course', this.value)">
                    ${courseOptions}
                </select>
            </td>
            <td>
                <input type="text" class="cell-input" style="text-align:left;" value="${item.book || ''}" 
                       oninput="updateLearningSheetValue(${index}, 'book', this.value)" placeholder="例如: 世紀經典幾何學">
            </td>
            <td>
                <!-- 💡 修改：改為單一的可編輯文字框 -->
                <input type="text" class="cell-input" style="text-align:left;" value="${item.unit || ''}" 
                       oninput="updateLearningSheetValue(${index}, 'unit', this.value)" placeholder="例如: 第一章 空間向量">
            </td>
            <td>
                <select class="cell-select" onchange="updateLearningSheetValue(${index}, 'hours', this.value)">
                    ${hoursOptionsHtml}
                </select>
            </td>
            <td>
                <button class="action-btn delete-btn" onclick="deleteLearningSheetRow(${index})">❌ 刪除</button>
            </td>
        </tr>`;
    });

    html += `</tbody></table>`;
    html += `<button class="action-btn add-btn" style="margin-top: 15px;" onclick="addLearningSheetRow()">➕ 新增學習清單項目</button>`;
    
    container.innerHTML = html;

    // 4. 更新左側統計
    updateLearningSheetStats();
}

function addLearningSheetRow() {
    learningSheetData.push({ course: '', book: '', unit: '', hours: '' });
    generateLearningSheetTable();
    if (typeof saveAllData === 'function') saveAllData();
}

function deleteLearningSheetRow(index) {
    learningSheetData.splice(index, 1);
    generateLearningSheetTable();
    if (typeof saveAllData === 'function') saveAllData();
}

function updateLearningSheetValue(index, field, value) {
    // 防呆：相容舊的備份資料結構，如果沒有該屬性就初始化
    if (!learningSheetData[index]) learningSheetData[index] = {};
    
    learningSheetData[index][field] = value;
    
    // 如果修改了時數或課程，左邊的統計面板要即時重新計算
    if (field === 'hours' || field === 'course') {
        updateLearningSheetStats();
    }
    if (typeof saveAllData === 'function') saveAllData();
}

// 💡 升級功能：動態計算總時數，並在科目清單中顯示「(共 ? 小時)」
function updateLearningSheetStats() {
    const statsContainer = document.getElementById('learning-stats-content');
    if (!statsContainer) return;

    let totalHours = 0;
    let courseStats = {}; // 用來統計各科目的筆數與時數累加

    learningSheetData.forEach(item => {

        let hrs = item.hours ? parseFloat(item.hours) : 0;
        totalHours += hrs;

        if (item.course && item.course.trim() !== "") {
            let courseName = item.course.trim();
            if (!courseStats[courseName]) {
                courseStats[courseName] = { count: 0, hours: 0 };
            }
            courseStats[courseName].count += 1;
            courseStats[courseName].hours += hrs;
        }
    });

    // 💡 智慧小數點修正：消除 JavaScript 二進位浮點數加總造成的微小誤差 (例如 1.5 + 1.5 = 3.0000004)
    totalHours = Math.round(totalHours * 100) / 100;

    // 組裝左邊面板的統計 HTML
    let statsHtml = `
        <div style="background:#ebf8ff; padding:15px; border-radius:8px; border:1px solid #bee3f8; margin-top:10px; text-align:center;">
            <span style="font-size:0.9rem; color:#2b6cb0; font-weight:bold;">學習單規劃總時數</span>
            <div style="font-size:2rem; font-weight:bold; color:#2b4c7e; margin-top:5px;">${totalHours} <span style="font-size:1rem;">小時</span></div>
        </div>
        <div style="margin-top:15px;">
            <label style="font-size:0.85rem; color:#718096;">已規劃有效科目數：${Object.keys(courseStats).length} 個</label>
            <ul style="padding-left:20px; font-size:0.9rem; color:#4a5568; margin-top:8px; line-height:1.8;">
    `;

    for (let course in courseStats) {
        // 💡 智慧小數點修正：個別科目時數也進行四捨五入優化
        let displayHours = Math.round(courseStats[course].hours * 100) / 100;
        statsHtml += `<li><strong>${course}</strong>: 已安排 ${courseStats[course].count} 個單元 <span style="color:#2b6cb0; font-weight:600;">(共 ${displayHours} 小時)</span></li>`;
    }

    if (Object.keys(courseStats).length === 0) {
        statsHtml += `<li style="color:#aaa; list-style:none; padding-left:0;">暫無科目規劃</li>`;
    }

    statsHtml += `</ul></div>`;
    statsContainer.innerHTML = statsHtml;
}
