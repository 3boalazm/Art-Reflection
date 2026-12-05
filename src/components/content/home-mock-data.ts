/**
 * Placeholder Home page content. Not a catalog: there is no CAT-01..CAT-06
 * data yet, so this stands in for it, carrying bilingual fields the way the
 * eventual Payload catalog will (not next-intl messages, which are for UI
 * chrome). Replace this file wholesale once the catalog exists — nothing
 * outside `src/components/content/` should import from it.
 *
 * Titles, meta, alt text, prices and the "New" flag are transcribed from
 * `.design/prototype/index.html`'s own placeholder dictionary and catalog
 * cards (D22) — not real listings.
 */

export type HomeArtwork = {
  id: string;
  /** File name under /public/images/art — copied from the approved prototype. */
  image: string;
  /** Loading-state background shown behind the image. */
  swatch: string;
  isNew: boolean;
  /** Integer piasters, matching the project's money convention even though this is placeholder display text. */
  priceFromMinor: number;
  title: { en: string; ar: string };
  /** "Artist · Category" */
  meta: { en: string; ar: string };
  alt: { en: string; ar: string };
};

export const homeArtworks: HomeArtwork[] = [
  {
    id: "work1",
    image: "nile-at-dusk.webp",
    swatch: "#EADFCB",
    isNew: true,
    priceFromMinor: 95000,
    title: { en: "Nile at Dusk", ar: "النيل عند الغروب" },
    meta: { en: "Mona Rashad · Landscape", ar: "منى رشاد · مناظر طبيعية" },
    alt: {
      en: "Abstract copper-toned landscape of the Nile at dusk",
      ar: "لوحة تجريدية بألوان نحاسية لمنظر النيل عند الغروب",
    },
  },
  {
    id: "work2",
    image: "grid-study-no-4.webp",
    swatch: "#E3E6DE",
    isNew: false,
    priceFromMinor: 125000,
    title: { en: "Grid Study No. 4", ar: "دراسة شبكية 4" },
    meta: { en: "Karim Aboudi · Abstract", ar: "كريم أبودي · تجريدي" },
    alt: {
      en: "Geometric star tessellation in terracotta, cream and charcoal",
      ar: "نقش هندسي متشابك بألوان طوبية وكريمية وفحمية",
    },
  },
  {
    id: "work3",
    image: "warm-forms.webp",
    swatch: "#E6D5CE",
    isNew: false,
    priceFromMinor: 98000,
    title: { en: "Warm Forms", ar: "أشكال دافئة" },
    meta: { en: "Laila Hosny · Still life", ar: "ليلى حسني · طبيعة صامتة" },
    alt: {
      en: "Abstract still life of overlapping warm-toned organic shapes",
      ar: "تكوين تجريدي لأشكال عضوية متداخلة بألوان دافئة",
    },
  },
  {
    id: "work4",
    image: "sinai-line.webp",
    swatch: "#D9DEE3",
    isNew: false,
    priceFromMinor: 110000,
    title: { en: "Sinai Line", ar: "خط سيناء" },
    meta: { en: "Omar Fathy · Landscape", ar: "عمر فتحي · مناظر طبيعية" },
    alt: {
      en: "Geometric star medallion pattern in rust, sand and charcoal",
      ar: "نقش نجمي هندسي بألوان الصدأ والرملي والفحمي",
    },
  },
  {
    id: "work5",
    image: "windswept-fields.webp",
    swatch: "#DCE3D6",
    isNew: true,
    priceFromMinor: 105000,
    title: { en: "Windswept Fields", ar: "حقول في مهب الريح" },
    meta: { en: "Yasmin Adel · Landscape", ar: "ياسمين عادل · مناظر طبيعية" },
    alt: {
      en: "Painterly green hillside of wind-swept grass under drifting clouds",
      ar: "لوحة تعبيرية لتلال خضراء في مهب الريح تحت سحب متحركة",
    },
  },
  {
    id: "work6",
    image: "doorway-to-the-sky.webp",
    swatch: "#E8DCC2",
    isNew: true,
    priceFromMinor: 140000,
    title: { en: "Doorway to the Sky", ar: "باب إلى السماء" },
    meta: { en: "Tarek Younes · Dreamlike", ar: "طارق يونس · حالم" },
    alt: {
      en: "Sunlit arched doorway and empty wooden chair opening onto a sea of clouds",
      ar: "باب مقنطر مضيء وكرسي خشبي فارغ يطل على بحر من السحاب",
    },
  },
  {
    id: "work7",
    image: "pine-light.webp",
    swatch: "#2E3630",
    isNew: true,
    priceFromMinor: 99000,
    title: { en: "Pine Light", ar: "ضوء الصنوبر" },
    meta: { en: "Nour Seif · Landscape", ar: "نور سيف · مناظر طبيعية" },
    alt: {
      en: "Tall pine forest with low-angle shafts of light through the mist",
      ar: "غابة صنوبر شاهقة تخترقها أشعة ضوء مائلة عبر الضباب",
    },
  },
  {
    id: "work8",
    image: "tree-at-dusk.webp",
    swatch: "#1F2A3D",
    isNew: true,
    priceFromMinor: 115000,
    title: { en: "Tree at Dusk", ar: "شجرة عند الغسق" },
    meta: { en: "Hassan Wagdy · Landscape", ar: "حسن وجدي · مناظر طبيعية" },
    alt: {
      en: "Solitary glowing tree on a hill against a darkening dusk sky",
      ar: "شجرة منفردة متوهجة فوق تل عند الغسق في سماء داكنة",
    },
  },
  {
    id: "work9",
    image: "misty-peaks-dawn.webp",
    swatch: "#D7DEE6",
    isNew: true,
    priceFromMinor: 130000,
    title: { en: "Misty Peaks at Dawn", ar: "قمم ضبابية عند الفجر" },
    meta: { en: "Dina Metwally · Landscape", ar: "دينا متولي · مناظر طبيعية" },
    alt: {
      en: "Misty blue mountain ridges at dawn with pink flowering grass in the foreground",
      ar: "سلاسل جبال زرقاء ضبابية عند الفجر مع أزهار وردية في المقدمة",
    },
  },
  {
    id: "work10",
    image: "forest-sunbeams.webp",
    swatch: "#283324",
    isNew: true,
    priceFromMinor: 102000,
    title: { en: "Forest Sunbeams", ar: "أشعة الغابة" },
    meta: { en: "Sherif Nabil · Landscape", ar: "شريف نبيل · مناظر طبيعية" },
    alt: {
      en: "Dense forest trunks with dramatic sunbeams breaking through the canopy",
      ar: "جذوع غابة كثيفة تخترقها أشعة شمس درامية عبر الأغصان",
    },
  },
  {
    id: "work11",
    image: "maple-roofline.webp",
    swatch: "#E2DCD2",
    isNew: true,
    priceFromMinor: 118000,
    title: { en: "Maple by the Roofline", ar: "القيقب عند السقف" },
    meta: { en: "Mariam Adly · Landscape", ar: "مريم عدلي · مناظر طبيعية" },
    alt: {
      en: "Tall red maple tree beside the curved tiled roofline of a quiet pavilion",
      ar: "شجرة قيقب حمراء شاهقة بجانب سقف قرميدي منحني لمبنى هادئ",
    },
  },
  {
    id: "work12",
    image: "blossom-canyon.webp",
    swatch: "#D8C9A3",
    isNew: true,
    priceFromMinor: 125000,
    title: { en: "Blossom Canyon", ar: "وادي الزهور" },
    meta: { en: "Youssef Badr · Dreamlike", ar: "يوسف بدر · حالم" },
    alt: {
      en: "Narrow sandstone canyon passage framed by pale pink blossoming branches",
      ar: "ممر صخري ضيق تؤطره أغصان أزهار وردية فاتحة",
    },
  },
  {
    id: "work13",
    image: "waterfall-gorge.webp",
    swatch: "#3F4F45",
    isNew: true,
    priceFromMinor: 132000,
    title: { en: "Gorge Falls", ar: "شلال الوادي" },
    meta: { en: "Tarek Younes · Landscape", ar: "طارق يونس · مناظر طبيعية" },
    alt: {
      en: "Tall waterfall falling through a lush mossy forest gorge with soft rising mist",
      ar: "شلال عالٍ يتدفق عبر واد غابي مكسو بالطحالب وسط ضباب خفيف",
    },
  },
  {
    id: "work14",
    image: "frozen-lake-birches.webp",
    swatch: "#E6D9DC",
    isNew: true,
    priceFromMinor: 115000,
    title: { en: "Frozen Lake Dawn", ar: "بحيرة متجمدة عند الفجر" },
    meta: { en: "Dina Metwally · Landscape", ar: "دينا متولي · مناظر طبيعية" },
    alt: {
      en: "Frozen lake at dawn ringed by bare white birch trees under a pale pink sky",
      ar: "بحيرة متجمدة عند الفجر يحيط بها أشجار البتولا البيضاء تحت سماء وردية فاتحة",
    },
  },
  {
    id: "work15",
    image: "salt-flat.webp",
    swatch: "#EDEAE2",
    isNew: true,
    priceFromMinor: 108000,
    title: { en: "Salt Flat Horizon", ar: "أفق السبخة الملحية" },
    meta: { en: "Nour Seif · Dreamlike", ar: "نور سيف · حالم" },
    alt: {
      en: "Vast white salt flat stretching to the horizon under a pale pastel sky",
      ar: "سبخة ملحية بيضاء شاسعة تمتد حتى الأفق تحت سماء باستيل فاتحة",
    },
  },
  {
    id: "work16",
    image: "rice-terraces.webp",
    swatch: "#5C6B4A",
    isNew: true,
    priceFromMinor: 122000,
    title: { en: "Terraced Hills", ar: "التلال المدرجة" },
    meta: { en: "Sherif Nabil · Landscape", ar: "شريف نبيل · مناظر طبيعية" },
    alt: {
      en: "Curving green rice terraces cascading down a misty hillside",
      ar: "مدرجات أرز خضراء منحنية تنحدر على سفح تل ضبابي",
    },
  },
  {
    id: "work17",
    image: "desert-dune-night.webp",
    swatch: "#1B2333",
    isNew: true,
    priceFromMinor: 119000,
    title: { en: "Dune Under Stars", ar: "كثبان تحت النجوم" },
    meta: { en: "Hassan Wagdy · Dreamlike", ar: "حسن وجدي · حالم" },
    alt: {
      en: "Rolling desert dunes under a starry night sky with a crescent moon",
      ar: "كثبان صحراوية متموجة تحت سماء مرصعة بالنجوم وهلال مضيء",
    },
  },
  {
    id: "work18",
    image: "wheat-field.webp",
    swatch: "#C9C27A",
    isNew: true,
    priceFromMinor: 104000,
    title: { en: "Golden Field", ar: "الحقل الذهبي" },
    meta: { en: "Yasmin Adel · Landscape", ar: "ياسمين عادل · مناظر طبيعية" },
    alt: {
      en: "Golden wheat field swaying under a wide sky with drifting clouds",
      ar: "حقل قمح ذهبي يتمايل تحت سماء واسعة وسحب متحركة",
    },
  },
  {
    id: "work19",
    image: "stone-bridge.webp",
    swatch: "#C9A06B",
    isNew: true,
    priceFromMinor: 117000,
    title: { en: "Stone Bridge Autumn", ar: "جسر الخريف الحجري" },
    meta: { en: "Omar Fathy · Landscape", ar: "عمر فتحي · مناظر طبيعية" },
    alt: {
      en: "Old stone arch bridge over a quiet river surrounded by golden autumn trees",
      ar: "جسر حجري قديم فوق نهر هادئ تحيط به أشجار خريفية ذهبية",
    },
  },
  {
    id: "work20",
    image: "misty-rowboat.webp",
    swatch: "#E9D9DE",
    isNew: true,
    priceFromMinor: 109000,
    title: { en: "Misty Rowboat", ar: "قارب في الضباب" },
    meta: { en: "Mariam Adly · Dreamlike", ar: "مريم عدلي · حالم" },
    alt: {
      en: "Empty wooden rowboat drifting on a calm misty lake at sunrise",
      ar: "قارب تجديف خشبي فارغ يطفو على بحيرة ضبابية هادئة عند الشروق",
    },
  },
  {
    id: "work21",
    image: "sandstone-alley.webp",
    swatch: "#C97B4A",
    isNew: true,
    priceFromMinor: 123000,
    title: { en: "Sandstone Alley", ar: "ممر الحجر الرملي" },
    meta: { en: "Youssef Badr · Dreamlike", ar: "يوسف بدر · حالم" },
    alt: {
      en: "Narrow sandstone slot canyon in warm ochre tones with a sliver of blue sky above",
      ar: "ممر صخري رملي ضيق بألوان دافئة وشريط سماء زرقاء من الأعلى",
    },
  },
  {
    id: "work22",
    image: "alpine-lake.webp",
    swatch: "#BFE0DD",
    isNew: true,
    priceFromMinor: 126000,
    title: { en: "Alpine Lake", ar: "البحيرة الجبلية" },
    meta: { en: "Laila Hosny · Landscape", ar: "ليلى حسني · مناظر طبيعية" },
    alt: {
      en: "Still turquoise alpine lake perfectly mirroring snow-capped mountains",
      ar: "بحيرة جبلية فيروزية ساكنة تعكس قمم جبال مكسوة بالثلوج",
    },
  },
];

export function getHomeArtwork(id: string): HomeArtwork {
  const work = homeArtworks.find((item) => item.id === id);
  if (!work) {
    throw new Error(`Unknown placeholder artwork id: ${id}`);
  }
  return work;
}

/**
 * The hero's framed-art row (4 pieces, eager-loaded — the opening visual
 * statement) and its "whole collection" preview strip (a subset, not all 22:
 * the full catalog already lives in the shop section below, so repeating it
 * here would just be duplicate image weight for no extra information).
 */
export const heroFramedWorkIds = ["work6", "work10", "work8", "work22"];
export const heroGalleryWorkIds = [
  "work1",
  "work2",
  "work3",
  "work4",
  "work5",
  "work7",
  "work9",
  "work11",
];

/** Footer's small decorative, aria-hidden closing grid — already a subset in the prototype itself. */
export const footerGalleryWorkIds = [
  "work1",
  "work2",
  "work3",
  "work4",
  "work6",
  "work8",
  "work10",
  "work22",
];

/** The two real editorial room scenes behind the room-split tiles (distinct from the catalog, not a repeat of it). */
export const roomTiles = [
  { id: "a" as const, workId: "work13" },
  { id: "b" as const, workId: "work21" },
];

/**
 * Loading-state gradients behind the room tiles, keyed the same as
 * `roomTiles` — real-world placeholder colors (06 §3 "Content colors: data,
 * not tokens"), not design-system tokens, so they live here rather than as
 * component-code literals (DS-01's hex-color lint rule, `eslint.config.mjs`).
 */
export const roomTileGradients: Record<"a" | "b", string> = {
  a: "radial-gradient(130% 130% at 15% 0%, #3A332A 0%, #1B1711 70%)",
  b: "radial-gradient(130% 130% at 85% 0%, #7A2B22 0%, #231512 70%)",
};

/** Mood/room facet tiles: stable site taxonomy, not placeholder catalog data — labels and alt text live in messages. */
export const facetTiles = [
  { slug: "calm", image: "calm.webp" },
  { slug: "warm", image: "warm.webp" },
  { slug: "bold", image: "bold.webp" },
  { slug: "minimal", image: "minimal.webp" },
  { slug: "living-room", image: "living-room.webp" },
  { slug: "bedroom", image: "bedroom.webp" },
] as const;

/** The dark marquee's short facts, cycling once per language — cheap, continuous, kept (see DESIGN.md, motion). */
export const marquee: { en: string[]; ar: string[] } = {
  en: [
    "Mona Rashad",
    "Landscapes",
    "Karim Aboudi",
    "Abstract",
    "Laila Hosny",
    "Gallery walls",
    "Omar Fathy",
    "Still life",
    "Four frame finishes",
    "Ten layouts",
  ],
  ar: [
    "منى رشاد",
    "مناظر طبيعية",
    "كريم أبودي",
    "تجريدي",
    "ليلى حسني",
    "حوائط الجاليري",
    "عمر فتحي",
    "طبيعة صامتة",
    "4 تشطيبات إطار",
    "10 تصميمات جاهزة",
  ],
};
