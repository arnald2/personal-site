#!/usr/bin/env node
/**
 * Localhost-Only Dev Server & In-Place Content Editor Backend
 *
 * - Serves the static site on http://127.0.0.1:8091 with no-store caching.
 * - Injects the local in-place editor script into index.html ONLY when served
 *   by this local server — keeping production GitHub Pages 100% untouched.
 * - Saves in-place text edits and raw file edits directly to source .md / .html
 *   files and automatically runs scripts/build-content.js.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const POSTS_DIR = path.join(ROOT_DIR, 'content', 'posts');
const BUILD_SCRIPT = path.join(ROOT_DIR, 'scripts', 'build-content.js');
const CONTENT_DATA_FILE = path.join(ROOT_DIR, 'js', 'content-data.js');
const CLIENT_SCRIPT = path.join(__dirname, 'local-editor-client.js');
const PORT = Number(process.env.PORT) || 8091;
const HOST = '127.0.0.1';

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.wasm': 'application/wasm',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
    '.glsl': 'text/plain; charset=utf-8',
    '.vert': 'text/plain; charset=utf-8',
    '.frag': 'text/plain; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
    '.bin': 'application/octet-stream',
    '.md': 'text/markdown; charset=utf-8'
};

function getSlug(title) {
    return String(title || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
}

function parseFrontMatterTitle(markdown) {
    const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!match) return '';
    const titleLine = match[1].split(/\r?\n/).find(line => /^title\s*:/i.test(line));
    if (!titleLine) return '';
    return titleLine.replace(/^title\s*:/i, '').trim().replace(/^["']|["']$/g, '');
}

function resolvePostFileBySlug(slug) {
    if (!slug || !fs.existsSync(POSTS_DIR)) return null;
    const files = fs.readdirSync(POSTS_DIR).filter(f => f.endsWith('.md'));
    for (const file of files) {
        const fullPath = path.join(POSTS_DIR, file);
        const content = fs.readFileSync(fullPath, 'utf8');
        const title = parseFrontMatterTitle(content);
        if (getSlug(title) === slug || getSlug(file.replace(/\.md$/, '')) === slug) {
            return { fullPath, relPath: path.relative(ROOT_DIR, fullPath) };
        }
    }
    return null;
}

function resolveAllowedFile(relPath) {
    if (!relPath || typeof relPath !== 'string') return null;
    const normalized = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
    const fullPath = path.resolve(ROOT_DIR, normalized);

    if (
        normalized === 'index.html' ||
        normalized === 'content/life_timeline.html' ||
        normalized === 'content/career_timeline.html'
    ) {
        return { fullPath, relPath: normalized };
    }

    if (
        normalized.startsWith('content/posts/') &&
        normalized.endsWith('.md') &&
        fullPath.startsWith(POSTS_DIR + path.sep) &&
        fs.existsSync(fullPath)
    ) {
        return { fullPath, relPath: normalized };
    }

    return null;
}

function resolveTargetFile(target, slug) {
    if (target === 'home' || target === 'contact' || target === 'index') {
        return resolveAllowedFile('index.html');
    }
    if (target === 'life') {
        return resolveAllowedFile('content/life_timeline.html');
    }
    if (target === 'work') {
        return resolveAllowedFile('content/career_timeline.html');
    }
    if (target === 'post') {
        return resolvePostFileBySlug(slug);
    }
    return resolveAllowedFile(target);
}

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeWhitespace(str) {
    return String(str || '').replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
}

// Build a regex that matches a plain text string across arbitrary source line-wraps and HTML entities
function buildFlexibleTextRegex(text, allowMarkdownSyntax = false) {
    const clean = normalizeWhitespace(text);
    if (!clean) return null;

    const tokens = clean.split(' ').map(token => {
        let pattern = '';
        for (const ch of token) {
            if (ch === '&') {
                pattern += '(?:&amp;|&)';
            } else if (ch === '"') {
                pattern += '(?:&quot;|")';
            } else if (ch === "'") {
                pattern += "(?:&#39;|&apos;|'|’)";
            } else if (ch === '’') {
                pattern += "(?:’|'|&#39;|&apos;)";
            } else if (ch === '<') {
                pattern += '(?:&lt;|<)';
            } else if (ch === '>') {
                pattern += '(?:&gt;|>)';
            } else if (ch === '—') {
                pattern += '(?:—|&mdash;|--)';
            } else {
                pattern += escapeRegex(ch);
            }
        }
        if (allowMarkdownSyntax) {
            return `(?:[*_\`]{0,2})${pattern}(?:[*_\`]{0,2})`;
        }
        return pattern;
    });

    const sep = allowMarkdownSyntax ? '(?:\\s+|[*_\`]{1,2}\\s*|\\s*[*_\`]{1,2})' : '\\s+';
    return new RegExp(tokens.join(sep), 'g');
}

// Convert simple inline HTML from contenteditable back to Markdown for .md files
function htmlToSimpleMarkdown(html) {
    let md = String(html || '');
    md = md.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**');
    md = md.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*');
    md = md.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`');
    md = md.replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)');
    md = md.replace(/<br\s*\/?>/gi, '\n');
    md = md.replace(/<[^>]+>/g, '');
    md = md
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&nbsp;/g, ' ');
    return md.trim();
}

// Build a flexible regex for HTML fragments (allowing whitespace diffs around tags, line breaks & entities)
function buildFlexibleHtmlRegex(html) {
    const cleaned = String(html || '').replace(/\u00A0/g, ' ').trim();
    if (!cleaned) return null;
    const parts = cleaned.split(/\s+/).map(p =>
        escapeRegex(p)
            .replace(/&amp;/g, '(?:&amp;|&)')
            .replace(/&quot;/g, '(?:&quot;|")')
            .replace(/&#39;|&apos;/g, "(?:&#39;|&apos;|'|’)")
    );
    return new RegExp(parts.join('\\s+'), 'g');
}

// Find all regex matches with their indices
function findAllMatches(source, regex) {
    if (!regex) return [];
    const results = [];
    regex.lastIndex = 0;
    let m;
    while ((m = regex.exec(source)) !== null) {
        if (m[0].length === 0) break;
        results.push({ index: m.index, length: m[0].length, matched: m[0] });
    }
    return results;
}

// Pick the match closest to an optional anchor string (e.g., id="m2013" or data-bark-theme="aspen")
function chooseBestMatch(source, matches, anchor) {
    if (matches.length === 0) return null;
    if (matches.length === 1 || !anchor) return matches[0];

    const anchorIdx = source.indexOf(anchor);
    if (anchorIdx === -1) return matches[0];

    // Prefer the first match occurring AFTER the anchor if one exists
    const after = matches.filter(m => m.index >= anchorIdx);
    if (after.length > 0) return after[0];

    return matches.reduce((best, cur) =>
        Math.abs(cur.index - anchorIdx) < Math.abs(best.index - anchorIdx) ? cur : best
    );
}

function patchFrontMatterField(source, fieldName, newValue) {
    const fmMatch = source.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/);
    if (!fmMatch) return null;
    const [full, open, body, close] = fmMatch;
    const fieldRegex = new RegExp(`^(${escapeRegex(fieldName)}\\s*:\\s*)(.*)$`, 'im');
    if (!fieldRegex.test(body)) return null;

    const updatedBody = body.replace(fieldRegex, (_, prefix, existingVal) => {
        const trimmed = existingVal.trim();
        const quoted = (trimmed.startsWith('"') && trimmed.endsWith('"')) || /[:#]/.test(newValue);
        const safeVal = quoted ? `"${newValue.replace(/"/g, '\\"')}"` : newValue;
        return `${prefix}${safeVal}`;
    });

    return open + updatedBody + close + source.slice(full.length);
}

function applySingleEdit(source, edit, isMarkdown) {
    const oldText = normalizeWhitespace(edit.oldText);
    const newText = normalizeWhitespace(edit.newText);
    const oldHtml = String(edit.oldHtml || '').replace(/\u00A0/g, ' ').trim();
    const newHtml = String(edit.newHtml || '').replace(/\u00A0/g, ' ').trim();
    const anchor = edit.anchor || '';

    // 1. Special case: Markdown frontmatter field (e.g., blog post H1 title)
    if (isMarkdown && edit.frontmatterField) {
        const patched = patchFrontMatterField(source, edit.frontmatterField, newText);
        if (patched !== null) return { ok: true, source: patched };
        return { ok: false, reason: `Could not locate frontmatter field "${edit.frontmatterField}"` };
    }

    // 2. If original element contains inline HTML tags (<em>, <strong>, <a>, <br>, etc.)
    const oldHasInlineTags = /<(?:strong|b|em|i|a|code|br|span)\b/i.test(oldHtml);

    if (oldHasInlineTags) {
        if (isMarkdown) {
            // Try exact HTML match first (for raw HTML blocks inside .md like bark.md / enhance.md)
            const htmlMatches = findAllMatches(source, buildFlexibleHtmlRegex(oldHtml));
            const htmlBest = chooseBestMatch(source, htmlMatches, anchor);
            if (htmlBest) {
                const updated = source.slice(0, htmlBest.index) + newHtml + source.slice(htmlBest.index + htmlBest.length);
                return { ok: true, source: updated };
            }
            // Otherwise match converted Markdown inline syntax
            const oldMd = htmlToSimpleMarkdown(oldHtml);
            const newMd = htmlToSimpleMarkdown(newHtml);
            const mdMatches = findAllMatches(source, buildFlexibleTextRegex(oldMd, false));
            const mdBest = chooseBestMatch(source, mdMatches, anchor);
            if (mdBest) {
                const updated = source.slice(0, mdBest.index) + newMd + source.slice(mdBest.index + mdBest.length);
                return { ok: true, source: updated };
            }
        } else {
            const htmlMatches = findAllMatches(source, buildFlexibleHtmlRegex(oldHtml));
            const htmlBest = chooseBestMatch(source, htmlMatches, anchor);
            if (htmlBest) {
                const updated = source.slice(0, htmlBest.index) + newHtml + source.slice(htmlBest.index + htmlBest.length);
                return { ok: true, source: updated };
            }
        }
    }

    // 3. Whitespace-flexible plain text match
    if (oldText) {
        let matches = findAllMatches(source, buildFlexibleTextRegex(oldText, false));
        if (matches.length === 0 && isMarkdown) {
            matches = findAllMatches(source, buildFlexibleTextRegex(oldText, true));
        }
        const best = chooseBestMatch(source, matches, anchor);
        if (best) {
            // Preserve HTML encoding for '&' when writing back into raw HTML files if original used '&amp;'
            let replacement = newText;
            if (!isMarkdown && best.matched.includes('&amp;') && !replacement.includes('&amp;')) {
                replacement = replacement.replace(/&/g, '&amp;');
            }
            const updated = source.slice(0, best.index) + replacement + source.slice(best.index + best.length);
            return { ok: true, source: updated };
        }
    }

    return { ok: false, reason: `Could not locate original text snippet: "${oldText.slice(0, 60)}"` };
}

function rebuildContentData() {
    execFileSync(process.execPath, [BUILD_SCRIPT], {
        cwd: ROOT_DIR,
        stdio: 'pipe'
    });
}

function syncContentDataIfStale() {
    try {
        const outStat = fs.existsSync(CONTENT_DATA_FILE) ? fs.statSync(CONTENT_DATA_FILE) : null;
        const sources = [
            path.join(ROOT_DIR, 'content', 'life_timeline.html'),
            path.join(ROOT_DIR, 'content', 'career_timeline.html'),
            ...(fs.existsSync(POSTS_DIR)
                ? fs.readdirSync(POSTS_DIR).filter(f => f.endsWith('.md')).map(f => path.join(POSTS_DIR, f))
                : [])
        ];
        const stale = !outStat || sources.some(f => fs.existsSync(f) && fs.statSync(f).mtimeMs > outStat.mtimeMs);
        if (stale) {
            rebuildContentData();
            console.log('Synced js/content-data.js with latest content/ files.');
        }
    } catch (err) {
        console.error('Warning: could not sync js/content-data.js on startup:', err.message);
    }
}

function isLocalHostHeader(req) {
    const host = (req.headers.host || '').toLowerCase();
    return host.startsWith('localhost:') || host === 'localhost' ||
        host.startsWith('127.0.0.1:') || host === '127.0.0.1' ||
        host.startsWith('[::1]:') || host === '[::1]';
}

function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', chunk => {
            body += chunk;
            if (body.length > 5 * 1024 * 1024) {
                reject(new Error('Request body too large'));
            }
        });
        req.on('end', () => {
            try {
                resolve(body ? JSON.parse(body) : {});
            } catch (err) {
                reject(new Error('Invalid JSON body'));
            }
        });
        req.on('error', reject);
    });
}

function sendJson(res, statusCode, payload) {
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url, `http://${HOST}:${PORT}`);
    const pathname = decodeURIComponent(parsedUrl.pathname);

    // ------------------------------------------------------------------------
    // Localhost-Only Editor API (/__local_editor/*)
    // ------------------------------------------------------------------------
    if (pathname.startsWith('/__local_editor/')) {
        if (!isLocalHostHeader(req)) {
            return sendJson(res, 403, { error: 'Local editor API is restricted to localhost.' });
        }

        if (req.method === 'GET' && pathname === '/__local_editor/ping') {
            return sendJson(res, 200, { ok: true, mode: 'local-editor' });
        }

        if (req.method === 'GET' && pathname === '/__local_editor/client.js') {
            try {
                const js = fs.readFileSync(CLIENT_SCRIPT, 'utf8');
                res.writeHead(200, {
                    'Content-Type': 'application/javascript; charset=utf-8',
                    'Cache-Control': 'no-store'
                });
                return res.end(js);
            } catch (err) {
                return sendJson(res, 500, { error: 'Failed to read local editor client script.' });
            }
        }

        if (req.method === 'GET' && pathname === '/__local_editor/file') {
            const target = parsedUrl.searchParams.get('target') || '';
            const slug = parsedUrl.searchParams.get('slug') || '';
            const resolved = resolveTargetFile(target, slug);
            if (!resolved) {
                return sendJson(res, 404, { error: `Source file not found for target="${target}" slug="${slug}"` });
            }
            const content = fs.readFileSync(resolved.fullPath, 'utf8');
            return sendJson(res, 200, { ok: true, path: resolved.relPath, content });
        }

        if (req.method === 'POST' && pathname === '/__local_editor/save-file') {
            try {
                const body = await readJsonBody(req);
                const resolved = resolveAllowedFile(body.path);
                if (!resolved) {
                    return sendJson(res, 403, { error: 'Path is not an allowed editable content file.' });
                }
                if (typeof body.content !== 'string') {
                    return sendJson(res, 400, { error: 'Missing string content.' });
                }

                fs.writeFileSync(resolved.fullPath, body.content, 'utf8');
                const rebuilt = resolved.relPath.startsWith('content/');
                if (rebuilt) {
                    rebuildContentData();
                }

                return sendJson(res, 200, {
                    ok: true,
                    path: resolved.relPath,
                    rebuilt
                });
            } catch (err) {
                return sendJson(res, 500, { error: err.message });
            }
        }

        if (req.method === 'POST' && pathname === '/__local_editor/apply-edits') {
            try {
                const body = await readJsonBody(req);
                const edits = Array.isArray(body.edits) ? body.edits : [];
                if (edits.length === 0) {
                    return sendJson(res, 400, { error: 'No edits provided.' });
                }

                // Group edits by target source file so each file is written atomically once
                const grouped = new Map();
                for (let idx = 0; idx < edits.length; idx++) {
                    const edit = edits[idx];
                    const resolved = resolveTargetFile(edit.target, edit.slug);
                    if (!resolved) {
                        return sendJson(res, 404, {
                            error: `Could not resolve editable file for target="${edit.target}" slug="${edit.slug || ''}"`
                        });
                    }
                    if (!grouped.has(resolved.fullPath)) {
                        grouped.set(resolved.fullPath, { resolved, entries: [] });
                    }
                    grouped.get(resolved.fullPath).entries.push({ idx, edit });
                }

                const modifiedFiles = [];
                const appliedIndexes = [];
                const failures = [];
                let needsRebuild = false;

                for (const { resolved, entries } of grouped.values()) {
                    const isMarkdown = resolved.relPath.endsWith('.md');
                    let content = fs.readFileSync(resolved.fullPath, 'utf8');
                    let fileChanged = false;

                    for (const { idx, edit } of entries) {
                        const result = applySingleEdit(content, edit, isMarkdown);
                        if (result.ok) {
                            content = result.source;
                            fileChanged = true;
                            appliedIndexes.push(idx);
                        } else {
                            failures.push({
                                index: idx,
                                file: resolved.relPath,
                                reason: result.reason
                            });
                        }
                    }

                    if (fileChanged) {
                        fs.writeFileSync(resolved.fullPath, content, 'utf8');
                        modifiedFiles.push(resolved.relPath);
                        if (resolved.relPath.startsWith('content/')) {
                            needsRebuild = true;
                        }
                    }
                }

                let rebuilt = false;
                let rebuildError = null;
                if (needsRebuild) {
                    try {
                        rebuildContentData();
                        rebuilt = true;
                    } catch (rebuildErr) {
                        rebuildError = rebuildErr.stderr ? rebuildErr.stderr.toString().trim() : rebuildErr.message;
                    }
                }

                const statusCode = (failures.length > 0 && modifiedFiles.length === 0) ? 422 : (rebuildError ? 500 : 200);
                return sendJson(res, statusCode, {
                    ok: modifiedFiles.length > 0 && !rebuildError,
                    modifiedFiles,
                    appliedIndexes,
                    rebuilt,
                    rebuildError,
                    failures
                });
            } catch (err) {
                return sendJson(res, 500, { error: err.message });
            }
        }

        return sendJson(res, 404, { error: 'Unknown local editor endpoint.' });
    }

    // ------------------------------------------------------------------------
    // Static Site File Serving (with localhost-only editor injection on index.html)
    // ------------------------------------------------------------------------
    let relPath = pathname === '/' ? '/index.html' : pathname;
    const safePath = path.resolve(ROOT_DIR, '.' + relPath);

    if (!safePath.startsWith(ROOT_DIR)) {
        res.writeHead(403);
        return res.end('Forbidden');
    }

    function serveFile(filePath) {
        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        // Inject local-only in-place editor script ONLY into root index.html when served locally
        if (filePath === path.join(ROOT_DIR, 'index.html')) {
            fs.readFile(filePath, 'utf8', (readErr, html) => {
                if (readErr) {
                    res.writeHead(500);
                    return res.end('Internal server error');
                }
                const injection = '\n    <!-- Localhost-only in-place editor (never present in production) -->\n    <script src="/__local_editor/client.js"></script>\n</body>';
                const injectedHtml = html.replace(/<\/body>/i, injection);
                res.writeHead(200, {
                    'Content-Type': contentType,
                    'Cache-Control': 'no-store'
                });
                res.end(injectedHtml);
            });
            return;
        }

        res.writeHead(200, {
            'Content-Type': contentType,
            'Cache-Control': 'no-store'
        });
        fs.createReadStream(filePath).pipe(res);
    }

    fs.stat(safePath, (err, stat) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            return res.end('Not found');
        }

        if (stat.isDirectory()) {
            if (!pathname.endsWith('/')) {
                const location = pathname + '/' + (parsedUrl.search || '');
                res.writeHead(302, {
                    Location: location,
                    'Cache-Control': 'no-store'
                });
                return res.end();
            }

            const indexFile = path.join(safePath, 'index.html');
            return fs.stat(indexFile, (idxErr, idxStat) => {
                if (idxErr || !idxStat.isFile()) {
                    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                    return res.end('Not found');
                }
                serveFile(indexFile);
            });
        }

        if (!stat.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            return res.end('Not found');
        }

        serveFile(safePath);
    });
});

server.listen(PORT, HOST, () => {
    syncContentDataIfStale();
    console.log(`Local dev server + live editor running at http://localhost:${PORT}/`);
    console.log(`(Production GitHub Pages stays 100% static with zero editor UI)`);
});
