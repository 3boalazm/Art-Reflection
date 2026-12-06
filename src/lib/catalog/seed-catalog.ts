import type { Config, Orientation } from "@/lib/pricing/types";

import type { ArtCollection, Artwork, Tag } from "./types";

/**
 * The preview catalog (06 §16 "development placeholders").
 *
 * These 22 works are the sample images that shipped with the approved
 * prototype. They exist so the whole journey - browse, configure, compose a
 * wall, request an order - can be built and tested end to end before the
 * owner's launch catalog exists (blueprint Q9, Q10, Q12). Honest limits:
 * - no artist is credited: the prototype's artist names were invented, so
 *   they are not carried over;
 * - there are no print masters behind these images, so `availableSizes` is
 *   a placeholder rather than the result of 06's `minMasterPx` check;
 * - titles, descriptions and tags describe what each image shows, nothing more.
 * The storefront runs in `preview` store mode while this is the catalog,
 * and says so on every page that shows a price.
 *
 * `scripts/seed.ts` loads exactly this module into the database; the
 * in-memory adapter serves it directly. One source, two destinations.
 */

const tag = (type: Tag["type"], order: number, slug: string, en: string, ar: string): Tag => ({
  type,
  slug,
  order,
  name: { en, ar },
});

/** Moods, rooms, styles and colour families are the blueprint's taxonomy seeds (06 §16). */
export const seedTags: Tag[] = [
  tag("mood", 1, "calm", "Calm", "هادئ"),
  tag("mood", 2, "creative", "Creative", "مُلهِم"),
  tag("mood", 3, "warm", "Warm", "دافئ"),
  tag("mood", 4, "elegant", "Elegant", "أنيق"),
  tag("mood", 5, "bold", "Bold", "جريء"),

  tag("room", 1, "living-room", "Living room", "غرفة المعيشة"),
  tag("room", 2, "bedroom", "Bedroom", "غرفة النوم"),
  tag("room", 3, "home-office", "Home office", "المكتب المنزلي"),
  tag("room", 4, "dining-room", "Dining room", "غرفة الطعام"),
  tag("room", 5, "hallway", "Hallway", "الممر"),

  tag("style", 1, "abstract", "Abstract", "تجريدي"),
  tag("style", 2, "minimal-line", "Minimal line", "خطوط بسيطة"),
  tag("style", 3, "botanical", "Botanical", "نباتي"),
  tag("style", 4, "photography", "Photography", "تصوير فوتوغرافي"),
  tag("style", 5, "typography", "Typography", "حروف وكلمات"),
  tag("style", 6, "architecture", "Architecture", "عمارة"),
  tag("style", 7, "vintage-classic", "Vintage and classic", "كلاسيكي"),
  tag("style", 8, "egyptian-contemporary", "Egyptian contemporary", "مصري معاصر"),

  tag("color", 1, "neutral", "Neutral", "محايد"),
  tag("color", 2, "black-white", "Black and white", "أبيض وأسود"),
  tag("color", 3, "earth", "Earth", "ترابي"),
  tag("color", 4, "blue", "Blue", "أزرق"),
  tag("color", 5, "green", "Green", "أخضر"),
  tag("color", 6, "pink", "Pink", "وردي"),
  tag("color", 7, "warm-bright", "Warm and bright", "دافئ زاهٍ"),
  tag("color", 8, "multicolor", "Multicolour", "متعدد الألوان"),

  // Subjects are not in the blueprint's seed list; they describe these samples.
  tag("subject", 1, "landscape", "Landscape", "مناظر طبيعية"),
  tag("subject", 2, "water", "Water", "ماء"),
  tag("subject", 3, "forest", "Forest", "غابة"),
  tag("subject", 4, "desert", "Desert", "صحراء"),
  tag("subject", 5, "geometric", "Geometric", "هندسي"),
  tag("subject", 6, "still-life", "Still life", "طبيعة صامتة"),
  tag("subject", 7, "dreamscape", "Dreamscape", "مشهد حالم"),
];

type SeedRow = {
  code: string;
  file: string;
  width: number;
  height: number;
  swatchHex: string;
  orientation: Orientation;
  title: [en: string, ar: string];
  alt: [en: string, ar: string];
  description: [en: string, ar: string];
  moods: string[];
  rooms: string[];
  styles: string[];
  colors: string[];
  subjects: string[];
  tierCode?: string;
  config: Config;
};

const OAK_MOUNT: Config = { size: "A3", frame: "OAK", mount: "WHITE" };
const BLACK_MOUNT: Config = { size: "A3", frame: "BLACK", mount: "WHITE" };
const WALNUT_MOUNT: Config = { size: "A3", frame: "WALNUT", mount: "CREAM" };
const WHITE_MOUNT: Config = { size: "A3", frame: "WHITE", mount: "WHITE" };
const BLACK_PLAIN: Config = { size: "A3", frame: "BLACK", mount: null };
const OAK_PLAIN: Config = { size: "A3", frame: "OAK", mount: null };

const rows: SeedRow[] = [
  {
    code: "0101",
    file: "nile-at-dusk",
    width: 2672,
    height: 1504,
    swatchHex: "#EADFCB",
    orientation: "landscape",
    title: ["Nile at Dusk", "النيل عند الغروب"],
    alt: [
      "Abstract copper-toned landscape of the Nile at dusk",
      "لوحة تجريدية بألوان نحاسية لمنظر النيل عند الغروب",
    ],
    description: [
      "Layered bands of copper, sand and deep brown suggest the river and its banks as the light goes.",
      "طبقات من النحاسي والرملي والبني الداكن توحي بالنهر وضفتيه مع انحسار الضوء.",
    ],
    moods: ["warm", "calm"],
    rooms: ["living-room", "dining-room"],
    styles: ["abstract", "egyptian-contemporary"],
    colors: ["earth"],
    subjects: ["landscape", "water"],
    tierCode: "signature",
    config: WALNUT_MOUNT,
  },
  {
    code: "0102",
    file: "grid-study-no-4",
    width: 1024,
    height: 1024,
    swatchHex: "#E3E6DE",
    orientation: "portrait",
    title: ["Grid Study No. 4", "دراسة شبكية 4"],
    alt: [
      "Geometric star tessellation in terracotta, cream and charcoal",
      "نقش هندسي متشابك بألوان طوبية وكريمية وفحمية",
    ],
    description: [
      "A repeating star tessellation in terracotta, cream and charcoal, drawn on a strict grid.",
      "نقش نجمي متكرر بألوان طوبية وكريمية وفحمية، مرسوم على شبكة دقيقة.",
    ],
    moods: ["bold", "creative"],
    rooms: ["home-office", "hallway"],
    styles: ["abstract", "egyptian-contemporary"],
    colors: ["earth"],
    subjects: ["geometric"],
    config: BLACK_MOUNT,
  },
  {
    code: "0103",
    file: "warm-forms",
    width: 1408,
    height: 1760,
    swatchHex: "#E6D5CE",
    orientation: "portrait",
    title: ["Warm Forms", "أشكال دافئة"],
    alt: [
      "Abstract still life of overlapping warm-toned organic shapes",
      "تكوين تجريدي لأشكال عضوية متداخلة بألوان دافئة",
    ],
    description: [
      "Rounded shapes in clay, blush and ochre overlap like objects on a table.",
      "أشكال مستديرة بألوان الطين والوردي والأصفر الترابي تتداخل كأغراض على طاولة.",
    ],
    moods: ["warm", "creative"],
    rooms: ["living-room", "bedroom"],
    styles: ["abstract"],
    colors: ["earth", "pink"],
    subjects: ["still-life"],
    config: OAK_MOUNT,
  },
  {
    code: "0104",
    file: "sinai-line",
    width: 1024,
    height: 1024,
    swatchHex: "#D9DEE3",
    orientation: "portrait",
    title: ["Sinai Line", "خط سيناء"],
    alt: [
      "Geometric star medallion pattern in rust, sand and charcoal",
      "نقش نجمي هندسي بألوان الصدأ والرملي والفحمي",
    ],
    description: [
      "A star medallion in rust, sand and charcoal, built from one line turned around a centre.",
      "ميدالية نجمية بألوان الصدأ والرملي والفحمي، مبنية من خط واحد يدور حول مركز.",
    ],
    moods: ["elegant", "bold"],
    rooms: ["hallway", "dining-room"],
    styles: ["abstract", "egyptian-contemporary"],
    colors: ["earth"],
    subjects: ["geometric"],
    config: WALNUT_MOUNT,
  },
  {
    code: "0105",
    file: "windswept-fields",
    width: 1920,
    height: 1280,
    swatchHex: "#DCE3D6",
    orientation: "landscape",
    title: ["Windswept Fields", "حقول في مهب الريح"],
    alt: [
      "Painterly green hillside of wind-swept grass under drifting clouds",
      "لوحة تعبيرية لتلال خضراء في مهب الريح تحت سحب متحركة",
    ],
    description: [
      "A green hillside with the grass leaning one way and clouds moving the other.",
      "تل أخضر يميل عشبه في اتجاه بينما تتحرك السحب في الاتجاه الآخر.",
    ],
    moods: ["calm"],
    rooms: ["living-room", "bedroom"],
    styles: ["vintage-classic"],
    colors: ["green"],
    subjects: ["landscape"],
    config: OAK_MOUNT,
  },
  {
    code: "0106",
    file: "doorway-to-the-sky",
    width: 1024,
    height: 1536,
    swatchHex: "#E8DCC2",
    orientation: "portrait",
    title: ["Doorway to the Sky", "باب إلى السماء"],
    alt: [
      "Sunlit arched doorway and empty wooden chair opening onto a sea of clouds",
      "باب مقنطر مضيء وكرسي خشبي فارغ يطل على بحر من السحاب",
    ],
    description: [
      "An arched doorway and an empty chair, with nothing beyond the threshold but cloud.",
      "باب مقنطر وكرسي فارغ، ولا شيء خلف العتبة سوى السحاب.",
    ],
    moods: ["calm", "creative"],
    rooms: ["bedroom", "hallway"],
    styles: ["architecture"],
    colors: ["neutral", "warm-bright"],
    subjects: ["dreamscape"],
    tierCode: "signature",
    config: OAK_MOUNT,
  },
  {
    code: "0107",
    file: "pine-light",
    width: 1920,
    height: 1280,
    swatchHex: "#2E3630",
    orientation: "landscape",
    title: ["Pine Light", "ضوء الصنوبر"],
    alt: [
      "Tall pine forest with low-angle shafts of light through the mist",
      "غابة صنوبر شاهقة تخترقها أشعة ضوء مائلة عبر الضباب",
    ],
    description: [
      "Tall pines in mist, with low light cutting between the trunks.",
      "أشجار صنوبر عالية في الضباب، يشق الضوء المنخفض طريقه بين جذوعها.",
    ],
    moods: ["calm"],
    rooms: ["living-room", "home-office"],
    styles: ["photography"],
    colors: ["green"],
    subjects: ["forest", "landscape"],
    config: BLACK_MOUNT,
  },
  {
    code: "0108",
    file: "tree-at-dusk",
    width: 1376,
    height: 768,
    swatchHex: "#1F2A3D",
    orientation: "landscape",
    title: ["Tree at Dusk", "شجرة عند الغسق"],
    alt: [
      "Solitary glowing tree on a hill against a darkening dusk sky",
      "شجرة منفردة متوهجة فوق تل عند الغسق في سماء داكنة",
    ],
    description: [
      "One tree on a hill, still lit while the sky behind it turns deep blue.",
      "شجرة واحدة فوق تل، ما زالت مضيئة بينما تتحول السماء خلفها إلى أزرق عميق.",
    ],
    moods: ["elegant", "calm"],
    rooms: ["bedroom", "living-room"],
    styles: ["photography"],
    colors: ["blue"],
    subjects: ["landscape"],
    config: BLACK_PLAIN,
  },
  {
    code: "0109",
    file: "misty-peaks-dawn",
    width: 1344,
    height: 768,
    swatchHex: "#D7DEE6",
    orientation: "landscape",
    title: ["Misty Peaks at Dawn", "قمم ضبابية عند الفجر"],
    alt: [
      "Misty blue mountain ridges at dawn with pink flowering grass in the foreground",
      "سلاسل جبال زرقاء ضبابية عند الفجر مع أزهار وردية في المقدمة",
    ],
    description: [
      "Blue ridges fade into mist, with pink grasses catching the first light in front.",
      "سلاسل زرقاء تذوب في الضباب، وأعشاب وردية في المقدمة تلتقط أول الضوء.",
    ],
    moods: ["calm"],
    rooms: ["bedroom", "living-room"],
    styles: ["photography"],
    colors: ["blue", "pink"],
    subjects: ["landscape"],
    config: WHITE_MOUNT,
  },
  {
    code: "0110",
    file: "forest-sunbeams",
    width: 1024,
    height: 1024,
    swatchHex: "#283324",
    orientation: "portrait",
    title: ["Forest Sunbeams", "أشعة الغابة"],
    alt: [
      "Dense forest trunks with dramatic sunbeams breaking through the canopy",
      "جذوع غابة كثيفة تخترقها أشعة شمس درامية عبر الأغصان",
    ],
    description: [
      "Dark trunks and a canopy broken by long beams of sun.",
      "جذوع داكنة وظُلّة من الأغصان تخترقها حزم طويلة من ضوء الشمس.",
    ],
    moods: ["warm"],
    rooms: ["living-room", "hallway"],
    styles: ["photography"],
    colors: ["green"],
    subjects: ["forest"],
    config: WALNUT_MOUNT,
  },
  {
    code: "0111",
    file: "maple-roofline",
    width: 832,
    height: 1280,
    swatchHex: "#E2DCD2",
    orientation: "portrait",
    title: ["Maple by the Roofline", "القيقب عند السقف"],
    alt: [
      "Tall red maple tree beside the curved tiled roofline of a quiet pavilion",
      "شجرة قيقب حمراء شاهقة بجانب سقف قرميدي منحني لمبنى هادئ",
    ],
    description: [
      "A red maple beside the curved, tiled roof of a quiet pavilion.",
      "شجرة قيقب حمراء بجوار سقف قرميدي منحنٍ لجناح هادئ.",
    ],
    moods: ["elegant", "warm"],
    rooms: ["hallway", "dining-room"],
    styles: ["architecture", "photography"],
    colors: ["warm-bright"],
    subjects: ["landscape"],
    config: BLACK_MOUNT,
  },
  {
    code: "0112",
    file: "blossom-canyon",
    width: 1920,
    height: 1280,
    swatchHex: "#D8C9A3",
    orientation: "landscape",
    title: ["Blossom Canyon", "وادي الزهور"],
    alt: [
      "Narrow sandstone canyon passage framed by pale pink blossoming branches",
      "ممر صخري ضيق تؤطره أغصان أزهار وردية فاتحة",
    ],
    description: [
      "A sandstone passage seen through pale pink blossom.",
      "ممر من الحجر الرملي يُرى من خلال أزهار وردية فاتحة.",
    ],
    moods: ["calm", "creative"],
    rooms: ["bedroom", "living-room"],
    styles: ["photography"],
    colors: ["pink", "earth"],
    subjects: ["desert", "dreamscape"],
    config: OAK_MOUNT,
  },
  {
    code: "0113",
    file: "waterfall-gorge",
    width: 768,
    height: 1376,
    swatchHex: "#3F4F45",
    orientation: "portrait",
    title: ["Gorge Falls", "شلال الوادي"],
    alt: [
      "Tall waterfall falling through a lush mossy forest gorge with soft rising mist",
      "شلال عالٍ يتدفق عبر واد غابي مكسو بالطحالب وسط ضباب خفيف",
    ],
    description: [
      "A tall waterfall drops through a mossy gorge, with mist rising at its foot.",
      "شلال عالٍ يهبط عبر وادٍ مكسو بالطحالب، ويتصاعد الضباب عند قاعدته.",
    ],
    moods: ["calm"],
    rooms: ["hallway", "home-office"],
    styles: ["photography"],
    colors: ["green"],
    subjects: ["water", "forest"],
    config: BLACK_PLAIN,
  },
  {
    code: "0114",
    file: "frozen-lake-birches",
    width: 1376,
    height: 768,
    swatchHex: "#E6D9DC",
    orientation: "landscape",
    title: ["Frozen Lake Dawn", "بحيرة متجمدة عند الفجر"],
    alt: [
      "Frozen lake at dawn ringed by bare white birch trees under a pale pink sky",
      "بحيرة متجمدة عند الفجر يحيط بها أشجار البتولا البيضاء تحت سماء وردية فاتحة",
    ],
    description: [
      "A frozen lake ringed by bare birches under a pale pink sky.",
      "بحيرة متجمدة تحيط بها أشجار بتولا عارية تحت سماء وردية فاتحة.",
    ],
    moods: ["calm", "elegant"],
    rooms: ["bedroom", "home-office"],
    styles: ["photography"],
    colors: ["pink", "neutral"],
    subjects: ["water", "landscape"],
    config: WHITE_MOUNT,
  },
  {
    code: "0115",
    file: "salt-flat",
    width: 1584,
    height: 672,
    swatchHex: "#EDEAE2",
    orientation: "landscape",
    title: ["Salt Flat Horizon", "أفق السبخة الملحية"],
    alt: [
      "Vast white salt flat stretching to the horizon under a pale pastel sky",
      "سبخة ملحية بيضاء شاسعة تمتد حتى الأفق تحت سماء باستيل فاتحة",
    ],
    description: [
      "White salt runs flat to the horizon; the sky above it is barely a colour.",
      "ملح أبيض يمتد مستويًا حتى الأفق، والسماء فوقه بالكاد لها لون.",
    ],
    moods: ["calm", "elegant"],
    rooms: ["home-office", "bedroom"],
    styles: ["photography"],
    colors: ["neutral"],
    subjects: ["desert", "landscape", "dreamscape"],
    config: OAK_PLAIN,
  },
  {
    code: "0116",
    file: "rice-terraces",
    width: 1408,
    height: 768,
    swatchHex: "#5C6B4A",
    orientation: "landscape",
    title: ["Terraced Hills", "التلال المدرجة"],
    alt: [
      "Curving green rice terraces cascading down a misty hillside",
      "مدرجات أرز خضراء منحنية تنحدر على سفح تل ضبابي",
    ],
    description: [
      "Green terraces follow the curve of a hillside down into mist.",
      "مدرجات خضراء تتبع انحناء سفح التل نزولًا إلى الضباب.",
    ],
    moods: ["calm"],
    rooms: ["dining-room", "living-room"],
    styles: ["photography"],
    colors: ["green"],
    subjects: ["landscape"],
    config: OAK_MOUNT,
  },
  {
    code: "0117",
    file: "desert-dune-night",
    width: 1360,
    height: 768,
    swatchHex: "#1B2333",
    orientation: "landscape",
    title: ["Dune Under Stars", "كثبان تحت النجوم"],
    alt: [
      "Rolling desert dunes under a starry night sky with a crescent moon",
      "كثبان صحراوية متموجة تحت سماء مرصعة بالنجوم وهلال مضيء",
    ],
    description: [
      "Dunes at night under a crescent moon and a full field of stars.",
      "كثبان في الليل تحت هلال وسماء مليئة بالنجوم.",
    ],
    moods: ["elegant", "bold"],
    rooms: ["bedroom", "living-room"],
    styles: ["photography"],
    colors: ["blue"],
    subjects: ["desert", "dreamscape"],
    config: BLACK_MOUNT,
  },
  {
    code: "0118",
    file: "wheat-field",
    width: 2000,
    height: 2000,
    swatchHex: "#C9C27A",
    orientation: "portrait",
    title: ["Golden Field", "الحقل الذهبي"],
    alt: [
      "Golden wheat field swaying under a wide sky with drifting clouds",
      "حقل قمح ذهبي يتمايل تحت سماء واسعة وسحب متحركة",
    ],
    description: [
      "Ripe wheat under a wide sky, moving with the wind.",
      "قمح ناضج تحت سماء واسعة، يتحرك مع الريح.",
    ],
    moods: ["warm"],
    rooms: ["dining-room", "living-room"],
    styles: ["photography"],
    colors: ["warm-bright"],
    subjects: ["landscape"],
    config: OAK_MOUNT,
  },
  {
    code: "0119",
    file: "stone-bridge",
    width: 1536,
    height: 1024,
    swatchHex: "#C9A06B",
    orientation: "landscape",
    title: ["Stone Bridge Autumn", "جسر الخريف الحجري"],
    alt: [
      "Old stone arch bridge over a quiet river surrounded by golden autumn trees",
      "جسر حجري قديم فوق نهر هادئ تحيط به أشجار خريفية ذهبية",
    ],
    description: [
      "An old stone arch over a slow river, with autumn trees on both banks.",
      "قوس حجري قديم فوق نهر هادئ، وأشجار الخريف على الضفتين.",
    ],
    moods: ["warm", "elegant"],
    rooms: ["living-room", "dining-room"],
    styles: ["architecture", "photography"],
    colors: ["warm-bright", "earth"],
    subjects: ["landscape", "water"],
    config: WALNUT_MOUNT,
  },
  {
    code: "0120",
    file: "misty-rowboat",
    width: 1360,
    height: 768,
    swatchHex: "#E9D9DE",
    orientation: "landscape",
    title: ["Misty Rowboat", "قارب في الضباب"],
    alt: [
      "Empty wooden rowboat drifting on a calm misty lake at sunrise",
      "قارب تجديف خشبي فارغ يطفو على بحيرة ضبابية هادئة عند الشروق",
    ],
    description: [
      "An empty rowboat on a still lake, with the far shore lost in mist.",
      "قارب تجديف فارغ على بحيرة ساكنة، والضفة البعيدة غائبة في الضباب.",
    ],
    moods: ["calm"],
    rooms: ["bedroom"],
    styles: ["photography"],
    colors: ["pink"],
    subjects: ["water", "dreamscape"],
    config: WHITE_MOUNT,
  },
  {
    code: "0121",
    file: "sandstone-alley",
    width: 1024,
    height: 1536,
    swatchHex: "#C97B4A",
    orientation: "portrait",
    title: ["Sandstone Alley", "ممر الحجر الرملي"],
    alt: [
      "Narrow sandstone slot canyon in warm ochre tones with a sliver of blue sky above",
      "ممر صخري رملي ضيق بألوان دافئة وشريط سماء زرقاء من الأعلى",
    ],
    description: [
      "A narrow sandstone passage in ochre and rust, with a strip of sky overhead.",
      "ممر ضيق من الحجر الرملي بألوان ترابية، وشريط من السماء في الأعلى.",
    ],
    moods: ["bold", "warm"],
    rooms: ["hallway", "home-office"],
    styles: ["photography"],
    colors: ["earth", "warm-bright"],
    subjects: ["desert"],
    config: OAK_PLAIN,
  },
  {
    code: "0122",
    file: "alpine-lake",
    width: 1920,
    height: 1280,
    swatchHex: "#BFE0DD",
    orientation: "landscape",
    title: ["Alpine Lake", "البحيرة الجبلية"],
    alt: [
      "Still turquoise alpine lake perfectly mirroring snow-capped mountains",
      "بحيرة جبلية فيروزية ساكنة تعكس قمم جبال مكسوة بالثلوج",
    ],
    description: [
      "A turquoise lake so still that the snow peaks above it appear twice.",
      "بحيرة فيروزية ساكنة حتى أن القمم الثلجية فوقها تظهر مرتين.",
    ],
    moods: ["calm", "elegant"],
    rooms: ["living-room", "home-office"],
    styles: ["photography"],
    colors: ["blue", "green"],
    subjects: ["water", "landscape"],
    tierCode: "signature",
    config: WHITE_MOUNT,
  },
];

/** A fixed, readable publish order: one work a day, newest last in the list. */
const FIRST_PUBLISHED_AT = Date.UTC(2026, 10, 1, 9, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;

/** The curated order differs from the publish order on purpose, so the two sorts are visibly different. */
const CURATED_ORDER = [
  "0106", "0101", "0122", "0103", "0117", "0109", "0104", "0113", "0115", "0119", "0107",
  "0112", "0102", "0120", "0111", "0108", "0116", "0121", "0114", "0105", "0110", "0118",
];

export const seedArtworks: Artwork[] = rows.map((row, index) => ({
  slug: row.file,
  code: row.code,
  title: { en: row.title[0], ar: row.title[1] },
  alt: { en: row.alt[0], ar: row.alt[1] },
  description: { en: row.description[0], ar: row.description[1] },
  image: {
    src: `/images/art/${row.file}.webp`,
    width: row.width,
    height: row.height,
    swatchHex: row.swatchHex,
  },
  orientation: row.orientation,
  availableSizes: ["A4", "A3", "A2"],
  tierCode: row.tierCode ?? "standard",
  defaultConfig: row.config,
  moods: row.moods,
  rooms: row.rooms,
  styles: row.styles,
  colors: row.colors,
  subjects: row.subjects,
  curatorRank: CURATED_ORDER.indexOf(row.code) + 1,
  publishedAt: new Date(FIRST_PUBLISHED_AT + index * DAY_MS).toISOString(),
}));

export const seedCollections: ArtCollection[] = [
  {
    slug: "quiet-horizons",
    order: 1,
    featured: true,
    title: { en: "Quiet horizons", ar: "آفاق هادئة" },
    pointOfView: {
      en: "Wide, still landscapes for the rooms where you rest.",
      ar: "مناظر واسعة وساكنة للغرف التي تستريح فيها.",
    },
    artworkSlugs: [
      "misty-peaks-dawn",
      "salt-flat",
      "frozen-lake-birches",
      "alpine-lake",
      "misty-rowboat",
      "windswept-fields",
      "tree-at-dusk",
    ],
  },
  {
    slug: "desert-and-stone",
    order: 2,
    featured: true,
    title: { en: "Desert and stone", ar: "صحراء وحجر" },
    pointOfView: {
      en: "Earth tones, sandstone and geometry drawn on a grid.",
      ar: "ألوان ترابية وحجر رملي وهندسة مرسومة على شبكة.",
    },
    artworkSlugs: [
      "nile-at-dusk",
      "sinai-line",
      "grid-study-no-4",
      "sandstone-alley",
      "desert-dune-night",
      "blossom-canyon",
      "warm-forms",
    ],
  },
  {
    slug: "forest-light",
    order: 3,
    featured: true,
    title: { en: "Forest light", ar: "ضوء الغابة" },
    pointOfView: {
      en: "Greens, gold and low sun through the trees.",
      ar: "أخضر وذهبي وشمس منخفضة بين الأشجار.",
    },
    artworkSlugs: [
      "pine-light",
      "forest-sunbeams",
      "waterfall-gorge",
      "rice-terraces",
      "maple-roofline",
      "wheat-field",
      "stone-bridge",
    ],
  },
];
