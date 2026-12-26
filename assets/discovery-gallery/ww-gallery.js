(() => {
  const gallery = document.getElementById('rainwater-gallery');
  const choices = [...gallery.querySelectorAll('[data-rain-choice]')];
  const panels = [...gallery.querySelectorAll('[data-rain-panel]')];
  let activeChoice = choices[0];

  function choiceFromHash() {
    return choices.find(choice => choice.hash === location.hash);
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
      panel.hidden = "#" + panel.id !== activeChoice.hash;
    });
  }

  choices.forEach(choice => choice.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== choice.hash) history.pushState(null, '', choice.hash);
    showCategory();
  }));
  window.addEventListener('hashchange', showCategory);
  window.addEventListener('popstate', showCategory);
  showCategory();
})();
