# Interactive Map — Advent of AI Slop, Day 16

A cartoon SVG atlas of Europe: real main-line railway corridors, cross-border power links and big power plants, drawn like a sticker book. The EU, close partners (UK, Norway, Switzerland, Ukraine, Türkiye) and the Western Balkans are coloured; other neighbours are greyed out for context. Hover for a quick label, click a route, plant or cable for the story, toggle layers, or press **Surprise me**. Clicking a route sends a little train along it; clicking a plant spins its turbine, shines its sun, stirs its water, pulses its atom or puffs its smoke.

## Sources

- Country outlines: [Natural Earth 1:50m Admin 0 – Countries](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/), projected with an Albers equal-area conic projection and simplified into the page.
- Railway corridors, power links and power plants: curated from public knowledge, cross-checked against Wikipedia articles such as [High-speed rail in Europe](https://en.wikipedia.org/wiki/High-speed_rail_in_Europe), [List of HVDC projects](https://en.wikipedia.org/wiki/List_of_HVDC_projects) and [List of power stations in Europe](https://en.wikipedia.org/wiki/Category:Power_stations_in_Europe). Figures are approximate and meant for the cartoon, not for engineering.

## How it was made

Built on 17 December 2026 by **DeepSeek V4.1 Flash** (`deepseek-v4.1-flash`) running as the OpenCode build agent. The agent generated the SVG art and data in TypeScript, checked layout collisions and interactions with headless Chrome over CDP, and took the preview screenshot. Tokens used: about 307k output, 853k cache write and 11.2M cached input.

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build
```
