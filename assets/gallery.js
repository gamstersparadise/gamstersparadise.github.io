const gallery = document.querySelector('[data-gallery]');
const dialog = gallery.querySelector('.lightbox');
const fullImage = dialog.querySelector('img');
const images = [...gallery.querySelectorAll('.masonry a')];
const imageIndexes = new Map(images.map((link, index) => [link.href, index]));
let activeIndex = 0;
let swipe;
let ignoreBackdropClick = false;

function showImage(index) {
  activeIndex = index;
  const link = images[index];
  fullImage.alt = link.querySelector('img').alt;
  fullImage.src = link.dataset.preview ?? link.href;
}

function step(direction) {
  showImage((activeIndex + direction + images.length) % images.length);
}

gallery.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  const index = imageIndexes.get(link?.href);
  if (index === undefined || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  showImage(index);
  dialog.showModal();
  dialog.focus({ preventScroll: true });
});

dialog.addEventListener('click', (event) => {
  if (event.target === dialog && !ignoreBackdropClick) dialog.close();
  ignoreBackdropClick = false;
});

if (images.length > 1) {
  dialog.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight');

  dialog.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  });

  dialog.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) {
      swipe = undefined;
      return;
    }
    ignoreBackdropClick = false;
    if (event.button !== 0 || (event.target !== fullImage && event.target !== dialog)) return;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.target.setPointerCapture(event.pointerId);
  });

  dialog.addEventListener('pointerup', (event) => {
    if (event.pointerId !== swipe?.id) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = undefined;
    ignoreBackdropClick = Math.hypot(dx, dy) > 8;
    if (Math.abs(dx) >= Math.max(48, Math.abs(dy) * 1.5)) step(dx < 0 ? 1 : -1);
  });

  function cancelSwipe(event) {
    if (event.pointerId === swipe?.id) swipe = undefined;
  }

  dialog.addEventListener('pointercancel', cancelSwipe);
  dialog.addEventListener('lostpointercapture', cancelSwipe);
  dialog.addEventListener('close', () => {
    swipe = undefined;
    ignoreBackdropClick = false;
  });
}
