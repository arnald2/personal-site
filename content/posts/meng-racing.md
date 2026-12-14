---
title: Game Vibe Coding
date: Dec 13, 2026
readTime: 3 min
tags: [Code, Games]
excerpt: "From two colored rectangles on a gray strip in February to a full Hialeah W 49th St arcade drag racer — plus how I wired it into the new Games tab."
---

I've Probably one of the most fun use cases for Vive coding is creating custom Video Games. Ever since i was a kid i spent hours dreaming up my own game designs. I never took any classes t actually learn any game development, and my Coding Game AI book has been collecting dust on my shelf for 10 years, but with the advances in agentic coding, i can finally make some games.

<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 0.85rem; margin: 1.5rem 0 2.25rem;">
    <a href="#games?play=meng-racing" class="action-btn-primary">Play Meng Racing →</a>
    <a href="https://github.com/arnald2/men-racing" target="_blank" rel="noopener noreferrer" class="action-btn-secondary">View Source on GitHub ↗</a>
</div>

---

### From Little Boxes to W 49th Street

I originally started poking at this idea in Godot, then ported it over to a single 545-line HTML5 Canvas script back in February 2026. At that point the entire game was literally two colored rectangles racing up a flat gray stripe with a dotted line down the middle.

I dug that February 2026 commit out of git history just to compare where it started against where it ended up after a few rounds of GenAI model improvements. 2026 has really been a crazy year for Generative AI development. Latest version of the game is built with Gemini Neon, and Astra 6.3

<div class="media-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1.5rem; margin: 1.5rem 0 2.5rem;">
    <div style="background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-md); overflow: hidden; padding: 0.85rem;">
        <div style="font-family: var(--font-mono); font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); margin-bottom: 0.6rem;">Feb 2026 — First HTML5 Port</div>
        <img src="assets/meng-racing/before_feb2026.jpg" alt="Meng Racing February 2026 prototype showing two colored rectangle boxes on a simple gray strip" loading="lazy" style="width: 100%; border-radius: var(--radius-sm); display: block;">
        <p style="font-size: 0.88rem; color: var(--text-muted); margin-top: 0.75rem; margin-bottom: 0; line-height: 1.5;">Ported from an early Godot experiment into a single <code>game.js</code> file: two colored boxes, a straight gray strip, and basic speed/fuel/temp bars.</p>
    </div>
    <div style="background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-md); overflow: hidden; padding: 0.85rem;">
        <div style="font-family: var(--font-mono); font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--accent); margin-bottom: 0.6rem;">Dec 2026 — Hialeah Edition</div>
        <img src="assets/meng-racing/after_race_dec2026.jpg" alt="Meng Racing December 2026 build showing wet asphalt reflections, Hialeah strip malls, traffic cars, and NOS boost flames" loading="lazy" style="width: 100%; border-radius: var(--radius-sm); display: block;">
        <p style="font-size: 0.88rem; color: var(--text-muted); margin-top: 0.75rem; margin-bottom: 0; line-height: 1.5;">4-lane W 49th St with rain reflections, local strip malls, cross-streets, traffic weaving, an overpass, metallic cars, NOS flames, and overheat explosions.</p>
    </div>
</div>

---

### Title Screen & Driver Select

Below is the one shot character selection screen screen created by Astra 6.3

<div style="background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-md); overflow: hidden; padding: 0.85rem; margin: 1.5rem 0 2.5rem;">
    <img src="assets/meng-racing/after_menu_dec2026.jpg" alt="Meng Racing title screen and driver selection menu" loading="lazy" style="width: 100%; border-radius: var(--radius-sm); display: block;">
    <p style="font-size: 0.88rem; color: var(--text-muted); margin-top: 0.75rem; margin-bottom: 0; line-height: 1.5;">Driver select on W 49th St before launching into the 3-2-1 countdown.</p>
</div>

---

### How It's Hosted on This Site

I didn't want adding games to slow down the rest of my portfolio, so the new **Games** tab uses a lazy, isolated setup:

* **Zero upfront cost**: Visiting Home, Blog, or About doesn't load any game assets or even fetch the games catalog.
* **Separate repo & deploy**: Meng Racing lives in [its own GitHub repository](https://github.com/arnald2/men-racing) and deploys independently to GitHub Pages, keeping this portfolio repo lightweight.
* **On-demand iframe stage**: Clicking **Play** mounts the game inside an `<iframe>` on demand, and clicking **Back to games** (or switching tabs) destroys the iframe completely so no animation loops or audio keep running in the background.

If you've got a couple minutes to kill, take a run down W 49th St and see if you can beat the rival without blowing your engine — [jump straight into the game here](#games?play=meng-racing).
