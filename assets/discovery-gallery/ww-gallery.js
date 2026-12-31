(() => {
  const gallery = document.getElementById('rainwater-gallery');
  const choices = [...gallery.querySelectorAll('[data-rain-choice]')];
  const panels = [...gallery.querySelectorAll('[data-rain-panel]')];
  let activeChoice = choices[0];

  function choiceFromHash() {
    return choices.find(choice => location.hash === '#rain-' + choice.dataset.rainChoice);
  }

  function showCategory() {
    activeChoice = choiceFromHash() || (location.hash ? activeChoice : choices[0]);
    choices.forEach(choice => {
      const selected = choice === activeChoice;
      choice.classList.toggle('is-on', selected);
      if (selected) choice.setAttribute('aria-current', 'true');
      else choice.removeAttribute('aria-current');
    });
    panels.forEach(panel => {
      panel.hidden = panel.id !== 'rain-' + activeChoice.dataset.rainChoice;
    });
  }

  window.addEventListener('hashchange', showCategory);
  window.addEventListener('popstate', showCategory);
  showCategory();
})();
