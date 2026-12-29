const swimmingDiscovery = 'discovery-natural-swimming-garden';
const swimmingLegacyRoutes = {
  'swim-plant-led': 'plant-led',
  nsWay1: 'plant-led',
  'homeowner-answer': 'before-you-dig#homeowner-answer',
  'lg-ch01': 'before-you-dig#homeowner-answer',
  'lg-ch02': 'before-you-dig#homeowner-answer',
  'lg-ch03': 'before-you-dig#how-it-works',
  'how-it-works': 'before-you-dig#how-it-works',
  'the-reveal': 'before-you-dig#how-it-works',
  'three-approaches': 'before-you-dig#how-it-works',
  'swim-hybrid': 'hybrid',
  nsWay2: 'hybrid',
  'swim-compact': 'compact',
  nsWay3: 'compact',
  'the-space-it-needs': 'before-you-dig',
  'before-you-go-further': 'before-you-dig#before-you-go-further',
  'what-does-it-cost': 'before-you-dig#what-does-it-cost',
  sources: 'before-you-dig#sources',
  'your-next-step': 'before-you-dig#your-next-step',
  'ns-professionals': 'before-you-dig#your-next-step',
  'lg-ch05': 'before-you-dig',
  'lg-ch06': 'before-you-dig#your-next-step',
  'in-ireland': 'examples',
  'lg-ch04': 'examples',
  nsExLouth: 'examples#nsExLouth',
  nsExCork: 'examples#nsExCork',
  nsExLaois: 'examples#nsExLaois',
};

function openSwimmingLegacyLink() {
  const section = location.hash.slice(1);
  if (!Object.hasOwn(swimmingLegacyRoutes, section)) return;
  const [page, anchor] = swimmingLegacyRoutes[section].split('#');
  const target = new URL(`${swimmingDiscovery}-${page}.html`, location.href);
  target.search = location.search;
  if (anchor) target.hash = anchor;
  location.replace(target.href);
}

openSwimmingLegacyLink();
addEventListener('hashchange', openSwimmingLegacyLink);
