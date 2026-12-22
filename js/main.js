/* ROMA Lab — main client script (no deps) */

/* ----------------- Utilities ----------------- */
const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const $  = (sel, root=document) => root.querySelector(sel);
const $$ = (sel, root=document) => Array.from(root.querySelectorAll(sel));
const slugify = (s='') =>
    (s||'').toString().trim().toLowerCase()
        .replace(/[^\w\s-]/g,'').replace(/\s+/g,'-').replace(/-+/g,'-');


function getScrollY(){
    return window.pageYOffset
        || document.scrollingElement?.scrollTop
        || document.documentElement.scrollTop
        || document.body.scrollTop
        || 0;
}


/* ----------------- State ----------------- */
let DATA = null;
let ROMA_TIERS = {};
let CCF_BY_YEAR = {};
async function loadRomaTiers(prefix=''){
    try{
        const r = await fetch(prefix + 'data/venue-tiers.json', {cache:'no-store'});
        if (r.ok) ROMA_TIERS = await r.json();
    }catch{}
    try{
        const r = await fetch(prefix + 'data/ccf-by-year.json', {cache:'no-store'});
        if (r.ok) CCF_BY_YEAR = await r.json();
    }catch{}
}
function ccfForYear(venue, year, fallback){
    const o = CCF_BY_YEAR[String(venue||'').trim()];
    if (!o) return fallback || '';
    return (Number(year) >= 2026 ? o.from2026 : o.pre2026) || '';
}
let stopNewsScroll = null;
let stopPeopleScroll = null;
let stopResearchScroll = null;
let stopPubScroll = null;
let _suppressUnlockRestoreOnce = false;   // 仅下一次 unlock 时不恢复 scrollY



function smoothScrollTo(targetEl, duration=900, easingFn=(t)=>1-(1-t)**5, startYOverride=null){
    const start = (startYOverride != null) ? startYOverride : getScrollY();
    const rect = targetEl.getBoundingClientRect();

    const header = document.querySelector('header.site-header');
    let headerOffset = 0;
    if (header) headerOffset = Math.round(header.getBoundingClientRect().height) + 8;

    const to = rect.top + start - headerOffset;
    const startTime = performance.now();

    function step(now){
        const t = Math.min(1, (now - startTime) / duration);
        const eased = easingFn(t);
        window.scrollTo(0, start + (to - start) * eased);
        if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
}


/* ----------------- Hash Router (only for # links) ----------------- */
// function setActive(hash) {
//     const id = (hash || '#home').replace('#','') || 'home';
//     // 标记激活项（只针对 # 锚点链接）
//     $$('a[data-link][href^="#"]').forEach(a => a.classList.toggle('active', a.getAttribute('href') === hash));
//     const target = document.getElementById(id);
//     // if (target && !prefersReduced) target.scrollIntoView({behavior:'smooth', block:'start'});
//     if (target && !prefersReduced) smoothScrollTo(target, 100); // 1000ms 可自行调慢/调快
//     history.replaceState(null, '', hash);
// }


function setActive(hash, { force = false, startFromY = null } = {}) {
    const id = (hash || '#home').replace('#','') || 'home';
    const target = document.getElementById(id);
    const currentHash = location.hash || '#home';

    $$('a[data-link][href^="#"]').forEach(a => {
        a.classList.toggle('active', a.getAttribute('href') === hash);
    });

    if (target && !prefersReduced) {
        // 把可靠的起点 Y 传进去（没有就用函数内部的 window.scrollY）
        smoothScrollTo(target, 900, undefined, startFromY);
    }

    if (force || currentHash !== hash) {
        history.replaceState(null, '', hash);
    }
}



function wireHashRouter() {
    $$('a[data-link][href^="#"]').forEach(a => {
        a.addEventListener('click', (e) => {
            e.preventDefault();
            const hash = a.getAttribute('href');
            const go = (startY)=> setActive(hash, { force: true, startFromY: startY });

            if (drawerOpen) {
                closeMobileMenu(go);
            } else {
                go(getScrollY());
            }
        });
    });

    window.addEventListener('hashchange', () => {
        setActive(location.hash || '#home', { force: true, startFromY: getScrollY() });
    });
}


/* ----------------- Theme toggle (persist) ----------------- */
function applySavedTheme(){
    const saved = localStorage.getItem('roma-theme');
    document.body.classList.toggle('light', saved === 'light');
}
function wireThemeToggle(){
    const btn = document.getElementById('theme-toggle');
    if (!btn || btn.dataset.themeWired) return;
    btn.dataset.themeWired = '1';
    btn.addEventListener('click', ()=>{
        const toLight = !document.body.classList.contains('light');
        document.body.classList.toggle('light', toLight);
        localStorage.setItem('roma-theme', toLight ? 'light' : 'dark');
    });
}

/* ----------------- Footer year ----------------- */
function setYear(){ const y = document.getElementById('year'); if (y) y.textContent = new Date().getFullYear(); }


// --- Body-level scroll lock helpers ---
let _savedScrollY = 0;
function lockBodyScroll() {
    const body = document.body;
    _savedScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    body.style.position = 'fixed';
    body.style.top = `-${_savedScrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    // 可选：补偿桌面端滚动条宽度，避免布局抖动
    const sw = window.innerWidth - document.documentElement.clientWidth;
    if (sw > 0) body.style.paddingRight = sw + 'px';
}


function unlockBodyScroll() {
    const body = document.body;
    const y = _savedScrollY || 0;
    body.style.position = '';
    body.style.top = '';
    body.style.left = '';
    body.style.right = '';
    body.style.width = '';
    body.style.paddingRight = '';
    window.scrollTo(0, y);   // 这一步很关键，避免跳到顶部
}


/* ----------------- Mobile menu (drawer overlay) ----------------- */
let drawerOpen = false;


function navigateAfterDrawerClose(hash){
    const drawer = $('#mobile-drawer');
    if (!drawer) { setActive(hash); return; }

    const run = ()=> {
        setActive(hash); // 内部会用 smoothScrollTo，并计算 header 遮挡
    };

    // 若当前就没开抽屉，直接滚
    if (!drawerOpen || !drawer.classList.contains('show')) {
        run();
        return;
    }

    // 抽屉关闭后再滚
    const onEnd = ()=> {
        drawer.removeEventListener('transitionend', onEnd);
        run();
    };
    drawer.addEventListener('transitionend', onEnd, { once: true });
    closeMobileMenu();
}



function openMobileMenu(){
    const drawer = $('#mobile-drawer');
    const overlay = $('#nav-overlay');
    const menuBtn = $('#menu');
    if (!drawer || !overlay) return;

    lockBodyScroll();   // 打开时

    drawer.classList.add('show');
    overlay.classList.add('show');
    drawer.setAttribute('aria-hidden', 'false');
    overlay.setAttribute('aria-hidden', 'false');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');



    drawerOpen = true;
}


function closeMobileMenu(afterUnlocked){  // afterUnlocked?: (startY:number)=>void
    const drawer = $('#mobile-drawer');
    const overlay = $('#nav-overlay');
    const menuBtn = $('#menu');
    if (!drawer || !overlay) return;

    drawer.classList.remove('show');
    overlay.classList.remove('show');
    drawer.setAttribute('aria-hidden', 'true');
    overlay.setAttribute('aria-hidden', 'true');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');


    const onEnd = ()=>{
        drawer.removeEventListener('transitionend', onEnd);

        // ① 先把当前焦点移走，避免浏览器把焦点还给 #menu 时把页面卷到顶部
        const active = document.activeElement;
        if (active && typeof active.blur === 'function') {
            active.blur();
        }

        // ② 恢复 body 滚动到打开抽屉前的位置
        unlockBodyScroll();

        if (typeof afterUnlocked === 'function') {
            // ③ 双 rAF 等布局/滚动完全稳定后再读“真正的当前位置”
            requestAnimationFrame(()=> {
                requestAnimationFrame(()=> {
                    const y = getScrollY();
                    afterUnlocked(y);
                });
            });
        }
    };


    const computed = getComputedStyle(drawer);
    const dur = (parseFloat(computed.transitionDuration)||0) + (parseFloat(computed.transitionDelay)||0);
    if (dur > 0) {
        drawer.addEventListener('transitionend', onEnd, { once: true });
    } else {
        onEnd();
    }

    drawerOpen = false;
}



// function openMobileMenu(){
//     const drawer = $('#mobile-drawer');
//     const overlay = $('#nav-overlay');
//     if (!drawer || !overlay) return;
//     drawer.classList.add('show');
//     overlay.classList.add('show');
//     document.documentElement.style.overflow = 'hidden';
//     drawerOpen = true;
// }
// function closeMobileMenu(){
//     const drawer = $('#mobile-drawer');
//     const overlay = $('#nav-overlay');
//     if (!drawer || !overlay) return;
//     drawer.classList.remove('show');
//     overlay.classList.remove('show');
//     document.documentElement.style.overflow = '';
//     drawerOpen = false;
// }


function wireMobileMenu(){
    const menuBtn = document.getElementById('menu');
    const overlay = $('#nav-overlay');
    const drawer  = $('#mobile-drawer');

    if (menuBtn){
        menuBtn.addEventListener('click', ()=>{
            drawerOpen ? closeMobileMenu() : openMobileMenu();
        });
    }
    if (overlay){
        overlay.addEventListener('click', (e)=>{
            if (e.target === overlay) closeMobileMenu();
        });
    }
    document.addEventListener('keydown', (e)=>{
        if (e.key === 'Escape' && drawerOpen) closeMobileMenu();
    });

    // 只在切回桌面端时收起抽屉；隐藏/显示内联导航交给 CSS。
    function handleResize(){
        const isSmall = window.innerWidth < 720;
        if (!isSmall) closeMobileMenu();
    }
    window.addEventListener('resize', handleResize);
    handleResize();
}

// function wireMobileMenu(){
//     const menuBtn = document.getElementById('menu');
//     const overlay = $('#nav-overlay');
//     if (menuBtn){
//         menuBtn.addEventListener('click', ()=>{
//             drawerOpen ? closeMobileMenu() : openMobileMenu();
//         });
//     }
//     if (overlay){
//         overlay.addEventListener('click', (e)=>{
//             // 点击遮罩任意位置关闭
//             if (e.target === overlay) closeMobileMenu();
//         });
//     }
//     // Esc 关闭
//     document.addEventListener('keydown', (e)=>{ if (e.key === 'Escape' && drawerOpen) closeMobileMenu(); });
//
//     // 小屏显示 menu 按钮；宽屏显示常规导航
//     function handleResize(){
//         const isSmall = window.innerWidth < 720;
//         const navInline = $('.nav-links-inline');
//         if (navInline) navInline.style.display = isSmall ? 'none' : '';
//         if (!isSmall) closeMobileMenu();
//     }
//     window.addEventListener('resize', handleResize);
//     handleResize();
// }

/* ----------------- Image fallback helper ----------------- */
function applyImageFallbacks(root=document){
    const imgs = root.querySelectorAll('img[data-fallback]');
    imgs.forEach(img=>{
        if (!img.getAttribute('src')) return replace(img);
        img.addEventListener('error', ()=> replace(img), {once:true});
    });
    function replace(img){
        const kind = img.dataset.fallback;
        let repl;
        if (kind === 'avatar'){
            repl = document.createElement('div');
            repl.className = 'avatar placeholder';
            repl.setAttribute('role','img');
            if (img.alt) repl.setAttribute('aria-label', img.alt);
        } else {
            repl = document.createElement('div');
            repl.className = 'project-cover placeholder';
            repl.setAttribute('aria-hidden','true');
        }
        img.replaceWith(repl);
    }
}

/* ----------------- Paged auto-scroll (shared) ----------------- */
function setupStepScroll(el, {
    axis='y', pause=2200, duration=600, selector=':scope > *', pauseOnHover=true
} = {}){
    if (!el || prefersReduced || window.innerWidth < 720) return ()=>{}; // 手机禁用
    // if (!el || prefersReduced) return () => {};
    let timer = null;
    let dir = 1;

    function items() {
        return Array.from(el.querySelectorAll(selector)).filter(n => n.offsetParent !== null);
    }
    function atTop()  { return el[axis === 'y' ? 'scrollTop' : 'scrollLeft'] <= 0; }
    function atEnd()  {
        return axis === 'y'
            ? el.scrollTop + el.clientHeight >= el.scrollHeight - 1
            : el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
    }
    function scrollToItem(i){
        const arr = items();
        if (!arr.length) return;
        const safe = Math.max(0, Math.min(i, arr.length - 1));
        const target = arr[safe];
        const offset = axis === 'y'
            ? target.offsetTop - el.offsetTop
            : target.offsetLeft - el.offsetLeft;
        const pos = axis === 'y'
            ? { top: offset, behavior: 'smooth' }
            : { left: offset, behavior: 'smooth' };
        el.scrollTo(pos);
    }
    function schedule(){
        clearTimeout(timer);
        timer = setTimeout(step, pause + duration);
    }
    function closestIndex(){
        const arr = items();
        if (!arr.length) return 0;
        const cur = axis === 'y' ? el.scrollTop : el.scrollLeft;
        let best = 0, bestDist = Infinity;
        arr.forEach((node, i) => {
            const pos = axis === 'y' ? (node.offsetTop - el.offsetTop) : (node.offsetLeft - el.offsetLeft);
            const d = Math.abs(pos - cur);
            if (d < bestDist){ bestDist = d; best = i; }
        });
        return best;
    }
    function step(){
        const arr = items();
        if (arr.length <= 1) return;

        if (atEnd()) dir = -1;
        if (atTop()) dir = 1;

        const currentIndex = closestIndex();
        const nextIndex = currentIndex + dir;

        if (nextIndex >= arr.length) { dir = -1; scrollToItem(arr.length - 2 >= 0 ? arr.length - 2 : 0); }
        else if (nextIndex < 0)      { dir = 1;  scrollToItem(1 < arr.length ? 1 : 0); }
        else                         { scrollToItem(nextIndex); }

        schedule();
    }

    const stop = () => { clearTimeout(timer); timer = null; };
    const resume = () => { if (!timer) schedule(); };

    if (pauseOnHover){
        el.addEventListener('mouseenter', stop);
        el.addEventListener('mouseleave', resume);
    }
    el.addEventListener('wheel', stop, {passive:true});
    el.addEventListener('touchstart', stop, {passive:true});
    el.addEventListener('keydown', stop);

    scrollToItem(0);
    schedule();
    return stop;
}


// ---- Lazy append helper (batch render for long lists) ----
// htmlList: 由 HTML 字符串组成的数组；appendCallback: 每次追加后回调(可用于图片fallback/过滤)
function lazyAppend(container, htmlList, {
    batchMobile = 8,
    batchDesktop = 9999,        // 桌面一次性全部渲染
    selectorLast = ':scope > *',// 观察容器最后一个子元素
    rootMargin = '200px',       // 触底前 200px 预加载
    appendCallback = null
} = {}){
    if (!container || !Array.isArray(htmlList)) return { stop:()=>{} };

    const isMobile = window.innerWidth < 721;
    const batch = isMobile ? batchMobile : batchDesktop;
    let index = 0;
    const total = htmlList.length;

    function appendChunk(n){
        if (index >= total) return;
        const end = Math.min(total, index + n);
        const frag = document.createDocumentFragment();
        for (let i = index; i < end; i++){
            const wrap = document.createElement('div');
            wrap.innerHTML = htmlList[i];
            // 将子节点展开插入（避免多一层 div）
            while (wrap.firstChild) frag.appendChild(wrap.firstChild);
        }
        container.appendChild(frag);
        index = end;
        if (typeof appendCallback === 'function') appendCallback(index, total);
    }

    // 初次渲染
    appendChunk(batch);

    // 若已全部渲染，直接返回
    if (index >= total) return { stop:()=>{} };

    // 观察容器末尾，靠近底部则追加
    const io = new IntersectionObserver((entries)=>{
        const hit = entries.some(e => e.isIntersecting);
        if (!hit) return;
        appendChunk(batch);
        // 重新观察新的“最后一个”
        const last = container.querySelector(selectorLast + ':last-child');
        if (last) io.observe(last);
    }, { root: container, rootMargin, threshold: 0.01 });

    // 启动观察（容器可能暂时为空，延后一帧）
    requestAnimationFrame(()=>{
        const last = container.querySelector(selectorLast + ':last-child');
        if (last) io.observe(last);
    });

    return { stop: ()=> io.disconnect() };
}





/* BEGIN PATCH: main.js (loadReputationHome) */
/* BEGIN PATCH: loadReputationHome (star + keep original order) */
async function loadReputationHome(){
    const mount = document.getElementById('repute-list');
    if (!mount) return;

    // 清掉 HTML 里预置的 loading 提示
    mount.innerHTML = '';

    // 拉数据
    let rep = { settings: { home_limit: 6 }, items: [] };
    try {
        const r = await fetch('data/reputation.json', { cache: 'no-store' });
        if (r.ok) rep = await r.json();
    } catch(e){ console.warn('[repute] load failed', e); }

    const K = Number(rep.settings?.home_limit || 6);

    // 只取 star=true；保持 JSON 原始顺序；不按 year 排序
    const raw = Array.isArray(rep.items) ? rep.items : [];
    const starred = raw.filter(it => it && it.star === true);

    const items = starred.slice(0, K);

    const cards = items.map(it => {
        const avatar = it.avatar
            ? `<img src="${it.avatar}" alt="${it.name||'Peer'}" data-fallback="avatar">`
            : `<div class="avatar placeholder" aria-label="${it.name||'Peer'}"></div>`;

        const meta = [it.role || '', (it.year ?? '')].filter(Boolean).join(' · ');
        const honorChips = Array.isArray(it.honor) && it.honor.length
            ? `<ul class="repute-honors">${it.honor.map(h => `<li class="chip chip--honor">${h}</li>`).join('')}</ul>`
            : '';

        return `
      <article class="repute-card card fx" role="listitem">
        <div class="repute-media media-fx">${avatar}</div>
        <div class="repute-body">
          <div class="repute-topline">
            <span class="repute-name">${it.name||''}</span>
            <span class="repute-meta">${meta}</span>
          </div>
          ${honorChips}
          <div class="repute-quote prose">${it.quote_html||''}</div>
        </div>
      </article>`;
    });

    // 插入 + 占位头像 +（可选）纵向步进滚动
    const lazy = lazyAppend(mount, cards, {
        batchMobile: 3,
        batchDesktop: 9999,
        selectorLast: ':scope > .repute-card',
        rootMargin: '200px',
        appendCallback: ()=>{
            applyImageFallbacks(mount);
            if (window.innerWidth >= 721 && typeof setupStepScroll === 'function'){
                if (!window.__reputeScrollStop){
                    window.__reputeScrollStop = setupStepScroll(mount, {
                        axis: 'y', pause: 2400, duration: 650, selector: ':scope > .repute-card'
                    });
                }
            }
        }
    });
}
document.addEventListener('DOMContentLoaded', loadReputationHome);
/* END PATCH */

// async function loadReputationHome(){
//     const mount = document.getElementById('repute-list');
//     if (!mount) return;
//
//     // 拉数据
//     let rep = { settings: { home_limit: 6 }, items: [] };
//     try {
//         const r = await fetch('data/reputation.json', { cache: 'no-store' });
//         if (r.ok) rep = await r.json();
//     } catch(e){ console.warn('[repute] load failed', e); }
//
//     const K = Number(rep.settings?.home_limit || 6);
//     const items = (rep.items || [])
//         .slice()
//         .sort((a,b)=>(b.year||0)-(a.year||0))
//         .slice(0, K);
//
//     // 生成“左图右文”的宽卡，整卡抛光（与 people/life 一致的感觉）
//     const cards = items.map(it => {
//         const avatar = it.avatar
//             ? `<img src="${it.avatar}" alt="${it.name}" data-fallback="avatar">`
//             : `<div class="avatar placeholder" aria-label="${it.name||'Peer'}"></div>`;
//
//         // const meta = [it.role||'', it.year||''].filter(Boolean).join(' · ');
//         const meta = [it.role || '', (it.year ?? '')].filter(Boolean).join(' · ');
//         // honor chips: 有就显示，没有就空
//         const honorChips = Array.isArray(it.honor) && it.honor.length
//             ? `<ul class="repute-honors">${it.honor.map(h => `<li class="chip chip--honor">${h}</li>`).join('')}</ul>`
//             : '';
//         return `
//       <article class="repute-card card fx" role="listitem">
//         <div class="repute-media media-fx">
//           ${avatar}
//         </div>
//         <div class="repute-body">
//           <div class="repute-topline">
//           <span class="repute-name">${it.name||''}</span>
//           <span class="repute-meta">${meta}</span>
//           </div>${honorChips}
//           <div class="repute-quote prose">${it.quote_html||''}</div>
//         </div>
//       </article>`;
//     });
//
//     // 插入 + 占位头像 + 纵向自动步进滚动
//     const lazy = lazyAppend(mount, cards, {
//         batchMobile: 3,
//         batchDesktop: 9999,
//         selectorLast: ':scope > .repute-card',
//         rootMargin: '200px',
//         appendCallback: ()=>{
//             applyImageFallbacks(mount);
//             // 媒体抛光在 pages-mediafx.js 中基于 .media-fx 自动处理
//             if (window.innerWidth >= 721 && typeof setupStepScroll === 'function'){
//                 if (!window.__reputeScrollStop){
//                     window.__reputeScrollStop = setupStepScroll(mount, {
//                         axis: 'y', pause: 2400, duration: 650, selector: ':scope > .repute-card'
//                     });
//                 }
//             }
//         }
//     });
// }

document.addEventListener('DOMContentLoaded', loadReputationHome);
/* END PATCH */
















/* -------------------- BibTeX 支持：加载 + 解析 -------------------- */

async function loadPublicationsUnified(){
    await loadRomaTiers('');
    // 允许 settings.json 指定路径
    let settings = {};
    try{
        const r = await fetch('data/settings.json', {cache:'no-store'});
        if (r.ok) settings = await r.json();
    }catch{}

    const bibPath = settings.publications_bib || 'data/publications.bib';

    // 1) 先尝试 bib
    try{
        const r = await fetch(bibPath, {cache:'no-store'});
        if (r.ok){
            const bibText = await r.text();
            const pubs = parseBibTeXToPubs(bibText) || [];
            console.info('[pubs] loaded from BibTeX:', pubs.length);
            return pubs;
        }
    }catch(e){
        console.warn('[pubs] bib load failed:', e);
    }

    console.warn('[pubs] no publications loaded');
    return [];
}




function parseBibTeXToPubs(bibText){
    if (!bibText || typeof bibText !== 'string') return [];

    // 按条目切分：@type{key, ...}
    const entryRe = /@(\w+)\s*\{\s*([^,]+)\s*,([\s\S]*?)\}\s*(?=@|\s*$)/g;
    const pubs = [];
    let m;
    while ((m = entryRe.exec(bibText)) !== null){
        const typeRaw = m[1].trim();
        const key = m[2].trim();
        const body = m[3].trim();

        // 顶层逗号安全切分 k = {...} 或 "..."
        const fields = {};
        const parts = splitTopLevel(body, ',');
        for (const part of parts){
            const kv = part.split(/=(.+)/); // 只分第一个 "="
            if (kv.length < 2) continue;
            const k = kv[0].trim().toLowerCase();        // ← 统一小写
            let v = kv[1].trim();

            // 去掉收尾逗号
            if (v.endsWith(',')) v = v.slice(0, -1).trim();

            // 去掉外层引号/花括号（保留内容）
            if ((v.startsWith('{') && v.endsWith('}')) || (v.startsWith('"') && v.endsWith('"'))){
                v = v.slice(1, -1).trim();
            }
            // 兼容多行，合并空白
            v = v.replace(/\s+\n\s+/g, ' ').replace(/\s{2,}/g, ' ').trim();

            fields[k] = v;
        }

        pubs.push(mapBibToPub(typeRaw, key, fields));
    }
    return pubs;

    // 在顶层分隔符切分（忽略花括号/引号内的分隔符）
    function splitTopLevel(s, sepChar=','){
        const out = [];
        let buf = '';
        let depth = 0;
        let inQuote = false;
        for (let i=0;i<s.length;i++){
            const c = s[i];
            if (c === '"' && s[i-1] !== '\\') inQuote = !inQuote;
            else if (!inQuote){
                if (c === '{') depth++;
                else if (c === '}') depth = Math.max(0, depth-1);
            }
            if (c === sepChar && !inQuote && depth === 0){
                if (buf.trim()) out.push(buf.trim());
                buf = '';
            } else {
                buf += c;
            }
        }
        if (buf.trim()) out.push(buf.trim());
        return out;
    }
}


/**
 * 支持  value = { ...可嵌套花括号... }  或 value = " ... "
 * 简单状态机解析 key = value, key = value, ...
 */
function parseBibFields(body){
    const out = {};
    let i = 0, k = '', v = '', mode = 'key', quote = false, depth = 0;

    function commit(){
        if (!k) return;
        out[k.trim().toLowerCase()] = (v || '').trim().replace(/,$/,'');
        k = ''; v = ''; mode = 'key'; quote = false; depth = 0;
    }

    while (i < body.length){
        const ch = body[i];

        if (mode === 'key'){
            if (ch === '='){ mode = 'preval'; }
            else if (ch === '}' ){ break; }            // 条目结束
            else { k += ch; }
        }
        else if (mode === 'preval'){
            if (ch === '{'){ mode = 'brace'; depth = 1; v = ''; }
            else if (ch === '"'){ mode = 'quote'; quote = true; v=''; }
            else if (/\S/.test(ch)){ // 非空白，容忍裸值
                mode = 'bare'; v = ch;
            }
        }
        else if (mode === 'brace'){
            if (ch === '{') depth++;
            if (ch === '}'){
                depth--;
                if (depth === 0){ commit(); i++; continue; }
            }
            v += ch;
        }
        else if (mode === 'quote'){
            if (ch === '"' && body[i-1] !== '\\'){ commit(); i++; continue; }
            v += ch;
        }
        else if (mode === 'bare'){
            if (ch === ','){ commit(); }
            else if (ch === '}'){ commit(); break; }
            else { v += ch; }
        }
        i++;
    }
    return Object.fromEntries(Object.entries(out).map(([kk,vv])=>[kk.trim(), stripBraces(vv.trim())]));
}

// 去除最外层一对大括号（若存在）
function stripBraces(s){
    if (s.startsWith('{') && s.endsWith('}')) return s.slice(1, -1);
    return s;
}

// 将 "Last, First Middle" → "First Middle Last"
// 若无逗号或是组织名（大括号包裹），保持原样
function normalizeAuthorName(raw=''){
    let s = String(raw).trim();
    // 去掉外围大括号（例如 {ROMA Lab}），仅去一层
    const wasBraced = /^\{.*\}$/.test(s);
    if (wasBraced) s = s.slice(1, -1).trim();

    if (s.includes(',')){
        const parts = s.split(',').map(t => t.trim()).filter(Boolean);
        const last = parts.shift();                    // 第一段是 last name
        const rest = parts.join(' ').trim();           // 其余合并成 first/middle
        s = (rest ? (rest + ' ' + last) : last).replace(/\s+/g, ' ');
    } else {
        s = s.replace(/\s+/g, ' ');
    }
    return s;
}



function mapBibToPub(typeRaw, key, f){
    // authors：支持 author/authors，用 " and " 拆分，数组化
    // authors：支持 author/authors，用 " and " 拆分，并将 "Last, First" → "First Last"
    const authorField = f.author || f.authors || '';
    const authors = authorField
        ? authorField
            .split(/\s+and\s+/i)
            .map(a => normalizeAuthorName(a))
            .filter(Boolean)
        : [];

    // venue：优先识别 arXiv；否则 journal/booktitle/school/publisher
    const isArxiv = String(f.archiveprefix || f.archivePrefix || '').toLowerCase() === 'arxiv'
        || /arxiv/i.test(String(f.journal || ''))
        || !!f.eprint;
    const venue = isArxiv
        ? 'arXiv'
        : (f.journal || f.booktitle || f['book title'] || f.school || f.publisher || '');

    // year：取4位数字
    const year = Number((f.year || '').match(/\d{4}/)?.[0] || 0);

    // type：BibTeX → 站内
    const t = (typeRaw || '').toLowerCase();
    let type = 'Preprint';
    if (t === 'article') type = 'Journal';
    if (t === 'inproceedings' || t === 'proceedings') type = 'Conference';

    // pdf/code：优先显式字段；其次 url 若明显是 pdf（也放行 arxiv/pdf 这种即使没 .pdf 扩展名）
    const url = f.url || '';
    const pdfFromUrl = (/\.pdf(\?|$)/i.test(url) || /arxiv\.org\/pdf\//i.test(url)) ? url : '';
    const pdf = f.pdf || pdfFromUrl || '';
    const code = f.code || f.github || f.repository || '';

    // featured：默认 false；true/1/yes 视为 true（你 bib 里的 featured={true} 会被识别）
    const featured = ('featured' in f) ? /^y(es)?|true|1$/i.test(String(f.featured).trim()) : false;

    return {
        key,
        title: f.title || '',
        authors,                        // 数组
        venue,
        year,
        type,
        pdf,                            // 允许为空字符串（按钮仍渲染）
        code,                           // 允许为空字符串（按钮仍渲染）
        image: f.image || '',
        abstract: f.abstract || '',
        featured,
        ccf: ccfForYear(venue, year, f.ccf || f['ccf-rank'] || f.rank || ''),
        roma: ROMA_TIERS[venue] || '',
        note:f.note || '',
        bibtex: rebuildBibtex(typeRaw, key, f)
    };
}

function rebuildBibtex(typeRaw, key, f){
    const lines = Object.entries(f).map(([k,v])=>`  ${k} = {${v}}`);
    return `@${typeRaw}{${key},\n${lines.join(',\n')}\n}`;
}



/* ----------------- DATA LOADING ----------------- */
async function loadData(){
    try{
        // 新结构：拆分后的 JSON
        const load = async (path) => {
            try{ const r = await fetch(path, {cache:'no-store'}); if (!r.ok) throw 0; return await r.json(); }
            catch{ return null; }
        };
        const settings = await load('data/settings.json');
        const news      = await load('data/news.json');
        const people    = await load('data/people.json');
        const projects  = await load('data/projects.json');
        const gallery   = await load('data/gallery_cover.json');

        if (news || people || projects){
            return {
                news_visible: settings?.newsVisible ?? 3,
                news_cutoff: settings?.newsCutoff ?? null,
                manual_url:  settings?.manual_url ?? '/manual/',
                news: Array.isArray(news) ? news : (news?.items ?? []),
                people: (Array.isArray(people) ? people : (people?.items ?? [])).map(p=>({...p, slug: p.slug || slugify(p.name)})),
                projects: (Array.isArray(projects) ? projects : (projects?.items ?? [])).map(p=>({...p, slug: p.slug || slugify(p.title)})),
                publications: [],
                gallery: Array.isArray(gallery) ? gallery : (gallery?.items ?? [])
            };
        }

        return {news_visible:3, news:[], people:[], projects:[], publications:[], manual_url:'/manual/', gallery:[]};
    }catch(e){
        console.error('Failed to load data:', e);
        return {news_visible:3, news:[],people:[],projects:[],publications:[],manual_url:'/manual/', gallery:[]};
    }
}

/* ----------------- HOME RENDERERS ----------------- */
// Metrics
function renderMetrics(){
    $('#metric-pubs').innerHTML     = (DATA.publications?.length ?? 0) + "<sub>total</sub>";
    // [PROJECT hidden 2026-12-18] $('#metric-projects').innerHTML = (DATA.projects?.length ?? 0) + "<sub>active</sub>";
    $('#metric-members').innerHTML  = (DATA.people?.length ?? 0) + "<sub>people</sub>";
}

// News (with cutoff + visible count)
function renderHomeNews(){
    const list = $('#news-list'); if (!list) return;
    list.innerHTML = '';
    const cutoff = DATA.news_cutoff ? new Date(DATA.news_cutoff) : null;
    const items = (DATA.news||[])
        .filter(n => cutoff ? new Date(n.date) >= cutoff : true)
        .slice().sort((a,b)=> (b.date||'').localeCompare(a.date||''));

    items.forEach(n=>{
        const li = document.createElement('li');
        li.className = 'card news-card';
        li.innerHTML = `
      <div class="body">
        <div class="news-date">${new Date(n.date).toLocaleDateString()}</div>
        <div class="news-text">${n.text}</div>
      </div>`;
        list.appendChild(li);
    });

    if (stopNewsScroll) stopNewsScroll();
    fitHomeNewsToHero(list);
    stopNewsScroll = setupStepScroll(list, {axis:'y', pause:2200, duration:600});
}

// 首页右侧 News 面板高度跟随左侧主栏：超出部分截断，可滚动查看
function fitHomeNewsToHero(listEl){
    const wrap = listEl.closest('.hero-wrap');
    const aside = listEl.closest('aside');
    const left = wrap ? wrap.children[0] : null;
    if (!wrap || !aside || !left){
        listEl.style.maxHeight = '520px';
        return;
    }
    function fit(){
        const wide = window.matchMedia('(min-width: 901px)').matches;
        if (!wide){
            // 窄屏单列布局：不跟随高度，恢复默认行为
            listEl.style.maxHeight = '';
            listEl.classList.remove('is-clipped');
            return;
        }
        const headRow = aside.querySelector('.news-head');
        const headH = headRow && headRow.parentElement ? headRow.parentElement.getBoundingClientRect().height : 0;
        const cs = getComputedStyle(aside);
        const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
        const leftH = left.getBoundingClientRect().height;
        listEl.style.maxHeight = Math.max(160, Math.floor(leftH - headH - pad - 12)) + 'px';
        listEl.classList.toggle('is-clipped', listEl.scrollHeight > listEl.clientHeight + 4);
    }
    fit();
    if ('ResizeObserver' in window && !listEl._fitRO){
        listEl._fitRO = new ResizeObserver(fit);
        listEl._fitRO.observe(left);
        listEl._fitRO.observe(listEl);
    }
    if (!listEl._fitResize){
        listEl._fitResize = fit;
        window.addEventListener('resize', fit);
    }
}

// People (home)
const ICON_MAIL = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
const ICON_PERSON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/></svg>';

function personCardHome(p){
    const tags = (p.topics||[]).map(t=>`<span class="tag">${t}</span>`).join('');
    const personURL = `pages/person.html?slug=${encodeURIComponent(p.slug||slugify(p.name))}`;

    const avatarNode = p.avatar
        ? `<a class="avatar-link" href="${personURL}" target="_blank" rel="noopener">
         <img class="avatar" src="${p.avatar}" alt="${p.name}" loading="lazy" data-fallback="avatar" />
       </a>`
        : `<a class="avatar-link" href="${personURL}" target="_blank" rel="noopener">
         <div class="avatar placeholder" role="img" aria-label="${p.name}"></div>
       </a>`;

    const emailIcon = p.email ? `<a class="icon-btn" href="mailto:${p.email}" title="Email" aria-label="Email ${p.name}">${ICON_MAIL}</a>` : '';
    const profileIcon = `<a class="icon-btn" href="${personURL}" target="_blank" rel="noopener" title="Profile" aria-label="Profile of ${p.name}">${ICON_PERSON}</a>`;

    return `
  <article class="card" data-name="${p.name}" data-role="${p.role||''}" data-topics="${(p.topics||[]).join(' ')}">
    ${avatarNode}
    <div class="body">
      <div class="meta">${p.role||''}</div>
      <div class="name-row">
        <h3 style="margin:.2rem 0 .3rem">${p.name}</h3>
        <span class="mini-actions">${emailIcon}${profileIcon}</span>
      </div>
      <div class="meta">${p.affiliation||'—'}</div>
      <div class="tags">${tags}</div>
    </div>
  </article>`;
}


// function renderPeople(){
//     const grid = $('#people-grid'); if (!grid) return;
//     // 这里仍展示全量；如需仅 featured，可在数据中加 featured 标记并在此过滤
//     grid.innerHTML = (DATA.people||[]).map(personCardHome).join('');
//     applyImageFallbacks(grid);
//
//     if (stopPeopleScroll) stopPeopleScroll();
//     stopPeopleScroll = setupStepScroll(grid, {axis:'y', pause:2400, duration:650, selector:':scope > .card'});
// }

function applyPeopleFilter(){
    const q = ($('#people-search')?.value || '').toLowerCase();
    $$('#people-grid .card').forEach(card=>{
        const hay = (card.dataset.name + ' ' + card.dataset.role + ' ' + card.dataset.topics).toLowerCase();
        card.style.display = hay.includes(q) ? '' : 'none';
    });
}

function renderPeople(){
    const grid = $('#people-grid'); if (!grid) return;

    // 先清空，准备懒加载
    grid.innerHTML = '';

    const people = (DATA.people || []);
    const htmlList = people.map(personCardHome);

    // 使用懒加载；每次追加后做：图片占位 & 过滤 &（仅桌面）自动滚动
    const lazy = lazyAppend(grid, htmlList, {
        batchMobile: 3,
        batchDesktop: 9999,
        selectorLast: ':scope > .card',
        rootMargin: '200px',
        appendCallback: (done, total)=>{
            applyImageFallbacks(grid);
            applyPeopleFilter();

            // 自动步进滚动：移动端禁用，桌面端在首次追加后即可启动
            if (window.innerWidth >= 721){
                if (stopPeopleScroll) stopPeopleScroll();
                stopPeopleScroll = setupStepScroll(grid, {axis:'y', pause:2400, duration:650, selector:':scope > .card'});
            }
        }
    });

    // 搜索框监听（你已有监听，这里确保懒加载后也能触发过滤）
    $('#people-search')?.addEventListener('input', applyPeopleFilter);
}
$('#people-search')?.addEventListener('input', (e)=>{
    const q = e.target.value.toLowerCase();
    $$('#people-grid .card').forEach(card=>{
        const hay = (card.dataset.name + ' ' + card.dataset.role + ' ' + card.dataset.topics).toLowerCase();
        card.style.display = hay.includes(q) ? '' : 'none';
    });
});







// Research (home)
function projectCardHome(p){
    const detailURL = `pages/project.html?slug=${encodeURIComponent(p.slug||slugify(p.title))}`;
    const cover = p.cover
        ? `<a href="${detailURL}" target="_blank" rel="noopener" aria-label="${p.title}">
         <img class="project-cover" src="${p.cover}" alt="${p.title}" loading="lazy" data-fallback="cover"/>
       </a>`
        : `<a href="${detailURL}" target="_blank" rel="noopener" aria-label="${p.title}">
         <div class="project-cover placeholder" aria-hidden="true"></div>
       </a>`;
    const chips = (p.highlights||[]).map(h=>`<span class="tag">${h}</span>`).join('');
    const links = (p.links||[]).map(l=>`<a class="btn ghost" href="${l.href}" target="_blank" rel="noopener">${l.label}</a>`).join('');
    return `
  <article class="card" data-area="${p.area||''}">
    ${cover}
    <div class="body">
      <div class="meta">${p.area||''}</div>
      <h3 style="margin:.2rem 0 .3rem"><a href="${detailURL}" target="_blank" rel="noopener">${p.title}</a></h3>
      <p>${p.summary||''}</p>
      <div class="tags">${chips}</div>
      <div class="actions-row">${links}</div>
    </div>
  </article>`;
}


// function renderResearch(){
//     const grid = $('#research-grid'); if (!grid) return;
//     grid.innerHTML = (DATA.projects||[]).map(projectCardHome).join('');
//     applyImageFallbacks(grid);
//
//     if (stopResearchScroll) stopResearchScroll();
//     stopResearchScroll = setupStepScroll(grid, {axis:'y', pause:2400, duration:650, selector:':scope > .card'});
// }

function applyResearchFilter(){
    const v = $('#research-area-filter')?.value || '';
    $$('#research-grid .card').forEach(c=>{
        c.style.display = !v || c.dataset.area === v ? '' : 'none';
    });
}

function renderResearch(){
    const grid = $('#research-grid'); if (!grid) return;

    grid.innerHTML = '';

    const projects = (DATA.projects || []);
    const htmlList = projects.map(projectCardHome);

    const lazy = lazyAppend(grid, htmlList, {
        batchMobile: 6,                 // research 卡片稍大，手机端每批少一点
        batchDesktop: 9999,
        selectorLast: ':scope > .card',
        rootMargin: '200px',
        appendCallback: (done, total)=>{
            applyImageFallbacks(grid);
            applyResearchFilter();

            if (window.innerWidth >= 721){
                if (stopResearchScroll) stopResearchScroll();
                stopResearchScroll = setupStepScroll(grid, {axis:'y', pause:2400, duration:650, selector:':scope > .card'});
            }
        }
    });
}

// 过滤下拉保持不变（你已有），这里确保每次 change 都应用到后续追加的项
$('#research-area-filter')?.addEventListener('change', applyResearchFilter);
$('#research-area-filter')?.addEventListener('change', (e)=>{
    const v = e.target.value;
    $$('#research-grid .card').forEach(c=>{
        c.style.display = !v || c.dataset.area === v ? '' : 'none';
    });
});

// Publications (home) — 取消缩略图，一律不用图片
function pubHTML(p, idx){
    const authors = (p.authors||[]).join(', ');
    const btnPdf  = p.pdf  ? `<a class="btn" href="${p.pdf}" target="_blank" rel="noopener">PDF</a>` : '';
    const btnCode = p.code ? `<a class="btn ghost" href="${p.code}" target="_blank" rel="noopener">Code</a>` : '';
    const abstract = p.abstract ? `<p class="pub-abstract">${p.abstract}</p>` : '';
    return `
  <div class="pub-item" data-year="${p.year||''}" data-type="${p.type||''}" data-hay="${(p.title+' '+authors+' '+(p.venue||'')+' '+(p.type||'')).toLowerCase()}">
    <div class="pub-mid">
      <div class="title">${p.title}</div>
      <div class="authors">${authors}</div>
      <div class="venue">${p.venue||''} · <span class="tag">${p.type||''}</span> · <span class="tag">${p.year||''}</span></div>
      ${abstract}
      <pre class="bibtex" id="bib-${idx}" aria-hidden="true">${p.bibtex || ''}</pre>
    </div>
    <div class="pub-actions">
      ${btnPdf}${btnCode}
      <button class="btn ghost copy-bib" data-bib="${idx}">BibTeX</button>
    </div>
  </div>`;
}

function renderPubs(){
    const list = $('#pub-list');
    if (!list) return;

    const all = (DATA.publications || []).slice();

    const isFeatured = p => (p && (
        p.featured === true ||
        p.featured === 1 ||
        (typeof p.featured === 'string' && /^y(es)?|true|1$/i.test(p.featured))
    ));

    // 只取 featured（没有就显示空——你要改成回退显示全部也很容易）
    const src = all.filter(isFeatured)
        .sort((a,b)=> (Number(b.year||0) - Number(a.year||0)) || String(a.title||'').localeCompare(String(b.title||'')));

    list.innerHTML = src.map((p, idx)=>{
        const authorsText = Array.isArray(p.authors) ? p.authors.join(', ')
            : (typeof p.authors === 'string' ? p.authors : '');
        const yearTag = p.year ? `<span class="tag">${p.year}</span>` : '';
        // 2026-12-22 孙教授定：只标 CCF A；CCF B/C 等级不显示（保留 CCF T* 期刊分区与 CORE/CORA A*）
        const ccfRaw = String(p.ccf || '').trim();
        const ccf = (ccfRaw && !/^CCF\s+[BC]$/i.test(ccfRaw)) ? `· <span class="tag">${ccfRaw}</span>` : '';
        const roma = p.roma ? `· <a class="tag tag-link" href="https://roma-ai-lab.site/pages/venues.html" target="_blank" rel="noopener" title="ROMA Rank">ROMA ${p.roma}</a>` : '';
        const note = p.note ? `· <span class="tag">${p.note}</span>` : '';
        const abstract = p.abstract ? `<p class="pub-abstract">${p.abstract}</p>` : '';

        // 注意：PDF / Code 始终渲染按钮，即便 href 为空字符串
        const btnPdf  = `<a class="btn" href="${p.pdf || ''}" target="_blank" rel="noopener">PDF</a>`;
        const btnCode = `<a class="btn ghost" href="${p.code || ''}" target="_blank" rel="noopener">Code</a>`;

        return `
      <div class="pub-item" data-year="${p.year||''}" data-type="${p.type||''}" data-hay="${(p.title+' '+authorsText+' '+(p.venue||'')+' '+(p.type||'')).toLowerCase()}">
        <div class="pub-mid">
          <div class="title">${p.title}</div>
          <div class="authors">${authorsText}</div>
          <div class="venue">${p.venue||''} · ${yearTag}${ccf}${roma}${note}</div>
          ${abstract}
          <pre class="bibtex" id="bib-${idx}" aria-hidden="true">${p.bibtex || ''}</pre>
        </div>
        <div class="pub-actions">
          ${btnPdf}${btnCode}
          <button class="btn ghost copy-bib" data-bib="${idx}">Copy BibTeX</button>
        </div>
      </div>`;
    }).join('');

    // ROMA 标签：直接开新页，避免被父级点击逻辑拦截
    $$('.tag-link', list).forEach(a=>{
        a.addEventListener('click', (e)=>{
            e.preventDefault(); e.stopPropagation();
            window.open('https://roma-ai-lab.site/pages/venues.html', '_blank', 'noopener');
        });
    });

    // 复制 BibTeX
    $$('.copy-bib', list).forEach(btn=>{
        btn.addEventListener('click', async ()=>{
            const id = btn.getAttribute('data-bib');
            const el = document.getElementById('bib-'+id);
            const text = (el && el.textContent) ? el.textContent.trim() : '';
            try{
                if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
                else { const ta=document.createElement('textarea'); ta.value=text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); }
                const old=btn.textContent; btn.textContent='Copied!'; setTimeout(()=>btn.textContent=old,1200);
            }catch(e){ console.error(e); }
        });
    });

    if (stopPubScroll) stopPubScroll();
    stopPubScroll = setupStepScroll(list, {axis:'y', pause:2400, duration:650, selector:':scope > .pub-item'});
}





// function renderPubs(){
//     const list = $('#pub-list');
//     if (!list) return;
//
//     // 1) 数据源：优先展示 featured；若没有任何 featured，则降级为全部
//     const all = (DATA.publications || []).slice();
//     const featuredOnly = all.filter(p => p.featured === true || p.featured === 'true' || p.featured === 1 || /^y(es)?$/i.test(String(p.featured||'')));
//     const src = (featuredOnly.length ? featuredOnly : all)
//         .slice()
//         .sort((a,b)=> (Number(b.year||0) - Number(a.year||0)) || String(a.title||'').localeCompare(String(b.title||'')));
//
//     // 2) 渲染
//     list.innerHTML = src.map(pubHTML).join('');
//
//     // 如果你在 pubHTML 里仍然渲染了缩略图，可保留这行占位回退；否则无妨
//     if (typeof applyImageFallbacks === 'function') applyImageFallbacks(list);
//
//     // 3) 复制 BibTeX
//     $$('.copy-bib').forEach(btn=>{
//         btn.addEventListener('click', async ()=>{
//             const id = btn.getAttribute('data-bib');
//             const box = document.getElementById('bib-'+id);
//             const text = (box && box.textContent) ? box.textContent.trim() : '';
//             try{
//                 if (navigator.clipboard?.writeText) {
//                     await navigator.clipboard.writeText(text);
//                 } else {
//                     const ta = document.createElement('textarea');
//                     ta.value = text; document.body.appendChild(ta); ta.select();
//                     document.execCommand('copy'); document.body.removeChild(ta);
//                 }
//                 const old = btn.textContent;
//                 btn.textContent = 'Copied!';
//                 setTimeout(()=> btn.textContent = old, 1200);
//             }catch(e){ console.error('Clipboard failed', e); }
//         });
//     });
//
//     // 4) 自动步进滚动（仅针对可见项）
//     if (stopPubScroll) stopPubScroll();
//     stopPubScroll = setupStepScroll(list, {axis:'y', pause:2400, duration:650, selector:':scope > .pub-item'});
// }

// function renderPubs(){
//     const list = $('#pub-list');
//     if (!list) return;
//     list.innerHTML = (DATA.publications||[])
//         .slice().sort((a,b)=> (b.year - a.year) || a.title.localeCompare(b.title))
//         .map(pubHTML).join('');
//
//     // 复制 BibTeX
//     $$('.copy-bib').forEach(btn=>{
//         btn.addEventListener('click', async ()=>{
//             const id = btn.getAttribute('data-bib');
//             const box = document.getElementById('bib-'+id);
//             const text = (box && box.textContent) ? box.textContent.trim() : '';
//             try{
//                 if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
//                 else {
//                     const ta = document.createElement('textarea');
//                     ta.value = text; document.body.appendChild(ta); ta.select();
//                     document.execCommand('copy'); document.body.removeChild(ta);
//                 }
//                 const old = btn.textContent; btn.textContent = 'Copied!'; setTimeout(()=> btn.textContent = old, 1200);
//             }catch(e){ console.error('Clipboard failed', e); }
//         });
//     });
//
//     if (stopPubScroll) stopPubScroll();
//     stopPubScroll = setupStepScroll(list, {axis:'y', pause:2400, duration:650, selector:':scope > .pub-item'});
// }
function updatePubCount(){
    const visible = [...document.querySelectorAll('#pub-list .pub-item')].filter(x=>x.style.display !== 'none').length;
    const el = $('#pub-count'); if (el) el.textContent = visible;
}
function yearOptions(){
    const years = Array.from(new Set((DATA.publications||[]).map(p=>p.year))).sort((a,b)=>b-a);
    const sel = $('#pub-year'); if (!sel) return;
    years.forEach(y=>{ const o=document.createElement('option'); o.value=y; o.textContent=y; sel.appendChild(o); });
}
function filterPubs(){
    const q = $('#pub-search')?.value?.toLowerCase() || '';
    const year = $('#pub-year')?.value || '';
    const type = $('#pub-type')?.value || '';
    $$('#pub-list .pub-item').forEach(item=>{
        const byQ = item.dataset.hay.includes(q);
        const byY = !year || String(item.dataset.year) === year;
        const byT = !type || item.dataset.type === type;
        item.style.display = (byQ && byY && byT) ? '' : 'none';
    });
    updatePubCount();
}
$('#pub-search')?.addEventListener('input', filterPubs);
$('#pub-year')?.addEventListener('change', filterPubs);
$('#pub-type')?.addEventListener('change', filterPubs);

/* ----------------- Manual link ----------------- */
function wireManualLink(){
    const manualURL = DATA.manual_url || '/manual/';
    const navManual = $('#nav-manual');
    if (navManual) {
        navManual.addEventListener('click', (e) => {
            e.preventDefault();
            window.open(manualURL, '_blank', 'noopener');
        });
    }
    const manualCta = $('#manual-cta');
    if (manualCta) {
        manualCta.href = manualURL;
        manualCta.target = '_blank';
        manualCta.rel = 'noopener';
    }
    const call2students = $('#call2students');
    if (call2students) {
        call2students.href = manualURL;
        call2students.target = '_blank';
        call2students.rel = 'noopener';
    }
}

/* ---------- LIFE (Home preview) ---------- */
function renderLifeHome(limit=6){
    const grid = document.getElementById('life-home-grid');
    if (!grid) return;
    const items = (DATA.gallery || []).slice(0, limit);
    if (!items.length){
        grid.innerHTML = `<div class="meta">No photos yet.</div>`;
        return;
    }
    grid.classList.add('research'); // 用相同栅格
    grid.innerHTML = items.map(it => `
    <a class="card" href="pages/life.html" target="_blank" rel="noopener" title="${it.title || ''}">
      <img class="project-cover" src="${it.src}" alt="${it.title || ''}" loading="lazy" />
      <div class="body">
        <div class="meta">${it.date || ''}</div>
        <h3 style="margin:.2rem 0 .3rem" class="life-title">${it.title || ''}</h3>
        <div class="tags">${(it.tags||[]).map(t=>`<span class="tag">${t}</span>`).join('')}</div>
      </div>
    </a>
  `).join('');
}


/* ----------------- INIT ----------------- */

async function init(){
    applySavedTheme();
    setYear();

    // 1) 先加载基础数据（people / projects / news / 等）
    DATA = await loadData();

    // 2) 尝试用 BibTeX 覆盖 publications（失败则保持原有 JSON / lab-data）
    try{
        const pubs = await loadPublicationsUnified(); // 论文统一从 data/publications.bib 读取
        if (Array.isArray(pubs) && pubs.length){
            DATA.publications = pubs;
        }
    }catch(err){
        console.error('[init] loadPublicationsUnified failed:', err);
    }

    wireManualLink();

    // 3) 首屏渲染（注意顺序：yearOptions/renderPubs 依赖 DATA.publications）
    renderMetrics();
    renderHomeNews();
    renderPeople();
    renderResearch();
    yearOptions();     // ← 基于 DATA.publications 生成年份下拉
    renderPubs();      // ← 若首页只想展示精选，请在该函数内对 featured 过滤
    renderLifeHome();
    updatePubCount();

    // 4) 交互/路由
    wireHashRouter();
    wireThemeToggle();
    wireMobileMenu();

    // 5) 启动时滚动到 hash 对应区块（带平滑滚动版本的话也可保持不变）
    setActive(location.hash || '#home');
}


// async function init(){
//     applySavedTheme();
//     setYear();
//
//     DATA = await loadData();
//     wireManualLink();
//
//     renderMetrics();
//     renderHomeNews();
//     renderPeople();
//     renderResearch();
//     yearOptions();
//     renderPubs();
//     renderLifeHome();
//     updatePubCount();
//
//     wireHashRouter();
//     wireThemeToggle();
//     wireMobileMenu();
//
//     // 启动时滚动到 hash 对应区块
//     setActive(location.hash || '#home');
// }


// ---- Auto hero top gap = header height + 8px ----
(function autoHeroGap(){
    const header = document.querySelector('header.site-header');
    if (!header) return;

    function apply() {
        // 读取 header 实际高度（包含安全区 padding）
        const h = Math.round(header.getBoundingClientRect().height);
        const gap = Math.max(8, h + 8); // 至少保留 8px 的呼吸
        document.documentElement.style.setProperty('--hero-top-gap', gap + 'px');
    }

    apply(); // 首次应用

    // 方向/窗口变化时更新
    window.addEventListener('resize', apply);

    // iOS 地址栏伸缩或滚动后轻量防抖重算
    let t;
    window.addEventListener('scroll', () => {
        clearTimeout(t);
        t = setTimeout(apply, 120);
    }, { passive: true });
})();



// ---- Back-to-top (mobile only) ----
(function wireBackToTop(){
    const btn = document.getElementById('to-top');
    if(!btn) return;

    function setVisible(v){ btn.classList.toggle('hidden', !v); }
    // function onScroll(){
    //     const show = (window.scrollY || document.documentElement.scrollTop || 0) > 600;
    //     // 抽屉打开时隐藏
    //     if (typeof drawerOpen !== 'undefined' && drawerOpen) return setVisible(false);
    //     setVisible(show);
    // }
    function onScroll(){
        const y = (window.scrollY || document.documentElement.scrollTop || 0);
        // 桌面页面更长，阈值稍高；手机端保持 600
        const threshold = (window.innerWidth >= 721) ? 900 : 600;

        // 抽屉打开时隐藏（沿用你已有的 drawerOpen 变量）
        if (typeof drawerOpen !== 'undefined' && drawerOpen){
            btn.classList.add('hidden');
            return;
        }
        btn.classList.toggle('hidden', y <= threshold);
    }


    // 点击回到顶部（保留你已有的平滑滚动手感）
    btn.addEventListener('click', ()=>{
        if (prefersReduced) return window.scrollTo(0,0);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // 跟随滚动显示/隐藏
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();

    // 与抽屉开合联动（利用你现有的 open/closeMobileMenu）
    const _open = window.openMobileMenu, _close = window.closeMobileMenu;
    if (typeof _open === 'function'){
        window.openMobileMenu = function(){ _open.apply(this, arguments); setVisible(false); };
    }
    if (typeof _close === 'function'){
        window.closeMobileMenu = function(){ _close.apply(this, arguments); onScroll(); };
    }
})();



document.addEventListener('DOMContentLoaded', ()=>{ applySavedTheme(); wireThemeToggle(); });
document.addEventListener('DOMContentLoaded', init);


/* ---- helpers for news height ---- */

