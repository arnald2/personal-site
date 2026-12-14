// Lazy-loaded Games Catalog & On-Demand Embedded Launcher
(function () {
    const REGISTRY_URL = 'content/games.json';

    let cachedGames = null;
    let pendingLoad = null;
    let currentFilterTag = 'All';
    let activeFullscreenHandler = null;
    let activePlayToken = 0;

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function isSafeGameUrl(rawUrl) {
        if (typeof rawUrl !== 'string') return false;
        const trimmed = rawUrl.trim();
        if (!trimmed || trimmed.startsWith('//')) return false;

        if (/^https?:\/\//i.test(trimmed)) {
            try {
                const parsed = new URL(trimmed);
                return parsed.protocol === 'https:' || parsed.protocol === 'http:';
            } catch {
                return false;
            }
        }

        // Reject any other explicit URI scheme (e.g. javascript:, data:, vbscript:)
        if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
            return false;
        }

        return true;
    }

    function isExternalUrl(url) {
        return /^https?:\/\//i.test(String(url || '').trim());
    }

    async function loadGamesRegistry(forceReload = false) {
        if (!forceReload && Array.isArray(cachedGames)) {
            return cachedGames;
        }
        if (!forceReload && pendingLoad) {
            return pendingLoad;
        }

        pendingLoad = fetch(REGISTRY_URL, { cache: 'no-cache' })
            .then(res => {
                if (!res.ok) {
                    throw new Error(`Failed to load games registry (HTTP ${res.status})`);
                }
                return res.json();
            })
            .then(payload => {
                const list = Array.isArray(payload && payload.games) ? payload.games : [];
                cachedGames = list.filter(item => item && typeof item.slug === 'string' && typeof item.title === 'string');
                return cachedGames;
            })
            .finally(() => {
                pendingLoad = null;
            });

        return pendingLoad;
    }

    function getArcadeEmblemSVG(index = 0) {
        const variant = index % 3;
        if (variant === 1) {
            return `
                <svg class="game-cover-svg" viewBox="0 0 240 150" aria-hidden="true">
                    <defs>
                        <pattern id="g-grid-${index}" width="24" height="24" patternUnits="userSpaceOnUse">
                            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="currentColor" stroke-width="0.6" opacity="0.18"/>
                        </pattern>
                    </defs>
                    <rect width="240" height="150" fill="url(#g-grid-${index})" />
                    <circle cx="120" cy="75" r="42" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="6 4" opacity="0.45" />
                    <circle cx="120" cy="75" r="24" fill="none" stroke="var(--accent)" stroke-width="1.8" opacity="0.85" />
                    <polygon points="114,64 134,75 114,86" fill="var(--accent)" opacity="0.9" />
                </svg>
            `;
        }
        if (variant === 2) {
            return `
                <svg class="game-cover-svg" viewBox="0 0 240 150" aria-hidden="true">
                    <line x1="24" y1="115" x2="216" y2="115" stroke="currentColor" stroke-width="1.2" opacity="0.3" />
                    <rect x="64" y="64" width="22" height="51" rx="3" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55" />
                    <rect x="109" y="42" width="22" height="73" rx="3" fill="none" stroke="var(--accent)" stroke-width="1.8" opacity="0.85" />
                    <rect x="154" y="78" width="22" height="37" rx="3" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.55" />
                    <circle cx="120" cy="27" r="4" fill="var(--accent)" />
                </svg>
            `;
        }
        return `
            <svg class="game-cover-svg" viewBox="0 0 240 150" aria-hidden="true">
                <rect x="52" y="42" width="136" height="66" rx="22" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55" />
                <line x1="88" y1="62" x2="88" y2="88" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" />
                <line x1="75" y1="75" x2="101" y2="75" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" />
                <circle cx="146" cy="68" r="5" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.8" />
                <circle cx="162" cy="82" r="5" fill="var(--accent)" opacity="0.9" />
            </svg>
        `;
    }

    function renderFilterBar(games) {
        const filterBar = document.getElementById('games-filter-bar');
        if (!filterBar) return;

        const tagCounts = new Map();
        games.forEach(game => {
            (Array.isArray(game.tags) ? game.tags : []).forEach(tag => {
                if (typeof tag === 'string' && tag.trim()) {
                    const clean = tag.trim();
                    tagCounts.set(clean, (tagCounts.get(clean) || 0) + 1);
                }
            });
        });

        if (tagCounts.size === 0) {
            filterBar.hidden = true;
            filterBar.innerHTML = '';
            return;
        }

        const tags = ['All', ...Array.from(tagCounts.keys())];
        if (!tags.includes(currentFilterTag)) {
            currentFilterTag = 'All';
        }

        filterBar.hidden = false;
        filterBar.innerHTML = tags.map(tag => {
            const count = tag === 'All' ? games.length : tagCounts.get(tag);
            const activeClass = tag === currentFilterTag ? ' active' : '';
            return `<button type="button" class="sub-tab-btn${activeClass}" data-game-tag="${escapeHtml(tag)}">${escapeHtml(tag)} (${count})</button>`;
        }).join('');

        filterBar.querySelectorAll('.sub-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const tag = btn.getAttribute('data-game-tag') || 'All';
                window.location.hash = tag === 'All' ? 'games' : `games?tag=${encodeURIComponent(tag)}`;
            });
        });
    }

    function renderEmptyState(container) {
        container.innerHTML = `
            <div class="games-empty-state">
                <div class="games-empty-icon" aria-hidden="true">
                    <svg viewBox="0 0 120 76" width="96" height="60" fill="none">
                        <rect x="14" y="12" width="92" height="52" rx="20" stroke="currentColor" stroke-width="2" opacity="0.7" />
                        <line x1="40" y1="29" x2="40" y2="47" stroke="var(--accent)" stroke-width="2.6" stroke-linecap="round" />
                        <line x1="31" y1="38" x2="49" y2="38" stroke="var(--accent)" stroke-width="2.6" stroke-linecap="round" />
                        <circle cx="76" cy="33" r="4" stroke="currentColor" stroke-width="2" opacity="0.8" />
                        <circle cx="88" cy="43" r="4" fill="var(--accent)" />
                    </svg>
                </div>
                <h3>Arcade Loading Soon</h3>
                <p>
                    No vibe-coded games are published yet. This tab stays dormant until you launch a game—so the rest of the site remains zero-overhead.
                </p>
                <div class="games-empty-hint">
                    <span>Add entries in <code>content/games.json</code> or drop builds in <code>games/&lt;slug&gt;/</code>.</span>
                </div>
            </div>
        `;
    }

    function renderErrorState(container, message) {
        container.innerHTML = `
            <div class="games-empty-state">
                <h3>Could not load games</h3>
                <p>${escapeHtml(message || 'An unexpected error occurred while reading the games catalog.')}</p>
                <button type="button" class="action-btn-secondary" id="games-retry-btn">Try Again</button>
            </div>
        `;
        const retryBtn = document.getElementById('games-retry-btn');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => {
                cachedGames = null;
                window.showGamesList(currentFilterTag);
            });
        }
    }

    function renderGamesGrid(games, filterTag) {
        const container = document.getElementById('games-container');
        if (!container) return;

        if (games.length === 0) {
            renderEmptyState(container);
            return;
        }

        const filtered = filterTag === 'All'
            ? games
            : games.filter(g => Array.isArray(g.tags) && g.tags.includes(filterTag));

        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="games-empty-state">
                    <h3>No games match "${escapeHtml(filterTag)}"</h3>
                    <button type="button" class="action-btn-secondary" id="games-clear-filter-btn">Show All Games</button>
                </div>
            `;
            const clearBtn = document.getElementById('games-clear-filter-btn');
            if (clearBtn) {
                clearBtn.addEventListener('click', () => {
                    window.location.hash = 'games';
                });
            }
            return;
        }

        container.innerHTML = filtered.map((game, idx) => {
            const indexStamp = String(idx + 1).padStart(2, '0');
            const safeUrl = isSafeGameUrl(game.url);
            const isExternalLaunch = game.launchMode === 'external';
            const hostLabel = isExternalUrl(game.url) ? 'External Pages' : 'Local Build';
            const tags = Array.isArray(game.tags) ? game.tags : [];
            const hasThumb = typeof game.thumbnail === 'string' && game.thumbnail.trim() && isSafeGameUrl(game.thumbnail);
            const hasRepo = typeof game.repoUrl === 'string' && game.repoUrl.trim() && isSafeGameUrl(game.repoUrl);

            const coverMarkup = hasThumb
                ? `<img src="${escapeHtml(game.thumbnail)}" alt="${escapeHtml(game.title)} preview" loading="lazy" decoding="async">`
                : getArcadeEmblemSVG(idx);

            let playActionMarkup = `<span class="game-play-btn is-disabled">Unavailable</span>`;
            if (safeUrl) {
                if (isExternalLaunch) {
                    playActionMarkup = `
                        <a href="${escapeHtml(game.url)}" target="_blank" rel="noopener noreferrer" class="action-btn-primary game-play-btn">
                            <span>Launch Game</span>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M15 3h6v6"></path>
                                <path d="M10 14 21 3"></path>
                                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                            </svg>
                        </a>
                    `;
                } else {
                    playActionMarkup = `
                        <a href="#games?play=${encodeURIComponent(game.slug)}" class="action-btn-primary game-play-btn">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <polygon points="6 4 20 12 6 20 6 4"></polygon>
                            </svg>
                            <span>Play</span>
                        </a>
                    `;
                }
            }

            const repoMarkup = hasRepo
                ? `<a href="${escapeHtml(game.repoUrl)}" target="_blank" rel="noopener noreferrer" class="game-repo-btn" title="View source repository">Source</a>`
                : '';

            return `
                <article class="game-card">
                    <div class="game-card-cover">
                        ${coverMarkup}
                        <span class="game-host-badge">${hostLabel}</span>
                    </div>
                    <div class="game-card-body">
                        <div class="game-card-meta">
                            <span class="blog-index-stamp">${indexStamp}</span>
                            ${game.date ? `<span>${escapeHtml(game.date)}</span>` : ''}
                        </div>
                        <h3 class="game-card-title">${escapeHtml(game.title)}</h3>
                        ${game.tagline ? `<p class="game-card-tagline">${escapeHtml(game.tagline)}</p>` : ''}
                        ${tags.length > 0 ? `<div class="game-card-tags">${tags.map(t => `<span class="tag-small">${escapeHtml(t)}</span>`).join('')}</div>` : ''}
                        <div class="game-card-actions">
                            ${playActionMarkup}
                            ${repoMarkup}
                        </div>
                    </div>
                </article>
            `;
        }).join('');
    }

    function getFullscreenElement() {
        return document.fullscreenElement || document.webkitFullscreenElement || null;
    }

    function detachFullscreenListener() {
        if (activeFullscreenHandler) {
            document.removeEventListener('fullscreenchange', activeFullscreenHandler);
            document.removeEventListener('webkitfullscreenchange', activeFullscreenHandler);
            activeFullscreenHandler = null;
        }
    }

    window.cleanupGameStage = function () {
        activePlayToken++;
        const wrapper = document.getElementById('game-stage-wrapper');
        const mount = document.getElementById('game-iframe-mount');
        const loading = document.getElementById('game-stage-loading');
        const playerView = document.getElementById('games-player-view');
        const controlsBar = document.getElementById('game-controls-bar');

        detachFullscreenListener();

        const fsEl = getFullscreenElement();
        if (fsEl && wrapper && (fsEl === wrapper || wrapper.contains(fsEl))) {
            try {
                if (document.exitFullscreen) {
                    document.exitFullscreen().catch(() => {});
                } else if (document.webkitExitFullscreen) {
                    document.webkitExitFullscreen();
                }
            } catch {
                // Ignore fullscreen exit errors
            }
        }

        if (mount) {
            const iframes = mount.querySelectorAll('iframe');
            iframes.forEach(frame => {
                try {
                    frame.src = 'about:blank';
                } catch {
                    // Ignore cross-origin or teardown errors
                }
            });
            mount.innerHTML = '';
        }

        if (wrapper) {
            wrapper.classList.remove('is-fill', 'is-external-launch');
            wrapper.style.aspectRatio = '';
        }

        if (loading) {
            loading.hidden = true;
        }

        if (controlsBar) {
            controlsBar.hidden = true;
            controlsBar.textContent = '';
        }

        if (playerView) {
            playerView.hidden = true;
        }

        document.body.classList.remove('game-playing');
    };

    window.showGamesList = async function (filterTag = 'All') {
        window.cleanupGameStage();
        const token = ++activePlayToken;

        const listView = document.getElementById('games-list-view');
        const playerView = document.getElementById('games-player-view');
        const container = document.getElementById('games-container');
        if (!listView || !container) return;

        listView.hidden = false;
        if (playerView) playerView.hidden = true;

        currentFilterTag = filterTag || 'All';

        if (!Array.isArray(cachedGames)) {
            container.innerHTML = `<div class="games-loading-note">Loading games catalog...</div>`;
        }

        try {
            const games = await loadGamesRegistry();
            if (token !== activePlayToken) return;
            renderFilterBar(games);
            renderGamesGrid(games, currentFilterTag);
        } catch (err) {
            if (token !== activePlayToken) return;
            renderErrorState(container, err && err.message);
        }
    };

    function mountGameIframe(game) {
        const wrapper = document.getElementById('game-stage-wrapper');
        const mount = document.getElementById('game-iframe-mount');
        const loading = document.getElementById('game-stage-loading');
        if (!wrapper || !mount) return;

        // Clear any prior iframe instance first
        mount.querySelectorAll('iframe').forEach(frame => {
            try { frame.src = 'about:blank'; } catch { /* ignore */ }
        });
        mount.innerHTML = '';

        wrapper.classList.remove('is-external-launch');
        if (game.aspectRatio === 'fill') {
            wrapper.classList.add('is-fill');
            wrapper.style.aspectRatio = '';
        } else {
            wrapper.classList.remove('is-fill');
            wrapper.style.aspectRatio = typeof game.aspectRatio === 'string' && game.aspectRatio.trim()
                ? game.aspectRatio.trim()
                : '16 / 10';
        }

        if (loading) loading.hidden = false;

        const iframe = document.createElement('iframe');
        iframe.className = 'game-iframe';
        iframe.src = game.url;
        iframe.title = game.title;
        iframe.allow = 'fullscreen; autoplay; gamepad; pointer-lock';
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';

        iframe.addEventListener('load', () => {
            if (loading) loading.hidden = true;
            try {
                iframe.focus();
            } catch {
                // Ignore focus restriction
            }
        });

        mount.appendChild(iframe);
    }

    function wireStageControls(game) {
        const backBtn = document.getElementById('game-back-btn');
        const reloadBtn = document.getElementById('game-reload-btn');
        const fullscreenBtn = document.getElementById('game-fullscreen-btn');
        const externalLink = document.getElementById('game-external-link');
        const repoLink = document.getElementById('game-repo-link');
        const wrapper = document.getElementById('game-stage-wrapper');

        if (backBtn) {
            backBtn.onclick = () => {
                window.location.hash = 'games';
            };
        }

        if (externalLink) {
            if (isSafeGameUrl(game.url)) {
                externalLink.href = game.url;
                externalLink.hidden = false;
            } else {
                externalLink.hidden = true;
            }
        }

        if (repoLink) {
            if (typeof game.repoUrl === 'string' && game.repoUrl.trim() && isSafeGameUrl(game.repoUrl)) {
                repoLink.href = game.repoUrl;
                repoLink.hidden = false;
            } else {
                repoLink.href = '#';
                repoLink.hidden = true;
            }
        }

        const isExternalLaunch = game.launchMode === 'external';
        if (reloadBtn) {
            reloadBtn.hidden = isExternalLaunch;
            reloadBtn.onclick = isExternalLaunch ? null : () => mountGameIframe(game);
        }

        if (fullscreenBtn) {
            const canFullscreen = !isExternalLaunch && wrapper && (wrapper.requestFullscreen || wrapper.webkitRequestFullscreen);
            fullscreenBtn.hidden = !canFullscreen;

            const syncFullscreenLabel = () => {
                const isFs = getFullscreenElement() === wrapper;
                const label = fullscreenBtn.querySelector('span');
                if (label) label.textContent = isFs ? 'Exit Fullscreen' : 'Fullscreen';
            };

            detachFullscreenListener();
            if (canFullscreen) {
                activeFullscreenHandler = syncFullscreenLabel;
                document.addEventListener('fullscreenchange', activeFullscreenHandler);
                document.addEventListener('webkitfullscreenchange', activeFullscreenHandler);

                fullscreenBtn.onclick = () => {
                    if (getFullscreenElement() === wrapper) {
                        if (document.exitFullscreen) {
                            document.exitFullscreen().catch(() => {});
                        } else if (document.webkitExitFullscreen) {
                            document.webkitExitFullscreen();
                        }
                    } else if (wrapper.requestFullscreen) {
                        wrapper.requestFullscreen().catch(() => {});
                    } else if (wrapper.webkitRequestFullscreen) {
                        wrapper.webkitRequestFullscreen();
                    }
                };
            } else {
                fullscreenBtn.onclick = null;
            }
            syncFullscreenLabel();
        }
    }

    function renderPlayerNotFound(slug, errorMsg) {
        const listView = document.getElementById('games-list-view');
        const playerView = document.getElementById('games-player-view');
        const titleEl = document.getElementById('game-stage-title');
        const metaEl = document.getElementById('game-stage-meta');
        const reloadBtn = document.getElementById('game-reload-btn');
        const fullscreenBtn = document.getElementById('game-fullscreen-btn');
        const externalLink = document.getElementById('game-external-link');
        const repoLink = document.getElementById('game-repo-link');
        const mount = document.getElementById('game-iframe-mount');
        const wrapper = document.getElementById('game-stage-wrapper');
        const backBtn = document.getElementById('game-back-btn');

        window.cleanupGameStage();

        if (listView) listView.hidden = true;
        if (playerView) playerView.hidden = false;
        if (titleEl) titleEl.textContent = errorMsg ? 'Error Loading Game' : 'Game Not Found';
        if (metaEl) metaEl.textContent = slug ? `#${slug}` : '';
        if (reloadBtn) reloadBtn.hidden = true;
        if (fullscreenBtn) fullscreenBtn.hidden = true;
        if (externalLink) externalLink.hidden = true;
        if (repoLink) repoLink.hidden = true;
        if (backBtn) backBtn.onclick = () => { window.location.hash = 'games'; };

        if (wrapper) wrapper.classList.add('is-external-launch');
        if (mount) {
            mount.innerHTML = `
                <div class="game-external-card">
                    <h3>${errorMsg ? 'Could not load games registry' : 'Game not found'}</h3>
                    <p>${errorMsg ? escapeHtml(errorMsg) : `No game registered with slug "${escapeHtml(slug)}".`}</p>
                    <a href="#games" class="action-btn-secondary">Back to Games</a>
                </div>
            `;
        }
    }

    window.renderGamePlayer = async function (slug) {
        window.cleanupGameStage();
        const token = ++activePlayToken;

        const listView = document.getElementById('games-list-view');
        const playerView = document.getElementById('games-player-view');
        const titleEl = document.getElementById('game-stage-title');
        const metaEl = document.getElementById('game-stage-meta');
        const mount = document.getElementById('game-iframe-mount');
        const wrapper = document.getElementById('game-stage-wrapper');
        const controlsBar = document.getElementById('game-controls-bar');

        if (!playerView || !mount) return;

        if (listView) listView.hidden = true;
        playerView.hidden = false;
        if (titleEl) titleEl.textContent = 'Loading...';
        if (metaEl) metaEl.innerHTML = '';

        let games;
        try {
            games = await loadGamesRegistry();
        } catch (err) {
            if (token !== activePlayToken) return;
            renderPlayerNotFound(slug, err && err.message);
            return;
        }

        if (token !== activePlayToken) return;

        const game = games.find(g => g.slug === slug);
        if (!game || !isSafeGameUrl(game.url)) {
            renderPlayerNotFound(slug);
            return;
        }

        if (titleEl) titleEl.textContent = game.title;
        if (metaEl) {
            const tags = Array.isArray(game.tags) ? game.tags : [];
            const sourceBadge = isExternalUrl(game.url) ? 'External Pages' : 'Local Build';
            metaEl.innerHTML = [
                `<span class="tag-small">${sourceBadge}</span>`,
                ...tags.map(t => `<span class="tag-small">${escapeHtml(t)}</span>`)
            ].join('');
        }

        wireStageControls(game);

        if (controlsBar) {
            if (typeof game.controls === 'string' && game.controls.trim()) {
                controlsBar.textContent = `Controls: ${game.controls.trim()}`;
                controlsBar.hidden = false;
            } else {
                controlsBar.hidden = true;
                controlsBar.textContent = '';
            }
        }

        if (game.launchMode === 'external') {
            if (wrapper) wrapper.classList.add('is-external-launch');
            mount.innerHTML = `
                <div class="game-external-card">
                    <h3>${escapeHtml(game.title)}</h3>
                    ${game.tagline ? `<p>${escapeHtml(game.tagline)}</p>` : ''}
                    <a href="${escapeHtml(game.url)}" target="_blank" rel="noopener noreferrer" class="action-btn-primary">
                        <span>Launch Game in New Tab</span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M15 3h6v6"></path>
                            <path d="M10 14 21 3"></path>
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                        </svg>
                    </a>
                </div>
            `;
            return;
        }

        document.body.classList.add('game-playing');
        mountGameIframe(game);
    };
})();
