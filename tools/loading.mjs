// Puts the loading screen into the page of the town and of every game: node tools/loading.mjs
// It has to be inside the pages, because it shows before any other file has arrived. This is the one place to change how it looks; js/load.js makes it work.
// The name and the colour come from the page's own <title> and theme-color. Run it again after adding a page, or a script to a page: code has to say "defer", models "text/model".
import { readFileSync, writeFileSync } from 'node:fs';
const PAGES = ['town', 'ski', 'skate', 'moto', 'surf', 'climb', 'drive', 'kayak', 'wing'], INK = '#1d1438';
const light = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
const screen = (name, color) => `<!-- The loading screen, put here by tools/loading.mjs: change it there -->
<style>
#loading { position: fixed; inset: 0; z-index: 99; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; padding: 24px; background: ${color}; color: ${1.05 / (light(color) + 0.05) > 4 ? '#fff' : INK}; font: 700 21px/1.35 "Barlow Condensed", "Arial Narrow", Arial, sans-serif; text-align: center; transition: opacity .25s; }
#loading.gone { opacity: 0; pointer-events: none; }
#loading p { margin: 0; max-width: 22em; }
#loading .name { font: italic 900 clamp(56px, 17vw, 120px)/.85 "Barlow Condensed", "Arial Narrow", Arial, sans-serif; letter-spacing: -.02em; }
#loading .ring { width: 56px; height: 56px; border: 8px solid; border-right-color: transparent; border-radius: 50%; animation: ring .9s linear infinite; will-change: transform; }
#loading .bar { width: min(280px, 70vw); height: 14px; padding: 3px; background: ${color === INK ? '#4a3d78' : INK}; transform: skewX(-24deg); }
#loading .bar i { display: block; height: 100%; background: #fff; transform: scaleX(0); transform-origin: left; transition: transform .3s; }
#loading [role=alert]:empty, #loading button, #loading.bad .ring, #loading.bad .bar, #loading.bad .say { display: none; }
#loading.bad button, #loading.slow button { display: block; min-height: 52px; padding: 0 28px; border: 0; background: #ffd61f; color: ${INK}; font: italic 900 28px/1 "Barlow Condensed", "Arial Narrow", Arial, sans-serif; transform: skewX(-8deg); cursor: pointer; }
@keyframes ring { to { transform: rotate(1turn); } }
@keyframes glow { 50% { opacity: .35; } }
@media (prefers-reduced-motion: reduce) { #loading .ring { animation: glow 2s ease-in-out infinite; } #loading, #loading .bar i { transition: none; } }
</style>
<div id="loading">
  <p class="name">${name}</p>
  <div class="ring" aria-hidden="true"></div>
  <div class="bar" role="progressbar" aria-label="Loading ${name}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
  <p class="say">Loading</p>
  <p role="alert"></p>
  <button onclick="location.reload()">Try again</button>
</div>
<script src="js/load.js" onerror="var b=document.getElementById('loading');b.className='bad';b.querySelector('[role=alert]').textContent='Part of it could not be downloaded. Check your connection, then try again.'"></script>
<!-- end of the loading screen -->
`;
for (const page of PAGES) {
  const file = new URL(`../${page}.html`, import.meta.url), old = readFileSync(file, 'utf8'), nl = old.includes('\r\n') ? '\r\n' : '\n'; let s = old.replace(/\r\n/g, '\n').replace(/<!-- The loading screen[^]*?<!-- end of the loading screen -->\n/, '');
  const name = s.match(/<title>(.*?) - /)[1], color = s.match(/name="theme-color" content="(#\w{6})"/)[1];
  s = s.replace(/(<body.*?>\n)/, (_, body) => body + screen(name, color)).replace(/<script (?!defer|src="js\/load\.js"|type=)(?=src=)/g, '<script defer ').replace(/<script (?:defer )?(?=src="js\/models\/)/g, '<script type="text/model" ');
  if (s !== old.replace(/\r\n/g, '\n')) { writeFileSync(file, s.replace(/\n/g, nl)); console.log(page + ' changed'); }
}
