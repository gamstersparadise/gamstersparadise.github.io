import './gallery.js';

const viewport = document.querySelector('.studio-window');
const layer = viewport.querySelector('.studio-tiles');
const list = document.querySelector('.studio-list');
const artwork = [...list.querySelectorAll('a')];
const columns = Math.ceil(Math.sqrt(artwork.length * 1.4));
const rows = Math.ceil(artwork.length / columns);
const tiles = new Map();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const gap = 16;
const wrap = (value, size) => ((value % size) + size) % size;
const placements = [
  { x: -.07, y: .04, scale: 1.05 },
  { x: .04, y: -.12, scale: .88 },
  { x: .08, y: .09, scale: 1.13 },
  { x: -.03, y: -.06, scale: .96 },
  { x: .02, y: .13, scale: 1.02 },
];

let x = -gap;
let y = -gap;
let width;
let height;
let stepX;
let stepY;
let frame = 0;
let previousFrame;
let velocityX = 0;
let velocityY = 0;
let drag;
let suppressClick = false;
let selectedTile;

function scheduleDraw() {
  if (!frame) frame = requestAnimationFrame(draw);
}

function draw(time) {
  frame = 0;
  if (previousFrame !== undefined) {
    const elapsed = Math.min(time - previousFrame, 32);
    x += velocityX * elapsed;
    y += velocityY * elapsed;
    const decay = Math.exp(-elapsed / 170);
    velocityX *= decay;
    velocityY *= decay;
    previousFrame = undefined;
    if (!reducedMotion.matches && Math.hypot(velocityX, velocityY) > .02) {
      previousFrame = time;
      scheduleDraw();
    }
  }

  const visible = new Set();
  let nearestTile;
  let nearestDistance = Infinity;
  // Keep one extra row and column around the viewport so artwork can load before it slides in.
  const firstRow = Math.floor(y / stepY) - 1;
  const lastRow = Math.floor((y + height) / stepY) + 1;

  for (let row = firstRow; row <= lastRow; row++) {
    const stagger = wrap(row, 2) * stepX / 2;
    const firstCol = Math.floor((x - stagger) / stepX) - 1;
    const lastCol = Math.floor((x + width - stagger) / stepX) + 1;

    for (let col = firstCol; col <= lastCol; col++) {
      const key = `${row}:${col}`;
      const placement = placements[wrap(row * 2 + col * 3, placements.length)];
      visible.add(key);
      let tile = tiles.get(key);
      if (!tile) {
        const index = (wrap(row, rows) * columns + wrap(col, columns)) % artwork.length;
        tile = artwork[index].cloneNode(true);
        tile.className = 'studio-tile';
        tile.tabIndex = -1;
        const image = tile.firstElementChild;
        if (image.srcset) {
          const originalWidth = Number(image.getAttribute('width'));
          image.style.setProperty('--image-width', `${originalWidth}px`);
          image.style.setProperty('--image-ratio', originalWidth / Number(image.getAttribute('height')));
        } else {
          image.loading = 'eager';
        }
        tile.style.setProperty('--tile-scale', placement.scale);
        tiles.set(key, tile);
        layer.append(tile);
      }
      const centerX = (col + .5 + placement.x) * stepX + stagger - x;
      const centerY = (row + .5 + placement.y) * stepY - y;
      tile.style.transform = `translate(${centerX}px, ${centerY}px) translate(-50%, -50%)`;
      const distance = Math.hypot(centerX - width / 2, centerY - height / 2);
      if (distance < nearestDistance) {
        nearestTile = tile;
        nearestDistance = distance;
      }
    }
  }

  for (const [key, tile] of tiles) {
    if (visible.has(key)) continue;
    tile.remove();
    tiles.delete(key);
  }
  if (selectedTile !== nearestTile) {
    selectedTile?.classList.remove('is-selected');
    selectedTile = nearestTile;
    selectedTile?.classList.add('is-selected');
  }
}

viewport.addEventListener('pointerdown', (event) => {
  if (drag || !event.isPrimary || event.button !== 0) return;
  viewport.classList.remove('is-keyboard-browsing');
  previousFrame = undefined;
  suppressClick = false;
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

  // Keep focus on the viewport instead of the duplicated artwork links.
  event.preventDefault();
  viewport.focus({ preventScroll: true });
  (event.target.closest('a') ?? viewport).setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, moved: false };
  viewport.classList.add('is-pressed');
  velocityX = 0;
  velocityY = 0;
});

viewport.addEventListener('pointermove', (event) => {
  if (event.pointerId !== drag?.id) return;
  const dx = drag.x - event.clientX;
  const dy = drag.y - event.clientY;
  if (!drag.moved) {
    if (Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add('is-dragging');
  }

  const elapsed = Math.max(event.timeStamp - drag.time, 8);
  velocityX = Math.max(-2, Math.min(2, dx / elapsed));
  velocityY = Math.max(-2, Math.min(2, dy / elapsed));
  x += dx;
  y += dy;
  drag.x = event.clientX;
  drag.y = event.clientY;
  drag.time = event.timeStamp;
  scheduleDraw();
});

function endDrag(event) {
  if (event.pointerId !== drag?.id) return;
  suppressClick = drag.moved;
  if (drag.moved && event.type === 'pointerup' && !reducedMotion.matches && event.timeStamp - drag.time < 85) {
    previousFrame = event.timeStamp;
    scheduleDraw();
  }
  viewport.classList.remove('is-pressed', 'is-dragging');
  drag = undefined;
}

viewport.addEventListener('pointerup', endDrag);
viewport.addEventListener('pointercancel', endDrag);
viewport.addEventListener('lostpointercapture', (event) => {
  if (event.target === viewport || !drag?.moved) endDrag(event);
});
viewport.addEventListener('click', (event) => {
  if (!suppressClick || event.detail === 0) return;
  event.preventDefault();
  event.stopPropagation();
  suppressClick = false;
}, { capture: true });
viewport.addEventListener('dragstart', (event) => event.preventDefault());

const directions = new Map([
  ['ArrowLeft', [-1, 0]], ['ArrowRight', [1, 0]],
  ['ArrowUp', [0, -1]], ['ArrowDown', [0, 1]],
]);

viewport.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === 'Enter' && selectedTile) {
    event.preventDefault();
    viewport.classList.add('is-keyboard-browsing');
    selectedTile.click();
    return;
  }
  const direction = directions.get(event.key);
  if (!direction) return;
  event.preventDefault();
  viewport.classList.add('is-keyboard-browsing');
  previousFrame = undefined;
  x += direction[0] * stepX * .65;
  y += direction[1] * stepY * .65;
  scheduleDraw();
});

viewport.hidden = false;
list.hidden = true;

new ResizeObserver(([{ contentRect }]) => {
  ({ width, height } = contentRect);
  const tileWidth = Math.round(Math.min(264, Math.max(140, width * .31)));
  const tileHeight = Math.round(tileWidth * .88);
  stepX = tileWidth * .84 + gap;
  stepY = tileHeight * .93 + gap;
  layer.style.setProperty('--tile-width', `${tileWidth}px`);
  layer.style.setProperty('--tile-height', `${tileHeight}px`);
  scheduleDraw();
}).observe(viewport);
