(() => {
  const links = {
    "irish-tables": "discovery-supper-club-at-home-the-chefs-own-table.html#irish-tables",
    "who-brings-what": "discovery-supper-club-at-home-host-a-visiting-chef.html",
    "scWay1": "discovery-supper-club-at-home-the-chefs-own-table.html",
    "scWay2": "discovery-supper-club-at-home-host-a-visiting-chef.html",
    "scWay3": "discovery-supper-club-at-home-organise-your-own-evening.html",
    "room-work": "discovery-supper-club-at-home-before-the-first-ticket.html#room-and-access",
    "before-the-first-ticket": "discovery-supper-club-at-home-before-the-first-ticket.html",
    "sources": "discovery-supper-club-at-home-before-the-first-ticket.html#official-guidance",
    "same-room": "discovery-supper-club-at-home-host-a-visiting-chef.html",
    "what-a-table-could-mean": "discovery-supper-club-at-home-organise-your-own-evening.html"
  };
  const anchor = location.hash.slice(1);
  if (Object.hasOwn(links, anchor)) location.replace(links[anchor]);
})();
