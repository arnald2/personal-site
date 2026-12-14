/**
 * Localhost-Only In-Place WYSIWYG & Raw Source Editor Client
 *
 * Served exclusively by scripts/dev-server.js at /__local_editor/client.js.
 * Never referenced in production index.html or deployed to GitHub Pages.
 */
(function () {
    const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
    if (!isLocal) return;

    let editMode = false;
    let observer = null;
    const trackedElements = new Map(); // HTMLElement -> { target, slug, anchor, frontmatterField, oldText, oldHtml }
    let activeDrawerFile = null;

    // ------------------------------------------------------------------------
    // Inject Scoped Styles for the Local Editor Bar & Editable Outlines
    // ------------------------------------------------------------------------
    const styleEl = document.createElement('style');
    styleEl.id = '__local-editor-styles';
    styleEl.textContent = `
        #__local-editor-bar {
            position: fixed;
            bottom: 1.25rem;
            left: 1.25rem;
            z-index: 9999;
            display: inline-flex;
            align-items: center;
            gap: 0.45rem;
            padding: 0.4rem 0.55rem;
            border-radius: 999px;
            background: rgba(14, 16, 22, 0.94);
            border: 1px solid rgba(255, 255, 255, 0.16);
            box-shadow: 0 12px 30px rgba(0, 0, 0, 0.5);
            font-family: var(--font-mono, ui-monospace, monospace);
            font-size: 0.74rem;
            color: #f1f5f9;
            user-select: none;
        }

        #__local-editor-bar.is-editing {
            border-color: rgba(132, 204, 22, 0.55);
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55), 0 0 18px rgba(132, 204, 22, 0.18);
        }

        .__le-btn {
            display: inline-flex;
            align-items: center;
            gap: 0.35rem;
            padding: 0.35rem 0.75rem;
            border-radius: 999px;
            border: 1px solid transparent;
            background: transparent;
            color: #e2e8f0;
            font-family: inherit;
            font-size: 0.73rem;
            font-weight: 600;
            letter-spacing: 0.03em;
            cursor: pointer;
            transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease;
        }

        .__le-btn:hover:not(:disabled) {
            background: rgba(255, 255, 255, 0.09);
            color: #ffffff;
        }

        .__le-btn:disabled {
            opacity: 0.4;
            cursor: default;
        }

        .__le-btn-primary {
            background: #22c55e;
            color: #052e16;
            border-color: #4ade80;
        }

        .__le-btn-primary:hover:not(:disabled) {
            background: #4ade80;
            color: #052e16;
        }

        .__le-btn-danger:hover:not(:disabled) {
            background: rgba(239, 68, 68, 0.18);
            color: #fca5a5;
        }

        .__le-dot {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: #94a3b8;
        }

        #__local-editor-bar.is-editing .__le-dot {
            background: #4ade80;
            box-shadow: 0 0 8px #4ade80;
        }

        .__le-sep {
            width: 1px;
            height: 16px;
            background: rgba(255, 255, 255, 0.14);
        }

        .__le-hidden {
            display: none !important;
        }

        /* Editable Element Visual Cues (ONLY active when Edit Mode is toggled ON) */
        body.__local-edit-mode [data-local-editable="true"] {
            outline: 1px dashed rgba(132, 204, 22, 0.35);
            outline-offset: 4px;
            border-radius: 4px;
            cursor: text;
            transition: outline-color 0.15s ease, background-color 0.15s ease;
        }

        body.__local-edit-mode [data-local-editable="true"]:hover {
            outline-color: rgba(132, 204, 22, 0.75);
            background-color: rgba(132, 204, 22, 0.06);
        }

        body.__local-edit-mode [data-local-editable="true"]:focus {
            outline: 2px solid #4ade80;
            outline-offset: 5px;
            background-color: rgba(74, 222, 128, 0.09);
        }

        body.__local-edit-mode [data-local-editable="true"].__le-dirty {
            outline-color: #f59e0b;
            background-color: rgba(245, 158, 11, 0.08);
        }

        /* Raw Source Editor Slide-Over Drawer */
        #__local-editor-drawer {
            position: fixed;
            inset: 0;
            z-index: 10000;
            display: none;
            align-items: stretch;
            justify-content: flex-end;
            background: rgba(0, 0, 0, 0.58);
        }

        #__local-editor-drawer.open {
            display: flex;
        }

        .__le-drawer-panel {
            width: min(740px, 94vw);
            height: 100vh;
            background: #0d1016;
            border-left: 1px solid rgba(255, 255, 255, 0.14);
            display: flex;
            flex-direction: column;
            box-shadow: -20px 0 50px rgba(0, 0, 0, 0.6);
        }

        .__le-drawer-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 1rem;
            padding: 1rem 1.25rem;
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
            font-family: var(--font-mono, ui-monospace, monospace);
        }

        .__le-drawer-path {
            font-size: 0.82rem;
            color: #4ade80;
            font-weight: 600;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .__le-drawer-actions {
            display: flex;
            align-items: center;
            gap: 0.5rem;
        }

        .__le-drawer-textarea {
            flex: 1;
            width: 100%;
            resize: none;
            border: none;
            outline: none;
            padding: 1.25rem;
            background: #090b10;
            color: #e2e8f0;
            font-family: var(--font-mono, ui-monospace, monospace);
            font-size: 0.85rem;
            line-height: 1.65;
            tab-size: 4;
        }

        /* Local Toast Notification */
        #__local-editor-toast {
            position: fixed;
            bottom: 4.5rem;
            left: 1.25rem;
            z-index: 10001;
            max-width: 420px;
            padding: 0.65rem 1rem;
            border-radius: 10px;
            background: rgba(14, 18, 24, 0.96);
            border: 1px solid rgba(74, 222, 128, 0.45);
            color: #f1f5f9;
            font-family: var(--font-mono, ui-monospace, monospace);
            font-size: 0.76rem;
            line-height: 1.45;
            box-shadow: 0 12px 30px rgba(0, 0, 0, 0.5);
            opacity: 0;
            transform: translateY(8px);
            pointer-events: none;
            transition: opacity 0.2s ease, transform 0.2s ease;
        }

        #__local-editor-toast.visible {
            opacity: 1;
            transform: translateY(0);
        }

        #__local-editor-toast.error {
            border-color: rgba(248, 113, 113, 0.65);
            color: #fecaca;
        }
    `;
    document.head.appendChild(styleEl);

    // ------------------------------------------------------------------------
    // Floating Toolbar, Toast & Raw Source Drawer DOM
    // ------------------------------------------------------------------------
    const bar = document.createElement('div');
    bar.id = '__local-editor-bar';
    bar.innerHTML = `
        <button type="button" class="__le-btn" id="__le-toggle" title="Toggle Localhost In-Place Editor (Cmd/Ctrl+E)">
            <span class="__le-dot"></span>
            <span id="__le-toggle-label">Edit Page</span>
        </button>
        <span class="__le-sep __le-edit-only __le-hidden"></span>
        <button type="button" class="__le-btn __le-btn-primary __le-edit-only __le-hidden" id="__le-save" disabled title="Save edits to source files & rebuild (Cmd/Ctrl+S)">Save</button>
        <button type="button" class="__le-btn __le-edit-only __le-hidden" id="__le-source" title="Open raw Markdown / HTML source for current view">Source</button>
        <button type="button" class="__le-btn __le-btn-danger __le-edit-only __le-hidden" id="__le-discard" disabled title="Revert unsaved edits">Discard</button>
    `;
    document.body.appendChild(bar);

    const toastEl = document.createElement('div');
    toastEl.id = '__local-editor-toast';
    document.body.appendChild(toastEl);

    const drawer = document.createElement('div');
    drawer.id = '__local-editor-drawer';
    drawer.innerHTML = `
        <div class="__le-drawer-panel">
            <div class="__le-drawer-header">
                <span class="__le-drawer-path" id="__le-drawer-path">content/...</span>
                <div class="__le-drawer-actions">
                    <button type="button" class="__le-btn __le-btn-primary" id="__le-drawer-save">Save &amp; Rebuild</button>
                    <button type="button" class="__le-btn" id="__le-drawer-close">Close</button>
                </div>
            </div>
            <textarea class="__le-drawer-textarea" id="__le-drawer-textarea" spellcheck="true"></textarea>
        </div>
    `;
    document.body.appendChild(drawer);

    const toggleBtn = bar.querySelector('#__le-toggle');
    const toggleLabel = bar.querySelector('#__le-toggle-label');
    const saveBtn = bar.querySelector('#__le-save');
    const sourceBtn = bar.querySelector('#__le-source');
    const discardBtn = bar.querySelector('#__le-discard');
    const editOnlyEls = Array.from(bar.querySelectorAll('.__le-edit-only'));
    const drawerPathEl = drawer.querySelector('#__le-drawer-path');
    const drawerTextarea = drawer.querySelector('#__le-drawer-textarea');
    const drawerSaveBtn = drawer.querySelector('#__le-drawer-save');
    const drawerCloseBtn = drawer.querySelector('#__le-drawer-close');

    let toastTimer = null;
    function showEditorToast(msg, isError = false) {
        toastEl.textContent = msg;
        toastEl.classList.toggle('error', isError);
        toastEl.classList.add('visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toastEl.classList.remove('visible');
        }, isError ? 5000 : 3200);
    }

    // ------------------------------------------------------------------------
    // Context & Editable Target Discovery
    // ------------------------------------------------------------------------
    function getCurrentContext() {
        const hash = window.location.hash.slice(1) || 'home';
        const [pathName, query] = hash.split('?');

        if (pathName === 'blog') {
            const singleView = document.getElementById('blog-single-view');
            if (singleView && singleView.classList.contains('active') && query && query.startsWith('post=')) {
                return { target: 'post', slug: query.split('=')[1] };
            }
            return { target: 'index', slug: '' };
        }
        if (pathName === 'about') {
            const toggleWrap = document.getElementById('balance-toggle-wrapper');
            const isWork = toggleWrap ? toggleWrap.classList.contains('work-active') : true;
            return { target: isWork ? 'work' : 'life', slug: '' };
        }
        if (pathName === 'contact') {
            return { target: 'contact', slug: '' };
        }
        return { target: 'home', slug: '' };
    }

    function getSlug(title) {
        return String(title || '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)+/g, '');
    }

    function normalizeText(str) {
        return String(str || '').replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function findElementAnchor(el, target) {
        if (target === 'life' || target === 'work') {
            const milestone = el.closest('.story-milestone[id]');
            if (milestone && milestone.id) return `id="${milestone.id}"`;
        }
        if (target === 'post') {
            const specimen = el.closest('.bark-specimen[data-bark-theme]');
            if (specimen) return `data-bark-theme="${specimen.getAttribute('data-bark-theme')}"`;
        }
        return '';
    }

    function collectEditableCandidates() {
        const ctx = getCurrentContext();
        const items = [];

        if (ctx.target === 'home') {
            const home = document.getElementById('home');
            if (home) {
                home.querySelectorAll('.splash-title, .splash-subtitle, .splash-text').forEach(el => {
                    items.push({ el, target: 'home', slug: '', anchor: '', frontmatterField: '' });
                });
            }
        } else if (ctx.target === 'contact') {
            const contact = document.getElementById('contact');
            if (contact) {
                contact.querySelectorAll('.header h1, .header .subtitle').forEach(el => {
                    items.push({ el, target: 'contact', slug: '', anchor: '', frontmatterField: '' });
                });
            }
        } else if (ctx.target === 'life' || ctx.target === 'work') {
            const about = document.getElementById('about-container');
            if (about) {
                const selector = '.timeline-intro h2, .timeline-intro p, .milestone-title, .milestone-text, .milestone-media figcaption, .blurb-title, .blurb-content';
                about.querySelectorAll(selector).forEach(el => {
                    items.push({
                        el,
                        target: ctx.target,
                        slug: '',
                        anchor: findElementAnchor(el, ctx.target),
                        frontmatterField: ''
                    });
                });
            }
        } else if (ctx.target === 'post') {
            const postContainer = document.getElementById('single-post-content');
            if (postContainer) {
                const titleEl = postContainer.querySelector('.blog-post-header h1');
                if (titleEl) {
                    items.push({
                        el: titleEl,
                        target: 'post',
                        slug: ctx.slug,
                        anchor: '',
                        frontmatterField: 'title'
                    });
                }
                const bodyEl = postContainer.querySelector('.blog-post-content');
                if (bodyEl) {
                    const selector = 'p, h2, h3, h4, li, blockquote, figcaption, .bark-specimen-subtitle';
                    bodyEl.querySelectorAll(selector).forEach(el => {
                        // Skip elements that contain nested block/media tags or are empty (keep already-tracked elements)
                        if (!trackedElements.has(el) && el.querySelector('p, div, ul, ol, h2, h3, h4, pre, video, iframe, img, svg')) return;
                        if (!normalizeText(el.textContent)) return;
                        items.push({
                            el,
                            target: 'post',
                            slug: ctx.slug,
                            anchor: findElementAnchor(el, 'post'),
                            frontmatterField: ''
                        });
                    });
                }
            }
        }

        return items;
    }

    function isElementDirty(el, meta) {
        return normalizeText(el.textContent) !== normalizeText(meta.oldText) ||
            el.innerHTML.trim() !== meta.oldHtml.trim();
    }

    function updateToolbarCounts() {
        let dirtyCount = 0;
        for (const [el, meta] of trackedElements.entries()) {
            if (!document.body.contains(el)) {
                trackedElements.delete(el);
                continue;
            }
            const dirty = isElementDirty(el, meta);
            el.classList.toggle('__le-dirty', dirty);
            if (dirty) dirtyCount++;
        }

        saveBtn.textContent = dirtyCount > 0 ? `Save (${dirtyCount})` : 'Save';
        saveBtn.disabled = dirtyCount === 0;
        discardBtn.disabled = dirtyCount === 0;
    }

    function onEditableInput() {
        updateToolbarCounts();
    }

    function onEditablePaste(e) {
        // Paste clean plain text so external styles/spans don't pollute Markdown/HTML
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData).getData('text/plain');
        document.execCommand('insertText', false, text);
    }

    function onEditableClick(e) {
        if (!editMode) return;
        const anchor = e.target.closest('a');
        if (anchor && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
        }
    }

    function attachEditableElements() {
        if (!editMode) return;
        const candidates = collectEditableCandidates();
        const currentSet = new Set(candidates.map(c => c.el));

        // Clean up detached elements
        for (const el of Array.from(trackedElements.keys())) {
            if (!document.body.contains(el) || !currentSet.has(el)) {
                el.removeAttribute('contenteditable');
                el.removeAttribute('data-local-editable');
                el.classList.remove('__le-dirty');
                el.removeEventListener('input', onEditableInput);
                el.removeEventListener('paste', onEditablePaste);
                el.removeEventListener('click', onEditableClick);
                trackedElements.delete(el);
            }
        }

        // Attach newly visible editable elements
        for (const item of candidates) {
            if (trackedElements.has(item.el)) continue;
            item.el.setAttribute('contenteditable', 'true');
            item.el.setAttribute('data-local-editable', 'true');
            item.el.setAttribute('spellcheck', 'true');
            item.el.addEventListener('input', onEditableInput);
            item.el.addEventListener('paste', onEditablePaste);
            item.el.addEventListener('click', onEditableClick);
            trackedElements.set(item.el, {
                target: item.target,
                slug: item.slug,
                anchor: item.anchor,
                frontmatterField: item.frontmatterField,
                oldText: item.el.textContent,
                oldHtml: item.el.innerHTML
            });
        }

        updateToolbarCounts();
    }

    function detachAllEditable() {
        for (const el of Array.from(trackedElements.keys())) {
            el.removeAttribute('contenteditable');
            el.removeAttribute('data-local-editable');
            el.classList.remove('__le-dirty');
            el.removeEventListener('input', onEditableInput);
            el.removeEventListener('paste', onEditablePaste);
            el.removeEventListener('click', onEditableClick);
        }
        trackedElements.clear();
        updateToolbarCounts();
    }

    function setEditMode(enabled) {
        editMode = enabled;
        document.body.classList.toggle('__local-edit-mode', enabled);
        bar.classList.toggle('is-editing', enabled);
        toggleLabel.textContent = enabled ? 'Done' : 'Edit Page';
        editOnlyEls.forEach(el => el.classList.toggle('__le-hidden', !enabled));

        if (enabled) {
            attachEditableElements();
            if (!observer) {
                observer = new MutationObserver(() => {
                    if (editMode) attachEditableElements();
                });
                const container = document.querySelector('.container');
                if (container) {
                    observer.observe(container, { childList: true, subtree: true });
                }
            }
            showEditorToast('Edit Mode ON — click any text on the page to edit, then Save (⌘S / Ctrl+S).');
        } else {
            if (observer) {
                observer.disconnect();
                observer = null;
            }
            detachAllEditable();
        }
    }

    // Reload window.contentData in-place without losing scroll position
    function refreshContentDataInMemory() {
        return new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = `/js/content-data.js?t=${Date.now()}`;
            script.onload = () => {
                script.remove();
                resolve(true);
            };
            script.onerror = () => {
                script.remove();
                resolve(false);
            };
            document.head.appendChild(script);
        });
    }

    async function saveInPlaceEdits() {
        const edits = [];
        const dirtyEntries = [];

        for (const [el, meta] of trackedElements.entries()) {
            if (!document.body.contains(el)) continue;
            if (!isElementDirty(el, meta)) continue;
            dirtyEntries.push([el, meta]);
            edits.push({
                target: meta.target,
                slug: meta.slug,
                anchor: meta.anchor,
                frontmatterField: meta.frontmatterField,
                oldText: meta.oldText,
                newText: el.textContent,
                oldHtml: meta.oldHtml,
                newHtml: el.innerHTML
            });
        }

        if (edits.length === 0) return;

        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving...';

        try {
            const resp = await fetch('/__local_editor/apply-edits', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ edits })
            });
            const data = await resp.json();

            // Always update baselines for edits that were written to disk so retries never desync
            const appliedSet = Array.isArray(data.appliedIndexes) ? new Set(data.appliedIndexes) : null;
            let renamedSlug = null;
            dirtyEntries.forEach(([el, meta], idx) => {
                if (appliedSet ? appliedSet.has(idx) : (resp.ok && data.ok)) {
                    meta.oldText = el.textContent;
                    meta.oldHtml = el.innerHTML;
                    if (meta.target === 'post' && meta.frontmatterField === 'title') {
                        const newSlug = getSlug(el.textContent);
                        if (newSlug && newSlug !== meta.slug) {
                            renamedSlug = { oldSlug: meta.slug, newSlug };
                        }
                    }
                }
            });

            if (renamedSlug) {
                for (const entryMeta of trackedElements.values()) {
                    if (entryMeta.target === 'post' && entryMeta.slug === renamedSlug.oldSlug) {
                        entryMeta.slug = renamedSlug.newSlug;
                    }
                }
                window.history.replaceState(null, '', '#blog?post=' + renamedSlug.newSlug);
            }

            if (data.rebuilt) {
                await refreshContentDataInMemory();
            }

            if (!resp.ok || !data.ok) {
                const detail = data.rebuildError || (data.failures && data.failures[0] && data.failures[0].reason) || data.error || 'Failed to save edits.';
                showEditorToast(`Save error: ${detail} (Tip: use "Source" for complex markup.)`, true);
                updateToolbarCounts();
                return;
            }

            updateToolbarCounts();
            const filesStr = (data.modifiedFiles || []).join(', ');
            const warnStr = data.failures && data.failures.length > 0
                ? ` (${data.failures.length} skipped — check Source)`
                : '';
            showEditorToast(
                `Saved ${filesStr}${data.rebuilt ? ' & rebuilt content-data.js' : ''}${warnStr}`
            );
        } catch (err) {
            showEditorToast(`Save failed: ${err.message}`, true);
            updateToolbarCounts();
        }
    }

    function discardInPlaceEdits() {
        for (const [el, meta] of trackedElements.entries()) {
            if (!document.body.contains(el)) continue;
            if (isElementDirty(el, meta)) {
                el.innerHTML = meta.oldHtml;
            }
        }
        updateToolbarCounts();
        showEditorToast('Discarded unsaved edits.');
    }

    // ------------------------------------------------------------------------
    // Raw Source Drawer (Markdown / HTML Full File Editor)
    // ------------------------------------------------------------------------
    async function openRawSourceDrawer() {
        const ctx = getCurrentContext();
        try {
            const url = `/__local_editor/file?target=${encodeURIComponent(ctx.target)}&slug=${encodeURIComponent(ctx.slug || '')}`;
            const resp = await fetch(url);
            const data = await resp.json();
            if (!resp.ok || !data.ok) {
                showEditorToast(data.error || 'Could not load source file.', true);
                return;
            }
            activeDrawerFile = { path: data.path, ctx };
            drawerPathEl.textContent = data.path;
            drawerTextarea.value = data.content;
            drawer.classList.add('open');
            drawerTextarea.focus();
        } catch (err) {
            showEditorToast(`Could not load source: ${err.message}`, true);
        }
    }

    function closeRawSourceDrawer() {
        drawer.classList.remove('open');
        activeDrawerFile = null;
    }

    async function saveRawSourceDrawer() {
        if (!activeDrawerFile) return;
        drawerSaveBtn.disabled = true;
        drawerSaveBtn.textContent = 'Saving...';

        try {
            const resp = await fetch('/__local_editor/save-file', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    path: activeDrawerFile.path,
                    content: drawerTextarea.value
                })
            });
            const data = await resp.json();
            if (!resp.ok || !data.ok) {
                showEditorToast(data.error || 'Failed to save file.', true);
                return;
            }

            const savedPath = activeDrawerFile.path;
            const savedCtx = activeDrawerFile.ctx;
            closeRawSourceDrawer();

            if (savedPath === 'index.html') {
                showEditorToast('Saved index.html — reloading...');
                setTimeout(() => window.location.reload(), 300);
                return;
            }

            if (data.rebuilt) {
                await refreshContentDataInMemory();
                // Re-render current view immediately with fresh contentData
                if (savedCtx.target === 'post' && typeof window.renderBlogPost === 'function') {
                    window.renderBlogPost(savedCtx.slug);
                } else if (savedCtx.target === 'life' || savedCtx.target === 'work') {
                    const aboutContainer = document.getElementById('about-container');
                    const contentKey = savedCtx.target === 'work' ? 'workTimeline' : 'timeline';
                    if (aboutContainer && window.contentData && window.contentData[contentKey]) {
                        aboutContainer.innerHTML = window.contentData[contentKey];
                        if (typeof window.initTimeline === 'function') window.initTimeline();
                    }
                }
                if (editMode) {
                    detachAllEditable();
                    requestAnimationFrame(() => attachEditableElements());
                }
            }

            showEditorToast(`Saved ${savedPath} & rebuilt content-data.js`);
        } catch (err) {
            showEditorToast(`Save failed: ${err.message}`, true);
        } finally {
            drawerSaveBtn.disabled = false;
            drawerSaveBtn.textContent = 'Save & Rebuild';
        }
    }

    // ------------------------------------------------------------------------
    // Event Wiring & Keyboard Shortcuts
    // ------------------------------------------------------------------------
    toggleBtn.addEventListener('click', () => setEditMode(!editMode));
    saveBtn.addEventListener('click', saveInPlaceEdits);
    sourceBtn.addEventListener('click', openRawSourceDrawer);
    discardBtn.addEventListener('click', discardInPlaceEdits);
    drawerCloseBtn.addEventListener('click', closeRawSourceDrawer);
    drawerSaveBtn.addEventListener('click', saveRawSourceDrawer);
    drawer.addEventListener('click', (e) => {
        if (e.target === drawer) closeRawSourceDrawer();
    });

    window.addEventListener('hashchange', () => {
        if (editMode) {
            requestAnimationFrame(() => attachEditableElements());
        }
    });

    window.addEventListener('keydown', (e) => {
        // Cmd/Ctrl + E toggles Edit Mode
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
            e.preventDefault();
            setEditMode(!editMode);
            return;
        }
        // Cmd/Ctrl + S saves while in Edit Mode or Source Drawer
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
            if (drawer.classList.contains('open')) {
                e.preventDefault();
                saveRawSourceDrawer();
            } else if (editMode) {
                e.preventDefault();
                saveInPlaceEdits();
            }
            return;
        }
        // Escape closes Source Drawer or blurs active field
        if (e.key === 'Escape') {
            if (drawer.classList.contains('open')) {
                closeRawSourceDrawer();
            } else if (editMode && document.activeElement && document.activeElement.getAttribute('data-local-editable') === 'true') {
                document.activeElement.blur();
            }
        }
    });
})();
