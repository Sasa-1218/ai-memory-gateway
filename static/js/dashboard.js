/**
 * AI Memory Gateway - Dashboard JavaScript
 * 整合记忆管理、导入、导出功能
 * 支持三层记忆架构 v2
 */

// ============================================
// 内联 SVG 图标（Lucide 风格，24x24 viewBox）
// ============================================
const ICONS = (() => {
    const s = (inner, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
    return {
        brain:      (sz) => s('<path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2Z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z"/>', sz),
        download:   (sz) => s('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>', sz),
        upload:     (sz) => s('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>', sz),
        msgSquare:  (sz) => s('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>', sz),
        link:       (sz) => s('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>', sz),
        github:     (sz) => s('<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>', sz),
        search:     (sz) => s('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', sz),
        sparkles:   (sz) => s('<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>', sz),
        x:          (sz) => s('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', sz),
        star:       (sz) => s('<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>', sz),
        calendar:   (sz) => s('<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>', sz),
        fileText:   (sz) => s('<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/><line x1="10" x2="8" y1="9" y2="9"/>', sz),
        check:      (sz) => s('<polyline points="20 6 9 17 4 12"/>', sz),
        trash:      (sz) => s('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>', sz),
        rotateCcw:  (sz) => s('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>', sz),
        undo:       (sz) => s('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/>', sz),
        paperclip:  (sz) => s('<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>', sz),
        gitMerge:   (sz) => s('<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>', sz),
        calculator: (sz) => s('<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>', sz),
        save:       (sz) => s('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>', sz),
    };
})();

// ============================================
// 全局状态
// ============================================
let allMemories = [];
let pendingJsonData = null;
let currentLayer = 'all';
let memCurrentPage = 1;
const MEM_PER_PAGE = 50;
let experienceCards = [];
let currentExperienceCardId = null;
let experiencePreviewMessages = [];
let memoryInspectorRunning = false;
let _activeDashboardSection = '';
let _dashboardPollTimer = null;

const LAYER_NAMES = {
    1: '碎片',
    2: '事件',
    3: '核心'
};

// ============================================
// 初始化
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    applyDashboardTheme(localStorage.getItem('dashboard_theme') || 'memory-garden');
    initSakuraPetals();
    // 💡 解决“失忆”核心步骤1：网页刚打开时，立刻去缓存拿之前存的名字
    const localUser = localStorage.getItem('role_display_user');
    if (localUser && document.getElementById('set-role_display_user')) {
        document.getElementById('set-role_display_user').value = localUser;
    }
    const localAst = localStorage.getItem('role_display_assistant');
    if (localAst && document.getElementById('set-role_display_assistant')) {
        document.getElementById('set-role_display_assistant').value = localAst;
    }

    // 初始化侧边栏导航
    initNavigation();
    // 初始化Tab切换
    initTabs();
    // 加载记忆数据
    loadMemories();
    _activeDashboardSection=document.querySelector('.section.active')?.id?.replace('section-','')||'memories';
    _dashboardPollTimer=setInterval(pollVisibleDashboardSection,60000);
});

function pollVisibleDashboardSection() {
    if(document.hidden) return;
    const loaders={push:loadPushStatus,threads:loadSummaryHealth,health:loadSystemHealth,
        'memory-extraction':loadMemoryExtractionTrail,'io-context':loadIoContextTrail};
    const loader=loaders[_activeDashboardSection]; if(loader) loader();
}

function applyDashboardTheme(theme) {
    const selected = theme === 'base' ? 'base' : 'memory-garden';
    if (selected === 'base') {
        document.documentElement.removeAttribute('data-dashboard-theme');
    } else {
        document.documentElement.setAttribute('data-dashboard-theme', selected);
    }
    localStorage.setItem('dashboard_theme', selected);
    const label = document.getElementById('dashboardThemeLabel');
    if (label) label.textContent = selected === 'base' ? '回忆花园' : '基础样式';
}

function toggleDashboardTheme() {
    const current = document.documentElement.getAttribute('data-dashboard-theme');
    applyDashboardTheme(current === 'memory-garden' ? 'base' : 'memory-garden');
}

function initSakuraPetals() {
    const layer = document.getElementById('sakuraPetals');
    if (!layer || layer.dataset.ready === '1') return;
    layer.dataset.ready = '1';
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const count = reducedMotion ? 6 : Math.max(14, Math.min(22, Math.round(window.innerWidth / 82)));
    for (let index = 0; index < count; index += 1) {
        const petal = document.createElement('span');
        petal.className = 'sakura-petal';
        const gradId = `petalGrad${index}`;
        const tone = index % 3 === 0
            ? ['#fffbfc', '#e79bb3']
            : (index % 3 === 1 ? ['#fff7fa', '#df7fa0'] : ['#fff2f6', '#c9668a']);
        petal.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${tone[0]}"/><stop offset="100%" stop-color="${tone[1]}"/></linearGradient></defs><path d="M12 3 C17 3 20 8 18 14 C16 19 14 21 12 22 C10 21 8 19 6 14 C4 8 7 3 12 3 Z" fill="url(#${gradId})"/></svg>`;
        petal.style.setProperty('--petal-x', `${Math.random() * 108 - 4}vw`);
        petal.style.setProperty('--petal-size', `${13 + Math.random() * 11}px`);
        petal.style.setProperty('--petal-duration', `${24 + Math.random() * 22}s`);
        petal.style.setProperty('--petal-delay', `${-Math.random() * 44}s`);
        petal.style.setProperty('--petal-sway', `${Math.random() * 90 - 45}px`);
        petal.style.setProperty('--petal-end-sway', `${Math.random() * 150 - 75}px`);
        petal.style.setProperty('--petal-opacity', `${0.28 + Math.random() * 0.34}`);
        if (reducedMotion) {
            petal.style.animation = 'none';
            petal.style.top = `${8 + Math.random() * 84}vh`;
            petal.style.opacity = '0.2';
        }
        layer.appendChild(petal);
    }
}


// ============================================
// 侧边栏导航
// ============================================
function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item[data-section]');
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const section = item.dataset.section;
            switchSection(section);
        });
    });
}

function switchSection(name) {
    _activeDashboardSection=name;
    // 更新导航激活状态
    document.querySelectorAll('.nav-item[data-section]').forEach(item => {
        item.classList.toggle('active', item.dataset.section === name);
    });
    
    // 切换内容区域
    document.querySelectorAll('.section').forEach(section => {
        section.classList.toggle('active', section.id === 'section-' + name);
    });
    
    // 切换到导出页面时刷新统计
    if (name === 'export') {
        loadExportStats();
    }
    if (name === 'conversations') {
        loadConversationList(1);
    }
    if (name === 'experience-cards') {
        loadExperienceCards();
    }
    if (name === 'continuity') {
        loadContinuity();
    }
    if (name === 'memory-extraction') {
        loadMemoryExtractionTrail();
    }
    if (name === 'io-context') {
        loadIoContextTrail().finally(() => selectIoSnapshotOffset(0));
    }
    if (name === 'shadow-mind') {
        loadShadowMind();
    }
    if (name === 'threads') {
        loadThreads();
        loadHistoricalSummaries();
    }
    if (name === 'settings') {
        loadSettings();
        switchSettingsGroup(_activeSettingsGroup || 'home');
    }
    if (name === 'threads') arrangeSummaryManagement();
}

const _IO_TYPE_LABELS={activity:'活动',location:'位置',weather:'天气',steps:'步数 / 运动',exercise:'运动',sleep:'睡眠',health:'健康',vitals:'健康指标',device:'设备',motion:'活动状态',workout:'训练',now:'当前状态'};
let _ioSnapshotSelectedDate='';
function _beijingOffsetYmd(offset) {
    const base=_parseYmd(_beijingTodayYmd()); base.setUTCDate(base.getUTCDate()+Number(offset||0)); return _ymdUTC(base);
}
function selectIoSnapshotOffset(offset) {
    const ymd=_beijingOffsetYmd(offset); const input=document.getElementById('ioSnapshotDate'); if(input) input.value=ymd; loadIoDailySnapshot(ymd);
}
function _ioPrimaryValue(type,payload) {
    if(type==='weather'&&payload?.temperature&&payload?.condition) return String(payload.temperature)+' · '+String(payload.condition);
    const keys={sleep:['duration_text','duration','sleep_duration','hours'],weather:['temperature','summary','condition'],steps:['steps','count'],exercise:['minutes','duration','summary'],health:['summary','heart_rate'],vitals:['heart_rate','summary'],location:['name','label','city'],activity:['summary','state'],motion:['state','summary'],device:['battery','summary'],now:['summary','value']};
    for(const key of (keys[type]||[])) if(payload?.[key]!==undefined&&payload[key]!==null&&payload[key]!=='') return String(payload[key]);
    const first=Object.entries(payload||{}).find(([,value])=>value!==null&&value!==''&&typeof value!=='object'); return first?String(first[1]):'已收到';
}
function _ioSecondaryValue(type,payload) {
    if(type==='sleep') return payload?.window||payload?.time_range||payload?.sleep_window||'';
    if(type==='weather'&&payload?.summary) return payload.summary;
    if(type==='steps'&&payload?.distance) return '距离 '+payload.distance;
    if(type==='exercise'&&payload?.kind) return payload.kind;
    return '';
}
function _ioUpdateLabel(value) {
    if(!value) return '更新时间未记录';
    const date=new Date(value); if(Number.isNaN(date.getTime())) return String(value);
    const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
    const time=date.toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hour12:false});
    return (day===_beijingTodayYmd()?'今日':day)+' '+time+'更新';
}
async function loadIoDailySnapshot(ymd) {
    _ioSnapshotSelectedDate=ymd||_beijingTodayYmd(); const grid=document.getElementById('ioDailySnapshot'); if(!grid) return;
    const badge=document.getElementById('ioContextBadge'); const desc=document.getElementById('ioContextDesc');
    if(badge){badge.textContent='读取中';badge.classList.remove('ok','warn');}
    if(desc) desc.textContent='正在读取 '+_ioSnapshotSelectedDate+' 的当前有效生活感知快照。';
    grid.innerHTML='<div class="local-loading">正在读取 '+continuityEscape(_ioSnapshotSelectedDate)+'</div>';
    try {
        const data=await continuityJson('/api/product/io/snapshot?target_date='+encodeURIComponent(_ioSnapshotSelectedDate));
        const byType=new Map((data.items||[]).map(item=>[item.event_type,item]));
        const types=['activity','location','weather','steps','exercise','sleep','health','device'];
        const available=types.filter(type=>byType.get(type)?.status==='available').length;
        const isToday=_ioSnapshotSelectedDate===_beijingTodayYmd();
        if(badge){badge.textContent=available?(available+'/'+types.length+' 类已收到'):'暂无记录';badge.classList.add(available?'ok':'warn');}
        if(desc) desc.textContent=available
            ? (isToday?'今天':'所选日期')+'已收到 '+available+' 类有效状态；缺失类型不会冒用其他日期的数值。'
            : (isToday?'今天尚未收到有效生活感知。':'这一天没有有效生活感知记录。');
        grid.innerHTML=types.map(type=>{
            const item=byType.get(type); const label=_IO_TYPE_LABELS[type]||type;
            if(!item) return '<article class="io-snapshot-card empty"><b>'+label+'</b><strong>'+(_ioSnapshotSelectedDate===_beijingTodayYmd()?'今天尚未收到':'这一天没有记录')+'</strong></article>';
            const unavailable=item.status!=='available';
            const secondary=unavailable?'':_ioSecondaryValue(type,item.payload);
            return '<article class="io-snapshot-card'+(unavailable?' empty':'')+'"><b>'+label+'</b><strong>'+continuityEscape(unavailable?'不可用':_ioPrimaryValue(type,item.payload))+'</strong>'+(secondary?'<span>'+continuityEscape(secondary)+'</span>':'')+'<small>'+continuityEscape(_ioUpdateLabel(item.observed_at))+(item.permission_state?' · '+continuityEscape(item.permission_state):'')+'</small></article>';
        }).join('');
    } catch(e) {
        if(badge){badge.textContent='读取异常';badge.classList.remove('ok');badge.classList.add('warn');}
        if(desc) desc.textContent='快照读取失败，不会清除已显示的有效状态。';
        if(!grid.children.length) grid.innerHTML='<div class="error-state">快照读取失败：'+continuityEscape(e.message)+'</div>';
    }
}
async function refreshIoSnapshot() {
    const button=document.getElementById('ioRefreshButton'); if(button) button.disabled=true;
    try {
        await continuityJson('/api/product/io/refresh',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({target_date:_ioSnapshotSelectedDate||_beijingTodayYmd()})});
        await new Promise(resolve=>setTimeout(resolve,1200)); await loadIoDailySnapshot(_ioSnapshotSelectedDate);
    } catch(e) { const grid=document.getElementById('ioDailySnapshot'); if(grid) grid.insertAdjacentHTML('afterbegin','<div class="error-state">重新获取失败，旧值已保留：'+continuityEscape(e.message)+'</div>'); }
    finally { if(button) button.disabled=false; }
}

function arrangeSummaryManagement() {
    const section = document.getElementById('section-threads');
    const modal = document.getElementById('summaryModal');
    if (!section || !modal) return;
    section.querySelectorAll('.maintenance-fold').forEach(fold => section.insertBefore(fold, modal));
}

// ============================================
// Shadow Mind Phase A2（规则观察层）
// ============================================
const shadowMindLabels = {
    longing: '想你', curiosity: '好奇', share: '分享', warmth: '亲密', concern: '惦记',
    connection: '陪伴感', tension: '不安', hurt: '委屈', fatigue: '精力负荷',
    valence: '心情基线（旧）', arousal: '活动强度（旧）'
};
const shadowMindDescriptions = {
    longing: '一段时间没有互动时会缓慢累积；开始新聊天后会回落。',
    curiosity: '只有出现明确未结束话题时才应变化；当前规则不靠静默猜测。',
    share: '有具体新鲜内容想说时才应变化；当前规则不靠静默猜测。',
    warmth: '亲昵、柔软的关系底色；不会因一条普通消息突然跳动。',
    concern: '只基于明确说过的事实，不推断健康、危险或被冷落。',
    connection: '陪伴的稳定底色；不会因几小时没聊天就下降。',
    tension: '仅在未来有明确冲突信号时才改变；时间不会替问题判定为解决。',
    hurt: '仅在未来有明确被刺痛的互动时才改变；不是对 Sasa 状态的判断。',
    fatigue: '按上海时间和连续互动密度估算的 Rora 精力负荷，不是 Sasa 的疲惫。'
};
const shadowMindCoreFields = ['longing', 'warmth', 'curiosity', 'share', 'concern'];
const shadowMindContextFields = ['connection', 'tension', 'hurt', 'fatigue'];
const shadowMindPetals = [
    {field: 'longing', label: '想你'}, {field: 'warmth', label: '亲密'},
    {field: 'curiosity', label: '好奇'}, {field: 'share', label: '分享'},
    {field: 'concern', label: '惦记'}, {field: 'connection', label: '陪伴'},
    {field: null, key: 'boredom', label: '无聊'}, {field: 'tension', label: '不安'},
    {field: 'hurt', label: '委屈'}, {field: null, key: 'jealousy', label: '吃醋'},
    {field: null, key: 'reflection', label: '反思'}, {field: null, key: 'responsibility', label: '责任'}
];
const shadowMindReasonLabels = {
    normal_chat_completed: '完成一轮正常聊天',
    normal_chat_burst_started: '开始新一轮聊天：想你被回应，稍微回落',
    normal_chat_density_updated: '连续聊天达到统计档位：更新精力负荷',
    elapsed_time_settlement: '经过一段静默：只结算想你与精力负荷',
    elapsed_below_change_threshold: '尚未达到变化阈值',
    correction_detected: '出现明确纠正：当前版本尚未自动调整状态',
    boundary_mentioned: '出现边界表达：当前版本尚未自动调整状态',
    conflict_possible: '出现可能的冲突信号：当前版本尚未自动调整状态',
    repair_possible: '出现修复互动：不自动判定问题已解决'
};
const shadowMindEventTypeLabels = {
    normal_chat: '正常聊天', silence_elapsed: '时间结算', user_replied: '用户回复',
    warm_exchange: '温暖互动', topic_continued: '话题延续', correction_detected: '明确纠正',
    boundary_mentioned: '边界表达', conflict_possible: '冲突信号', repair_possible: '修复信号'
};

const ioEventTypeLabels = {
    'time.now': '当前时间',
    'location.update': '位置更新',
    'weather.current': '当前天气',
    'motion.state': '活动状态',
    'health.steps': '步数',
    'health.sleep': '睡眠',
    'health.workout': '运动',
    'health.vitals': '健康指标',
    'device.battery': '设备电量'
};

const ioCategoryLabels = {
    time: '时间',
    location: '位置',
    weather: '天气',
    motion: '活动',
    health: '健康',
    device: '设备'
};

const ioPayloadKeyLabels = {
    now: '当前时间',
    timestamp: '时间戳',
    observed_at: '观察时间',
    location: '位置',
    address: '地址',
    label: '地点标签',
    latitude: '纬度',
    longitude: '经度',
    weather: '天气',
    summary: '摘要',
    condition: '天气状态',
    temperature: '温度',
    temp: '温度',
    motion: '活动',
    state: '状态',
    activity: '活动',
    steps: '步数',
    count: '数量',
    value: '数值',
    sleep: '睡眠',
    duration: '时长',
    workout: '运动',
    heart_rate: '心率',
    hr: '心率',
    pulse: '脉搏',
    blood_oxygen: '血氧',
    spo2: '血氧',
    level: '电量',
    battery_level: '电量',
    charging: '充电状态'
};

function ioEventLabel(eventType) {
    return ioEventTypeLabels[eventType] || eventType || '未知事件';
}

function ioCategoryLabel(category) {
    return ioCategoryLabels[category] || category || '未知';
}

function shadowMindSparkline(field, history) {
    const values = (history || []).map(item => Number(item.state?.[field])).filter(Number.isFinite);
    if (values.length < 2) return '<div class="shadow-sparkline-empty">等待更多变化</div>';
    const min = field === 'valence' ? -100 : 0;
    const max = 100;
    const points = values.map((value, index) => {
        const x = values.length === 1 ? 0 : index * 100 / (values.length - 1);
        const y = 30 - ((value - min) / (max - min)) * 28;
        return `${x.toFixed(1)},${Math.max(1, Math.min(29, y)).toFixed(1)}`;
    }).join(' ');
    return `<svg class="shadow-sparkline" viewBox="0 0 100 30" preserveAspectRatio="none" aria-label="最近变化曲线"><polyline points="${points}"></polyline></svg>`;
}

function latestShadowMindChange(field, events) {
    const event = (events || []).find(item => Object.prototype.hasOwnProperty.call(item.deltas || {}, field));
    if (!event) return '最近没有可解释的变化';
    const delta = Number(event.deltas[field]);
    const reason = shadowMindReasonLabels[event.reason_code] || event.reason_code || '规则结算';
    return `最近 ${delta > 0 ? '+' : ''}${delta}：${reason}`;
}

function shadowMindPetalDetail(petal, state, events) {
    const box = document.getElementById('shadowMindPetalDetail');
    if (!box) return;
    if (!petal.field) {
        box.innerHTML = `<b>${petal.label}</b><span>尚未启用。当前不会根据普通聊天、静默或模糊语气猜测这类状态；等有明确、可解释的规则来源后再开放。</span>`;
        return;
    }
    const value = Number(state?.[petal.field] ?? 0);
    box.innerHTML = `<b>${petal.label} ${value}</b><span>${shadowMindDescriptions[petal.field]} ${latestShadowMindChange(petal.field, events)}</span>`;
}

function renderShadowMindFlower(state, events) {
    const box = document.getElementById('shadowMindFlower');
    const rhythm = document.getElementById('shadowMindRhythm');
    if (!box) return;
    const strongest = shadowMindPetals
        .filter(petal => petal.field)
        .map(petal => ({...petal, value: Number(state?.[petal.field] ?? 0)}))
        .sort((left, right) => right.value - left.value)[0];
    const petals = shadowMindPetals.map((petal, index) => {
        const labelAngle = index * 30 - 90;
        const radians = labelAngle * Math.PI / 180;
        const value = petal.field ? Math.max(0, Math.min(100, Number(state?.[petal.field] ?? 0))) : 0;
        const length = petal.field ? 46 + value * 0.56 : 46;
        const tip = 168 - length;
        const labelRadius = 145;
        const labelX = 180 + Math.cos(radians) * labelRadius;
        const labelY = 180 + Math.sin(radians) * labelRadius + 4;
        const key = petal.field || petal.key;
        const active = petal.field ? 'is-active' : 'is-reserved';
        const selected = strongest && strongest.field === petal.field ? 'is-selected' : '';
        return `<g class="shadow-mind-petal ${active} ${selected}" data-petal-key="${key}" role="button" tabindex="0" aria-label="${petal.label}${petal.field ? `，强度 ${value}` : '，尚未启用'}">
            <path class="shadow-mind-petal-shape" d="M180 168 C164 145 163 ${tip + 16} 180 ${tip} C197 ${tip + 16} 196 145 180 168Z" transform="rotate(${index * 30} 180 180)"></path>
            <text class="shadow-mind-petal-label" x="${labelX.toFixed(1)}" y="${labelY.toFixed(1)}">${petal.label}</text>
        </g>`;
    }).join('');
    box.innerHTML = `<svg class="shadow-mind-flower-svg" viewBox="0 0 360 360" role="img" aria-label="十二瓣 Shadow Mind 状态图">
        <circle class="shadow-mind-flower-ring" cx="180" cy="180" r="104"></circle>
        ${petals}
        <circle class="shadow-mind-flower-core" cx="180" cy="180" r="25"></circle>
        <text class="shadow-mind-flower-core-label" x="180" y="176">此刻</text>
        <text class="shadow-mind-flower-core-value" x="180" y="195">${strongest ? strongest.label : '等待'}</text>
    </svg>`;
    if (rhythm) rhythm.textContent = `精力负荷 ${Number(state?.fatigue ?? 0)} · 上海时间与互动密度`;
    const choose = key => {
        const petal = shadowMindPetals.find(item => (item.field || item.key) === key);
        if (!petal) return;
        box.querySelectorAll('.shadow-mind-petal').forEach(node => node.classList.toggle('is-selected', node.dataset.petalKey === key));
        shadowMindPetalDetail(petal, state, events);
    };
    box.querySelectorAll('.shadow-mind-petal').forEach(node => {
        node.addEventListener('click', () => choose(node.dataset.petalKey));
        node.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                choose(node.dataset.petalKey);
            }
        });
    });
    shadowMindPetalDetail(strongest || shadowMindPetals[0], state, events);
}

function renderShadowMindMetrics(containerId, fields, state, history, events) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.innerHTML = fields.map(field => {
        const value = Number(state?.[field] ?? 0);
        const width = Math.max(0, Math.min(100, value));
        return `<article class="card shadow-mind-metric">
            <div class="shadow-mind-metric-head"><span>${shadowMindLabels[field]}</span><b>${value}</b></div>
            <div class="shadow-mind-meter"><i style="width:${width}%"></i></div>
            ${shadowMindSparkline(field, history)}
            <small class="shadow-mind-description">${shadowMindDescriptions[field] || ''}</small>
            <small class="shadow-mind-last-change">${latestShadowMindChange(field, events)}</small>
        </article>`;
    }).join('');
}

function formatShadowMindDeltas(deltas) {
    return Object.entries(deltas || {}).map(([field, value]) => {
        const number = Number(value);
        return `${shadowMindLabels[field] || field} ${number > 0 ? '+' : ''}${number}`;
    }).join('，') || '数值未变化';
}

function renderIoPayloadDetails(details) {
    const rows = Array.isArray(details) ? details : [];
    if (!rows.length) return '<div class="inspector-muted">这条事件没有可展示的字段。</div>';
    return `<dl style="display:grid; grid-template-columns:minmax(90px,140px) 1fr; gap:6px 10px; margin:0;">${rows.map(row => `
        <dt style="color:var(--text-muted); font-size:12px;">${escapeHtml(ioPayloadKeyLabels[row.key] || row.key || '字段')}</dt>
        <dd style="margin:0; color:var(--text-light); font-size:13px; word-break:break-word; white-space:pre-wrap;">${escapeHtml(row.value ?? '')}</dd>
    `).join('')}</dl>`;
}

function renderShadowMindEvents(events) {
    const box = document.getElementById('shadowMindEventLog');
    if (!box) return;
    if (!events?.length) {
        box.innerHTML = '<div class="inspector-empty">还没有状态变化记录。开启规则后，正常聊天保存成功或读取状态时才会按需结算。</div>';
        return;
    }
    box.innerHTML = events.map(event => {
        const ids = event.source_message_ids || [];
        const sourceButton = ids.length ? `<button class="btn btn-sm btn-secondary" onclick="openShadowMindSources(${Number(event.id)})">查看原始消息</button>` : '';
        const reason = shadowMindReasonLabels[event.reason_code] || event.reason_code || event.event_type || '';
        return `<article class="shadow-mind-event">
            <div><b>${escapeHtml(reason)}</b><span>${escapeHtml(formatConvTime(event.computed_at || event.created_at))}</span></div>
            <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:6px; color:var(--text-muted); font-size:12px;">
                <span>事件：${escapeHtml(shadowMindEventTypeLabels[event.event_type] || event.event_type || '-')}</span>
                <span>原因：${escapeHtml(reason)}</span>
                <span>置信度：${Number(event.confidence ?? 0)}</span>
            </div>
            <p>${escapeHtml(formatShadowMindDeltas(event.deltas))}</p>
            <footer><span>${ids.length ? `来源消息：${ids.map(id => '#' + Number(id)).join('、')}` : '时间惰性结算'}</span>${sourceButton}</footer>
        </article>`;
    }).join('');
}

async function loadShadowMind() {
    const notice = document.getElementById('shadowMindNotice');
    try {
        const response = await fetch('/api/shadow/mind/status');
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || '读取失败');
        const state = data.shadow_mind_state?.state || {};
        renderShadowMindFlower(state, data.event_log || []);
        renderShadowMindMetrics('shadowMindDrives', shadowMindCoreFields, state, data.history || [], data.event_log || []);
        renderShadowMindMetrics('shadowMindEmotions', shadowMindContextFields, state, data.history || [], data.event_log || []);
        renderShadowMindEvents(data.event_log || []);
        if (notice) {
            notice.className = 'card shadow-mind-notice' + (data.enabled ? ' enabled' : ' disabled');
            notice.textContent = data.enabled
                ? '规则观察已开启。这里只展示可验证事实驱动的状态，不会影响 Rora 的回复或主动推送。'
                : '规则观察当前关闭。请在服务环境中设置 SHADOW_MIND_RULES_ENABLED=true 后再观察。';
        }
        document.getElementById('shadowMindSettleBtn').disabled = !data.enabled;
        document.getElementById('shadowMindUpdatedAt').textContent = data.shadow_mind_state?.computed_at ? `最近结算：${formatConvTime(data.shadow_mind_state.computed_at)}` : '';
    } catch (error) {
        if (notice) notice.textContent = `读取失败：${error.message}`;
    }
}

async function settleShadowMind() {
    const button = document.getElementById('shadowMindSettleBtn');
    button.disabled = true;
    try {
        const response = await fetch('/api/shadow/mind/settle', {method: 'POST'});
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || '结算失败');
        await loadShadowMind();
    } catch (error) {
        alert(`结算失败：${error.message}`);
    } finally {
        button.disabled = false;
    }
}

async function openShadowMindSources(eventId) {
    const modal = document.getElementById('shadowMindSourceModal');
    const box = document.getElementById('shadowMindSourceMessages');
    modal.style.display = 'flex';
    box.innerHTML = '<div class="inspector-muted">加载中…</div>';
    try {
        const response = await fetch(`/api/shadow/mind/events/${Number(eventId)}/messages`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || '读取失败');
        box.innerHTML = data.messages?.length ? data.messages.map(message => `<div class="inspector-source-message">
            <small>#${Number(message.id)} · ${escapeHtml(message.role || '')} · ${escapeHtml(formatConvTime(message.created_at))}</small>
            <div>${escapeHtml(message.content || '')}</div>
        </div>`).join('') : '<div class="inspector-muted">没有可显示的原始消息。</div>';
    } catch (error) {
        box.textContent = `读取失败：${error.message}`;
    }
}

function closeShadowMindSourceModal() {
    document.getElementById('shadowMindSourceModal').style.display = 'none';
}

// ============================================
// Memory Inspector（只读调试）
// ============================================
function selectedMemoryInspectorSources() {
    const choices = [
        ['inspectorSourceMemories', 'memories'],
        ['inspectorSourceSummaries', 'summary_parts'],
        ['inspectorSourceApproved', 'approved_experience_cards'],
        ['inspectorSourcePending', 'pending_experience_cards']
    ];
    return choices.filter(([id]) => document.getElementById(id)?.checked).map(([, value]) => value);
}

function memoryInspectorTypeLabel(type) {
    return {memory: '记忆', summary_part: '近期摘要', experience_card: '共同经历卡'}[type] || type || '候选';
}

function memoryInspectorStatusLabel(status) {
    return {active: '使用中', pending: '待检查', approved: '已批准', archived: '已归档'}[status] || status || '未报告';
}

function renderInspectorList(items, emptyText) {
    if (!Array.isArray(items) || items.length === 0) return `<span class="inspector-muted">${emptyText}</span>`;
    return items.map(item => `<span class="inspector-chip">${escapeHtml(String(item))}</span>`).join('');
}

function renderMemoryInspectorResults(results) {
    const container = document.getElementById('memoryInspectorResults');
    if (!container) return;
    if (!Array.isArray(results) || results.length === 0) {
        container.innerHTML = '<div class="card inspector-empty">没有找到匹配的候选。这不会改变任何记忆状态。</div>';
        return;
    }
    container.innerHTML = results.map((item, index) => {
        const visibleText = item.ai_visible ? 'AI 可见' : '仅测试可见';
        const sourceButton = item.type === 'experience_card' && item.source_message_ids?.length
            ? `<button class="btn btn-sm btn-secondary" type="button" onclick="openMemoryInspectorSources(${Number(item.id)})">查看原始消息</button>`
            : '';
        return `
            <article class="card inspector-result-card">
                <div class="inspector-result-head">
                    <div><span class="inspector-type">${escapeHtml(memoryInspectorTypeLabel(item.type))}</span><h3>${escapeHtml(item.title || '未命名候选')}</h3></div>
                    <span class="inspector-rank">#${index + 1}</span>
                </div>
                <p class="inspector-snippet">${escapeHtml(item.snippet || '')}</p>
                <div class="inspector-field"><b>匹配线索</b><div>${renderInspectorList(item.matched_terms, '未报告')}</div></div>
                ${item.key_details?.length ? `<div class="inspector-field"><b>检索细节</b><div>${renderInspectorList(item.key_details, '')}</div></div>` : ''}
                <dl class="inspector-meta">
                    <div><dt>来源会话</dt><dd>${escapeHtml(item.source_session_id || '未报告')}</dd></div>
                    <div><dt>来源消息 ID</dt><dd>${escapeHtml((item.source_message_ids || []).join(', ') || '未报告')}</dd></div>
                    <div><dt>预估 token</dt><dd>${Number(item.estimated_tokens || 0)}</dd></div>
                    <div><dt>状态</dt><dd>${escapeHtml(memoryInspectorStatusLabel(item.review_status))} · ${visibleText}</dd></div>
                </dl>
                <div class="inspector-result-actions">${sourceButton}</div>
            </article>`;
    }).join('');
}

async function runMemoryInspector() {
    if (memoryInspectorRunning) return;
    const queryInput = document.getElementById('memoryInspectorQuery');
    const button = document.getElementById('memoryInspectorRun');
    const status = document.getElementById('memoryInspectorStatus');
    const previewCard = document.getElementById('memoryInspectorPreviewCard');
    const query = queryInput?.value.trim() || '';
    const sources = selectedMemoryInspectorSources();
    if (!query) { status.textContent = '请先输入一句测试问题。'; return; }
    if (!sources.length) { status.textContent = '至少选择一个测试数据源。'; return; }
    memoryInspectorRunning = true;
    button.disabled = true;
    button.textContent = '检索中…';
    status.textContent = '正在只读计算候选，不会保存 query 或改变记忆状态。';
    previewCard.style.display = 'none';
    try {
        const response = await fetch('/api/memory-inspector/search', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({query, sources, limit: 10})
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || data.error || `HTTP ${response.status}`);
        renderMemoryInspectorResults(data.results || []);
        status.textContent = `命中 ${Number(data.hit_count || 0)} 条 · ${Number(data.elapsed_ms || 0)} ms · 未保存测试 query`;
        const preview = data.injection_preview || {};
        document.getElementById('memoryInspectorPreview').textContent = preview.content || '暂无可预览内容。';
        document.getElementById('memoryInspectorPreviewStats').textContent = `${Number(preview.chars || 0)} 字符 · 约 ${Number(preview.estimated_tokens || 0)} token`;
        previewCard.style.display = 'block';
    } catch (error) {
        renderMemoryInspectorResults([]);
        status.textContent = `召回测试失败：${error.message}`;
    } finally {
        memoryInspectorRunning = false;
        button.disabled = false;
        button.textContent = '开始测试';
    }
}

async function openMemoryInspectorSources(cardId) {
    const modal = document.getElementById('memoryInspectorSourceModal');
    const container = document.getElementById('memoryInspectorSourceMessages');
    modal.style.display = 'flex';
    container.innerHTML = '<div class="inspector-muted">加载中…</div>';
    try {
        const response = await fetch(`/api/experience-cards/${Number(cardId)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || `HTTP ${response.status}`);
        const messages = data.source_messages || [];
        container.innerHTML = messages.length ? messages.map(message => `
            <div class="inspector-source-message">
                <div><b>${escapeHtml(message.role || '未知角色')}</b><span>#${Number(message.id)}</span></div>
                <p>${escapeHtml(message.content || '')}</p>
            </div>`).join('') : '<div class="inspector-muted">没有可显示的原始消息。</div>';
    } catch (error) {
        container.innerHTML = `<div class="msg error">加载失败：${escapeHtml(error.message)}</div>`;
    }
}

function closeMemoryInspectorSourceModal() {
    document.getElementById('memoryInspectorSourceModal').style.display = 'none';
}

// ============================================
// Tab 切换（导入页面）
// ============================================
function initTabs() {
    const tabs = document.querySelectorAll('.tab[data-tab]');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tabName = tab.dataset.tab;
            
            // 更新Tab激活状态
            document.querySelectorAll('.tab[data-tab]').forEach(t => {
                t.classList.toggle('active', t.dataset.tab === tabName);
            });
            
            // 切换Tab面板
            document.querySelectorAll('.tab-panel').forEach(panel => {
                panel.classList.toggle('active', panel.id === 'tab-' + tabName);
            });
            
            // 清除消息
            clearImportResult();
        });
    });
}

// ============================================
// 分层 Tab 切换
// ============================================
function switchLayer(layer) {
    currentLayer = layer;
    memCurrentPage = 1;
    document.querySelectorAll('.layer-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.layer == layer);
    });
    filterAndSort();
}

function updateLayerCounts(stats) {
    const el1 = document.getElementById('count-layer-1');
    const el2 = document.getElementById('count-layer-2');
    const el3 = document.getElementById('count-layer-3');
    if (el1) el1.textContent = stats.layer_1?.active || 0;
    if (el2) el2.textContent = stats.layer_2?.active || 0;
    if (el3) el3.textContent = stats.layer_3?.active || 0;
}

// ============================================
// 主动推送投递状态
// ============================================
async function loadPushStatus() {
    const card = document.getElementById('pushStatusCard');
    if (!card) return;
    try {
        const resp = await fetch('/api/push/status');
        const data = await resp.json();
        const badge = document.getElementById('pushStatusBadge');
        const desc = document.getElementById('pushStatusDesc');
        document.getElementById('pushTotal24').textContent = data.total_24h ?? 0;
        document.getElementById('pushUndelivered').textContent = data.undelivered_count ?? 0;
        document.getElementById('pushRetryable').textContent = data.retryable_count ?? 0;
        const unansweredEl = document.getElementById('pushUnanswered');
        if (unansweredEl) unansweredEl.textContent = data.consecutive_unanswered_pushes ?? 0;

        const undelivered = Number(data.undelivered_count || 0);
        const exhausted = Number(data.exhausted_count || 0);
        const retryable = Number(data.retryable_count || 0);
        const stopped = Number(data.retry_stopped_count || 0);
        const generated = data.latest_generated_at || '';
        const deliveredAt = data.latest_delivered_at || '';
        badge.classList.remove('ok', 'warn');
        if (!data.enabled) {
            badge.textContent = '未配置';
            desc.textContent = 'Bark 未启用，主动推送只会写入数据库。';
        } else if (exhausted > 0) {
            badge.textContent = '需查看';
            badge.classList.add('warn');
            desc.textContent = `有 ${exhausted} 条主动推送补发次数已用尽，最近错误：${data.last_error_type || 'unknown'}。`;
        } else if (retryable > 0) {
            badge.textContent = '补发中';
            desc.textContent = `有 ${retryable} 条主动推送等待下次 cron 自动补发，最近错误：${data.last_error_type || 'unknown'}。`;
        } else if (stopped > 0) {
            badge.textContent = '已停止';
            desc.textContent = `有 ${stopped} 条未送达推送因你已回复而停止补发。`;
        } else if (undelivered > 0) {
            badge.textContent = '未送达';
            badge.classList.add('warn');
            desc.textContent = `最近有 ${undelivered} 条 Bark 未送达，最近失败时间：${data.last_failed_at || '-'}。`;
        } else {
            badge.textContent = '正常';
            badge.classList.add('ok');
            if (generated || deliveredAt) {
                desc.textContent = `最近生成：${generated || '-'}；最近送达：${deliveredAt || '-'}`;
            } else {
                desc.textContent = '最近24小时暂无主动推送';
            }
        }
    } catch (e) {
        const badge = document.getElementById('pushStatusBadge');
        const desc = document.getElementById('pushStatusDesc');
        if (badge) {
            badge.textContent = '异常';
            badge.classList.remove('ok');
            badge.classList.add('warn');
        }
        if (desc) desc.textContent = '主动推送投递状态读取失败。';
    }
}

async function loadSummaryHealth() {
    const card = document.getElementById('summaryHealthCard');
    if (!card) return;
    const badge = document.getElementById('summaryHealthBadge');
    const desc = document.getElementById('summaryHealthDesc');
    try {
        const response = await fetch('/api/summary/health');
        if (!response.ok) throw new Error('HTTP_' + response.status);
        const data = await response.json();
        document.getElementById('summaryHealthParts').textContent = data.summary_parts ?? 0;
        document.getElementById('summaryHealthPending').textContent = data.unprocessed_rounds ?? 0;
        document.getElementById('summaryHealthFailures').textContent = data.consecutive_failures ?? 0;
        document.getElementById('summaryHealthSuccess').textContent = data.last_success_at || '尚无记录';
        badge.classList.remove('ok', 'warn');
        if (data.status === 'warning') {
            badge.textContent = '需查看';
            badge.classList.add('warn');
            desc.textContent = '摘要连续失败 ' + (data.consecutive_failures || 0)
                + ' 次；原因：' + (data.last_error_code || 'unknown')
                + '。原始对话仍已保存，进度未推进。';
        } else if (!data.last_attempt_at) {
            badge.textContent = '等待运行';
            desc.textContent = '监控已启用；当前摘要 ' + (data.summary_parts || 0)
                + ' 段，尚未发生部署后的自动轮转。';
        } else {
            badge.textContent = '正常';
            badge.classList.add('ok');
            desc.textContent = '最近尝试：' + (data.last_attempt_at || '-')
                + '；最近成功：' + (data.last_success_at || '-')
                + '；可立即整理 ' + (data.ready_rounds || 0) + ' 轮。';
        }
    } catch (error) {
        badge.textContent = '读取异常';
        badge.classList.remove('ok');
        badge.classList.add('warn');
        desc.textContent = '摘要状态读取失败，请稍后刷新。';
    }
}

async function loadSystemHealth() {
    const card = document.getElementById('systemHealthCard');
    if (!card) return;
    const badge = document.getElementById('systemHealthBadge');
    const desc = document.getElementById('systemHealthDesc');
    const items = document.getElementById('systemHealthItems');
    try {
        const response = await fetch('/api/system/health');
        if (!response.ok) throw new Error('HTTP_' + response.status);
        const data = await response.json();
        const warnings = Number(data.warning_count || 0);
        badge.classList.remove('ok', 'warn');
        badge.textContent = warnings ? '需查看' : '正常';
        badge.classList.add(warnings ? 'warn' : 'ok');
        desc.textContent = warnings
            ? '发现 ' + warnings + ' 项异常；连续失败达到阈值时会发送限频 Bark 提醒。'
            : '聊天、保存、记忆、经历卡和 IO 状态均无已知异常。';
        items.replaceChildren();
        (data.components || []).forEach(component => {
            const row = document.createElement('div');
            row.style.cssText = 'display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--border-color);font-size:13px;';
            const name = document.createElement('span');
            name.textContent = component.label || component.component;
            const value = document.createElement('span');
            if (component.status === 'failing') {
                value.textContent = '连续失败 ' + component.consecutive_failures + ' 次 · '
                    + (component.last_error_code || 'unknown');
                value.style.color = 'var(--danger-color, #b4234d)';
            } else if (component.status === 'healthy') {
                value.textContent = '正常 · 最近成功 ' + (component.last_success_at || '-');
            } else {
                value.textContent = '尚无运行记录';
            }
            row.append(name, value);
            items.appendChild(row);
        });
        const ioRow = document.createElement('div');
        ioRow.style.cssText = 'display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--border-color);font-size:13px;';
        const ioName = document.createElement('span');
        ioName.textContent = 'IO 数据新鲜度';
        const ioValue = document.createElement('span');
        if (data.io?.last_received_at) {
            ioValue.textContent = data.io.stale
                ? '可能中断 · 已 ' + data.io.age_minutes + ' 分钟未收到'
                : '正常 · ' + data.io.age_minutes + ' 分钟前收到';
            if (data.io.stale) ioValue.style.color = 'var(--danger-color, #b4234d)';
        } else {
            ioValue.textContent = '尚无数据';
        }
        ioRow.append(ioName, ioValue);
        items.appendChild(ioRow);
    } catch (error) {
        badge.textContent = '读取异常';
        badge.classList.remove('ok');
        badge.classList.add('warn');
        desc.textContent = '系统健康状态读取失败，请稍后刷新。';
    }
}

async function loadMemoryExtractionTrail() {
    const card = document.getElementById('memoryExtractionCard');
    if (!card) return;
    const badge = document.getElementById('memoryExtractionBadge');
    const desc = document.getElementById('memoryExtractionDesc');
    const items = document.getElementById('memoryExtractionItems');
    try {
        const response = await fetch('/api/memory/extraction/recent?limit=10');
        if (!response.ok) throw new Error('HTTP_' + response.status);
        const data = await response.json();
        const list = Array.isArray(data.items) ? data.items : [];
        badge.classList.remove('ok', 'warn');
        badge.textContent = list.length ? '最近有写入' : '暂无记录';
        badge.classList.add(list.length ? 'ok' : 'warn');
        desc.textContent = list.length
            ? `最近 ${list.length} 条记忆已写入，合计 ${list.reduce((sum, item) => sum + Number(item.content_chars || 0), 0)} 字；点击卡片可看完整内容预览。`
            : '当前没有最近记忆提取记录，或记忆提取仍未写入。';
        items.innerHTML = list.length ? list.map(item => `
            <details class="card" style="padding:12px; margin-bottom:10px; border:1px solid var(--border-color);">
                <summary style="cursor:pointer; display:flex; justify-content:space-between; gap:12px; align-items:center; list-style:none;">
                    <span style="min-width:0;">
                        <strong>${escapeHtml(item.title || `记忆 #${item.id}`)}</strong>
                        <span style="margin-left:8px; color:var(--text-muted); font-size:12px;">${escapeHtml(item.created_at || '')}</span>
                    </span>
                    <span style="color:var(--text-muted); font-size:12px; white-space:nowrap;">#${Number(item.id)} · 权重 ${Number(item.importance || 0)} · ${item.layer ? `层级 ${Number(item.layer)}` : '未分层'}</span>
                </summary>
                <div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:8px; font-size:12px; color:var(--text-muted);">
                    <span>Session：${escapeHtml(item.source_session || '-')}</span>
                    <span>${item.is_active ? 'AI 可见' : '已归档'}</span>
                    <span>${Number(item.content_chars || 0)} 字</span>
                </div>
                <div style="white-space:pre-wrap; line-height:1.65; margin-top:10px; color:var(--text-light);">${escapeHtml(item.content || '')}</div>
            </details>
        `).join('') : '<div class="inspector-muted">暂无最近记忆提取记录。</div>';
    } catch (error) {
        badge.textContent = '读取异常';
        badge.classList.remove('ok');
        badge.classList.add('warn');
        desc.textContent = '记忆提取流水读取失败，请稍后刷新。';
        items.innerHTML = '';
    }
}

async function loadIoContextTrail() {
    const card = document.getElementById('ioContextCard');
    if (!card) return;
    const badge = document.getElementById('ioContextBadge');
    const desc = document.getElementById('ioContextDesc');
    const summary = document.getElementById('ioContextSummary');
    const items = document.getElementById('ioContextItems');
    try {
        const response = await fetch('/api/io/context/recent?limit=10');
        if (!response.ok) throw new Error('HTTP_' + response.status);
        const data = await response.json();
        const list = Array.isArray(data.items) ? data.items : [];
        const counts = data.category_counts || {};
        const chips = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([category, count]) =>
            `<span style="display:inline-flex; align-items:center; gap:6px; padding:4px 8px; border:1px solid var(--border-color); border-radius:999px; font-size:12px; color:var(--text-muted);">${escapeHtml(ioCategoryLabel(category))} · ${Number(count)}</span>`
        ).join('');
        summary.innerHTML = chips ? `<div style="display:flex; flex-wrap:wrap; gap:8px;">${chips}</div>` : '<div class="inspector-muted">暂无类别统计。</div>';
        items.innerHTML = list.length ? list.map(item => `
            <article class="card" style="padding:12px; margin-bottom:10px; border:1px solid var(--border-color);">
                <div style="display:flex; justify-content:space-between; gap:10px; align-items:flex-start;">
                    <div style="min-width:0;">
                        <strong>${escapeHtml(ioEventLabel(item.event_type))}</strong>
                        <div style="margin-top:4px; color:var(--text-muted); font-size:12px;">
                            ${escapeHtml(item.observed_at || '')} · ${escapeHtml(item.source_client || '')} · 权限 ${escapeHtml(item.permission_state || 'unknown')}
                        </div>
                    </div>
                    <span style="font-size:12px; color:var(--text-muted); white-space:nowrap;">#${Number(item.id)} · ${escapeHtml(ioCategoryLabel(item.category))}</span>
                </div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(280px,1fr)); gap:10px; margin-top:10px;">
                    <div style="padding:10px; border:1px solid var(--border-color); border-radius:10px; background:var(--bg-card);">
                        <div style="font-size:12px; color:var(--text-muted); margin-bottom:6px;">原始字段摘要</div>
                        ${renderIoPayloadDetails(item.payload_details)}
                        <details style="margin-top:10px;">
                            <summary style="cursor:pointer; color:var(--text-muted); font-size:12px;">查看紧凑 JSON</summary>
                            <div style="white-space:pre-wrap; overflow-wrap:anywhere; word-break:break-word; line-height:1.55; color:var(--text-light); font-size:12px; margin-top:6px; max-width:100%;">${escapeHtml(item.payload_preview || '{}')}</div>
                        </details>
                        <div style="margin-top:8px; color:var(--text-muted); font-size:12px;">
                            设备 ${escapeHtml(item.device_hash || '-')}${item.timezone ? ` · 时区 ${escapeHtml(item.timezone)}` : ''}${item.schema_version ? ` · schema v${Number(item.schema_version)}` : ''}
                        </div>
                    </div>
                    <div style="padding:10px; border:1px solid var(--border-color); border-radius:10px; background:var(--bg-card);">
                        <div style="font-size:12px; color:var(--text-muted); margin-bottom:6px;">加工后预览</div>
                        <div style="white-space:pre-wrap; line-height:1.55; color:var(--text-light); font-size:13px;">${escapeHtml(item.chat_preview || '暂无可预览内容')}</div>
                        <div style="margin-top:8px; color:var(--text-muted); font-size:12px;">当前状态：${item.chat_integration_enabled ? '已接入聊天' : '未接入聊天'}</div>
                    </div>
                </div>
            </article>
        `).join('') : '<div class="inspector-muted">暂无最近 io 事件。</div>';
    } catch (error) {
        summary.innerHTML = '';
        items.innerHTML = '<div class="inspector-muted">原始事件技术详情读取失败；不影响上方按日快照。</div>';
    }
}

// ============================================
// 记忆管理功能
// ============================================
async function loadMemories() {
    try {
        const resp = await fetch('/api/memories');
        const data = await resp.json();
        allMemories = data.memories || [];
        if (data.layer_stats) updateLayerCounts(data.layer_stats);
        document.getElementById('stats').textContent = '共 ' + allMemories.length + ' 条记忆';
        filterAndSort();
    } catch(e) {
        showManageMsg('error', '加载失败：' + e.message);
    }
}

// ============================================
// 共同经历卡片草稿审核（Phase 1 不参与聊天召回）
// ============================================
const EXPERIENCE_STATUS_LABELS = {
    pending: '待检查',
    approved: '已批准',
    archived: '仅归档',
    deleted: '回收站',
    superseded: '已被纠正'
};
let EXPERIENCE_PAGE_SIZE = Number(localStorage.getItem('experience_page_size') || 12);
let experiencePage = 1;
let experienceSelectedIds = new Set();
let experienceVisiblePage = [];

function changeExperiencePageSize() {
    const el = document.getElementById('experiencePageSize');
    const value = Number(el?.value || 12);
    EXPERIENCE_PAGE_SIZE = [12,24,48,96].includes(value) ? value : 12;
    localStorage.setItem('experience_page_size', String(EXPERIENCE_PAGE_SIZE));
    experiencePage = 1;
    renderExperienceCards();
}

function resetExperienceCardFilters() {
    experiencePage = 1;
    experienceSelectedIds.clear();
    updateExperienceBulkToolbar();
}

function canBulkReviewExperience(card) {
    return card.review_status === 'pending' &&
        !card.ai_visible && !card.supersedes_card_id;
}

async function changeExperienceVisibility() {
    const status = document.getElementById('experienceCardStatus');
    // Visibility is an independent filter across all review statuses.
    if (status && status.value) {
        status.value = '';
        resetExperienceCardFilters();
        await loadExperienceCards();
    } else {
        resetExperienceCardFilters();
        renderExperienceCards();
    }
}

function clearExperienceSelection() {
    experienceSelectedIds.clear();
    renderExperienceCards();
}

function selectExperienceCard(id, checked) {
    const card = experienceCards.find(c => c.id === id);
    if (!card || !canBulkReviewExperience(card)) return;
    if (checked) experienceSelectedIds.add(id);
    else experienceSelectedIds.delete(id);
    updateExperienceBulkToolbar();
}

function selectExperiencePage(checked) {
    for (const card of experienceVisiblePage) {
        if (canBulkReviewExperience(card)) {
            if (checked) experienceSelectedIds.add(card.id);
            else experienceSelectedIds.delete(card.id);
        }
    }
    renderExperienceCards();
}

function updateExperienceBulkToolbar() {
    const valid = new Set(experienceCards.filter(canBulkReviewExperience).map(c => c.id));
    experienceSelectedIds = new Set([...experienceSelectedIds].filter(id => valid.has(id)));
    const count = experienceSelectedIds.size;
    const status = document.getElementById('experienceSelectedCount');
    if (status) status.textContent = '已选 ' + count + ' 张（每批最多30张）';
    for (const id of ['experienceBulkApprove', 'experienceBulkArchive']) {
        const el = document.getElementById(id);
        if (el) el.disabled = count === 0 || count > 30;
    }
    const selectPage = document.getElementById('experienceSelectPage');
    const eligible = experienceVisiblePage.filter(canBulkReviewExperience);
    if (selectPage) {
        selectPage.disabled = eligible.length === 0;
        selectPage.checked = eligible.length > 0 &&
            eligible.every(c => experienceSelectedIds.has(c.id));
        selectPage.indeterminate = !selectPage.checked &&
            eligible.some(c => experienceSelectedIds.has(c.id));
    }
}

async function bulkReviewExperiences(operation) {
    if (!['approve', 'archive'].includes(operation)) return;
    const cards = experienceCards.filter(c => experienceSelectedIds.has(c.id));
    if (!cards.length || cards.length > 30 || cards.some(c => !canBulkReviewExperience(c))) {
        alert('请选择1至30张普通待检查经历卡，替代旧卡的候选需要单独审核。');
        return;
    }
    const action = operation === 'approve' ? '批准并设为 AI 可见' : '仅归档';
    const examples = cards.slice(0, 8).map(c => '· ' + c.title).join('\n');
    if (!confirm('确定将 ' + cards.length + ' 张经历卡' + action +
        '吗？\n\n' + examples + (cards.length > 8 ? '\n……' : '') +
        '\n\n批量审核仅修改所选经历卡，不更改对话或摘要。')) return;
    const approve = document.getElementById('experienceBulkApprove');
    const archive = document.getElementById('experienceBulkArchive');
    approve.disabled = archive.disabled = true;
    try {
        const resp = await fetch('/api/experience-cards/bulk-review', {
            method:'POST', headers:{'Content-Type':'application/json'},
            body:JSON.stringify({operation,card_ids:cards.map(c=>c.id)})
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.detail || 'HTTP ' + resp.status);
        experienceSelectedIds.clear();
        await loadExperienceCards(true);
        const msg = document.getElementById('experienceCardMsg');
        if (msg) msg.textContent = '已' + action + ' ' + data.updated + ' 张经历卡。';
    } catch(error) {
        alert('没有确认批量审核成功：' + error.message +
              '\n请刷新列表核对状态后再操作，不要重复提交。');
    } finally {
        updateExperienceBulkToolbar();
    }
}

async function loadExperienceCards(keepPage = false) {
    const list = document.getElementById('experienceCardList');
    const sizeEl = document.getElementById('experiencePageSize');
    if (sizeEl) sizeEl.value = String(EXPERIENCE_PAGE_SIZE);
    if (!list) return;
    const status = document.getElementById('experienceCardStatus')?.value || '';
    list.innerHTML = '<div class="card" style="padding:20px;">正在读取经历卡…</div>';
    try {
        const query = status ? '?status=' + encodeURIComponent(status) + '&limit=1000' : '?limit=1000';
        const resp = await fetch('/api/experience-cards' + query, {cache:'no-store'});
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const data = await resp.json();
        experienceCards = data.cards || [];
        experienceSelectedIds.clear();
        if (!keepPage) experiencePage = 1;
        renderExperienceCards();
    } catch (error) {
        list.textContent = '读取经历卡失败：' + error.message;
    }
}

function filteredExperienceCards() {
    const query = (document.getElementById('experienceCardSearch')?.value || '').trim().toLowerCase();
    const visibility = document.getElementById('experienceCardVisibility')?.value || 'all';
    return experienceCards.filter(card => {
        const visible = card.review_status === 'approved' && card.ai_visible === true;
        if (visibility === 'visible' && !visible) return false;
        if (visibility === 'hidden' && visible) return false;
        if (!query) return true;
        const haystack = [card.title, card.event_summary, card.interaction_trace,
            ...(Array.isArray(card.key_details) ? card.key_details : [])].join('\n').toLowerCase();
        return haystack.includes(query);
    });
}

function setExperiencePage(next) {
    const pages = Math.max(1, Math.ceil(filteredExperienceCards().length / EXPERIENCE_PAGE_SIZE));
    experiencePage = Math.max(1, Math.min(next, pages));
    renderExperienceCards();
    document.getElementById('section-experience-cards')?.scrollIntoView({block:'start',behavior:'instant'});
}

function renderExperiencePagination(pageCount, count) {
    const text = '第 ' + experiencePage + ' / ' + pageCount + ' 页 · 共 ' + count + ' 张';
    const previous = experiencePage === 1 ? 'disabled' : '';
    const next = experiencePage >= pageCount ? 'disabled' : '';
    const html = '<span>' + text + '</span>' +
        '<button type="button" class="btn btn-sm" onclick="setExperiencePage(' +
        (experiencePage - 1) + ')" ' + previous + '>上一页</button>' +
        '<button type="button" class="btn btn-sm" onclick="setExperiencePage(' +
        (experiencePage + 1) + ')" ' + next + '>下一页</button>';
    for (const id of ['experienceCardPagination', 'experienceCardPaginationBottom']) {
        const node = document.getElementById(id);
        if (node) node.innerHTML = html;
    }
}

function renderExperienceCards() {
    const list = document.getElementById('experienceCardList');
    if (!list) return;
    const cards = filteredExperienceCards();
    const pageCount = Math.max(1, Math.ceil(cards.length / EXPERIENCE_PAGE_SIZE));
    experiencePage = Math.min(experiencePage, pageCount);
    const offset = (experiencePage - 1) * EXPERIENCE_PAGE_SIZE;
    experienceVisiblePage = cards.slice(offset, offset + EXPERIENCE_PAGE_SIZE);
    const stats = document.getElementById('experienceCardStats');
    if (stats) stats.textContent = '符合条件 ' + cards.length + ' / 已加载 ' + experienceCards.length + ' 张';
    renderExperiencePagination(pageCount, cards.length);
    if (!cards.length) {
        list.innerHTML = '<div class="card" style="padding:20px;">当前条件下没有经历卡，试试修改状态或可见性筛选。</div>';
        updateExperienceBulkToolbar();
        return;
    }
    list.innerHTML = experienceVisiblePage.map(card => {
        const status = EXPERIENCE_STATUS_LABELS[card.review_status] || card.review_status;
        const visible = card.review_status === 'approved' && card.ai_visible;
        const dateLabel = card.event_date_start
            ? (card.event_date_end && card.event_date_end !== card.event_date_start
                ? card.event_date_start + ' 至 ' + card.event_date_end : card.event_date_start)
            : '事件日期未明确';
        const details = Array.isArray(card.key_details) ? card.key_details : [];
        const eligible = canBulkReviewExperience(card);
        const checkbox = eligible ?
            '<input type="checkbox" aria-label="选中这张待检查经历卡" ' +
            (experienceSelectedIds.has(card.id) ? 'checked ' : '') +
            'onchange="selectExperienceCard(' + card.id + ', this.checked)">' : '';
        const sourceRelation = card.supersedes_card_id
            ? '<p class="experience-muted">替代候选 · 旧卡 #' + card.supersedes_card_id +
              '（请使用整组替代审核）</p>' : '';
        let actions = '<button class="btn btn-sm btn-secondary" onclick="openExperienceCard(' +
            card.id + ')">查看与编辑</button>';
        if (card.review_status === 'pending' && card.replacement_requires_approval) {
            actions += '<button class="btn btn-sm btn-primary" onclick="approveExperienceReplacement(' +
                card.id + ', ' + (card.replacement_group_size || 1) + ')">审核整组替代</button>';
        }
        if (card.review_status === 'deleted') {
            actions += '<button class="btn btn-sm" onclick="restoreExperienceCard(' + card.id + ')">恢复到待检查</button>';
        } else if (card.review_status !== 'superseded') {
            actions += '<details class="experience-actions-more"><summary>更多操作</summary><div class="experience-actions">' +
                '<button class="btn btn-sm" onclick="reprocessExperienceCard(' + card.id + ', \'regenerate\')">重新生成</button>' +
                '<button class="btn btn-sm" onclick="reprocessExperienceCard(' + card.id + ', \'split\')">拆分多张</button>' +
                '<button class="btn btn-sm btn-warning" onclick="setExperienceCardStatus(' + card.id + ', \'archived\', false)">仅归档</button>' +
                '<button class="btn btn-sm btn-danger" onclick="deleteExperienceCard(' + card.id + ')">删除</button>' +
                '</div></details>';
        }
        return '<article class="card experience-review-card">' +
            '<div class="experience-card-header"><div class="experience-title-row">' + checkbox +
            '<strong>' + escapeHtml(card.title || '未命名经历') + '</strong></div>' +
            '<div class="experience-meta">' + escapeHtml(dateLabel) + ' · ' + escapeHtml(status) +
            ' · <span class="' + (visible ? 'experience-visible' : '') + '">' +
            (visible ? 'AI 可见' : 'AI 不可见') + '</span></div></div>' +
            '<p class="experience-summary">' + escapeHtml(card.event_summary || '（尚无事件经过）') + '</p>' +
            '<details class="experience-full-detail"><summary>展开完整内容与来源</summary>' +
            '<div class="experience-full-body"><strong>互动经过</strong><p>' +
            escapeHtml(card.interaction_trace || '（无）') + '</p><strong>关键线索</strong><p>' +
            details.map(escapeHtml).join(' · ') + '</p>' + sourceRelation +
            '<p class="experience-muted">来源 Session：' +
            escapeHtml(card.source_session_id || '-') + ' · ' +
            (Array.isArray(card.source_message_ids) ? card.source_message_ids.length : 0) +
            ' 条消息</p></div></details>' +
            '<div class="experience-card-actions">' + actions + '</div></article>';
    }).join('');
    updateExperienceBulkToolbar();
}

function newExperienceJobId() {
    return (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
}

function showExperienceJobStatus(text, isError = false) {
    ['experienceJobStatus', 'experienceReviewJobStatus'].forEach(id => {
        const box = document.getElementById(id);
        if (!box) return;
        box.style.display = text ? 'block' : 'none';
        box.style.color = isError ? 'var(--danger)' : 'var(--text-muted)';
        box.textContent = text;
    });
}

async function pollExperienceJob(jobId, label, requestPromise) {
    let finished = false;
    requestPromise.then(() => { finished = true; }, () => { finished = true; });
    showExperienceJobStatus(`${label}：正在启动任务…`);
    while (!finished) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        try {
            const resp = await fetch(`/api/experience-card-jobs/${encodeURIComponent(jobId)}`);
            if (!resp.ok) continue;
            const data = await resp.json();
            const status = data.job?.status || 'running';
            const labels = {running:'模型处理中', succeeded:'已完成', failed:'失败'};
            showExperienceJobStatus(`${label}：${labels[status] || status}`, status === 'failed');
            if (status !== 'running') break;
        } catch (_) {
            // 主请求仍会给出最终结果；短暂的状态查询失败不改变任务。
        }
    }
}

async function previewExperienceSource() {
    const body = {
        source_session_id: document.getElementById('experienceSourceSession').value.trim(),
        start_id: document.getElementById('experienceStartId').value || null,
        end_id: document.getElementById('experienceEndId').value || null,
        recent_n: Number(document.getElementById('experienceRecentN').value || 16)
    };
    const resp = await fetch('/api/experience-cards/source-preview', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
    });
    if (!resp.ok) { alert(`预览失败：HTTP ${resp.status}`); return; }
    const data = await resp.json(); experiencePreviewMessages = data.messages || [];
    document.getElementById('experienceGenerateBtn').disabled = !experiencePreviewMessages.length;
    document.getElementById('experienceSourcePreview').innerHTML = experiencePreviewMessages.length
        ? experiencePreviewMessages.map(m => `<div style="padding:8px;border-bottom:1px solid var(--border);"><small>#${m.id} · ${escapeHtml(m.role || '')}</small><div style="white-space:pre-wrap;">${escapeHtml(m.content || '')}</div></div>`).join('')
        : '<span style="color:var(--text-muted);">没有找到消息。</span>';
}

async function generateExperienceDrafts() {
    const btn = document.getElementById('experienceGenerateBtn'); btn.disabled = true;
    const body = {job_id:newExperienceJobId(), source_session_id:document.getElementById('experienceSourceSession').value.trim(),
        source_message_ids:experiencePreviewMessages.map(m => m.id)};
    try {
        const request = fetch('/api/experience-cards/generate', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
        const polling = pollExperienceJob(body.job_id, '生成草稿', request);
        const resp = await request;
        await polling;
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        showExperienceJobStatus('生成草稿：已完成');
        await loadExperienceCards();
    } catch(e) { showExperienceJobStatus('生成草稿：失败，未写入草稿', true); alert('生成失败，未写入草稿：'+e.message); }
    finally { btn.disabled = !experiencePreviewMessages.length; }
}

async function reprocessExperienceCard(id, operation) {
    const label = operation === 'split' ? '拆分' : '重新生成';
    if (!confirm(`${label}会调用记忆模型并生成新的待检查草稿，继续吗？`)) return;
    const buttons = document.querySelectorAll(`button[onclick*="reprocessExperienceCard(${id},"]`);
    buttons.forEach(button => button.disabled = true);
    try {
        const jobId = newExperienceJobId();
        const request = fetch(`/api/experience-cards/${id}/${operation}`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({job_id:jobId})});
        const polling = pollExperienceJob(jobId, label, request);
        const resp = await request;
        await polling;
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        showExperienceJobStatus(`${label}：已完成`);
        await loadExperienceCards();
    } catch(e) { showExperienceJobStatus(`${label}：失败，旧卡保持不变`, true); alert(`${label}失败，旧卡保持不变：${e.message}`); }
    finally { buttons.forEach(button => button.disabled = false); }
}

async function approveExperienceReplacement(id, groupSize) {
    const scope = groupSize > 1 ? `同组 ${groupSize} 张新卡将一起变为 AI 可见` : '新卡将变为 AI 可见';
    if (!confirm(`确认后${scope}，原批准卡将标记为已被纠正。继续吗？`)) return;
    const resp = await fetch(`/api/experience-cards/${id}/approve-replacement`, {method:'POST'});
    if (!resp.ok) { alert(`替换失败：HTTP ${resp.status}`); return; }
    await loadExperienceCards();
}

function listToTextarea(value) {
    return Array.isArray(value) ? value.map(item => typeof item === 'string' ? item : JSON.stringify(item)).join('\n') : '';
}

function textareaToList(id, maxItems = null) {
    let items = (document.getElementById(id)?.value || '').split('\n').map(item => item.trim()).filter(Boolean);
    if (maxItems !== null) items = items.slice(0, maxItems);
    return items;
}

function correctionsToJson(value) {
    return JSON.stringify(Array.isArray(value) ? value : [], null, 2);
}

function parseCorrectionsJson() {
    const raw = (document.getElementById('experienceCardCorrections')?.value || '').trim();
    let value;
    try {
        value = raw ? JSON.parse(raw) : [];
    } catch (e) {
        throw new Error('明确纠正必须是有效的 JSON 数组');
    }
    if (!Array.isArray(value)) {
        throw new Error('明确纠正必须是 JSON 数组');
    }
    for (const item of value) {
        if (!item || typeof item !== 'object' || Array.isArray(item)
            || typeof item.old_claim !== 'string' || typeof item.new_claim !== 'string') {
            throw new Error('每条明确纠正必须包含字符串 old_claim 和 new_claim');
        }
    }
    return value;
}

async function openExperienceCard(id) {
    try {
        const resp = await fetch(`/api/experience-cards/${id}`);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();
        const card = data.card;
        currentExperienceCardId = id;
        document.getElementById('experienceCardModalId').textContent = `#${id}`;
        document.getElementById('experienceCardTitle').value = card.title || '';
        document.getElementById('experienceCardDateStart').value = card.event_date_start || '';
        document.getElementById('experienceCardDateEnd').value = card.event_date_end || '';
        document.getElementById('experienceCardSummary').value = card.event_summary || '';
        document.getElementById('experienceCardInteraction').value = card.interaction_trace || '';
        document.getElementById('experienceCardDetails').value = listToTextarea(card.key_details);
        document.getElementById('experienceCardCorrections').value = correctionsToJson(card.explicit_corrections);
        document.getElementById('experienceCardAgreements').value = listToTextarea(card.explicit_agreements);
        document.getElementById('experienceCardThreads').value = listToTextarea(card.open_threads);
        document.getElementById('experienceCardReason').value = card.revision_reason || '';
        const sourceBox = document.getElementById('experienceCardSources');
        const messages = data.source_messages || [];
        sourceBox.innerHTML = messages.length ? messages.map(message => `
            <div style="padding:10px; border-bottom:1px solid var(--border);">
                <div style="font-size:12px; color:var(--text-muted); margin-bottom:5px;">#${message.id} · ${escapeHtml(message.role || '')} · ${escapeHtml(String(message.created_at || ''))}</div>
                <div style="white-space:pre-wrap; line-height:1.55;">${escapeHtml(message.content || '')}</div>
            </div>`).join('') : '<span style="color:var(--text-muted);">没有找到对应原始消息。</span>';
        document.getElementById('experienceCardModal').style.display = 'flex';
    } catch (e) {
        alert('读取经历草稿失败：' + e.message);
    }
}

function closeExperienceCardModal() {
    document.getElementById('experienceCardModal').style.display = 'none';
    currentExperienceCardId = null;
}

async function saveExperienceCard(reviewStatus, aiVisible) {
    if (!currentExperienceCardId) return;
    let explicitCorrections;
    try {
        explicitCorrections = parseCorrectionsJson();
    } catch (e) {
        alert('保存失败：' + e.message);
        return;
    }
    const body = {
        event_date_start: document.getElementById('experienceCardDateStart').value,
        event_date_end: document.getElementById('experienceCardDateEnd').value,
        title: document.getElementById('experienceCardTitle').value.trim(),
        event_summary: document.getElementById('experienceCardSummary').value.trim(),
        interaction_trace: document.getElementById('experienceCardInteraction').value.trim(),
        key_details: textareaToList('experienceCardDetails', 6),
        explicit_corrections: explicitCorrections,
        explicit_agreements: textareaToList('experienceCardAgreements'),
        open_threads: textareaToList('experienceCardThreads'),
        revision_reason: document.getElementById('experienceCardReason').value.trim(),
        review_status: reviewStatus,
        ai_visible: aiVisible
    };
    try {
        const resp = await fetch(`/api/experience-cards/${currentExperienceCardId}`, {
            method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        closeExperienceCardModal();
        await loadExperienceCards();
    } catch (e) {
        alert('保存失败：' + e.message);
    }
}

async function setExperienceCardStatus(id, reviewStatus, aiVisible) {
    const resp = await fetch(`/api/experience-cards/${id}`, {
        method: 'PUT', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({review_status: reviewStatus, ai_visible: aiVisible})
    });
    if (!resp.ok) {
        alert(`更新失败：HTTP ${resp.status}`);
        return;
    }
    await loadExperienceCards();
}

async function deleteExperienceCard(id) {
    if (!confirm('将这张经历草稿移入回收站吗？它不会被永久删除。')) return;
    const resp = await fetch(`/api/experience-cards/${id}`, {method: 'DELETE'});
    if (!resp.ok) alert(`删除失败：HTTP ${resp.status}`);
    await loadExperienceCards();
}

async function restoreExperienceCard(id) {
    const resp = await fetch(`/api/experience-cards/${id}/restore`, {method: 'POST'});
    if (!resp.ok) alert(`恢复失败：HTTP ${resp.status}`);
    await loadExperienceCards();
}

function renderTable(mems, startIndex) {
    startIndex = startIndex || 0;
    const tbody = document.getElementById('tbody');
    tbody.innerHTML = mems.map((m, i) => {
        const layer = m.layer || 1;
        const isInactive = m.is_active === false;
        const rowClass = isInactive ? 'inactive-row' : '';
        const titleDisplay = m.title || '';
        const mergedFrom = m.merged_from || [];
        
        // 层级下拉选择器
        const layerSelect = '<select class="layer-select" id="l_' + m.id + '" onchange="changeLayer(' + m.id + ')">' +
            '<option value="1"' + (layer === 1 ? ' selected' : '') + '>碎片</option>' +
            '<option value="2"' + (layer === 2 ? ' selected' : '') + '>事件</option>' +
            '<option value="3"' + (layer === 3 ? ' selected' : '') + '>核心</option>' +
            '</select>';
        
        // 合并来源提示
        let mergeInfo = '';
        if (mergedFrom.length > 0) {
            mergeInfo = '<div class="merge-info" onclick="showMergeSource(' + m.id + ')">' +
                ICONS.paperclip(12) + ' 由 ' + mergedFrom.length + ' 条合并</div>';
        }
        
        // 撤回按钮（只有事件记忆且有合并来源时显示）
        let revertBtn = '';
        if (layer === 2 && mergedFrom.length > 0) {
            revertBtn = '<button class="btn btn-warning btn-sm" onclick="revertMerge(' + m.id + ')">撤回</button>';
        }
        
        // 归档表示不参与 AI 检索，但仍保留并可恢复。
        let restoreBtn = '';
        let deleteBtn = '<button class="btn btn-warning btn-sm" onclick="delMem(' + m.id + ')">归档</button>';
        if (isInactive) {
            restoreBtn = '<button class="btn btn-success btn-sm" onclick="restoreMem(' + m.id + ')">恢复</button>';
            deleteBtn = '<button class="btn btn-danger btn-sm" onclick="delMem(' + m.id + ', true)">永久删除</button>';
        }
        
        return '<tr data-id="' + m.id + '" class="' + rowClass + '">' +
            '<td class="col-check"><input type="checkbox" class="mem-check" value="' + m.id + '" onchange="updateFloatingBar()"></td>' +
            '<td class="col-id">' + (startIndex + i + 1) + mergeInfo + '</td>' +
            '<td class="col-layer">' + layerSelect + '</td>' +
            '<td class="col-title"><input type="text" class="title-input" id="t_' + m.id + '" value="' + escHtml(titleDisplay) + '" placeholder="无标题"></td>' +
            '<td class="col-content"><textarea class="content-textarea" id="c_' + m.id + '">' + escHtml(m.content) + '</textarea></td>' +
            '<td class="col-importance"><input type="number" class="importance-input" id="i_' + m.id + '" value="' + m.importance + '" min="1" max="10"></td>' +
            '<td class="col-time">' + fmtTime(m.created_at) + '</td>' +
            '<td class="col-actions"><div class="row-actions">' +
                '<button class="btn btn-primary btn-sm" onclick="saveMem(' + m.id + ')">保存</button>' +
                '<button class="btn btn-secondary btn-sm" onclick="previewMemoryLineage(' + m.id + ')">来源链</button>' +
                (m.is_active ? '<button class="btn btn-secondary btn-sm" onclick="togglePinnedMemory(' + m.id + ', ' + (!m.is_pinned) + ')">' + (m.is_pinned ? '取消固定' : '固定') + '</button>' : '') +
                revertBtn +
                restoreBtn +
                deleteBtn +
            '</div></td>' +
            '</tr>';
    }).join('');
}

async function togglePinnedMemory(memoryId, pinned) {
    try {
        const response = await fetch('/api/memories/' + encodeURIComponent(memoryId) + '/pin', {
            method: 'PUT', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({pinned: !!pinned}),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'HTTP ' + response.status);
        await loadMemories();
        showManageMsg('success', pinned ? '已固定记忆 #' + memoryId : '已取消固定 #' + memoryId);
    } catch (error) {
        showManageMsg('error', '固定记忆失败：' + error.message);
    }
}

async function previewMemoryLineage(memoryId) {
    // This is a read-only preview; ancestry IDs are memories, not conversation messages.
    try {
        const response = await fetch('/api/memories/' + encodeURIComponent(memoryId) + '/lineage', {cache: 'no-store'});
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const result = await response.json();
        const ancestors = Array.isArray(result.source_memory_ids) ? result.source_memory_ids : [];
        const missing = Array.isArray(result.missing_memory_ids) ? result.missing_memory_ids : [];
        let verifiedSource = '原始对话消息：目前没有可核实的直接来源；记忆编号不能当作消息编号。';
        try {
            const sourceResp = await fetch('/api/memories/' + encodeURIComponent(memoryId) + '/sources', {cache:'no-store'});
            if (sourceResp.ok) {
                const sourceData = await sourceResp.json();
                if (sourceData.complete && Array.isArray(sourceData.source_message_ids)) {
                    verifiedSource = '已核实的原始对话消息 ID：' + sourceData.source_message_ids.join(', ') +
                        '（会话 ' + (sourceData.source_session || '未知') + '）';
                }
            }
        } catch (_) { /* Keep conservative unknown-source label. */ }
        const lines = [
            '记忆 #' + memoryId + ' 的来源链（只读）',
            '找到的记忆编号：' + (ancestors.join(', ') || '无'),
            '来源会话：' + (result.source_session || '尚无法确定'),
            '合并关系是否完整：' + (result.lineage_complete ? '是' : '否'),
            '缺失记忆编号：' + (missing.join(', ') || '无'),
            result.truncated ? '来源链超过查询限制，结果已截断。' : '',
            verifiedSource,
        ].filter(Boolean);
        alert(lines.join('\n'));
    } catch (error) {
        alert('读取记忆来源失败：' + error.message);
    }
}

function escHtml(s) {
    if (!s) return '';
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtTime(s) { return s || '-'; }

function filterAndSort() {
    const q = document.getElementById('searchBox').value.trim().toLowerCase();
    const sort = document.getElementById('sortSelect').value;
    const dateVal = document.getElementById('dateFilter').value;
    const activityEl = document.getElementById('memoryActivityFilter');
    const activity = activityEl ? activityEl.value : 'active';
    
    let mems = allMemories;
    if (currentLayer !== 'all') mems = mems.filter(m => (m.layer || 1) == currentLayer);
    if (activity === 'active') mems = mems.filter(m => m.is_active !== false);
    if (activity === 'archived') mems = mems.filter(m => m.is_active === false);
    if (q) mems = mems.filter(m => m.content.toLowerCase().includes(q) || (m.title && m.title.toLowerCase().includes(q)));
    if (dateVal) mems = mems.filter(m => m.created_at && fmtTime(m.created_at).slice(0, 10) === dateVal);
    
    mems = [...mems].sort((a, b) => {
        if (sort === 'id-desc') return b.id - a.id;
        if (sort === 'id-asc') return a.id - b.id;
        if (sort === 'imp-desc') return b.importance - a.importance || b.id - a.id;
        if (sort === 'imp-asc') return a.importance - b.importance || a.id - b.id;
        return 0;
    });
    
    // 分页
    const totalItems = mems.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / MEM_PER_PAGE));
    if (memCurrentPage > totalPages) memCurrentPage = totalPages;
    const start = (memCurrentPage - 1) * MEM_PER_PAGE;
    const pageMems = mems.slice(start, start + MEM_PER_PAGE);
    
    renderTable(pageMems, start);
    renderMemPagination(totalItems, totalPages);
    
    const activeCount = allMemories.filter(m => m.is_active !== false).length;
    const archivedCount = allMemories.filter(m => m.is_active === false).length;
    const activityLabel = activity === 'archived' ? '只看归档' : activity === 'all' ? '全部' : 'AI可见';
    const parts = [
        `${activityLabel}: ${totalItems} 条`,
        `总计 ${allMemories.length}`,
        `AI可见 ${activeCount}`,
        `归档 ${archivedCount}`,
    ];
    if (currentLayer !== 'all') parts.push('层级: ' + LAYER_NAMES[currentLayer]);
    if (dateVal) parts.push('日期: ' + dateVal);
    if (q) parts.push('搜索中');
    if (totalPages > 1) {
        parts.push(`第 ${memCurrentPage}/${totalPages} 页`);
    }
    document.getElementById('stats').textContent = parts.join('  ');
}

function renderMemPagination(totalItems, totalPages) {
    // 在表格后面渲染分页控件
    let paginationEl = document.getElementById('mem-pagination');
    if (!paginationEl) {
        const tableCard = document.querySelector('.table-card');
        if (tableCard) {
            paginationEl = document.createElement('div');
            paginationEl.id = 'mem-pagination';
            paginationEl.style.cssText = 'display: flex; justify-content: center; align-items: center; gap: 8px; padding: 16px 0;';
            tableCard.appendChild(paginationEl);
        } else {
            return;
        }
    }
    
    if (totalPages <= 1) {
        paginationEl.innerHTML = '';
        return;
    }
    
    let html = '';
    html += `<button class="btn btn-sm" onclick="goMemPage(1)" ${memCurrentPage === 1 ? 'disabled' : ''}>«</button>`;
    html += `<button class="btn btn-sm" onclick="goMemPage(${memCurrentPage - 1})" ${memCurrentPage === 1 ? 'disabled' : ''}>‹</button>`;
    
    // 显示页码（最多显示5个）
    let startPage = Math.max(1, memCurrentPage - 2);
    let endPage = Math.min(totalPages, startPage + 4);
    startPage = Math.max(1, endPage - 4);
    
    for (let p = startPage; p <= endPage; p++) {
        html += `<button class="btn btn-sm${p === memCurrentPage ? ' btn-primary' : ''}" onclick="goMemPage(${p})">${p}</button>`;
    }
    
    html += `<button class="btn btn-sm" onclick="goMemPage(${memCurrentPage + 1})" ${memCurrentPage === totalPages ? 'disabled' : ''}>›</button>`;
    html += `<button class="btn btn-sm" onclick="goMemPage(${totalPages})" ${memCurrentPage === totalPages ? 'disabled' : ''}>»</button>`;
    html += `<span style="color: var(--text-muted); font-size: 13px; margin-left: 8px;">${totalItems} 条</span>`;
    
    paginationEl.innerHTML = html;
}

function goMemPage(page) {
    memCurrentPage = page;
    filterAndSort();
    // 滚到表格顶部
    document.querySelector('.table-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function clearDateFilter() {
    document.getElementById('dateFilter').value = '';
    filterAndSort();
}

async function semanticSearch() {
    const q = document.getElementById('searchBox').value.trim();
    if (!q) { alert('请先在搜索框输入关键词'); return; }
    
    document.getElementById('stats').textContent = '语义搜索中...';
    
    try {
        const resp = await fetch('/api/memories/search?q=' + encodeURIComponent(q) + '&limit=20');
        const data = await resp.json();
        
        if (data.error) {
            document.getElementById('stats').textContent = '❌ ' + data.error;
            return;
        }
        
        const results = data.results || [];
        renderTable(results);
        
        // 隐藏分页（语义搜索结果不分页）
        const paginationEl = document.getElementById('mem-pagination');
        if (paginationEl) paginationEl.innerHTML = '';
        
        const scoreInfo = results.length > 0 
            ? results.map(r => `#${r.id}(${(r.score || 0).toFixed(3)})`).join(', ')
            : '';
        
        document.getElementById('stats').innerHTML = 
            `🔍 语义搜索 "${q}" → ${results.length} 条结果` +
            (scoreInfo ? ` [${scoreInfo}]` : '') +
            `&nbsp;&nbsp;<a href="#" onclick="exitSemanticSearch(); return false;" style="color: var(--primary);">← 返回全部</a>`;
    } catch(e) {
        document.getElementById('stats').textContent = '❌ 搜索失败: ' + e.message;
    }
}

function exitSemanticSearch() {
    document.getElementById('searchBox').value = '';
    memCurrentPage = 1;
    filterAndSort();
}

async function changeLayer(id) {
    const layerEl = document.getElementById('l_' + id);
    const newLayer = parseInt(layerEl.value);
    
    try {
        const resp = await fetch('/api/memories/' + id, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({layer: newLayer})
        });
        const data = await resp.json();
        if (data.error) {
            showManageMsg('error', '❌ ' + data.error);
            loadMemories();
        } else {
            showManageMsg('success', '✅ #' + id + ' 层级已改为 ' + LAYER_NAMES[newLayer]);
            const mem = allMemories.find(m => m.id === id);
            if (mem) mem.layer = newLayer;
            loadMemories();
        }
    } catch(e) {
        showManageMsg('error', '❌ ' + e.message);
    }
}

async function saveMem(id) {
    const content = document.getElementById('c_' + id).value;
    const importance = parseInt(document.getElementById('i_' + id).value);
    const titleEl = document.getElementById('t_' + id);
    const layerEl = document.getElementById('l_' + id);
    const title = titleEl ? titleEl.value : null;
    const layer = layerEl ? parseInt(layerEl.value) : null;
    
    try {
        const resp = await fetch('/api/memories/' + id, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({content, importance, title, layer})
        });
        const data = await resp.json();
        if (data.error) {
            showManageMsg('error', '❌ ' + data.error);
        } else {
            showManageMsg('success', '✅ 已保存 #' + id);
            loadMemories();
        }
    } catch(e) {
        showManageMsg('error', '❌ ' + e.message);
    }
}

async function delMem(id, hard = false) {
    const confirmMsg = hard 
        ? '确定永久删除 #' + id + '？此操作不可撤销！'
        : '确定归档 #' + id + '？\n\n归档后这条记忆不会参与 AI 检索，但仍可在“只看归档”中恢复。';
    if (!confirm(confirmMsg)) return;
    if (hard && !confirm('二次确认：真的永久删除 #' + id + ' 吗？删除后无法恢复。')) return;
    try {
        const soft = !hard;
        const resp = await fetch('/api/memories/' + id + '?soft=' + soft, { method: 'DELETE' });
        const data = await resp.json();
        if (data.error) {
            showManageMsg('error', '❌ ' + data.error);
        } else {
            const action = hard ? '永久删除' : '已归档';
            showManageMsg('success', '✅ ' + action + ' #' + id);
            loadMemories();
        }
    } catch(e) {
        showManageMsg('error', '❌ ' + e.message);
    }
}

async function restoreMem(id) {
    try {
        const resp = await fetch('/api/memories/' + id + '/restore', { method: 'POST' });
        const data = await resp.json();
        if (data.error) {
            showManageMsg('error', '❌ ' + data.error);
        } else {
            showManageMsg('success', '✅ 已恢复 #' + id);
            loadMemories();
        }
    } catch(e) {
        showManageMsg('error', '❌ ' + e.message);
    }
}

async function batchSave() {
    const checked = [...document.querySelectorAll('.mem-check:checked')].map(c => parseInt(c.value));
    if (checked.length === 0) { showManageMsg('error', '请先勾选要保存的记忆'); return; }
    
    const updates = [];
    checked.forEach(id => {
        const cEl = document.getElementById('c_' + id);
        const iEl = document.getElementById('i_' + id);
        const tEl = document.getElementById('t_' + id);
        const lEl = document.getElementById('l_' + id);
        if (cEl && iEl) {
            updates.push({
                id,
                content: cEl.value,
                importance: parseInt(iEl.value),
                title: tEl ? tEl.value : null,
                layer: lEl ? parseInt(lEl.value) : null
            });
        }
    });
    
    if (!confirm('确定保存选中的 ' + updates.length + ' 条记忆的修改？')) return;
    try {
        const resp = await fetch('/api/memories/batch-update', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({updates: updates})
        });
        const data = await resp.json();
        if (data.error) {
            showManageMsg('error', '❌ ' + data.error);
        } else {
            showManageMsg('success', '✅ 已保存 ' + data.updated + ' 条');
            clearSelection();
            loadMemories();
        }
    } catch(e) {
        showManageMsg('error', '❌ ' + e.message);
    }
}

async function batchDelete() {
    const checked = [...document.querySelectorAll('.mem-check:checked')].map(c => parseInt(c.value));
    if (checked.length === 0) { showManageMsg('error', '请先勾选要归档的记忆'); return; }
    if (!confirm('确定归档选中的 ' + checked.length + ' 条记忆？\n\n归档后这些记忆不会参与 AI 检索，但仍可在“只看归档”中恢复。')) return;
    try {
        let archived = 0;
        for (const id of checked) {
            const resp = await fetch('/api/memories/' + id + '?soft=true', { method: 'DELETE' });
            const data = await resp.json();
            if (data.error) {
                showManageMsg('error', '❌ 归档 #' + id + ' 失败: ' + data.error);
                return;
            }
            archived += 1;
        }
        showManageMsg('success', '✅ 已归档 ' + archived + ' 条');
        clearSelection();
        loadMemories();
    } catch(e) {
        showManageMsg('error', '❌ ' + e.message);
    }
}

function toggleAll() {
    const val = event.target.checked;
    document.querySelectorAll('.mem-check').forEach(c => c.checked = val);
    document.getElementById('selectAll').checked = val;
    document.getElementById('selectAllHead').checked = val;
    updateFloatingBar();
}

// 监听勾选变化，更新浮动操作栏
function updateFloatingBar() {
    const checked = document.querySelectorAll('.mem-check:checked').length;
    const floatingBar = document.getElementById('floatingBar');
    const countEl = document.getElementById('selectedCount');
    
    if (checked > 0) {
        countEl.textContent = checked;
        floatingBar.style.display = 'flex';
    } else {
        floatingBar.style.display = 'none';
    }
}

function clearSelection() {
    document.querySelectorAll('.mem-check').forEach(c => c.checked = false);
    document.getElementById('selectAll').checked = false;
    document.getElementById('selectAllHead').checked = false;
    updateFloatingBar();
}

function showManageMsg(type, text) {
    const container = document.getElementById('manage-msg');
    container.innerHTML = '<div class="msg msg-' + type + '">' + text + '</div>';
    setTimeout(() => {
        container.innerHTML = '';
    }, 4000);
}

// ============================================
// 查看合并来源
// ============================================
async function showMergeSource(id) {
    const mem = allMemories.find(m => m.id === id);
    if (!mem || !mem.merged_from || mem.merged_from.length === 0) {
        showManageMsg('error', '没有合并来源信息');
        return;
    }
    
    try {
        const resp = await fetch('/api/memories?active_only=false');
        const data = await resp.json();
        const allMems = data.memories || [];
        
        const sources = mem.merged_from.map(srcId => {
            const srcMem = allMems.find(m => m.id === srcId);
            return srcMem ? { id: srcId, content: srcMem.content } : { id: srcId, content: '(已删除)' };
        });
        
        let html = '<h3>合并来源 - 事件 #' + id + '</h3>';
        html += '<p style="color:var(--text-light);margin-bottom:16px;">以下 ' + sources.length + ' 条碎片被合并成了这条事件记忆：</p>';
        sources.forEach((src, i) => {
            html += '<div class="source-item"><b>#' + src.id + '</b><br>' + escHtml(src.content) + '</div>';
        });
        html += '<div class="modal-actions"><button class="btn btn-secondary" onclick="closeMergeSourceModal()">关闭</button></div>';
        
        document.getElementById('mergeSourceContent').innerHTML = html;
        document.getElementById('mergeSourceModal').style.display = 'flex';
    } catch(e) {
        showManageMsg('error', '❌ ' + e.message);
    }
}

function closeMergeSourceModal() {
    document.getElementById('mergeSourceModal').style.display = 'none';
}

// ============================================
// 撤回合并
// ============================================
async function revertMerge(id) {
    const mem = allMemories.find(m => m.id === id);
    if (!mem || !mem.merged_from || mem.merged_from.length === 0) {
        showManageMsg('error', '没有合并来源，无法撤回');
        return;
    }
    
    if (!confirm('确定撤回合并？\n\n将恢复 ' + mem.merged_from.length + ' 条原始碎片，并删除当前事件记忆 #' + id)) {
        return;
    }
    
    try {
        const resp = await fetch('/api/memories/' + id + '/revert-merge', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'}
        });
        const data = await resp.json();
        if (data.error) {
            showManageMsg('error', '❌ ' + data.error);
        } else {
            showManageMsg('success', '✅ 已撤回合并，恢复了 ' + data.restored + ' 条碎片');
            loadMemories();
        }
    } catch(e) {
        showManageMsg('error', '❌ ' + e.message);
    }
}

// ============================================
// 合并弹窗
// ============================================
function openMergeModal() {
    const checked = [...document.querySelectorAll('.mem-check:checked')].map(c => parseInt(c.value));
    if (checked.length < 2) {
        showManageMsg('error', '请至少选择 2 条记忆进行合并');
        return;
    }
    
    const selectedContents = checked.map(id => {
        const mem = allMemories.find(m => m.id === id);
        return mem ? mem.content : '';
    }).join('\n\n---\n\n');
    
    document.getElementById('mergeCount').textContent = checked.length;
    document.getElementById('mergeContent').value = selectedContents;
    document.getElementById('mergeContent').placeholder = '请编辑合并后的完整描述...';
    document.getElementById('mergeTitle').value = '';
    document.getElementById('mergeImportance').value = '5';
    document.getElementById('mergeLayer').value = '2';
    document.getElementById('mergeModal').style.display = 'flex';
}

function closeMergeModal() {
    document.getElementById('mergeModal').style.display = 'none';
}

async function doMerge() {
    const checked = [...document.querySelectorAll('.mem-check:checked')].map(c => parseInt(c.value));
    const title = document.getElementById('mergeTitle').value.trim();
    const content = document.getElementById('mergeContent').value.trim();
    const importance = parseInt(document.getElementById('mergeImportance').value);
    const layer = parseInt(document.getElementById('mergeLayer').value);
    
    if (!content) { showManageMsg('error', '请输入合并后的内容'); return; }
    try {
        const resp = await fetch('/api/memories/merge', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ ids: checked, title, content, importance, layer })
        });
        const data = await resp.json();
        if (data.error) {
            showManageMsg('error', '❌ ' + data.error);
        } else {
            showManageMsg('success', '✅ 已合并 ' + data.merged + ' 条为新记忆 #' + data.new_id);
            closeMergeModal();
            clearSelection();
            loadMemories();
        }
    } catch(e) {
        showManageMsg('error', '❌ ' + e.message);
    }
}

// ============================================
// 整理弹窗
// ============================================
function openConsolidateModal() {
    document.getElementById('consolidateModal').style.display = 'flex';
}

function closeConsolidateModal() {
    document.getElementById('consolidateModal').style.display = 'none';
}

function formatDateInputLocal(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function setConsolidateRange(range) {
    const startEl = document.getElementById('consolidateDateStart');
    const endEl = document.getElementById('consolidateDateEnd');
    const today = new Date();
    const start = new Date(today);
    const end = new Date(today);

    if (range === 'today') {
        // start/end already point at today.
    } else if (range === 'yesterday') {
        start.setDate(today.getDate() - 1);
        end.setDate(today.getDate() - 1);
    } else if (range === 'last7') {
        start.setDate(today.getDate() - 6);
    } else if (range === 'all_fragments') {
        const fragments = allMemories
            .filter(m => (m.layer || 1) === 1 && m.is_active !== false && m.created_at)
            .map(m => fmtTime(m.created_at).slice(0, 10))
            .filter(Boolean)
            .sort();
        if (fragments.length === 0) {
            showManageMsg('info', '当前没有可整理的未归档碎片');
            return;
        }
        startEl.value = fragments[0];
        endEl.value = fragments[fragments.length - 1];
        return;
    }

    startEl.value = formatDateInputLocal(start);
    endEl.value = formatDateInputLocal(end);
}

async function doConsolidate() {
    const startDate = document.getElementById('consolidateDateStart').value;
    const endDate = document.getElementById('consolidateDateEnd').value;
    
    if (!startDate || !endDate) { 
        showManageMsg('error', '请选择开始和结束日期'); 
        return; 
    }
    if (startDate > endDate) {
        showManageMsg('error', '开始日期不能晚于结束日期');
        return;
    }
    
    showManageMsg('info', '正在提交整理任务...');
    closeConsolidateModal();
    try {
        const resp = await fetch('/api/memories/consolidate', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({start_date: startDate, end_date: endDate})
        });
        const data = await resp.json();
        if (data.error) {
            showManageMsg('error', '❌ ' + data.error);
            return;
        }
        if (data.status === 'already_running') {
            showManageMsg('info', '⏳ 整理任务正在运行中...');
        } else {
            showManageMsg('info', '⏳ 整理任务已启动，后台处理中...');
        }
        // 轮询状态
        const pollInterval = setInterval(async () => {
            try {
                const statusResp = await fetch('/api/memories/consolidate/status');
                const status = await statusResp.json();
                if (status.running) {
                    showManageMsg('info', '⏳ 整理进行中（' + (status.started_at || '') + '）...');
                } else {
                    clearInterval(pollInterval);
                    if (status.error) {
                        showManageMsg('error', '❌ 整理失败: ' + status.error);
                    } else if (status.result) {
                        const r = status.result;
                        if (r.status === 'no_fragments') {
                            showManageMsg('info', '📝 该时间段没有需要整理的碎片记忆');
                        } else if (r.status === 'ok') {
                            showManageMsg('success', '✅ 整理完成！处理了 ' + r.fragments_processed + ' 条碎片，生成了 ' + r.events_created + ' 条事件记忆');
                            loadMemories();
                        } else if (r.status === 'error') {
                            showManageMsg('error', '❌ ' + (r.error || '未知错误'));
                        }
                    }
                }
            } catch(e) {
                clearInterval(pollInterval);
                showManageMsg('error', '❌ 状态查询失败: ' + e.message);
            }
        }, 3000);
    } catch(e) {
        showManageMsg('error', '❌ ' + e.message);
    }
}

// ============================================
// 清理归档碎片
// ============================================
async function cleanupOldFragments() {
    if (!confirm('确定清理30天前的归档碎片？此操作不可撤销。')) return;
    
    showManageMsg('info', '正在清理...');
    try {
        const resp = await fetch('/api/memories/cleanup-fragments', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({days: 30})
        });
        const data = await resp.json();
        if (data.error) {
            showManageMsg('error', '❌ ' + data.error);
        } else {
            showManageMsg('success', '✅ 已清理 ' + data.deleted + ' 条归档碎片');
            loadMemories();
        }
    } catch(e) {
        showManageMsg('error', '❌ ' + e.message);
    }
}

// ============================================
// 导入功能
// ============================================
async function doTextImport() {
    const file = document.getElementById('txtFile').files[0];
    const text = document.getElementById('txtInput').value.trim();
    const skip = document.getElementById('skipScore').checked;
    
    let content = '';
    if (file) {
        content = await file.text();
    } else if (text) {
        content = text;
    } else {
        showImportResult('error', '请先上传文件或输入文本');
        return;
    }
    
    const lines = content.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length === 0) {
        showImportResult('error', '没有找到有效的记忆条目');
        return;
    }
    
    showImportResult('info', skip 
        ? '正在导入 ' + lines.length + ' 条记忆...' 
        : '正在为 ' + lines.length + ' 条记忆自动评分，请稍候...');
    
    try {
        const resp = await fetch('/import/text', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({lines: lines, skip_scoring: skip})
        });
        const data = await resp.json();
        if (data.error) {
            showImportResult('error', '❌ ' + data.error);
        } else {
            showImportResult('success', '✅ 导入完成！新增 ' + data.imported + ' 条，跳过 ' + data.skipped + ' 条（已存在），总计 ' + data.total + ' 条');
            // 刷新记忆列表
            loadMemories();
        }
    } catch(e) {
        showImportResult('error', '❌ 请求失败：' + e.message);
    }
}

async function saveHistoricalSummary() {
    const content = document.getElementById('historicalSummaryContent')?.value.trim() || '';
    const periodLabel = document.getElementById('historicalSummaryPeriod')?.value.trim() || '';
    const status = document.getElementById('historicalSummaryStatus');
    if (!content) {
        if (status) status.textContent = '请先粘贴旧摘要正文。';
        return;
    }
    if (status) status.textContent = '正在保存...';
    try {
        const resp = await fetch('/api/historical-summaries', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                period_label: periodLabel,
                content,
                source: 'manual_backup'
            })
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.detail || data.error || ('HTTP ' + resp.status));
        if (status) status.textContent = '已保存到历史摘要。它不会默认注入聊天。';
        document.getElementById('historicalSummaryContent').value = '';
        document.getElementById('historicalSummaryPeriod').value = '';
        await loadHistoricalSummaries();
    } catch (e) {
        if (status) status.textContent = '保存失败：' + e.message;
    }
}

let historicalSummaryManageMode = false;
let historicalSummaryItems = [];

function toggleHistoricalSummaryManage(forceValue = null) {
    historicalSummaryManageMode = forceValue === null ? !historicalSummaryManageMode : Boolean(forceValue);
    const btn = document.getElementById('historicalSummaryManageBtn');
    const actions = document.getElementById('historicalSummaryBulkActions');
    if (btn) btn.textContent = historicalSummaryManageMode ? '退出管理' : '管理归档';
    if (actions) actions.style.display = historicalSummaryManageMode ? 'flex' : 'none';
    renderHistoricalSummaries();
}

function updateHistoricalSummarySelection() {
    const checked = [...document.querySelectorAll('.historical-summary-checkbox:checked')];
    const count = document.getElementById('historicalSummarySelectedCount');
    const del = document.getElementById('historicalSummaryDeleteSelectedBtn');
    if (count) count.textContent = '已选择 ' + checked.length + ' 份';
    if (del) del.disabled = checked.length === 0;
}

function renderHistoricalSummaries() {
    const list = document.getElementById('historicalSummaryList');
    if (!list) return;
    if (!historicalSummaryItems.length) {
        list.innerHTML = '<div style="color:var(--text-muted);">暂无历史摘要。</div>';
        updateHistoricalSummarySelection();
        return;
    }

    list.innerHTML = historicalSummaryItems.map(item => {
        const label = escapeHtml(item.period_label || '未填写时间标签');
        const full = escapeHtml(item.content || '');
        const id = Number(item.id);
        const checkbox = historicalSummaryManageMode
            ? `<label style="display:flex; align-items:center; gap:7px; margin-right:4px;" onclick="event.stopPropagation();">
                    <input class="historical-summary-checkbox" type="checkbox" value="${id}" onchange="updateHistoricalSummarySelection()">
                    <span style="font-size:12px; color:var(--text-muted);">选择</span>
               </label>`
            : '';
        return `
            <details class="card" style="padding:12px; margin-bottom:10px; border:1px solid var(--border-color);">
                <summary style="cursor:pointer; display:flex; justify-content:space-between; align-items:center; gap:12px;">
                    <span style="display:flex; align-items:center; gap:8px; min-width:0;">${checkbox}<strong style="word-break:break-word;">${label}</strong></span>
                    <span style="color:var(--text-muted); font-size:12px; white-space:nowrap;">#${id} · ${Number((item.content || '').length)} 字</span>
                </summary>
                <div style="white-space:pre-wrap; line-height:1.7; margin-top:12px; max-height:65vh; overflow:auto; padding-right:4px;">${full}</div>
            </details>`;
    }).join('');
    updateHistoricalSummarySelection();
}

async function loadHistoricalSummaries() {
    const list = document.getElementById('historicalSummaryList');
    const status = document.getElementById('historicalSummaryStatus');
    if (!list) return;
    list.innerHTML = '<div style="color:var(--text-muted);">正在读取历史摘要...</div>';
    try {
        const resp = await fetch('/api/historical-summaries?limit=100');
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.detail || data.error || ('HTTP ' + resp.status));
        historicalSummaryItems = Array.isArray(data.items) ? data.items : [];
        if (status) status.textContent = historicalSummaryItems.length
            ? '共 ' + historicalSummaryItems.length + ' 份历史摘要；默认不参与聊天注入。点击任意一份可查看全文。'
            : '目前还没有历史摘要。';
        renderHistoricalSummaries();
    } catch (e) {
        historicalSummaryItems = [];
        list.innerHTML = '';
        if (status) status.textContent = '读取失败：' + e.message;
    }
}

async function deleteSelectedHistoricalSummaries() {
    const ids = [...document.querySelectorAll('.historical-summary-checkbox:checked')]
        .map(el => Number(el.value))
        .filter(Number.isFinite);
    if (!ids.length) return;
    if (!confirm('确定永久删除选中的 ' + ids.length + ' 份历史摘要吗？\n\n删除后无法恢复。')) return;

    const status = document.getElementById('historicalSummaryStatus');
    const btn = document.getElementById('historicalSummaryDeleteSelectedBtn');
    if (btn) btn.disabled = true;
    try {
        for (const id of ids) {
            const resp = await fetch('/api/historical-summaries/' + id, {method: 'DELETE'});
            const data = await resp.json();
            if (!resp.ok) throw new Error('删除 #' + id + ' 失败：' + (data.detail || data.error || ('HTTP ' + resp.status)));
        }
        if (status) status.textContent = '已删除选中的 ' + ids.length + ' 份历史摘要。';
        historicalSummaryManageMode = false;
        const manageBtn = document.getElementById('historicalSummaryManageBtn');
        const actions = document.getElementById('historicalSummaryBulkActions');
        if (manageBtn) manageBtn.textContent = '管理归档';
        if (actions) actions.style.display = 'none';
        await loadHistoricalSummaries();
    } catch (e) {
        if (status) status.textContent = '删除失败：' + e.message;
        updateHistoricalSummarySelection();
    }
}

async function previewJson() {
    const file = document.getElementById('jsonFile').files[0];
    const text = document.getElementById('jsonInput').value.trim();
    const preview = document.getElementById('jsonPreview');
    
    let jsonStr = '';
    if (file) {
        jsonStr = await file.text();
    } else if (text) {
        jsonStr = text;
    } else {
        showImportResult('error', '请先上传文件或粘贴 JSON');
        return;
    }
    
    try {
        const parsed = JSON.parse(jsonStr);
        const mems = parsed.memories || [];
        if (mems.length === 0) {
            showImportResult('error', '❌ 没有找到 memories 字段，请确认这是从导出功能导出的文件');
            preview.innerHTML = '';
            return;
        }
        
        pendingJsonData = parsed;
        let html = '<p><b>预览：共 ' + mems.length + ' 条记忆</b></p>';
        const show = mems.slice(0, 10);
        show.forEach(m => {
            html += '<div class="preview-item">权重 ' + (m.importance || '?') + ' | ' + (m.content || '').substring(0, 80) + '</div>';
        });
        if (mems.length > 10) {
            html += '<div class="preview-item" style="color:#999;">...还有 ' + (mems.length - 10) + ' 条</div>';
        }
        html += '<br><button class="btn btn-primary" onclick="confirmJsonImport()">确认导入</button>';
        preview.innerHTML = html;
        clearImportResult();
    } catch(e) {
        showImportResult('error', '❌ JSON 格式错误：' + e.message);
        preview.innerHTML = '';
    }
}

async function confirmJsonImport() {
    if (!pendingJsonData) {
        showImportResult('error', '请先预览');
        return;
    }
    
    showImportResult('info', '导入中...');
    
    try {
        const resp = await fetch('/import/memories', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(pendingJsonData)
        });
        const data = await resp.json();
        if (data.error) {
            showImportResult('error', '❌ ' + data.error);
        } else {
            showImportResult('success', '✅ 导入完成！新增 ' + data.imported + ' 条，跳过 ' + data.skipped + ' 条（已存在），总计 ' + data.total + ' 条');
            loadMemories();
        }
        document.getElementById('jsonPreview').innerHTML = '';
        pendingJsonData = null;
    } catch(e) {
        showImportResult('error', '❌ 请求失败：' + e.message);
    }
}

function showImportResult(type, text) {
    const container = document.getElementById('import-result');
    container.innerHTML = '<div class="msg msg-' + type + '">' + text + '</div>';
}

function clearImportResult() {
    document.getElementById('import-result').innerHTML = '';
    document.getElementById('jsonPreview').innerHTML = '';
}

// ============================================
// 导出功能
// ============================================
async function loadExportStats() {
    const el = document.getElementById('export-stats');
    try {
        const resp = await fetch('/api/memories');
        const data = await resp.json();
        const count = (data.memories || []).length;
        el.textContent = '当前共有 ' + count + ' 条记忆';
    } catch(e) {
        el.textContent = '无法加载统计';
    }
}

async function doExport() {
    try {
        const resp = await fetch('/export/memories');
        const data = await resp.json();
        if (data.error) { alert("导出失败: " + data.error); return; }
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const now = new Date();
        const ts = now.getFullYear() +
            String(now.getMonth()+1).padStart(2,"0") +
            String(now.getDate()).padStart(2,"0") + "_" +
            String(now.getHours()).padStart(2,"0") +
            String(now.getMinutes()).padStart(2,"0") +
            String(now.getSeconds()).padStart(2,"0");
        a.href = url;
        a.download = "memories_export_" + ts + ".json";
        a.click();
        URL.revokeObjectURL(url);
    } catch(e) { alert("导出失败: " + e.message); }
}


// ============================================
// 对话记录功能
// ============================================
let convCurrentPage = 1;
let currentViewingSessionId = null;   // 当前打开的对话ID，供插入消息使用；
let convIsSearchMode = false;
let convSearchQuery = '';

async function loadConvStats() {
    const el = document.getElementById('conv-export-stats');
    try {
        const resp = await fetch('/api/conversations?page=1&per_page=1');
        const data = await resp.json();
        el.textContent = '当前共有 ' + (data.total || 0) + ' 个对话';
    } catch(e) {
        el.textContent = '无法加载统计';
    }
}

async function exportConversations() {
    try {
        const resp = await fetch("/api/conversations/export");
        const data = await resp.json();
        if (data.error) { alert("导出失败: " + data.error); return; }
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const now = new Date();
        const ts = now.getFullYear() +
            String(now.getMonth()+1).padStart(2,"0") +
            String(now.getDate()).padStart(2,"0") + "_" +
            String(now.getHours()).padStart(2,"0") +
            String(now.getMinutes()).padStart(2,"0") +
            String(now.getSeconds()).padStart(2,"0");
        a.href = url;
        a.download = "conversations_backup_" + ts + ".json";
        a.click();
        URL.revokeObjectURL(url);
    } catch(e) { alert("导出失败: " + e.message); }
}

async function doConvExport() { await exportConversations(); }

async function doConvImport() {
    const file = document.getElementById('convJsonFile').files[0];
    const text = document.getElementById('convJsonInput').value.trim();
    const resultEl = document.getElementById('conv-import-result');
    
    let jsonStr = '';
    if (file) { jsonStr = await file.text(); }
    else if (text) { jsonStr = text; }
    else { resultEl.innerHTML = '<div class="msg msg-error">请先上传文件或粘贴 JSON</div>'; return; }
    
    let records;
    try {
        records = JSON.parse(jsonStr);
        if (!Array.isArray(records)) records = records.records || records;
        if (!Array.isArray(records) || records.length === 0) {
            resultEl.innerHTML = '<div class="msg msg-error">❌ 没有找到有效的对话记录</div>';
            return;
        }
    } catch(e) {
        resultEl.innerHTML = '<div class="msg msg-error">❌ JSON 格式错误：' + e.message + '</div>';
        return;
    }
    
    if (!confirm('确定导入 ' + records.length + ' 条对话记录？')) return;
    
    // 分批导入（每批300条，避免超时）
    const BATCH_SIZE = 300;
    const totalBatches = Math.ceil(records.length / BATCH_SIZE);
    let totalImported = 0;
    let totalSkipped = 0;
    let failedBatches = 0;
    
    for (let i = 0; i < totalBatches; i++) {
        const batch = records.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
        const progress = Math.round(((i + 1) / totalBatches) * 100);
        resultEl.innerHTML = `<div class="msg msg-info">导入中... 第 ${i + 1}/${totalBatches} 批（${progress}%）已导入 ${totalImported} 条</div>`;
        
        try {
            const resp = await fetch('/api/conversations/import', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(batch)
            });
            const data = await resp.json();
            if (data.error) {
                failedBatches++;
                console.error(`批次 ${i + 1} 导入失败:`, data.error);
            } else {
                totalImported += (data.imported || 0);
                totalSkipped += (data.skipped || 0);
            }
        } catch(e) {
            failedBatches++;
            console.error(`批次 ${i + 1} 请求失败:`, e);
        }
    }
    
    let msg = `✅ 导入完成！新增 ${totalImported} 条`;
    if (totalSkipped) msg += `，跳过 ${totalSkipped} 条（已存在）`;
    if (failedBatches) msg += `，${failedBatches} 批失败`;
    resultEl.innerHTML = `<div class="msg msg-success">${msg}</div>`;
    
    loadConvStats();
    loadConversationList(1);
    document.getElementById('convJsonFile').value = '';
    document.getElementById('convJsonInput').value = '';
}

// 加载对话列表（分页）
async function loadConversationList(page = 1) {
    convCurrentPage = page;
    convIsSearchMode = false;
    convSearchQuery = '';
    document.getElementById('conv-search-input').value = '';
    document.getElementById('conv-search-status').textContent = '';
    document.getElementById('conv-list-title').textContent = '对话列表';
    
    const container = document.getElementById('conv-list-container');
    container.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 20px 0;">加载中...</div>';
    
    try {
        const resp = await fetch('/api/conversations?page=' + page + '&per_page=20');
        const data = await resp.json();
        if (data.error) {
            container.innerHTML = '<div style="color: var(--error); padding: 20px 0;">加载失败: ' + data.error + '</div>';
            return;
        }
        renderConvList(data.conversations);
        renderConvPagination(data.page, data.total_pages, data.total);
        document.getElementById('conv-list-count').textContent = `共 ${data.total} 个对话`;
    } catch(e) {
        container.innerHTML = '<div style="color: var(--error); padding: 20px 0;">请求失败: ' + e.message + '</div>';
    }
}

// 搜索对话
async function searchConversations() {
    const query = document.getElementById('conv-search-input').value.trim();
    if (!query) { loadConversationList(1); return; }
    
    convIsSearchMode = true;
    convSearchQuery = query;
    
    const container = document.getElementById('conv-list-container');
    const statusEl = document.getElementById('conv-search-status');
    container.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 20px 0;">搜索中...</div>';
    
    try {
        const resp = await fetch('/api/chat/search?q=' + encodeURIComponent(query) + '&limit=20&offset=0');
        if (resp.status === 404) { statusEl.textContent = '搜索功能暂未启用'; container.innerHTML = ''; return; }
        const data = await resp.json();
        if (data.error) {
            container.innerHTML = '<div style="color: var(--error); padding: 20px 0;">' + data.error + '</div>';
            return;
        }
        statusEl.textContent = `搜索"${query}"找到 ${data.total} 个对话`;
        document.getElementById('conv-list-title').textContent = '搜索结果';
        document.getElementById('conv-list-count').textContent = `${data.total} 个结果`;
        renderConvList(data.results, true);
        // 搜索结果的简易分页
        document.getElementById('conv-pagination').innerHTML = data.total > 20 
            ? `<span style="color: var(--text-muted); font-size: 13px;">显示前 20 条结果，共 ${data.total} 条</span>` 
            : '';
    } catch(e) {
        container.innerHTML = '<div style="color: var(--error); padding: 20px 0;">搜索失败: ' + e.message + '</div>';
    }
}

function clearConvSearch() {
    document.getElementById('conv-search-input').value = '';
    document.getElementById('conv-search-status').textContent = '';
    loadConversationList(1);
}

// 渲染对话列表
function renderConvList(conversations, isSearch = false) {
    const container = document.getElementById('conv-list-container');
    
    if (!conversations || conversations.length === 0) {
        container.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 40px 0;">暂无对话记录</div>';
        return;
    }
    
    // 多选控制栏
    let html = `<div id="conv-batch-bar" style="display: flex; gap: 8px; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--border); margin-bottom: 4px;">
        <label style="display: flex; align-items: center; gap: 4px; cursor: pointer; font-size: 13px;">
            <input type="checkbox" id="conv-select-all" onchange="toggleConvSelectAll(this.checked)"> 全选
        </label>
        <button class="btn btn-sm" onclick="batchDeleteConversations()" id="conv-batch-delete-btn" style="display: none; font-size: 12px;">${ICONS.trash(13)} 删除对话</button>
        <button class="btn btn-sm" onclick="batchMergeSessions()" id="conv-batch-merge-btn" style="display: none; font-size: 12px;">${ICONS.gitMerge(13)} 合并到...</button>
        <span id="conv-selected-count" style="color: var(--text-muted); font-size: 12px; display: none;"></span>
    </div>`;
    
    for (const conv of conversations) {
        const sid = conv.session_id || conv.id;
        const title = escapeHtml(sid);
        const preview = escapeHtml(conv.title || conv.preview || '');
        const msgCount = conv.message_count || '';
        const totalTokens = conv.total_tokens || 0;
        const tokenStr = totalTokens > 0 ? (totalTokens >= 1000000 ? (totalTokens / 1000000).toFixed(1) + 'M' : totalTokens >= 1000 ? (totalTokens / 1000).toFixed(1) + 'K' : totalTokens) : '';
        const lastTime = conv.last_time || conv.updated_at || '';
        const timeStr = lastTime ? formatConvTime(lastTime) : '';
        
        html += `
        <div class="conv-item" style="display: flex; align-items: flex-start; padding: 12px; border-bottom: 1px solid var(--border); transition: background 0.15s;"
             onmouseover="this.style.background='var(--bg-hover, rgba(0,0,0,0.03))'" 
             onmouseout="this.style.background=''">
            <input type="checkbox" class="conv-checkbox" value="${escapeHtml(sid)}" 
                   onchange="updateConvSelectionCount()" 
                   style="margin-right: 10px; margin-top: 4px; cursor: pointer; flex-shrink: 0;">
            <div style="flex: 1; min-width: 0; cursor: pointer;" onclick="openConvDetail('${escapeHtml(sid)}')">
                <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                    <div style="flex: 1; min-width: 0;">
                        <div style="font-weight: 500; margin-bottom: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${title}</div>
                        <div style="color: var(--text-muted); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${preview}</div>
                    </div>
                    <div style="text-align: right; flex-shrink: 0; margin-left: 12px;">
                        <div style="color: var(--text-muted); font-size: 12px;">${timeStr}</div>
                        ${msgCount ? `<div style="color: var(--text-muted); font-size: 12px; margin-top: 2px;">${msgCount} 条</div>` : ''}
                        ${tokenStr ? `<div style="color: var(--text-muted); font-size: 11px; margin-top: 2px;">${tokenStr}</div>` : ''}
                    </div>
                </div>
            </div>
        </div>`;
    }
    
    container.innerHTML = html;
}

// 渲染分页
function renderConvPagination(currentPage, totalPages, total) {
    const container = document.getElementById('conv-pagination');
    if (totalPages <= 1) { container.innerHTML = ''; return; }
    
    let html = '';
    html += `<button class="btn btn-sm" onclick="loadConversationList(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''}>上一页</button>`;
    
    // 页码按钮（最多显示5个）
    let startPage = Math.max(1, currentPage - 2);
    let endPage = Math.min(totalPages, startPage + 4);
    if (endPage - startPage < 4) startPage = Math.max(1, endPage - 4);
    
    for (let i = startPage; i <= endPage; i++) {
        html += `<button class="btn btn-sm${i === currentPage ? ' btn-primary' : ''}" onclick="loadConversationList(${i})">${i}</button>`;
    }
    
    html += `<button class="btn btn-sm" onclick="loadConversationList(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''}>下一页</button>`;
    html += `<span style="color: var(--text-muted); font-size: 12px; margin-left: 8px;">${currentPage}/${totalPages}</span>`;
    
    container.innerHTML = html;
}

// 打开对话详情
let convDetailSessionId = '';
let convDetailLoadedCount = 0;

async function openConvDetail(sessionId) {
    const panel = document.getElementById('conv-detail-panel');
    const titleEl = document.getElementById('conv-detail-title');
    const messagesEl = document.getElementById('conv-detail-messages');
    
    convDetailSessionId = sessionId;
    currentViewingSessionId = sessionId;
    convDetailLoadedCount = 0;
    panel.style.display = 'block';
    titleEl.textContent = '加载中...';
    messagesEl.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 20px 0;">加载中...</div>';
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    
    await loadConvMessages(sessionId, false);
}

async function loadConvMessages(sessionId, append = false) {
    const titleEl = document.getElementById('conv-detail-title');
    const messagesEl = document.getElementById('conv-detail-messages');
    const offset = append ? convDetailLoadedCount : 0;
    
    try {
        const resp = await fetch(`/api/conversations/${encodeURIComponent(sessionId)}/messages?limit=50&offset=${offset}`);
        const data = await resp.json();
        
        if (data.error) {
            messagesEl.innerHTML = '<div style="color: var(--error);">' + data.error + '</div>';
            return;
        }
        
        const messages = data.messages || [];
        const total = data.total || messages.length;
        
        if (!append) {
            convDetailLoadedCount = 0;
        }
        convDetailLoadedCount += messages.length;
        
        titleEl.textContent = `对话详情（${convDetailLoadedCount} / ${total} 条消息）`;
        
        // 渲染消息
        let html = '';
        // 读取自定义角色显示名称（从设置缓存或直接读取 DOM）
        const userDisplay = document.getElementById('set-role_display_user')?.value || '👤 用户';
        const assistantDisplay = document.getElementById('set-role_display_assistant')?.value || '🤖 助手';
        
        for (const msg of messages) {
            const isUser = msg.role === 'user';
            const roleLabel = isUser ? userDisplay : assistantDisplay;
            const bgColor = isUser ? 'var(--bg-user, rgba(59,130,246,0.08))' : 'var(--bg-assistant, rgba(0,0,0,0.02))';
            const timeStr = msg.created_at ? formatConvTime(msg.created_at) : '';
            const msgId = msg.id || '';
            const content = escapeHtml(msg.content || '');
            
            html += `
            <div style="padding: 12px; margin-bottom: 8px; border-radius: 8px; background: ${bgColor}; position: relative;" id="msg-${msgId}">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <span style="font-weight: 500; font-size: 13px;">${roleLabel}</span>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <span style="color: var(--text-muted); font-size: 12px;">${timeStr}</span>
                        ${msgId ? `<button class="btn btn-sm" onclick="toggleEditMessage(${msgId})" style="font-size: 11px; padding: 2px 8px;">编辑</button><button class="btn btn-sm" onclick="deleteSingleMessage(${msgId})" style="font-size: 11px; padding: 2px 8px; color: var(--error);">删除</button>` : ''}
                    </div>
                </div>
                <div class="msg-content" id="msg-content-${msgId}" style="white-space: pre-wrap; word-break: break-word; font-size: 14px; line-height: 1.6;">${content}</div>
                <div class="msg-edit" id="msg-edit-${msgId}" style="display: none;">
                    <textarea id="msg-textarea-${msgId}" style="width: 100%; min-height: 100px; padding: 8px; border: 1px solid var(--border); border-radius: 6px; font-size: 14px; line-height: 1.6; resize: vertical; font-family: inherit;">${content}</textarea>
                    <div style="margin-top: 8px; display: flex; gap: 8px; justify-content: flex-end;">
                        <button class="btn btn-sm" onclick="toggleEditMessage(${msgId})">取消</button>
                        <button class="btn btn-sm btn-primary" onclick="saveMessageEdit(${msgId})">保存</button>
                    </div>
                </div>
            </div>`;
        }
        
        // 加载更多按钮
        if (convDetailLoadedCount < total) {
            html += `<div style="text-align: center; padding: 16px 0;">
                <button class="btn btn-primary" onclick="loadConvMessages('${escapeHtml(sessionId)}', true)">
                    加载更多（还有 ${total - convDetailLoadedCount} 条）
                </button>
            </div>`;
        }
        
        if (append) {
            // 追加模式：去掉旧的"加载更多"按钮，加上新内容
            const oldLoadMore = messagesEl.querySelector('[onclick*="loadConvMessages"]');
            if (oldLoadMore) oldLoadMore.parentElement.remove();
            messagesEl.insertAdjacentHTML('beforeend', html);
        } else {
            messagesEl.innerHTML = html;
        }
    } catch(e) {
        if (!append) {
            messagesEl.innerHTML = '<div style="color: var(--error);">加载失败: ' + e.message + '</div>';
        }
    }
}

function closeConvDetail() {
    document.getElementById('conv-detail-panel').style.display = 'none';
}

// 编辑消息
function toggleEditMessage(msgId) {
    const contentEl = document.getElementById('msg-content-' + msgId);
    const editEl = document.getElementById('msg-edit-' + msgId);
    
    if (editEl.style.display === 'none') {
        contentEl.style.display = 'none';
        editEl.style.display = 'block';
    } else {
        contentEl.style.display = '';
        editEl.style.display = 'none';
    }
}

async function saveMessageEdit(msgId) {
    const textarea = document.getElementById('msg-textarea-' + msgId);
    const newContent = textarea.value.trim();
    if (!newContent) { alert('内容不能为空'); return; }
    
    try {
        const resp = await fetch(`/api/chat/messages/${msgId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: newContent })
        });
        if (resp.status === 404) { alert('消息编辑功能暂未启用'); return; }
        const data = await resp.json();
        if (data.error) {
            alert('保存失败: ' + data.error);
            return;
        }
        
        // 更新显示
        const contentEl = document.getElementById('msg-content-' + msgId);
        contentEl.textContent = newContent;
        toggleEditMessage(msgId);
    } catch(e) {
        alert('请求失败: ' + e.message);
    }
}

// 删除单条消息
async function deleteSingleMessage(msgId) {
    if (!confirm('确定删除这条消息？此操作不可撤销。')) return;
    try {
        const resp = await fetch('/api/messages/' + msgId, { method: 'DELETE' });
        const data = await resp.json();
        if (data.error) {
            alert('删除失败: ' + data.error);
            return;
        }
        const msgEl = document.getElementById('msg-' + msgId);
        if (msgEl) msgEl.remove();
        const titleEl = document.getElementById('conv-detail-title');
        if (titleEl) {
            const m = titleEl.textContent.match(/(\d+)\s*\/\s*(\d+)/);
            if (m) {
                const loaded = parseInt(m[1]) - 1;
                const total = parseInt(m[2]) - 1;
                titleEl.textContent = `对话详情（${loaded} / ${total} 条消息）`;
            }
        }
    } catch(e) {
        alert('请求失败: ' + e.message);
    }
}

// 删除对话
async function deleteConversation(sessionId) {
    if (!confirm(`确定删除整个对话「${sessionId}」吗？\n\n这不是删除单条消息。当前对话删除没有回收站。`)) return;
    if (!confirm(`二次确认：真的要删除整个对话「${sessionId}」吗？\n\n如果只是想删除某一条消息，请取消后进入对话详情，使用单条消息旁边的“删除”。`)) return;
    
    try {
        const resp = await fetch(`/api/conversations/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
        const data = await resp.json();
        if (data.error) {
            alert('删除失败: ' + data.error);
            return;
        }
        closeConvDetail();
        if (convIsSearchMode) {
            searchConversations();
        } else {
            loadConversationList(convCurrentPage);
        }
    } catch(e) {
        alert('请求失败: ' + e.message);
    }
}

async function loadConversationRecycleBin() {
    const target = document.getElementById('conversationRecycleList');
    if (!target) return;
    target.textContent = '正在加载回收站…';
    try {
        const res = await fetch('/api/conversations/recycle-bin', {cache:'no-store'});
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'HTTP ' + res.status);
        const items = Array.isArray(data.items) ? data.items : [];
        if (!items.length) { target.textContent = '回收站为空'; return; }
        target.innerHTML = items.map(item => {
            const id = Number(item.id);
            const title = escHtml(String(item.session_id || ''));
            const count = Number(item.message_count || 0);
            const date = escHtml(String(item.deleted_at || ''));
            return '<div class="card" style="margin:8px 0;padding:12px;">' +
                '<b>' + title + '</b> · ' + count + ' 条消息 · ' + date +
                '<div style="margin-top:8px;display:flex;gap:8px;">' +
                '<button class="btn btn-primary btn-sm" onclick="restoreConversationFromRecycle(' + id + ')">恢复</button>' +
                '<button class="btn btn-secondary btn-sm" onclick="purgeConversationFromRecycle(' + id + ')">永久清除</button>' +
                '</div></div>';
        }).join('');
    } catch(e) {
        target.textContent = '加载回收站失败：' + e.message;
    }
}

async function restoreConversationFromRecycle(id) {
    if (!confirm('恢复整个对话及其摘要状态？若同名会话已经被重新使用，恢复会被拒绝。')) return;
    try {
        const res = await fetch('/api/conversations/recycle-bin/' + encodeURIComponent(id) + '/restore', {method:'POST'});
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'HTTP ' + res.status);
        await loadConversationRecycleBin();
        loadConversationList(1);
    } catch(e) { alert('恢复失败：' + e.message); }
}

async function purgeConversationFromRecycle(id) {
    if (!confirm('这将永久删除回收站里的原始对话和摘要快照，无法通过回收站恢复。确定？')) return;
    if (!confirm('再次确认：永久清除这份回收站备份？')) return;
    try {
        const res = await fetch('/api/conversations/recycle-bin/' + encodeURIComponent(id) + '?confirm=true', {method:'DELETE'});
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'HTTP ' + res.status);
        await loadConversationRecycleBin();
    } catch(e) { alert('永久清除失败：' + e.message); }
}

// 多选功能
function toggleConvSelectAll(checked) {
    document.querySelectorAll('.conv-checkbox').forEach(cb => { cb.checked = checked; });
    updateConvSelectionCount();
}

function updateConvSelectionCount() {
    const checked = document.querySelectorAll('.conv-checkbox:checked');
    const countEl = document.getElementById('conv-selected-count');
    const btnEl = document.getElementById('conv-batch-delete-btn');
    const mergeBtn = document.getElementById('conv-batch-merge-btn');
    const allCb = document.getElementById('conv-select-all');
    const allCheckboxes = document.querySelectorAll('.conv-checkbox');
    
    if (checked.length > 0) {
        countEl.style.display = '';
        countEl.textContent = `已选 ${checked.length} 个`;
        btnEl.style.display = '';
        btnEl.innerHTML = checked.length === 1 ? `${ICONS.trash(13)} 删除对话` : `${ICONS.trash(13)} 批量删除`;
        if (mergeBtn) mergeBtn.style.display = '';
    } else {
        countEl.style.display = 'none';
        btnEl.style.display = 'none';
        if (mergeBtn) mergeBtn.style.display = 'none';
    }
    
    if (allCb) {
        allCb.checked = allCheckboxes.length > 0 && checked.length === allCheckboxes.length;
    }
}

async function batchDeleteConversations() {
    const checked = document.querySelectorAll('.conv-checkbox:checked');
    if (checked.length === 0) return;

    const sessionIds = Array.from(checked).map(cb => cb.value);
    const label = checked.length === 1 ? `整个对话「${sessionIds[0]}」` : `选中的 ${checked.length} 个对话`;
    if (!confirm(`确定删除${label}吗？\n\n这不是删除单条消息。当前对话删除没有回收站。`)) return;
    if (!confirm(`二次确认：真的要删除${label}吗？\n\n如果只是想删除单条消息，请取消后进入对话详情，使用单条消息旁边的“删除”。`)) return;
    
    try {
        const resp = await fetch('/api/conversations/batch-delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session_ids: sessionIds })
        });
        const data = await resp.json();
        if (data.error) {
            alert('批量删除失败: ' + data.error);
            return;
        }
        
        if (convIsSearchMode) {
            searchConversations();
        } else {
            loadConversationList(convCurrentPage);
        }
    } catch(e) {
        alert('请求失败: ' + e.message);
    }
}

async function batchMergeSessions() {
    const checked = document.querySelectorAll('.conv-checkbox:checked');
    if (checked.length === 0) return;
    
    const targetId = prompt('输入目标 Session ID（所有选中的对话将合并到这个session）:', 'interlocked');
    if (!targetId) return;
    
    const sessionIds = Array.from(checked).map(cb => cb.value);
    
    if (!confirm(`确定将选中的 ${sessionIds.length} 个对话合并到「${targetId}」吗？\n\n此操作不可撤销。`)) return;
    
    try {
        const resp = await fetch('/api/admin/merge-sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ source_ids: sessionIds, target_id: targetId })
        });
        const data = await resp.json();
        if (data.error) {
            alert('合并失败: ' + data.error);
            return;
        }
        
        alert(`合并完成！\n${data.merged_sessions} 个session → ${targetId}\n${data.merged_messages} 条消息\n${data.merged_token_records} 条token记录`);
        loadConversationList(convCurrentPage);
    } catch(e) {
        alert('请求失败: ' + e.message);
    }
}

// 工具函数
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function formatConvTime(isoStr) {
    try {
        const d = new Date(isoStr);
        const now = new Date();
        const diffMs = now - d;
        const diffDays = Math.floor(diffMs / 86400000);
        
        if (diffDays === 0) {
            return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        } else if (diffDays === 1) {
            return '昨天';
        } else if (diffDays < 7) {
            return diffDays + '天前';
        } else {
            return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
        }
    } catch(e) {
        return '';
    }
}

// ============================================
// 对话线管理
// ============================================

let _threadData = { threads: [], active_session_id: '' };
let _summaryEditSid = '';
let _summaryOriginalText = '';
let _summaryWholeToken = null;
let _summaryWholeSaving = false;
let _summaryPane = 'read';
let _summarySectionState = null;
let _summarySelectedSection = null;
let _summarySelectedKey = '';
let _summarySectionSaving = false;
let _summaryMergeCandidate = null;
let _summaryRangeOriginal = '';
let _summaryRangeSaving = false;
let _summaryRangeSnapshot = null;

async function loadThreads() {
    try {
        const [statusResp, threadsResp] = await Promise.all([
            fetch('/api/partition/status'),
            fetch('/api/partition/threads')
        ]);
        const status = await statusResp.json();
        const data = await threadsResp.json();
        _threadData = data;
        
        renderThreadStatus(status);
        renderThreadList(data.threads);
        updateCopyFromSelect(data.threads);
    } catch(e) {
        document.getElementById('thread-status').textContent = '加载失败: ' + e.message;
    }
}

function renderThreadStatus(status) {
    const el = document.getElementById('thread-status');
    if (!status.enabled) {
        el.innerHTML = '<span style="color: var(--danger);">⚠️ 分区缓存未启用（CACHE_PARTITION_ENABLED=false）</span>';
        return;
    }
    
    el.innerHTML = `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px;">
            <div><strong>活跃对话线</strong><br><span style="font-size: 18px; color: var(--primary);">${status.active_session_id || '未设置'}</span></div>
            <div><strong>轮转周期</strong><br>每 ${status.partition_x} 轮</div>
            <div><strong>摘要长度</strong><br>${status.summary_length} 字</div>
            <div><strong>A区起始轮</strong><br>第 ${status.a_start_round} 轮</div>
        </div>
    `;
}

function renderThreadList(threads) {
    const el = document.getElementById('thread-list');
    if (!threads || threads.length === 0) {
        el.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 20px 0;">暂无对话线</div>';
        return;
    }
    
    let html = '';
    for (const t of threads) {
        const isActive = t.is_active;
        const tokens = t.chat_tokens > 0 ? (t.chat_tokens >= 1000 ? (t.chat_tokens / 1000).toFixed(1) + 'K' : t.chat_tokens) : '0';
        const summaryPreview = t.summary ? (t.summary.substring(0, 80) + (t.summary.length > 80 ? '...' : '')) : '（无摘要）';
        const updatedStr = t.updated_at ? formatConvTime(t.updated_at) : '';
        
        html += `
        <div style="border: 1px solid ${isActive ? 'var(--primary)' : 'var(--border)'}; border-radius: 8px; padding: 14px; margin-bottom: 8px; ${isActive ? 'background: var(--bg-card); box-shadow: 0 0 0 1px var(--primary);' : ''}">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 8px;">
                <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-weight: 600; font-size: 15px;">${t.session_id}</span>
                    ${isActive ? '<span style="background: var(--primary); color: white; font-size: 11px; padding: 2px 8px; border-radius: 10px;">活跃</span>' : ''}
                </div>
                <div style="display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end;">
                    <button class="btn btn-sm" onclick="renameThread('${t.session_id}')">改名</button>
                    <button class="btn btn-sm" onclick="openSummaryModal('${t.session_id}')">摘要</button>
                    ${!isActive ? `<button class="btn btn-sm btn-primary" onclick="switchThread('${t.session_id}')">切换到此</button>` : ''}
                    ${!isActive ? `<button class="btn btn-sm" onclick="deleteThread('${t.session_id}', ${t.message_count || 0})" style="color: var(--error);">删除</button>` : ''}
                </div>
            </div>
            <div style="color: var(--text-muted); font-size: 13px; line-height: 1.5;">
                <div>${summaryPreview}</div>
                <div style="margin-top: 6px; display: flex; gap: 16px;">
                    <span>${t.message_count} 条消息</span>
                    <span>${tokens}</span>
                    <span>摘要 ${t.summary_length} 字</span>
                    ${updatedStr ? `<span>更新于 ${updatedStr}</span>` : ''}
                </div>
            </div>
        </div>`;
    }
    
    el.innerHTML = html;
}

function updateCopyFromSelect(threads) {
    const sel = document.getElementById('new-thread-copy-from');
    // 保留第一个option
    sel.innerHTML = '<option value="">不继承，从零开始</option>';
    for (const t of threads) {
        if (t.summary_length > 0) {
            sel.innerHTML += `<option value="${t.session_id}">${t.session_id} (${t.summary_length}字)</option>`;
        }
    }
}

async function createThread() {
    const newId = document.getElementById('new-thread-id').value.trim();
    const copyFrom = document.getElementById('new-thread-copy-from').value;
    const msgEl = document.getElementById('thread-create-msg');
    
    if (!newId) {
        msgEl.innerHTML = '<div style="color: var(--danger);">请输入对话线ID</div>';
        return;
    }
    
    try {
        const resp = await fetch('/api/partition/thread', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session_id: newId, copy_summary_from: copyFrom })
        });
        const data = await resp.json();
        if (data.error) {
            msgEl.innerHTML = `<div style="color: var(--danger);">${data.error}</div>`;
            return;
        }
        
        msgEl.innerHTML = `<div style="color: var(--success);">✅ 创建成功${data.summary_length > 0 ? '（继承了' + data.summary_length + '字摘要）' : ''}</div>`;
        document.getElementById('new-thread-id').value = '';
        loadThreads();
    } catch(e) {
        msgEl.innerHTML = `<div style="color: var(--danger);">请求失败: ${e.message}</div>`;
    }
}

async function renameThread(oldId) {
    const newId = prompt(`请输入新的对话线ID（当前: ${oldId}）:`, oldId);
    if (!newId || newId.trim() === '' || newId.trim() === oldId) return;
    try {
        const resp = await fetch('/api/partition/thread/rename', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ old_id: oldId, new_id: newId.trim() })
        });
        const data = await resp.json();
        if (data.error) {
            alert('改名失败: ' + data.error);
            return;
        }
        loadThreads();
    } catch(e) {
        alert('请求失败: ' + e.message);
    }
}

async function switchThread(sessionId) {
    if (!confirm(`确定切换到对话线「${sessionId}」吗？\n\n切换后所有平台的新消息将存入此对话线。`)) return;
    
    try {
        const resp = await fetch('/api/partition/switch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session_id: sessionId })
        });
        const data = await resp.json();
        if (data.error) {
            alert('切换失败: ' + data.error);
            return;
        }
        loadThreads();
    } catch(e) {
        alert('请求失败: ' + e.message);
    }
}

async function deleteThread(sessionId, messageCount) {
    let msg;
    if (messageCount > 0) {
        msg = `⚠️ 对话线「${sessionId}」包含 ${messageCount} 条消息。\n\n删除后对话线配置和摘要将被移除，消息本身不受影响但会失去对话线归属。\n\n确定删除？`;
    } else {
        msg = `确定删除对话线「${sessionId}」吗？\n\n这只会删除对话线配置和摘要。`;
    }
    if (!confirm(msg)) return;
    
    try {
        const resp = await fetch('/api/partition/thread/' + encodeURIComponent(sessionId), { method: 'DELETE' });
        const data = await resp.json();
        if (data.error) {
            alert('删除失败: ' + data.error);
            return;
        }
        loadThreads();
    } catch(e) {
        alert('请求失败: ' + e.message);
    }
}

function wholeSummaryIsDirty() {
    return !!_summaryWholeToken && document.getElementById('summary-editor').value !== _summaryOriginalText;
}

function setSummaryPane(pane, force = false) {
    if (!['read','edit','section','range'].includes(pane)) return;
    if (!force && (_summaryWholeSaving || _summarySectionSaving || _summaryRangeSaving)) return;
    // Reading does not discard drafts. Switch between different editing modes
    // only after confirmation so that an older draft cannot overwrite a newer edit.
    if (!force && pane !== _summaryPane && pane !== 'read' &&
        (wholeSummaryIsDirty() && pane !== 'edit' ||
         summarySectionIsDirty() && pane !== 'section' ||
         summaryRangeIsDirty() && pane !== 'range')) {
        if (!confirm('其他编辑区域有未保存的修改。放弃这些修改并切换吗？')) return;
        if (pane !== 'edit') document.getElementById('summary-editor').value = _summaryOriginalText;
        if (pane !== 'section' && _summarySectionState) selectSummarySection(true);
        if (pane !== 'range' && _summaryRangeSnapshot) updateSummaryRangeSelection(true);
        updateSummaryCharCount();
    }
    _summaryPane = pane;
    for (const name of ['read','edit','section','range']) {
        document.getElementById('summary-pane-' + name).hidden = name !== pane;
    }
    for (const button of document.querySelectorAll('[data-summary-pane]')) {
        const active = button.dataset.summaryPane === pane;
        button.classList.toggle('btn-primary', active);
        button.setAttribute('aria-pressed', String(active));
    }
    document.getElementById('summary-modal-body').scrollTop = 0;
}

async function openSummaryModal(sessionId) {
    _summaryEditSid = sessionId;
    _summaryOriginalText = '';
    _summaryWholeToken = null;
    _summarySectionState = null;
    _summarySelectedSection = null;
    _summarySelectedKey = '';
    _summaryRangeOriginal = '';
    _summaryRangeSnapshot = null;
    document.getElementById('summary-modal-sid').textContent = sessionId;
    document.getElementById('summary-editor').value = '';
    document.getElementById('summary-full-preview').textContent = '';
    document.getElementById('summary-full-status').textContent = '正在读取完整摘要…';
    document.getElementById('summary-whole-status').textContent = '';
    document.getElementById('summaryWholeSaveBtn').disabled = true;
    document.getElementById('summaryModal').style.display = 'flex';
    setSummaryPane('read', true);
    await refreshSummarySections();
}

function closeSummaryModal() {
    if (_summaryWholeSaving || _summarySectionSaving || _summaryRangeSaving) return;
    if ((wholeSummaryIsDirty() || summarySectionIsDirty() || summaryRangeIsDirty()) &&
        !confirm('还有未保存的摘要修改，确定关闭并放弃草稿吗？')) return;
    document.getElementById('summaryModal').style.display = 'none';
    _summaryEditSid = '';
    _summaryOriginalText = '';
    _summaryWholeToken = null;
    _summarySectionState = null;
    _summarySelectedSection = null;
    _summarySelectedKey = '';
    _summaryRangeOriginal = '';
    _summaryRangeSnapshot = null;
}


function summarySectionKey(section) {
    return section.part_index + ':' + section.section_index;
}

function summaryRangeIsDirty() {
    const editor = document.getElementById('summaryRangeEditor');
    return !!editor && !!_summaryRangeSnapshot && editor.value !== _summaryRangeOriginal;
}

function summarySectionIsDirty() {
    return _summarySelectedSection &&
        document.getElementById('summarySectionEditor').value !== _summarySelectedSection.text;
}

async function refreshSummarySections() {
    if (!_summaryEditSid) return;
    if (_summarySectionState && (wholeSummaryIsDirty() || summarySectionIsDirty() || summaryRangeIsDirty()) &&
        !confirm('当前编辑内容有尚未保存的修改。确定放弃这些修改并重新加载吗？')) return;
    const msg = document.getElementById('summarySectionMessage');
    const btn = document.getElementById('summarySectionSaveBtn');
    msg.textContent = '正在读取日期小节…';
    const loadingSid = _summaryEditSid;
    btn.disabled = true;
    try {
        const resp = await fetch(
            '/api/partition/summary-sections?session_id=' + encodeURIComponent(_summaryEditSid),
            {cache:'no-store'});
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.detail || 'HTTP ' + resp.status);
        if (_summaryEditSid !== loadingSid) return;
        if (typeof data.summary !== 'string' || typeof data.whole_state_token !== 'string') throw new Error('摘要接口版本不一致，请刷新页面');
        _summarySectionState = data;
        _summaryWholeToken = data.whole_state_token;
        _summaryOriginalText = data.summary;
        document.getElementById('summary-editor').value = data.summary;
        document.getElementById('summary-full-preview').textContent = data.summary || '当前没有摘要。';
        document.getElementById('summary-full-status').textContent = '完整摘要 · ' + data.summary.length + ' 字';
        document.getElementById('summaryWholeSaveBtn').disabled = false;
        updateSummaryCharCount();
        const sel = document.getElementById('summarySectionSelect');
        const priorKey = _summarySelectedKey;
        sel.replaceChildren();
        for (const section of data.sections) {
            const opt = document.createElement('option');
            opt.value = summarySectionKey(section);
            opt.textContent = section.heading + '（' + section.chars + '字，摘要段' +
                (section.part_index + 1) + '）';
            sel.append(opt);
        }
        if (!data.sections.length) {
            _summarySelectedSection = null;
            _summarySelectedKey = '';
            document.getElementById('summarySectionEditor').value = '';
            msg.textContent = '当前对话线没有可编辑的摘要小节。';
            return;
        }
        const match = data.sections.find(section => summarySectionKey(section) === priorKey);
        sel.value = match ? priorKey : summarySectionKey(data.sections[0]);
        _summarySelectedKey = '';
        selectSummarySection(true);
        populateSummaryRangeSelectors();
        const suspect = (_summarySelectedSection && _summarySelectedSection.suspected_joined_dates) || [];
        msg.textContent = '已读取 ' + data.sections.length + ' 个小节 / ' +
            data.part_count + ' 个摘要段。保存时将自动创建可回滚快照。' +
            (suspect.length ? '\n警告：当前节发现疑似被拼接的日期标题：' +
                suspect.join('、') + '。已禁止保存本节，请核对快照。' : '');
    } catch (err) {
        if (_summaryEditSid !== loadingSid) return;
        _summarySectionState = null;
        _summarySelectedSection = null;
        _summaryWholeToken = null;
        document.getElementById('summaryWholeSaveBtn').disabled = true;
        document.getElementById('summary-full-status').textContent = '读取失败：' + err.message;
        document.getElementById('summarySectionEditor').value = '';
        msg.textContent = '加载失败：' + err.message;
    } finally {
        btn.disabled = !_summarySelectedSection;
    }
}

function selectSummarySection(force = false) {
    if (!_summarySectionState) return;
    const sel = document.getElementById('summarySectionSelect');
    const nextKey = sel.value;
    if (!force && _summarySelectedKey !== nextKey && summarySectionIsDirty()) {
        if (!confirm('上一小节有未保存的修改。确定切换并放弃修改吗？')) {
            sel.value = _summarySelectedKey;
            return;
        }
    }
    const next = _summarySectionState.sections.find(section => summarySectionKey(section) === nextKey);
    if (!next) return;
    _summarySelectedSection = next;
    _summarySelectedKey = nextKey;
    const nextIndex = _summarySectionState.sections.findIndex(x => summarySectionKey(x) === nextKey);
    const adjacent = _summarySectionState.sections[nextIndex + 1];
    const dateOf = x => x && (x.heading.match(/^【(20\d{2}[-年]\d{1,2}(?:[-月]\d{1,2}(?:日)?)?)/) || [])[1];
    _summaryMergeCandidate = adjacent && adjacent.part_index === next.part_index &&
        adjacent.section_index === next.section_index + 1 &&
        dateOf(next) && dateOf(next) === dateOf(adjacent) ? adjacent : null;
    const mergeBox = document.getElementById('summarySectionMergeNext');
    mergeBox.checked = false;
    mergeBox.disabled = !_summaryMergeCandidate;
    document.getElementById('summarySectionMergeHint').textContent = _summaryMergeCandidate
        ? '可合并下一节：' + _summaryMergeCandidate.heading + '。请在上方粘贴包含两节内容的最终稿。'
        : '下一节不属于同一天或跨摘要段，当前无法自动合并。';
    document.getElementById('summarySectionEditor').value = next.text;
    const suspect = next.suspected_joined_dates || [];
    document.getElementById('summarySectionMessage').textContent = suspect.length
        ? '警告：本节正文中发现疑似被拼接进去的日期标题：' +
          suspect.join('、') + '。本节暂时禁止继续保存。请先复制草稿并核对保存前快照。'
        : '';
    updateSummarySectionPreview();
}

function updateSummarySectionPreview() {
    const current = _summarySelectedSection;
    const next = document.getElementById('summarySectionEditor').value;
    const merge = !!(document.getElementById('summarySectionMergeNext').checked && _summaryMergeCandidate);
    const before = current ? current.text + (merge ? _summaryMergeCandidate.text : '') : '';
    document.getElementById('summarySectionBefore').textContent = before;
    document.getElementById('summarySectionAfter').textContent = next;
    const oldLen = before.length;
    const delta = next.length - oldLen;
    document.getElementById('summarySectionStats').textContent =
        '原文 ' + oldLen + ' 字 → 修改后 ' + next.length + ' 字（' +
        (delta >= 0 ? '+' : '') + delta + '）' +
        (current && next === before ? ' · 尚无修改' : ' · 有未保存修改') +
        (merge ? ' · 将合并下一节' : '');
    document.getElementById('summarySectionSaveBtn').disabled =
        !_summarySelectedSection || !_summarySectionState || !next.trim() ||
        (current && next === before) || _summarySectionSaving ||
        (current && (current.suspected_joined_dates || []).length > 0);
}

async function saveSummarySection() {
    if (!_summarySectionState || !_summarySelectedSection || _summarySectionSaving) return;
    const original = _summarySelectedSection;
    const next = document.getElementById('summarySectionEditor').value;
    const merge = !!(document.getElementById('summarySectionMergeNext').checked && _summaryMergeCandidate);
    const combinedOriginal = original.text + (merge ? _summaryMergeCandidate.text : '');
    if ((original.suspected_joined_dates || []).length) {
        document.getElementById('summarySectionMessage').textContent =
            '检测到疑似日期粘连；已阻止保存以免扩大损坏。请核对保存前快照。';
        return;
    }
    if (!next.trim() || next === combinedOriginal) return;
    if (!confirm(merge ? '确认合并「' + original.heading + '」及下一节「' +
        _summaryMergeCandidate.heading + '」？服务器会完整备份并删除原下一节标题及正文。'
        : '确认替换「' + original.heading + '」？服务器会先完整备份并校验当前摘要。')) return;
    const message = document.getElementById('summarySectionMessage');
    const btn = document.getElementById('summarySectionSaveBtn');
    _summarySectionSaving = true;
    btn.disabled = true;
    message.textContent = '正在保存单节并生成恢复前快照…';
    try {
        const response = await fetch('/api/partition/summary-sections/replace', {
            method: 'POST',
            headers: {'Content-Type':'application/json'},
            body: JSON.stringify({
                session_id: _summaryEditSid,
                part_index: original.part_index,
                section_index: original.section_index,
                state_token: _summarySectionState.state_token,
                original_text: original.text,
                replacement: next,
                merge_next: merge,
                next_original_text: merge ? _summaryMergeCandidate.text : null,
            }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'HTTP ' + response.status);
        // Reload from the source of truth; do not assume a cached local edit.
        _summarySelectedKey = summarySectionKey(original);
        _summarySectionState = null;
        await refreshSummarySections();
        const saved = _summarySelectedSection;
        if (!saved || saved.part_index !== original.part_index ||
            saved.heading !== next.split('\n')[0] ||
            saved.text.trimEnd() !== next.trimEnd()) {
            message.textContent = '重要：服务器已接受写入，但重新读取后内容或日期边界与提交稿不一致。' +
                '不要继续修改或重复提交！请保存草稿并核对自动快照 #' + data.snapshot_id + '。';
            document.getElementById('summarySectionSaveBtn').disabled = true;
            document.getElementById('summaryWholeSaveBtn').disabled = true;
            return;
        }
        const totalDelta = data.summary_length - data.previous_summary_length;
        message.textContent = (merge ? '合并成功，原下一节已移除；' : '保存成功；') +
            '已重新读取并核对本节。摘要仍为 ' + data.part_count +
            ' 段，游标 ' + data.a_start_round + '，总字数 ' +
            data.previous_summary_length + ' → ' + data.summary_length +
            '（' + (totalDelta >= 0 ? '+' : '') + totalDelta +
            '）。修改前快照 #' + data.snapshot_id + '。';
        // refreshSummarySections has already replaced the full-text editor and its token.
        await loadThreads();
    } catch (err) {
        message.textContent = '未确认保存：' + err.message +
            '。当前草稿仍在编辑框中；不要重复提交，请先刷新核对。';
    } finally {
        _summarySectionSaving = false;
        updateSummarySectionPreview();
    }
}


function populateSummaryRangeSelectors() {
    const start = document.getElementById('summaryRangeStart');
    const end = document.getElementById('summaryRangeEnd');
    if (!start || !end || !_summarySectionState) return;
    const sections = _summarySectionState.sections.filter(s => s.heading !== '整段（无日期标题）');
    start.replaceChildren();
    end.replaceChildren();
    for (const section of sections) {
        for (const sel of [start, end]) {
            const opt = document.createElement('option');
            opt.value = summarySectionKey(section);
            opt.textContent = section.heading + '（摘要段' + (section.part_index + 1) + '）';
            sel.append(opt);
        }
    }
    // First use: select the first date; subsequent refreshes intentionally
    // discard stale range selections because the underlying structure changed.
    if (sections.length) {
        start.value = summarySectionKey(sections[0]);
        end.value = summarySectionKey(sections[0]);
    }
    _summaryRangeSnapshot = null;
    _summaryRangeOriginal = '';
    document.getElementById('summaryRangeEditor').value = '';
    updateSummaryRangeSelection(true);
}

function updateSummaryRangeSelection(force = false) {
    if (!_summarySectionState) return;
    if (!force && summaryRangeIsDirty() &&
        !confirm('切换日期范围会放弃未保存的整段修改，确定继续吗？')) {
        // Restore previous selection; leave draft untouched.
        if (_summaryRangeSnapshot) {
            document.getElementById('summaryRangeStart').value = _summaryRangeSnapshot.startKey;
            document.getElementById('summaryRangeEnd').value = _summaryRangeSnapshot.endKey;
        }
        return;
    }
    const startKey = document.getElementById('summaryRangeStart').value;
    const endKey = document.getElementById('summaryRangeEnd').value;
    const all = _summarySectionState.sections;
    const i = all.findIndex(x => summarySectionKey(x) === startKey);
    const j = all.findIndex(x => summarySectionKey(x) === endKey);
    const msg = document.getElementById('summaryRangeMessage');
    if (i < 0 || j < i) {
        _summaryRangeSnapshot = null;
        _summaryRangeOriginal = '';
        document.getElementById('summaryRangeEditor').value = '';
        document.getElementById('summaryRangeSelectionInfo').textContent = '结束日期不能早于开始日期。';
        updateSummaryRangePreview();
        return;
    }
    const chosen = all.slice(i, j + 1);
    if (chosen.some(x => x.heading === '整段（无日期标题）')) {
        _summaryRangeSnapshot = null;
        document.getElementById('summaryRangeSelectionInfo').textContent =
            '此范围包含没有日期标题的数据库摘要段，暂不能安全批量替换。';
        updateSummaryRangePreview();
        return;
    }
    const original = chosen.map(x => x.text).join('');
    _summaryRangeSnapshot = {
        startKey, endKey, first: chosen[0], last: chosen[chosen.length - 1],
        count: chosen.length, token: _summarySectionState.state_token,
        original,
    };
    _summaryRangeOriginal = original;
    document.getElementById('summaryRangeEditor').value = original;
    const suspicious = chosen.flatMap(x => x.suspected_joined_dates || []);
    document.getElementById('summaryRangeSelectionInfo').textContent =
        '选择了 ' + chosen.length + ' 个原日期小节，' +
        (chosen[0].part_index === chosen[chosen.length - 1].part_index ?
          '位于同一摘要段。' : '横跨多个摘要段，保存后会合并被覆盖的数据库段。') +
        ' 从 ' + chosen[0].heading + ' 到 ' + chosen[chosen.length - 1].heading;
    msg.textContent = suspicious.length
        ? '注意：旧文含疑似粘连日期 ' + suspicious.join('、') +
          '。请在新稿中修复这些标题，仔细比对后再保存。'
        : '';
    updateSummaryRangePreview();
}

function updateSummaryRangePreview() {
    const state = _summaryRangeSnapshot;
    const after = document.getElementById('summaryRangeEditor').value;
    const before = state ? state.original : '';
    document.getElementById('summaryRangeBefore').textContent = before;
    document.getElementById('summaryRangeAfter').textContent = after;
    const delta = after.length - before.length;
    document.getElementById('summaryRangeStats').textContent = state
        ? '所选旧文 ' + before.length + ' 字 → 新稿 ' + after.length +
          ' 字（' + (delta >= 0 ? '+' : '') + delta +
          '）；范围外文本保持原样。'
        : '请先选择有效的起止小节。';
    const firstHeading = state && (state.first.heading.match(/^【20\d{2}[-年]\d{1,2}[-月]\d{1,2}/) || [])[0];
    document.getElementById('summaryRangeSaveBtn').disabled =
        !state || _summaryRangeSaving || !after.trim() || after === before ||
        !firstHeading || !after.startsWith(firstHeading);
}

async function saveSummaryDateRange() {
    const state = _summaryRangeSnapshot;
    const editor = document.getElementById('summaryRangeEditor');
    if (!state || _summaryRangeSaving) return;
    const replacement = editor.value;
    if (!replacement.trim() || replacement === state.original) return;
    const rangeName = state.first.heading + ' 至 ' + state.last.heading;
    if (!confirm('确认整体替换以下日期范围？\\n' + rangeName +
        '\\n原范围内所有旧文字会被新稿取代，范围外保持不变。保存前自动备份整份摘要。')) return;
    const btn = document.getElementById('summaryRangeSaveBtn');
    const msg = document.getElementById('summaryRangeMessage');
    _summaryRangeSaving = true;
    btn.disabled = true;
    msg.textContent = '正在校验日期范围并创建完整快照…';
    try {
        const response = await fetch('/api/partition/summary-sections/replace-range', {
            method:'POST', headers:{'Content-Type':'application/json'},
            body:JSON.stringify({
                session_id: _summaryEditSid,
                start_part: state.first.part_index, start_section: state.first.section_index,
                end_part: state.last.part_index, end_section: state.last.section_index,
                state_token: state.token, original_text: state.original, replacement,
            }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'HTTP ' + response.status);
        // Do not reset the edited draft before an independent read confirms the save.
        const readResponse = await fetch(
            '/api/partition/summary-sections?session_id=' + encodeURIComponent(_summaryEditSid),
            {cache:'no-store'});
        if (!readResponse.ok) throw new Error('写入返回成功，但重新读取失败；请勿重试，快照 #' + data.snapshot_id);
        const actual = await readResponse.json();
        if (actual.state_token !== data.saved_state_token ||
            actual.a_start_round !== data.a_start_round) {
            msg.textContent = '服务器确认写入，但重新读取的整份摘要校验值不匹配。请勿再次保存！快照 #' +
                data.snapshot_id + '，请先检查现有摘要。';
            return;
        }
        const delta = data.summary_length - data.previous_summary_length;
        _summaryRangeOriginal = replacement;
        msg.textContent = '范围替换成功，已重新读取并校验整份摘要。旧文 ' +
            data.old_chars + ' 字 → 新稿 ' + data.new_chars +
            ' 字；整份摘要总字数 ' + data.previous_summary_length +
            ' → ' + data.summary_length + '（' + (delta >= 0 ? '+' : '') + delta +
            '）。游标 ' + data.a_start_round + '，自动快照 #' + data.snapshot_id + '。';
        document.getElementById('summaryWholeSaveBtn').disabled = true;
        // Reload source data only after success; keep the message visible.
        _summarySectionState = null;
        _summarySelectedKey = '';
        await refreshSummarySections();
        document.getElementById('summaryRangeMessage').textContent =
            '范围替换成功，已自动备份至快照 #' + data.snapshot_id +
            '。总字数 ' + data.previous_summary_length + ' → ' +
            data.summary_length + '，游标 ' + data.a_start_round + '。';
        await loadThreads();
    } catch (err) {
        msg.textContent = '尚未确认保存：' + err.message +
            '。草稿仍在编辑框中；不要重复提交，请先核对摘要和快照。';
    } finally {
        _summaryRangeSaving = false;
        updateSummaryRangePreview();
    }
}

function updateSummaryCharCount() {
    const text = document.getElementById('summary-editor').value;
    document.getElementById('summary-char-count').textContent = `${text.length} 字`;
}

// 绑定输入事件
document.addEventListener('DOMContentLoaded', () => {
    const editor = document.getElementById('summary-editor');
    if (editor) editor.addEventListener('input', updateSummaryCharCount);
});

async function submitWholeSummary(clear = false) {
    if (!_summaryEditSid || !_summaryWholeToken || _summaryWholeSaving ||
        _summarySectionSaving || _summaryRangeSaving) return;
    const summary = document.getElementById('summary-editor').value;
    if (!clear && summary === _summaryOriginalText) { setSummaryPane('read', true); return; }
    if (!clear && !summary.trim()) {
        alert('如需清空摘要，请使用清空按钮。');
        return;
    }
    if (clear && !confirm('确定清空当前摘要？会自动备份原文并重置摘要检查点；之后可能重新整理历史，产生额外模型费用。')) return;
    if (!clear && !confirm('确定覆盖整份摘要？会自动备份旧版本，并检查是否有新增摘要。')) return;
    const status = document.getElementById('summary-whole-status');
    const saveButton = document.getElementById('summaryWholeSaveBtn');
    _summaryWholeSaving = true;
    saveButton.disabled = true;
    status.textContent = '正在校验并保存…';
    try {
        const body = {session_id: _summaryEditSid, whole_state_token: _summaryWholeToken};
        if (!clear) body.summary = summary;
        const resp = await fetch('/api/partition/summary', {
            method: clear ? 'DELETE' : 'PUT',
            headers: {'Content-Type':'application/json'},
            body: JSON.stringify(body)
        });
        const data = await resp.json();
        if (!resp.ok || data.error || data.status !== 'ok') {
            throw new Error(data.error || data.detail || 'HTTP ' + resp.status);
        }
        _summarySectionState = null;
        _summaryOriginalText = clear ? '' : summary;
        document.getElementById('summary-editor').value = _summaryOriginalText;
        await refreshSummarySections();
        if (!_summaryWholeToken) {
            status.textContent = '服务器已确认保存，但重新读取失败。请勿重复提交；先关闭重开核对，并查看历史摘要中的自动快照。';
            return;
        }
        setSummaryPane('read', true);
        document.getElementById('summary-full-status').textContent =
            (clear ? '已清空。' : '已保存。') +
            (data.previous_state_backed_up ? ' 修改前版本已自动保存到历史摘要。' : '') +
            ' 当前 ' + _summaryOriginalText.length + ' 字。';
        await loadThreads();
    } catch (e) {
        status.textContent = '尚未确认保存：' + e.message + '。草稿仍保留。若版本已变化，请先复制草稿，再关闭重开核对。';
    } finally {
        _summaryWholeSaving = false;
        saveButton.disabled = !_summaryWholeToken;
    }
}

async function saveSummary() { await submitWholeSummary(false); }
async function clearSummary() { await submitWholeSummary(true); }

// ============================================
// 记忆向量补算
// ============================================
let _backfillPollTimer = null;

async function startBackfillMemoryEmbeddings() {
    const btn = document.getElementById('backfillMemBtn');
    const progress = document.getElementById('backfill-mem-progress');
    const msgEl = document.getElementById('backfill-mem-msg');
    
    btn.disabled = true;
    btn.textContent = '启动中...';
    msgEl.innerHTML = '';
    
    try {
        const resp = await fetch('/api/admin/backfill-memory-embeddings', { method: 'POST' });
        
        if (!resp.ok) {
            const text = await resp.text();
            msgEl.innerHTML = `<span style="color: var(--danger);">❌ 服务器错误 (${resp.status})：${text.substring(0, 200)}</span>`;
            btn.disabled = false;
            btn.textContent = '开始补算';
            return;
        }
        
        const data = await resp.json();
        
        if (data.error) {
            msgEl.innerHTML = `<span style="color: var(--danger);">❌ ${data.error}</span>`;
            btn.disabled = false;
            btn.textContent = '开始补算';
            return;
        }
        
        if (data.status === 'done') {
            msgEl.innerHTML = `<span style="color: var(--success);">✅ ${data.message}</span>`;
            btn.disabled = false;
            btn.textContent = '开始补算';
            return;
        }
        
        progress.style.display = 'block';
        updateBackfillProgress(0, data.total);
        _backfillPollTimer = setInterval(pollBackfillStatus, 2000);
    } catch (e) {
        msgEl.innerHTML = `<span style="color: var(--danger);">❌ ${e.message}</span>`;
        btn.disabled = false;
        btn.textContent = '开始补算';
    }
}

async function pollBackfillStatus() {
    try {
        const resp = await fetch('/api/admin/backfill-memory-embeddings/status');
        const data = await resp.json();
        
        updateBackfillProgress(data.done, data.total);
        
        if (!data.running) {
            clearInterval(_backfillPollTimer);
            _backfillPollTimer = null;
            
            const btn = document.getElementById('backfillMemBtn');
            const msgEl = document.getElementById('backfill-mem-msg');
            btn.disabled = false;
            btn.textContent = '开始补算';
            
            if (data.error) {
                msgEl.innerHTML = `<span style="color: var(--danger);">❌ 补算出错：${data.error}</span>`;
            } else {
                msgEl.innerHTML = `<span style="color: var(--success);">✅ 补算完成！共处理 ${data.done} 条记忆</span>`;
            }
        }
    } catch (e) {
        console.error('轮询补算状态失败:', e);
    }
}

function updateBackfillProgress(done, total) {
    const bar = document.getElementById('backfill-mem-bar');
    const text = document.getElementById('backfill-mem-text');
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    bar.style.width = pct + '%';
    text.textContent = `${done}/${total} (${pct}%)`;
}


// ============================================
// 连续摘要日期索引 / 话题池 / 待办
// ============================================
function continuityEscape(value) { return escapeHtml(String(value ?? '')); }

const _continuityInflight=new Map();
async function continuityJson(url, options={}) {
    const method=String(options.method||'GET').toUpperCase();
    if(method==='GET'&&_continuityInflight.has(url)) return _continuityInflight.get(url);
    const request=(async()=>{const response=await fetch(url,{cache:'no-store',...options});const data=await response.json();if(!response.ok)throw new Error(typeof data.detail==='string'?data.detail:(data.error||('HTTP '+response.status)));return data;})();
    if(method==='GET') _continuityInflight.set(url,request);
    try{return await request;}finally{if(method==='GET')_continuityInflight.delete(url);}
}

let _continuityDiaryItems = [];
let _dailySummaryItems = [];
let _continuityCalendarMonth = null;
let _continuitySelectedDate = null;
let _calendarLayer = 'summary';
let _calendarLetters = [];
let _calendarQuotes = [];
const _calendarLoadedRanges = {};
let _continuityTopics = [];
let _continuityTodos = [];

function _beijingTodayYmd() {
    return new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
function _parseYmd(ymd) {
    const [y,m,d]=String(ymd).split('-').map(Number);
    return new Date(Date.UTC(y,m-1,d));
}
function _ymdUTC(date) {
    return date.getUTCFullYear()+'-'+String(date.getUTCMonth()+1).padStart(2,'0')+'-'+String(date.getUTCDate()).padStart(2,'0');
}
function _diaryCoversDate(entry, ymd) {
    const start=String(entry.date_start||'');
    const end=String(entry.date_end||entry.date_start||'');
    return !!start && start<=ymd && ymd<=end;
}
function _calendarMonthRange() {
    const base=_continuityCalendarMonth||_parseYmd(_beijingTodayYmd());
    const y=base.getUTCFullYear(),m=base.getUTCMonth();
    const start=new Date(Date.UTC(y,m,1));
    const end=new Date(Date.UTC(y,m+1,0));
    return {start:_ymdUTC(start),end:_ymdUTC(end)};
}
function _calendarItemsForDate(ymd) {
    if(_calendarLayer==='letters') return _calendarLetters.filter(x=>x.display_date===ymd);
    if(_calendarLayer==='quotes') return _calendarQuotes.filter(x=>x.display_date===ymd);
    if(_calendarLayer==='diary') return _continuityDiaryItems.filter(x=>_diaryCoversDate(x,ymd));
    return _dailySummaryItems.filter(x=>x.summary_date===ymd);
}
async function loadCalendarLayerContent(render=true, force=false) {
    const range=_calendarMonthRange();
    const rangeKey=range.start+'|'+range.end;
    try {
        if(!force&&_calendarLoadedRanges[_calendarLayer]===rangeKey) {
            if(render){renderContinuityCalendar();renderContinuitySelectedDay();}
            return;
        } else if(_calendarLayer==='summary') {
            const data=await continuityJson('/api/product/daily-summaries?start='+range.start+'&end='+range.end+'&limit=100');
            _dailySummaryItems=data.items||[];
        } else if(_calendarLayer==='diary') {
            const data=await continuityJson('/api/continuity/diary?start='+range.start+'&end='+range.end+'&limit=500');
            _continuityDiaryItems=data.items||[];
        } else if(_calendarLayer==='letters') {
            const data=await continuityJson('/api/calendar/letters?start='+range.start+'&end='+range.end+'&limit=500');
            _calendarLetters=data.items||[];
        } else {
            const data=await continuityJson('/api/calendar/daily-quotes?start='+range.start+'&end='+range.end);
            _calendarQuotes=data.items||[];
        }
        _calendarLoadedRanges[_calendarLayer]=rangeKey;
    } catch(e) {
        const el=document.getElementById('continuityPreview');
        if(el) el.textContent='日历内容读取失败：'+e.message;
    }
    if(render){renderContinuityCalendar();renderContinuitySelectedDay();}
}
async function selectCalendarLayer(layer) {
    if(!['summary','diary','letters','quotes'].includes(layer)) return;
    _calendarLayer=layer;
    ['summary','diary','letters','quotes'].forEach(name=>{
        const id='calendarLayer'+name[0].toUpperCase()+name.slice(1);
        document.getElementById(id)?.classList.toggle('active',name===layer);
    });
    const hints={summary:'每天最多一份正式摘要，可查看真实来源和修改记录。',diary:'一天可以有多篇日记，按自然连续聊天段整理。',letters:'点左侧日期查看林星遥写给你的信。',quotes:'一句话在当前轮转周期内固定；所有句子都会依次出现一遍，再进入下一次随机轮转。'};
    const hint=document.getElementById('calendarLayerDetailHint');
    if(hint) hint.textContent=hints[layer];
    await loadCalendarLayerContent(true);
}
function changeContinuityYear(delta) {
    if(!_continuityCalendarMonth) {
        const d=_parseYmd(_beijingTodayYmd());
        _continuityCalendarMonth=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1));
    }
    _continuityCalendarMonth=new Date(Date.UTC(
        _continuityCalendarMonth.getUTCFullYear()+delta,
        _continuityCalendarMonth.getUTCMonth(),1
    ));
    loadCalendarLayerContent(true);
}
function selectContinuityMonth(monthIndex) {
    if(!_continuityCalendarMonth) {
        const d=_parseYmd(_beijingTodayYmd());
        _continuityCalendarMonth=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1));
    }
    _continuityCalendarMonth=new Date(Date.UTC(_continuityCalendarMonth.getUTCFullYear(),monthIndex,1));
    loadCalendarLayerContent(true);
}
function selectContinuityDate(ymd) {
    _continuitySelectedDate=ymd;
    const d=_parseYmd(ymd);
    _continuityCalendarMonth=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1));
    renderContinuityCalendar();
    renderContinuitySelectedDay();
}
function renderContinuityCalendar() {
    const grid=document.getElementById('continuityCalendar');
    const yearLabel=document.getElementById('continuityCalendarYear');
    const monthButtons=document.getElementById('continuityMonthButtons');
    if(!grid||!yearLabel||!monthButtons) return;
    if(!_continuityCalendarMonth) {
        const today=_parseYmd(_beijingTodayYmd());
        _continuityCalendarMonth=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),1));
    }
    const y=_continuityCalendarMonth.getUTCFullYear(), m=_continuityCalendarMonth.getUTCMonth();
    yearLabel.textContent=y+' 年';
    monthButtons.innerHTML=Array.from({length:12},(_,i)=>
        '<button type="button" class="summary-month-btn'+(i===m?' active':'')+'" onclick="selectContinuityMonth('+i+')">'+(i+1)+'月</button>'
    ).join('');

    const first=new Date(Date.UTC(y,m,1));
    const mondayIndex=(first.getUTCDay()+6)%7;
    const start=new Date(Date.UTC(y,m,1-mondayIndex));
    const today=_beijingTodayYmd();
    let html='';
    for(let i=0;i<42;i++){
        const date=new Date(start.getTime()+i*86400000);
        const ymd=_ymdUTC(date);
        const items=_calendarItemsForDate(ymd);
        const diaryCount=_continuityDiaryItems.filter(x=>_diaryCoversDate(x,ymd)).length;
        const cls=['summary-day'];
        if(date.getUTCMonth()!==m) cls.push('is-other');
        if(ymd===today) cls.push('is-today');
        if(ymd===_continuitySelectedDate) cls.push('is-selected');
        const tags=items.slice(0,2).map((x,itemIndex)=>{
            const range=_calendarLayer==='diary'&&(x.date_end||x.date_start)!==(x.date_start||'');
            const label=(_calendarLayer==='quotes'?(x.quote_text||'一句话'):(x.title||(_calendarLayer==='diary'?'日记':'摘要'))).replace(/[【】]/g,'').slice(0,14);
            const tone=range||_calendarLayer==='quotes'?'yellow':(_calendarLayer==='letters'?'blue':(itemIndex%2?'blue':'purple'));
            return '<span class="summary-day-tag tone-'+tone+(range?' range':'')+'">'+continuityEscape(label)+'</span>';
        }).join('');
        html+='<button type="button" class="'+cls.join(' ')+'" onclick="selectContinuityDate(\''+ymd+'\')">'+
              '<span class="summary-day-number">'+date.getUTCDate()+'</span>'+
              (diaryCount?'<span class="summary-day-diary-count" title="'+diaryCount+' 篇日记">'+diaryCount+'</span>':'')+
              (items.length?'<div class="summary-day-tags">'+tags+(items.length>2?'<span class="summary-day-tag">+'+(items.length-2)+' 段</span>':'')+'</div>':'')+
              '</button>';
    }
    grid.innerHTML=html;
}
function renderContinuitySelectedDay() {
    const box=document.getElementById('continuityDayEntries');
    const title=document.getElementById('continuitySelectedDateTitle');
    if(!box||!title) return;
    const ymd=_continuitySelectedDate||_beijingTodayYmd();
    _continuitySelectedDate=ymd;
    const [y,m,d]=ymd.split('-').map(Number);
    title.textContent=y+' 年 '+m+' 月 '+d+' 日';
    const items=_calendarItemsForDate(ymd);
    if(_calendarLayer==='letters') {
        box.innerHTML=items.map(x=>'<div class="summary-entry"><div class="summary-entry-title">'+continuityEscape(x.title||'一封信')+'</div><div class="summary-entry-text">'+continuityEscape(x.content)+'</div>'+(x.source_label?'<div class="summary-meta">来源：'+continuityEscape(x.source_label)+'</div>':'')+'</div>').join('')||'<div class="summary-empty">这一天还没有信。</div>';
        return;
    }
    if(_calendarLayer==='quotes') {
        box.innerHTML=items.map(x=>'<div class="summary-entry"><div class="summary-entry-title">今天的一句话</div><div class="summary-entry-text">'+continuityEscape(x.quote_text)+'</div><div class="summary-meta">本周期第 '+(Number(x.position)+1)+' 张 · 刷新页面不会改变</div></div>').join('')||'<div class="summary-empty">还没有导入每天一句话。</div>';
        return;
    }
    if(_calendarLayer==='summary') {
        box.innerHTML=items.map(x =>
            '<article class="summary-entry"><div class="summary-entry-title">'+continuityEscape(x.title||'当日摘要')+'</div>'+
            '<div class="summary-meta">'+continuityEscape(x.generator_model||'未记录模型')+' · '+Number((x.source_message_ids||[]).length)+' 条来源消息 · '+continuityEscape(x.creation_source||'')+'</div>'+
            '<div class="summary-entry-text">'+continuityEscape(x.content)+'</div><div class="memory-actions">'+
            '<button class="btn btn-sm btn-info" onclick="openContinuityEdit(\'daily_summary\','+x.id+')">编辑</button>'+
            '<button class="btn btn-sm btn-info" onclick="regenerateDailySummary(\''+ymd+'\')">重新生成</button>'+
            '<button class="btn btn-sm btn-info" onclick="openSourceViewer(\'daily_summary\','+x.id+')">查看来源聊天</button>'+
            '<button class="btn btn-sm btn-history" onclick="showDailySummaryVersions('+x.id+')">修改记录 '+Number(x.version||1)+'</button></div></article>'
        ).join('') || '<div class="summary-empty">这一天还没有正式摘要。<button class="btn btn-sm btn-primary" onclick="generateDailySummary(\''+ymd+'\')">整理这一天</button></div>';
        return;
    }
    box.innerHTML=items.map(x =>
        '<div class="summary-entry">'+
        '<div class="summary-entry-title">'+continuityEscape(x.title||'日记')+'</div>'+
        '<div class="summary-meta">'+continuityEscape(_diaryTimeRange(x))+' · '+Number((x.source_message_ids||[]).length)+' 条来源消息 · '+continuityEscape(x.generator_model||'未记录模型')+' · '+continuityEscape(_creationSourceLabel(x.creation_source))+(Number(x.version||1)>1?' · 已人工修改':'')+'</div>'+
        (x.date_end!==x.date_start?'<div class="summary-meta">跨日摘要 · '+continuityEscape(x.date_start)+' 至 '+continuityEscape(x.date_end)+'</div>':'')+
        '<div class="summary-entry-text">'+continuityEscape(x.content)+'</div>'+
        '<div class="memory-actions" style="margin-top:8px;"><button class="btn btn-sm btn-info" onclick="openContinuityEdit(\'diary\','+x.id+')">编辑</button><button class="btn btn-sm btn-info" onclick="openTopicCandidatesFromDiary('+x.id+')">整理信息卡</button>'+((x.source_message_ids||[]).length?'<button class="btn btn-sm btn-info" onclick="openSourceViewer(\'diary\','+x.id+')">查看来源聊天</button><button class="btn btn-sm btn-info" onclick="regenerateDiaryEntry('+x.id+')">按原聊天重新整理</button>':'')+
        '<button class="btn btn-sm btn-history" onclick="showContinuityVersions(\'diary\','+x.id+')">历史版本</button></div>'+
        '</div>'
    ).join('') || '<div class="summary-empty">有聊天但还没有日记时，可以先核对自然对话段，再整理。<button class="btn btn-sm btn-primary" onclick="previewDiaryDay(\''+ymd+'\')">整理这一天</button></div>';
}

function _diaryTimeRange(item) {
    const fmt=value=>value?new Date(value).toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hour12:false}):'';
    const start=fmt(item.source_start_at),end=fmt(item.source_end_at);
    return start&&end?start+'–'+end:'来源时间未记录';
}
function _creationSourceLabel(value) {
    return ({ai_manual:'AI 手工触发',ai_auto:'AI 自动整理',manual:'人工创建',version_restore:'恢复旧版本',summary_import:'历史导入'})[value]||value||'未记录来源';
}
function _topicStatusLabel(status) {
    return ({active:'进行中',sleeping:'暂时搁置',completed:'已完成',archived:'已归档'})[status]||status||'';
}
function _todoStatusLabel(status) {
    return ({pending:'未完成',needs_confirmation:'待确认',completed:'已完成',cancelled:'已取消',changed:'已变更'})[status]||status||'';
}
function _renderTopicPool(items) {
    const el=document.getElementById('topicList');
    if(!el) return;
    const visible=(items||[]).filter(x=>x.status==='active'||x.status==='sleeping');
    _continuityTopics=items||[];
    const count=document.getElementById('topicCount'); if(count) count.textContent=visible.length;
    el.innerHTML=visible.map(x =>
        '<div class="summary-topic-card"><div><strong>'+continuityEscape(x.title)+'</strong> <span class="badge">'+continuityEscape(_topicStatusLabel(x.status))+'</span></div>'+
        '<div style="margin-top:5px;font-size:13px;line-height:1.55;">'+continuityEscape(x.current_state||x.background||'暂时没有状态说明')+'</div>'+
        ((x.pending_questions||[]).length?'<div class="summary-meta">还没说完：'+continuityEscape((x.pending_questions||[]).join('、'))+'</div>':'')+
        ((x.next_steps||[]).length?'<div class="summary-meta">接下来：'+continuityEscape((x.next_steps||[]).join('、'))+'</div>':'')+
        (((x.key_facts||[]).length||x.rora_understanding||(x.ai_inferences||[]).length)?'<details class="topic-evidence"><summary>事实与 Rora 的理解</summary>'+((x.key_facts||[]).length?'<div><b>已确认事实</b><p>'+continuityEscape((x.key_facts||[]).join('、'))+'</p></div>':'')+(x.rora_understanding?'<div><b>Rora 的理解</b><p>'+continuityEscape(x.rora_understanding)+'</p></div>':'')+((x.ai_inferences||[]).length?'<div class="topic-inference"><b>AI 推断（可能不准）</b><p>'+continuityEscape((x.ai_inferences||[]).join('、'))+'</p></div>':'')+'</details>':'')+
        '<div class="memory-actions" style="margin-top:7px;"><button class="btn btn-sm btn-info" onclick="openContinuityEdit(\'topic\','+x.id+')">编辑</button><button class="btn btn-sm btn-info" onclick="openSourceViewer(\'topic\','+x.id+')">来源</button><button class="btn btn-sm btn-history" onclick="showContinuityVersions(\'topic\','+x.id+')">看变化历史</button></div></div>'
    ).join('') || '<div class="summary-empty">现在没有正在持续的话题。之后 AI 每天只看新增聊天，有持续进展时会更新这里。</div>';
}
function _renderTodos(items) {
    const el=document.getElementById('todoList');
    if(!el) return;
    const visible=(items||[]).filter(x=>x.status==='pending'||x.status==='needs_confirmation'||x.status==='changed');
    _continuityTodos=items||[];
    const count=document.getElementById('todoCount'); if(count) count.textContent=visible.length;
    el.innerHTML=visible.map(x =>
        '<div class="summary-todo-card"><div><strong>'+continuityEscape(x.title)+'</strong> <span class="badge">'+continuityEscape(_todoStatusLabel(x.status))+'</span></div>'+
        (x.details?'<div style="margin-top:5px;font-size:13px;line-height:1.55;">'+continuityEscape(x.details)+'</div>':'')+
        '<div class="memory-actions" style="margin-top:7px;">'+
        '<button class="btn btn-sm btn-success" onclick="setTodoStatus(\''+continuityEscape(x.stable_id)+'\',\''+continuityEscape(x.title)+'\',\''+continuityEscape(x.details)+'\',\'completed\')">完成</button><button class="btn btn-sm btn-info" onclick="openContinuityEdit(\'todo\','+x.id+')">编辑</button><button class="btn btn-sm btn-info" onclick="openSourceViewer(\'todo\','+x.id+')">来源</button>'+
        '<button class="btn btn-sm btn-history" onclick="showContinuityVersions(\'todo\','+x.id+')">看变化历史</button></div></div>'
    ).join('') || '<div class="summary-empty">现在没有需要继续处理的待办。完成或取消的事项不会一直占着这里。</div>';
}
function selectContinuitySideTab(tab) {
    const topics=tab!=='todos';
    document.getElementById('continuityTopicPanel')?.toggleAttribute('hidden',!topics);
    document.getElementById('continuityTodoPanel')?.toggleAttribute('hidden',topics);
    document.getElementById('continuityTopicTab')?.classList.toggle('active',topics);
    document.getElementById('continuityTodoTab')?.classList.toggle('active',!topics);
}
function openContinuityCreateMenu() {
    const modal=document.getElementById('continuityCreateModal'); if(modal) modal.style.display='flex';
    document.getElementById('topicTitle')?.focus();
}
function closeContinuityCreateMenu(){ const modal=document.getElementById('continuityCreateModal'); if(modal) modal.style.display='none'; }
function _diaryChoiceLabel(item){const preview=String(item.content||'').replace(/\s+/g,' ').slice(0,46);const range=(item.source_start_at&&item.source_end_at)?String(item.source_start_at).slice(11,16)+'–'+String(item.source_end_at).slice(11,16):'';return [item.date_start,range,Number((item.source_message_ids||[]).length)+' 条',preview].filter(Boolean).join(' · ');}
let _candidateDiaryChoices=[];
async function loadCandidateDiaryChoices(selectedId='') {const select=document.getElementById('candidateDiaryId');if(!select)return;try{const data=await continuityJson('/api/continuity/diary?limit=300&status=active');_candidateDiaryChoices=data.items||[];filterCandidateDiaryChoices(selectedId);}catch(e){select.innerHTML='<option value="">日记加载失败</option>';}}
function filterCandidateDiaryChoices(selectedId=''){const select=document.getElementById('candidateDiaryId');if(!select)return;const query=String(document.getElementById('candidateDiarySearch')?.value||'').trim().toLowerCase();const current=selectedId||select.value;const items=_candidateDiaryChoices.filter(item=>!query||_diaryChoiceLabel(item).toLowerCase().includes(query));select.innerHTML='<option value="">请选择日记</option>'+items.map(item=>'<option value="'+Number(item.id)+'">'+continuityEscape(_diaryChoiceLabel(item))+'</option>').join('');if(current&&items.some(item=>String(item.id)===String(current)))select.value=String(current);}
function updateCandidateSourceFields(){const diary=document.getElementById('candidateSourceKind')?.value==='diary';const query=document.getElementById('candidateQuery'),diaryId=document.getElementById('candidateDiaryId'),search=document.getElementById('candidateDiarySearch');if(query)query.disabled=diary;if(diaryId)diaryId.disabled=!diary;if(search)search.disabled=!diary;if(diary)loadCandidateDiaryChoices(diaryId?.value||'');}
function openTopicCandidatesFromDiary(id){openContinuityCreateMenu();const kind=document.getElementById('candidateSourceKind');if(kind)kind.value='diary';updateCandidateSourceFields();loadCandidateDiaryChoices(id);}
let _topicTodoCandidatePayload=null;
async function previewTopicTodoCandidates() {
    const output=document.getElementById('candidatePreview'); if(!output) return;
    const body={source_kind:document.getElementById('candidateSourceKind')?.value||'history',query:document.getElementById('candidateQuery')?.value||'',diary_id:Number(document.getElementById('candidateDiaryId')?.value||0),start:document.getElementById('candidateStart')?.value||'',end:document.getElementById('candidateEnd')?.value||''};
    output.innerHTML='<div class="local-loading">正在搜索真实来源并生成预览…</div>';
    try {
        const data=await continuityJson('/api/product/topic-todo-candidates/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
        _topicTodoCandidatePayload=data;
        const source='<div class="candidate-source"><b>命中 '+Number((data.matches||[]).length)+' 条来源</b>'+(data.matches||[]).slice(0,12).map(item=>'<div>#'+Number(item.id)+' · '+continuityEscape(item.role)+' · '+continuityEscape(String(item.content||'').slice(0,120))+'</div>').join('')+'</div>';
        const topics=(data.topics||[]).map((item,index)=>'<label class="candidate-item"><input type="checkbox" data-candidate-topic="'+index+'" checked><span><b>'+continuityEscape(item.title||'未命名信息卡')+'</b><small>'+continuityEscape(item.current_state||item.background||'')+'</small></span></label>').join('');
        const todos=(data.todos||[]).map((item,index)=>'<label class="candidate-item"><input type="checkbox" data-candidate-todo="'+index+'" checked><span><b>'+continuityEscape(item.title||'未命名待办')+'</b><small>'+continuityEscape(item.details||'')+'</small></span></label>').join('');
        output.innerHTML=source+'<h4>信息卡候选</h4>'+(topics||'<p class="empty-state">无需建立信息卡</p>')+'<h4>待办候选</h4>'+(todos||'<p class="empty-state">无需建立待办</p>')+((topics||todos)?'<button class="btn btn-primary" onclick="confirmTopicTodoCandidates()">确认所选候选</button>':'');
    } catch(e) { output.innerHTML='<div class="error-state">'+continuityEscape(e.message)+'</div>'; }
}
async function confirmTopicTodoCandidates() {
    if(!_topicTodoCandidatePayload) return;
    const topics=(_topicTodoCandidatePayload.topics||[]).filter((_,index)=>document.querySelector('[data-candidate-topic="'+index+'"]')?.checked);
    const todos=(_topicTodoCandidatePayload.todos||[]).filter((_,index)=>document.querySelector('[data-candidate-todo="'+index+'"]')?.checked);
    await continuityJson('/api/product/topic-todo-candidates/confirm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({..._topicTodoCandidatePayload,topics,todos,confirm:'确认保存候选'})});
    closeContinuityCreateMenu(); await loadContinuitySide();
}
function _applyContinuitySettingsState(settings) {
    const s=settings||{};
    const recent=document.getElementById('continuityQuickRecentDays');
    if(recent) {
        const v=String(s.CONTINUITY_RECENT_DAYS||2);
        if([...recent.options].some(o=>o.value===v)) recent.value=v;
    }
    const sync=document.getElementById('summaryAutoSyncStatus');
    const org=document.getElementById('summaryOrganizerStatus');
    if(sync) sync.textContent=s.DAILY_SUMMARY_AUTO_ENABLED?'每日正式摘要：已开启':'每日正式摘要：手工';
    if(org) org.textContent=s.CONTINUITY_AUTO_ORGANIZE_ENABLED===false?'话题池 / 待办整理：关闭':'话题池 / 待办每日整理：开启';
}

function scrollContinuityCard(id) {
    document.getElementById(id)?.scrollIntoView({behavior:'smooth', block:'start'});
}

function _continuityNumber(value) {
    if(value===null||value===undefined||value==='') return '—';
    const number=Number(value);
    return Number.isFinite(number)?number.toLocaleString('zh-CN'):'—';
}

async function loadContinuityContextDashboard() {
    const total=document.getElementById('continuityTokenTotal');
    const bar=document.getElementById('continuityContextBar');
    const legend=document.getElementById('continuityContextLegend');
    const miniBar=document.getElementById('continuityContextMiniBar');
    const miniLegend=document.getElementById('continuityContextMiniLegend');
    const note=document.getElementById('continuityContextSourceNote');
    const integrity=document.getElementById('continuityContextIntegrity');
    const flow=document.getElementById('continuityContextHashFlow');
    const usageBox=document.getElementById('continuityContextUsage');
    if(!total||!bar||!legend||!miniBar||!miniLegend||!note||!integrity||!flow||!usageBox) return;
    try {
        const data=await continuityJson('/api/outbound-diagnostic');
        const item=(data.items||[])[0];
        if(!item) {
            total.textContent=data.capture_enabled?'尚无记录':'诊断捕获未开启';
            bar.innerHTML=''; legend.innerHTML=''; miniBar.innerHTML=''; miniLegend.textContent='尚无上下文构成记录'; integrity.innerHTML=''; flow.textContent='';
            note.textContent=data.capture_enabled?'发送一条聊天消息后，这里会显示真实上游结构。':'请在设置中明确开启“捕获最终上游结构”；这里不会用示例数据填充。';
            usageBox.textContent='尚无 provider usage。';
            return;
        }
        const ledger=item.context_ledger||{};
        const categories=(ledger.categories||[]).filter(row=>Number(row.chars||0)>0);
        const colors=['#d98caa','#b9a7e8','#a7dcc6','#f4db86','#a9d6f2','#e8a9c0','#c9bdf2','#bce8d7'];
        const charTotal=categories.reduce((sum,row)=>sum+Number(row.chars||0),0)||1;
        bar.innerHTML=categories.map((row,index)=>
            '<span style="width:'+Math.max(1,Number(row.chars||0)/charTotal*100).toFixed(2)+'%;background:'+colors[index%colors.length]+'" title="'+continuityEscape(row.label)+'"></span>'
        ).join('');
        legend.innerHTML=categories.map((row,index)=>
            '<div class="continuity-context-row"><span><i class="continuity-context-dot" style="background:'+colors[index%colors.length]+'"></i>'+continuityEscape(row.label)+'</span><b>'+_continuityNumber(row.chars)+' 字</b></div>'
        ).join('');
        miniBar.innerHTML=bar.innerHTML;
        miniLegend.textContent=categories.slice(0,4).map(row=>row.label+' '+_continuityNumber(row.chars)+'字').join(' · ') || '尚无上下文构成记录';
        const usage=item.provider_usage||null;
        const promptTokens=usage?.prompt_tokens;
        total.innerHTML=promptTokens!==null&&promptTokens!==undefined
            ? _continuityNumber(promptTokens)+' <span class="section-desc">prompt tokens</span>'
            : '约 '+_continuityNumber(ledger.final_message_estimated_tokens||0)+' <span class="section-desc">估算 tokens</span>';
        const source=item.incoming_system_segments||{};
        note.textContent=source.classification==='flattened_source_not_separable'
            ? '客户端已把多个来源揉进一个 role=system，来源不可再拆分。'
            : source.classification==='partially_split_by_known_markers'
                ? '只按已知标记拆出部分来源，其余仍不可细分。'
                : '本次没有可分类的客户端 System；以下仍展示实际发送链路。';
        const hashes=item.hash_chain||{};
        const integrityRows=[
            ['Gateway System Prompt',hashes.gateway_db_system_hash?'已加入':'无记录'],
            ['客户端 System',hashes.captured_client_system_hash
                ? (hashes.transmitted_client_system_hash?'已捕获 / 已透传':'已捕获 / 未透传')
                : '本轮未捕获'],
            ['合并基础 Prompt',hashes.merged_base_prompt_hash?'已生成':'无记录'],
            ['最终 outbound messages',hashes.final_outbound_messages_hash?'已生成':'无记录'],
            ['工具定义',hashes.tools_schema_hash?'已记录':'本轮没有或未记录'],
        ];
        integrity.innerHTML=integrityRows.map(([label,state])=>
            '<div><span>'+continuityEscape(label)+'</span><b>'+continuityEscape(state)+'</b></div>'
        ).join('');
        flow.textContent=[
            'gateway_db_system_hash: '+(hashes.gateway_db_system_hash||'[无]'),
            'captured_client_system_hash: '+(hashes.captured_client_system_hash||'[无]'),
            'transmitted_client_system_hash: '+(hashes.transmitted_client_system_hash||'[无]'),
            'merged_base_prompt_hash: '+(hashes.merged_base_prompt_hash||'[无]'),
            'final_outbound_messages_hash: '+(hashes.final_outbound_messages_hash||'[无]'),
            'final_outbound_layout_hash: '+(hashes.final_outbound_layout_hash||'[无]'),
            'tools_schema_hash: '+(hashes.tools_schema_hash||'[无]'),
        ].join('\n');
        usageBox.textContent=usage
            ? [
                'prompt_tokens: '+_continuityNumber(usage.prompt_tokens),
                'cache read: '+_continuityNumber(usage.cache_read_tokens??usage.cached_tokens),
                'completion_tokens: '+_continuityNumber(usage.completion_tokens),
                'total_tokens: '+_continuityNumber(usage.total_tokens),
                '', usage.accounting_note||'保留 provider 原始口径。'
              ].join('\n')
            : 'provider 尚未返回 usage。\n\n'+(ledger.estimate_note||'页面估算不等于 provider Token。');
    } catch(e) {
        total.textContent='读取失败'; bar.innerHTML=''; legend.innerHTML=''; miniBar.innerHTML=''; miniLegend.textContent='读取失败';
        note.textContent='无法读取最近上游诊断：'+e.message;
        integrity.innerHTML=''; flow.textContent=''; usageBox.textContent='';
    }
}
async function saveContinuityQuickSettings() {
    const days=parseInt(document.getElementById('continuityQuickRecentDays')?.value||'2',10);
    const payload={CONTINUITY_RECENT_DAYS:days};
    try {
        const resp=await fetch('/api/settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
        const data=await resp.json();
        if(!resp.ok||data.error) throw new Error(data.detail||data.error||('HTTP '+resp.status));
        const el=document.getElementById('continuityPreview');
        if(el) el.textContent='已保存：Rora 每轮读取最近 '+days+' 天；其他连续摘要与整理设置没有被改动。';
    } catch(e) {
        alert('连续摘要设置保存失败：'+e.message);
    }
}

async function loadContinuity() {
    try {
        await Promise.all([loadContinuityCore(),loadContinuitySide(),loadContinuitySettings()]);
        await loadContinuityContextDashboard();
    } catch(e) {
        const el=document.getElementById('continuityPreview');
        if(el) el.textContent='连续资料读取失败：'+e.message;
    }
}
async function loadContinuityCore() {
    const range=_calendarMonthRange();
    const diary=await continuityJson('/api/continuity/diary?start='+range.start+'&end='+range.end+'&limit=500');
    _continuityDiaryItems=diary.items||[];
    _calendarLoadedRanges.diary=range.start+'|'+range.end;
    await loadCalendarLayerContent(false,_calendarLayer!=='diary');
    if(!_continuitySelectedDate) _continuitySelectedDate=_beijingTodayYmd();
    if(!_continuityCalendarMonth) {
        const d=_parseYmd(_continuitySelectedDate);
        _continuityCalendarMonth=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1));
    }
    renderContinuityCalendar(); renderContinuitySelectedDay();
}
async function loadContinuitySide() {
    const [topics,todos]=await Promise.all([
        continuityJson('/api/continuity/topics?limit=200'),
        continuityJson('/api/continuity/todos?limit=300'),
    ]);
    _renderTopicPool(topics.items||[]); _renderTodos(todos.items||[]);
}
async function loadContinuitySettings() {
    const settingsResp=await fetch('/api/settings').then(response=>response.json());
    _applyContinuitySettingsState(settingsResp.settings||{});
}
async function previewDiaryDay(ymd) {
    const el=document.getElementById('continuityDayEntries');
    if(el) el.innerHTML='<div class="local-loading">正在核对当天原聊天和自然对话段…</div>';
    try {
        const data=await continuityJson('/api/product/diary/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({target_date:ymd})});
        if(!data.message_count) { if(el) el.innerHTML='<div class="summary-empty">这一天没有可核实的聊天来源。</div>'; return; }
        const mode=ymd===_beijingTodayYmd()?'same_day':'next_day';
        if(el) el.innerHTML='<div class="organize-preview"><b>'+Number(data.message_count)+' 条来源消息 · '+Number(data.segment_count)+' 个自然连续对话段</b><label>整理模式 <select id="diaryGenerateMode" class="input"><option value="same_day" '+(mode==='same_day'?'selected':'')+'>当天陆续</option><option value="next_day" '+(mode==='next_day'?'selected':'')+'>次日整理</option></select></label>'+(data.segments||[]).map(segment=>'<label><input type="checkbox" name="diarySegment" value="'+Number(segment.segment)+'" checked> '+continuityEscape(segment.start_time+'–'+segment.end_time)+' · '+Number(segment.message_count)+' 条</label>').join('')+'<div class="memory-actions"><button class="btn btn-primary" onclick="generateDiaryDay(\''+ymd+'\')">按所选对话段整理日记</button><button class="btn btn-neutral" onclick="addOrganizerDate(\''+ymd+'\',\'diary\')">加入整理进度</button></div></div>';
    } catch(e) { if(el) el.innerHTML='<div class="error-state">'+continuityEscape(e.message)+'</div>'; }
}
async function generateDiaryDay(ymd) {
    const segments=[...document.querySelectorAll('input[name="diarySegment"]:checked')].map(node=>Number(node.value));
    const mode=document.getElementById('diaryGenerateMode')?.value||(ymd===_beijingTodayYmd()?'same_day':'next_day');
    const data=await continuityJson('/api/product/diary/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({target_date:ymd,segments,mode})});
    _continuityDiaryItems=[..._continuityDiaryItems,...(data.items||[])]; renderContinuityCalendar(); renderContinuitySelectedDay();
}
async function generateDailySummary(ymd) {
    const data=await continuityJson('/api/product/daily-summaries/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({summary_date:ymd})});
    _dailySummaryItems=_dailySummaryItems.filter(item=>item.summary_date!==ymd); _dailySummaryItems.push(data.item);
    renderContinuityCalendar(); renderContinuitySelectedDay();
}
async function regenerateDailySummary(ymd) {
    if(!confirm('只使用这一天已核实的聊天与小摘要重新生成，并自动保存当前版本。继续？')) return;
    const data=await continuityJson('/api/product/daily-summaries/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({summary_date:ymd,replace:true})});
    _dailySummaryItems=_dailySummaryItems.filter(item=>item.summary_date!==ymd); _dailySummaryItems.push(data.item); renderContinuitySelectedDay();
}

let _organizerTasks=[];
let _organizerDraggedId=0;
async function loadOrganizerTasks() {
    const el=document.getElementById('organizerTaskList'); if(!el) return;
    try {
        const data=await continuityJson('/api/product/organizer-tasks');
        _organizerTasks=data.items||[];
        el.innerHTML=_organizerTasks.map(item=>'<article class="organizer-task" draggable="true" data-organizer-id="'+Number(item.id)+'" ondragstart="startOrganizerDrag(event,'+Number(item.id)+')" ondragover="event.preventDefault()" ondrop="dropOrganizerTask(event,'+Number(item.id)+')"><span class="organizer-drag" title="拖动调整顺序" aria-label="拖动调整顺序">⋮⋮</span><div><b>'+continuityEscape(item.target_date||'未指定日期')+' · '+continuityEscape(({diary:'日记',daily_summary:'每日摘要',topic_todo:'话题 / 待办'})[item.task_kind]||item.task_kind)+'</b><div class="form-hint">'+Number(item.source_message_count||0)+' 条 · '+continuityEscape(item.source_start_at||'')+' – '+continuityEscape(item.source_end_at||'')+' · '+continuityEscape(item.generator_model||'未指定模型')+'</div>'+(item.last_error?'<div class="error-state">'+continuityEscape(item.last_error)+'</div>':'')+'</div><div class="memory-actions"><span class="badge">'+continuityEscape(item.status)+'</span>'+(['waiting','failed','paused'].includes(item.status)?'<button class="btn btn-primary btn-sm" onclick="runOrganizerTask('+item.id+')">开始</button>':'')+(item.status==='paused'?'<button class="btn btn-success btn-sm" onclick="updateOrganizerTask('+item.id+',\'continue\')">继续</button>':(['waiting','processing'].includes(item.status)?'<button class="btn btn-neutral btn-sm" onclick="updateOrganizerTask('+item.id+',\'pause\')">暂停</button>':''))+'<button class="btn btn-danger btn-sm" onclick="updateOrganizerTask('+item.id+',\'remove\')">移除</button></div></article>').join('')||'<p class="empty-state">当前没有待整理日期。</p>';
    } catch(e) { el.innerHTML='<p class="error-state">'+continuityEscape(e.message)+'</p>'; }
}
async function addOrganizerDate(forcedDate='',forcedKind='') {
    const targetDate=forcedDate||document.getElementById('organizerDate')?.value;
    const taskKind=forcedKind||document.getElementById('organizerKind')?.value||'diary';
    if(!targetDate){ alert('请先选择日期。'); return; }
    const mode=taskKind==='diary'?(targetDate===_beijingTodayYmd()?'same_day':'next_day'):'';
    await continuityJson('/api/product/organizer-tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({target_date:targetDate,task_kind:taskKind,mode})});
    document.getElementById('organizerProgressPanel')?.setAttribute('open',''); await loadOrganizerTasks();
}
function startOrganizerDrag(event,id){_organizerDraggedId=Number(id);event.dataTransfer.effectAllowed='move';event.currentTarget.classList.add('dragging');}
async function dropOrganizerTask(event,targetId){
    event.preventDefault(); document.querySelectorAll('.organizer-task.dragging').forEach(node=>node.classList.remove('dragging'));
    const sourceIndex=_organizerTasks.findIndex(item=>Number(item.id)===_organizerDraggedId),targetIndex=_organizerTasks.findIndex(item=>Number(item.id)===Number(targetId));
    if(sourceIndex<0||targetIndex<0||sourceIndex===targetIndex) return;
    const reordered=[..._organizerTasks]; const [moved]=reordered.splice(sourceIndex,1); reordered.splice(targetIndex,0,moved); _organizerTasks=reordered;
    await continuityJson('/api/product/organizer-tasks/reorder',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({task_ids:reordered.map(item=>Number(item.id))})});
    _organizerDraggedId=0; await loadOrganizerTasks();
}
async function updateOrganizerTask(id,action,priority=null) {
    await continuityJson('/api/product/organizer-tasks/'+id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,priority})}); await loadOrganizerTasks();
}
async function runOrganizerTask(id) {
    await continuityJson('/api/product/organizer-tasks/'+id+'/run',{method:'POST'}); await loadOrganizerTasks(); await loadContinuityCore(); await loadContinuitySide();
}

async function previewCalendarMigrationFile(file) {
    if(!file) return;
    const text=await file.text(); const input=document.getElementById('calendarContentImport'); if(input) input.value=text;
    await previewCalendarMigration(file.name);
}
async function previewCalendarMigration(sourceName='') {
    const status=document.getElementById('calendarImportStatus');
    const kind=document.getElementById('calendarMigrationKind')?.value||'letters';
    const text=document.getElementById('calendarContentImport')?.value||'';
    try {
        const data=await continuityJson('/api/product/migrations/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,text,source_name:sourceName})});
        if(status) status.innerHTML='只读扫描：可识别 '+data.recognized+'，文件内重复 '+data.duplicates_in_source+'，无法解析 '+data.unparseable+'；日期 '+(data.date_start||'—')+' 至 '+(data.date_end||'—')+'。尚未写入。 <button class="btn btn-neutral btn-sm" type="button" onclick="prepareCalendarMigration()">建立快照并准备迁移</button>';
    } catch(e) { if(status) status.textContent='扫描失败：'+e.message; }
}
let _calendarMigrationBatch=null;
async function prepareCalendarMigration() {
    const status=document.getElementById('calendarImportStatus');
    const body={kind:document.getElementById('calendarMigrationKind')?.value||'letters',text:document.getElementById('calendarContentImport')?.value||'',source_name:document.getElementById('calendarContentFile')?.files?.[0]?.name||''};
    try {
        const data=await continuityJson('/api/product/migrations/prepare',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}); _calendarMigrationBatch=data;
        if(status) status.innerHTML='已保存迁移前快照。数据库已有重复 '+data.duplicates_existing+'，预计新增 '+data.estimated_new+'。 <button class="btn btn-primary btn-sm" type="button" onclick="applyCalendarMigration()">确认并写入</button>';
    } catch(e) { if(status) status.textContent='准备失败：'+e.message; }
}
async function applyCalendarMigration() {
    if(!_calendarMigrationBatch||!confirm('按当前预览写入 '+_calendarMigrationBatch.estimated_new+' 条？写入后可按批次回滚。')) return;
    const status=document.getElementById('calendarImportStatus');
    const data=await continuityJson('/api/product/migrations/'+_calendarMigrationBatch.batch_id+'/apply',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan_hash:_calendarMigrationBatch.plan_hash,confirm:'确认执行迁移'})});
    if(status) status.innerHTML='迁移完成：新增 '+data.inserted+'，跳过 '+data.skipped+'。 <button class="btn btn-danger btn-sm" type="button" onclick="rollbackCalendarMigration()">回滚本批次</button>';
}
async function rollbackCalendarMigration() {
    if(!_calendarMigrationBatch||!confirm('只软删除本批次新增内容，不影响原有资料。继续？')) return;
    const data=await continuityJson('/api/product/migrations/'+_calendarMigrationBatch.batch_id+'/rollback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan_hash:_calendarMigrationBatch.plan_hash,confirm:'确认回滚迁移'})});
    const status=document.getElementById('calendarImportStatus'); if(status) status.textContent='已回滚本批次：'+data.rolled_back+' 条。';
}

async function importCalendarContent(kind) {
    const status=document.getElementById('calendarImportStatus');
    const raw=document.getElementById('calendarContentImport')?.value||'';
    try {
        const items=JSON.parse(raw);
        const isLetters=kind==='letters';
        const url=isLetters?'/api/calendar/letters/import':'/api/calendar/daily-quotes/import';
        const confirmText=isLetters?'确认导入信件':'确认导入每天一句话';
        const data=await continuityJson(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items,confirm:confirmText})});
        if(status) status.textContent='已导入 '+data.inserted+' 条，跳过 '+data.skipped+' 条。';
        await selectCalendarLayer(isLetters?'letters':'quotes');
    } catch(e) {
        if(status) status.textContent='导入失败：'+e.message;
    }
}

async function createDiaryEntry() {
    const date=document.getElementById('diaryDate')?.value;
    const title=document.getElementById('diaryTitle')?.value.trim()||'';
    const content=document.getElementById('diaryContent')?.value.trim()||'';
    if(!date||!content){ alert('日期和正文不能为空。'); return; }
    await continuityJson('/api/continuity/diary',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({date_start:date,date_end:date,title,content})});
    document.getElementById('diaryContent').value=''; document.getElementById('diaryTitle').value='';
    loadContinuityCore();
}

function openContinuityEdit(kind,id) {
    const modal=document.getElementById('continuityEditModal'),fields=document.getElementById('continuityEditFields');
    if(!modal||!fields) return;
    const item=kind==='diary'?_continuityDiaryItems.find(x=>Number(x.id)===Number(id)):(kind==='daily_summary'?_dailySummaryItems.find(x=>Number(x.id)===Number(id)):(kind==='topic'?_continuityTopics.find(x=>Number(x.id)===Number(id)):_continuityTodos.find(x=>Number(x.id)===Number(id))));
    if(!item) return;
    modal.dataset.kind=kind; modal.dataset.itemId=String(id); modal.dataset.stableId=String(item.stable_id||item.topic_id||''); modal.dataset.deleted='false';
    document.getElementById('continuityEditTitle').textContent=kind==='diary'?'编辑日记':(kind==='daily_summary'?'编辑每日摘要':(kind==='topic'?'编辑信息卡':'编辑待办'));
    if(kind==='diary') fields.innerHTML='<label>日期<input id="continuityEditDate" class="input" type="date" value="'+continuityEscape(item.date_start||'')+'"></label><label>标题（可留空）<input id="continuityEditTitleValue" class="input" value="'+continuityEscape(item.title||'')+'"></label><label class="edit-wide">正文<textarea id="continuityEditContent" class="input" rows="12">'+continuityEscape(item.content||'')+'</textarea></label><label class="edit-wide"><input id="continuityEditMemory" type="checkbox" '+(item.include_in_memory!==false?'checked':'')+'> 保留，但允许参与 Rora 记忆</label>';
    else if(kind==='daily_summary') fields.innerHTML='<label>日期<input class="input" value="'+continuityEscape(item.summary_date||'')+'" disabled></label><label>标题<input id="continuityEditTitleValue" class="input" value="'+continuityEscape(item.title||'')+'"></label><label class="edit-wide">正文<textarea id="continuityEditContent" class="input" rows="14">'+continuityEscape(item.content||'')+'</textarea></label>';
    else if(kind==='topic') fields.innerHTML='<label>标题<input id="continuityEditTitleValue" class="input" value="'+continuityEscape(item.title||'')+'"></label><label>状态<select id="continuityEditStatus" class="input"><option value="active">进行中</option><option value="sleeping">暂时搁置</option><option value="completed">已完成</option><option value="archived">归档</option></select></label><label class="edit-wide">背景<textarea id="continuityEditBackground" class="input">'+continuityEscape(item.background||'')+'</textarea></label><label class="edit-wide">当前状态<textarea id="continuityEditContent" class="input">'+continuityEscape(item.current_state||'')+'</textarea></label><label class="edit-wide">已确认事实（每行一条）<textarea id="continuityEditFacts" class="input">'+continuityEscape((item.key_facts||[]).join('\n'))+'</textarea></label><label class="edit-wide">Rora 的理解<textarea id="continuityEditUnderstanding" class="input">'+continuityEscape(item.rora_understanding||'')+'</textarea></label><label class="edit-wide">AI 推断（每行一条，可能不准）<textarea id="continuityEditInferences" class="input">'+continuityEscape((item.ai_inferences||[]).join('\n'))+'</textarea></label>';
    else fields.innerHTML='<label>标题<input id="continuityEditTitleValue" class="input" value="'+continuityEscape(item.title||'')+'"></label><label>状态<select id="continuityEditStatus" class="input"><option value="pending">待完成</option><option value="needs_confirmation">待确认</option><option value="changed">已变更</option><option value="completed">已完成</option><option value="cancelled">已取消</option></select></label><label class="edit-wide">详情<textarea id="continuityEditContent" class="input">'+continuityEscape(item.details||'')+'</textarea></label><label>关联信息卡 ID（可留空）<input id="continuityEditTopic" class="input" value="'+continuityEscape(item.topic_id||'')+'"></label>';
    const status=document.getElementById('continuityEditStatus'); if(status) status.value=item.status;
    const del=document.getElementById('continuityDeleteButton'); if(del){del.textContent='移到回收站';del.className='btn btn-danger';}
    modal.style.display='flex';
}
function closeContinuityEdit(){const modal=document.getElementById('continuityEditModal');if(modal)modal.style.display='none';}
async function saveContinuityEdit() {
    const modal=document.getElementById('continuityEditModal'); const kind=modal?.dataset.kind,id=Number(modal?.dataset.itemId||0),stable=modal?.dataset.stableId||'';
    if(kind==='diary') await continuityJson('/api/continuity/diary/'+id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({date_start:document.getElementById('continuityEditDate')?.value,title:document.getElementById('continuityEditTitleValue')?.value,content:document.getElementById('continuityEditContent')?.value,include_in_memory:document.getElementById('continuityEditMemory')?.checked,reason:'manual_edit'})});
    else if(kind==='daily_summary') await continuityJson('/api/product/daily-summaries/'+id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:document.getElementById('continuityEditTitleValue')?.value,content:document.getElementById('continuityEditContent')?.value})});
    else if(kind==='topic') await continuityJson('/api/continuity/topics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic_id:stable,title:document.getElementById('continuityEditTitleValue')?.value,background:document.getElementById('continuityEditBackground')?.value,current_state:document.getElementById('continuityEditContent')?.value,key_facts:(document.getElementById('continuityEditFacts')?.value||'').split('\n').map(x=>x.trim()).filter(Boolean),rora_understanding:document.getElementById('continuityEditUnderstanding')?.value,ai_inferences:(document.getElementById('continuityEditInferences')?.value||'').split('\n').map(x=>x.trim()).filter(Boolean),status:document.getElementById('continuityEditStatus')?.value,reason:'manual_edit'})});
    else await continuityJson('/api/continuity/todos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({stable_id:stable,title:document.getElementById('continuityEditTitleValue')?.value,details:document.getElementById('continuityEditContent')?.value,status:document.getElementById('continuityEditStatus')?.value,topic_id:document.getElementById('continuityEditTopic')?.value||null,reason:'manual_edit'})});
    closeContinuityEdit(); if(kind==='diary'||kind==='daily_summary') await loadContinuityCore(); else await loadContinuitySide();
}
async function softDeleteContinuityEdit() {
    const modal=document.getElementById('continuityEditModal'); const kind=modal?.dataset.kind,id=Number(modal?.dataset.itemId||0),stable=modal?.dataset.stableId||'',undo=modal?.dataset.deleted==='true';
    if(kind==='diary') await continuityJson('/api/continuity/diary/'+id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:undo?'active':'deleted',reason:undo?'undo_delete':'soft_delete'})});
    else if(kind==='daily_summary') await continuityJson('/api/product/daily-summaries/'+id+'/delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({deleted:!undo})});
    else if(kind==='topic') {const item=_continuityTopics.find(x=>Number(x.id)===id)||{};await continuityJson('/api/continuity/topics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic_id:stable,title:item.title||document.getElementById('continuityEditTitleValue')?.value,status:undo?'active':'deleted',reason:undo?'undo_delete':'soft_delete'})});}
    else {const item=_continuityTodos.find(x=>Number(x.id)===id)||{};const payload={stable_id:stable,title:item.title||document.getElementById('continuityEditTitleValue')?.value,status:item.status||'pending',deleted:!undo,reason:undo?'undo_delete':'soft_delete'};if(item.details!==undefined)payload.details=item.details;await continuityJson('/api/continuity/todos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});}
    modal.dataset.deleted=undo?'false':'true'; const button=document.getElementById('continuityDeleteButton'); if(button){button.textContent=undo?'移到回收站':'撤销删除';button.className=undo?'btn btn-danger':'btn btn-success';}
    if(kind==='diary'||kind==='daily_summary') await loadContinuityCore(); else await loadContinuitySide();
}

async function regenerateDiaryEntry(id) {
    if(!confirm('只会使用这篇日记已核实的原始消息来源重生成，并自动保留当前版本。继续？')) return;
    const el=document.getElementById('continuityPreview');
    if(el) el.textContent='正在从已核实原文重生成…';
    try {
        const data=await continuityJson('/api/continuity/diary/'+id+'/regenerate',{method:'POST'});
        if(el) el.textContent='重生成完成。来源消息：'+(data.source_message_ids||[]).join('、');
        loadContinuityCore();
    } catch(e){ if(el) el.textContent='重生成失败：'+e.message; }
}

async function createTopicCard() {
    const title=document.getElementById('topicTitle')?.value.trim()||'';
    const state=document.getElementById('topicState')?.value.trim()||'';
    const next=(document.getElementById('topicNext')?.value||'').split('｜').map(x=>x.trim()).filter(Boolean);
    if(!title){ alert('主题标题不能为空。'); return; }
    await continuityJson('/api/continuity/topics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title,current_state:state,next_steps:next,status:'active'})});
    document.getElementById('topicTitle').value=''; document.getElementById('topicState').value=''; document.getElementById('topicNext').value='';
    loadContinuitySide();
}

async function setTopicStatus(topicId,title,status) {
    await continuityJson('/api/continuity/topics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic_id:topicId,title,status})});
    loadContinuitySide();
}

async function createTodoItem() {
    const title=document.getElementById('todoTitle')?.value.trim()||'';
    const details=document.getElementById('todoDetails')?.value.trim()||'';
    const status=document.getElementById('todoStatus')?.value||'pending';
    if(!title){ alert('待办标题不能为空。'); return; }
    await continuityJson('/api/continuity/todos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title,details,status})});
    document.getElementById('todoTitle').value=''; document.getElementById('todoDetails').value='';
    loadContinuitySide();
}

async function setTodoStatus(stableId,title,details,status) {
    await continuityJson('/api/continuity/todos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({stable_id:stableId,title,details,status})});
    loadContinuitySide();
}

async function showContinuityVersions(kind,id) {
    try {
        const data=await continuityJson('/api/continuity/'+kind+'/'+id+'/versions');
        openVersionDrawer(kind,id,data.items||[]);
    } catch(e){ alert('读取版本失败：'+e.message); }
}

function openVersionDrawer(kind,id,items) {
    const modal=document.getElementById('versionDrawerModal');
    const list=document.getElementById('versionDrawerList');
    if(!modal||!list) return;
    modal.dataset.kind=kind; modal.dataset.itemId=String(id);
    list.innerHTML=(items||[]).map((version,index)=>{
        const snap=version.snapshot||{};
        const body=snap.content||snap.current_state||snap.details||'';
        const label=index===0?'上一版':(index===items.length-1?'最初版':'v'+version.version);
        return '<details class="version-row"><summary><span>'+continuityEscape(label)+' · '+continuityEscape(version.reason||'保存')+'</span><time>'+continuityEscape(version.created_at||'')+'</time></summary><div class="version-body">'+continuityEscape(body||'这一版没有正文')+'</div><button class="btn btn-danger btn-sm" type="button" onclick="restoreContinuityVersion(\''+kind+'\','+id+','+Number(version.version)+')">恢复此版</button></details>';
    }).join('')||'<p class="empty-state">还没有历史版本。</p>';
    modal.style.display='flex';
}
function closeVersionDrawer(){ const el=document.getElementById('versionDrawerModal'); if(el) el.style.display='none'; }
async function restoreContinuityVersion(kind,id,version) {
    if(!confirm('恢复 v'+version+'？恢复前的当前内容会先保存。')) return;
    const url=kind==='daily_summary'?'/api/product/daily-summaries/'+id+'/restore/'+version:'/api/continuity/'+kind+'/'+id+'/restore/'+version;
    await continuityJson(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirm:'确认恢复版本'})});
    closeVersionDrawer(); await loadContinuityCore();
}

async function showDailySummaryVersions(id) {
    const data=await continuityJson('/api/product/daily-summaries/'+id+'/versions');
    openVersionDrawer('daily_summary',id,data.items||[]);
}

async function openSourceViewer(kind,id) {
    const modal=document.getElementById('sourceViewerModal');
    const meta=document.getElementById('sourceViewerMeta');
    const list=document.getElementById('sourceViewerMessages');
    if(!modal||!meta||!list) return;
    modal.style.display='flex'; meta.textContent='正在读取已绑定来源…'; list.innerHTML='<div class="local-loading">正在读取</div>';
    try {
        const data=await continuityJson('/api/product/sources/'+kind+'/'+id);
        meta.textContent=(data.source_session_id||'未知 session')+' · '+Number(data.message_count||0)+' 条来源消息';
        list.innerHTML=(data.messages||[]).map((message,index)=>'<article class="source-message '+continuityEscape(message.role||'')+'"'+(index===0?' data-first-source="true"':'')+'><header><b>'+continuityEscape(message.role==='user'?'Sasa':'Rora')+'</b><time>'+continuityEscape(message.created_at||'')+'</time></header><div>'+continuityEscape(message.content||'')+'</div><small>#'+Number(message.id||0)+'</small></article>').join('')||'<p class="empty-state">这条历史资料的来源无法确认，已标记为 source_unknown，不会伪造消息 ID。</p>';
        list.querySelector('[data-first-source="true"]')?.scrollIntoView({block:'start'});
    } catch(e) { meta.textContent='读取失败'; list.innerHTML='<p class="error-state">'+continuityEscape(e.message)+'</p>'; }
}
function closeSourceViewer(){ const el=document.getElementById('sourceViewerModal'); if(el) el.style.display='none'; }

async function runContinuityOrganizerNow() {
    const el=document.getElementById('continuityPreview');
    if(el) el.textContent='正在整理检查点之后的新增聊天…';
    try {
        const data=await continuityJson('/api/continuity/organize-now',{method:'POST'});
        if(el) el.textContent='增量整理结果：\n'+JSON.stringify(data,null,2);
        loadContinuity();
    } catch(e) {
        if(el) el.textContent='整理失败：'+e.message;
    }
}

async function previewContinuityContext() {
    const data=await continuityJson('/api/continuity/context-preview');
    const reasonLabel={character_budget:'超过字符预算',not_injected_by_product_design:'产品设计不自动注入',replaced_by_daily_summary:'已由正式每日摘要替代',outside_recent_window:'超出最近天数窗口',strict_suffix_mismatch:'严格尾部校验失败，已安全回退',no_tracked_chunks:'无可追溯小摘要'};
    const omitted=(data.omitted||[]).map(x=>x.kind+(x.id?' #'+x.id:'')+'：'+(reasonLabel[x.reason]||x.reason||'未带入')).join('\n');
    document.getElementById('continuityPreview').textContent=
        '当前注入开关：'+(data.enabled?'开启':'关闭')+
        '\n北京时间范围：'+(data.window_start||'未读取')+' 至 '+(data.window_end||'')+
        '\n实际带入日期：'+((data.included_dates||[]).join('、')||'无')+
        '\n字符 / Token 估算：'+(data.total_context_chars??data.chars)+' 字 / 约 '+data.estimated_tokens+' tokens'+
        '\n实际摘要来源：legacy '+(data.candidate_counts?.legacy_summary_prefix||0)+'，每日正式摘要 '+(data.candidate_counts?.daily_summary||0)+'，未收口小摘要 '+(data.candidate_counts?.summary_chunk||0)+
        '\n持续资料：话题 '+(data.candidate_counts?.topic||0)+'，待办 '+(data.candidate_counts?.todo||0)+'，日记默认不注入'+
        (omitted?'\n\n未带入及原因：\n'+omitted:'')+'\n\n实际上下文：\n'+(data.text||'[空]');
}

async function previewSummaryDiaryImport() {
    const data=await continuityJson('/api/continuity/summary-import/preview',{method:'POST'});
    document.getElementById('continuityPreview').textContent='可识别 '+data.count+' 个明确日期段。预览不写数据库。\n\n'+
        (data.sections||[]).map(x=>x.date_start+(x.date_end!==x.date_start?' 至 '+x.date_end:'')+' · '+x.title+'\n'+x.content).join('\n\n');
}

async function executeSummaryDiaryImport() {
    if(!confirm('只导入当前摘要中带明确日期标题的段落；不会修改摘要，也不会猜来源消息 ID。继续？')) return;
    const data=await continuityJson('/api/continuity/summary-import/execute',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({confirm:'确认导入日历'})});
    document.getElementById('continuityPreview').textContent='导入完成：识别 '+data.sections+'，新增 '+data.inserted+'，已存在跳过 '+data.skipped+'。';
    loadContinuity();
}

// ============================================
// 设置面板
// ============================================

let _settingsLoaded = false;
let _modelList = [];
let _activeSettingsGroup = 'home';

const _SETTINGS_GROUP_LABELS = {
    chat_models: '聊天与模型',
    memory: '记忆与上下文',
    summary_diary: '摘要与日记',
    calendar_longterm: '日历与长期资料',
    io: '生活感知 IO',
    client: '客户端兼容',
    advanced: '高级 / 调试',
    protection: '系统保护',
};

const _SETTINGS_MODULE_DESCRIPTIONS = {
    '重要经历卡': '控制自动生成的检查时间与静默窗口。',
    '重要经历回想': '控制经历卡是否召回以及最少间隔轮数。',
    '摘要异常提醒': '控制摘要连续失败后何时提醒。',
    'Rora 自动读取': '分开控制正式每日摘要、日记、话题与待办。',
    '生活感知（IO）': '分开控制外部状态的接收与聊天注入。',
    '召回字符预算': '调整普通记忆与经历卡的共享上下文预算。',
    '向量搜索': '配置向量检索接口、模型与维度。',
    '搜索权重': '调整关键词、语义、重要度与时间权重。',
    '记忆二次排序（可选）': '使用专用模型对候选记忆再排序。',
    '让支持工具调用的客户端主动查记忆（MCP）': '控制只读记忆查询工具是否可用。',
};

function _settingsValue(id) {
    const el = document.getElementById(id);
    if (!el) return '';
    if (el.type === 'checkbox') return el.checked;
    if (el.tagName === 'SELECT') return el.selectedOptions[0]?.textContent?.trim() || el.value;
    return String(el.value || '').trim();
}

function _settingsOnOff(id) {
    return _settingsValue(id) ? '已开启' : '已关闭';
}

function _settingsModuleState(card) {
    if (card.querySelector('#set-EXPERIENCE_CARD_AUTO_GENERATE')) return _settingsOnOff('set-EXPERIENCE_CARD_AUTO_GENERATE') + ' · ' + _settingsValue('set-EXPERIENCE_CARD_AUTO_POLL_MINUTES') + '检查';
    if (card.querySelector('#set-EXPERIENCE_RECALL_ENABLED')) return _settingsOnOff('set-EXPERIENCE_RECALL_ENABLED') + ' · 成功召回至少间隔 ' + (_settingsValue('set-EXPERIENCE_RECALL_EVERY_ROUNDS') || '—') + ' 轮';
    if (card.querySelector('#set-SUMMARY_ALERTS_ENABLED')) return _settingsOnOff('set-SUMMARY_ALERTS_ENABLED') + ' · 连续失败 ' + (_settingsValue('set-SUMMARY_ALERT_AFTER_FAILURES') || '—') + ' 次后提醒';
    if (card.querySelector('#set-CONTINUITY_CONTEXT_ENABLED')) return _settingsOnOff('set-CONTINUITY_CONTEXT_ENABLED') + ' · 最近 ' + (_settingsValue('set-CONTINUITY_RECENT_DAYS') || '0') + ' 天';
    if (card.querySelector('#set-IO_CONTEXT_INGEST_ENABLED')) return _settingsOnOff('set-IO_CONTEXT_INGEST_ENABLED') + ' · ' + (_settingsValue('set-IO_CONTEXT_INGEST_INTERVAL_SECONDS') || '由设备决定');
    if (card.querySelector('#set-SHARED_RECALL_BUDGET_ENABLED')) return _settingsOnOff('set-SHARED_RECALL_BUDGET_ENABLED') + ' · 总上限 ' + (_settingsValue('set-SHARED_RECALL_MAX_CHARS') || '0') + ' 字';
    if (card.querySelector('#set-MEMORY_VECTOR_ENABLED')) return _settingsOnOff('set-MEMORY_VECTOR_ENABLED') + ' · ' + (_settingsValue('set-EMBEDDING_MODEL') || '未设置模型');
    if (card.querySelector('#set-MEMORY_RERANK_ENABLED')) return _settingsOnOff('set-MEMORY_RERANK_ENABLED') + ' · ' + (_settingsValue('set-MEMORY_RERANK_MODEL') || '未设置排序模型');
    if (card.querySelector('#set-MCP_READONLY_ENABLED')) return _settingsOnOff('set-MCP_READONLY_ENABLED') + ' · 只读查询';
    if (card.querySelector('#set-MEMORY_HW_KEYWORD')) return '关键词 ' + (_settingsValue('set-MEMORY_HW_KEYWORD') || '—') + ' · 语义 ' + (_settingsValue('set-MEMORY_HW_SEMANTIC') || '—');
    const checkbox = card.querySelector('input[type="checkbox"]');
    const value = card.querySelector('select, input[type="number"], input[type="text"]');
    if (checkbox) return (checkbox.checked ? '已开启' : '已关闭') + (value?.value ? ' · ' + String(value.value).slice(0, 32) : '');
    if (value?.value) return '当前：' + String(value.value).slice(0, 38);
    return '点击展开完整设置';
}

function _refreshSettingsModuleSummaries() {
    document.querySelectorAll('.settings-module-card').forEach(card => {
        const state = card.querySelector('.settings-module-state');
        if (state) state.textContent = _settingsModuleState(card);
    });
}

function _setSettingsModuleExpanded(card, expanded) {
    const body = card.querySelector('.settings-module-body');
    const toggle = card.querySelector('.settings-module-toggle');
    if (!body || !toggle) return;
    card.classList.toggle('settings-module-expanded', expanded);
    body.hidden = !expanded;
    toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
}

function _prepareSettingsModules() {
    if (document.getElementById('settingsModulesGrid')) return;
    const section = document.getElementById('section-settings');
    if (!section) return;
    const cards = [...section.querySelectorAll(':scope > .settings-card')];
    if (!cards.length) return;
    const grid = document.createElement('div');
    grid.id = 'settingsModulesGrid';
    grid.className = 'settings-modules-grid';
    section.insertBefore(grid, cards[0]);
    cards.forEach(card => {
        if (card.id === 'promptSafetyCard') {
            card.classList.add('settings-module-static');
            grid.appendChild(card);
            return;
        }
        const heading = card.querySelector(':scope > .settings-group-title');
        const title = heading?.textContent?.trim() || '设置模块';
        const sourceDescription = card.querySelector(':scope > .section-desc')?.textContent?.trim();
        const description = _SETTINGS_MODULE_DESCRIPTIONS[title]
            || (sourceDescription ? sourceDescription.split(/[。！？]/)[0].slice(0, 52) + '。' : '点击展开完整设置。');
        const nodes = [...card.childNodes].filter(node => node !== heading);
        card.textContent = '';
        card.classList.add('settings-module-card');
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'settings-module-toggle';
        toggle.innerHTML = '<span class="settings-module-heading"><b></b><span class="settings-module-state"></span><small></small></span><span class="settings-module-chevron" aria-hidden="true">›</span>';
        toggle.querySelector('b').textContent = title;
        toggle.querySelector('small').textContent = description;
        toggle.addEventListener('click', () => _setSettingsModuleExpanded(card, !card.classList.contains('settings-module-expanded')));
        const body = document.createElement('div');
        body.className = 'settings-module-body';
        body.hidden = true;
        nodes.forEach(node => body.appendChild(node));
        card.append(toggle, body);
        grid.appendChild(card);
    });
    grid.addEventListener('input', _refreshSettingsModuleSummaries);
    grid.addEventListener('change', _refreshSettingsModuleSummaries);
    _refreshSettingsModuleSummaries();
}

function switchSettingsGroup(group) {
    _prepareSettingsModules();
    _activeSettingsGroup = _SETTINGS_GROUP_LABELS[group] ? group : 'home';
    const isHome = _activeSettingsGroup === 'home';
    const home = document.getElementById('settingsCategoryHome');
    const detailHeader = document.getElementById('settingsDetailHeader');
    const saveBar = document.getElementById('settingsSaveBar');
    const title = document.getElementById('settingsDetailTitle');
    const select = document.getElementById('settingsCategorySelect');
    if (home) home.hidden = !isHome;
    if (detailHeader) detailHeader.hidden = isHome;
    if (saveBar) saveBar.hidden = isHome;
    if (title && !isHome) title.textContent = _SETTINGS_GROUP_LABELS[_activeSettingsGroup];
    if (select && !isHome) select.value = _activeSettingsGroup;
    document.querySelectorAll('[data-settings-group]').forEach(card => {
        const groups = String(card.dataset.settingsGroup || '').split(/\s+/);
        card.hidden = isHome || !groups.includes(_activeSettingsGroup);
        if (!card.hidden && card.classList.contains('settings-module-card')) _setSettingsModuleExpanded(card, false);
    });
    _refreshSettingsModuleSummaries();
    document.getElementById('section-settings')?.scrollIntoView({block: 'start'});
}

// 所有需要读写的字段 key（开源版：EMBEDDING_API_KEY + EMBEDDING_BASE_URL）
const _SETTINGS_FIELDS = {
    str: ['API_BASE_URL', 'API_KEY', 'DEFAULT_MODEL', 'MEMORY_API_BASE_URL', 'MEMORY_API_KEY', 'MEMORY_MODEL', 'MEMORY_API_THINKING', 'MEMORY_RERANK_MODEL', 'MEMORY_QUERY_ALIASES_JSON',
          'CACHE_SUMMARY_MODEL', 'SUMMARY_API_BASE_URL', 'SUMMARY_API_KEY', 'CACHE_PARTITION_TRIGGER', 'EMBEDDING_API_KEY', 'EMBEDDING_BASE_URL', 'EMBEDDING_MODEL', 'REASONING_EFFORT',
         'role_display_user', 'role_display_assistant', 'DAILY_SUMMARY_AUTO_TIME', 'DAILY_SUMMARY_MODEL', 'DIARY_AUTO_MODE', 'DIARY_AUTO_TIME', 'DIARY_MODEL'],
    int: ['MAX_MEMORIES_INJECT', 'MEMORY_EXTRACT_INTERVAL', 'PUSH_MAX_PER_DAY', 'PUSH_HARD_MINIMUM_MINUTES', 'PUSH_NORMAL_MIN_MINUTES', 'SUMMARY_ALERT_AFTER_FAILURES', 'SUMMARY_ALERT_COOLDOWN_HOURS', 'EXPERIENCE_CARD_AUTO_SILENCE_MINUTES', 'EXPERIENCE_CARD_AUTO_POLL_MINUTES', 'EXPERIENCE_RECALL_EVERY_ROUNDS', 'SHARED_RECALL_MAX_CHARS', 'SHARED_RECALL_CARD_MAX_CHARS', 'CACHE_PARTITION_X', 'CACHE_PARTITION_WINDOW', 'CACHE_SUMMARY_BUDGET_CHARS', 'SUMMARY_KEEP_RECENT', 'EMBEDDING_DIM', 'IO_CONTEXT_INGEST_INTERVAL_SECONDS', 'IO_CONTEXT_CHAT_EVERY_ROUNDS', 'IO_CONTEXT_CHAT_MAX_CHARS', 'CONTINUITY_RECENT_DAYS', 'CONTINUITY_MAX_CHARS', 'CONTINUITY_AUTO_POLL_MINUTES', 'CONTINUITY_AUTO_SILENCE_MINUTES', 'DIARY_AUTO_SILENCE_MINUTES'],
    float: ['MIN_SCORE_THRESHOLD'],
    bool: ['MEMORY_ENABLED', 'MEMORY_EXTRACT_ENABLED', 'MEMORY_PINNED_ENABLED', 'MEMORY_RERANK_ENABLED', 'MEMORY_DEDUP_ENABLED', 'MCP_READONLY_ENABLED', 'EXPERIENCE_CARD_AUTO_GENERATE', 'EXPERIENCE_RECALL_ENABLED', 'SHARED_RECALL_BUDGET_ENABLED', 'CACHE_PARTITION_ENABLED', 'CLIENT_BASE_SYSTEM_PASSTHROUGH', 'CLIENT_WORLDBOOK_PASSTHROUGH', 'CLIENT_ARU_COMPONENTS_PASSTHROUGH', 'CLIENT_SYSTEM_CAPTURE', 'OUTBOUND_DIAGNOSTIC_CAPTURE', 'CHAT_API_ENABLED', 'SUMMARY_ALERTS_ENABLED', 'HEALTH_PUSH_ENABLED', 'STATUS_PUSH_ENABLED', 'IO_CONTEXT_INGEST_ENABLED', 'IO_CONTEXT_CHAT_ENABLED', 'CONTINUITY_CONTEXT_ENABLED', 'CONTINUITY_INCLUDE_TOPICS', 'CONTINUITY_INCLUDE_TODOS', 'CONTINUITY_AUTO_ORGANIZE_ENABLED', 'DAILY_SUMMARY_AUTO_ENABLED', 'DIARY_AUTO_ENABLED', 'SHADOW_MIND_RULES_ENABLED', 'MEMORY_VECTOR_ENABLED', 'FORCE_STREAM'],
    range: ['MEMORY_HW_KEYWORD', 'MEMORY_HW_SEMANTIC', 'MEMORY_HW_IMPORTANCE',
            'MEMORY_HW_RECENCY', 'MEMORY_SEMANTIC_THRESHOLD'],
};

const _MODEL_COMBOS = ['DEFAULT_MODEL', 'MEMORY_MODEL', 'CACHE_SUMMARY_MODEL'];

// 触发模式联动：time模式才显示时间窗口字段
function _togglePartitionWindow(trigger) {
    const el = document.getElementById('field-CACHE_PARTITION_WINDOW');
    if (el) el.style.display = trigger === 'time' ? '' : 'none';
}

async function previewExperienceRecall() {
    const query = document.getElementById('experienceRecallTestQuery')?.value.trim();
    const output = document.getElementById('experienceRecallTestResult');
    if (!output) return;
    if (!query) { output.textContent = '先输入一个具体线索。'; return; }
    output.textContent = '正在只读查询已批准的经历卡…';
    try {
        const response = await fetch('/api/experience-cards/recall-preview', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({query}),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'HTTP ' + response.status);
        if (!data.matches) {
            output.textContent = '没有匹配的已批准、AI可见经历卡。检查卡片的标题或「关键线索」是否包含这段准确文字。';
            return;
        }
        output.textContent = '匹配到 ' + data.matches + ' 张（预览最多显示2张）：\n' +
            data.cards.map(card => '· ' + card.title + '；命中：' +
                card.matching_cues.join('、')).join('\n') +
            '\n预览不会修改冷却状态；正式聊天仍受设置开关与轮次间隔限制。';
    } catch (error) {
        output.textContent = '预览失败：' + error.message;
    }
}

async function loadSettings() {
    try {
        const resp = await fetch('/api/settings');
        const data = await resp.json();
        if (data.error) { showSettingsMsg('error', '加载失败: ' + data.error); return; }
        const s = data.settings;
        const dailyLast=document.getElementById('dailySummaryAutoLastResult');
        const diaryLast=document.getElementById('diaryAutoLastResult');
        if(dailyLast) dailyLast.textContent=s.DAILY_SUMMARY_AUTO_LAST_RESULT||'尚未运行';
        if(diaryLast) diaryLast.textContent=s.DIARY_AUTO_LAST_RESULT||'尚未运行';

        // 字符串字段
        _SETTINGS_FIELDS.str.forEach(k => {
            const el = document.getElementById('set-' + k);
            if (el) el.value = s[k] || '';
        });
        // 打码字段提示
        ['API_KEY', 'MEMORY_API_KEY', 'EMBEDDING_API_KEY', 'SUMMARY_API_KEY'].forEach(k => {
            const hint = document.getElementById('set-' + k + '-hint');
            if (hint && s[k]) hint.textContent = '当前: ' + s[k];
        });
        // 整数
        _SETTINGS_FIELDS.int.forEach(k => {
            const el = document.getElementById('set-' + k);
            if (el) {
                if (el.tagName === 'SELECT' && ![...el.options].some(option => option.value === String(s[k]))) {
                    const option = document.createElement('option');
                    option.value = String(s[k]);
                    option.textContent = String(s[k]) + ' 分钟（当前自定义值）';
                    el.appendChild(option);
                }
                el.value = s[k];
            }
        });
        // 浮点
        _SETTINGS_FIELDS.float.forEach(k => {
            const el = document.getElementById('set-' + k);
            if (el) el.value = s[k];
        });
        // 布尔（checkbox）
        _SETTINGS_FIELDS.bool.forEach(k => {
            const el = document.getElementById('set-' + k);
            if (el) el.checked = !!s[k];
        });
        // 滑块
        _SETTINGS_FIELDS.range.forEach(k => {
            const el = document.getElementById('set-' + k);
            if (el) { el.value = s[k]; updateSliderVal(k); }
        });
        // REASONING_EFFORT 下拉
        const reEl = document.getElementById('set-REASONING_EFFORT');
        if (reEl) reEl.value = s.REASONING_EFFORT || '';

        // CACHE_PARTITION_TRIGGER 下拉 + 联动时间窗口字段
        const triggerEl = document.getElementById('set-CACHE_PARTITION_TRIGGER');
        if (triggerEl) {
            triggerEl.value = s.CACHE_PARTITION_TRIGGER || 'rounds';
            _togglePartitionWindow(triggerEl.value);
            triggerEl.onchange = () => _togglePartitionWindow(triggerEl.value);
        }

        // 加载模型列表（首次）
        if (!_settingsLoaded) loadModelList();
        _settingsLoaded = true;
        _refreshSettingsModuleSummaries();
    } catch (e) {
        showSettingsMsg('error', '加载设置失败: ' + e.message);
    }
}

async function loadClientSystemDiagnostic() {
    const el = document.getElementById('client-system-diagnostic');
    if (!el) return;
    el.textContent = '读取中…';
    try {
        const resp = await fetch('/api/client-system-diagnostic');
        const data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || ('HTTP ' + resp.status));
        const last = data.last || {};
        if (!last.captured_at) {
            el.textContent = '还没有捕获到客户端 System。先开启“捕获最近一次客户端 System”，保存设置后，从想检查的客户端发送一条消息。';
            return;
        }
        const seg = last.segments || {};
        const sourceState = seg.classification === 'flattened_source_not_separable'
            ? '客户端已合并为一个 role=system，来源不可再拆分'
            : seg.classification === 'partially_split_by_known_markers'
                ? '仅按已知标记拆出部分来源；其余内容仍不可细分'
                : '本次没有客户端 System';
        const loreState = seg.world_lore_subtype === 'present_but_persistent_vs_keyword_unknown'
            ? '已识别 World lore，但无法判断常驻或关键词命中'
            : '未识别到带标记的 World lore';
        el.textContent =
            '网关本地 System Prompt：' + (data.gateway_local_chars ?? 0) + ' 字\n' +
            '客户端未分类 System 透传：' + (data.base_passthrough ? '开启' : '关闭') + '\n' +
            'World lore：' + (data.worldbook_passthrough ? '开启' : '关闭') + '\n' +
            'Aru 组件说明：' + (data.aru_components_passthrough ? '开启' : '关闭') + '\n' +
            '捕获：' + (data.capture_enabled ? '开启' : '关闭') + '\n' +
            '来源状态：' + sourceState + '\n' +
            '世界书状态：' + loreState + '\n' +
            '时间：' + last.captured_at + '\n' +
            '数量：' + (last.count ?? 0) + ' 条\n' +
            '总字符：' + (last.chars ?? 0) + '\n' +
            '可识别分段：未分类/揉平 ' + (seg.unclassified_chars ?? seg.base_chars ?? 0) +
                ' / World lore ' + (seg.world_lore_chars ?? 0) +
                ' / Aru 组件 ' + (seg.aru_component_chars ?? 0) + '\n' +
            ((seg.notes || []).length ? '说明：' + seg.notes.join('；') + '\n' : '') +
            'Hash：' + (last.hash || '') + '\n\n' +
            (last.content || '[空]');
    } catch (e) {
        el.textContent = '读取失败：' + e.message;
    }
}

async function loadOutboundDiagnostic() {
    const el = document.getElementById('outbound-diagnostic');
    if (!el) return;
    el.textContent = '读取中…';
    try {
        const resp = await fetch('/api/outbound-diagnostic', {cache:'no-store'});
        const data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || ('HTTP ' + resp.status));
        const items = Array.isArray(data.items) ? data.items : [];
        if (!items.length) {
            el.textContent = '还没有最终上游结构记录。发送一条聊天消息后再查看。';
            return;
        }
        el.textContent = items.map((item, idx) => {
            const cache = item.cache || {};
            const params = item.generation_params || {};
            const recall = item.memory_recall || {};
            const ledger = item.context_ledger || {};
            const usage = item.provider_usage || null;
            const systemSource = item.incoming_system_segments || {};
            const lines = [
                '—— #' + (idx + 1) + ' ' + (item.captured_at || '') + ' ——',
                'UA: ' + (item.user_agent || '[空]'),
                '参数: ' + JSON.stringify(params),
                '结构: mode=' + (cache.mode ?? '?') +
                    ' / summary=' + (cache.summary_chars ?? '?') +
                    ' / A=' + (cache.a_messages ?? '?') +
                    ' / B=' + (cache.b_messages ?? '?') +
                    ' / continuity=' + (cache.continuity_chars ?? 0) +
                    ' / memory=' + (cache.memory_chars ?? 0) +
                    ' / experience=' + (cache.experience_chars ?? 0) +
                    ' / IO=' + (cache.io_chars ?? 0),
                'System 来源: 网关本地=' + (cache.gateway_local_prompt_chars ?? 0) +
                    '字 / 客户端收到=' + (cache.client_system_received_chars ?? 0) +
                    '字 / 实际透传=' + (cache.client_system_chars ?? 0) +
                    '字 / ' + (systemSource.classification === 'flattened_source_not_separable'
                        ? '客户端已揉平，来源不可拆分'
                        : systemSource.classification === 'partially_split_by_known_markers'
                            ? '仅按已知标记部分拆分'
                            : '无客户端 System'),
                '当前用户消息 index=' + (item.current_user_index ?? '无') +
                    ' / 总 messages=' + (item.message_count ?? 0),
                '记忆召回: 候选=' + JSON.stringify(recall.raw_candidate_ids || []) +
                    ' / 去重后=' + JSON.stringify(recall.after_dedup_ids || []) +
                    ' / 最终=' + JSON.stringify(recall.selected_ids || []) +
                    ' / 固定=' + JSON.stringify(recall.pinned_ids || []) +
                    ' / rerank=' + (!!recall.rerank_enabled) +
                    ' / alias=' + (!!recall.alias_enabled),
            ];
            lines.push('发送前上下文体积（Token 为粗略估算）:');
            for (const row of (ledger.categories || [])) {
                if ((row.chars ?? 0) > 0) {
                    lines.push('  ' + row.label + '：' + row.chars + ' 字 / 约 ' + row.estimated_tokens + ' tokens');
                }
            }
            lines.push(
                '  最终 messages 文本与工具调用字段：' + (ledger.final_message_chars ?? 0) +
                ' 字 / 约 ' + (ledger.final_message_estimated_tokens ?? 0) + ' tokens'
            );
            lines.push('  客户端工具定义：' + (ledger.tool_definition_count ?? 0) + ' 个');
            const otherFields = (ledger.other_client_fields || []).map(x => x.name + '(' + x.chars + '字)');
            lines.push('  其他客户端字段：' + (otherFields.length ? otherFields.join('、') : '无'));
            lines.push('  注：' + (ledger.estimate_note || '字符估算不等于 provider 最终 Token。'));
            if (usage) {
                lines.push(
                    '上游实际 usage：prompt=' + (usage.prompt_tokens ?? '未返回') +
                    ' / cached或cache read=' + (usage.cache_read_tokens ?? usage.cached_tokens ?? '未返回') +
                    ' / completion=' + (usage.completion_tokens ?? '未返回') +
                    ' / total=' + (usage.total_tokens ?? '未返回')
                );
                lines.push('  口径：' + (usage.accounting_note || '保留 provider 原始口径'));
            } else {
                lines.push('上游实际 usage：尚未返回或 provider 未提供');
            }
            for (const m of (item.messages || [])) {
                lines.push(
                    '[' + m.index + '] ' + m.role + ' · ' + m.chars + '字' +
                    (m.has_tool_calls ? ' · tool_calls' : '') +
                    '\n' + (m.head || '')
                );
            }
            return lines.join('\n');
        }).join('\n\n');
    } catch (e) {
        el.textContent = '读取失败：' + e.message;
    }
}

let _promptMigrationPreview=null;

function _promptApiError(data,status) {
    const detail=data?.detail??data?.error;
    if(typeof detail==='string') return detail;
    if(detail) return JSON.stringify(detail);
    return 'HTTP '+status;
}

async function loadPromptMigrationPreview() {
    const status=document.getElementById('promptSafetyStatus');
    const panel=document.getElementById('promptPreviewPanel');
    status.textContent='正在读取只读预览…';
    try {
        const resp=await fetch('/api/system-prompt/personality-core/preview',{cache:'no-store'});
        const data=await resp.json();
        if(!resp.ok) throw new Error(_promptApiError(data,resp.status));
        _promptMigrationPreview=data;
        panel.style.display='block';
        document.getElementById('promptCurrentText').textContent=data.current_prompt||'';
        document.getElementById('promptMergedText').textContent=data.merged_prompt||'';
        const risks=[];
        if((data.semantic_conflicts||[]).length) risks.push('语义冲突：\n'+JSON.stringify(data.semantic_conflicts,null,2));
        if((data.overlaps_with_current||[]).length) risks.push('与现有 Prompt 重叠：\n'+JSON.stringify(data.overlaps_with_current,null,2));
        if((data.overlaps_with_latest_client_system||[]).length) risks.push('与最近客户端 System 重叠：\n'+JSON.stringify(data.overlaps_with_latest_client_system,null,2));
        document.getElementById('promptPreviewDiff').textContent=(data.diff||[]).join('\n')+(risks.length?'\n\n'+risks.join('\n\n'):'');
        document.getElementById('promptPreviewStats').textContent=
            '当前 '+_continuityNumber(data.current_chars)+' 字 / 约 '+_continuityNumber(data.current_estimated_tokens)+' tokens；合并后 '+
            _continuityNumber(data.merged_chars)+' 字 / 约 '+_continuityNumber(data.merged_estimated_tokens)+' tokens；唯一存储目标：'+(data.storage_target||'gateway_config.systemPrompt');
        document.getElementById('promptApplyButton').disabled=!!data.already_applied;
        status.textContent=data.already_applied?'人格主轴已经存在；未执行写入。':'预览已读取；未执行写入。请完整审阅后再决定。';
    } catch(e) {
        _promptMigrationPreview=null;
        status.textContent='预览读取失败：'+e.message;
    }
}

async function applyPromptMigration() {
    const status=document.getElementById('promptSafetyStatus');
    if(!_promptMigrationPreview){ status.textContent='请先读取完整预览。'; return; }
    const confirmText=document.getElementById('promptApplyConfirm').value.trim();
    if(confirmText!=='确认应用人格主轴'){ status.textContent='确认词不正确，未写入。'; return; }
    const payload={
        confirm:confirmText,
        expected_current_hash:_promptMigrationPreview.current_hash,
        expected_merged_hash:_promptMigrationPreview.merged_hash,
        reason:document.getElementById('promptApplyReason').value.trim(),
        operator:document.getElementById('promptApplyOperator').value.trim(),
    };
    status.textContent='正在按 CAS 创建快照并应用…';
    try {
        const resp=await fetch('/api/system-prompt/personality-core/apply',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
        const data=await resp.json();
        if(!resp.ok) throw new Error(_promptApiError(data,resp.status));
        document.getElementById('promptApplyConfirm').value='';
        status.textContent='应用完成；旧 Prompt 快照 #'+data.snapshot_id+' 已保存。';
        await Promise.all([loadPromptMigrationPreview(),loadPromptSnapshots()]);
    } catch(e) { status.textContent='应用被拒绝：'+e.message+'。未覆盖当前 Prompt。'; }
}

function preparePromptRollback(snapshotId) {
    document.getElementById('promptRollbackSnapshotId').value=String(snapshotId);
    document.getElementById('promptRollbackConfirm').focus();
}

async function loadPromptSnapshots() {
    const panel=document.getElementById('promptSnapshotsPanel');
    const list=document.getElementById('promptSnapshotList');
    panel.style.display='block'; panel.open=true; list.textContent='正在读取快照…';
    try {
        const resp=await fetch('/api/system-prompt/personality-core/snapshots?limit=20',{cache:'no-store'});
        const data=await resp.json();
        if(!resp.ok) throw new Error(_promptApiError(data,resp.status));
        list.innerHTML=(data.items||[]).map(item=>
            '<div class="summary-todo-card"><strong>#'+Number(item.id)+' · '+continuityEscape(item.action||'migration')+'</strong> · '+_continuityNumber(item.prompt_chars)+' 字'+
            '<div class="summary-meta">'+continuityEscape(item.created_at||'')+' · '+continuityEscape(item.reason||'无原因')+' · '+continuityEscape(item.operator_name||'未知操作者')+'</div>'+
            '<button class="btn btn-sm btn-secondary" type="button" onclick="preparePromptRollback('+Number(item.id)+')">选择此快照</button></div>'
        ).join('')||'<p class="section-desc">还没有 Prompt 快照。</p>';
    } catch(e) { list.textContent='快照读取失败：'+e.message; }
}

async function rollbackPromptSnapshot() {
    const status=document.getElementById('promptSafetyStatus');
    const snapshotId=Number(document.getElementById('promptRollbackSnapshotId').value||0);
    const confirmText=document.getElementById('promptRollbackConfirm').value.trim();
    if(!snapshotId){ status.textContent='请先选择快照。'; return; }
    if(confirmText!=='确认恢复旧人设'){ status.textContent='回滚确认词不正确，未写入。'; return; }
    if(!_promptMigrationPreview) await loadPromptMigrationPreview();
    if(!_promptMigrationPreview){ status.textContent='无法取得当前 hash，回滚已停止。'; return; }
    const payload={snapshot_id:snapshotId,confirm:confirmText,expected_current_hash:_promptMigrationPreview.current_hash,reason:'Dashboard 手动恢复 Prompt',operator:'dashboard'};
    status.textContent='正在校验当前 hash 并创建回滚安全快照…';
    try {
        const resp=await fetch('/api/system-prompt/personality-core/rollback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
        const data=await resp.json();
        if(!resp.ok) throw new Error(_promptApiError(data,resp.status));
        document.getElementById('promptRollbackConfirm').value='';
        status.textContent='已恢复快照 #'+snapshotId+'；回滚前状态也已另存。';
        await Promise.all([loadPromptMigrationPreview(),loadPromptSnapshots()]);
    } catch(e) { status.textContent='回滚被拒绝：'+e.message+'。当前 Prompt 未被覆盖。'; }
}


async function saveSettings() {
    const btn = document.getElementById('save-settings-btn');
    if (!_settingsLoaded) {
        showSettingsMsg('error', '设置尚未加载完成，请稍后再保存。');
        return;
    }
    btn.disabled = true;
    btn.textContent = '保存中...';

    // 💡 解决“失忆”核心步骤3：点击保存时，立刻写入浏览器本地仓库
    const userVal = document.getElementById('set-role_display_user')?.value;
    if (userVal) localStorage.setItem('role_display_user', userVal);
    
    const assistantVal = document.getElementById('set-role_display_assistant')?.value;
    if (assistantVal) localStorage.setItem('role_display_assistant', assistantVal);
    
    const payload = {};

    _SETTINGS_FIELDS.str.forEach(k => {
        const el = document.getElementById('set-' + k);
        if (el) payload[k] = el.value;
    });
    _SETTINGS_FIELDS.int.forEach(k => {
        const el = document.getElementById('set-' + k);
        if (el) payload[k] = parseInt(el.value) || 0;
    });
    _SETTINGS_FIELDS.float.forEach(k => {
        const el = document.getElementById('set-' + k);
        if (el) payload[k] = parseFloat(el.value) || 0;
    });
    _SETTINGS_FIELDS.bool.forEach(k => {
        const el = document.getElementById('set-' + k);
        if (el) payload[k] = el.checked;
    });
    _SETTINGS_FIELDS.range.forEach(k => {
        const el = document.getElementById('set-' + k);
        if (el) payload[k] = parseFloat(el.value) || 0;
    });
    try {
        const resp = await fetch('/api/settings', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await resp.json();

        if (data.error) {
            showSettingsMsg('error', '保存失败: ' + data.error);
        } else {
            const msg = `已更新 ${data.updated?.length || 0} 项` +
                (data.skipped?.length ? `，跳过 ${data.skipped.length} 项（未修改）` : '');
            showSettingsMsg('success', msg);
            await loadSettings();

            const panel = document.getElementById('conv-detail-panel');
            if (panel && panel.style.display !== 'none' && convDetailSessionId) {
                await loadConvMessages(convDetailSessionId, false);
            }
        }
    } catch (e) {
        showSettingsMsg('error', '保存失败: ' + e.message);
    } finally {
        btn.disabled = false;
        btn.textContent = '保存设置';
    }
}

async function loadModelList() {
    const hint = document.getElementById('model-count-hint');
    if (hint) hint.textContent = '加载模型列表...';
    try {
        const resp = await fetch('/api/models');
        const data = await resp.json();
        _modelList = data.models || [];

        _MODEL_COMBOS.forEach(fieldName => {
            renderComboDropdown(fieldName, _modelList);
        });

        if (hint) {
            hint.textContent = _modelList.length > 0
                ? `共 ${_modelList.length} 个可用模型 (${data.provider || ''})`
                : '无法获取模型列表，请手动输入';
        }
    } catch (e) {
        if (hint) hint.textContent = '模型列表加载失败';
    }
}

function renderComboDropdown(fieldName, models) {
    const dropdown = document.getElementById('dropdown-' + fieldName);
    if (!dropdown) return;
    dropdown.innerHTML = '';
    models.forEach(m => {
        const div = document.createElement('div');
        div.className = 'combo-option';
        div.textContent = m.name || m.id;
        div.dataset.value = m.id;
        div.addEventListener('click', () => {
            document.getElementById('set-' + fieldName).value = m.id;
            dropdown.classList.remove('open');
        });
        dropdown.appendChild(div);
    });
}

function filterCombo(fieldName) {
    const input = document.getElementById('set-' + fieldName);
    const dropdown = document.getElementById('dropdown-' + fieldName);
    if (!input || !dropdown) return;
    const q = input.value.toLowerCase();
    let visible = 0;
    dropdown.querySelectorAll('.combo-option').forEach(opt => {
        const match = !q || opt.textContent.toLowerCase().includes(q) || (opt.dataset.value || '').toLowerCase().includes(q);
        opt.style.display = match ? '' : 'none';
        if (match) visible++;
    });
    if (visible > 0 && q) dropdown.classList.add('open');
}

// 初始化 combo-box 交互
document.addEventListener('DOMContentLoaded', () => {
    _MODEL_COMBOS.forEach(fieldName => {
        const input = document.getElementById('set-' + fieldName);
        const dropdown = document.getElementById('dropdown-' + fieldName);
        if (!input || !dropdown) return;

        input.addEventListener('focus', () => { dropdown.classList.add('open'); });
        input.addEventListener('input', () => { filterCombo(fieldName); });
    });

    // 点击外部关闭所有 combo
    document.addEventListener('click', (e) => {
        _MODEL_COMBOS.forEach(fieldName => {
            const box = document.getElementById('combo-' + fieldName);
            const dropdown = document.getElementById('dropdown-' + fieldName);
            if (box && dropdown && !box.contains(e.target)) {
                dropdown.classList.remove('open');
            }
        });
    });
});

function updateSliderVal(key) {
    const el = document.getElementById('set-' + key);
    const span = document.getElementById('val-' + key);
    if (el && span) span.textContent = parseFloat(el.value).toFixed(2);
}

function updatePromptCount() {
    const el = document.getElementById('set-systemPrompt');
    const hint = document.getElementById('prompt-char-count');
    if (el && hint) hint.textContent = el.value.length + ' 字';
}

// 绑定 prompt 字数实时更新
document.addEventListener('DOMContentLoaded', () => {
    const p = document.getElementById('set-systemPrompt');
    if (p) p.addEventListener('input', updatePromptCount);
});

function showSettingsMsg(type, text) {
    const el = document.getElementById('settings-msg');
    if (!el) return;
    el.style.display = 'block';
    el.className = 'msg-box msg-' + type;
    el.textContent = text;
    setTimeout(() => { el.style.display = 'none'; }, 5000);
}


// ============================================
// 插入消息（手动补录）
// ============================================

function openInsertMessageModal() {
    if (!currentViewingSessionId) {
        alert('请先打开一个对话详情');
        return;
    }
    const modal = document.getElementById('insertMessageModal');
    modal.style.display = 'flex';
    modal.dataset.sessionId = currentViewingSessionId;
    
    // 1. 设置默认时间
    const now = new Date();
    const localStr = now.getFullYear() + '-' +
        String(now.getMonth() + 1).padStart(2, '0') + '-' +
        String(now.getDate()).padStart(2, '0') + 'T' +
        String(now.getHours()).padStart(2, '0') + ':' +
        String(now.getMinutes()).padStart(2, '0');
    document.getElementById('insertTime').value = localStr;
    document.getElementById('insertContent').value = '';
    
    // 2. 从设置读取自定义昵称，动态填充角色下拉选项
    const userDisplay = document.getElementById('set-role_display_user')?.value || '👤 用户';
    const assistantDisplay = document.getElementById('set-role_display_assistant')?.value || '🤖 助手';
    const roleSelect = document.getElementById('insertRole');
    roleSelect.innerHTML = `
        <option value="user">${userDisplay}</option>
        <option value="assistant">${assistantDisplay}</option>
    `;
    
    // 3. 加载模型列表
    const modelSelect = document.getElementById('insertModel');
    modelSelect.innerHTML = '<option value="manual">📝 手动补录</option>';
    
    fetch('/api/models')
        .then(res => res.json())
        .then(data => {
            const models = data.models || [];
            models.forEach(m => {
                const opt = document.createElement('option');
                opt.value = m.id;
                opt.textContent = m.name || m.id;
                modelSelect.appendChild(opt);
            });
        })
        .catch(() => {
            // 静默失败，保留"手动补录"选项
        });
}

function closeInsertMessageModal() {
    document.getElementById('insertMessageModal').style.display = 'none';
}

async function submitInsertMessage() {
    const modal = document.getElementById('insertMessageModal');
    const sessionId = modal.dataset.sessionId;
    const role = document.getElementById('insertRole').value;
    const content = document.getElementById('insertContent').value.trim();
    const timeStr = document.getElementById('insertTime').value;

    if (!content) {
        alert('请输入消息内容');
        return;
    }

    // 构建请求体（model 传 manual，标记为手动补录）
    const model = document.getElementById('insertModel').value;
    const payload = {
        role: role,
        content: content,
        model: model
    };

    // 如果用户填了时间，就传给后端
    if (timeStr) {
        // 把 datetime-local 的本地时间转成 UTC 时间戳，再格式化成数据库能接受的格式
        const localDate = new Date(timeStr);
        if (!isNaN(localDate.getTime())) {
            // 转为 UTC ISO 格式（去掉毫秒和时区后缀）
            const utcStr = localDate.toISOString().replace('Z', '').slice(0, 19);
            payload.created_at = utcStr;
        }
    }

    try {
        const resp = await fetch(`/api/conversations/${encodeURIComponent(sessionId)}/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await resp.json();
        if (resp.ok) {
            closeInsertMessageModal();
            // 刷新当前对话详情（重新加载消息列表）
            await loadConvMessages(sessionId, false);
            showMsg('✅ 消息已插入', 'success');
        } else {
            showMsg('❌ 插入失败：' + (data.error || '未知错误'), 'error');
        }
    } catch (e) {
        showMsg('❌ 网络错误', 'error');
        console.error(e);
    }
}

// 辅助函数：显示消息（复用现有的 manage-msg 样式）
function showMsg(text, type) {
    const container = document.getElementById('manage-msg');
    if (!container) return;
    container.innerHTML = `<div class="msg msg-${type}">${text}</div>`;
    setTimeout(() => { container.innerHTML = ''; }, 5000);
}


/* Explicit, one-time partition summary recovery. Never called automatically on startup. */
let summaryRepairPreviewState = null;

async function summaryRepairRequest(endpoint, payload) {
    const response = await fetch('/api/summary-repair/' + endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
    });
    const body = await response.json();
    if (!response.ok) {
        throw new Error(typeof body.detail === 'string' ? body.detail : JSON.stringify(body));
    }
    return body;
}

async function loadSummaryRepairOptions() {
    summaryRepairPreviewState = null;
    document.getElementById('summaryRepairConfirmArea').style.display = 'none';
    const result = document.getElementById('summaryRepairResult');
    try {
        const [statusResponse, archivesResponse] = await Promise.all([
            fetch('/api/partition/status'),
            fetch('/api/historical-summaries?limit=500'),
        ]);
        if (!statusResponse.ok || !archivesResponse.ok) throw new Error('读取摘要状态或归档失败');
        const status = await statusResponse.json();
        const archives = await archivesResponse.json();
        const select = document.getElementById('summaryRepairArchive');
        select.replaceChildren();
        const matches = (archives.items || []).filter(a =>
            a.source === 'auto_fold' && a.session_id === status.active_session_id);
        for (const a of matches) {
            const opt = document.createElement('option');
            opt.value = String(a.id);
            opt.textContent = '#' + a.id + ' ' + (a.period_label || '自动折叠') + '（' + a.content.length + ' 字）';
            select.append(opt);
        }
        document.getElementById('summaryRepairPreview').textContent =
            '当前活跃对话线：' + (status.active_session_id || '未设置') +
            '\n当前摘要：' + status.summary_count + ' 段 / ' + status.summary_length + ' 字' +
            '\n当前 a_start_round：' + status.a_start_round +
            '\n可选自动折叠归档：' + matches.length + ' 份。' +
            '\n请核对回退轮次、受保护旧段数量后点击“预览恢复”。';
        if (!matches.length) {
            const allAuto = (archives.items || []).filter(a => a.source === 'auto_fold');
            const currentManual = (archives.items || []).filter(a =>
                a.session_id === status.active_session_id && a.source !== 'auto_fold');
            const others = allAuto.filter(a => a.session_id !== status.active_session_id);
            result.textContent = '当前对话线没有可直接恢复的自动折叠归档。' +
                '\\n全库自动折叠归档：' + allAuto.length + ' 份' +
                '\\n其中属于其他对话线：' + others.length + ' 份' +
                '\\n当前对话线其他来源归档：' + currentManual.length + ' 份' +
                '\\n如存在其他对话线的折叠归档，可能是 session_id 不一致；如仅有手动归档，恢复工具当前不会选中它。' +
                '\\n请先核对下方「历史摘要归档」中的来源与对话线，不要直接覆盖 active summary。';
        } else result.textContent = '';
    } catch (err) {
        result.textContent = '读取失败：' + err.message;
    }
}

async function previewSummaryRepair() {
    const area = document.getElementById('summaryRepairConfirmArea');
    area.style.display = 'none';
    summaryRepairPreviewState = null;
    const output = document.getElementById('summaryRepairPreview');
    try {
        const statusResp = await fetch('/api/partition/status');
        if (!statusResp.ok) throw new Error('无法获取当前对话线');
        const status = await statusResp.json();
        const payload = {
            session_id: status.active_session_id,
            archive_id: Number(document.getElementById('summaryRepairArchive').value),
            start_round: Number(document.getElementById('summaryRepairStartRound').value),
            preserved_parts: Number(document.getElementById('summaryRepairPreserve').value),
        };
        if (!payload.archive_id || !Number.isInteger(payload.start_round) ||
            !Number.isInteger(payload.preserved_parts)) throw new Error('归档和整数轮次不能为空');
        const preview = await summaryRepairRequest('preview', payload);
        summaryRepairPreviewState = {payload, preview};
        const retainedText = preview.retained_preview.map(p =>
            '\n【保留的现有摘要第 ' + p.index + ' 段 / ' + p.chars + ' 字】\n' + p.text
        ).join('\n');
        const boundaryReport = '\n\n—— 归档末尾（原样核对）——' +
            (preview.archive_tail || []).map(p =>
                '\n【归档段 ' + p.index + ' / ' + p.chars + ' 字】\n' + p.text
            ).join('\n') +
            '\n\n—— 本次丢弃的旧摘要（仅供核对，不会保留）——' +
            (preview.discarded_current_parts || []).map(p =>
                '\n【旧摘要段 ' + p.index + ' / ' + p.chars + ' 字】\n' + p.text
            ).join('\n') +
            '\n\n提示：这只是日期与内容的对照，不代表已自动验证无遗漏。';
        output.textContent =
            '当前：' + preview.current_parts + ' 段 / ' + preview.current_chars + ' 字' +
            '\n归档：#' + preview.archive_id + ' ' + preview.archive_label +
            '（' + preview.archive_parts + ' 段 / ' + preview.archive_chars + ' 字）' +
            '\n当前游标：' + preview.current_a_start_round +
            '\n计划从第 ' + preview.rewind_to_round + ' 轮重算' +
            '\n预计重算：' + preview.regenerate_blocks + ' 个 8 轮区块' +
            '\n区块范围（左闭右开）：' + JSON.stringify(preview.regenerate_round_ranges) +
            '\n区块对应上海时间：' + JSON.stringify(preview.block_date_ranges) +
            '\n修复后游标：' + preview.new_cursor_after_repair +
            '\n原文总逻辑轮：' + preview.total_conversation_rounds +
            '\n从现有摘要保留：' + preview.keep_existing_parts + ' 段' +
            '\n注意：归档恢复段 + 保留旧段 + 重算新段，将整体替换当前 active summary。' +
            '\n预览不会改变数据库。请核对保留段的内容和日期是否与归档重叠。' + retainedText + boundaryReport;
        document.getElementById('summaryRepairConfirmText').value = '';
        area.style.display = 'block';
        document.getElementById('summaryRepairResult').textContent = '';
    } catch (err) {
        output.textContent = '无法预览：' + err.message;
    }
}

async function executeSummaryRepair() {
    const result = document.getElementById('summaryRepairResult');
    if (!summaryRepairPreviewState) { result.textContent = '请先预览。'; return; }
    const pending = summaryRepairPreviewState.payload;
    if (Number(document.getElementById('summaryRepairArchive').value) !== pending.archive_id ||
        Number(document.getElementById('summaryRepairStartRound').value) !== pending.start_round ||
        Number(document.getElementById('summaryRepairPreserve').value) !== pending.preserved_parts) {
        result.textContent = '预览后恢复参数已改变。请重新预览后再确认。';
        summaryRepairPreviewState = null;
        document.getElementById('summaryRepairConfirmArea').style.display = 'none';
        return;
    }
    const confirmation = document.getElementById('summaryRepairConfirmText').value.trim();
    if (confirmation !== '确认恢复摘要') { result.textContent = '确认文字不匹配，未执行。'; return; }
    if (!confirm('确定按预览开始恢复？后台会生成四段摘要，完成前不要重新部署服务器。')) return;
    const btn = document.getElementById('summaryRepairExecuteBtn');
    btn.disabled = true;
    try {
        const {payload, preview} = summaryRepairPreviewState;
        const job = await summaryRepairRequest('start', {
            ...payload, preview_token: preview.preview_token, confirmation,
        });
        result.textContent = '恢复任务已提交。任务编号：' + job.job_id +
            '\n正在等待摘要模型生成；页面会自动检查状态，请勿反复点击。';
        // Each status request is short; no Safari/Cloudflare long-running POST.
        let status = job;
        for (let i = 0; i < 180; i++) {
            if (status.status === 'succeeded' || status.status === 'failed') break;
            await new Promise(resolve => setTimeout(resolve, 3000));
            const response = await fetch('/api/summary-repair/job/' + encodeURIComponent(job.job_id),
                {cache: 'no-store'});
            if (!response.ok) {
                throw new Error('任务状态暂时不可读取（HTTP ' + response.status +
                    '）。请先刷新摘要状态核对是否已恢复，不要重复执行。');
            }
            status = await response.json();
            result.textContent = '恢复任务：' + status.status +
                '\n阶段：' + status.stage +
                '\n任务编号：' + job.job_id +
                '\n第 ' + (i + 1) + ' 次状态检查';
        }
        if (status.status === 'failed') {
            throw new Error('恢复任务失败：' + (status.error || '未提供错误信息') +
                '。如需诊断请查看 Coolify 日志中的 [summary-repair-job]。');
        }
        if (status.status !== 'succeeded') {
            throw new Error('任务仍在执行，页面等待已结束。请先刷新摘要状态，避免重复提交。');
        }
        result.textContent = '恢复完成：' + status.summary_part_count + ' 段 / 游标 ' +
            status.a_start_round + ' / 重算 ' + status.generated_blocks +
            ' 块。恢复前快照 ID：' + status.snapshot_id;
        document.getElementById('summaryRepairSnapshotId').value = status.snapshot_id;
        summaryRepairPreviewState = null;
        document.getElementById('summaryRepairConfirmArea').style.display = 'none';
        await loadThreads();
        await loadHistoricalSummaries();
    } catch (err) {
        result.textContent = '恢复状态未确认：' + err.message +
            '\n请先刷新当前摘要与游标，核对是否已恢复；不要盲目重试。';
    } finally {
        btn.disabled = false;
    }
}

async function rollbackSummaryRepair() {
    const result = document.getElementById('summaryRepairResult');
    const snapshotId = Number(document.getElementById('summaryRepairSnapshotId').value);
    const confirmation = document.getElementById('summaryRepairRollbackConfirm').value.trim();
    if (!Number.isInteger(snapshotId) || snapshotId < 1 ||
        confirmation !== '确认回滚摘要') {
        result.textContent = '快照 ID 或回滚确认文字无效，未执行。';
        return;
    }
    if (!confirm('确定用该快照覆盖当前摘要和游标？当前状态也会保存为新快照。')) return;
    try {
        const response = await fetch('/api/partition/status');
        if (!response.ok) throw new Error('无法取得当前对话线');
        const status = await response.json();
        const data = await summaryRepairRequest('rollback', {
            session_id: status.active_session_id, snapshot_id: snapshotId, confirmation
        });
        result.textContent = '回滚完成：' + data.summary_parts.length + ' 段 / 游标 ' +
            data.a_start_round + '。回滚前状态也已备份到快照 #' + data.saved_current_as_snapshot_id;
        summaryRepairPreviewState = null;
        document.getElementById('summaryRepairConfirmArea').style.display = 'none';
        await loadThreads();
    } catch (err) {
        result.textContent = '回滚失败：' + err.message;
    }
}


async function uploadDashboardIcon() {
    const input = document.getElementById('dashboardIconFile');
    const status = document.getElementById('dashboardIconUploadStatus');
    const file = input && input.files && input.files[0];
    if (!file) { status.textContent = '先选择原版猫咪的 PNG 图片。'; return; }
    if (file.type !== 'image/png' || file.size > 400000) {
        status.textContent = '请选择小于 400KB 的正方形 PNG。';
        return;
    }
    try {
        const response = await fetch('/api/dashboard/icon', {
            method: 'POST', headers: {'Content-Type':'image/png'}, body:file,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || '图标保存失败');
        const image = document.getElementById('dashboardIconPreview');
        image.src = '/apple-touch-icon.png?v=' + Date.now();
        status.textContent = '原版图标已保存（' + data.width + '×' + data.height +
            '）。若主屏幕仍是旧猫图，请删除旧快捷方式后重新从 Safari 添加。';
    } catch(err) {
        status.textContent = '上传失败：' + err.message;
    }
}
