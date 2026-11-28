const grid = document.querySelector('.masonry');
const dialog = document.querySelector('.lightbox');
const fullImage = dialog.querySelector('img');

grid.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  fullImage.src = link.href;
  fullImage.alt = link.querySelector('img').alt;
  dialog.showModal();
});

dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});
