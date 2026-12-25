# HRLD VICADA

Portfolio and self-service artist hub created for Cagayan de Oro rap artist HRLD VICADA (`DBC Grind`).

## Why I built this

HRLD VICADA's albums, music video clips, press photos, and streaming links were scattered across different platforms and shared folders. Whenever someone reached out for a booking or feature, files had to be gathered and sent manually, which slowed things down and held back discovery.

I built this site to pull his music, visuals, and booking flow into one fast home that runs smoothly on phones even with 3D audio and video assets, while letting HRLD publish new releases on his own without waiting on a developer.

## What the site brings together

- A custom GLSL Three.js bust sound gate (`/`), loading core entrance media first so mobile connections open cleanly while remaining tracks and clips warm in the background
- An orbiting catalog player covering `7665`, `SWITCH`, `HRLD EP`, and `LAB U LAB`, advancing automatically from release to release as tracks finish
- An interactive MV and live performance video grid, the draggable `CDO 9000` sticker wall, a three-page press gallery, and his artist story page (`/story`)
- Direct booking inquiries with calendar date selection, automatic email delivery through Web3Forms (FormSubmit fallback), callback scheduling, and Messenger links
- A password-protected Artist Portal (`/portal`) with draft preview, WebP optimization, a 16s to 30s browser video trimmer, Vercel Blob uploads, and GitHub commits to update `src/data/portfolio.json` live

For local setup and Vercel deployment variables, see [SETUP.md](SETUP.md).
