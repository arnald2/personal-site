# Games Directory & Registry Guide

This site uses a **hybrid** Games tab (`#games` and `#games?play=<slug>`). The main site only loads [content/games.json](../content/games.json) when a visitor opens the **Games** tab, and each game's code/assets are loaded on demand inside an isolated `<iframe>` only when the visitor clicks **Play** (and destroyed immediately on Back or tab switch).

## Where Should a Game Live?

- **Inside `games/<slug>/`** (this repo): Best for small, self-contained vanilla HTML/JS/CSS games with no build step and lightweight assets. Drop the game's files into `games/<slug>/index.html` and push.
- **In its own GitHub repository** (separate repo + GitHub Pages): Best for games with build pipelines (Vite, React, Three.js, Phaser, Godot, etc.), npm dependencies, large audio/sprite assets, or rapid standalone iteration. Deploy it to GitHub Pages (e.g., `https://arnald2.github.io/<game>/`) and link its live URL in `content/games.json`.

## `content/games.json` Schema

Each entry in the `"games"` array supports:

| Field | Required | Description |
| :--- | :--- | :--- |
| `slug` | Yes | Unique URL-safe identifier used in `#games?play=<slug>`. |
| `title` | Yes | Display title on the card and player header. |
| `tagline` | Yes | Short 1–2 sentence description shown on the game card. |
| `url` | Yes | Relative path (`games/<slug>/index.html`) or full `https://` GitHub Pages URL. |
| `repoUrl` | No | Optional link to the game's source repository. |
| `thumbnail` | No | Optional relative path or URL to a preview image (loaded lazily). If omitted, a themed arcade vector cover is generated automatically. |
| `tags` | No | Array of short category tags (e.g., `["Arcade", "Canvas"]`). Filter pills appear automatically when tags exist. |
| `controls` | No | Optional control hint shown beneath the game stage (e.g., `"WASD / Arrows to move • Space to jump"`). |
| `aspectRatio` | No | Optional stage aspect ratio: `"16 / 10"` (default), `"16 / 9"`, `"4 / 3"`, `"1 / 1"`, or `"fill"` (fills viewport height). |
| `date` | No | Optional release/experiment label (e.g., `"Dec 2026"`). |
| `launchMode` | No | `"embed"` (default, loads on-demand inside the Games stage) or `"external"` (opens in a new tab). |

## Example Entries

```json
{
  "games": [
    {
      "slug": "neon-dodger",
      "title": "Neon Dodger",
      "tagline": "Fast-paced survival micro-game built with pure HTML5 Canvas.",
      "url": "games/neon-dodger/index.html",
      "thumbnail": "games/neon-dodger/cover.png",
      "tags": ["Arcade", "Canvas"],
      "controls": "Arrow keys or WASD to move • R to restart",
      "aspectRatio": "16 / 10",
      "date": "Dec 2026",
      "launchMode": "embed"
    },
    {
      "slug": "orbital-drift",
      "title": "Orbital Drift",
      "tagline": "Physics-based thruster sandbox hosted in its own repository.",
      "url": "https://arnald2.github.io/orbital-drift/",
      "repoUrl": "https://github.com/arnald2/orbital-drift",
      "tags": ["Physics", "Three.js"],
      "controls": "Mouse to aim • Click to thrust",
      "aspectRatio": "16 / 9",
      "date": "Dec 2026",
      "launchMode": "embed"
    }
  ]
}
```
