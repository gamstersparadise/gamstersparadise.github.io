const gallery = document.querySelector('[data-gallery]');
const dialog = gallery.querySelector('.lightbox');
const fullImage = dialog.querySelector('img');

gallery.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  const image = link?.querySelector('img');
  if (!image || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  fullImage.src = link.dataset.preview ?? link.href;
  fullImage.alt = image.alt;
  dialog.showModal();
  dialog.focus({ preventScroll: true });
});

dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});
