/* ==========================================
   Jawoon High School Meal Viewer App Script
   Pure JavaScript Logic & NEIS API Integration
   ========================================== */

// 19 Standard Korean School Meal Allergens Map
const ALLERGEN_MAP = {
    1: '난류',
    2: '우유',
    3: '메밀',
    4: '땅콩',
    5: '대두',
    6: '밀',
    7: '고등어',
    8: '게',
    9: '새우',
    10: '돼지고기',
    11: '복숭아',
    12: '토마토',
    13: '아황산류',
    14: '호두',
    15: '닭고기',
    16: '소고기',
    17: '오징어',
    18: '조개류(굴,전복,홍합 등)',
    19: '잣'
};

// Global App State
const state = {
    currentDate: new Date(),
    currentView: 'daily',
    selectedAllergens: [],
    schoolInfo: {
        officeCode: 'B10',
        schoolCode: '7010703',
        name: '자운고등학교',
        kind: '공립 / 남녀공학 (일반고)',
        tel: '02-998-2929',
        address: '서울특별시 도봉구 노해로69길 150 (창동)',
        homepage: 'http://jawoon.sen.hs.kr'
    },
    apiKey: '',
    theme: 'dark',
    mealCache: {} // Cache fetches to avoid double network calls
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    loadSettings();
    initTheme();
    renderAllergenCheckboxes();
    setupEventListeners();
    updateUIForSelectedSchool();
    
    // Load default meals
    loadMealsForCurrentState();
});

// Load settings from LocalStorage
function loadSettings() {
    // Theme
    const savedTheme = localStorage.getItem('jawoon_meal_theme');
    if (savedTheme) state.theme = savedTheme;

    // Allergens
    const savedAllergens = localStorage.getItem('jawoon_meal_allergens');
    if (savedAllergens) {
        try {
            state.selectedAllergens = JSON.parse(savedAllergens);
        } catch (e) {
            state.selectedAllergens = [];
        }
    }

    // School Info
    const savedSchool = localStorage.getItem('jawoon_meal_school');
    if (savedSchool) {
        try {
            state.schoolInfo = JSON.parse(savedSchool);
        } catch (e) {}
    }

    // API Key
    const savedKey = localStorage.getItem('jawoon_meal_apikey');
    if (savedKey) state.apiKey = savedKey;
}

// Initialize Theme Class
function initTheme() {
    if (state.theme === 'light') {
        document.body.classList.add('light-theme');
        document.getElementById('themeToggleBtn').innerHTML = '<i data-lucide="sun" class="btn-icon"></i>';
    } else {
        document.body.classList.remove('light-theme');
        document.getElementById('themeToggleBtn').innerHTML = '<i data-lucide="moon" class="btn-icon"></i>';
    }
    lucide.createIcons();
}

// Render Allergen Checkboxes
function renderAllergenCheckboxes() {
    const grid = document.getElementById('allergenCheckboxGrid');
    grid.innerHTML = '';

    Object.entries(ALLERGEN_MAP).forEach(([id, name]) => {
        const checked = state.selectedAllergens.includes(Number(id)) ? 'checked' : '';
        const highlightClass = checked ? 'active-highlight' : '';
        
        const label = document.createElement('label');
        label.className = `allergen-label ${highlightClass}`;
        label.id = `allergenLabel-${id}`;
        label.innerHTML = `
            <input type="checkbox" value="${id}" class="allergen-checkbox" ${checked}>
            <span>${id}. ${name}</span>
        `;
        
        // Handle dynamic highlighting on click
        const checkbox = label.querySelector('.allergen-checkbox');
        checkbox.addEventListener('change', (e) => {
            if (e.target.checked) {
                label.classList.add('active-highlight');
            } else {
                label.classList.remove('active-highlight');
            }
        });

        grid.appendChild(label);
    });
}

// Setup App Event Listeners
function setupEventListeners() {
    // Theme toggle
    document.getElementById('themeToggleBtn').addEventListener('click', toggleTheme);

    // Settings Modal
    document.getElementById('settingsTriggerBtn').addEventListener('click', openSettingsModal);
    document.getElementById('closeSettingsBtn').addEventListener('click', closeSettingsModal);
    document.getElementById('resetSettingsBtn').addEventListener('click', resetSettingsToDefault);
    document.getElementById('saveSettingsBtn').addEventListener('click', saveSystemSettings);
    document.getElementById('searchSchoolBtn').addEventListener('click', searchSchools);

    // Close settings on background click
    document.getElementById('settingsModal').addEventListener('click', (e) => {
        if (e.target.id === 'settingsModal') closeSettingsModal();
    });

    // View Tabs
    const tabButtons = document.querySelectorAll('#viewTabsContainer .tab-btn');
    tabButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            tabButtons.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            switchView(e.target.dataset.view);
        });
    });

    // Date Navigation
    document.getElementById('prevDateBtn').addEventListener('click', () => adjustDate(-1));
    document.getElementById('nextDateBtn').addEventListener('click', () => adjustDate(1));
    document.getElementById('todayShortcutBtn').addEventListener('click', () => {
        state.currentDate = new Date();
        onDateChanged();
    });

    // Calendar selection via input element
    const calendarInput = document.getElementById('calendarInput');
    const calendarTrigger = document.getElementById('calendarTriggerBtn');
    
    calendarTrigger.addEventListener('click', () => {
        calendarInput.showPicker(); // Modern standard to open datepicker
    });
    
    calendarInput.addEventListener('change', (e) => {
        if (e.target.value) {
            state.currentDate = new Date(e.target.value);
            onDateChanged();
        }
    });

    // Allergen Panel Toggle
    const allergenHeader = document.getElementById('allergenPanelToggle');
    const allergenPanel = document.getElementById('allergenFilterPanel');
    allergenHeader.addEventListener('click', () => {
        allergenPanel.classList.toggle('collapsed');
    });

    // Allergen Buttons
    document.getElementById('clearAllergensBtn').addEventListener('click', clearAllAllergens);
    document.getElementById('saveAllergensBtn').addEventListener('click', saveAllergensFilter);

    // Calendar navigation (Prev/Next Month)
    document.getElementById('prevMonthBtn').addEventListener('click', () => adjustMonth(-1));
    document.getElementById('nextMonthBtn').addEventListener('click', () => adjustMonth(1));

    // Handle ESC key to close modals
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeSettingsModal();
    });
}

// Toggle Theme (Dark / Light)
function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    state.theme = isLight ? 'light' : 'dark';
    localStorage.setItem('jawoon_meal_theme', state.theme);
    
    const themeBtn = document.getElementById('themeToggleBtn');
    themeBtn.innerHTML = isLight 
        ? '<i data-lucide="sun" class="btn-icon"></i>' 
        : '<i data-lucide="moon" class="btn-icon"></i>';
    
    lucide.createIcons();
}

// Open Settings Modal
function openSettingsModal() {
    document.getElementById('apiKeyInput').value = state.apiKey;
    document.getElementById('cfgOfficeCode').innerText = state.schoolInfo.officeCode;
    document.getElementById('cfgSchoolCode').innerText = state.schoolInfo.schoolCode;
    document.getElementById('schoolSearchInput').value = '';
    document.getElementById('schoolSearchResults').classList.add('hidden');
    document.getElementById('settingsModal').classList.remove('hidden');
}

// Close Settings Modal
function closeSettingsModal() {
    document.getElementById('settingsModal').classList.add('hidden');
}

// Reset Settings to Default
function resetSettingsToDefault() {
    state.apiKey = '';
    state.schoolInfo = {
        officeCode: 'B10',
        schoolCode: '7010703',
        name: '자운고등학교',
        kind: '공립 / 남녀공학 (일반고)',
        tel: '02-998-2929',
        address: '서울특별시 도봉구 해등로69길 150 (창동)',
        homepage: 'http://jawoon.sen.hs.kr'
    };
    
    document.getElementById('apiKeyInput').value = '';
    document.getElementById('cfgOfficeCode').innerText = state.schoolInfo.officeCode;
    document.getElementById('cfgSchoolCode').innerText = state.schoolInfo.schoolCode;
    document.getElementById('schoolSearchInput').value = '';
    document.getElementById('schoolSearchResults').classList.add('hidden');
}

// Save System Settings
function saveSystemSettings() {
    const apiVal = document.getElementById('apiKeyInput').value.trim();
    state.apiKey = apiVal;
    
    // Save to localstorage
    localStorage.setItem('jawoon_meal_apikey', state.apiKey);
    localStorage.setItem('jawoon_meal_school', JSON.stringify(state.schoolInfo));
    
    closeSettingsModal();
    updateUIForSelectedSchool();
    
    // Clear cache since school changed
    state.mealCache = {};
    
    // Reload meals
    loadMealsForCurrentState();
}

// Search School Info via NEIS API
async function searchSchools() {
    const query = document.getElementById('schoolSearchInput').value.trim();
    if (!query) return;

    const resultsDiv = document.getElementById('schoolSearchResults');
    resultsDiv.innerHTML = '<div style="padding: 10px; text-align:center; font-size: 0.8rem; color:var(--text-muted);">학교 검색 중...</div>';
    resultsDiv.classList.remove('hidden');

    try {
        let url = `/api/schoolInfo?Type=json&pIndex=1&pSize=15&SCHUL_NM=${encodeURIComponent(query)}`;
        if (state.apiKey) {
            url += `&KEY=${state.apiKey}`;
        }

        const res = await fetch(url);
        const data = await res.json();

        if (data.schoolInfo && data.schoolInfo[1] && data.schoolInfo[1].row) {
            const rows = data.schoolInfo[1].row;
            resultsDiv.innerHTML = '';
            
            rows.forEach(row => {
                const item = document.createElement('div');
                item.className = 'search-result-item';
                item.innerHTML = `
                    <span class="search-result-title">${row.SCHUL_NM}</span>
                    <span class="search-result-meta">${row.ATPT_OFCDC_SC_NM} | ${row.ORG_RDNMA}</span>
                `;
                item.addEventListener('click', () => {
                    // Temporarily select the school details inside modal
                    state.schoolInfo = {
                        officeCode: row.ATPT_OFCDC_SC_CODE,
                        schoolCode: row.SD_SCHUL_CODE,
                        name: row.SCHUL_NM,
                        kind: `${row.FOND_SC_NM} / ${row.COEDU_SC_NM} (${row.HS_GNRL_BUSNS_SC_NM || '고등학교'})`,
                        tel: row.ORG_TELNO,
                        address: row.SCHUL_NM.includes('자운고등학교') 
                            ? '서울특별시 도봉구 노해로69길 150 (창동)' 
                            : (row.ORG_RDNMA + (row.ORG_RDNDA ? ' ' + row.ORG_RDNDA : '')),
                        homepage: row.HMPG_ADRES
                    };
                    
                    document.getElementById('cfgOfficeCode').innerText = state.schoolInfo.officeCode;
                    document.getElementById('cfgSchoolCode').innerText = state.schoolInfo.schoolCode;
                    resultsDiv.classList.add('hidden');
                });
                resultsDiv.appendChild(item);
            });
        } else {
            resultsDiv.innerHTML = '<div style="padding: 10px; text-align:center; font-size: 0.8rem; color:var(--text-muted);">검색 결과가 없습니다.</div>';
        }
    } catch (err) {
        console.error(err);
        resultsDiv.innerHTML = '<div style="padding: 10px; text-align:center; font-size: 0.8rem; color:#ef4444;">검색 실패. 네트워크 상태를 확인하세요.</div>';
    }
}

// Update school banner and cards
function updateUIForSelectedSchool() {
    document.getElementById('currentSchoolName').innerText = state.schoolInfo.name;
    document.getElementById('appMainTitle').innerText = `${state.schoolInfo.name} 급식 정보`;
    
    // Details card
    document.getElementById('schoolInfoName').innerText = state.schoolInfo.name;
    document.getElementById('schoolInfoKind').innerText = state.schoolInfo.kind;
    document.getElementById('schoolInfoTel').innerText = state.schoolInfo.tel;
    document.getElementById('schoolInfoAddr').innerText = state.schoolInfo.address;
    
    const hpLink = document.getElementById('schoolInfoWeb');
    hpLink.innerText = state.schoolInfo.homepage.replace(/^https?:\/\/(www\.)?/, '');
    hpLink.href = state.schoolInfo.homepage.startsWith('http') ? state.schoolInfo.homepage : 'http://' + state.schoolInfo.homepage;
}

// Adjust Date by days (+1 or -1)
function adjustDate(days) {
    state.currentDate.setDate(state.currentDate.getDate() + days);
    onDateChanged();
}

// Adjust Month for calendar view
function adjustMonth(months) {
    state.currentDate.setDate(1); // Set to 1st to prevent rollover bugs (e.g. 31st rolling over)
    state.currentDate.setMonth(state.currentDate.getMonth() + months);
    onDateChanged();
}

// Trigger actions when date object changes
function onDateChanged() {
    updateDateDisplay();
    loadMealsForCurrentState();
}

// Update Date String displayed in topbar
function updateDateDisplay() {
    const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
    const year = state.currentDate.getFullYear();
    const month = String(state.currentDate.getMonth() + 1).padStart(2, '0');
    const day = String(state.currentDate.getDate()).padStart(2, '0');
    const dayName = weekdays[state.currentDate.getDay()];
    
    document.getElementById('currentDateString').innerText = `${year}년 ${month}월 ${day}일 (${dayName})`;
    
    // Sync hidden date picker value
    const datePickerVal = `${year}-${month}-${day}`;
    document.getElementById('calendarInput').value = datePickerVal;

    // Monthly calendar title update
    document.getElementById('calendarMonthTitle').innerText = `${year}년 ${state.currentDate.getMonth() + 1}월`;
}

// Switch view tabs (Daily, Weekly, Monthly)
function switchView(viewName) {
    state.currentView = viewName;
    
    // Hide all view panels
    document.getElementById('dailyViewContainer').classList.remove('active-view');
    document.getElementById('weeklyViewContainer').classList.remove('active-view');
    document.getElementById('monthlyViewContainer').classList.remove('active-view');
    
    // Show selected
    document.getElementById(`${viewName}ViewContainer`).classList.add('active-view');
    
    loadMealsForCurrentState();
}

// Clear all allergens selections
function clearAllAllergens() {
    const checkboxes = document.querySelectorAll('.allergen-checkbox');
    checkboxes.forEach(cb => {
        cb.checked = false;
        cb.closest('.allergen-label').classList.remove('active-highlight');
    });
}

// Save Allergens selected by user
function saveAllergensFilter() {
    const checkboxes = document.querySelectorAll('.allergen-checkbox:checked');
    state.selectedAllergens = Array.from(checkboxes).map(cb => Number(cb.value));
    
    // Save to localStorage
    localStorage.setItem('jawoon_meal_allergens', JSON.stringify(state.selectedAllergens));
    
    // Update badge
    updateAllergenBadgeCount();
    
    // Collapse panel
    document.getElementById('allergenFilterPanel').classList.add('collapsed');
    
    // Re-render currently viewed data to apply highlights
    loadMealsForCurrentState();
}

// Update allergen badge count
function updateAllergenBadgeCount() {
    const count = state.selectedAllergens.length;
    const badge = document.getElementById('selectedAllergenBadge');
    badge.innerText = `${count}개 선택됨`;
    
    const bannerVal = document.getElementById('activeAllergensCount');
    const statsBanner = document.getElementById('quickStatsBanner');
    
    if (count > 0) {
        bannerVal.innerText = `${count}개 활성`;
        statsBanner.querySelector('.stat-item:nth-of-type(5)').classList.add('active-allergen-glow');
    } else {
        bannerVal.innerText = '꺼짐';
        statsBanner.querySelector('.stat-item:nth-of-type(5)').classList.remove('active-allergen-glow');
    }
}

// Format Date object to YYYYMMDD
function formatDateToYYYYMMDD(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
}

// Fetch helper from NEIS Open API
async function fetchMealFromAPI(fromYmd, toYmd, page = 1) {
    const cacheKey = `${state.schoolInfo.schoolCode}_${fromYmd}_${toYmd}_${page}`;
    if (state.mealCache[cacheKey]) {
        return state.mealCache[cacheKey];
    }
    
    let url = `/api/mealServiceDietInfo?Type=json&pIndex=${page}&pSize=100` + 
              `&ATPT_OFCDC_SC_CODE=${state.schoolInfo.officeCode}` + 
              `&SD_SCHUL_CODE=${state.schoolInfo.schoolCode}`;
              
    if (fromYmd === toYmd) {
        url += `&MLSV_YMD=${fromYmd}`;
    } else {
        url += `&MLSV_FROM_YMD=${fromYmd}&MLSV_TO_YMD=${toYmd}`;
    }
    
    if (state.apiKey) {
        url += `&KEY=${state.apiKey}`;
    }
    
    const res = await fetch(url);
    const data = await res.json();
    
    // Save to cache and return
    state.mealCache[cacheKey] = data;
    return data;
}

// Helper to fetch multiple pages of meals for range queries (bypasses pSize limits without API keys)
async function fetchMealsRange(fromYmd, toYmd) {
    let mealRows = [];
    let page = 1;
    let hasMore = true;
    const pageSizeLimit = state.apiKey ? 100 : 5; // NEIS API limits page size to 5 if no developer key is supplied
    
    while (hasMore && page <= 8) { // Safeguard limit of 8 pages (40 school days max)
        const data = await fetchMealFromAPI(fromYmd, toYmd, page);
        if (data.mealServiceDietInfo && data.mealServiceDietInfo[1] && data.mealServiceDietInfo[1].row) {
            const rows = data.mealServiceDietInfo[1].row;
            mealRows = mealRows.concat(rows);
            if (rows.length < pageSizeLimit) {
                hasMore = false; // Last page reached
            } else {
                page++;
            }
        } else {
            hasMore = false;
        }
    }
    return mealRows;
}

// Coordinator function to load meal data depending on view state
async function loadMealsForCurrentState() {
    updateDateDisplay();
    updateAllergenBadgeCount();
    
    const loader = document.getElementById('appLoader');
    loader.classList.remove('hidden');
    
    try {
        if (state.currentView === 'daily') {
            const ymd = formatDateToYYYYMMDD(state.currentDate);
            const data = await fetchMealFromAPI(ymd, ymd);
            
            let mealRows = [];
            if (data.mealServiceDietInfo && data.mealServiceDietInfo[1] && data.mealServiceDietInfo[1].row) {
                mealRows = data.mealServiceDietInfo[1].row;
            }
            
            renderDailyView(mealRows);
            
        } else if (state.currentView === 'weekly') {
            // Get Monday and Friday of current state.currentDate week
            const currentDay = state.currentDate.getDay();
            const distanceToMon = currentDay === 0 ? -6 : 1 - currentDay; // Distance to Monday
            
            const monday = new Date(state.currentDate);
            monday.setDate(state.currentDate.getDate() + distanceToMon);
            
            const friday = new Date(monday);
            friday.setDate(monday.getDate() + 4);
            
            const fromYmd = formatDateToYYYYMMDD(monday);
            const toYmd = formatDateToYYYYMMDD(friday);
            
            const mealRows = await fetchMealsRange(fromYmd, toYmd);
            renderWeeklyView(monday, mealRows);
            
        } else if (state.currentView === 'monthly') {
            // Get first day and last day of the current month
            const year = state.currentDate.getFullYear();
            const month = state.currentDate.getMonth();
            
            const firstDay = new Date(year, month, 1);
            const lastDay = new Date(year, month + 1, 0);
            
            const fromYmd = formatDateToYYYYMMDD(firstDay);
            const toYmd = formatDateToYYYYMMDD(lastDay);
            
            const mealRows = await fetchMealsRange(fromYmd, toYmd);
            renderMonthlyView(year, month, mealRows);
        }
    } catch (err) {
        console.error(err);
        showErrorMessage();
    } finally {
        loader.classList.add('hidden');
    }
}

// Show Error Message on main display
function showErrorMessage() {
    const errorHTML = `
        <div class="empty-meal-state" style="padding: 4rem 1rem;">
            <i data-lucide="wifi-off" class="empty-icon" style="color:#ef4444; opacity: 1;"></i>
            <h3 class="empty-title" style="color:#fca5a5;">급식 정보를 불러올 수 없습니다.</h3>
            <p style="font-size:0.85rem; color:var(--text-muted); max-width:350px;">네트워크 상태를 확인하시거나, NEIS API 서버 오류일 수 있습니다. 설정창에서 다른 학교나 올바른 API 키를 등록했는지도 확인해 주세요.</p>
        </div>
    `;
    
    if (state.currentView === 'daily') {
        document.getElementById('dailyMealGrid').innerHTML = errorHTML;
    } else if (state.currentView === 'weekly') {
        document.getElementById('weeklyBodyGrid').innerHTML = errorHTML;
    } else if (state.currentView === 'monthly') {
        document.getElementById('calendarDaysGrid').innerHTML = errorHTML;
    }
    lucide.createIcons();
}

// Parse dish string, split details, separate allergen identifiers
// Input format: "돈까스스낵*브라운소스 (1.2.5.6.10.12.13.15.16)<br/>콩나물국 (5)"
function parseMealString(mealStr) {
    if (!mealStr) return [];
    
    // Split by <br/> or \n
    const rawItems = mealStr.split(/<br\s*\/?>|\n/i);
    
    return rawItems.map(item => {
        item = item.trim();
        if (!item) return null;
        
        // Match: Dish name (Allergens)
        // Group 1: Dish name, Group 2: Allergy numbers separated by dot
        const allergenRegex = /(.*?)\s*\(([\d\.]+)\)$/;
        const match = item.match(allergenRegex);
        
        if (match) {
            const name = match[1].trim();
            const allergenNums = match[2].split('.').map(Number);
            return { name, allergens: allergenNums };
        } else {
            return { name: item, allergens: [] };
        }
    }).filter(Boolean);
}

// Parse nutrition string
// Input: "탄수화물(g) : 140.6<br/>단백질(g) : 39.8<br/>지방(g) : 105.8..."
function parseNutrition(nutrStr) {
    const list = [];
    if (!nutrStr) return list;
    
    const lines = nutrStr.split(/<br\s*\/?>|\n/i);
    lines.forEach(line => {
        line = line.trim();
        if (!line) return;
        
        const parts = line.split(':');
        if (parts.length >= 2) {
            const label = parts[0].trim();
            const valStr = parts[1].trim();
            const valNum = parseFloat(valStr) || 0;
            
            // Extract core name without unit
            const nameMatch = label.match(/^([^\(]+)/);
            const cleanName = nameMatch ? nameMatch[1].trim() : label;
            
            // Extract unit
            let unit = 'g';
            if (label.includes('mg')) unit = 'mg';
            else if (label.includes('R.E') || label.includes('RE')) unit = 'R.E';
            else if (label.includes('mcg')) unit = 'mcg';
            
            // Reference target intakes for a typical high schooler lunch (approx 1/3 of daily value)
            let target = 100;
            if (cleanName === '탄수화물') target = 130;
            else if (cleanName === '단백질') target = 30;
            else if (cleanName === '지방') target = 25;
            else if (cleanName === '칼슘') target = 250;
            else if (cleanName === '철분') target = 4.5;
            else if (cleanName === '비타민A') target = 250;
            else if (cleanName === '비타민C') target = 35;
            else if (cleanName === '티아민') target = 0.4;
            else if (cleanName === '리보플라빈') target = 0.5;
            else if (cleanName === '나이아신') target = 5.0;
            else if (cleanName === '식이섬유') target = 8.0;
            else if (cleanName === '나트륨') target = 600;
            
            list.push({
                rawLabel: label,
                name: cleanName,
                value: valNum,
                target,
                unit,
                percent: Math.min(Math.round((valNum / target) * 100), 100)
            });
        }
    });
    return list;
}

// ==========================================
// RENDERING FUNCTIONS
// ==========================================

// 1. RENDER DAILY VIEW
function renderDailyView(mealRows) {
    const grid = document.getElementById('dailyMealGrid');
    grid.innerHTML = '';
    
    // Find Lunch (code '2')
    const lunchRow = mealRows.find(row => row.MMEAL_SC_CODE === '2');
    
    // Update main quick stats banner today's calorie
    const bannerCal = document.getElementById('todayCalorieValue');
    
    if (lunchRow) {
        bannerCal.innerText = lunchRow.CAL_INFO;
        
        // --- 1. LUNCH CARD ---
        const lunchCard = document.createElement('article');
        lunchCard.className = 'meal-card meal-lunch';
        
        const parsedMenu = parseMealString(lunchRow.DDISH_NM);
        
        let dishesHTML = '';
        parsedMenu.forEach(dish => {
            let isFlaggedDish = false;
            let allergenTagsHTML = '';
            
            dish.allergens.forEach(num => {
                const isFlagged = state.selectedAllergens.includes(num);
                if (isFlagged) {
                    isFlaggedDish = true;
                }
                allergenTagsHTML += `<span class="allergen-tag ${isFlagged ? 'flagged' : ''}" title="${ALLERGEN_MAP[num] || '알레르기'}">${num}</span>`;
            });
            
            dishesHTML += `
                <div class="dish-item ${isFlaggedDish ? 'allergy-alert' : ''}">
                    <span class="dish-name">${dish.name}</span>
                    <div class="dish-allergen-tags">${allergenTagsHTML}</div>
                </div>
            `;
        });
        
        const originFormatted = lunchRow.ORPLC_INFO ? lunchRow.ORPLC_INFO.split('<br/>').join('<br>') : '정보가 제공되지 않았습니다.';
        
        lunchCard.innerHTML = `
            <div class="card-header-group">
                <div class="meal-type-title">
                    <div class="meal-icon-wrapper" style="background: #a855f7;">
                        <i data-lucide="utensils"></i>
                    </div>
                    <h2>오늘의 점심 식단</h2>
                </div>
                <span class="meal-calorie-badge">${lunchRow.CAL_INFO}</span>
            </div>
            
            <div class="meal-menu-section">
                ${dishesHTML}
            </div>
            
            <div class="origin-details" id="origin-sec-2">
                <button class="origin-toggle-btn" onclick="toggleOriginPanel('2')">
                    <span>원산지 정보 확인</span>
                    <i data-lucide="chevron-down" class="toggle-arrow"></i>
                </button>
                <div class="origin-content-panel">
                    <strong>[식재료 원산지]</strong><br>
                    ${originFormatted}
                </div>
            </div>
        `;
        grid.appendChild(lunchCard);
        
        // --- 2. NUTRITION CARD ---
        const nutrCard = document.createElement('article');
        nutrCard.className = 'meal-card meal-nutrition';
        
        const nutrList = parseNutrition(lunchRow.NTR_INFO);
        let nutrHTML = '';
        
        nutrList.forEach(item => {
            let barColor = 'linear-gradient(90deg, #8b5cf6, #c084fc)';
            if (item.name.includes('탄수화물')) barColor = 'linear-gradient(90deg, #3b82f6, #60a5fa)';
            else if (item.name.includes('단백질')) barColor = 'linear-gradient(90deg, #10b981, #34d399)';
            else if (item.name.includes('지방')) barColor = 'linear-gradient(90deg, #f43f5e, #fb7185)';
            else if (item.name.includes('칼슘')) barColor = 'linear-gradient(90deg, #eab308, #fde047)';
            
            nutrHTML += `
                <div class="nutr-bar-item" style="margin-bottom: 0.85rem;">
                    <div class="nutr-label-group" style="display: flex; justify-content: space-between; font-size: 0.8rem; font-weight: 600; color: var(--text-secondary); margin-bottom: 0.2rem;">
                        <span>${item.name}</span>
                        <span>${item.value}${item.unit} / ${item.target}${item.unit} (${item.percent}%)</span>
                    </div>
                    <div class="nutr-progress-bg" style="height: 8px; background: var(--bg-input-glass); border-radius: 10px; overflow: hidden;">
                        <div class="nutr-progress-fill" style="height: 100%; border-radius: 10px; background: ${barColor}; width: ${item.percent}%; transition: width 0.8s ease;"></div>
                    </div>
                </div>
            `;
        });
        
        nutrCard.innerHTML = `
            <div class="card-header-group">
                <div class="meal-type-title">
                    <div class="meal-icon-wrapper" style="background: #10b981;">
                        <i data-lucide="activity"></i>
                    </div>
                    <h2>오늘의 영양성분 분석</h2>
                </div>
                <span class="meal-calorie-badge" style="color: #10b981; border-color: rgba(16,185,129,0.3); background: rgba(16,185,129,0.05);">칼로리 권장 대비 만족</span>
            </div>
            
            <div class="meal-menu-section" style="max-height: 280px; overflow-y: auto; padding-right: 0.5rem; background: rgba(0, 0, 0, 0.15);">
                ${nutrHTML || '<div style="color: var(--text-muted); font-size: 0.85rem; text-align: center; padding: 1rem 0;">영양성분 정보가 제공되지 않았습니다.</div>'}
            </div>
            
            <p style="font-size: 0.7rem; color: var(--text-muted); line-height: 1.3; margin-top: 0.5rem;">
                * 권장 섭취량 기준은 대한민국 고등학생 1일 권장 영양섭취 기준(점심 한 끼 비중)을 참고한 참고용 지표입니다.
            </p>
        `;
        grid.appendChild(nutrCard);
        
    } else {
        bannerCal.innerText = '- Kcal';
        
        const emptyCard = document.createElement('article');
        emptyCard.className = 'meal-card meal-lunch';
        emptyCard.innerHTML = `
            <div class="card-header-group">
                <div class="meal-type-title">
                    <div class="meal-icon-wrapper" style="background: #a855f7;">
                        <i data-lucide="utensils"></i>
                    </div>
                    <h2>오늘의 점심 식단</h2>
                </div>
            </div>
            <div class="empty-meal-state" style="padding: 5rem 1rem;">
                <i data-lucide="salad" class="empty-icon" style="width: 48px; height: 48px; margin-bottom: 0.5rem;"></i>
                <h3 class="empty-title" style="font-size: 1.1rem;">점심 급식 식단이 없습니다.</h3>
                <p style="font-size:0.8rem; color:var(--text-muted);">주말, 공휴일이거나 급식 정보가 아직 등록되지 않은 날짜입니다.</p>
            </div>
        `;
        grid.appendChild(emptyCard);
        
        const emptyNutrCard = document.createElement('article');
        emptyNutrCard.className = 'meal-card meal-nutrition';
        emptyNutrCard.innerHTML = `
            <div class="card-header-group">
                <div class="meal-type-title">
                    <div class="meal-icon-wrapper" style="background: #10b981;">
                        <i data-lucide="activity"></i>
                    </div>
                    <h2>오늘의 영양성분 분석</h2>
                </div>
            </div>
            <div class="empty-meal-state" style="padding: 5rem 1rem;">
                <i data-lucide="heart-off" class="empty-icon" style="width: 48px; height: 48px; margin-bottom: 0.5rem; color: var(--text-muted);"></i>
                <h3 class="empty-title" style="font-size: 1.1rem; color: var(--text-muted);">영양 분석 정보 없음</h3>
                <p style="font-size:0.8rem; color:var(--text-muted);">선택한 날짜에 등록된 급식 데이터가 없어 영양성분 분석 결과를 조회할 수 없습니다.</p>
            </div>
        `;
        grid.appendChild(emptyNutrCard);
    }
    lucide.createIcons();
}

// Global hook for accordion toggles (attached via inline onclick for simplicity)
window.toggleOriginPanel = function(code) {
    const parent = document.getElementById(`origin-sec-${code}`);
    parent.classList.toggle('open');
};

// 2. RENDER WEEKLY VIEW
function renderWeeklyView(mondayDate, mealRows) {
    const headerRow = document.getElementById('weeklyHeaderRow');
    const bodyGrid = document.getElementById('weeklyBodyGrid');
    
    headerRow.innerHTML = '';
    bodyGrid.innerHTML = '';
    
    const weekdaysKor = ['월요일', '화요일', '수요일', '목요일', '금요일'];
    const daysData = [];
    
    // Generate dates and columns for Monday to Friday
    for (let i = 0; i < 5; i++) {
        const d = new Date(mondayDate);
        d.setDate(mondayDate.getDate() + i);
        daysData.push(d);
        
        const ymd = formatDateToYYYYMMDD(d);
        const isToday = formatDateToYYYYMMDD(new Date()) === ymd;
        
        // Header
        const headerCell = document.createElement('div');
        headerCell.className = `weekly-day-header ${isToday ? 'current-today' : ''}`;
        headerCell.innerHTML = `
            <span class="weekly-day-name">${weekdaysKor[i]}</span>
            <span class="weekly-date-lbl">${d.getMonth() + 1}/${d.getDate()}</span>
        `;
        headerRow.appendChild(headerCell);
        
        // Column in body
        const col = document.createElement('div');
        col.className = `weekly-day-column ${isToday ? 'current-today' : ''}`;
        col.id = `weekly-col-${ymd}`;
        bodyGrid.appendChild(col);
    }
    
    // Group meal rows by date (YYYYMMDD) and meal code (1, 2, 3)
    const mealsByDate = {};
    mealRows.forEach(row => {
        const ymd = row.MLSV_YMD;
        if (!mealsByDate[ymd]) mealsByDate[ymd] = {};
        mealsByDate[ymd][row.MMEAL_SC_CODE] = row;
    });
    
    // Populate columns
    daysData.forEach(d => {
        const ymd = formatDateToYYYYMMDD(d);
        const col = document.getElementById(`weekly-col-${ymd}`);
        const dayMeals = mealsByDate[ymd];
        
        if (dayMeals && dayMeals['2']) {
            // Render Lunch if exists
            col.appendChild(createWeeklyMealCell('중식 (점심)', dayMeals['2'], 'lunch'));
        } else {
            // Empty column
            col.innerHTML = `
                <div class="empty-meal-state" style="padding: 2rem 0;">
                    <i data-lucide="calendar-x" class="empty-icon" style="width: 24px; height: 24px;"></i>
                    <span class="empty-title" style="font-size:0.8rem;">급식 없음</span>
                </div>
            `;
        }
    });
    
    lucide.createIcons();
}

function createWeeklyMealCell(label, row, cssClass) {
    const cell = document.createElement('div');
    cell.className = `weekly-cell-meal ${cssClass}`;
    
    const parsedMenu = parseMealString(row.DDISH_NM);
    let dishesHTML = '';
    
    parsedMenu.forEach(dish => {
        let isFlagged = dish.allergens.some(num => state.selectedAllergens.includes(num));
        dishesHTML += `
            <div class="weekly-dish-line ${isFlagged ? 'warn-item' : ''}">
                ${dish.name}
            </div>
        `;
    });
    
    cell.innerHTML = `
        <span class="meal-label">${label}</span>
        <div class="weekly-cell-dishes">
            ${dishesHTML}
        </div>
        <span class="weekly-cell-cal">${row.CAL_INFO}</span>
    `;
    
    return cell;
}

// 3. RENDER MONTHLY VIEW (CALENDAR)
function renderMonthlyView(year, month, mealRows) {
    const daysGrid = document.getElementById('calendarDaysGrid');
    daysGrid.innerHTML = '';
    
    // Group meal rows by date (YYYYMMDD)
    const mealsByDate = {};
    mealRows.forEach(row => {
        const ymd = row.MLSV_YMD;
        if (!mealsByDate[ymd]) mealsByDate[ymd] = [];
        mealsByDate[ymd].push(row);
    });
    
    // Date details
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const prevLastDay = new Date(year, month, 0);
    
    const firstDayIndex = firstDay.getDay(); // Day of week of the 1st
    const totalDays = lastDay.getDate(); // Total days in current month
    const totalPrevDays = prevLastDay.getDate(); // Total days in previous month
    
    // Render Previous Month's trailing days
    for (let i = firstDayIndex; i > 0; i--) {
        const dayNum = totalPrevDays - i + 1;
        const d = new Date(year, month - 1, dayNum);
        const cell = createCalendarDayCell(d, true, mealsByDate);
        daysGrid.appendChild(cell);
    }
    
    // Render Current Month's days
    for (let i = 1; i <= totalDays; i++) {
        const d = new Date(year, month, i);
        const cell = createCalendarDayCell(d, false, mealsByDate);
        daysGrid.appendChild(cell);
    }
    
    // Render Next Month's leading days to fill grid (6 rows * 7 days = 42 cells)
    const totalCellsSoFar = firstDayIndex + totalDays;
    const remainingCells = 42 - totalCellsSoFar;
    for (let i = 1; i <= remainingCells; i++) {
        const d = new Date(year, month + 1, i);
        const cell = createCalendarDayCell(d, true, mealsByDate);
        daysGrid.appendChild(cell);
    }
    
    lucide.createIcons();
}

function createCalendarDayCell(date, isOtherMonth, mealsByDate) {
    const cell = document.createElement('div');
    const ymd = formatDateToYYYYMMDD(date);
    const dayNum = date.getDate();
    
    let isToday = formatDateToYYYYMMDD(new Date()) === ymd;
    let isSelected = formatDateToYYYYMMDD(state.currentDate) === ymd;
    
    cell.className = 'calendar-day-cell';
    if (isOtherMonth) {
        const firstOfTheMonth = new Date(state.currentDate.getFullYear(), state.currentDate.getMonth(), 1);
        cell.classList.add(date < firstOfTheMonth ? 'prev-month' : 'next-month');
    }
    if (isToday) cell.classList.add('cal-today');
    if (isSelected) cell.classList.add('cal-selected');
    
    const dayMeals = mealsByDate[ymd];
    let mealIndicatorHTML = '';
    let calHTML = '';
    let hasAllergyWarning = false;
    
    if (dayMeals && dayMeals.length > 0) {
        cell.classList.add('has-meal');
        
        // Look for Lunch (code 2), otherwise take first meal
        const mainMeal = dayMeals.find(row => row.MMEAL_SC_CODE === '2') || dayMeals[0];
        
        // Parse menu to check for allergens warning safely
        dayMeals.forEach(row => {
            if (row.DDISH_NM) {
                const parsedMenu = parseMealString(row.DDISH_NM);
                parsedMenu.forEach(dish => {
                    const triggered = dish.allergens.some(num => state.selectedAllergens.includes(num));
                    if (triggered) hasAllergyWarning = true;
                });
            }
        });
        
        let dishName = '메뉴 정보 없음';
        if (mainMeal.DDISH_NM) {
            const firstLine = mainMeal.DDISH_NM.split(/<br\s*\/?>|\n/i)[0] || '';
            dishName = firstLine.split('(')[0].trim() || '메뉴 정보 없음';
        }
        
        const mealName = mainMeal.MMEAL_SC_NM || '급식';
        const calInfo = mainMeal.CAL_INFO || '';
        
        mealIndicatorHTML = `<div class="calendar-day-cell-meal-indicator">${mealName}: ${dishName}</div>`;
        calHTML = `<div class="calendar-day-cell-calories">${calInfo}</div>`;
        
        if (hasAllergyWarning) {
            cell.classList.add('has-allergy-warning');
        }
    }
    
    cell.innerHTML = `
        <span class="calendar-day-number">${dayNum}</span>
        ${mealIndicatorHTML}
        ${calHTML}
    `;
    
    // Add Click listener: Set state date to this cell's date and switch to daily view
    cell.addEventListener('click', () => {
        state.currentDate = new Date(date);
        
        // Switch to daily tab
        const tabDailyBtn = document.getElementById('tabDaily');
        const tabButtons = document.querySelectorAll('#viewTabsContainer .tab-btn');
        tabButtons.forEach(b => b.classList.remove('active'));
        tabDailyBtn.classList.add('active');
        
        state.currentView = 'daily';
        
        // Hide/Show containers
        document.getElementById('dailyViewContainer').classList.add('active-view');
        document.getElementById('weeklyViewContainer').classList.remove('active-view');
        document.getElementById('monthlyViewContainer').classList.remove('active-view');
        
        onDateChanged();
    });
    
    return cell;
}
