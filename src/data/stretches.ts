// Stretchoefeningen voor thuis, de dag na een training.
// Eerlijk over wat het doet: stretchen maakt je soepeler en helpt je ontspannen, maar het haalt
// spierpijn nauwelijks weg (Cochrane-review, Herbert e.a. 2011). Rustig bewegen voelt wel prettiger.
// Beelden: free-exercise-db (publiek domein), verkleind in public/ex/.

import type { Muscle } from './exercises'

export type Area = 'quads' | 'heupbuigers' | 'hamstrings' | 'billen' | 'adductoren' | 'kuiten' | 'onderrug' | 'rug' | 'borst' | 'schouders' | 'triceps' | 'biceps' | 'nek' | 'zij'

export const AREA_LABEL: Record<Area, string> = {
  quads: 'voorkant bovenbeen',
  heupbuigers: 'heupbuigers',
  hamstrings: 'achterkant bovenbeen',
  billen: 'billen',
  adductoren: 'binnenkant bovenbeen',
  kuiten: 'kuiten',
  onderrug: 'onderrug',
  rug: 'rug',
  borst: 'borst',
  schouders: 'schouders',
  triceps: 'triceps',
  biceps: 'biceps',
  nek: 'nek',
  zij: 'zijkant romp',
}

export type Position = 'staand' | 'knielend' | 'zittend' | 'liggend'

export interface Stretch {
  id: string
  name: string
  img: string
  areas: Area[]
  pos: Position
  /** Seconden per keer (per kant als perSide) */
  sec: number
  perSide?: boolean
  /** Bewegend (herhalen) in plaats van aanhouden */
  dynamic?: boolean
  /** Waarvoor het dient */
  why: string
  /** Stappen */
  how: string[]
  /** Wat je moet voelen */
  feel: string
  /** Waar je op let / wanneer niet */
  careful: string
}

export const STRETCHES: Stretch[] = [
  {
    id: 'calf-wall',
    name: 'Kuitstretch tegen de muur',
    img: 'Calf_Stretch_Hands_Against_Wall',
    areas: ['kuiten'],
    pos: 'staand',
    sec: 30,
    perSide: true,
    why: 'Soepele kuiten en enkels helpen je dieper en stabieler te squatten en maken trappen en lopen na een beendag aangenamer.',
    how: ['Zet je handen tegen een muur.', 'Zet één been ver naar achter, hiel plat op de grond, tenen recht vooruit.', 'Buig je voorste knie en leun rustig naar de muur.'],
    feel: 'Een rek in de kuit van je achterste been.',
    careful: 'Je hiel blijft op de grond. Voel je het in je achillespees prikken, leun dan minder ver.',
  },
  {
    id: 'side-bend',
    name: 'Zijwaartse buiging',
    img: 'Standing_Lateral_Stretch',
    areas: ['zij', 'rug'],
    pos: 'staand',
    sec: 20,
    perSide: true,
    why: 'Maakt de zijkant van je romp en je brede rugspier losser, handig na buikwerk of zware rugdagen.',
    how: ['Sta rechtop, voeten op heupbreedte.', 'Breng één arm boven je hoofd.', 'Buig rustig opzij, weg van de opgeheven arm.'],
    feel: 'Een rek langs de zijkant van je romp, van heup tot oksel.',
    careful: 'Buig zuiver opzij, niet naar voren. Adem rustig door.',
  },
  {
    id: 'neck-side',
    name: 'Zijkant nek',
    img: 'Side_Neck_Stretch',
    areas: ['nek', 'schouders'],
    pos: 'staand',
    sec: 20,
    perSide: true,
    why: 'Na shrugs, roeien of zware deadlifts zitten je bovenste trapezius en nek vaak strak. Dit geeft ruimte.',
    how: ['Sta of zit rechtop, schouders laag.', 'Leg je hand op de zijkant van je hoofd.', 'Trek je oor zachtjes naar je schouder.'],
    feel: 'Een zachte rek in de zijkant van je nek en bovenkant schouder.',
    careful: 'Heel zacht trekken, nooit rukken. Tintelingen in je arm? Meteen stoppen.',
  },
  {
    id: 'chest-opener',
    name: 'Borstopener met handdoek',
    img: 'Chest_And_Front_Of_Shoulder_Stretch',
    areas: ['borst', 'schouders'],
    pos: 'staand',
    sec: 30,
    why: 'Na bankdrukken en push-ups trekken je borst en voorkant schouders je houding naar voren. Dit opent je borst weer.',
    how: ['Houd een handdoek of stok breed vast met gestrekte armen.', 'Breng hem boven je hoofd.', 'Beweeg hem rustig iets naar achter, tot je een rek voelt.'],
    feel: 'Een rek in je borst en de voorkant van je schouders.',
    careful: 'Niet forceren: hoe breder je grip, hoe makkelijker. Geen pijn in het schoudergewricht.',
  },
  {
    id: 'cross-body',
    name: 'Arm voor je borst',
    img: 'Shoulder_Stretch',
    areas: ['schouders', 'rug'],
    pos: 'staand',
    sec: 30,
    perSide: true,
    why: 'Rekt de achterkant van je schouder, die na roeien en face pulls vaak stijf is.',
    how: ['Breng één arm horizontaal voor je borst.', 'Trek hem met je andere hand bij je elleboog dichter tegen je aan.', 'Houd je schouder laag, weg van je oor.'],
    feel: 'Een rek achteraan je schouder en tussen je schouderbladen.',
    careful: 'Trek aan je bovenarm, niet aan je elleboog zelf.',
  },
  {
    id: 'overhead-triceps',
    name: 'Triceps boven je hoofd',
    img: 'Triceps_Stretch',
    areas: ['triceps', 'rug'],
    pos: 'staand',
    sec: 30,
    perSide: true,
    why: 'Na triceps- en drukoefeningen: rekt de achterkant van je bovenarm en een stuk van je brede rugspier.',
    how: ['Breng één arm omhoog en buig je elleboog, hand achter je nek.', 'Duw met je andere hand zacht tegen je elleboog.', 'Houd je romp rechtop, geen holle rug.'],
    feel: 'Een rek achteraan je bovenarm, tot in je oksel.',
    careful: 'Span je buik licht aan zodat je onderrug niet hol trekt.',
  },
  {
    id: 'biceps-back',
    name: 'Handen achter je rug',
    img: 'Standing_Biceps_Stretch',
    areas: ['biceps', 'borst', 'schouders'],
    pos: 'staand',
    sec: 30,
    why: 'Na curls en trekoefeningen: rekt je biceps en de voorkant van je schouders.',
    how: ['Vouw je handen achter je rug, armen gestrekt.', 'Duw je borst vooruit en je schouderbladen samen.', 'Til je handen rustig een beetje op.'],
    feel: 'Een rek in je biceps, borst en voorkant schouders.',
    careful: 'Niet voorover leunen. Lukt vouwen niet, hou dan een handdoek vast.',
  },
  {
    id: 'lat-wall',
    name: 'Rugstretch tegen de muur',
    img: 'One_Arm_Against_Wall',
    areas: ['rug', 'schouders'],
    pos: 'staand',
    sec: 30,
    perSide: true,
    why: 'Je brede rugspier (lats) werkt hard bij pull-ups en pulldowns. Losser maakt boven je hoofd drukken makkelijker.',
    how: ['Zet één hand hoog tegen de muur.', 'Stap iets achteruit en laat je heup naar achter zakken.', 'Draai je borst rustig weg van de muur.'],
    feel: 'Een rek langs je zij, van oksel tot onderrug.',
    careful: 'Je schouder mag niet pijnlijk knellen; zet je hand dan lager.',
  },
  {
    id: 'upper-back',
    name: 'Bovenrug rond maken',
    img: 'Upper_Back_Stretch',
    areas: ['rug', 'schouders'],
    pos: 'staand',
    sec: 30,
    why: 'Geeft ruimte tussen je schouderbladen na roei- en trekoefeningen.',
    how: ['Vouw je handen voor je, armen gestrekt.', 'Duw je handen naar voren en maak je bovenrug rond.', 'Laat je hoofd ontspannen tussen je armen zakken.'],
    feel: 'Een rek tussen je schouderbladen.',
    careful: 'Adem diep in naar je rug, dan rek je verder.',
  },
  {
    id: 'kneeling-hip-flexor',
    name: 'Knielende heupbuiger-stretch',
    img: 'Kneeling_Hip_Flexor',
    areas: ['heupbuigers', 'quads'],
    pos: 'knielend',
    sec: 30,
    perSide: true,
    why: 'Je heupbuigers worden kort door veel zitten en door squats en lunges. Losse heupbuigers ontlasten je onderrug.',
    how: ['Kniel op één knie (leg er iets zachts onder), andere voet voor je.', 'Span je bilspier van het achterste been aan en kantel je bekken onder je.', 'Schuif je heup rustig iets naar voren.'],
    feel: 'Een rek aan de voorkant van je heup, aan de kant van je achterste knie.',
    careful: 'Geen holle rug maken: de rek komt van het kantelen van je bekken, niet van ver naar voren hangen.',
  },
  {
    id: 'worlds-greatest',
    name: 'Lunge met draai',
    img: 'Worlds_Greatest_Stretch',
    areas: ['heupbuigers', 'hamstrings', 'billen', 'rug'],
    pos: 'knielend',
    sec: 40,
    perSide: true,
    dynamic: true,
    why: 'Eén beweging voor heupen, hamstrings en bovenrug tegelijk. Ideaal als je weinig tijd hebt.',
    how: ['Stap in een diepe lunge, handen naast je voorste voet.', 'Breng je elleboog naar je enkel, dan draai je die arm open naar het plafond.', 'Herhaal rustig 5 keer per kant.'],
    feel: 'Rek in je heup, binnenkant bovenbeen en een draai in je bovenrug.',
    careful: 'Rustig bewegen, niet veren. Achterste knie mag op de grond als dat prettiger is.',
  },
  {
    id: 'cat-cow',
    name: 'Kat-koe',
    img: 'Cat_Stretch',
    areas: ['onderrug', 'rug'],
    pos: 'knielend',
    sec: 40,
    dynamic: true,
    why: 'Zachte beweging voor je hele rug. Fijn na deadlifts, roeien of squats als je rug wat stijf aanvoelt.',
    how: ['Zit op handen en knieën.', 'Maak je rug rond en kijk naar je navel (kat).', 'Laat dan je buik zakken en kijk iets omhoog (koe). Wissel rustig, op het ritme van je adem.'],
    feel: 'Je rug beweegt wervel per wervel, zonder pijn.',
    careful: 'Kleine, rustige bewegingen. Bij pijn in je onderrug: kleiner bewegen.',
  },
  {
    id: 'childs-pose',
    name: 'Kindhouding',
    img: 'Childs_Pose',
    areas: ['onderrug', 'rug', 'schouders'],
    pos: 'knielend',
    sec: 45,
    why: 'Ontspant je rug, schouders en heupen. Een goede afsluiter: rustig ademen brengt je lichaam in herstelmodus.',
    how: ['Kniel en ga met je billen naar je hielen.', 'Strek je armen ver voor je uit en laat je voorhoofd op de grond zakken.', 'Adem langzaam in door je neus en uit door je mond.'],
    feel: 'Een zachte rek in je onderrug, rug en schouders.',
    careful: 'Gevoelige knieën? Leg een kussen tussen je billen en hielen.',
  },
  {
    id: 'side-quad',
    name: 'Bovenbeen op je zij',
    img: 'On_Your_Side_Quad_Stretch',
    areas: ['quads', 'heupbuigers'],
    pos: 'liggend',
    sec: 30,
    perSide: true,
    why: 'Na squats, leg press en lunges: rekt de voorkant van je bovenbeen zonder je knie te belasten.',
    how: ['Lig op je zij, hoofd op je arm.', 'Pak de enkel van je bovenste been en breng je hiel naar je bil.', 'Duw je heup iets naar voren.'],
    feel: 'Een rek aan de voorkant van je bovenbeen.',
    careful: 'Je knieën blijven dicht bij elkaar. Kan je je enkel niet pakken, gebruik dan een handdoek.',
  },
  {
    id: 'hamstring-lying',
    name: 'Liggende hamstring-stretch',
    img: 'Leg-Up_Hamstring_Stretch',
    areas: ['hamstrings', 'kuiten'],
    pos: 'liggend',
    sec: 30,
    perSide: true,
    why: 'Na RDL, deadlifts en leg curls. Liggend is je rug beschermd, zodat je enkel je hamstrings rekt.',
    how: ['Lig op je rug, één been gestrekt op de grond.', 'Til het andere been gestrekt op en hou het vast achter je dij (of met een handdoek rond je voet).', 'Trek het rustig naar je toe.'],
    feel: 'Een rek achteraan je bovenbeen, niet achter je knie.',
    careful: 'Voel je het vooral achter je knie, buig dan je knie een beetje.',
  },
  {
    id: 'figure-four',
    name: 'Figuur 4 (bilspier)',
    img: 'Ankle_On_The_Knee',
    areas: ['billen', 'onderrug'],
    pos: 'liggend',
    sec: 30,
    perSide: true,
    why: 'Na hip thrusts, squats en lunges: maakt je bilspieren en de buitenkant van je heup losser.',
    how: ['Lig op je rug met gebogen knieën.', 'Leg je enkel op je andere knie.', 'Trek dat andere been rustig naar je borst.'],
    feel: 'Een rek diep in je bil, aan de kant van je gekruiste been.',
    careful: 'Je onderrug blijft op de grond. Geen pijn aan de binnenkant van je knie.',
  },
  {
    id: 'groin-side',
    name: 'Binnenkant bovenbeen',
    img: 'Side_Lying_Groin_Stretch',
    areas: ['adductoren', 'hamstrings'],
    pos: 'liggend',
    sec: 30,
    perSide: true,
    why: 'Je adductoren werken mee bij elke squat en lunge. Losser maakt brede en diepe squats makkelijker.',
    how: ['Lig op je zij, onderste been gestrekt.', 'Til je bovenste been zo hoog als het comfortabel gaat.', 'Hou het vast bij je kuit of enkel en laat het rustig hangen.'],
    feel: 'Een rek aan de binnenkant van je bovenbeen.',
    careful: 'Niet doorduwen bij een stekend gevoel in je lies.',
  },
  {
    id: 'spinal-twist',
    name: 'Liggende draai',
    img: 'Knee_Across_The_Body',
    areas: ['onderrug', 'billen', 'zij'],
    pos: 'liggend',
    sec: 30,
    perSide: true,
    why: 'Een zachte draai voor je onderrug en heup. Rustgevend na een zware beendag.',
    how: ['Lig op je rug, armen uitgestrekt opzij.', 'Breng één knie over je lichaam naar de grond.', 'Kijk naar de andere kant en laat je schouders liggen.'],
    feel: 'Een rek in je onderrug, bil en zijkant romp.',
    careful: 'Niet forceren: je knie hoeft de grond niet te raken.',
  },
  {
    id: 'knees-chest',
    name: 'Knieën naar je borst',
    img: 'Hug_Knees_To_Chest',
    areas: ['onderrug', 'billen'],
    pos: 'liggend',
    sec: 30,
    why: 'Ontspant je onderrug na deadlifts, squats of veel staan. Fijn om mee af te sluiten.',
    how: ['Lig op je rug.', 'Trek beide knieën naar je borst en sla je armen eromheen.', 'Wieg eventueel zacht van links naar rechts.'],
    feel: 'Een zachte rek in je onderrug en billen.',
    careful: 'Hoofd en schouders blijven ontspannen op de grond.',
  },
]

export const STRETCH_BY_ID: Record<string, Stretch> = Object.fromEntries(STRETCHES.map((s) => [s.id, s]))

/** Welke stretchzones horen bij een getrainde spier. */
export const MUSCLE_AREAS: Record<Muscle, Area[]> = {
  borst: ['borst', 'schouders'],
  rug: ['rug', 'onderrug'],
  schouders: ['schouders', 'nek'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  quads: ['quads', 'heupbuigers'],
  hamstrings: ['hamstrings'],
  billen: ['billen', 'adductoren'],
  kuiten: ['kuiten'],
  buik: ['zij', 'onderrug'],
}

export function stretchImage(s: Stretch, frame: 0 | 1): string {
  return `${import.meta.env.BASE_URL}ex/${s.img}-${frame}.webp`
}

/** Duur van een stretch in seconden (beide kanten samen, plus wisseltijd). */
export function stretchSeconds(s: Stretch): number {
  return s.perSide ? s.sec * 2 + 5 : s.sec
}
