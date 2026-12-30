(() => {
  const links = {
    '#wall-bed': 'space-saving-furniture#wall-bed',
    '#cowley-window-film': 'windows-and-privacy#cowley-window-film',
    '#glassCompare': 'windows-and-privacy#glassCompare',
    '#homeowner-answer': 'walls-and-surfaces#homeowner-answer',
    '#chapter-1': 'walls-and-surfaces',
    '#chapter-2': 'walls-and-surfaces',
    '#chapter-3': 'windows-and-privacy',
    '#chapter-4': 'walls-and-surfaces',
    '#chapter-5': 'before-you-start',
    '#chapter-6': 'before-you-start'
  };
  const page = links[location.hash];
  if (!page) return;
  const [route, anchor] = page.split('#');
  location.replace('discovery-reinvented-interior-' + route + '.html' + (anchor ? '#' + anchor : ''));
})();

const range = document.querySelector('.range');
const buttons = [...document.querySelectorAll('[data-to]')];
function updateSlider() {
  const value = Number(range.value);
  document.querySelector('[data-slider]').style.setProperty('--split', value + '%');
  range.setAttribute('aria-valuetext', value + '% before, ' + (100 - value) + '% possible');
  for (const button of buttons) button.setAttribute('aria-pressed', Number(button.dataset.to) === value);
}
range.addEventListener('input', updateSlider);
for (const button of buttons) button.addEventListener('click', () => { range.value = button.dataset.to; updateSlider(); });
updateSlider();
