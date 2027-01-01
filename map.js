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
  { id: 'forest', name: 'Forest', about: 'Tall pine trees that go on forever. Go through the big gate to get in.', land: '#4c8f5a', at: [628, 402],
    area: 'M800 190H515C470 300 555 380 515 470S640 560 800 545z', art: many([[572, 335], [625, 322, 1.1], [680, 340], [586, 488], [645, 485, 1.1], [700, 465]], pine) },
  { id: 'desert', name: 'Desert', about: 'Hot sand and rolling dunes. Nowhere to hide.', land: '#edb866', at: [178, 402],
    area: 'M0 190H300C350 300 270 380 305 470S200 560 0 545z', art: many([[215, 330], [120, 340, .9], [205, 485], [125, 470, .8]], dune).concat(many([[165, 335], [150, 490], [248, 445, .8]], cactus)) },
  { id: 'swamp', name: 'Swamp', about: 'Muddy water, tall reeds and thick fog.', land: '#6f8456', at: [272, 622],
    area: 'M0 520C150 575 240 495 325 560S400 700 402 800H0z', art: many([[205, 572], [330, 672], [235, 672, .8]], pool).concat(many([[160, 590], [270, 582], [372, 645], [285, 705, .8]], reed)) },
  { id: 'volcano', name: 'Volcano', about: 'Black rock and rivers of lava. Watch your step.', land: '#7a4b4f', at: [512, 706],
    area: 'M800 520C650 575 565 500 475 565S398 700 402 800H800z', art: many([[540, 620, .8]], volcano).concat(many([[650, 590], [447, 668, .8], [635, 655, .8]], lava)) },
  { id: 'arctic', name: 'Arctic', about: 'Endless snow and ice, and hungry polar bears. Walk straight out of the warehouse to the gate.', land: '#e6eff6', at: [400, 222],
    area: 'M0 0H800V215C650 285 560 215 420 250S180 285 0 215z', art: many([[300, 150, .9], [510, 155, .9], [400, 130, 1.15], [215, 205, .55], [600, 210, .55]], peak) },
];

const ISLAND = 'M392 62C480 48 540 80 612 116S742 226 738 312 762 432 728 506 676 622 596 676 480 742 398 738 262 742 192 684 98 588 74 500 34 366 66 292 118 158 206 112 316 74 392 62z';

// wide stretches the land sideways (1 = square); icons and names keep their shape
// mark enlarges the warehouse, for the tiny corner map
export function drawMap(svg, wide = 1, mark = 1) {
  svg.dataset.wide = wide;
  const land = `transform="scale(${wide} 1)"`;
  const icons = list => list.map(([x, y, s, draw]) => `<g transform="translate(${x * wide} ${y}) scale(${s})">${draw}</g>`).join('');
  const coast = svg.id + '-coast'; // unique, since the page holds two maps
  svg.innerHTML = `<defs><clipPath id="${coast}"><path ${land} d="${ISLAND}"/></clipPath></defs>
    <path ${land} d="${ISLAND}" fill="none" stroke="#4fa3b5" stroke-width="64" stroke-linejoin="round"/>
    <path ${land} d="${ISLAND}" fill="#23424d" stroke="#f3dca6" stroke-width="22" stroke-linejoin="round"/>
    <g clip-path="url(#${coast})">${BIOMES.map(b => `<g class="biome" data-id="${b.id}"><path ${land} d="${b.area}" fill="${b.land}"/>${icons(b.art)}</g>`).join('')}</g>
    <g class="names">${BIOMES.map(b => `<text x="${b.at[0] * wide}" y="${b.at[1]}">${b.name}</text>`).join('')}</g>
    <g transform="translate(${410 * wide} 440) scale(${mark})"><path fill="#a9b5b7" stroke="#1b1a22" stroke-width="5" d="M-22-26H22V26H-22z"/><path fill="#7f8c8f" d="M0-26H22V26H0z"/><path fill="#c23a2e" d="M-12-31H12V-23H-12z"/></g>
    <g class="you"><path fill="#ffffff" stroke="#1b1a22" stroke-width="4" stroke-linejoin="round" d="M0-19L14 14 0 7-14 14z"/></g>`;
  placeYou(svg);
}

// Where a spot in the game lies on the map. Up is the way you walk out of the warehouse door.
// The forest never ends, so the further in you go, the more each step shrinks.
export function spotOnMap(x, z) {
  const deep = Math.max(0, -x - 24), into = Math.min(1, deep / 25), up = z - 10;
  const field = Math.max(285, Math.min(525, 440 - z * 4.4));
  const woods = 396 - Math.sign(up) * 140 * (1 - Math.exp(-Math.abs(up) / 110));
  if (z > 34 && x > -24) { // so does the Arctic, up and to the left
    const far = z - 34, t = Math.min(1, far / 15), y = 255 - 130 * (1 - Math.exp(-far / 110));
    return [x < 24 ? 410 - x * 4.7 : 297 - 90 * (1 - Math.exp((24 - x) / 110)), 285 + (y - 285) * t];
  }
  return [deep ? 523 + 170 * (1 - Math.exp(-deep / 90)) : 410 - x * 4.7, field + (woods - field) * into];
}
export const heading = yaw => 180 - yaw * 180 / Math.PI;

let you = [0, 0, 0];
function placeYou(svg) {
  const [x, y] = spotOnMap(you[0], you[1]);
  svg.querySelector('.you')?.setAttribute('transform', `translate(${x * svg.dataset.wide} ${y}) rotate(${heading(you[2])})`);
}
export function setYou(svg, x, z, yaw) { you = [x, z, yaw]; placeYou(svg); }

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
