// Alle oefeningen die de app kent. Het schema (program.ts) verwijst naar deze id's.

export type Equip = 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'legpress' | 'bodyweight' | 'time' | 'assist'

/** Hoe een set ingevuld wordt: met gewicht, met assistentie, alleen reps of in seconden. */
export type Mode = 'weight' | 'assist' | 'reps' | 'time'

export interface Exercise {
  id: string
  name: string
  equip: Equip
  tip: string
  /** Pull-up: kan assisted (assistentie in kg) of verzwaard. */
  canAssist?: boolean
}

const list: Exercise[] = [
  // Borst
  { id: 'bench', name: 'Barbell bench press', equip: 'barbell', tip: 'Schouderbladen samen en omlaag, voeten stevig op de grond. Stang zakt naar de onderkant van je borst, ellebogen ongeveer 45°.' },
  { id: 'paused-bench', name: 'Paused bench press (1 s pauze)', equip: 'barbell', tip: 'Laat de stang gecontroleerd zakken, hou 1 tel stil op de borst zonder te ontspannen en druk dan krachtig omhoog.' },
  { id: 'db-bench', name: 'Dumbbell bench press', equip: 'dumbbell', tip: 'Dumbbells boven de borst, zak tot een lichte stretch, polsen recht. Spaart je schouders meer dan de stang.' },
  { id: 'incline-db', name: 'Incline dumbbell press', equip: 'dumbbell', tip: 'Bank op ongeveer 30°. Zak gecontroleerd tot een stretch in de borst en druk omhoog en licht naar binnen.' },
  { id: 'cable-fly', name: 'Cable fly', equip: 'cable', tip: 'Lichte buiging in de ellebogen, beweeg in een boog en knijp de borst samen. Rustig terug tot een stretch.' },
  { id: 'pec-deck', name: 'Pec deck', equip: 'machine', tip: 'Schouders laag, armen in een boog naar elkaar toe, rustig terug tot een stretch.' },

  // Schouders
  { id: 'seated-db-press', name: 'Seated dumbbell press', equip: 'dumbbell', tip: 'Rug tegen de leuning, ribben omlaag. Druk omhoog zonder je onderrug hol te trekken.' },
  { id: 'machine-shoulder-press', name: 'Machine shoulder press', equip: 'machine', tip: 'Zitting zo hoog dat de handgrepen op schouderhoogte starten. Rug tegen het kussen.' },
  { id: 'db-lateral', name: 'Dumbbell lateral raise', equip: 'dumbbell', tip: 'Til opzij tot schouderhoogte, leid met je ellebogen, geen zwaai met je lichaam.' },
  { id: 'cable-lateral', name: 'Cable lateral raise', equip: 'cable', tip: 'Kabel laag aan de andere kant, til opzij tot schouderhoogte. Constante spanning.' },
  { id: 'rev-db-fly', name: 'Reverse dumbbell fly', equip: 'dumbbell', tip: 'Borst op een schuine bank (spaart je onderrug), armen opzij in een boog, knijp je achterste schouders.' },
  { id: 'face-pull', name: 'Face pull', equip: 'cable', tip: 'Touw op ooghoogte, trek naar je gezicht met de ellebogen hoog, duimen naar achter.' },
  { id: 'cable-rear-delt', name: 'Cable rear-delt fly', equip: 'cable', tip: 'Kabels gekruist op schouderhoogte, armen opzij en naar achter, schouders laag houden.' },
  { id: 'reverse-pec-deck', name: 'Reverse pec deck', equip: 'machine', tip: 'Borst tegen het kussen, armen in een boog naar achter, knijp je achterste schouders.' },

  // Triceps
  { id: 'skullcrusher', name: 'EZ-bar skull crusher', equip: 'barbell', tip: 'Ellebogen wijzen naar het plafond en blijven stil. Laat de stang zakken naar je voorhoofd of net erachter.' },
  { id: 'pushdown', name: 'Triceps pushdown', equip: 'cable', tip: 'Ellebogen tegen je zij, strek volledig uit en kom rustig terug.' },
  { id: 'oh-cable-ext', name: 'Overhead cable triceps extension', equip: 'cable', tip: 'Ribben omlaag, ellebogen naar voor. Strek boven je hoofd voor een diepe stretch.' },
  { id: 'rope-pushdown', name: 'Rope triceps pushdown', equip: 'cable', tip: 'Ellebogen vast tegen je zij, trek het touw onderaan uit elkaar.' },
  { id: 'vbar-pushdown', name: 'V-bar pushdown', equip: 'cable', tip: 'Ellebogen tegen je zij, volledig uitstrekken, rustig terug.' },

  // Rug
  { id: 'pullup', name: 'Pull-up', equip: 'assist', canAssist: true, tip: 'Start vanuit een volledige hang, schouders omlaag, trek je borst naar de stang.' },
  { id: 'lat-pulldown', name: 'Lat pulldown', equip: 'cable', tip: 'Borst omhoog, trek de stang naar je bovenborst met de ellebogen omlaag.' },
  { id: 'ng-pulldown', name: 'Neutral-grip lat pulldown', equip: 'cable', tip: 'Neutrale greep, trek naar je bovenborst, gecontroleerd omhoog tot een volle stretch.' },
  { id: 'tbar-row', name: 'Chest-supported T-bar row', equip: 'barbell', tip: 'Borst blijft tegen het kussen (spaart je onderrug). Trek je ellebogen naar achter en knijp je schouderbladen samen.' },
  { id: 'machine-row', name: 'Chest-supported machine row', equip: 'machine', tip: 'Borst tegen het kussen, trek de ellebogen naar achter, rustig terug tot een stretch.' },
  { id: 'cs-row', name: 'Chest-supported row', equip: 'dumbbell', tip: 'Buik op een schuine bank met dumbbells (of machine). Rug blijft ondersteund, trek naar je heupen.' },
  { id: 'sa-db-row', name: 'Supported single-arm dumbbell row', equip: 'dumbbell', tip: 'Hand en knie op de bank, rug neutraal. Trek de dumbbell naar je heup.' },
  { id: 'sa-cable-row', name: 'Single-arm cable row', equip: 'cable', tip: 'Zit of sta stabiel, trek de handgreep naar je heup, laat je schouder naar voor komen in de stretch.' },
  { id: 'back-ext', name: 'Back extension (45°)', equip: 'machine', tip: 'Scharnier vanuit de heupen, rug neutraal. Niet overstrekken bovenaan. Gewicht is optioneel.' },

  // Biceps
  { id: 'ez-curl', name: 'EZ-bar curl', equip: 'barbell', tip: 'Ellebogen stil langs je lichaam, niet zwaaien met je rug.' },
  { id: 'cable-curl', name: 'Cable curl', equip: 'cable', tip: 'Ellebogen stil, volledig uitstrekken onderaan, knijp bovenaan.' },
  { id: 'hammer-curl', name: 'Hammer curl', equip: 'dumbbell', tip: 'Neutrale greep (duim omhoog), ellebogen stil langs je lichaam.' },
  { id: 'preacher-curl', name: 'Preacher curl', equip: 'machine', tip: 'Bovenarm plat op het kussen, zak tot bijna gestrekt, gecontroleerd.' },
  { id: 'incline-db-curl', name: 'Incline dumbbell curl', equip: 'dumbbell', tip: 'Bank op 45–60°, armen hangen achter je lichaam voor een stretch. Ellebogen stil.' },
  { id: 'bayesian-curl', name: 'Bayesian cable curl', equip: 'cable', tip: 'Kabel achter je, stap naar voor en curl met je arm licht achter je lichaam.' },

  // Benen
  { id: 'leg-press', name: 'Leg press', equip: 'legpress', tip: 'Onderrug blijft tegen het kussen: zak niet zo diep dat je bekken kantelt. Knieën in lijn met je tenen.' },
  { id: 'leg-press-high', name: 'Leg press (voeten hoog)', equip: 'legpress', tip: 'Voeten hoog op het platform: minder druk op je knieën, meer billen en hamstrings.' },
  { id: 'hack-squat', name: 'Hack squat', equip: 'legpress', tip: 'Rug tegen het kussen, gecontroleerd omlaag, knieën in lijn met je tenen. Diepte zo ver als pijnvrij.' },
  { id: 'box-squat', name: 'Box squat', equip: 'barbell', tip: 'Ga gecontroleerd zitten op de box, rug neutraal, en sta krachtig op. Beperkt de diepte voor je knieën.' },
  { id: 'db-rdl', name: 'Dumbbell Romanian deadlift', equip: 'dumbbell', tip: 'Heupen naar achter, rug neutraal, dumbbells dicht langs je benen. Stop als je rug wil afronden.' },
  { id: 'seated-leg-curl', name: 'Seated leg curl', equip: 'machine', tip: 'Knie in lijn met het draaipunt, heupen tegen de zitting, gecontroleerd terug.' },
  { id: 'lying-leg-curl', name: 'Lying leg curl', equip: 'machine', tip: 'Heupen plat op het kussen houden, niet hol trekken. Gecontroleerd terug.' },
  { id: 'leg-ext', name: 'Leg extension', equip: 'machine', tip: 'Alleen als pijnvrij. Rustig tempo, korte pauze bovenaan.' },
  { id: 'leg-ext-1', name: 'Leg extension (1-been, rustig tempo)', equip: 'machine', tip: 'Eén been per keer, 3 tellen omlaag. Alleen als pijnvrij.' },
  { id: 'spanish-squat', name: 'Spanish squat', equip: 'bodyweight', tip: 'Band achter je knieën, leun achteruit en zak met een rechte romp. Vaak knievriendelijk.' },
  { id: 'hip-thrust', name: 'Barbell hip thrust', equip: 'barbell', tip: 'Kin naar je borst, ribben omlaag, duw door je hielen en knijp je billen bovenaan. Niet hol trekken.' },
  { id: 'machine-hip-thrust', name: 'Machine hip thrust', equip: 'machine', tip: 'Zelfde als de barbell-versie: kin naar je borst, billen knijpen, rug niet hol.' },
  { id: 'glute-bridge', name: 'Glute bridge', equip: 'barbell', tip: 'Rug op de grond, duw door je hielen en knijp je billen. Spaart je onderrug.' },

  // Kuiten
  { id: 'standing-calf', name: 'Standing calf raise', equip: 'machine', tip: 'Volledige stretch onderaan, 1 tel pauze, dan helemaal op je tenen.' },
  { id: 'lp-calf', name: 'Leg press calf raise', equip: 'legpress', tip: 'Bal van je voet op de rand, knieën licht gebogen, volledige stretch onderaan.' },
  { id: 'seated-calf', name: 'Seated calf raise', equip: 'machine', tip: 'Volledige stretch onderaan, 1 tel pauze, rustig tempo.' },

  // Core
  { id: 'cable-crunch', name: 'Cable crunch', equip: 'cable', tip: 'Rol je ruggengraat op, heupen blijven stil. Niet trekken met je armen.' },
  { id: 'dead-bug', name: 'Dead bug', equip: 'bodyweight', tip: 'Onderrug plat tegen de grond. Strek langzaam arm en tegenovergesteld been.' },
  { id: 'hanging-knee-raise', name: 'Hanging knee raise', equip: 'bodyweight', tip: 'Hang stil, trek je knieën op en kantel je bekken, geen zwaai.' },
  { id: 'side-plank', name: 'Side plank', equip: 'time', tip: 'Lichaam in één rechte lijn, heup omhoog, adem rustig door.' },
]

export const EXERCISES: Record<string, Exercise> = Object.fromEntries(list.map((e) => [e.id, e]))
export const EXERCISE_LIST = [...list].sort((a, b) => a.name.localeCompare(b.name))

export function exerciseName(id: string): string {
  return EXERCISES[id]?.name ?? id
}

/** Standaard stapgrootte per soort toestel (in kg). Per oefening aanpasbaar in Instellingen. */
export const DEFAULT_INCREMENT: Record<Equip, number> = {
  barbell: 2.5,
  dumbbell: 2,
  cable: 2.5,
  machine: 2.5,
  legpress: 5,
  bodyweight: 0,
  time: 0,
  assist: 5,
}

export const EQUIP_LABEL: Record<Equip, string> = {
  barbell: 'barbell (totaal)',
  dumbbell: 'per dumbbell',
  cable: 'kabel',
  machine: 'machine',
  legpress: 'leg press',
  bodyweight: 'lichaamsgewicht',
  time: 'tijd',
  assist: 'assistentie',
}

/** De invulmodus voor een oefening. Pull-up hangt af van assisted/verzwaard. */
export function modeOf(exId: string, assist?: boolean): Mode {
  const ex = EXERCISES[exId]
  if (!ex) return 'weight'
  if (ex.canAssist) return assist ? 'assist' : 'weight'
  if (ex.equip === 'time') return 'time'
  if (ex.equip === 'bodyweight') return 'reps'
  return 'weight'
}
