// Which picture goes with a chapter. The scene comes from the chapter's own words (and a list of well-known chapters),
// so the same chapter always gets the same picture. The pictures themselves are drawn in components/ChapterIllustration.tsx.

export const SCENES = [
  'creation', 'garden', 'flood', 'mountain', 'sea', 'shepherd', 'desert', 'city', 'cross', 'tomb', 'manger', 'bread',
  'tablets', 'crown', 'battle', 'vine', 'dove', 'fire', 'harp', 'heart', 'letter', 'heaven', 'lamp', 'scroll',
] as const;
export type Scene = (typeof SCENES)[number];

export const SCENE_LABEL: Record<Scene, string> = {
  creation: 'Sun, stars and land', garden: 'A garden tree', flood: 'The ark and a rainbow', mountain: 'A mountain', sea: 'A boat on the sea',
  shepherd: 'A shepherd’s hills and sheep', desert: 'Desert dunes', city: 'City walls and a gate', cross: 'Three crosses on a hill', tomb: 'The empty tomb',
  manger: 'A star over a stable', bread: 'Bread, fish and a cup', tablets: 'Stone tablets', crown: 'A crown', battle: 'A shield and swords',
  vine: 'A vine and wheat', dove: 'A dove and water', fire: 'A flame', harp: 'A harp', heart: 'A heart', letter: 'A sealed letter',
  heaven: 'The gates of heaven', lamp: 'An oil lamp', scroll: 'An open scroll',
};

/** Words that point to a scene, with how much each counts. */
const WORDS: Record<Scene, [RegExp, number][]> = {
  creation: [[/\b(created|creation|firmament|expanse)\b/g, 3], [/\b(stars?|sun|moon|heavens)\b/g, 1]],
  garden: [[/\b(garden|eden|serpent|orchard)\b/g, 3], [/\b(tree|trees|fruit|fig)\b/g, 1]],
  flood: [[/\b(flood|ark|rainbow|noah)\b/g, 4]],
  mountain: [[/\b(mountain|mountains|mount|sinai|zion)\b/g, 3], [/\bhills?\b/g, 1]],
  sea: [[/\b(boat|boats|ship|ships|fishermen|nets?|galilee|waves|lake)\b/g, 3], [/\b(sea|fish|storm)\b/g, 2]],
  shepherd: [[/\b(shepherd|shepherds|sheep|flock|flocks|lamb|lambs|pasture)\b/g, 3]],
  desert: [[/\b(wilderness|desert|manna|dust|sand)\b/g, 3]],
  city: [[/\b(city|cities|walls?|gates?|towers?|jerusalem|babylon|nineveh|temple)\b/g, 2]],
  cross: [[/\b(cross|crucified|crucify|golgotha|calvary|scourged)\b/g, 4]],
  tomb: [[/\b(tomb|risen|resurrection|grave|graveclothes)\b/g, 3]],
  manger: [[/\b(manger|bethlehem|swaddling|magi|wise men|born)\b/g, 3]],
  bread: [[/\b(bread|loaves|supper|banquet|feast|wine|passover|meal)\b/g, 3]],
  tablets: [[/\b(commandments?|statutes?|ordinances?|tablets|decrees|covenant)\b/g, 3], [/\blaw\b/g, 2]],
  crown: [[/\b(king|kings|throne|kingdom|crown|reign|queen|royal)\b/g, 2]],
  battle: [[/\b(battle|war|sword|swords|army|armies|spear|slain|fight)\b/g, 3]],
  vine: [[/\b(vine|vines|vineyard|grapes|harvest|wheat|sow|sower|seed|branches|fields?)\b/g, 3]],
  dove: [[/\b(dove|doves|baptized|baptism|jordan|olive)\b/g, 4]],
  fire: [[/\b(fire|flame|flames|burning|burnt|altar|sacrifice|incense)\b/g, 2]],
  harp: [[/\b(sing|song|songs|harp|lyre|praise|praises|music|rejoice)\b/g, 2]],
  heart: [[/\b(love|loved|beloved|mercy|compassion|kindness)\b/g, 2]],
  letter: [[/\b(brothers|brethren|grace and peace|beloved|epistle|saints)\b/g, 2]],
  heaven: [[/\b(new heaven|new jerusalem|angels?|glory|robes|worship)\b/g, 2]],
  lamp: [[/\b(wisdom|wise|understanding|lamp|folly|fool|foolish|instruction|prudent)\b/g, 2]],
  scroll: [[/\b(prophet|prophets|vision|thus says|oracle|declares the lord)\b/g, 3]],
};

/** Famous chapters whose picture should be exact. */
const CHAPTERS: Record<string, Scene> = {
  'GEN.1': 'creation', 'GEN.2': 'garden', 'GEN.3': 'garden', 'GEN.6': 'flood', 'GEN.7': 'flood', 'GEN.8': 'flood', 'GEN.9': 'flood', 'GEN.11': 'city',
  'GEN.22': 'mountain', 'GEN.37': 'crown', 'GEN.41': 'crown', 'EXO.3': 'fire', 'EXO.12': 'bread', 'EXO.14': 'sea', 'EXO.16': 'desert', 'EXO.19': 'mountain', 'EXO.20': 'tablets',
  'JOS.6': 'city', 'JDG.7': 'battle', 'RUT.2': 'vine', '1SA.17': 'battle', '2SA.5': 'crown', '1KI.3': 'crown', '1KI.18': 'fire', '1KI.19': 'mountain', 'JOB.38': 'creation',
  'PSA.1': 'vine', 'PSA.19': 'creation', 'PSA.23': 'shepherd', 'PSA.121': 'mountain', 'PSA.139': 'heart', 'PRO.3': 'lamp', 'ECC.3': 'lamp', 'SNG.2': 'heart',
  'ISA.6': 'fire', 'ISA.9': 'manger', 'ISA.11': 'shepherd', 'ISA.40': 'desert', 'ISA.53': 'cross', 'JER.29': 'scroll', 'EZK.37': 'desert', 'DAN.3': 'fire', 'DAN.6': 'crown', 'JON.1': 'sea', 'JON.2': 'sea',
  'MAT.1': 'manger', 'MAT.2': 'manger', 'MAT.3': 'dove', 'MAT.5': 'mountain', 'MAT.6': 'lamp', 'MAT.7': 'mountain', 'MAT.13': 'vine', 'MAT.14': 'sea', 'MAT.26': 'bread', 'MAT.27': 'cross', 'MAT.28': 'tomb',
  'MRK.4': 'sea', 'MRK.6': 'bread', 'MRK.15': 'cross', 'MRK.16': 'tomb', 'LUK.1': 'manger', 'LUK.2': 'manger', 'LUK.10': 'heart', 'LUK.15': 'shepherd', 'LUK.22': 'bread', 'LUK.23': 'cross', 'LUK.24': 'tomb',
  'JHN.1': 'lamp', 'JHN.3': 'heart', 'JHN.6': 'bread', 'JHN.10': 'shepherd', 'JHN.15': 'vine', 'JHN.19': 'cross', 'JHN.20': 'tomb', 'JHN.21': 'sea',
  'ACT.1': 'heaven', 'ACT.2': 'fire', 'ACT.9': 'lamp', 'ACT.27': 'sea', 'ROM.8': 'heart', 'ROM.12': 'heart', '1CO.11': 'bread', '1CO.13': 'heart', '1CO.15': 'tomb', 'EPH.6': 'battle',
  'HEB.11': 'crown', 'JAS.3': 'lamp', '1JN.4': 'heart', 'REV.1': 'scroll', 'REV.4': 'crown', 'REV.19': 'battle', 'REV.21': 'heaven', 'REV.22': 'heaven',
};

/** What a book looks like when a chapter has no clear signal. */
const BOOK_SCENE: Record<string, Scene> = {
  GEN: 'creation', EXO: 'desert', LEV: 'fire', NUM: 'desert', DEU: 'tablets', JOS: 'battle', JDG: 'battle', RUT: 'vine', '1SA': 'shepherd', '2SA': 'crown',
  '1KI': 'crown', '2KI': 'fire', '1CH': 'crown', '2CH': 'city', EZR: 'city', NEH: 'city', EST: 'crown', JOB: 'lamp', PSA: 'harp', PRO: 'lamp', ECC: 'lamp',
  SNG: 'heart', ISA: 'scroll', JER: 'scroll', LAM: 'city', EZK: 'scroll', DAN: 'crown', HOS: 'heart', JOL: 'fire', AMO: 'scroll', OBA: 'battle', JON: 'sea',
  MIC: 'scroll', NAM: 'city', HAB: 'scroll', ZEP: 'fire', HAG: 'city', ZEC: 'scroll', MAL: 'scroll', MAT: 'mountain', MRK: 'sea', LUK: 'shepherd', JHN: 'heart',
  ACT: 'fire', ROM: 'letter', '1CO': 'letter', '2CO': 'letter', GAL: 'letter', EPH: 'letter', PHP: 'letter', COL: 'letter', '1TH': 'letter', '2TH': 'letter',
  '1TI': 'letter', '2TI': 'letter', TIT: 'letter', PHM: 'letter', HEB: 'crown', JAS: 'lamp', '1PE': 'letter', '2PE': 'letter', '1JN': 'heart', '2JN': 'letter',
  '3JN': 'letter', JUD: 'letter', REV: 'heaven',
};

/** At least this many points of keywords are needed before the text outvotes the book's usual picture. */
const MIN_SCORE = 6;

/** The picture for a chapter. `verses` is the chapter's text (any translation; with no English words it falls back to the book's picture). */
export function pickScene(book: string, chapter: number, verses?: string[]): Scene {
  const exact = CHAPTERS[`${book}.${chapter}`];
  if (exact) return exact;
  const fallback = BOOK_SCENE[book] ?? 'scroll';
  if (!verses?.length) return fallback;
  const text = verses.join(' ').toLowerCase();
  let best: Scene = fallback;
  let bestScore = 0;
  for (const scene of SCENES) {
    let score = 0;
    for (const [re, weight] of WORDS[scene]) score += (text.match(re)?.length ?? 0) * weight;
    if (scene === fallback) score += 3; // a small lean towards the book's own picture
    if (score > bestScore) {
      best = scene;
      bestScore = score;
    }
  }
  return bestScore >= MIN_SCORE ? best : fallback;
}
