/* Resources index renderer — data/resources.json drives all entries. */
(function () {
    const $ = (s, r = document) => r.querySelector(s);

    function applySavedTheme() {
        const saved = localStorage.getItem('roma-theme');
        document.body.classList.toggle('light', saved === 'light');
    }
    function wireThemeToggle() {
        const btn = $('#theme-toggle');
        if (!btn) return;
        btn.addEventListener('click', () => {
            const toLight = !document.body.classList.contains('light');
            document.body.classList.toggle('light', toLight);
            localStorage.setItem('roma-theme', toLight ? 'light' : 'dark');
        });
    }

    function esc(s) {
        return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }

    function renderGroups(data) {
        const root = $('#resource-groups');
        if (!root) return;
        const cats = Array.isArray(data.categories) ? data.categories : [];
        const items = Array.isArray(data.items) ? data.items : [];
        const html = cats.map(cat => {
            const list = items.filter(it => it.category === cat.id);
            const cards = list.length
                ? `<div class="res-grid">${list.map(it => {
                    const target = it.external ? ' target="_blank" rel="noopener"' : '';
                    const go = it.external ? 'Open site ↗' : 'View page →';
                    return `<a class="res-card" href="${esc(it.href)}"${target}>
                        <div class="rc-top"><h3>${esc(it.title)}</h3>${it.badge ? `<span class="rc-badge">${esc(it.badge)}</span>` : ''}</div>
                        <p>${esc(it.desc)}</p>
                        <span class="rc-go">${go}</span>
                    </a>`;
                }).join('')}</div>`
                : `<div class="res-empty">Nothing here yet — coming soon.</div>`;
            return `<section class="res-group" aria-labelledby="res-${esc(cat.id)}">
                <h2 id="res-${esc(cat.id)}">${esc(cat.title)}</h2>
                <p class="section-desc">${esc(cat.desc)}</p>
                ${cards}
            </section>`;
        }).join('');
        root.innerHTML = html;
    }

    async function init() {
        applySavedTheme();
        wireThemeToggle();
        const y = $('#year'); if (y) y.textContent = new Date().getFullYear();
        try {
            const res = await fetch('../data/resources.json', {cache: 'no-store'});
            if (!res.ok) throw new Error('HTTP ' + res.status);
            renderGroups(await res.json());
        } catch (e) {
            const root = $('#resource-groups');
            if (root) root.innerHTML = '<div class="res-empty">Failed to load resources. Please refresh.</div>';
            console.error('[resources] load failed:', e);
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
