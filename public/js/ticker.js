// js/ticker.js — Accessible News Ticker (WCAG 2.2.2 Pause, Stop, Hide)
document.addEventListener("DOMContentLoaded", () => {
    const tickerContent = document.getElementById('news-ticker-content');
    if (!tickerContent) return;

    const items = tickerContent.querySelectorAll('.ticker-item');
    if (items.length <= 1) return;

    const container = tickerContent.closest('.news-ticker-bar') || tickerContent.parentElement;
    let isPaused = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let hoverOrFocus = false;

    if (container && !container.querySelector('.ticker-pause-btn')) {
        const isHe = document.documentElement.lang === 'he' || document.documentElement.dir === 'rtl';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ticker-pause-btn';
        const syncBtn = () => {
            const label = isPaused
                ? (isHe ? 'המשך מבזק חדשות' : 'Play news ticker')
                : (isHe ? 'השהה מבזק חדשות' : 'Pause news ticker');
            btn.setAttribute('aria-label', label);
            btn.setAttribute('aria-pressed', isPaused ? 'true' : 'false');
            btn.title = label;
            btn.textContent = isPaused ? '▶' : '❚❚';
        };
        syncBtn();
        btn.addEventListener('click', () => {
            isPaused = !isPaused;
            syncBtn();
        });
        container.appendChild(btn);
    }

    if (container) {
        container.addEventListener('mouseenter', () => { hoverOrFocus = true; });
        container.addEventListener('mouseleave', () => { hoverOrFocus = false; });
        container.addEventListener('focusin', () => { hoverOrFocus = true; });
        container.addEventListener('focusout', () => { hoverOrFocus = false; });
    }

    let currentIndex = 0;
    const intervalTime = 4000;

    setInterval(() => {
        if (isPaused || hoverOrFocus) return;
        const currentItem = items[currentIndex];
        const nextIndex = (currentIndex + 1) % items.length;
        const nextItem = items[nextIndex];

        currentItem.classList.remove('active');
        currentItem.classList.add('exit');
        nextItem.classList.remove('exit');
        setTimeout(() => { nextItem.classList.add('active'); }, 50);
        setTimeout(() => { currentItem.classList.remove('exit'); }, 600);
        currentIndex = nextIndex;
    }, intervalTime);
});
