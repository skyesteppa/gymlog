// Alle oefeningen die de app kent. Het schema (program.ts) verwijst naar deze id's.
// Beelden: free-exercise-db (publiek domein, The Unlicense), verkleind in public/ex/.
import { EXTRA_EXERCISES } from './exercises-extra'

export type Equip = 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'legpress' | 'bodyweight' | 'time' | 'assist'

/** Hoe een set ingevuld wordt: met gewicht, met assistentie, alleen reps of in seconden. */
export type Mode = 'weight' | 'assist' | 'reps' | 'time'

export type Muscle = 'borst' | 'rug' | 'schouders' | 'biceps' | 'triceps' | 'quads' | 'hamstrings' | 'billen' | 'kuiten' | 'buik'

export const MUSCLE_LABEL: Record<Muscle, string> = {
  borst: 'Borst',
  rug: 'Rug',
  schouders: 'Schouders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  quads: 'Quadriceps',
  hamstrings: 'Hamstrings',
  billen: 'Billen',
  kuiten: 'Kuiten',
  buik: 'Buik',
}
export const MUSCLE_ORDER: Muscle[] = ['borst', 'rug', 'schouders', 'biceps', 'triceps', 'quads', 'hamstrings', 'billen', 'kuiten', 'buik']

export interface Exercise {
  id: string
  name: string
  equip: Equip
  /** Korte techniektip */
  tip: string
  /** Waar je zeker op moet letten */
  cues: string[]
  /** Spieren: primair (telt als 1 set) en secundair (telt als ½ set) */
  primary: Muscle[]
  secondary?: Muscle[]
  /** Beeld in public/ex/<img>-0.webp en -1.webp */
  img?: string
  /** Beeld toont een gelijkaardige variant, niet exact deze oefening */
  imgApprox?: boolean
  /** Pull-up: kan assisted (assistentie in kg) of verzwaard. */
  canAssist?: boolean
}

const list: Exercise[] = [
  // ---------- Borst ----------
  {
    id: 'bench', name: 'Barbell bench press', equip: 'barbell', primary: ['borst'], secondary: ['triceps', 'schouders'], img: 'Barbell_Bench_Press_-_Medium_Grip',
    tip: 'Schouderbladen samen en omlaag, voeten stevig op de grond. Stang zakt naar de onderkant van je borst.',
    cues: ['Schouderbladen samen en omlaag, borst omhoog: zo blijven je schouders veilig.', 'Stang raakt de onderkant van je borst, ellebogen ongeveer 45° (niet wijd uit).', 'Billen blijven op de bank; een kleine boog in je rug is oké, geen extreme brug.', 'Werk met een spotter of safety bars bij zware sets.'],
  },
  {
    id: 'paused-bench', name: 'Paused bench press (1 s pauze)', equip: 'barbell', primary: ['borst'], secondary: ['triceps', 'schouders'], img: 'Barbell_Bench_Press_-_Medium_Grip', imgApprox: true,
    tip: 'Laat de stang gecontroleerd zakken, hou 1 tel stil op de borst zonder te ontspannen en druk dan krachtig omhoog.',
    cues: ['Echte pauze van 1 tel op je borst: niet laten stuiteren.', 'Blijf gespannen tijdens de pauze (schouderbladen vast, voeten duwen).', 'Rustig zakken, explosief omhoog.'],
  },
  {
    id: 'db-bench', name: 'Dumbbell bench press', equip: 'dumbbell', primary: ['borst'], secondary: ['triceps', 'schouders'], img: 'Dumbbell_Bench_Press',
    tip: 'Dumbbells boven de borst, zak tot een lichte stretch, polsen recht.',
    cues: ['Zak tot een stretch in je borst, niet dieper dan comfortabel voor je schouders.', 'Polsen recht boven de ellebogen.', 'Leg de dumbbells na de set op je knieën en ga rechtop zitten, niet opzij laten vallen.'],
  },
  {
    id: 'incline-db', name: 'Incline dumbbell press', equip: 'dumbbell', primary: ['borst'], secondary: ['schouders', 'triceps'], img: 'Incline_Dumbbell_Press',
    tip: 'Bank op ongeveer 30°. Zak gecontroleerd tot een stretch in de borst en druk omhoog en licht naar binnen.',
    cues: ['Bank op 30° (niet steiler: dan wordt het een schouderoefening).', 'Ellebogen licht onder de dumbbells, ongeveer 45° van je lichaam.', 'Gecontroleerd zakken tot een stretch, 2 tellen omlaag.'],
  },
  {
    id: 'cable-fly', name: 'Cable fly', equip: 'cable', primary: ['borst'], img: 'Cable_Crossover',
    tip: 'Lichte buiging in de ellebogen, beweeg in een boog en knijp de borst samen.',
    cues: ['Ellebogen licht gebogen en vast: de beweging komt uit je schouders.', 'Stap naar voor zodat je in de stretch nog spanning hebt.', 'Borst omhoog, schouders laag (niet naar je oren).'],
  },
  {
    id: 'pec-deck', name: 'Pec deck', equip: 'machine', primary: ['borst'], img: 'Butterfly',
    tip: 'Schouders laag, armen in een boog naar elkaar toe, rustig terug tot een stretch.',
    cues: ['Zitting zo hoog dat de handgrepen op borsthoogte zijn.', 'Rug tegen het kussen, schouders laag.', 'Laat de handgrepen niet tot ver achter je lichaam doorschieten.'],
  },

  // ---------- Schouders ----------
  {
    id: 'seated-db-press', name: 'Seated dumbbell press', equip: 'dumbbell', primary: ['schouders'], secondary: ['triceps'], img: 'Seated_Dumbbell_Press',
    tip: 'Rug tegen de leuning, ribben omlaag. Druk omhoog zonder je onderrug hol te trekken.',
    cues: ['Leuning bijna rechtop (75–85°), rug er stevig tegen.', 'Ribben omlaag, buik aanspannen: geen holle onderrug.', 'Dumbbells zakken tot ongeveer oorhoogte.'],
  },
  {
    id: 'machine-shoulder-press', name: 'Machine shoulder press', equip: 'machine', primary: ['schouders'], secondary: ['triceps'], img: 'Machine_Shoulder_Military_Press',
    tip: 'Zitting zo hoog dat de handgrepen op schouderhoogte starten. Rug tegen het kussen.',
    cues: ['Handgrepen starten op schouderhoogte.', 'Rug blijft tegen het kussen, niet wegduwen met je onderrug.', 'Niet volledig op slot bovenaan, rustig terug.'],
  },
  {
    id: 'db-lateral', name: 'Dumbbell lateral raise', equip: 'dumbbell', primary: ['schouders'], img: 'Side_Lateral_Raise',
    tip: 'Til opzij tot schouderhoogte, leid met je ellebogen, geen zwaai met je lichaam.',
    cues: ['Til tot schouderhoogte, niet hoger.', 'Leid met je ellebogen, pinken iets hoger dan duimen is niet nodig.', 'Geen zwaai: liever lichter en strikt.'],
  },
  {
    id: 'cable-lateral', name: 'Cable lateral raise', equip: 'cable', primary: ['schouders'], img: 'Cable_Seated_Lateral_Raise', imgApprox: true,
    tip: 'Kabel laag aan de andere kant, til opzij tot schouderhoogte. Constante spanning.',
    cues: ['Kabel laag, aan de andere kant van je lichaam.', 'Licht voorovergebogen of houd je vast aan het rek voor stabiliteit.', 'Rustig terug: de kabel geeft ook onderaan spanning.'],
  },
  {
    id: 'rev-db-fly', name: 'Reverse dumbbell fly', equip: 'dumbbell', primary: ['schouders'], secondary: ['rug'], img: 'Reverse_Flyes',
    tip: 'Borst op een schuine bank (spaart je onderrug), armen opzij in een boog.',
    cues: ['Doe het met je borst op een schuine bank: zo spaar je je onderrug.', 'Armen opzij in een boog, ellebogen licht gebogen.', 'Licht gewicht, knijp je achterste schouders.'],
  },
  {
    id: 'face-pull', name: 'Face pull', equip: 'cable', primary: ['schouders'], secondary: ['rug'], img: 'Face_Pull',
    tip: 'Touw op ooghoogte, trek naar je gezicht met de ellebogen hoog, duimen naar achter.',
    cues: ['Touw op ooghoogte of iets hoger.', 'Trek naar je gezicht en draai je duimen naar achter.', 'Niet achterover leunen.'],
  },
  {
    id: 'cable-rear-delt', name: 'Cable rear-delt fly', equip: 'cable', primary: ['schouders'], secondary: ['rug'], img: 'Cable_Rear_Delt_Fly',
    tip: 'Kabels gekruist op schouderhoogte, armen opzij en naar achter, schouders laag houden.',
    cues: ['Kabels op schouderhoogte, gekruist vastnemen.', 'Armen naar achter in een boog, schouders laag.', 'Niet trekken met je rug, alleen je achterste schouders.'],
  },
  {
    id: 'reverse-pec-deck', name: 'Reverse pec deck', equip: 'machine', primary: ['schouders'], secondary: ['rug'], img: 'Reverse_Machine_Flyes',
    tip: 'Borst tegen het kussen, armen in een boog naar achter.',
    cues: ['Borst tegen het kussen, handgrepen op schouderhoogte.', 'Armen bijna gestrekt in een boog naar achter.', 'Schouders laag, niet opschrugen.'],
  },

  // ---------- Triceps ----------
  {
    id: 'skullcrusher', name: 'EZ-bar skull crusher', equip: 'barbell', primary: ['triceps'], img: 'EZ-Bar_Skullcrusher',
    tip: 'Ellebogen wijzen naar het plafond en blijven stil. Laat de stang zakken naar je voorhoofd of net erachter.',
    cues: ['Bovenarmen stil, ellebogen niet naar buiten laten uitwaaieren.', 'Laat de stang zakken tot net achter je hoofd.', 'Pijn aan de ellebogen? Wissel naar pushdown.'],
  },
  {
    id: 'pushdown', name: 'Triceps pushdown', equip: 'cable', primary: ['triceps'], img: 'Triceps_Pushdown',
    tip: 'Ellebogen tegen je zij, strek volledig uit en kom rustig terug.',
    cues: ['Ellebogen tegen je zij, ze bewegen niet.', 'Volledig uitstrekken onderaan.', 'Niet over de stang hangen met je lichaamsgewicht.'],
  },
  {
    id: 'oh-cable-ext', name: 'Overhead cable triceps extension', equip: 'cable', primary: ['triceps'], img: 'Cable_Rope_Overhead_Triceps_Extension',
    tip: 'Ribben omlaag, ellebogen naar voor. Strek boven je hoofd voor een diepe stretch.',
    cues: ['Stap naar voor in een lichte spreidstand voor stabiliteit.', 'Ribben omlaag: geen holle rug.', 'Ellebogen wijzen naar voor en blijven op dezelfde plek.'],
  },
  {
    id: 'rope-pushdown', name: 'Rope triceps pushdown', equip: 'cable', primary: ['triceps'], img: 'Triceps_Pushdown_-_Rope_Attachment',
    tip: 'Ellebogen vast tegen je zij, trek het touw onderaan uit elkaar.',
    cues: ['Ellebogen tegen je zij.', 'Trek het touw onderaan uit elkaar.', 'Rustig terug tot je onderarmen horizontaal zijn.'],
  },
  {
    id: 'vbar-pushdown', name: 'V-bar pushdown', equip: 'cable', primary: ['triceps'], img: 'Triceps_Pushdown_-_V-Bar_Attachment',
    tip: 'Ellebogen tegen je zij, volledig uitstrekken, rustig terug.',
    cues: ['Ellebogen tegen je zij.', 'Volledig uitstrekken onderaan.', 'Romp licht voorover, maar stil.'],
  },

  // ---------- Rug ----------
  {
    id: 'pullup', name: 'Pull-up', equip: 'assist', canAssist: true, primary: ['rug'], secondary: ['biceps'], img: 'Pullups',
    tip: 'Start vanuit een volledige hang, schouders omlaag, trek je borst naar de stang.',
    cues: ['Start vanuit een volledige hang, trek eerst je schouders omlaag.', 'Trek je borst naar de stang, ellebogen naar je zij.', 'Gecontroleerd zakken, niet laten vallen of zwaaien.'],
  },
  {
    id: 'lat-pulldown', name: 'Lat pulldown', equip: 'cable', primary: ['rug'], secondary: ['biceps'], img: 'Wide-Grip_Lat_Pulldown',
    tip: 'Borst omhoog, trek de stang naar je bovenborst met de ellebogen omlaag.',
    cues: ['Knieën vast onder het kussen.', 'Trek naar je bovenborst, niet achter je nek.', 'Licht achteroverleunen mag, niet zwaaien.'],
  },
  {
    id: 'ng-pulldown', name: 'Neutral-grip lat pulldown', equip: 'cable', primary: ['rug'], secondary: ['biceps'], img: 'V-Bar_Pulldown',
    tip: 'Neutrale greep, trek naar je bovenborst, gecontroleerd omhoog tot een volle stretch.',
    cues: ['Neutrale greep (handpalmen naar elkaar) is vriendelijk voor je schouders.', 'Ellebogen naar je heupen trekken.', 'Laat bovenaan je armen volledig strekken voor de stretch.'],
  },
  {
    id: 'tbar-row', name: 'Chest-supported T-bar row', equip: 'barbell', primary: ['rug'], secondary: ['biceps'], img: 'Lying_T-Bar_Row',
    tip: 'Borst blijft tegen het kussen (spaart je onderrug). Trek je ellebogen naar achter.',
    cues: ['Borst blijft tegen het kussen: zo heeft je onderrug geen werk.', 'Trek je ellebogen naar achter, knijp je schouderbladen samen.', 'Laat onderaan je schouders naar voor komen voor de stretch.'],
  },
  {
    id: 'machine-row', name: 'Chest-supported machine row', equip: 'machine', primary: ['rug'], secondary: ['biceps'], img: 'Leverage_Iso_Row', imgApprox: true,
    tip: 'Borst tegen het kussen, trek de ellebogen naar achter, rustig terug tot een stretch.',
    cues: ['Borst tegen het kussen.', 'Ellebogen naar achter, schouders laag.', 'Rustig terug tot een volle stretch.'],
  },
  {
    id: 'cs-row', name: 'Chest-supported row', equip: 'dumbbell', primary: ['rug'], secondary: ['biceps'], img: 'Dumbbell_Incline_Row',
    tip: 'Buik op een schuine bank met dumbbells. Rug blijft ondersteund, trek naar je heupen.',
    cues: ['Bank op ongeveer 30°, borst en buik op het kussen.', 'Trek de dumbbells naar je heupen.', 'Kin licht ingetrokken, nek neutraal.'],
  },
  {
    id: 'sa-db-row', name: 'Supported single-arm dumbbell row', equip: 'dumbbell', primary: ['rug'], secondary: ['biceps'], img: 'One-Arm_Dumbbell_Row',
    tip: 'Hand en knie op de bank, rug neutraal. Trek de dumbbell naar je heup.',
    cues: ['Hand en knie op de bank: je rug is ondersteund en blijft recht.', 'Trek naar je heup, niet naar je schouder.', 'Romp niet meedraaien.'],
  },
  {
    id: 'sa-cable-row', name: 'Single-arm cable row', equip: 'cable', primary: ['rug'], secondary: ['biceps'], img: 'Seated_One-arm_Cable_Pulley_Rows',
    tip: 'Zit of sta stabiel, trek de handgreep naar je heup.',
    cues: ['Stabiele houding, romp stil.', 'Trek naar je heup.', 'Laat je schouder naar voor komen in de stretch.'],
  },
  {
    id: 'back-ext', name: 'Back extension (45°)', equip: 'machine', primary: ['billen'], secondary: ['hamstrings'], img: 'Hyperextensions_Back_Extensions',
    tip: 'Scharnier vanuit de heupen, rug neutraal. Niet overstrekken bovenaan.',
    cues: ['Kussen net onder je heupbeenderen.', 'Buig vanuit je heupen met een neutrale rug.', 'Stop in een rechte lijn: niet overstrekken bovenaan.', 'Gewicht is optioneel; eerst pijnvrij zonder.'],
  },

  // ---------- Biceps ----------
  {
    id: 'ez-curl', name: 'EZ-bar curl', equip: 'barbell', primary: ['biceps'], img: 'EZ-Bar_Curl',
    tip: 'Ellebogen stil langs je lichaam, niet zwaaien met je rug.',
    cues: ['Ellebogen stil langs je lichaam.', 'Niet zwaaien met je rug: dat belast je onderrug.', 'Rustig zakken tot bijna gestrekt.'],
  },
  {
    id: 'cable-curl', name: 'Cable curl', equip: 'cable', primary: ['biceps'], img: 'Standing_Biceps_Cable_Curl',
    tip: 'Ellebogen stil, volledig uitstrekken onderaan, knijp bovenaan.',
    cues: ['Ellebogen stil.', 'Volledig uitstrekken onderaan.', 'Knijp bovenaan 1 tel.'],
  },
  {
    id: 'hammer-curl', name: 'Hammer curl', equip: 'dumbbell', primary: ['biceps'], img: 'Hammer_Curls',
    tip: 'Neutrale greep (duim omhoog), ellebogen stil langs je lichaam.',
    cues: ['Duimen omhoog (neutrale greep).', 'Ellebogen stil.', 'Geen zwaai.'],
  },
  {
    id: 'preacher-curl', name: 'Preacher curl', equip: 'machine', primary: ['biceps'], img: 'Machine_Preacher_Curls',
    tip: 'Bovenarm plat op het kussen, zak tot bijna gestrekt, gecontroleerd.',
    cues: ['Oksels tegen de bovenkant van het kussen.', 'Zak gecontroleerd tot bijna gestrekt.', 'Onderaan niet laten vallen: daar is de elleboog kwetsbaar.'],
  },
  {
    id: 'incline-db-curl', name: 'Incline dumbbell curl', equip: 'dumbbell', primary: ['biceps'], img: 'Incline_Dumbbell_Curl',
    tip: 'Bank op 45–60°, armen hangen achter je lichaam voor een stretch.',
    cues: ['Bank op 45–60°, hoofd en rug tegen de bank.', 'Armen hangen recht omlaag, ellebogen stil.', 'Licht gewicht: de stretch maakt het zwaar.'],
  },
  {
    id: 'bayesian-curl', name: 'Bayesian cable curl', equip: 'cable', primary: ['biceps'], img: 'Standing_One-Arm_Cable_Curl', imgApprox: true,
    tip: 'Kabel achter je, stap naar voor en curl met je arm licht achter je lichaam.',
    cues: ['Kabel laag achter je, stap naar voor.', 'Arm blijft licht achter je lichaam: dat geeft de stretch.', 'Elleboog stil.'],
  },

  // ---------- Benen ----------
  {
    id: 'leg-press', name: 'Leg press', equip: 'legpress', primary: ['quads'], secondary: ['billen'], img: 'Leg_Press',
    tip: 'Onderrug blijft tegen het kussen: zak niet zo diep dat je bekken kantelt.',
    cues: ['Onderrug en billen blijven tegen het kussen: zak niet zo diep dat je bekken kantelt.', 'Knieën in lijn met je tenen, niet naar binnen.', 'Knieën niet op slot bovenaan.'],
  },
  {
    id: 'leg-press-high', name: 'Leg press (voeten hoog)', equip: 'legpress', primary: ['quads'], secondary: ['billen', 'hamstrings'], img: 'Leg_Press', imgApprox: true,
    tip: 'Voeten hoog op het platform: minder druk op je knieën, meer billen en hamstrings.',
    cues: ['Voeten hoog op het platform: je knieën komen minder ver naar voor.', 'Onderrug blijft tegen het kussen.', 'Duw door je hielen.'],
  },
  {
    id: 'hack-squat', name: 'Hack squat', equip: 'legpress', primary: ['quads'], secondary: ['billen'], img: 'Hack_Squat',
    tip: 'Rug tegen het kussen, gecontroleerd omlaag, knieën in lijn met je tenen.',
    cues: ['Rug en billen tegen het kussen.', 'Knieën in lijn met je tenen.', 'Diepte zo ver als pijnvrij; knie-pijn? Wissel naar leg press met voeten hoog.'],
  },
  {
    id: 'box-squat', name: 'Box squat', equip: 'barbell', primary: ['quads'], secondary: ['billen'], img: 'Box_Squat',
    tip: 'Ga gecontroleerd zitten op de box, rug neutraal, en sta krachtig op.',
    cues: ['Box op een hoogte die pijnvrij is voor je knieën.', 'Kort gecontroleerd zitten, niet ploffen.', 'Rug neutraal, borst omhoog.'],
  },
  {
    id: 'db-rdl', name: 'Dumbbell Romanian deadlift', equip: 'dumbbell', primary: ['hamstrings'], secondary: ['billen'], img: 'Stiff-Legged_Dumbbell_Deadlift', imgApprox: true,
    tip: 'Heupen naar achter, rug neutraal, dumbbells dicht langs je benen.',
    cues: ['Heupen naar achter, knieën licht gebogen.', 'Rug neutraal: stop zodra je rug wil afronden.', 'Dumbbells dicht langs je benen.', 'Onderrug-klachten? Wissel naar back extension.'],
  },
  {
    id: 'seated-leg-curl', name: 'Seated leg curl', equip: 'machine', primary: ['hamstrings'], img: 'Seated_Leg_Curl',
    tip: 'Knie in lijn met het draaipunt, heupen tegen de zitting.',
    cues: ['Knie in lijn met het draaipunt van de machine.', 'Kussen vast boven je knieën.', 'Gecontroleerd terug, niet laten wegschieten.'],
  },
  {
    id: 'lying-leg-curl', name: 'Lying leg curl', equip: 'machine', primary: ['hamstrings'], img: 'Lying_Leg_Curls',
    tip: 'Heupen plat op het kussen houden, niet hol trekken.',
    cues: ['Heupen plat op het kussen: niet hol trekken.', 'Kussen net boven je hielen.', 'Rustig terug.'],
  },
  {
    id: 'leg-ext', name: 'Leg extension', equip: 'machine', primary: ['quads'], img: 'Leg_Extensions',
    tip: 'Alleen als pijnvrij. Rustig tempo, korte pauze bovenaan.',
    cues: ['Alleen als pijnvrij voor je knieën.', 'Knie in lijn met het draaipunt.', 'Rustig tempo; pijn? Kleinere bewegingsuitslag of Spanish squat.'],
  },
  {
    id: 'leg-ext-1', name: 'Leg extension (1-been, rustig tempo)', equip: 'machine', primary: ['quads'], img: 'Leg_Extensions', imgApprox: true,
    tip: 'Eén been per keer, 3 tellen omlaag. Alleen als pijnvrij.',
    cues: ['Eén been per keer.', '3 tellen omlaag.', 'Stop bij pijn.'],
  },
  {
    id: 'spanish-squat', name: 'Spanish squat', equip: 'bodyweight', primary: ['quads'],
    tip: 'Band achter je knieën, leun achteruit en zak met een rechte romp. Vaak knievriendelijk.',
    cues: ['Zware band vast aan een rek, achter je knieën.', 'Leun achteruit in de band, scheenbenen verticaal.', 'Zak met een rechte romp; vaak pijnvrij bij knieklachten.'],
  },
  {
    id: 'hip-thrust', name: 'Barbell hip thrust', equip: 'barbell', primary: ['billen'], secondary: ['hamstrings'], img: 'Barbell_Hip_Thrust',
    tip: 'Kin naar je borst, ribben omlaag, duw door je hielen en knijp je billen bovenaan.',
    cues: ['Bovenrug op de bank, kin naar je borst.', 'Ribben omlaag: strek vanuit je heupen, niet vanuit je onderrug.', 'Scheenbenen verticaal bovenaan, duw door je hielen.'],
  },
  {
    id: 'machine-hip-thrust', name: 'Machine hip thrust', equip: 'machine', primary: ['billen'], secondary: ['hamstrings'], img: 'Barbell_Hip_Thrust', imgApprox: true,
    tip: 'Zelfde als de barbell-versie: kin naar je borst, billen knijpen, rug niet hol.',
    cues: ['Kin naar je borst.', 'Ribben omlaag, geen holle rug.', 'Knijp je billen 1 tel bovenaan.'],
  },
  {
    id: 'glute-bridge', name: 'Glute bridge', equip: 'barbell', primary: ['billen'], secondary: ['hamstrings'], img: 'Barbell_Glute_Bridge',
    tip: 'Rug op de grond, duw door je hielen en knijp je billen. Spaart je onderrug.',
    cues: ['Rug op de grond, voeten dicht bij je billen.', 'Duw door je hielen.', 'Knijp bovenaan, rug niet hol.'],
  },

  // ---------- Kuiten ----------
  {
    id: 'standing-calf', name: 'Standing calf raise', equip: 'machine', primary: ['kuiten'], img: 'Standing_Calf_Raises',
    tip: 'Volledige stretch onderaan, 1 tel pauze, dan helemaal op je tenen.',
    cues: ['Volledige stretch onderaan, 1 tel pauze.', 'Helemaal op je tenen.', 'Knieën licht gebogen, niet veren.'],
  },
  {
    id: 'lp-calf', name: 'Leg press calf raise', equip: 'legpress', primary: ['kuiten'], img: 'Calf_Press_On_The_Leg_Press_Machine',
    tip: 'Bal van je voet op de rand, knieën licht gebogen, volledige stretch onderaan.',
    cues: ['Bal van je voet op de rand van het platform.', 'Veiligheidshendels dicht laten als dat kan.', 'Volledige stretch onderaan.'],
  },
  {
    id: 'seated-calf', name: 'Seated calf raise', equip: 'machine', primary: ['kuiten'], img: 'Seated_Calf_Raise',
    tip: 'Volledige stretch onderaan, 1 tel pauze, rustig tempo.',
    cues: ['Kussen net boven je knieën.', 'Volledige stretch onderaan, 1 tel pauze.', 'Rustig tempo, niet veren.'],
  },

  // ---------- Buik ----------
  {
    id: 'cable-crunch', name: 'Cable crunch', equip: 'cable', primary: ['buik'], img: 'Cable_Crunch',
    tip: 'Rol je ruggengraat op, heupen blijven stil. Niet trekken met je armen.',
    cues: ['Heupen blijven stil, je rolt je ruggengraat op.', 'Handen naast je hoofd, niet trekken met je armen.', 'Onderrug-pijn? Wissel naar dead bug.'],
  },
  {
    id: 'dead-bug', name: 'Dead bug', equip: 'bodyweight', primary: ['buik'], img: 'Dead_Bug',
    tip: 'Onderrug plat tegen de grond. Strek langzaam arm en tegenovergesteld been.',
    cues: ['Onderrug plat tegen de grond: dat is de hele oefening.', 'Strek langzaam arm en tegenovergesteld been.', 'Adem uit terwijl je strekt.'],
  },
  {
    id: 'hanging-knee-raise', name: 'Hanging knee raise', equip: 'bodyweight', primary: ['buik'], img: 'Knee_Hip_Raise_On_Parallel_Bars', imgApprox: true,
    tip: 'Hang stil, trek je knieën op en kantel je bekken, geen zwaai.',
    cues: ['Hang stil, geen zwaai.', 'Trek je knieën op en kantel je bekken naar je borst.', 'Rustig omlaag.'],
  },
  {
    id: 'side-plank', name: 'Side plank', equip: 'time', primary: ['buik'], img: 'Side_Bridge',
    tip: 'Lichaam in één rechte lijn, heup omhoog, adem rustig door.',
    cues: ['Elleboog recht onder je schouder.', 'Lichaam in één rechte lijn, heup omhoog.', 'Adem rustig door.'],
  },
]

// Extra oefeningen (onderzoek december 2026) toevoegen aan de lijst
list.push(...EXTRA_EXERCISES)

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

/** Welk toestel of welke plek je nodig hebt (om te zien of het vrij is). */
export const STATION_LABEL: Record<Equip, string> = {
  barbell: 'stang / rek',
  dumbbell: 'dumbbells',
  cable: 'kabelstation',
  machine: 'machine',
  legpress: 'leg press / slede',
  bodyweight: 'mat of vrije plek',
  time: 'mat',
  assist: 'pull-up- of assist-machine',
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

/** Pad naar een beeld (frame 0 = begin, 1 = eind). */
export function exerciseImage(ex: Exercise, frame: 0 | 1): string | null {
  if (!ex.img) return null
  return `${import.meta.env.BASE_URL}ex/${ex.img}-${frame}.webp`
}

/** Welke oefeningen een gevoelige plek belasten (voor waarschuwingen na de check-in). */
export type Joint = 'knie' | 'onderrug' | 'schouder' | 'elleboog' | 'pols'
export const STRESS: Record<Joint, string[]> = {
  knie: ['leg-press', 'leg-press-high', 'hack-squat', 'box-squat', 'leg-ext', 'leg-ext-1', 'back-squat', 'front-squat', 'goblet-squat', 'smith-squat', 'bss', 'lunge', 'step-up'],
  onderrug: ['db-rdl', 'back-ext', 'box-squat', 'leg-press', 'hack-squat', 'cable-crunch', 'standing-calf', 'hip-thrust', 'deadlift', 'bb-rdl', 'bb-row', 'back-squat', 'front-squat', 'ohp', 'ab-wheel', 'smith-squat'],
  schouder: ['bench', 'paused-bench', 'db-bench', 'incline-db', 'seated-db-press', 'machine-shoulder-press', 'db-lateral', 'cable-lateral', 'cable-fly', 'pec-deck', 'pullup', 'lat-pulldown', 'oh-cable-ext', 'incline-bb', 'smith-incline', 'dips', 'dips-tri', 'ohp', 'arnold', 'db-fly', 'db-pullover', 'chinup', 'close-grip-bench', 'db-oh-ext'],
  elleboog: ['skullcrusher', 'oh-cable-ext', 'pushdown', 'rope-pushdown', 'vbar-pushdown', 'ez-curl', 'preacher-curl', 'cable-curl', 'incline-db-curl', 'bayesian-curl', 'pullup', 'chinup', 'close-grip-bench', 'dips-tri', 'db-oh-ext', 'spider-curl', 'reverse-curl'],
  pols: ['bench', 'paused-bench', 'ez-curl', 'skullcrusher', 'db-bench', 'front-squat', 'close-grip-bench', 'pushup', 'reverse-curl', 'incline-bb'],
}

export function stressedBy(exId: string): ('knie' | 'onderrug' | 'schouder' | 'elleboog' | 'pols')[] {
  return (Object.keys(STRESS) as (keyof typeof STRESS)[]).filter((k) => STRESS[k].includes(exId))
}

// ---------- Bewegingspatronen (voor slimme wissels en het schema op maat) ----------

export type Pattern =
  | 'h-press' // horizontaal drukken (bench, chest press, push-up)
  | 'v-press' // boven je hoofd drukken
  | 'fly' // borst-isolatie
  | 'lateral' // zijkant schouder
  | 'rear-delt' // achterkant schouder
  | 'h-pull' // roeien
  | 'v-pull' // pull-up / pulldown
  | 'lat-iso' // pullover / straight-arm
  | 'shrug'
  | 'tri' // triceps
  | 'bi' // biceps
  | 'squat' // knie-dominant, twee benen
  | 'lunge' // knie-dominant, één been
  | 'hinge' // heupscharnier (RDL, deadlift)
  | 'hip-ext' // hip thrust, bridge, kickback
  | 'abduction'
  | 'adduction'
  | 'knee-ext' // leg extension
  | 'knee-flex' // leg curl
  | 'calf'
  | 'core-flex' // crunch / beenheffen
  | 'core-stab' // plank, dead bug, pallof

export const PATTERN: Record<string, Pattern> = {
  bench: 'h-press', 'paused-bench': 'h-press', 'db-bench': 'h-press', 'incline-db': 'h-press', 'incline-bb': 'h-press', 'smith-incline': 'h-press',
  'machine-chest-press': 'h-press', dips: 'h-press', pushup: 'h-press', 'close-grip-bench': 'tri',
  'cable-fly': 'fly', 'pec-deck': 'fly', 'db-fly': 'fly', 'low-cable-fly': 'fly',
  'seated-db-press': 'v-press', 'machine-shoulder-press': 'v-press', ohp: 'v-press', arnold: 'v-press',
  'db-lateral': 'lateral', 'cable-lateral': 'lateral',
  'rev-db-fly': 'rear-delt', 'face-pull': 'rear-delt', 'cable-rear-delt': 'rear-delt', 'reverse-pec-deck': 'rear-delt', 'rear-delt-db': 'rear-delt',
  'tbar-row': 'h-pull', 'machine-row': 'h-pull', 'cs-row': 'h-pull', 'sa-db-row': 'h-pull', 'sa-cable-row': 'h-pull', 'bb-row': 'h-pull', 'seated-cable-row': 'h-pull', 'inverted-row': 'h-pull',
  pullup: 'v-pull', chinup: 'v-pull', 'lat-pulldown': 'v-pull', 'ng-pulldown': 'v-pull',
  'straight-arm-pd': 'lat-iso', 'db-pullover': 'lat-iso',
  shrug: 'shrug',
  skullcrusher: 'tri', pushdown: 'tri', 'oh-cable-ext': 'tri', 'rope-pushdown': 'tri', 'vbar-pushdown': 'tri', 'db-oh-ext': 'tri', 'dips-tri': 'tri',
  'ez-curl': 'bi', 'cable-curl': 'bi', 'hammer-curl': 'bi', 'preacher-curl': 'bi', 'incline-db-curl': 'bi', 'bayesian-curl': 'bi', 'db-curl': 'bi', 'spider-curl': 'bi',
  'concentration-curl': 'bi', 'reverse-curl': 'bi', 'cable-hammer': 'bi',
  'leg-press': 'squat', 'leg-press-high': 'squat', 'hack-squat': 'squat', 'box-squat': 'squat', 'back-squat': 'squat', 'front-squat': 'squat', 'goblet-squat': 'squat', 'smith-squat': 'squat',
  bss: 'lunge', lunge: 'lunge', 'step-up': 'lunge', 'spanish-squat': 'knee-ext',
  'db-rdl': 'hinge', 'bb-rdl': 'hinge', 'sl-rdl': 'hinge', deadlift: 'hinge', 'back-ext': 'hinge', 'pull-through': 'hinge',
  'hip-thrust': 'hip-ext', 'machine-hip-thrust': 'hip-ext', 'glute-bridge': 'hip-ext', 'glute-kickback': 'hip-ext',
  'hip-abduction': 'abduction', 'hip-adduction': 'adduction',
  'leg-ext': 'knee-ext', 'leg-ext-1': 'knee-ext',
  'seated-leg-curl': 'knee-flex', 'lying-leg-curl': 'knee-flex', nordic: 'knee-flex',
  'standing-calf': 'calf', 'lp-calf': 'calf', 'seated-calf': 'calf', 'smith-calf': 'calf',
  'cable-crunch': 'core-flex', 'hanging-knee-raise': 'core-flex', 'hanging-leg-raise': 'core-flex', 'reverse-crunch': 'core-flex',
  'dead-bug': 'core-stab', 'side-plank': 'core-stab', plank: 'core-stab', 'ab-wheel': 'core-stab', pallof: 'core-stab', woodchop: 'core-stab',
}

export function patternOf(exId: string): Pattern | undefined {
  return PATTERN[exId]
}

/** Korte naam van het materiaal, voor bij een wisselvoorstel */
export const GEAR_SHORT: Record<Equip, string> = {
  barbell: 'stang',
  dumbbell: 'dumbbells',
  cable: 'kabel',
  machine: 'machine',
  legpress: 'machine',
  bodyweight: 'eigen gewicht',
  time: 'eigen gewicht',
  assist: 'optrekstang of assist',
}

/** Volgorde van "beste vervanger" per beweging: hoe dichter bij elkaar, hoe beter de wissel. */
const SIMILAR: string[][] = [
  ['bench', 'paused-bench', 'db-bench', 'machine-chest-press', 'smith-incline', 'incline-db', 'incline-bb', 'pushup', 'dips'],
  ['incline-db', 'incline-bb', 'smith-incline', 'db-bench', 'machine-chest-press', 'bench', 'pushup', 'dips'],
  ['seated-db-press', 'machine-shoulder-press', 'arnold', 'ohp'],
  ['cable-fly', 'pec-deck', 'low-cable-fly', 'db-fly'],
  ['db-lateral', 'cable-lateral'],
  ['reverse-pec-deck', 'cable-rear-delt', 'face-pull', 'rev-db-fly', 'rear-delt-db'],
  ['cs-row', 'machine-row', 'tbar-row', 'seated-cable-row', 'sa-db-row', 'sa-cable-row', 'bb-row', 'inverted-row'],
  ['pullup', 'chinup', 'lat-pulldown', 'ng-pulldown'],
  ['lat-pulldown', 'ng-pulldown', 'pullup', 'chinup'],
  ['straight-arm-pd', 'db-pullover'],
  ['oh-cable-ext', 'db-oh-ext', 'skullcrusher', 'rope-pushdown', 'pushdown', 'vbar-pushdown', 'close-grip-bench', 'dips-tri'],
  ['rope-pushdown', 'pushdown', 'vbar-pushdown', 'oh-cable-ext', 'db-oh-ext', 'skullcrusher', 'dips-tri', 'close-grip-bench'],
  ['ez-curl', 'cable-curl', 'db-curl', 'preacher-curl', 'spider-curl', 'incline-db-curl', 'bayesian-curl', 'concentration-curl'],
  ['hammer-curl', 'cable-hammer', 'reverse-curl'],
  ['hack-squat', 'leg-press', 'leg-press-high', 'smith-squat', 'back-squat', 'box-squat', 'front-squat', 'goblet-squat'],
  ['back-squat', 'box-squat', 'front-squat', 'smith-squat', 'hack-squat', 'leg-press', 'goblet-squat'],
  ['bss', 'lunge', 'step-up'],
  ['db-rdl', 'bb-rdl', 'sl-rdl', 'deadlift', 'back-ext', 'pull-through'],
  ['hip-thrust', 'machine-hip-thrust', 'glute-bridge', 'glute-kickback'],
  ['seated-leg-curl', 'lying-leg-curl', 'nordic'],
  ['leg-ext', 'leg-ext-1', 'spanish-squat'],
  ['standing-calf', 'smith-calf', 'lp-calf', 'seated-calf'],
  ['cable-crunch', 'hanging-knee-raise', 'hanging-leg-raise', 'reverse-crunch'],
  ['dead-bug', 'pallof', 'plank', 'side-plank', 'ab-wheel', 'woodchop'],
]

function similarity(from: string, to: string): number {
  let best = 0
  for (const list of SIMILAR) {
    const i = list.indexOf(from)
    const j = list.indexOf(to)
    if (i !== 0 || j < 0) continue
    best = Math.max(best, 10 - j)
  }
  if (best) return best
  for (const list of SIMILAR) {
    const i = list.indexOf(from)
    const j = list.indexOf(to)
    if (i >= 0 && j >= 0) best = Math.max(best, 6 - Math.abs(i - j))
  }
  return best
}

export interface Alternative {
  id: string
  /** Waarom dit een goed alternatief is */
  reason: string
  /** Belast een gevoelige plek die de huidige oefening wél belast, niet */
  friendlier: ('knie' | 'onderrug' | 'schouder' | 'elleboog' | 'pols')[]
}

/**
 * Alternatieven voor één specifieke oefening: eerst dezelfde beweging (zelfde spier eerst),
 * dan dezelfde hoofdspier. Gewrichtsvriendelijkere opties krijgen voorrang als je pijn hebt.
 */
export function alternativesFor(exId: string, pains: string[] = []): Alternative[] {
  const ex = EXERCISES[exId]
  if (!ex) return []
  const pat = PATTERN[exId]
  const mine = stressedBy(exId)
  const make = (o: Exercise, reason: string): Alternative => ({
    id: o.id,
    reason,
    friendlier: mine.filter((j) => !stressedBy(o.id).includes(j)),
  })
  const samePattern = EXERCISE_LIST.filter((o) => o.id !== exId && pat && PATTERN[o.id] === pat).map((o) =>
    make(o, `zelfde beweging · ${GEAR_SHORT[o.equip]}`),
  )
  const sameMuscle = EXERCISE_LIST.filter((o) => o.id !== exId && PATTERN[o.id] !== pat && o.primary[0] === ex.primary[0]).map((o) => make(o, `zelfde spiergroep · ${GEAR_SHORT[o.equip]}`))
  const score = (a: Alternative) => {
    const o = EXERCISES[a.id]
    let s = similarity(exId, a.id)
    // Je eigen toestel met dezelfde beweging: altijd bij de eerste voorstellen
    if (customIds.includes(a.id) && PATTERN[a.id] === pat) s += 12
    if (o.primary[0] === ex.primary[0]) s += 2
    // Last van een gewricht? Dan eerst de oefeningen die die plek sparen
    if (pains.some((p) => a.friendlier.includes(p as Alternative['friendlier'][number]))) s += 20
    // Belast een pijnlijke plek nog steeds? Naar achteren
    if (pains.some((p) => stressedBy(a.id).includes(p as Alternative['friendlier'][number]))) s -= 5
    return -s
  }
  return [...samePattern.sort((a, b) => score(a) - score(b)), ...sameMuscle.sort((a, b) => score(a) - score(b))]
}

// ---------- Eigen oefeningen (bewaard in de instellingen) ----------

export interface CustomExercise extends Exercise {
  custom: true
  /** Beweging (overgenomen van "lijkt op"), voor wissels en schattingen */
  pattern?: Pattern
  /** Verborgen uit de lijsten (blijft bestaan voor je historiek) */
  archived?: boolean
}

let customIds: string[] = []
let customRef: unknown = undefined

/** Eigen oefeningen toevoegen aan de catalogus (opnieuw aanroepen bij elke wijziging). */
export function registerCustom(custom: CustomExercise[] | undefined) {
  if (custom === customRef) return
  customRef = custom
  for (const id of customIds) {
    delete EXERCISES[id]
    delete PATTERN[id]
  }
  for (let i = EXERCISE_LIST.length - 1; i >= 0; i--) if (customIds.includes(EXERCISE_LIST[i].id)) EXERCISE_LIST.splice(i, 1)
  customIds = (custom ?? []).map((c) => c.id)
  for (const c of custom ?? []) {
    EXERCISES[c.id] = c
    if (c.pattern) PATTERN[c.id] = c.pattern
    if (!c.archived) EXERCISE_LIST.push(c)
  }
  EXERCISE_LIST.sort((a, b) => a.name.localeCompare(b.name))
}

export function isCustom(id: string): boolean {
  return customIds.includes(id)
}
