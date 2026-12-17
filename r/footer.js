/* Shared footer + header helpers for r/ pages: theme, year, back-to-top */
(function () {
    function applySavedTheme() {
        if (localStorage.getItem('roma-theme') === 'light') document.body.classList.add('light');
    }
    function wireThemeToggle() {
        var btn = document.getElementById('theme-toggle');
        if (!btn) return;
        btn.addEventListener('click', function () {
            var toLight = !document.body.classList.contains('light');
            document.body.classList.toggle('light', toLight);
            localStorage.setItem('roma-theme', toLight ? 'light' : 'dark');
        });
    }
    function setYear() {
        var y = document.getElementById('year');
        if (y) y.textContent = new Date().getFullYear();
    }
    function wireBackToTop() {
        var btn = document.getElementById('to-top');
        if (!btn) return;
        function onScroll() {
            var y = window.scrollY || document.documentElement.scrollTop || 0;
            var threshold = window.innerWidth >= 721 ? 900 : 600;
            btn.classList.toggle('hidden', y <= threshold);
        }
        btn.addEventListener('click', function () {
            var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            window.scrollTo({top: 0, behavior: prefersReduced ? 'auto' : 'smooth'});
        });
        window.addEventListener('scroll', onScroll, {passive: true});
        onScroll();
    }
    function init() { applySavedTheme(); wireThemeToggle(); setYear(); wireBackToTop(); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
