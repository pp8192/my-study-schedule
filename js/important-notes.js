// 💡 統一風格：改為獨立檔案私有資料庫
let importantNotesData = []; 

function generateImportantNotesTable() {
    const container = document.getElementById('tableContainer');
    const startYear = parseInt(document.getElementById('noteStartYear').value);
    const endYear = parseInt(document.getElementById('noteEndYear').value);

    if (startYear > endYear) {
        document.getElementById('error').style.display = 'block';
        container.innerHTML = '';
        return;
    } else {
        document.getElementById('error').style.display = 'none';
    }

    // 1. 核心結構歸帳初始化
    let structuredNotes = {};
    for (let y = startYear; y <= endYear; y++) {
        structuredNotes[y] = {};
        for (let m = 1; m <= 12; m++) {
            structuredNotes[y][m] = [];
        }
    }

    // 2. 掃描原始資料庫並打包索引
    importantNotesData.forEach((item, originalIndex) => {
        let y = parseInt(item.year);
        let m = parseInt(item.month);
        let d = parseInt(item.day);
        
        if (structuredNotes[y] && structuredNotes[y][m]) {
            structuredNotes[y][m].push({ 
                day: d, 
                content: item.content,
                originalIndex: originalIndex 
            });
        }
    });

    // 3. 開始組裝 HTML 表格
    let html = '<table class="notes-table-mode"><thead><tr>' +
               '<th style="width: 100px;">年份</th>' +
               '<th style="width: 100px;">月份</th>' +
               '<th>重要記事內容 (可直接點擊文字編輯)</th></tr></thead><tbody>';

    for (let y = startYear; y <= endYear; y++) {
        for (let m = 1; m <= 12; m++) {
            html += `<tr>`;
            
            if (m === 1) {
                html += `<td rowspan="12" class="row-header year-col">${y} 年</td>`;
            }
            
            html += `<td class="row-header month-col">${m} 月</td>`;
            
            let monthItems = structuredNotes[y][m];
            monthItems.sort((a, b) => a.day - b.day);
            
            let cellContentHtml = '';
            monthItems.forEach(item => {
                cellContentHtml += `
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; padding: 4px 8px; background: #fcfcfc; border: 1px solid #edf2f7; border-radius: 4px;">
                        <div style="display: flex; gap: 5px; flex: 1; align-items: center;">
                            <span style="color: #4a5568; font-weight: bold; font-size: 0.9rem; user-select: none;">(${item.day}日)</span>
                            <span class="note-text-editable" 
                                  contenteditable="true" 
                                  style="flex: 1; outline: none; padding: 2px 4px; border-radius: 3px;" 
                                  onblur="updateImportantNoteContent(${item.originalIndex}, this.innerText)"
                                  onkeydown="preventEnterKey(event, this)">${item.content}</span>
                        </div>
                        <button class="action-btn delete-btn" 
                                style="padding: 2px 6px; font-size: 0.75rem; margin-left: 10px; border-radius: 3px;" 
                                onclick="deleteImportantNoteItem(${item.originalIndex})">❌ 刪除</button>
                    </div>`;
            });
            
            html += `<td style="text-align: left; vertical-align: top;">${cellContentHtml}</td>`;
            html += `</tr>`;
        }
        
        if (y < endYear) {
            html += `<tr class="year-divider"><td colspan="3" style="padding:0; height:4px; background:#cbd5e0;"></td></tr>`;
        }
    }

    html += `</tbody></table>`;
    container.innerHTML = html;
    addEditableCellFocusEffects();
}

function addImportantNoteItem() {
    const y = document.getElementById('noteInputYear').value;
    const m = document.getElementById('noteInputMonth').value;
    const d = document.getElementById('noteInputDay').value;
    const content = document.getElementById('noteInputContent').value.trim();

    if (!content) { alert("請輸入記事內容！"); return; }

    importantNotesData.push({ year: y, month: m, day: d, content: content });
    document.getElementById('noteInputContent').value = '';
    
    generateImportantNotesTable();
    if (typeof saveAllData === 'function') saveAllData();
}

function updateImportantNoteContent(originalIndex, newText) {
    if (importantNotesData[originalIndex]) {
        if (newText.trim() === '') {
            deleteImportantNoteItem(originalIndex);
            return;
        }
        importantNotesData[originalIndex].content = newText.trim();
        if (typeof saveAllData === 'function') saveAllData();
    }
}

function deleteImportantNoteItem(originalIndex) {
    if (confirm("確定要刪除這條記事嗎？")) {
        importantNotesData.splice(originalIndex, 1);
        generateImportantNotesTable();
        if (typeof saveAllData === 'function') saveAllData();
    }
}

function preventEnterKey(event, element) {
    if (event.key === 'Enter') {
        event.preventDefault();
        element.blur();
    }
}

function addEditableCellFocusEffects() {
    const editables = document.querySelectorAll('.note-text-editable');
    editables.forEach(el => {
        el.addEventListener('focus', () => {
            el.parentElement.parentElement.style.border = '1px solid #4299e1';
            el.parentElement.parentElement.style.boxShadow = '0 0 3px rgba(66,153,225,0.3)';
        });
        el.addEventListener('blur', () => {
            el.parentElement.parentElement.style.border = '1px solid #edf2f7';
            el.parentElement.parentElement.style.boxShadow = 'none';
        });
    });
}
