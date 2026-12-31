(() => {
  const links = {
    "the-revelation": "discovery-your-home-on-screen-film-and-television.html",
    "what-a-production-sees": "discovery-your-home-on-screen-getting-listed.html",
    "what-they-see": "discovery-your-home-on-screen-film-and-television.html",
    "what-they-look-for": "discovery-your-home-on-screen-film-and-television.html",
    "where-ireland-stands": "discovery-your-home-on-screen-getting-listed.html",
    "how-it-happens": "discovery-your-home-on-screen-getting-listed.html",
    "what-it-involves": "discovery-your-home-on-screen-before-you-agree.html",
    "the-money": "discovery-your-home-on-screen-before-you-agree.html#fees",
    "practical-questions": "discovery-your-home-on-screen-before-you-agree.html",
    "looking-ahead": "discovery-your-home-on-screen-getting-listed.html",
    "the-evidence": "discovery-your-home-on-screen-getting-listed.html",
    "lg-ch01": "discovery-your-home-on-screen-film-and-television.html",
    "lg-ch02": "discovery-your-home-on-screen-film-and-television.html",
    "lg-ch03": "discovery-your-home-on-screen-advertising-and-photography.html",
    "ys-uses": "discovery-your-home-on-screen-advertising-and-photography.html",
    "lg-ch04": "discovery-your-home-on-screen-before-you-agree.html",
    "ys-steps": "discovery-your-home-on-screen-before-you-agree.html",
    "lg-ch05": "discovery-your-home-on-screen-getting-listed.html"
  };
  const anchor = location.hash.slice(1);
  if (Object.hasOwn(links, anchor)) location.replace(links[anchor]);
})();
