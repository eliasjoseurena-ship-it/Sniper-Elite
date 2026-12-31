// The world map: an island split into biomes.
// drawMap paints it (used as is for the corner map); makeMap also lets you tap a biome to read about it.
// Icons carry their x in data so the island can widen without stretching them
const many = (spots, draw) => spots.map(([x, y, s = 1]) => [x, y, s, draw]);

const pine = '<path fill="#1d4a33" d="M0-44L14-20H7L20 4H4V14H-4V4H-20L-7-20H-14z"/><path fill="#2f6b48" d="M0-44L-14-20H-7L-20 4H0z"/>';
const peak = '<path fill="#7d93ab" d="M-62 40L0-56 62 40z"/><path fill="#5d728c" d="M0-56L62 40H14L-4 4 8-18z"/><path fill="#fff" d="M0-56L-24-19-10-24 0-12 10-25 24-19z"/>';
const cactus = '<path fill="none" stroke="#3f7d4c" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" d="M0 22V-26M0 4H-17V-10M0-4H16V-18"/>';
const dune = '<path fill="#d99a4e" d="M-52 12Q-14-30 6-18 24-6 52 12z"/><path fill="#f6cf8b" d="M-52 12Q-14-30 6-18-10-2-8 12z"/>';
const tuft = '<path fill="none" stroke="#5c9a3c" stroke-width="5" stroke-linecap="round" d="M-9 0L-13-13M0 0V-19M9 0L13-13"/>';
const pool = '<ellipse rx="42" ry="15" fill="#2f5a57"/><path stroke="#7fa79a" stroke-width="3" stroke-linecap="round" d="M-20-3H0M6 5H22"/>';
const reed = '<path stroke="#33452a" stroke-width="4" stroke-linecap="round" d="M-8 8V-22M2 8V-32M11 8V-18"/><path stroke="#7a4a2a" stroke-width="9" stroke-linecap="round" d="M-8-22V-30M2-32V-41M11-18V-26"/>';
const volcano = '<path fill="#4a3038" d="M-100 72L-26-62H26L100 72z"/><path fill="#33212a" d="M26-62L100 72H20L4-10z"/><path fill="#ff7a2e" d="M-26-62H26L19-46 13 4 4-32-3 30-11-34-19-46z"/><ellipse cy="-62" rx="26" ry="7" fill="#ffc54d"/><path fill="none" stroke="#8c7378" stroke-width="13" stroke-linecap="round" d="M2-84Q-14-98 4-108T22-130"/>';
const lava = '<path fill="none" stroke="#ff7a2e" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" d="M-26 0L-8-8 6 6 26-3"/>';

const BIOMES = [
  { id: 'grass', name: 'Grasslands', about: 'Open fields and long, clear shots. Your warehouse is here.', land: '#93c65a', at: [408, 322],
    area: 'M270 200H550V720H270z', art: many([[345, 370], [480, 370], [345, 520], [470, 530], [400, 555], [495, 455]], tuft) },
  { id: 'forest', name: 'Forest', about: 'Tall pine trees and lots of cover. Go through the big gate to get in.', land: '#4c8f5a', at: [182, 402],
    area: 'M0 190H300C350 300 270 380 305 470S200 560 0 545z', art: many([[110, 330], [165, 320, 1.1], [222, 338], [272, 318], [98, 470], [152, 485, 1.1], [208, 470], [255, 492]], pine) },
  { id: 'desert', name: 'Desert', about: 'Hot sand and rolling dunes. Nowhere to hide.', land: '#edb866', at: [632, 402],
    area: 'M800 190H515C470 300 555 380 515 470S640 560 800 545z', art: many([[585, 330], [690, 340, .9], [600, 485], [690, 470, .8]], dune).concat(many([[640, 335], [655, 490], [560, 445, .8]], cactus)) },
  { id: 'swamp', name: 'Swamp', about: 'Muddy water, tall reeds and thick fog.', land: '#6f8456', at: [272, 622],
    area: 'M0 520C150 575 240 495 325 560S400 700 402 800H0z', art: many([[205, 572], [330, 672], [235, 672, .8]], pool).concat(many([[160, 590], [270, 582], [372, 645], [285, 705, .8]], reed)) },
  { id: 'volcano', name: 'Volcano', about: 'Black rock and rivers of lava. Watch your step.', land: '#7a4b4f', at: [512, 706],
    area: 'M800 520C650 575 565 500 475 565S398 700 402 800H800z', art: many([[540, 620, .8]], volcano).concat(many([[650, 590], [447, 668, .8], [635, 655, .8]], lava)) },
  { id: 'snow', name: 'Snowy mountains', about: 'Freezing peaks with the best view on the island.', land: '#e6eff6', at: [400, 222],
    area: 'M0 0H800V215C650 285 560 215 420 250S180 285 0 215z', art: many([[300, 150, .9], [510, 155, .9], [400, 130, 1.15], [215, 205, .55], [600, 210, .55]], peak) },
];

const ISLAND = 'M392 62C480 48 540 80 612 116S742 226 738 312 762 432 728 506 676 622 596 676 480 742 398 738 262 742 192 684 98 588 74 500 34 366 66 292 118 158 206 112 316 74 392 62z';

// wide stretches the land sideways (1 = square); icons and names keep their shape
// mark enlarges the pin, for the tiny corner map
export function drawMap(svg, wide = 1, mark = 1) {
  svg.dataset.wide = wide; svg.dataset.mark = mark;
  const land = `transform="scale(${wide} 1)"`;
  const icons = list => list.map(([x, y, s, draw]) => `<g transform="translate(${x * wide} ${y}) scale(${s})">${draw}</g>`).join('');
  const coast = svg.id + '-coast'; // unique, since the page holds two maps
  svg.innerHTML = `<defs><clipPath id="${coast}"><path ${land} d="${ISLAND}"/></clipPath></defs>
    <path ${land} d="${ISLAND}" fill="none" stroke="#4fa3b5" stroke-width="64" stroke-linejoin="round"/>
    <path ${land} d="${ISLAND}" fill="#23424d" stroke="#f3dca6" stroke-width="22" stroke-linejoin="round"/>
    <g clip-path="url(#${coast})">${BIOMES.map(b => `<g class="biome" data-id="${b.id}"><path ${land} d="${b.area}" fill="${b.land}"/>${icons(b.art)}</g>`).join('')}</g>
    <g class="names">${BIOMES.map(b => `<text x="${b.at[0] * wide}" y="${b.at[1]}">${b.name}</text>`).join('')}</g>
    <g transform="translate(${410 * wide} 440) scale(${mark})"><path fill="#1b1a22" d="M-34 26V-10L0-30 34-10V26z"/><path fill="#c23a2e" d="M-18 26V0H18V26z"/></g>
    <g class="here"><path fill="#35d05b" stroke="#06250f" stroke-width="4" d="M0-38C-20-62-20-84 0-86S20-62 0-38z"/><circle cy="-69" r="6" fill="#06250f"/><text>You are here</text></g>`;
  movePin(svg);
}

// Put the pin on the biome the player is in
let place = 'grass';
function movePin(svg) {
  const wide = +svg.dataset.wide, mark = +svg.dataset.mark, home = place === 'grass';
  const pin = svg.querySelector('.here');
  if (!pin) return; // not drawn yet; it picks up the place when it is
  pin.setAttribute('transform', `translate(${(home ? 410 : 182) * wide} ${home ? 440 : 518}) scale(${mark})`);
  pin.querySelector('text').setAttribute('y', home ? 58 : 2);
}
export function setPlace(id, ...maps) {
  if (id === place) return;
  place = id;
  maps.forEach(movePin);
}

export function makeMap(svg, info) {
  let picked = null;
  // Shape the island to the space it has, so it fills phones held either way
  const fit = () => {
    const { clientWidth: w, clientHeight: h } = svg;
    if (!w || !h) return;
    const wide = Math.max(.78, Math.min(1.4, w / h));
    svg.setAttribute('viewBox', `0 26 ${796 * wide} 752`);
    drawMap(svg, wide);
    for (const g of svg.querySelectorAll('.biome')) {
      g.setAttribute('role', 'button'); g.setAttribute('tabindex', 0);
      g.setAttribute('aria-label', BIOMES.find(b => b.id === g.dataset.id).name);
    }
    show(picked);
  };

  const show = id => {
    picked = id;
    const b = BIOMES.find(x => x.id === id);
    svg.classList.toggle('picked', !!b);
    for (const g of svg.querySelectorAll('.biome')) {
      const on = g.dataset.id === id;
      g.classList.toggle('on', on); g.setAttribute('aria-pressed', on);
    }
    info.textContent = '';
    const name = document.createElement('strong');
    name.textContent = b ? b.name : 'Tap a biome';
    info.append(name, b ? b.about : 'Six different places to check out.');
  };
  const pick = e => {
    const g = e.target.closest('.biome');
    show(g && !g.classList.contains('on') ? g.dataset.id : null);
  };
  svg.addEventListener('click', pick);
  svg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); } });
  show(null);
  const sizer = new ResizeObserver(fit);
  sizer.observe(svg);
}
