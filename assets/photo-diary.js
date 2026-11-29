import './gallery.js';

const grid = document.querySelector('.photo-masonry');
const photos = [...grid.querySelectorAll('a')];
let lastWidth;

function layout() {
  const width = grid.clientWidth;
  if (!width) return;
  lastWidth = width;

  const style = getComputedStyle(grid);
  const gap = parseFloat(style.columnGap);
  const maximumColumns = parseInt(style.columnCount, 10);
  const minimumWidth = parseFloat(style.columnWidth);
  const columns = Number.isNaN(minimumWidth) ? maximumColumns :
    Math.max(1, Math.min(maximumColumns, Math.floor((width + gap) / (minimumWidth + gap))));
  const photoWidth = (width - (columns - 1) * gap) / columns;
  const bottoms = Array(columns).fill(0);

  // Place photos in reading order, filling the top row before using the shortest column.
  for (const photo of photos) {
    const image = photo.firstElementChild;
    const imageWidth = Number(image.getAttribute('width')) || image.naturalWidth;
    const imageHeight = Number(image.getAttribute('height')) || image.naturalHeight;
    const ratio = imageWidth && imageHeight ? imageHeight / imageWidth : 1;
    const column = bottoms.indexOf(Math.min(...bottoms));
    photo.style.left = `${column * (photoWidth + gap)}px`;
    photo.style.top = `${bottoms[column]}px`;
    bottoms[column] += photoWidth * ratio + gap;
  }

  grid.style.height = `${Math.max(...bottoms) - gap}px`;
  grid.style.setProperty('--photo-width', `${photoWidth}px`);
  grid.classList.add('is-positioned');
}

layout();
new ResizeObserver(() => {
  if (grid.clientWidth !== lastWidth) layout();
}).observe(grid);
grid.addEventListener('load', ({ target }) => {
  if (!target.hasAttribute('width')) layout();
}, true);
