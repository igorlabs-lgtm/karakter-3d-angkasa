/**
 * Official GDD v1.1 structured data for ANGKASA: Guardians of the Lost World.
 * Hex values for the 6 master swatches and component materials were sampled
 * directly from Lembar_Model_Karakter_Burung_Angkasa.png and aligned to Section 3.
 */

export const CHARACTER_IDENTITY = {
  project: 'ANGKASA: Guardians of the Lost World',
  documentVersion: 'GDD v1.1 — Official Character Design Integration',
  name: 'Angkasa',
  title: 'The Little Eagle Explorer',
  archetype: 'The Young Explorer Hero',
  genre: '3D Open World Adventure / Educational / Action',
  platforms: 'PC Windows & Android',
  audience: 'Anak-anak, Remaja, Keluarga',
  visualDirection: 'Premium Stylized 3D',
  camera: 'Third-Person Perspective',
  motto: 'ANGKASA – LITTLE WINGS, BIG ADVENTURES.',
  description:
    'Angkasa adalah seekor burung elang muda yang ceria, pemberani, cerdas, aktif, dan penuh rasa ingin tahu. Dirancang sebagai sahabat petualangan yang ramah dan mudah dikenali di seluruh tujuh wilayah Aeravia.',
  visionNote:
    'Angkasa bukan elang yang menakutkan. Angkasa adalah sahabat petualangan yang selalu membawa semangat, rasa ingin tahu, keberanian, dan keceriaan.',
  traits: [
    { name: 'Friendly', id: 'Ramah & hangat kepada semua teman' },
    { name: 'Curious', id: 'Rasa ingin tahu tinggi pada misteri Aeravia' },
    { name: 'Brave', id: 'Berani menghadapi rintangan baru' },
    { name: 'Adventurous', id: 'Selalu siap menjelajahi 7 wilayah' },
    { name: 'Intelligent', id: 'Cerdas memecahkan teka-teki kuno' },
    { name: 'Playful', id: 'Aktif, ceria, dan ekspresif' },
    { name: 'Helpful', id: 'Senang membantu teman & NPC' },
    { name: 'Optimistic', id: 'Membawa semangat positif dalam misi' },
  ],
  aeraviaRegions: [
    { name: 'Emerald Canopy', theme: 'Hutan tropis purba & jembatan akar', costume: 'Jungle Guardian' },
    { name: 'Sunveil Dunes', theme: 'Gurun emas & reruntuhan kompas', costume: 'Desert Adventurer' },
    { name: 'Cloudspire Peaks', theme: 'Pulau melayang & arus angin', costume: 'Sky Pilot' },
    { name: 'Frostwing Glacier', theme: 'Puncak es & gua kristal', costume: 'Arctic Explorer' },
    { name: 'Tidecrest Archipelago', theme: 'Kepulauan biru & terumbu kuno', costume: 'Ocean Explorer' },
    { name: 'Dawncrest Citadel', theme: 'Kota langit & menara cahaya', costume: 'Golden Eagle' },
    { name: 'Heart of Aeravia', theme: 'Sanctuary kuno penjaga dunia', costume: 'Ancient Guardian' },
  ],
};

export const MASTER_SHEET_SWATCHES = [
  { name: 'Cream White', role: 'Bulu Kepala & Dada', hex: '#F7EDE3', rgb: '247, 237, 227' },
  { name: 'Leaf Olive', role: 'Explorer Hoodie', hex: '#71812F', rgb: '113, 129, 47' },
  { name: 'Olive Moss', role: 'Topi & Suspender', hex: '#77672C', rgb: '119, 103, 44' },
  { name: 'Chestnut Wing', role: 'Bulu Sayap', hex: '#884519', rgb: '136, 69, 25' },
  { name: 'Bright Orange', role: 'Paruh & Kaki', hex: '#FD9705', rgb: '253, 151, 5' },
  { name: 'Dark Leather', role: 'Sabuk, Goggles & Cakar', hex: '#48260D', rgb: '72, 38, 13' },
];

export const OFFICIAL_COLOR_TABLE = [
  {
    id: 'headFeathers',
    component: 'Head Feathers',
    labelId: 'Bulu Kepala',
    colorName: 'Cream White',
    hex: '#F7EDE3',
    materialType: 'Soft Feather Material',
    roughness: 0.62,
    metalness: 0.0,
    sheen: 0.65,
    note: 'Subsurface hangat & transisi lembut di pipi dan kerah leher.',
    immutable: true,
  },
  {
    id: 'bodyFeathers',
    component: 'Body & Tail Feathers',
    labelId: 'Bulu Dada & Ekor',
    colorName: 'Warm White',
    hex: '#FDF3E7',
    materialType: 'Soft Feather Material',
    roughness: 0.64,
    metalness: 0.0,
    sheen: 0.6,
    note: 'Terlihat pada bukaan kerah V-neck hoodie dan 5 bulu ekor belakang.',
    immutable: true,
  },
  {
    id: 'wings',
    component: 'Wing Feathers',
    labelId: 'Bulu Sayap',
    colorName: 'Chestnut Brown',
    hex: '#884519',
    materialType: 'Soft Feather Material',
    roughness: 0.58,
    metalness: 0.0,
    sheen: 0.55,
    note: 'Bulu tebal berlapis (covert, secondary, primary) untuk siluet kuat.',
    immutable: true,
  },
  {
    id: 'beak',
    component: 'Beak',
    labelId: 'Paruh',
    colorName: 'Bright Orange',
    hex: '#FB8502',
    tipHex: '#C95804',
    materialType: 'Beak Material (Keratin)',
    roughness: 0.28,
    metalness: 0.02,
    clearcoat: 0.35,
    note: 'Gradasi oranye cerah dengan ujung sedikit lebih gelap.',
    immutable: true,
  },
  {
    id: 'feet',
    component: 'Feet & Legs',
    labelId: 'Kaki & Cakar',
    colorName: 'Orange',
    hex: '#FD9705',
    clawHex: '#2B1A10',
    materialType: 'Avian Skin & Claw Material',
    roughness: 0.42,
    metalness: 0.0,
    note: 'Kaki pendek kuat dengan 3 jari depan, 1 jari belakang, cakar gelap.',
    immutable: true,
  },
  {
    id: 'hoodie',
    component: 'Hoodie',
    labelId: 'Explorer Hoodie',
    colorName: 'Leaf Green',
    hex: '#84AE2B',
    materialType: 'Fabric Material (Cotton Fleece)',
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.35,
    note: 'Lengan pendek dengan kerah V terbuka dan tudung tergulung di belakang.',
    immutable: false,
  },
  {
    id: 'hat',
    component: 'Hat & Suspenders',
    labelId: 'Topi Aviator & Suspender',
    colorName: 'Olive Green',
    hex: '#6E7B32',
    suspenderHex: '#466124',
    materialType: 'Fabric Material (Canvas & Webbing)',
    roughness: 0.75,
    metalness: 0.0,
    note: 'Topi aviator dengan ear-flaps & tali suspender silang X di punggung.',
    immutable: false,
  },
  {
    id: 'shorts',
    component: 'Shorts',
    labelId: 'Celana Petualang',
    colorName: 'Sand Khaki',
    hex: '#BD9660',
    materialType: 'Fabric Material (Twill)',
    roughness: 0.8,
    metalness: 0.0,
    note: 'Celana pendek lipat bawah dengan saku samping dan potongan ekor.',
    immutable: false,
  },
  {
    id: 'belt',
    component: 'Belt',
    labelId: 'Sabuk Kulit',
    colorName: 'Dark Brown',
    hex: '#48260D',
    buckleHex: '#E5B54F',
    materialType: 'Leather Material & Brass',
    roughness: 0.38,
    metalness: 0.05,
    note: 'Sabuk kulit melingkar penuh dengan gesper kuningan kotak di depan.',
    immutable: false,
  },
  {
    id: 'goggles',
    component: 'Goggles',
    labelId: 'Kacamata Penerbang',
    colorName: 'Brown Leather',
    hex: '#6B3F1D',
    lensHex: '#38414E',
    materialType: 'Leather & Smoked Lens',
    roughness: 0.36,
    metalness: 0.12,
    clearcoat: 1.0,
    note: 'Frame kulit cokelat, lensa gelap transparan, tali & gesper belakang.',
    immutable: true,
  },
];

export const COSTUME_PRESETS = [
  {
    id: 'default',
    name: 'Explorer Outfit',
    tag: 'Default Skin',
    region: 'Base Identity',
    description: 'Kostum resmi utama sesuai Lembar Model Karakter Angkasa.',
    colors: {
      hoodie: '#84AE2B',
      hat: '#6E7B32',
      suspender: '#466124',
      shorts: '#BD9660',
      gogglesFrame: '#6B3F1D',
      gogglesLens: '#38414E',
      belt: '#48260D',
      accent: '#E5B54F',
    },
    accessory: 'none',
    vfx: 'none',
  },
  {
    id: 'classic',
    name: 'Classic Explorer',
    tag: 'Unlockable #1',
    region: 'Aeravia Basecamp',
    description: 'Gaya ekspedisi klasik dengan lencana kompas kuningan di dada.',
    colors: {
      hoodie: '#6E8F2E',
      hat: '#7A6836',
      suspender: '#524623',
      shorts: '#C8A26A',
      gogglesFrame: '#8A5A24',
      gogglesLens: '#3F4A52',
      belt: '#4F2D14',
      accent: '#F0C45A',
    },
    accessory: 'compass',
    vfx: 'none',
  },
  {
    id: 'skypilot',
    name: 'Sky Pilot',
    tag: 'Unlockable #2',
    region: 'Cloudspire Peaks',
    description: 'Seragam pilot awan dengan syal sutra penerbang & partikel angin.',
    colors: {
      hoodie: '#3B7A6E',
      hat: '#5B6631',
      suspender: '#3F4A23',
      shorts: '#C2A278',
      gogglesFrame: '#73441D',
      gogglesLens: '#C97A16',
      belt: '#422512',
      accent: '#E64D35',
    },
    accessory: 'scarf',
    vfx: 'windMotes',
  },
  {
    id: 'jungle',
    name: 'Jungle Guardian',
    tag: 'Unlockable #3',
    region: 'Emerald Canopy',
    description: 'Perlengkapan rimba dengan tas selempang botani & spora daun.',
    colors: {
      hoodie: '#3E8838',
      hat: '#4D6B2A',
      suspender: '#314A1A',
      shorts: '#9E7B4F',
      gogglesFrame: '#5E3A19',
      gogglesLens: '#2D4D3E',
      belt: '#3D220E',
      accent: '#9DD455',
    },
    accessory: 'satchel',
    vfx: 'leafSpores',
  },
  {
    id: 'desert',
    name: 'Desert Adventurer',
    tag: 'Unlockable #4',
    region: 'Sunveil Dunes',
    description: 'Nuansa pasir hangat dengan bandana terakota & kilau gurun.',
    colors: {
      hoodie: '#B88B2E',
      hat: '#85723A',
      suspender: '#614D22',
      shorts: '#D8BA89',
      gogglesFrame: '#8E4A1E',
      gogglesLens: '#52341F',
      belt: '#592E14',
      accent: '#C95A2E',
    },
    accessory: 'bandana',
    vfx: 'sandShimmer',
  },
  {
    id: 'arctic',
    name: 'Arctic Explorer',
    tag: 'Unlockable #5',
    region: 'Frostwing Glacier',
    description: 'Kerabat kutub dengan kerah bulu krem hangat & kilau salju halus.',
    colors: {
      hoodie: '#3E7068',
      hat: '#55685E',
      suspender: '#374840',
      shorts: '#C4AE8E',
      gogglesFrame: '#593A22',
      gogglesLens: '#4C758C',
      belt: '#3D2515',
      accent: '#F5F2EA',
    },
    accessory: 'furTrim',
    vfx: 'snowSparkles',
  },
  {
    id: 'ocean',
    name: 'Ocean Explorer',
    tag: 'Unlockable #6',
    region: 'Tidecrest Archipelago',
    description: 'Setelan penjelajah samudra dengan medali ombak & gelembung laut.',
    colors: {
      hoodie: '#2F8270',
      hat: '#486858',
      suspender: '#2C4B3E',
      shorts: '#BFA074',
      gogglesFrame: '#966622',
      gogglesLens: '#2C6978',
      belt: '#472B17',
      accent: '#63D3D8',
    },
    accessory: 'medallion',
    vfx: 'waterBubbles',
  },
  {
    id: 'golden',
    name: 'Golden Eagle',
    tag: 'Unlockable #7',
    region: 'Dawncrest Citadel',
    description: 'Kostum kehormatan emas dengan lambang sayap & aura keemasan.',
    colors: {
      hoodie: '#9C8A23',
      hat: '#7D6922',
      suspender: '#594814',
      shorts: '#D4B475',
      gogglesFrame: '#C99722',
      gogglesLens: '#3C321E',
      belt: '#57360E',
      accent: '#FFD35A',
    },
    accessory: 'crest',
    vfx: 'goldAura',
  },
  {
    id: 'ancient',
    name: 'Ancient Guardian',
    tag: 'Unlockable #8',
    region: 'Heart of Aeravia',
    description: 'Jubah penjaga kuno dengan amulet kristal rune Aeravia.',
    colors: {
      hoodie: '#3D7A5A',
      hat: '#5A6B3C',
      suspender: '#35492B',
      shorts: '#B39A72',
      gogglesFrame: '#5C3C24',
      gogglesLens: '#2E6F73',
      belt: '#3B2514',
      accent: '#4CF0DC',
    },
    accessory: 'amulet',
    vfx: 'runeOrbit',
  },
];

export const ACCESSORY_OPTIONS = [
  { id: 'none', label: 'Tanpa Aksesori' },
  { id: 'compass', label: 'Kompas Ekspedisi' },
  { id: 'scarf', label: 'Syal Aviator' },
  { id: 'satchel', label: 'Tas Botani' },
  { id: 'bandana', label: 'Bandana Gurun' },
  { id: 'furTrim', label: 'Kerah Bulu Arktik' },
  { id: 'medallion', label: 'Medali Ombak' },
  { id: 'crest', label: 'Selempang Emas' },
  { id: 'amulet', label: 'Amulet Kristal' },
];

export const VFX_OPTIONS = [
  { id: 'none', label: 'Nonaktif' },
  { id: 'windMotes', label: 'Arus Angin' },
  { id: 'leafSpores', label: 'Spora Daun' },
  { id: 'sandShimmer', label: 'Kilau Pasir' },
  { id: 'snowSparkles', label: 'Kristal Salju' },
  { id: 'waterBubbles', label: 'Gelembung Laut' },
  { id: 'goldAura', label: 'Aura Emas' },
  { id: 'runeOrbit', label: 'Orbit Rune' },
];

export const EXPRESSIONS = [
  // 9 Official Model Sheet Expressions
  {
    id: 'happy',
    name: 'Happy',
    category: 'Official',
    desc: 'Senyum hangat khas Angkasa saat menjelajah.',
    params: { browAngleL: -0.1, browAngleR: 0.1, browLiftL: 0.015, browLiftR: 0.015, lidTopL: 0, lidTopR: 0, lidBotL: 0.08, lidBotR: 0.08, beakOpen: 0.28, pupilScale: 1.0, headPitch: -0.02, headRoll: 0.0, badge: null },
  },
  {
    id: 'excited',
    name: 'Excited',
    category: 'Official',
    desc: 'Sangat antusias menemukan artefak atau lokasi baru!',
    params: { browAngleL: -0.18, browAngleR: 0.18, browLiftL: 0.04, browLiftR: 0.04, lidTopL: 0.45, lidTopR: 0.45, lidBotL: 0.35, lidBotR: 0.35, beakOpen: 0.65, pupilScale: 1.15, headPitch: -0.08, headRoll: 0.04, badge: 'sparkle' },
  },
  {
    id: 'surprised',
    name: 'Surprised',
    category: 'Official',
    desc: 'Kaget melihat petunjuk rahasia atau kejutan mendadak.',
    params: { browAngleL: 0.05, browAngleR: -0.05, browLiftL: 0.055, browLiftR: 0.055, lidTopL: -0.12, lidTopR: -0.12, lidBotL: -0.05, lidBotR: -0.05, beakOpen: 0.48, pupilScale: 0.78, headPitch: -0.05, headRoll: 0.0, badge: 'exclaim' },
  },
  {
    id: 'thinking',
    name: 'Thinking',
    category: 'Official',
    desc: 'Fokus menganalisis teka-teki & peta Aeravia.',
    params: { browAngleL: -0.22, browAngleR: 0.08, browLiftL: 0.035, browLiftR: -0.01, lidTopL: 0.12, lidTopR: 0.0, lidBotL: 0.12, lidBotR: 0.08, beakOpen: 0.02, pupilScale: 0.96, headPitch: 0.06, headRoll: -0.09, badge: null },
  },
  {
    id: 'wink',
    name: 'Wink',
    category: 'Official',
    desc: 'Kedipan ramah & percaya diri ke pemain.',
    params: { browAngleL: -0.12, browAngleR: 0.1, browLiftL: 0.03, browLiftR: 0.01, lidTopL: 0.92, lidTopR: 0.0, lidBotL: 0.25, lidBotR: 0.08, beakOpen: 0.26, pupilScale: 1.05, headPitch: -0.03, headRoll: 0.08, badge: null },
  },
  {
    id: 'laughing',
    name: 'Laughing',
    category: 'Official',
    desc: 'Tertawa lepas ceria bersama teman.',
    params: { browAngleL: -0.15, browAngleR: 0.15, browLiftL: 0.03, browLiftR: 0.03, lidTopL: 0.88, lidTopR: 0.88, lidBotL: 0.35, lidBotR: 0.35, beakOpen: 0.72, pupilScale: 1.0, headPitch: -0.12, headRoll: 0.05, badge: 'sparkle' },
  },
  {
    id: 'sad',
    name: 'Sad',
    category: 'Official',
    desc: 'Merasa sedih atau bersimpati pada NPC.',
    params: { browAngleL: -0.36, browAngleR: 0.36, browLiftL: -0.015, browLiftR: -0.015, lidTopL: 0.32, lidTopR: 0.32, lidBotL: 0.1, lidBotR: 0.1, beakOpen: 0.0, pupilScale: 1.08, headPitch: 0.14, headRoll: -0.05, badge: null },
  },
  {
    id: 'angry',
    name: 'Angry',
    category: 'Official',
    desc: 'Tegas saat melindungi teman dari ancaman.',
    params: { browAngleL: 0.38, browAngleR: -0.38, browLiftL: -0.025, browLiftR: -0.025, lidTopL: 0.26, lidTopR: 0.26, lidBotL: 0.22, lidBotR: 0.22, beakOpen: 0.14, pupilScale: 0.86, headPitch: 0.1, headRoll: 0.0, badge: null },
  },
  {
    id: 'sleepy',
    name: 'Sleepy',
    category: 'Official',
    desc: 'Mengantuk & beristirahat di kemah petualang.',
    params: { browAngleL: -0.12, browAngleR: 0.12, browLiftL: -0.025, browLiftR: -0.025, lidTopL: 0.94, lidTopR: 0.94, lidBotL: 0.15, lidBotR: 0.15, beakOpen: 0.05, pupilScale: 0.9, headPitch: 0.18, headRoll: 0.12, badge: 'zzz' },
  },
  // 7 Gameplay Expressions
  {
    id: 'curious',
    name: 'Curious',
    category: 'Gameplay',
    desc: 'Kepala miring saat memeriksa objek interaktif.',
    params: { browAngleL: -0.26, browAngleR: 0.06, browLiftL: 0.045, browLiftR: 0.0, lidTopL: -0.05, lidTopR: 0.1, lidBotL: 0.0, lidBotR: 0.05, beakOpen: 0.12, pupilScale: 1.12, headPitch: -0.02, headRoll: 0.18, badge: 'question' },
  },
  {
    id: 'scared',
    name: 'Scared',
    category: 'Gameplay',
    desc: 'Reaksi waspada di gua gelap atau bahaya.',
    params: { browAngleL: -0.4, browAngleR: 0.4, browLiftL: 0.04, browLiftR: 0.04, lidTopL: -0.1, lidTopR: -0.1, lidBotL: -0.04, lidBotR: -0.04, beakOpen: 0.36, pupilScale: 0.68, headPitch: 0.06, headRoll: 0.0, badge: 'exclaim' },
  },
  {
    id: 'determined',
    name: 'Determined',
    category: 'Gameplay',
    desc: 'Penuh tekad sebelum lepas landas & Feather Dash.',
    params: { browAngleL: 0.28, browAngleR: -0.28, browLiftL: -0.01, browLiftR: -0.01, lidTopL: 0.18, lidTopR: 0.18, lidBotL: 0.16, lidBotR: 0.16, beakOpen: 0.08, pupilScale: 0.94, headPitch: 0.06, headRoll: 0.0, badge: null },
  },
  {
    id: 'confused',
    name: 'Confused',
    category: 'Gameplay',
    desc: 'Bingung saat menghadapi petunjuk terbalik.',
    params: { browAngleL: 0.2, browAngleR: -0.28, browLiftL: 0.0, browLiftR: 0.045, lidTopL: 0.18, lidTopR: -0.04, lidBotL: 0.1, lidBotR: 0.0, beakOpen: 0.16, pupilScale: 0.92, headPitch: 0.04, headRoll: -0.16, badge: 'question' },
  },
  {
    id: 'proud',
    name: 'Proud',
    category: 'Gameplay',
    desc: 'Bangga setelah menyelesaikan misi wilayah.',
    params: { browAngleL: -0.08, browAngleR: 0.08, browLiftL: 0.03, browLiftR: 0.03, lidTopL: 0.25, lidTopR: 0.25, lidBotL: 0.22, lidBotR: 0.22, beakOpen: 0.2, pupilScale: 1.0, headPitch: -0.14, headRoll: 0.04, badge: null },
  },
  {
    id: 'exhausted',
    name: 'Exhausted',
    category: 'Gameplay',
    desc: 'Kelelahan setelah terbang menanjak lama.',
    params: { browAngleL: -0.22, browAngleR: 0.22, browLiftL: -0.03, browLiftR: -0.03, lidTopL: 0.56, lidTopR: 0.56, lidBotL: 0.18, lidBotR: 0.18, beakOpen: 0.44, pupilScale: 0.88, headPitch: 0.16, headRoll: -0.04, badge: null },
  },
  {
    id: 'victory',
    name: 'Victory',
    category: 'Gameplay',
    desc: 'Selebrasi puncak setelah meraih kristal utama!',
    params: { browAngleL: -0.16, browAngleR: 0.16, browLiftL: 0.04, browLiftR: 0.04, lidTopL: 0.72, lidTopR: 0.72, lidBotL: 0.35, lidBotR: 0.35, beakOpen: 0.68, pupilScale: 1.12, headPitch: -0.14, headRoll: -0.04, badge: 'sparkle' },
  },
];

export const ANIMATION_LIBRARY = [
  // Basic Movement
  { id: 'idle', name: 'Idle', category: 'Basic Movement', stateNode: 'idle', defaultExpr: 'happy', desc: 'Pernapasan halus, kedipan mata alami, kesiapan bergerak.' },
  { id: 'walk', name: 'Walk', category: 'Basic Movement', stateNode: 'walk', defaultExpr: 'happy', desc: 'Langkah ceria santai dengan ayunan sayap ringan.' },
  { id: 'run', name: 'Run', category: 'Basic Movement', stateNode: 'run', defaultExpr: 'excited', desc: 'Lari dinamis condong ke depan (sesuai Pose Sheet).' },
  { id: 'sprint', name: 'Sprint', category: 'Basic Movement', stateNode: 'run', defaultExpr: 'determined', desc: 'Lari cepat dengan sayap ditarik aerodinamis.' },
  { id: 'jump', name: 'Jump', category: 'Basic Movement', stateNode: 'jump', defaultExpr: 'excited', desc: 'Lompatan tinggi gembira dengan sayap terbuka (Pose Sheet).' },
  { id: 'doubleJump', name: 'Double Jump', category: 'Basic Movement', stateNode: 'jump', defaultExpr: 'victory', desc: 'Kepakan ekstra di udara untuk ketinggian tambahan.' },
  { id: 'landing', name: 'Landing', category: 'Basic Movement', stateNode: 'landing', defaultExpr: 'determined', desc: 'Mendarat lentur dengan squash & stretch lutut.' },
  // Personality (Model Sheet Poses)
  { id: 'welcome', name: 'Welcome', category: 'Personality', stateNode: 'idle', defaultExpr: 'happy', desc: 'Sayap terentang ramah menyambut pemain (Pose Sheet).' },
  { id: 'pointing', name: 'Pointing', category: 'Personality', stateNode: 'idle', defaultExpr: 'excited', desc: 'Menunjuk ke arah petualangan baru (Pose Sheet).' },
  { id: 'thinkingPose', name: 'Thinking', category: 'Personality', stateNode: 'idle', defaultExpr: 'thinking', desc: 'Sayap kanan di dagu memikirkan teka-teki (Pose Sheet).' },
  { id: 'thumbsUp', name: 'Thumbs Up', category: 'Personality', stateNode: 'idle', defaultExpr: 'wink', desc: 'Pose optimis mengacungkan ibu jari sayap (Pose Sheet).' },
  { id: 'waving', name: 'Waving', category: 'Personality', stateNode: 'idle', defaultExpr: 'happy', desc: 'Melambai ceria untuk sapaan NPC & dialog.' },
  { id: 'celebrating', name: 'Celebrating', category: 'Personality', stateNode: 'idle', defaultExpr: 'victory', desc: 'Melompat kecil merayakan penemuan artefak.' },
  // Adventure & Flight
  { id: 'takeoff', name: 'Take Off', category: 'Adventure', stateNode: 'glide', defaultExpr: 'determined', desc: 'Tolakan kaki & kepakan lebar awal lepas landas.' },
  { id: 'glide', name: 'Gliding', category: 'Adventure', stateNode: 'glide', defaultExpr: 'happy', desc: 'Melayang tenang di atas arus angin Aeravia.' },
  { id: 'fly', name: 'Flying', category: 'Adventure', stateNode: 'fly', defaultExpr: 'determined', desc: 'Kepakan elang kuat dengan rentang sayap 2.8 HU.' },
  { id: 'dive', name: 'Dive', category: 'Adventure', stateNode: 'dive', defaultExpr: 'determined', desc: 'Menukik cepat aerodinamis dengan sayap merapat.' },
  { id: 'airBrake', name: 'Air Brake', category: 'Adventure', stateNode: 'landing', defaultExpr: 'surprised', desc: 'Membuka penuh sayap & ekor untuk mengerem udara.' },
  { id: 'featherAttack', name: 'Feather Attack', category: 'Adventure', stateNode: 'run', defaultExpr: 'angry', desc: 'Putaran sayap gesit untuk aksi ringan & teka-teki.' },
  // Emotional
  { id: 'happyReact', name: 'Happy Reaction', category: 'Emotional', stateNode: 'idle', defaultExpr: 'laughing', desc: 'Reaksi gembira memantul penuh energi.' },
  { id: 'sleepAnim', name: 'Sleep Animation', category: 'Emotional', stateNode: 'idle', defaultExpr: 'sleepy', desc: 'Mengangguk pelan dengan ikon Zzz lembut.' },
];

export const STATE_MACHINE_NODES = [
  { id: 'idle', label: 'Idle', x: 52, y: 58, animId: 'idle' },
  { id: 'walk', label: 'Walk', x: 150, y: 58, animId: 'walk' },
  { id: 'run', label: 'Run', x: 248, y: 58, animId: 'run' },
  { id: 'jump', label: 'Jump', x: 346, y: 58, animId: 'jump' },
  { id: 'glide', label: 'Glide', x: 346, y: 142, animId: 'glide' },
  { id: 'fly', label: 'Fly', x: 248, y: 142, animId: 'fly' },
  { id: 'dive', label: 'Dive', x: 150, y: 142, animId: 'dive' },
  { id: 'landing', label: 'Landing', x: 52, y: 142, animId: 'landing' },
];

export const STATE_MACHINE_EDGES = [
  { from: 'idle', to: 'walk' },
  { from: 'walk', to: 'run' },
  { from: 'run', to: 'jump' },
  { from: 'jump', to: 'glide' },
  { from: 'glide', to: 'fly' },
  { from: 'fly', to: 'dive' },
  { from: 'dive', to: 'landing' },
  { from: 'landing', to: 'idle' },
];

export const SPECIAL_ABILITIES = [
  {
    id: 'eagleFlight',
    name: 'Eagle Flight',
    subtitle: 'Terbang Bebas & Menukik',
    desc: 'Mengepakkan sayap, melayang di arus angin, menukik cepat, berbelok lincah, dan mendarat mulus.',
    color: '#3B9EE6',
  },
  {
    id: 'eagleVision',
    name: 'Eagle Vision',
    subtitle: 'Deteksi Jejak & Kristal',
    desc: 'Mengirim gelombang indra elang untuk menyingkap jejak tersembunyi, kristal, artefak kuno, dan petunjuk puzzle.',
    color: '#E6B22E',
  },
  {
    id: 'featherDash',
    name: 'Feather Dash',
    subtitle: 'Ledakan Kecepatan Sayap',
    desc: 'Meluncur cepat ke depan dengan efek hembusan bulu cokelat-krem untuk melompati jurang atau menghindar.',
    color: '#C76E28',
  },
  {
    id: 'windShield',
    name: 'Wind Shield',
    subtitle: 'Pusaran Angin Pelindung',
    desc: 'Membentuk pusaran angin 3D berlapis di sekeliling tubuh Angkasa untuk perlindungan dari bahaya lingkungan.',
    color: '#36B39A',
  },
  {
    id: 'explorerInstinct',
    name: 'Explorer Instinct',
    subtitle: 'Kompas Naluri Penjelajah',
    desc: 'Memproyeksikan cincin kompas Aeravia & penanda arah menuju objek penting dan rahasia terdekat.',
    color: '#7EA832',
  },
];

export const IMMUTABLE_RULES = [
  'Bentuk kepala elang muda membulat & ramah',
  'Bulu kepala putih krem (#F7EDE3)',
  'Mata besar ekspresif dengan iris cokelat gelap',
  'Paruh oranye cerah dengan ujung lebih gelap',
  'Sayap cokelat chestnut berlapis tebal',
  'Topi aviator olive green dengan ear-flaps',
  'Kacamata penerbang (goggles) frame kulit cokelat',
  'Hoodie explorer hijau daun (Default Skin)',
  'Celana pendek petualang warna khaki',
  'Kaki elang oranye pendek kuat bercakar gelap',
];

export const PROPORTION_SEGMENTS = [
  { id: 'head', label: 'Head & Aviator Cap', range: '1.40 – 2.40 HU', ratio: '1.0 HU (41.7%)', note: 'Kepala besar maskot agar ekspresi terbaca jelas dari kamera third-person.' },
  { id: 'torso', label: 'Torso & Explorer Hoodie', range: '0.45 – 1.40 HU', ratio: '0.95 HU (39.6%)', note: 'Tubuh kompak dengan siluet suspender X, sabuk kulit & celana khaki.' },
  { id: 'legs', label: 'Legs & Orange Feet', range: '0.00 – 0.45 HU', ratio: '0.45 HU (18.7%)', note: 'Kaki pendek kokoh dengan tumpuan lebar untuk keseimbangan pose.' },
  { id: 'wings', label: 'Wingspan (Flight Pose)', range: '2.80 HU lebar', ratio: '1.17× tinggi badan', note: 'Sayap lebar untuk keterbacaan aksi melayang & terbang dari kejauhan.' },
];

export const RIG_HIERARCHY = [
  { group: 'Body Rig', joints: ['Root', 'Hips / Pelvis', 'Spine Lower', 'Spine Upper / Chest', 'Neck', 'Head'] },
  { group: 'Face Rig', joints: ['Upper Beak', 'Lower Beak (Jaw)', 'Eye L/R', 'Eyelids Top/Bot L/R', 'Brow Feathers L/R'] },
  { group: 'Limbs & Feathers', joints: ['Wing Shoulder L/R', 'Fore Wing L/R', '5 Primary Feather Bones L/R', 'Leg Thigh/Shin/Foot L/R', 'Tail Fan (5 Feathers)'] },
];

export const LOD_SPECS = {
  LOD0: {
    label: 'LOD0 — High (Close-up / PC)',
    targetBudget: '18,000 – 28,000 tris (Final Hero Mesh)',
    useCase: 'Cutscene, menu karakter, kamera dekat PC Windows',
    segments: { sphere: 32, cyl: 24, torus: 24, radial: 32 },
  },
  LOD1: {
    label: 'LOD1 — Medium (Gameplay)',
    targetBudget: '8,000 – 14,000 tris',
    useCase: 'Third-person gameplay normal di PC & Android flagship',
    segments: { sphere: 18, cyl: 14, torus: 14, radial: 18 },
  },
  LOD2: {
    label: 'LOD2 — Low (Far / Android)',
    targetBudget: '2,500 – 5,000 tris',
    useCase: 'Jarak jauh, multiplayer/preview Android low-mid spec',
    segments: { sphere: 10, cyl: 8, torus: 8, radial: 10 },
  },
};

export const ENGINE_COMPARISON = [
  {
    name: 'Godot Engine 4.x',
    role: 'REKOMENDASI UTAMA — Game Penuh',
    license: 'MIT (100% Gratis, 0% Royalti)',
    platforms: 'PC Windows & Android (APK/AAB Native)',
    quality: 'Vulkan Forward+ (PC) & Mobile Renderer (Android)',
    size: '~110 MB, ringan di laptop spesifikasi menengah',
    pros: 'Sangat cepat untuk stylized 3D PBR, shader toon/soft-feather mudah, AnimationTree state machine bawaan, import Blender .glb mulus.',
    recommended: true,
  },
  {
    name: 'Blender 4.x',
    role: 'Asset Creation & Rigging',
    license: 'GPL (100% Gratis)',
    platforms: 'Windows / macOS / Linux',
    quality: 'Sculpting, Retopology, UV, PBR Baking, Rigify',
    size: '~350 MB',
    pros: 'Standar industri gratis untuk membuat model hero LOD0–LOD2, blendshape 16 ekspresi, & ekspor langsung .glb ke Godot maupun Three.js.',
    recommended: true,
  },
  {
    name: 'Three.js (WebGL2)',
    role: 'DIPAKAI DI VIEWER INI',
    license: 'MIT (100% Gratis)',
    platforms: 'Web Desktop & Mobile Browser',
    quality: 'PBR Physical Materials, Clearcoat, Sheen, ACES Tone Mapping',
    size: 'Ringan di browser (~170 KB gzip)',
    pros: 'Ideal untuk Interactive Character Design Bible, preview tim jarak jauh, review klien tanpa install aplikasi, dan ekspor .GLB.',
    recommended: true,
  },
  {
    name: 'Unity 6 Personal',
    role: 'Alternatif Industri',
    license: 'Gratis (< $200K/thn revenue)',
    platforms: 'PC Windows & Android kuat',
    quality: 'URP sangat matang untuk stylized 3D mobile',
    size: 'Besar (> 5 GB + Android SDK)',
    pros: 'Ekosistem Asset Store luas, namun ukuran editor berat dan syarat lisensi komersial dapat berubah.',
    recommended: false,
  },
  {
    name: 'Unreal Engine 5',
    role: 'Visual Kelas AAA',
    license: 'Gratis (< $1M, lalu 5% royalti)',
    platforms: 'PC Windows unggul; Android cukup berat',
    quality: 'Lumen & Nanite fotorealistik',
    size: 'Sangat besar (> 50 GB)',
    pros: 'Kurang ideal untuk game edukasi stylized 3D yang menargetkan Android ringan.',
    recommended: false,
  },
];

export const PRODUCTION_PRIORITIES = [
  { step: 1, title: 'Finalize character reference', status: 'Done', note: 'Model sheet v1.1 & palet hex resmi terkunci.' },
  { step: 2, title: 'Create high-quality 3D base model', status: 'Prototype', note: 'Prototipe prosedural 3D siap; tahap berikutnya sculpt di Blender.' },
  { step: 3, title: 'Create materials and textures', status: 'Prototype', note: 'Material PBR Feather, Fabric, Leather, Beak & Smoked Lens terdefinisi.' },
  { step: 4, title: 'Rigging', status: 'Prototype', note: 'Hierarki skeletal tubuh, sayap berlapis, & ekor siap diuji.' },
  { step: 5, title: 'Facial expression setup', status: 'Prototype', note: '16 ekspresi (9 resmi + 7 gameplay) dipetakan ke rig wajah.' },
  { step: 6, title: 'Basic animation', status: 'Prototype', note: 'Idle, Walk, Run, Sprint, Jump, Double Jump, Landing & pose sheet.' },
  { step: 7, title: 'Flight animation', status: 'Prototype', note: 'Take Off, Gliding, Flying, Dive, Air Brake & Feather Dash.' },
  { step: 8, title: 'Gameplay integration', status: 'Next', note: 'Ekspor .glb ke Godot 4.x dengan CharacterBody3D & AnimationTree.' },
  { step: 9, title: 'Optimization', status: 'Next', note: 'Baking texture atlas & validasi LOD0/LOD1/LOD2 di perangkat Android.' },
  { step: 10, title: 'Final quality review', status: 'Planned', note: 'Uji keterbacaan siluet di seluruh 7 wilayah Aeravia.' },
];

export const SHEET_REGIONS = [
  { id: 'full', label: 'Full Sheet', transform: 'scale(1) translate(0%, 0%)', origin: 'center center' },
  { id: 'turnaround', label: 'Turn Around', transform: 'scale(1.52) translate(0%, 0%)', origin: '8% 4%' },
  { id: 'expressions', label: '9 Expressions', transform: 'scale(2.3) translate(0%, 0%)', origin: '97% 12%' },
  { id: 'poses', label: 'Pose & Action', transform: 'scale(1.45) translate(0%, 0%)', origin: '5% 74%' },
  { id: 'details', label: 'Accessories & Details', transform: 'scale(3.4) translate(0%, 0%)', origin: '97% 86%' },
  { id: 'palette', label: 'Color Palette', transform: 'scale(3.2) translate(0%, 0%)', origin: '4% 96%' },
];

/**
 * ===========================================================================
 * KIOSK VARIANT — "INGGI" (projector / hologram host)
 * ===========================================================================
 * Repo ini memuat DUA desain karakter berbeda. Keduanya sengaja, tapi hanya
 * satu yang terikat IMMUTABLE_RULES (§8).
 *
 *   1. ANGKASA  -> src/three/angkasaModel.js + src/three/materials.js
 *      Dipakai: halaman utama (viewer.js, authenticStage.js) + Studio.
 *      Status: SATU-SATUNYA yang boleh disebut "desain resmi". Semua
 *              IMMUTABLE_RULES §8 berlaku penuh (krem #F7EDE3, chestnut
 *              #884519, hoodie #84AE2B, celana khaki #BD9660, dst).
 *
 *   2. INGGI    -> src/projector/inggi3d.js
 *      Dipakai: kiosk/proyektor (projector/index.html via projectorApp.js).
 *      Status: VARIAN HOLOGRAM NON-KANON. Bukan karakter Angkasa, tapi
 *              maskot projected-hologram untuk display ruang. Paletnya
 *              biru/hijau/oranye karena harus menyala di atas proyeksi, dan
 *              ia membawa materialize beam + scanline + FFT orb yang hilang
 *              kalau disamakan dengan Angkasa.
 *
 * Penyimpangan yang SELAJA diakui (bukan bug — jangan "diperbaiki" dengan
 * menyeragamkan palet ke Angkasa):
 *   - §8 #2 kepala krem   -> kepala biru #56B9E8
 *   - §8 #5 sayap chestnut-> lengan berbulu hijau #5FC058
 *   - §8 #8 hoodie hijau  -> overall oranye #F6922B
 *   - §8 #9 celana khaki  -> navy #254572
 *   - atribut di luar Character Bible: hati merah #DF423B, blush #F472B6
 *
 * Aturan baru yang mengikat: kalau layar kiosk butuh "Angkasa resmi", render
 * angkasaModel.js lewat displayMode — JANGAN edit palet INGGI.
 */
export const KIOSK_VARIANT_NOTE =
  'INGGI adalah varian hologram non-kanon untuk layar kiosk. IMMUTABLE_RULES §8 hanya mengikat desain ANGKASA (src/three/angkasaModel.js).';

/**
 * Satu-satunya sumber hex untuk karakter INGGI di src/projector/inggi3d.js.
 * Jangan tulis hex karakter langsung di file render.
 * (Warna aset dunia/latar — batu, daun, air, langit — sengaja tidak masuk sini;
 * itu properti scene, bukan identitas karakter.)
 */
export const INGGI_KIOSK_PALETTE = {
  // Bulu & tubuh
  head: 0x56b9e8,          // bulu kepala biru hologram
  headSheen: 0xbcecff,
  feather: 0x5fc058,       // bulu lengan/sayap
  featherSheen: 0xb8f5a8,
  featherDark: 0x439c3e,   // bulu terselubung (covert gelap)
  featherDarkSheen: 0x9be28e,
  bib: 0xfff8ef,           // dada krem + inner glow

  // Kostum
  cloth: 0xf6922b,         // overall oranye
  clothSheen: 0xffcfa0,
  clothDark: 0xe27d1c,     // kantong & cuff
  scarf: 0x254572,         // syal + celana navy
  scarfSheen: 0x648cc4,
  heart: 0xdf423b,         // emblem hati (atribut non-kanon)
  heartSheen: 0xff9b96,
  heartDark: 0xb92f29,     // ransel / pouch
  brass: 0xffd166,         // kancing kuningan overall
  metal: 0xe2e8f0,         // ritsing / gesper

  // Keratin & mulut
  beak: 0xf89b2d,          // paruh atas
  beakLower: 0xde7a18,     // paruh bawah
  claw: 0x6b4226,          // cakar
  mouthIn: 0x5c141c,       // rongga mulut
  tongue: 0xf46c7e,        // lidah
  lash: 0x121926,          // bulu mata / garis kelopak

  // FX hologram
  holo: 0x7dd3fc,
  holoDeep: 0x38bdf8,
  holoIndigo: 0x818cf8,
  accentYellow: 0xfde047,
  accentBlue: 0x60a5fa,
  holoSoft: 0xdbeafe,
  holoGround: 0x1e293b,
  blush: 0xf472b6,
  white: 0xffffff,
  // Hex kanon GDD (identik dengan karakter ANGKASA). Dipakai jalur FX/UI/hologram,
  // bukan material tubuh: head/feather/bib di atas sudah dituning untuk MeshPhysicalMaterial
  // dan bedanya tipis (maks ~8/255), jadi menukarnya mengubah warna upstream.
  skyBlue: 0x5cb8e4,
  leafGreen: 0x63b85b,
  cream: 0xfff7ec,
};
