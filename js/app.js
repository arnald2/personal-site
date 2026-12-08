// Entry point for content initialization
document.addEventListener('DOMContentLoaded', () => {
    // Render timeline (now in About tab)
    const aboutContainer = document.getElementById('about-container');
    const toggle = document.getElementById('work-life-toggle');

    function renderTimeline(isWork) {
        if (!aboutContainer) return;

        const contentKey = isWork ? 'workTimeline' : 'timeline';
        const content = window.contentData ? window.contentData[contentKey] : '';

        if (content) {
            console.log('Rendering timeline content for:', contentKey);
            aboutContainer.innerHTML = content;
            // Initialize timeline after rendering
            if (typeof initTimeline === 'function') {
                initTimeline();
            } else {
                console.error('initTimeline is not a function');
            }
        } else {
            console.error('No content found for key:', contentKey);
            console.log('Available keys:', window.contentData ? Object.keys(window.contentData) : 'contentData is undefined');
        }
    }

    if (aboutContainer) {
        const balanceToggle = document.getElementById('balance-toggle-wrapper');
        let isWorkActive = true; // Always default to Work timeline

        function syncBalanceToggleUI() {
            if (!balanceToggle) return;
            balanceToggle.classList.toggle('work-active', isWorkActive);
        }

        // Initial render (Work timeline by default)
        syncBalanceToggleUI();
        renderTimeline(true);

        // Expose reset hook so navigating to About always defaults back to Work
        window.resetAboutTimelineToWork = function () {
            if (!isWorkActive) {
                isWorkActive = true;
                syncBalanceToggleUI();
                renderTimeline(true);
            } else {
                syncBalanceToggleUI();
            }
        };

        // Toggle listener — only switches to Life if someone explicitly clicks the scale
        if (balanceToggle) {
            balanceToggle.addEventListener('click', () => {
                isWorkActive = !isWorkActive;
                syncBalanceToggleUI();
                renderTimeline(isWorkActive);
            });
        }
    }
});
