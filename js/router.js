// Routing Logic
function handleRoute() {
    const hash = window.location.hash.slice(1) || 'home'; // Default to home (splash page)
    const [path, query] = hash.split('?');

    // Active Tab Handling
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    // Deactivate all
    tabButtons.forEach(btn => btn.classList.remove('active'));
    tabContents.forEach(content => content.classList.remove('active'));

    // Activate target tab
    const targetTabBtn = document.querySelector(`.tab-btn[data-tab="${path}"]`);
    const targetTabContent = document.getElementById(path);

    if (targetTabBtn) targetTabBtn.classList.add('active');
    if (targetTabContent) targetTabContent.classList.add('active');

    // Ensure running games and special post effects are cleaned up when leaving their routes
    if (path !== 'games' && typeof window.cleanupGameStage === 'function') {
        window.cleanupGameStage();
    }
    if (path !== 'blog' && typeof window.cleanupBarkExperience === 'function') {
        window.cleanupBarkExperience();
    }

    // Specific Route Handling
    if (path === 'blog') {
        if (query && query.startsWith('post=')) {
            const slug = query.split('=')[1];
            if (typeof renderBlogPost === 'function') renderBlogPost(slug);
        } else {
            const tagMatch = query ? query.match(/tag=([^&]+)/) : null;
            const activeTag = tagMatch ? decodeURIComponent(tagMatch[1]) : 'All';
            if (typeof showBlogList === 'function') showBlogList(activeTag);
        }
    } else if (path === 'games') {
        const params = new URLSearchParams(query || '');
        const playSlug = params.get('play');
        if (playSlug) {
            if (typeof window.renderGamePlayer === 'function') window.renderGamePlayer(playSlug);
        } else {
            const activeTag = params.get('tag') || 'All';
            if (typeof window.showGamesList === 'function') window.showGamesList(activeTag);
        }
    } else if (path === 'about' && typeof window.resetAboutTimelineToWork === 'function') {
        window.resetAboutTimelineToWork();
    }

    // Scroll to top if mostly a page change
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Google Analytics Virtual Pageview
    if (typeof gtag === 'function') {
        gtag('event', 'page_view', {
            page_path: '/' + path + (query ? '?' + query : '')
        });
    }
}

// Tab Click Listeners - Now just update hash
function initTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const targetTab = button.getAttribute('data-tab');
            window.location.hash = targetTab;
        });
    });
}

// Init Router listeners
window.addEventListener('hashchange', handleRoute);
window.addEventListener('DOMContentLoaded', () => {
    initTabs();
    handleRoute();
});
window.addEventListener('load', () => {
    // Prevent the browser's native #tab fragment scroll from hiding <nav> on direct load
    const hash = window.location.hash.slice(1).split('?')[0];
    if (['home', 'blog', 'games', 'about', 'contact'].includes(hash)) {
        window.scrollTo(0, 0);
    }
});
