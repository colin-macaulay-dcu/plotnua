const formerSections = new Set(["brandMark","pnsOpen","pnsPanel","pnsClose","pnsAsk","pnsInput","pnsStatus","pnsResults","dHeroCopy","homeowner-answer","homeowner-answer-heading","lg-ch01","shOpenH","lg-ch02","lg-ch03","four-ways-up","shWaysH","shWayA","shWayB","shWayC","shWayD","sh-downsize-heading","lift-types","shTypesH","lg-ch04","in-irish-homes","shHomesH","shHomeDL","shHomeDK","shHomeRG","lg-ch05","the-practical-side","shPracticalH","shGrantsH","grants","what-does-it-cost","shCostH","shCostFactorsH","sources","shSourcesH","your-next-step","lg-ch06","shRoutesH","shNextH","sh-questions"]);
function openFormerSection() {
  const id = location.hash.slice(1);
  if (formerSections.has(id) && !document.getElementById(id)) {
    location.replace('discovery-stay-in-the-house-you-love-full-guide.html' + location.hash);
  }
}
window.addEventListener('hashchange', openFormerSection);
openFormerSection();
