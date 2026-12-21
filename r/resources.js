/* Resources index renderer — data/resources.json drives all entries.
   Category tabs: one category visible at a time, with hash deep-linking. */
(function () {
    const $ = (s, r = document) => r.querySelector(s);

    function esc(s) {
        return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }

    function cardHtml(it) {
        const target = it.external ? ' target="_blank" rel="noopener"' : '';
        const go = it.external ? 'Open site ↗' : 'View page →';
        return `<a class="res-card" href="${esc(it.href)}"${target}>
            <div class="rc-top"><h3>${esc(it.title)}</h3>${it.badge ? `<span class="rc-badge">${esc(it.badge)}</span>` : ''}</div>
            <p>${esc(it.desc)}</p>
            <span class="rc-go">${go}</span>
        </a>`;
    }

    function render(data) {
        const tabsRoot = $('#resource-tabs');
        const groupsRoot = $('#resource-groups');
        if (!tabsRoot || !groupsRoot) return;

        const cats = Array.isArray(data.categories) ? data.categories : [];
        const items = Array.isArray(data.items) ? data.items : [];
        if (!cats.length) {
            groupsRoot.innerHTML = '<div class="res-empty">Nothing here yet — coming soon.</div>';
            return;
        }

        const count = id => items.filter(it => it.category === id).length;
        const initial = (location.hash || '').slice(1);
        let active = cats.some(c => c.id === initial) ? initial : cats[0].id;

        function show(id) {
            active = id;
            for (const b of tabsRoot.querySelectorAll('.res-tab')) {
                b.setAttribute('aria-selected', String(b.dataset.cat === id));
            }
            const cat = cats.find(c => c.id === id);
            const list = items.filter(it => it.category === id);
            const cards = list.length
                ? `<div class="res-grid">${list.map(cardHtml).join('')}</div>`
                : `<div class="res-empty">Nothing here yet — coming soon.</div>`;
            groupsRoot.innerHTML = `<section class="res-group" aria-labelledby="res-${esc(cat.id)}">
                <h2 id="res-${esc(cat.id)}" class="sr-only">${esc(cat.title)}</h2>
                <p class="section-desc">${esc(cat.desc)}</p>
                ${cards}
            </section>`;
            if (location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id);
        }

        tabsRoot.innerHTML = cats.map(cat =>
            `<button type="button" class="res-tab" role="tab" data-cat="${esc(cat.id)}" aria-selected="false">${esc(cat.title)}<span class="tab-count">${count(cat.id)}</span></button>`
        ).join('');
        tabsRoot.querySelectorAll('.res-tab').forEach(btn => {
            btn.addEventListener('click', () => show(btn.dataset.cat));
        });
        tabsRoot.addEventListener('keydown', e => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            const idx = cats.findIndex(c => c.id === active);
            const next = cats[(idx + (e.key === 'ArrowRight' ? 1 : -1) + cats.length) % cats.length];
            show(next.id);
            tabsRoot.querySelector(`.res-tab[data-cat="${next.id}"]`).focus();
        });

        show(active);
    }

    async function init() {
        try {
            const res = await fetch('../data/resources.json', {cache: 'no-store'});
            if (!res.ok) throw new Error('HTTP ' + res.status);
            render(await res.json());
        } catch (e) {
            const root = $('#resource-groups');
            if (root) root.innerHTML = '<div class="res-empty">Failed to load resources. Please refresh.</div>';
            console.error('[resources] load failed:', e);
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
