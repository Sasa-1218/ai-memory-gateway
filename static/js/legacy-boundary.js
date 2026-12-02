/* Legacy summary cutoff: date/search/page, read-only until explicit confirmation. */
(() => {
    let activeSession = '', stateToken = '', previewMaxId = null;
    let chosenId = null, page = 1, totalPages = 1, serial = 0, confirming = false;
    const el = id => document.getElementById(id);
    function setNote(text) { el('legacy-boundary-note').textContent = text; }
    async function requestJson(url, options) {
        const response = await fetch(url, options);
        const data = await response.json();
        if (!response.ok || data.error) throw new Error(data.detail || data.error || 'HTTP_' + response.status);
        return data;
    }
    function resetSelection() {
        chosenId = null; stateToken = ''; previewMaxId = null;
        el('legacy-boundary-confirm').hidden = true;
        el('legacy-boundary-confirm').disabled = true;
    }
    function showPagination() {
        el('legacy-boundary-page').value = String(page);
        el('legacy-boundary-page').max = String(totalPages);
        el('legacy-boundary-page-count').textContent = '/ ' + totalPages;
        el('legacy-boundary-prev').disabled = confirming || page <= 1;
        el('legacy-boundary-next').disabled = confirming || page >= totalPages;
    }
    function appendText(parent, tag, text) {
        const node = document.createElement(tag);
        node.textContent = text;
        parent.append(node);
        return node;
    }
    async function load(requestedPage = 1) {
        if (confirming) return;
        const request = ++serial;
        resetSelection();
        const area = el('legacy-boundary-candidates');
        area.replaceChildren();
        area.scrollTop = 0;
        el('legacy-boundary-prev').disabled = true;
        el('legacy-boundary-next').disabled = true;
        const day = el('legacy-boundary-day').value;
        const query = el('legacy-boundary-query').value.trim();
        setNote('正在定位候选消息（只读）…');
        try {
            const status = await requestJson('/api/partition/status', {cache:'no-store'});
            if (request !== serial) return;
            activeSession = status.active_session_id || '';
            if (!activeSession) { setNote('当前没有活跃对话线。'); return; }
            const params = new URLSearchParams({session_id:activeSession, limit:'20', page:String(Math.max(1,requestedPage))});
            if (day) params.set('day', day);
            if (query) params.set('query', query);
            const result = await requestJson('/api/partition/boundary/candidates?' + params, {cache:'no-store'});
            if (request !== serial) return;
            stateToken = result.state_token;
            previewMaxId = result.preview_max_id;
            page = result.page; totalPages = result.total_pages;
            showPagination();
            el('legacy-boundary-summary-tail').textContent = result.last_summary_tail || '无摘要末尾';
            if (!result.requires_alignment) {
                setNote('已有消息ID检查点，不需要再次校准。');
                return;
            }
            setNote('共匹配 ' + result.matched_users + ' 条用户消息。请核对摘要末尾，选第一条尚未被摘要的消息。');
            for (const candidate of result.candidates) {
                const card = document.createElement('div');
                card.style.cssText = 'padding:10px;border:1px solid var(--border-light,var(--border-color,#ddd));border-radius:8px;overflow-wrap:anywhere;';
                const label = document.createElement('label');
                label.style.cssText = 'display:flex;align-items:flex-start;gap:8px;cursor:pointer;';
                const radio = document.createElement('input');
                radio.type = 'radio'; radio.name = 'legacyBoundaryCandidate'; radio.value = String(candidate.id);
                radio.addEventListener('change', () => {
                    if (request !== serial || !stateToken || confirming) return;
                    chosenId = candidate.id;
                    el('legacy-boundary-confirm').hidden = false;
                    el('legacy-boundary-confirm').disabled = false;
                    setNote('已选择 #' + candidate.id + '。核对无误后确认，旧摘要不变。');
                });
                const description = document.createElement('div');
                appendText(description, 'strong', '#' + candidate.id + ' · ' + candidate.created_at_local.slice(0,16).replace('T',' ') + ' 北京时间');
                const text = appendText(description,'div',candidate.preview || '[纯图片或空文字]');
                text.style.whiteSpace = 'pre-wrap';
                label.append(radio,description); card.append(label);
                const details = document.createElement('details');
                details.style.marginTop = '8px';
                appendText(details,'summary','展开原消息及前后聊天节选');
                const original = appendText(details,'div',candidate.text || '[纯图片或空文字]');
                original.style.whiteSpace = 'pre-wrap';
                if (candidate.truncated) appendText(details,'small','原消息过长，以上为节选。');
                for (const msg of candidate.context || []) {
                    const context = appendText(details,'p','#' + msg.id + ' · ' + (msg.role === 'user' ? '你' : 'AI') + '：' + msg.text + (msg.truncated ? '…（节选）' : ''));
                    context.style.whiteSpace = 'pre-wrap';
                }
                card.append(details); area.append(card);
            }
            if (!result.candidates.length) setNote('没有匹配的消息，可调整日期或搜索词。');
        } catch (err) {
            if (request === serial) setNote('读取失败：' + err.message);
        }
    }
    async function confirmBoundary() {
        if (!chosenId || !stateToken || !Number.isInteger(previewMaxId) || confirming) return;
        if (!window.confirm('确认 #' + chosenId + ' 是第一条尚未摘要的用户消息？将自动保存快照，仅更新检查点。')) return;
        confirming = true;
        const button = el('legacy-boundary-confirm');
        button.disabled = true;
        showPagination();
        try {
            const result = await requestJson('/api/partition/boundary/confirm', {
                method:'POST', headers:{'Content-Type':'application/json'},
                body:JSON.stringify({session_id:activeSession,first_unsummarized_user_id:chosenId,
                    state_token:stateToken,preview_max_id:previewMaxId,confirmation:'确认摘要截止位置'})
            });
            setNote('已校准。原摘要未修改；快照 #' + result.snapshot_id + '。后续正常聊天时按原分区规则轮转。');
            el('legacy-boundary-candidates').replaceChildren();
            resetSelection();
            if (typeof loadThreads === 'function') await loadThreads();
        } catch (err) {
            setNote('校准失败，未确认写入：' + err.message + '。请刷新核对。');
        } finally {
            confirming = false; button.disabled = !chosenId; showPagination();
        }
    }
    document.addEventListener('DOMContentLoaded', () => {
        if (!el('legacy-boundary-read')) return;
        el('legacy-boundary-read').addEventListener('click', () => load(1));
        el('legacy-boundary-day').addEventListener('change', () => load(1));
        el('legacy-boundary-query').addEventListener('input', () => {
            if (!confirming) {
                ++serial; resetSelection();
                el('legacy-boundary-candidates').replaceChildren();
                page = 1; totalPages = 1; showPagination();
                setNote('搜索条件已修改，点击定位或回车。');
            }
        });
        el('legacy-boundary-query').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); load(1); } });
        el('legacy-boundary-prev').addEventListener('click', () => load(page - 1));
        el('legacy-boundary-next').addEventListener('click', () => load(page + 1));
        el('legacy-boundary-jump').addEventListener('click', () => load(Math.min(totalPages, Math.max(1, Number(el('legacy-boundary-page').value) || 1))));
        el('legacy-boundary-confirm').addEventListener('click', confirmBoundary);
    });
})();
