const diagramLink = document.querySelector('#nsDiagramOpen');
const diagramDialog = document.querySelector('#nsLightbox');

if (diagramLink && typeof diagramDialog?.showModal === 'function') {
  diagramLink.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    diagramDialog.showModal();
  });
  diagramDialog.addEventListener('close', () => diagramLink.focus());
}
