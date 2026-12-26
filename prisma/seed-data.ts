/**
 * Pure content for the seed. No database access here, so scripts/check-images.ts
 * can import it to verify every image URL without touching Postgres.
 */

export const img = (id: string, width = 1800): string =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=80`;

export type StaySeed = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: "BOUTIQUE_HOTEL" | "PRIVATE_VILLA" | "RESORT";
  destination: string;
  country: string;
  nightlyRateUsd: number;
  maxGuests: number;
  bedrooms: number;
  bathrooms: number;
  sizeSqm: number;
  architect: string | null;
  yearBuilt: number | null;
  amenities: string[];
  hero: string;
  gallery: string[];
  freeCancellationDays: number;
  isFeatured: boolean;
};

const A = {
  pool: "Private pool",
  kitchen: "Chef's kitchen",
  sea: "Sea view",
  spa: "Spa",
  concierge: "Concierge",
  transfer: "Airport transfer",
  wifi: "Fast Wi-Fi",
  ac: "Air conditioning",
  garden: "Walled garden",
  fireplace: "Fireplace",
  breakfast: "Breakfast included",
  bikes: "Bicycles",
  yoga: "Yoga pavilion",
  cellar: "Wine cellar",
  sauna: "Sauna",
  boat: "Private boat",
} as const;

export const STAYS: StaySeed[] = [
  {
    slug: "maison-verdelle",
    name: "Maison Verdelle",
    tagline: "A twelve-room townhouse of limewash and shuttered light.",
    description:
      "Maison Verdelle occupies a restored eighteenth-century townhouse a short walk from Arles' Roman arena. Limewashed walls, hand-cut terracotta floors and tall green shutters keep the rooms cool and quiet through the Provençal afternoon.\n\nBreakfast is served in the courtyard under a fig tree, and the concierge will arrange market mornings, studio visits and long lunches in the Camargue.",
    category: "BOUTIQUE_HOTEL",
    destination: "Arles",
    country: "France",
    nightlyRateUsd: 420,
    maxGuests: 3,
    bedrooms: 1,
    bathrooms: 1,
    sizeSqm: 54,
    architect: "Atelier Roux-Delacour",
    yearBuilt: 1782,
    amenities: [A.breakfast, A.garden, A.wifi, A.ac, A.concierge, A.bikes],
    hero: img("1566073771259-6a8506099945"),
    gallery: [
      img("1582719478250-c89cae4dc85b"),
      img("1578683010236-d716f9a3f461"),
      img("1618773928121-c32242e63f39"),
      img("1590490360182-c33d57733427"),
    ],
    freeCancellationDays: 7,
    isFeatured: true,
  },
  {
    slug: "casa-tamarindo",
    name: "Casa Tamarindo",
    tagline: "Pink cantera, a rooftop terrace and a courtyard that smells of orange blossom.",
    description:
      "Built around a courtyard in Oaxaca's historic centre, Casa Tamarindo pairs pink cantera stone with polished concrete and local textiles. Eight suites open onto shaded galleries; the rooftop terrace looks across the city to the Sierra Madre.\n\nThe kitchen sources from family farms in the valley, and the team can place you at a mezcal tasting or a weaver's workshop within the hour.",
    category: "BOUTIQUE_HOTEL",
    destination: "Oaxaca",
    country: "Mexico",
    nightlyRateUsd: 285,
    maxGuests: 3,
    bedrooms: 1,
    bathrooms: 1,
    sizeSqm: 48,
    architect: "Estudio Aldama",
    yearBuilt: 1904,
    amenities: [A.breakfast, A.garden, A.wifi, A.ac, A.concierge, A.transfer],
    hero: img("1542314831-068cd1dbfeeb"),
    gallery: [
      img("1551882547-ff40c63fe5fa"),
      img("1564501049412-61c2a3083791"),
      img("1455587734955-081b22074882"),
      img("1445019980597-93fa8acb246c"),
    ],
    freeCancellationDays: 5,
    isFeatured: false,
  },
  {
    slug: "hinoki-house",
    name: "The Hinoki House",
    tagline: "Nine rooms of cypress and paper, beside a moss garden.",
    description:
      "A quiet ryokan-inspired house in Kyoto's northern hills. Every room is panelled in hinoki cypress, with deep soaking tubs, low beds and sliding screens that open to a moss garden.\n\nDinner is a seasonal kaiseki served in your room, and the house can arrange early-morning temple visits before the crowds arrive.",
    category: "BOUTIQUE_HOTEL",
    destination: "Kyoto",
    country: "Japan",
    nightlyRateUsd: 640,
    maxGuests: 2,
    bedrooms: 1,
    bathrooms: 1,
    sizeSqm: 62,
    architect: "Studio Kawabata",
    yearBuilt: 2019,
    amenities: [A.breakfast, A.garden, A.spa, A.wifi, A.ac, A.concierge],
    hero: img("1512918728675-ed5a9ecdebfd"),
    gallery: [
      img("1521783988139-89397d761dce"),
      img("1560448204-e02f11c3d0e2"),
      img("1522708323590-d24dbb6b0267"),
      img("1618773928121-c32242e63f39"),
    ],
    freeCancellationDays: 10,
    isFeatured: true,
  },
  {
    slug: "villa-ardesia",
    name: "Villa Ardesia",
    tagline: "Slate terraces cut into the cliff above Praiano.",
    description:
      "Villa Ardesia steps down a cliff on the Amalfi Coast in four slate-paved terraces, each with its own view of the water. Inside, vaulted ceilings and pale plaster keep the house cool; outside, an infinity pool hangs above the sea.\n\nA private chef and housekeeper are included, and the villa's mooring puts a boat charter a few minutes from the front door.",
    category: "PRIVATE_VILLA",
    destination: "Praiano",
    country: "Italy",
    nightlyRateUsd: 1450,
    maxGuests: 8,
    bedrooms: 4,
    bathrooms: 4,
    sizeSqm: 310,
    architect: "Marta Cavallaro",
    yearBuilt: 1962,
    amenities: [A.pool, A.sea, A.kitchen, A.concierge, A.transfer, A.cellar, A.ac, A.wifi],
    hero: img("1613490493576-7fde63acd811"),
    gallery: [
      img("1600596542815-ffad4c1539a9"),
      img("1600585154340-be6161a56a0c"),
      img("1600607687939-ce8a6c25118c"),
      img("1499793983690-e29da59ef1c2"),
      img("1512917774080-9991f1c4c750"),
    ],
    freeCancellationDays: 14,
    isFeatured: true,
  },
  {
    slug: "casa-sal",
    name: "Casa Sal",
    tagline: "Rammed earth and reed ceilings between the rice fields and the dunes.",
    description:
      "Casa Sal sits in the pine woods of Comporta, ten minutes from an empty Atlantic beach. Thick rammed-earth walls and reed ceilings keep the interior cool, and floor-to-ceiling doors open every room to the garden.\n\nThere is a long dining table under the pines, a wood-fired oven, and bicycles for the sandy lanes to the beach.",
    category: "PRIVATE_VILLA",
    destination: "Comporta",
    country: "Portugal",
    nightlyRateUsd: 980,
    maxGuests: 6,
    bedrooms: 3,
    bathrooms: 3,
    sizeSqm: 240,
    architect: "Atelier Nuno Prates",
    yearBuilt: 2021,
    amenities: [A.pool, A.garden, A.kitchen, A.bikes, A.wifi, A.concierge],
    hero: img("1564013799919-ab600027ffc6"),
    gallery: [
      img("1523217582562-09d0def993a6"),
      img("1600566753190-17f0baa2a6c3"),
      img("1613977257363-707ba9348227"),
      img("1580587771525-78b9dba3b914"),
    ],
    freeCancellationDays: 14,
    isFeatured: false,
  },
  {
    slug: "villa-meltemi",
    name: "Villa Meltemi",
    tagline: "Whitewashed cubes stepping down to a private cove.",
    description:
      "Villa Meltemi is a composition of whitewashed volumes on a hillside above a private cove on Paros. Rooms are deliberately spare: lime plaster, stone floors and views that do the decorating.\n\nThe pool runs the full length of the terrace, and a path through the olive grove leads to the water.",
    category: "PRIVATE_VILLA",
    destination: "Paros",
    country: "Greece",
    nightlyRateUsd: 1200,
    maxGuests: 6,
    bedrooms: 3,
    bathrooms: 3,
    sizeSqm: 220,
    architect: "Ioanna Vlachou",
    yearBuilt: 2017,
    amenities: [A.pool, A.sea, A.kitchen, A.boat, A.ac, A.wifi],
    hero: img("1568605114967-8130f3a36994"),
    gallery: [
      img("1533105079780-92b9be482077"),
      img("1600585154340-be6161a56a0c"),
      img("1499793983690-e29da59ef1c2"),
      img("1613490493576-7fde63acd811"),
    ],
    freeCancellationDays: 14,
    isFeatured: true,
  },
  {
    slug: "baleh-house",
    name: "Baleh House",
    tagline: "A bamboo pavilion above the rice terraces of Ubud.",
    description:
      "Baleh House is a three-storey bamboo and stone pavilion set above terraced rice fields near Ubud. Open-sided living spaces catch every breeze, and the bedrooms are wrapped in mosquito-net canopies and hand-carved teak.\n\nA yoga pavilion sits at the edge of the field, and the house team prepares breakfast on the terrace each morning.",
    category: "PRIVATE_VILLA",
    destination: "Ubud",
    country: "Indonesia",
    nightlyRateUsd: 760,
    maxGuests: 4,
    bedrooms: 2,
    bathrooms: 2,
    sizeSqm: 180,
    architect: "Studio Wayan Adi",
    yearBuilt: 2020,
    amenities: [A.pool, A.yoga, A.breakfast, A.garden, A.wifi, A.concierge],
    hero: img("1537996194471-e657df975ab4"),
    gallery: [
      img("1540541338287-41700207dee6"),
      img("1544161515-4ab6ce6db874"),
      img("1600607687939-ce8a6c25118c"),
      img("1600596542815-ffad4c1539a9"),
    ],
    freeCancellationDays: 10,
    isFeatured: false,
  },
  {
    slug: "kasbah-ouro",
    name: "Kasbah Ouro",
    tagline: "A rose-earth kasbah at the foot of the High Atlas.",
    description:
      "Kasbah Ouro rises from the foothills of the High Atlas in rose-coloured rammed earth. Eighteen suites surround shaded courtyards, and a rooftop hammam looks up to the snow line.\n\nDays here are slow: mint tea on the terrace, long walks through almond groves, and dinners lit entirely by lanterns.",
    category: "RESORT",
    destination: "Marrakech",
    country: "Morocco",
    nightlyRateUsd: 780,
    maxGuests: 4,
    bedrooms: 2,
    bathrooms: 2,
    sizeSqm: 120,
    architect: "Atelier Zahra Benkirane",
    yearBuilt: 2012,
    amenities: [A.pool, A.spa, A.breakfast, A.garden, A.transfer, A.concierge, A.ac],
    hero: img("1520250497591-112f2f40a3f4"),
    gallery: [
      img("1571896349842-33c89424de2d"),
      img("1540541338287-41700207dee6"),
      img("1544161515-4ab6ce6db874"),
      img("1445019980597-93fa8acb246c"),
    ],
    freeCancellationDays: 7,
    isFeatured: true,
  },
  {
    slug: "ilha-serena",
    name: "Ilha Serena",
    tagline: "Twenty-two overwater pavilions on a private atoll.",
    description:
      "Ilha Serena occupies its own atoll, with twenty-two overwater pavilions linked by timber walkways. Each pavilion has a glass-floored lounge, a plunge pool and steps straight into the lagoon.\n\nThe resident marine biologist leads reef walks at dawn, and dinner can be served on a sandbank reachable only by boat.",
    category: "RESORT",
    destination: "Baa Atoll",
    country: "Maldives",
    nightlyRateUsd: 1900,
    maxGuests: 4,
    bedrooms: 2,
    bathrooms: 2,
    sizeSqm: 150,
    architect: "Studio Nasheed & Lund",
    yearBuilt: 2018,
    amenities: [A.pool, A.sea, A.spa, A.boat, A.breakfast, A.transfer, A.concierge],
    hero: img("1573843981267-be1999ff37cd"),
    gallery: [
      img("1507525428034-b723cf961d3e"),
      img("1506929562872-bb421503ef21"),
      img("1505118380757-91f5f5632de0"),
      img("1519046904884-53103b34b206"),
    ],
    freeCancellationDays: 21,
    isFeatured: true,
  },
  {
    slug: "fjordhus",
    name: "Fjordhus",
    tagline: "Timber and glass cabins above a Lofoten fjord.",
    description:
      "Fjordhus is a small resort of eleven timber-and-glass cabins on the shore of a Lofoten fjord. Each cabin has a wood stove, a sauna and a window wall facing the mountains.\n\nIn winter the northern lights arrive without warning; in summer the sun barely sets. The lodge organises fishing trips, coastal hikes and quiet evenings by the fire.",
    category: "RESORT",
    destination: "Lofoten",
    country: "Norway",
    nightlyRateUsd: 890,
    maxGuests: 4,
    bedrooms: 2,
    bathrooms: 1,
    sizeSqm: 95,
    architect: "Snøhetta-trained collective Nord",
    yearBuilt: 2022,
    amenities: [A.sauna, A.fireplace, A.sea, A.breakfast, A.spa, A.wifi],
    hero: img("1493246507139-91e8fad9978e"),
    gallery: [
      img("1470071459604-3b5ec3a7fe05"),
      img("1476514525535-07fb3b4ae5f1"),
      img("1506905925346-21bda4d32df4"),
      img("1441974231531-c6227db76b6e"),
    ],
    freeCancellationDays: 14,
    isFeatured: false,
  },
];

export type ExperienceSeed = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  category: "CULINARY" | "ARCHITECTURE" | "MARITIME" | "WELLNESS" | "CULTURE";
  destination: string;
  durationMinutes: number;
  pricePerGuestUsd: number;
  maxGuests: number;
  image: string;
  /** slugs of the stays this experience can be attached to */
  stays: string[];
};

export const EXPERIENCES: ExperienceSeed[] = [
  {
    slug: "ember-and-salt-chefs-table",
    title: "Ember and Salt: A Chef's Table in the Garden",
    summary: "Seven courses cooked over open fire, served beneath the fig trees.",
    description:
      "A Provençal chef builds a menu around what the market offered that morning, then cooks it over vine cuttings and salt blocks in your garden. Wines are matched from small producers within an hour's drive.",
    category: "CULINARY",
    destination: "Arles",
    durationMinutes: 210,
    pricePerGuestUsd: 185,
    maxGuests: 8,
    image: img("1414235077428-338989a2e8c0"),
    stays: ["maison-verdelle", "casa-sal"],
  },
  {
    slug: "mole-negro-masterclass",
    title: "Mole Negro Masterclass",
    summary: "Market to metate with a third-generation Oaxacan cook.",
    description:
      "Start at the Sunday market choosing chiles and chocolate, then spend the afternoon grinding, toasting and simmering a mole negro the way it has been made in this family for three generations. You eat what you cook.",
    category: "CULINARY",
    destination: "Oaxaca",
    durationMinutes: 300,
    pricePerGuestUsd: 120,
    maxGuests: 6,
    image: img("1556910103-1c02745aae4d"),
    stays: ["casa-tamarindo"],
  },
  {
    slug: "dawn-tea-ceremony",
    title: "Dawn Tea Ceremony",
    summary: "A private chado session in a temple tea house before the city wakes.",
    description:
      "Before the gates open to visitors, a tea master prepares a private ceremony in a seventeenth-century tea house. Afterwards you walk the temple gardens with a guide in near silence.",
    category: "CULTURE",
    destination: "Kyoto",
    durationMinutes: 150,
    pricePerGuestUsd: 160,
    maxGuests: 4,
    image: img("1555396273-367ea4eb4db5"),
    stays: ["hinoki-house"],
  },
  {
    slug: "amalfi-sunset-charter",
    title: "Amalfi Sunset Charter",
    summary: "A wooden gozzo along the coast, with a swim stop and aperitivo on board.",
    description:
      "A captain and deckhand take you along the coast in a restored wooden gozzo, stopping to swim in coves that cannot be reached from land. Aperitivo is served as the cliffs turn gold.",
    category: "MARITIME",
    destination: "Praiano",
    durationMinutes: 180,
    pricePerGuestUsd: 140,
    maxGuests: 8,
    image: img("1544551763-46a013bb70d5"),
    stays: ["villa-ardesia", "villa-meltemi"],
  },
  {
    slug: "architects-walk-comporta",
    title: "An Architect's Walk Through Comporta",
    summary: "Rice fields, reed roofs and rammed earth with the architect who built them.",
    description:
      "Walk the lanes of Comporta with a local architect, visiting private houses, a salt works and a ceramics studio. The route ends with lunch in a fisherman's hut on the estuary.",
    category: "ARCHITECTURE",
    destination: "Comporta",
    durationMinutes: 240,
    pricePerGuestUsd: 95,
    maxGuests: 8,
    image: img("1486406146926-c627a92ad1ab"),
    stays: ["casa-sal"],
  },
  {
    slug: "cycladic-sailing-day",
    title: "Cycladic Sailing Day",
    summary: "A skippered day sail to uninhabited islands, with lunch cooked on deck.",
    description:
      "Sail the sheltered channel between Paros and Antiparos with a skipper who grew up on these waters. Lunch is grilled fish and salads on deck, with swimming wherever the water looks best.",
    category: "MARITIME",
    destination: "Paros",
    durationMinutes: 420,
    pricePerGuestUsd: 175,
    maxGuests: 6,
    image: img("1507525428034-b723cf961d3e"),
    stays: ["villa-meltemi"],
  },
  {
    slug: "atlas-hammam-and-stargazing",
    title: "Atlas Hammam and Stargazing",
    summary: "A traditional hammam ritual, then supper under the High Atlas sky.",
    description:
      "A hammam ritual with black soap and rhassoul clay, followed by a rooftop supper under some of the darkest skies in North Africa. An astronomer guides you through the constellations.",
    category: "WELLNESS",
    destination: "Marrakech",
    durationMinutes: 180,
    pricePerGuestUsd: 130,
    maxGuests: 6,
    image: img("1544161515-4ab6ce6db874"),
    stays: ["kasbah-ouro"],
  },
  {
    slug: "sandbank-dinner",
    title: "Sandbank Dinner",
    summary: "A table set on a sandbank, reachable only by boat, with the reef below.",
    description:
      "At low tide a sandbank appears in the lagoon. A boat takes you there at dusk to find a table laid with linen and lanterns, and a chef grilling the day's catch beside the water.",
    category: "CULINARY",
    destination: "Baa Atoll",
    durationMinutes: 180,
    pricePerGuestUsd: 260,
    maxGuests: 4,
    image: img("1559339352-11d035aa65de"),
    stays: ["ilha-serena"],
  },
];

export type ReviewSeed = {
  rating: number;
  title: string;
  body: string;
};

/** Up to three reviews per stay. Reviewers rotate through SEED_GUESTS. */
export const REVIEWS: Record<string, ReviewSeed[]> = {
  "maison-verdelle": [
    {
      rating: 5,
      title: "Slow mornings in the courtyard",
      body: "Breakfast under the fig tree was the best part of our week. The staff remembered everything we mentioned once.",
    },
    {
      rating: 5,
      title: "Perfectly placed",
      body: "Quiet rooms, a short walk to everything, and a concierge who found us a table at the best bistro in town.",
    },
    {
      rating: 4,
      title: "Lovely, but small",
      body: "Beautiful house and wonderful service. Our room was compact, though the courtyard more than made up for it.",
    },
  ],
  "casa-tamarindo": [
    {
      rating: 5,
      title: "The rooftop at sunset",
      body: "We booked three nights and stayed six. The terrace, the food and the people made Oaxaca feel like home.",
    },
    {
      rating: 4,
      title: "Great base for the city",
      body: "Stylish, calm and very well run. The mezcal tasting they arranged was a highlight.",
    },
  ],
  "hinoki-house": [
    {
      rating: 5,
      title: "Stillness",
      body: "The scent of cypress, the soaking tub, the garden outside our screen. We slept better than we have in years.",
    },
    {
      rating: 5,
      title: "Kaiseki in the room",
      body: "Dinner was extraordinary and the dawn temple visit was worth every early alarm.",
    },
  ],
  "villa-ardesia": [
    {
      rating: 5,
      title: "A house made for long lunches",
      body: "The terraces, the chef, the boat. Eight of us, one week, and nobody wanted to leave.",
    },
    {
      rating: 5,
      title: "Worth the staircase",
      body: "Yes, there are many steps. The view from the pool at sunrise makes you forget every one of them.",
    },
    {
      rating: 4,
      title: "Spectacular and a little remote",
      body: "The villa is stunning. Plan transport in advance; the road is narrow and the drivers are brilliant.",
    },
  ],
  "casa-sal": [
    {
      rating: 5,
      title: "Barefoot all week",
      body: "Cool earth walls, a garden full of pine, bicycles to the beach. A very easy house to love.",
    },
    {
      rating: 5,
      title: "Calm in every direction",
      body: "The architect's walk through Comporta added so much. We came back wanting to build something.",
    },
  ],
  "villa-meltemi": [
    {
      rating: 5,
      title: "Our own cove",
      body: "Waking up to that view and walking down to a private beach every morning was a luxury we will not forget.",
    },
    {
      rating: 4,
      title: "Spare and beautiful",
      body: "Minimal, in the best way. Bring a book, a good appetite and not much else.",
    },
  ],
  "baleh-house": [
    {
      rating: 5,
      title: "Above the rice fields",
      body: "The open-air living room is unlike anywhere else we have stayed. Morning yoga at the field's edge was magic.",
    },
    {
      rating: 4,
      title: "Peaceful and generous",
      body: "The team could not have been kinder. Expect jungle sounds at night; we loved them.",
    },
  ],
  "kasbah-ouro": [
    {
      rating: 5,
      title: "The hammam on the roof",
      body: "Quiet, warm, generous. Stargazing from the terrace was the highlight of a very good trip.",
    },
    {
      rating: 4,
      title: "A proper retreat",
      body: "Beautiful grounds and an excellent spa. Dinner was a little slow, but nobody was in a hurry.",
    },
  ],
  "ilha-serena": [
    {
      rating: 5,
      title: "The lagoon at our door",
      body: "We snorkelled from the steps every morning. The sandbank dinner was the single best meal of our honeymoon.",
    },
    {
      rating: 5,
      title: "Impeccable",
      body: "Every detail was considered, from the transfer to the turndown. Expensive, and worth it.",
    },
  ],
  fjordhus: [
    {
      rating: 5,
      title: "Northern lights from bed",
      body: "We watched the aurora from the cabin window with a fire going. The sauna by the water is a must.",
    },
    {
      rating: 4,
      title: "Wild and warm",
      body: "Dramatic landscape, cosy cabin, great breakfast. Pack layers even in summer.",
    },
  ],
};

export type SeedGuest = { name: string; email: string };

/** Reviewers. Index 0 is reserved for the Demo Guest (see seed.ts). */
export const SEED_GUESTS: SeedGuest[] = [
  { name: "Elena Marchetti", email: "elena.marchetti@solenne.test" },
  { name: "Tomás Herrera", email: "tomas.herrera@solenne.test" },
  { name: "Aiko Tanaka", email: "aiko.tanaka@solenne.test" },
  { name: "Noor Rahman", email: "noor.rahman@solenne.test" },
  { name: "Claire Dubois", email: "claire.dubois@solenne.test" },
  { name: "Jonas Lindqvist", email: "jonas.lindqvist@solenne.test" },
  { name: "Priya Nair", email: "priya.nair@solenne.test" },
];
