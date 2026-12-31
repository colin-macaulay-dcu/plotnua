/* PlotNua · Section cards for Discoveries with an existing comparison hero. */
(() => {
  const match = /^\/discovery-([a-z-]+)\.html$/.exec(location.pathname);
  const routes = {
  "the-borrowed-garden": [
    "Explore garden sharing",
    [
      [
        "Share a garden",
        "Find out what it means to offer a space.",
        "bg-sharing"
      ],
      [
        "Find growing space",
        "Browse allotment and garden-sharing organisations.",
        "explore-providers"
      ],
      [
        "Take part",
        "See the routes for hosts and growers.",
        "bg-checks"
      ],
      [
        "Before you agree",
        "Discuss access, insurance and how the arrangement ends.",
        "bg-agree"
      ]
    ]
  ],
  "underground-swimming-pool": [
    "Explore underground swimming pools",
    [
      [
        "Under the garden",
        "See what sits below the lawn and rooflight.",
        "what-lies-beneath"
      ],
      [
        "How it is built",
        "Follow the project from survey to reinstatement.",
        "how-its-built"
      ],
      [
        "Completed projects",
        "See documented examples from Ireland and Britain.",
        "real-projects"
      ],
      [
        "Before you dig",
        "Check ground conditions, ventilation and access.",
        "the-practical-side"
      ]
    ]
  ],
  "the-hidden-shelter": [
    "Explore underground shelters",
    [
      [
        "Inside a shelter",
        "See how the layout makes room for daily life.",
        "life-below"
      ],
      [
        "International examples",
        "Browse the manufacturers researched in the guide.",
        "makers"
      ],
      [
        "Where Ireland stands",
        "Read the Irish context and the limits of what’s available.",
        "ireland"
      ],
      [
        "Before you enquire",
        "Start with the questions in the homeowner guide.",
        "hs-questions"
      ]
    ]
  ],
  "the-home-you-build": [
    "Explore ways to build a home",
    [
      [
        "Compare build methods",
        "Explore block, timber frame, modular and other systems.",
        "methods"
      ],
      [
        "Explore house makers",
        "See the international examples and their Irish presence.",
        "makers"
      ],
      [
        "From site to keys",
        "Follow the main stages of a self-build.",
        "field-to-keys"
      ],
      [
        "Before you choose",
        "Start with the site, team and choice of method.",
        "next-steps"
      ]
    ]
  ],
  "stay-in-the-house-you-love": [
    "Explore ways to reach every floor",
    [
      [
        "Through-floor lift",
        "A compact lift that passes through an opening in the floor.",
        "shWayA"
      ],
      [
        "Enclosed home lift",
        "Explore a lift with a dedicated enclosure.",
        "shWayB"
      ],
      [
        "Glass or design-led lift",
        "See how a lift can be designed into the room.",
        "shWayC"
      ],
      [
        "Other ways to adapt",
        "Compare alternatives, including keeping daily life on one floor.",
        "shWayD"
      ]
    ]
  ],
  "extend-the-house": [
    "Explore house extension options",
    [
      [
        "Rear and kitchen extensions",
        "Add space to the back of the house.",
        "ehT1H"
      ],
      [
        "Side and wrap-around extensions",
        "See what a side passage or corner can make possible.",
        "ehT2H"
      ],
      [
        "Two-storey extensions",
        "Consider adding space across two floors.",
        "ehT6H"
      ],
      [
        "Before you build",
        "Read the planning guide before starting a brief.",
        "planning"
      ]
    ]
  ],
  "a-home-for-art": [
    "Explore original art at home",
    [
      [
        "Open your home to art",
        "See what it takes to host, show or store original work.",
        "open-your-home-to-art"
      ],
      [
        "Live with art",
        "Explore what it would mean to have original work in your home.",
        "live-with-art"
      ],
      [
        "Discover and own",
        "Explore routes to finding and buying original art.",
        "discover-and-own"
      ],
      [
        "Before anything arrives",
        "Agree care, insurance and what happens next.",
        "before-anything-arrives"
      ]
    ]
  ],
  "house-as-power-station": [
    "Explore home energy options",
    [
      [
        "Generate electricity",
        "Start with the roof and the solar panel guide.",
        "anat-roof"
      ],
      [
        "Store electricity",
        "Explore where a home battery fits.",
        "anat-battery"
      ],
      [
        "Heat your home",
        "Follow the guide to air-source heat pumps.",
        "anat-air"
      ],
      [
        "Export to the grid",
        "Find the grid guide and explore supplier export offers.",
        "anat-grid"
      ]
    ]
  ],
  "hidden-bins": [
    "Explore wheelie-bin storage",
    [
      [
        "Compare storage options",
        "See the three routes side by side.",
        "your-options"
      ],
      [
        "How the lift works",
        "Follow the underground system through a collection cycle.",
        "how-it-works"
      ],
      [
        "Irish availability",
        "Read what the research established about supply.",
        "where-ireland-stands"
      ],
      [
        "Before you install",
        "Check drainage, access, planning and day-to-day use.",
        "practical-questions"
      ]
    ]
  ],
  "hidden-flood-barrier": [
    "Explore driveway flood barriers",
    [
      [
        "Self-rising barrier",
        "See how rising water lifts the barrier into place.",
        "how-it-works"
      ],
      [
        "Removable barriers",
        "Read about options already covered by the guide.",
        "removable-flood-barriers"
      ],
      [
        "Completed examples",
        "See where self-rising barriers have been used abroad.",
        "already-working-abroad"
      ],
      [
        "Start with flood risk",
        "Read the site, insurance and practical checks.",
        "before-you-go-further"
      ]
    ]
  ],
  "hidden-cars": [
    "Explore ways to make room for a car",
    [
      [
        "Compare parking routes",
        "Stack it, hide it, go below or move it.",
        "v2-routes"
      ],
      [
        "Irish supply",
        "See where the research found equipment and services.",
        "v2-irish-market"
      ],
      [
        "What shapes the cost",
        "The lift, construction work and fit.",
        "v2-cost"
      ],
      [
        "Check your property",
        "Start with the space, ground and access.",
        "v2-could-your-property"
      ]
    ]
  ],
  "supper-club-at-home": [
    "Explore ways to host a supper club",
    [
      [
        "Host a chef",
        "You provide the room, a chef provides the menu.",
        "scWay2"
      ],
      [
        "The chef’s own table",
        "Explore the model where a chef hosts in their own space.",
        "scWay1"
      ],
      [
        "The homeowner’s evening",
        "See the route for a homeowner who wants to run the evening.",
        "scWay3"
      ],
      [
        "Before the first ticket",
        "Read the guide to food, the house and guests.",
        "before-the-first-ticket"
      ]
    ]
  ],
  "your-home-on-screen": [
    "Explore filming at home",
    [
      [
        "What productions look for",
        "See which rooms, access and surroundings matter.",
        "what-they-look-for"
      ],
      [
        "What a shoot involves",
        "Follow a booking from the first enquiry to the final van.",
        "what-it-involves"
      ],
      [
        "Fees and practicalities",
        "Read the examples and the questions to settle first.",
        "the-money"
      ],
      [
        "Getting your home seen",
        "Find routes through Irish registers, film offices and platforms.",
        "where-ireland-stands"
      ]
    ]
  ],
  "driveway-income": [
    "Explore driveway rental",
    [
      [
        "Ways to share a space",
        "Compare regular parking with shorter stays.",
        "di-rental-options",
        "section.di-use"
      ],
      [
        "What it could earn",
        "Read reported examples and what they depend on.",
        "di-rental-earnings",
        "section.di-earn"
      ],
      [
        "Where demand comes from",
        "Consider local employers, venues and transport links.",
        "di-rental-demand",
        "section.di-location"
      ],
      [
        "Before you list",
        "Check insurance, planning and tax.",
        "di-rental-checks",
        "section.di-practical"
      ]
    ]
  ],
  "neighbourhood-parcel-house": [
    "Explore parcel sharing",
    [
      [
        "How a handover works",
        "Choose a dry spot and agree how neighbours will collect.",
        "np-parcel-handover",
        "section.np-how"
      ],
      [
        "What exists in Ireland",
        "Compare an informal favour with organised collection networks.",
        "np-parcel-availability",
        "section.np-stand"
      ],
      [
        "Before accepting parcels",
        "Agree what you’ll take and check responsibilities.",
        "np-parcel-checks",
        "section.np-practical"
      ],
      [
        "Check your home",
        "See what would make a parcel handover work at your door.",
        "discover-your-property"
      ]
    ]
  ],
  "home-exchange": [
    "Explore home exchange",
    [
      [
        "What you exchange",
        "Think about what you make available and what you need.",
        "hx-unlocks"
      ],
      [
        "Types of exchange",
        "Compare ways of arranging an exchange.",
        "hx-routes"
      ],
      [
        "Before you commit",
        "Follow the steps from first message to handing back the keys.",
        "hx-before"
      ],
      [
        "Check your own plans",
        "Consider whether your home and dates suit an exchange.",
        "discover-your-property"
      ]
    ]
  ],
  "reinvented-interior": [
    "Explore ways to transform a room",
    [
      [
        "Wall printing",
        "See what direct-to-wall printing can do.",
        "chapter-1"
      ],
      [
        "Surfaces and finishes",
        "Explore treatments for surfaces around the room.",
        "chapter-2"
      ],
      [
        "Light and privacy",
        "See how light and glass change the experience of the room.",
        "chapter-3"
      ],
      [
        "Art in the room",
        "Explore ways to bring artwork into everyday spaces.",
        "chapter-4"
      ]
    ]
  ]
};
  // These are the only parents that still render the dynamic section cards.
  // Use real child pages, never a same-page fragment. Parents with their own
  // editorial tiles keep those tiles; the legacy anchors remain untouched.
  const standalone = {
    "the-hidden-shelter": ["life-below", "international-examples", "where-ireland-stands", "before-you-enquire"],
    "home-exchange": ["what-you-exchange", "types-of-exchange", "before-you-commit", "check-your-own-plans"]
  };
  if (!match || !Object.hasOwn(routes, match[1]) || !Object.hasOwn(standalone, match[1])) return;

  const hero = document.querySelector('header.d-hero .pn-compare--hero')?.closest('header') ||
    document.getElementById('interiorCompare')?.closest('.ri-hero');
  const main = document.querySelector('main');
  if (!hero || !main || document.getElementById('pn-route-gallery') ||
      !(hero.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING)) return;

  const [title, options] = routes[match[1]];
  const targets = options.map(([, , id, selector]) =>
    document.getElementById(id) || (selector ? main.querySelector(selector) : null));
  if (targets.some(target => !target)) return;

  const create = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const nav = create('nav', 'pn-route-gallery');
  nav.id = 'pn-route-gallery';
  nav.setAttribute('aria-labelledby', 'pn-route-gallery-title');
  const heading = create('h2', '', title);
  heading.id = 'pn-route-gallery-title';
  const list = create('ul', 'pn-route-cards');
  options.forEach(([label, description, id], index) => {
    if (!targets[index].id) targets[index].id = id;
    const item = create('li');
    const card = create('a', 'pn-route-card');
    card.href = 'discovery-' + match[1] + '-' + standalone[match[1]][index] + '.html';
    card.append(create('span', 'pn-route-label', label), create('span', 'pn-route-description', description));
    item.append(card);
    list.append(item);
  });
  nav.append(heading, list);

  const theme = create('link');
  theme.rel = 'stylesheet';
  theme.href = new URL('pn-route-gallery.css?v=1', document.currentScript.src).href;
  document.head.append(theme);

  main.prepend(nav);

  // A few older articles have only section classes. Their new anchors are
  // created here, so also handle direct arrivals at those section links.
  const deepLink = options.find(([, , id, selector]) => selector && location.hash === '#' + id);
  if (deepLink) document.getElementById(deepLink[2]).scrollIntoView();
})();
