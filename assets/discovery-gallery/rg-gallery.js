(() => {
  const gallery = document.getElementById('resourceful-gallery');
  const choices = [...gallery.querySelectorAll('[data-rg-choice]')];
  const panels = [...gallery.querySelectorAll('[data-rg-panel]')];
  let activeChoice = choices[0];

  function choiceFromHash() {
    return choices.find(choice => location.hash === '#rg-gallery-' + choice.dataset.rgChoice);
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
      panel.hidden = panel.dataset.rgPanel !== activeChoice.dataset.rgChoice;
    });
  }

  window.addEventListener('hashchange', showCategory);
  window.addEventListener('popstate', showCategory);
  showCategory();
})();
