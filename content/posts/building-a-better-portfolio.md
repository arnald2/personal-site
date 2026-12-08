---
title: Vibe coding a Personal Website.
date: Jan 02, 2026
readTime: 4 min
tags: [Code]
excerpt: "How I built and host this site for free using agentic coding tools — plus a quick overview of how it's structured."
---

I have wanted a personal site for years. I used to have a simple one hosted on my university's server, but eventually I lost access to it and they took the domain down. I played around with templates over the years, but never really took the time to host anything or saw the point.

With how advanced agentic coding tools have gotten, putting a personal site together has become almost effortless. I built this entire site while writing 0 lines of code myself—I still have barely looked at the JS or CSS files. It might be clean or it might be spaghetti code, I honestly have no idea, but it looks the way I want and works as expected, and that's all I care about for a personal site.

Originally this post had a long step-by-step guide on which HTML divs to copy and paste, but models are so capable now that manual tutorials like that are pretty much outdated. Instead, here is the high-level overview of the tools I used, how it's hosted for free, and how the site is set up under the hood.

---

### 1. Agentic Tools for Building a Site

You don't need a starter template anymore—you can just describe what you want and iterate with an AI coding agent:

* **Claude Code**: Generated the original working version of this site from a single prompt, suggested free GitHub hosting, and walked through the setup.
* **Google Antigravity**: What I've used to evolve the site over time—adding the interactive Work/Life timelines, custom SVG widgets, the blog system, themes, and custom post layouts just by describing what I want to change.

If you already take notes in Markdown with something like [Obsidian](https://obsidian.md/), this workflow pairs really well with it—since everything is just plain text files on disk, you can let an agent browse your notes, draft posts, or update content directly. However with Google Neon i just asked it for in place editing on the site and it built that in like 2 minutes, and it's much better than finding the right .md file. So that's my current workflow now.

---

### 2. Free Hosting on GitHub Pages

GitHub Pages offers free static hosting for public repositories, which is more than enough for a personal site or blog.

1. **Create a public repository** on GitHub (e.g., `personal-site`).
2. **Push your static files** (HTML, CSS, JS, and assets) to the repo.
3. **Enable Pages**: Go to **Settings → Pages**, set **Source** to `Deploy from a branch`, pick your `main` branch and `/ (root)` folder, and click **Save**.

Your site goes live at `https://<username>.github.io/<repository>/`. If you want to peek at how mine is put together (or fork it as a starting point), the repo is [right here on GitHub](https://github.com/arnald2/personal-site).

One practical caveat with GitHub hosting: it isn't ideal for hosting huge amounts of heavy media. Compressing photos helps a lot, and if a site grows media-heavy over time you may eventually want dedicated media hosting.

---

### 3. How This Site Is Set Up

The architecture is intentionally simple—pure vanilla HTML, CSS, and JavaScript with no heavy frontend frameworks:

* **Content separated from code**:
  * Blog posts live as Markdown files in `content/posts/` with lightweight YAML frontmatter (`title`, `date`, `readTime`, `tags`, `excerpt`).
  * The Work and Life timelines live in `content/career_timeline.html` and `content/life_timeline.html`.
* **Static build step**: Running `npm run build` (`node scripts/build-content.js`) compiles the Markdown posts and timeline HTML into a single `js/content-data.js` bundle so everything deploys as plain static files on GitHub Pages.
* **Local-only in-place editing**: Running `npm run dev` starts a localhost-only dev server that injects a small **Edit Page** bar locally so I can tweak copy directly on the page (or edit raw Markdown/HTML), save straight back to disk, and auto-rebuild `js/content-data.js`—while keeping the deployed site 100% static with zero editor UI.
