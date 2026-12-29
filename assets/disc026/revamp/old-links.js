const formerSections = new Set(["lag-css","brandMark","pnsOpen","pnsPanel","pnsClose","pnsAsk","pnsInput","pnsStatus","pnsResults","dHeroCopy","homeowner-answer","homeowner-answer-heading","psA-d-t","psA-d-d","psA-m-t","psA-m-d","psB-d-t","psB-d-d","psB-m-t","psB-m-d","psC-d-t","psC-d-d","psC-m-t","psC-m-d","d26ground","anat-roof","anat-battery","anat-air","anat-ground","anat-garden","d26nogo","d26turf","anat-driveway","anat-grid","look-again","lag-title","lag-canvas","lag-house","lag-desc","lagHatch","lagHeatGlow","lagSunGlow","lag-c1","lag-c1t","lag-c2","lag-c2t","lag-c3","lag-c3t","lag-c4","lag-c4t","lag-c5","lag-c5t","lag-c6","lag-c6t","data-centres-ireland","home-compute","data-centre-heat","d26soil","what-were-watching","gridnua-banner-h","explore-providers","px-title","px","px-t-suppliers","px-pane","px-line","px-grid","px-data","ps-decision","pn-related-title","lag-js"]);
function openFormerSection() {
  const id = location.hash.slice(1);
  if (formerSections.has(id) && !document.getElementById(id)) {
    location.replace('discovery-house-as-power-station-full-guide.html' + location.hash);
  }
}
window.addEventListener('hashchange', openFormerSection);
openFormerSection();
