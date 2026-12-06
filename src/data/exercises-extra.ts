// Extra oefeningen (december 2026). Gekozen op basis van onderzoek naar spiergroei: oefeningen die de spier
// in uitgerekte positie belasten, verdeeld over alle bewegingspatronen, met gewrichtsvriendelijke alternatieven.
// Beelden: free-exercise-db (publiek domein).
import type { Exercise } from './exercises'

export const EXTRA_EXERCISES: Exercise[] = [
  // ---------- Borst ----------
  {
    id: 'incline-bb', name: 'Incline barbell bench press', equip: 'barbell', primary: ['borst'], secondary: ['schouders', 'triceps'], img: 'Barbell_Incline_Bench_Press_-_Medium_Grip',
    tip: 'Bank op 30°, stang naar je bovenborst, schouderbladen samen.',
    cues: ['Bank op ongeveer 30°.', 'Stang zakt naar je bovenborst, ellebogen licht naar binnen.', 'Voeten stevig, billen op de bank.'],
  },
  {
    id: 'smith-incline', name: 'Smith machine incline press', equip: 'machine', primary: ['borst'], secondary: ['schouders', 'triceps'], img: 'Smith_Machine_Incline_Bench_Press',
    tip: 'Stabiel alternatief voor de incline press: je hoeft de stang niet te balanceren.',
    cues: ['Bank zo zetten dat de stang op je bovenborst landt.', 'Haken altijd in vóór je stopt.', 'Gecontroleerd zakken tot een stretch.'],
  },
  {
    id: 'machine-chest-press', name: 'Machine chest press', equip: 'machine', primary: ['borst'], secondary: ['triceps', 'schouders'], img: 'Leverage_Chest_Press',
    tip: 'Veilig zwaar drukken zonder spotter; handgrepen op borsthoogte.',
    cues: ['Handgrepen op middenborsthoogte.', 'Schouderbladen tegen het kussen.', 'Laat de handgrepen ver terugkomen voor de stretch.'],
  },
  {
    id: 'dips', name: 'Dips (borst)', equip: 'bodyweight', primary: ['borst'], secondary: ['triceps', 'schouders'], img: 'Dips_-_Chest_Version',
    tip: 'Licht voorover leunen, zakken tot je schouders net onder je ellebogen zijn.',
    cues: ['Leun licht voorover voor meer borst.', 'Niet dieper dan comfortabel voor je schouders.', 'Schouders laag, niet naar je oren.'],
  },
  {
    id: 'pushup', name: 'Push-up', equip: 'bodyweight', primary: ['borst'], secondary: ['triceps', 'schouders'], img: 'Pushups',
    tip: 'Lichaam in één lijn, borst tot net boven de grond.',
    cues: ['Lichaam als een plank: geen holle rug.', 'Handen iets breder dan je schouders.', 'Te makkelijk? Voeten hoger of een gewichtsvest.'],
  },
  {
    id: 'db-fly', name: 'Dumbbell fly', equip: 'dumbbell', primary: ['borst'], img: 'Dumbbell_Flyes',
    tip: 'Grote boog met licht gebogen armen, zak tot een diepe stretch.',
    cues: ['Ellebogen licht gebogen en vast.', 'Zak tot een stretch, niet verder dan pijnvrij.', 'Denk aan "de boom omarmen".'],
  },
  {
    id: 'low-cable-fly', name: 'Low-to-high cable fly', equip: 'cable', primary: ['borst'], secondary: ['schouders'], img: 'Low_Cable_Crossover',
    tip: 'Kabels laag, breng je handen omhoog en naar elkaar voor je bovenborst.',
    cues: ['Kabels op de laagste stand.', 'Beweeg schuin omhoog tot ooghoogte.', 'Borst omhoog, schouders laag.'],
  },

  // ---------- Schouders ----------
  {
    id: 'ohp', name: 'Overhead press (staand)', equip: 'barbell', primary: ['schouders'], secondary: ['triceps'], img: 'Standing_Military_Press',
    tip: 'Billen en buik aanspannen, stang in een rechte lijn boven je hoofd.',
    cues: ['Billen en buik hard aanspannen: geen holle onderrug.', 'Hoofd even naar achter, stang in een rechte lijn.', 'Onderrug-klachten? Kies de zittende dumbbell press.'],
  },
  {
    id: 'arnold', name: 'Arnold press', equip: 'dumbbell', primary: ['schouders'], secondary: ['triceps'], img: 'Arnold_Dumbbell_Press',
    tip: 'Start met handpalmen naar je toe en draai tijdens het drukken naar voor.',
    cues: ['Zittend met rugleuning.', 'Draai je handen tijdens het omhoog drukken.', 'Rustig omlaag, ellebogen voor je lichaam.'],
  },
  {
    id: 'rear-delt-db', name: 'Seated rear-delt raise', equip: 'dumbbell', primary: ['schouders'], secondary: ['rug'], img: 'Seated_Bent-Over_Rear_Delt_Raise',
    tip: 'Zittend voorovergebogen, armen opzij in een boog.',
    cues: ['Borst op je knieën, rug neutraal.', 'Armen opzij, pinken leiden.', 'Licht gewicht, gecontroleerd.'],
  },
  {
    id: 'shrug', name: 'Dumbbell shrug', equip: 'dumbbell', primary: ['rug'], img: 'Dumbbell_Shrug',
    tip: 'Schouders recht omhoog naar je oren, 1 tel vasthouden.',
    cues: ['Recht omhoog, niet rollen.', '1 tel pauze bovenaan.', 'Nek neutraal.'],
  },

  // ---------- Triceps ----------
  {
    id: 'db-oh-ext', name: 'Dumbbell overhead triceps extension', equip: 'dumbbell', primary: ['triceps'], img: 'Standing_Dumbbell_Triceps_Extension',
    tip: 'Boven je hoofd zakken voor een diepe stretch van de lange kop.',
    cues: ['Zittend met rugleuning spaart je onderrug.', 'Ellebogen wijzen naar voor/boven.', 'Zak diep, strek volledig.'],
  },
  {
    id: 'close-grip-bench', name: 'Close-grip bench press', equip: 'barbell', primary: ['triceps'], secondary: ['borst'], img: 'Close-Grip_Barbell_Bench_Press',
    tip: 'Handen op schouderbreedte, ellebogen dicht bij je lichaam.',
    cues: ['Handen op schouderbreedte, niet smaller.', 'Ellebogen langs je lichaam.', 'Polsen recht boven je ellebogen.'],
  },
  {
    id: 'dips-tri', name: 'Dips (triceps)', equip: 'bodyweight', primary: ['triceps'], secondary: ['borst'], img: 'Dips_-_Triceps_Version',
    tip: 'Rechtop blijven, ellebogen naar achter.',
    cues: ['Romp rechtop voor meer triceps.', 'Zak tot je ellebogen ongeveer 90° zijn.', 'Schouderpijn? Kies een pushdown.'],
  },

  // ---------- Rug ----------
  {
    id: 'chinup', name: 'Chin-up', equip: 'assist', canAssist: true, primary: ['rug'], secondary: ['biceps'], img: 'Chin-Up',
    tip: 'Handpalmen naar je toe; meer biceps dan een pull-up.',
    cues: ['Start in een volledige hang.', 'Borst naar de stang.', 'Gecontroleerd omlaag.'],
  },
  {
    id: 'bb-row', name: 'Barbell row', equip: 'barbell', primary: ['rug'], secondary: ['biceps'], img: 'Bent_Over_Barbell_Row',
    tip: 'Voorovergebogen met een neutrale rug, stang naar je navel.',
    cues: ['Rug neutraal, romp ongeveer 45°.', 'Trek naar je navel.', 'Onderrug-klachten? Kies een chest-supported row.'],
  },
  {
    id: 'seated-cable-row', name: 'Seated cable row', equip: 'cable', primary: ['rug'], secondary: ['biceps'], img: 'Seated_Cable_Rows',
    tip: 'Rechtop zitten, handgreep naar je buik, schouders laten meekomen in de stretch.',
    cues: ['Rechtop, niet achteroverleunen om te trekken.', 'Ellebogen naar achter.', 'Laat je schouders naar voor komen in de stretch.'],
  },
  {
    id: 'straight-arm-pd', name: 'Straight-arm pulldown', equip: 'cable', primary: ['rug'], img: 'Straight-Arm_Pulldown',
    tip: 'Armen bijna gestrekt, trek de stang in een boog naar je dijen.',
    cues: ['Armen bijna gestrekt.', 'Beweeg vanuit je schouders.', 'Ribben omlaag, geen holle rug.'],
  },
  {
    id: 'db-pullover', name: 'Dumbbell pullover', equip: 'dumbbell', primary: ['rug'], secondary: ['borst'], img: 'Bent-Arm_Dumbbell_Pullover',
    tip: 'Dumbbell achter je hoofd zakken voor een stretch in je lats.',
    cues: ['Ellebogen licht gebogen.', 'Zak tot een stretch, ribben omlaag.', 'Licht gewicht, rustig tempo.'],
  },
  {
    id: 'inverted-row', name: 'Inverted row', equip: 'bodyweight', primary: ['rug'], secondary: ['biceps'], img: 'Inverted_Row',
    tip: 'Lichaam in één lijn onder een stang, borst naar de stang.',
    cues: ['Lichaam in één lijn.', 'Borst naar de stang.', 'Moeilijker: voeten hoger.'],
  },
  {
    id: 'deadlift', name: 'Deadlift', equip: 'barbell', primary: ['hamstrings'], secondary: ['billen', 'rug'], img: 'Barbell_Deadlift',
    tip: 'Stang tegen je schenen, rug neutraal, duw de grond weg.',
    cues: ['Stang boven het midden van je voet.', 'Rug neutraal: stop als hij rond wordt.', 'Onderrug-klachten? Kies hip thrust of back extension.'],
  },

  // ---------- Biceps ----------
  {
    id: 'db-curl', name: 'Dumbbell curl', equip: 'dumbbell', primary: ['biceps'], img: 'Dumbbell_Bicep_Curl',
    tip: 'Draai je handpalm naar boven tijdens het omhoog komen.',
    cues: ['Ellebogen stil.', 'Draai je pols naar buiten bovenaan.', 'Volledig strekken onderaan.'],
  },
  {
    id: 'spider-curl', name: 'Spider curl', equip: 'barbell', primary: ['biceps'], img: 'Spider_Curl',
    tip: 'Borst op een schuine bank, armen hangen recht omlaag.',
    cues: ['Borst tegen de bank.', 'Armen recht omlaag, ellebogen stil.', 'Knijp bovenaan.'],
  },
  {
    id: 'concentration-curl', name: 'Concentration curl', equip: 'dumbbell', primary: ['biceps'], img: 'Concentration_Curls',
    tip: 'Elleboog tegen je binnendij, volledige beweging.',
    cues: ['Elleboog vast tegen je dij.', 'Volledig strekken.', 'Rustig omlaag.'],
  },
  {
    id: 'reverse-curl', name: 'Reverse curl', equip: 'barbell', primary: ['biceps'], img: 'Reverse_Barbell_Curl',
    tip: 'Bovenhandse greep: traint ook je onderarmen.',
    cues: ['Handpalmen naar beneden.', 'Ellebogen stil.', 'Licht gewicht.'],
  },
  {
    id: 'cable-hammer', name: 'Cable hammer curl (touw)', equip: 'cable', primary: ['biceps'], img: 'Cable_Hammer_Curls_-_Rope_Attachment',
    tip: 'Touw met duimen omhoog, constante spanning.',
    cues: ['Duimen omhoog.', 'Ellebogen stil.', 'Volledig strekken.'],
  },

  // ---------- Benen ----------
  {
    id: 'back-squat', name: 'Barbell back squat', equip: 'barbell', primary: ['quads'], secondary: ['billen'], img: 'Barbell_Squat',
    tip: 'Borst omhoog, knieën in lijn met je tenen, zo diep als je rug neutraal blijft.',
    cues: ['Stang op je bovenrug, buik aanspannen.', 'Knieën volgen je tenen.', 'Rug of knie gevoelig? Kies leg press of goblet squat.'],
  },
  {
    id: 'front-squat', name: 'Front squat', equip: 'barbell', primary: ['quads'], secondary: ['billen'], img: 'Front_Barbell_Squat',
    tip: 'Stang voor op je schouders, ellebogen hoog, rechte romp.',
    cues: ['Ellebogen hoog.', 'Romp rechtop: minder druk op je onderrug.', 'Diepte zo ver als pijnvrij.'],
  },
  {
    id: 'goblet-squat', name: 'Goblet squat', equip: 'dumbbell', primary: ['quads'], secondary: ['billen'], img: 'Goblet_Squat',
    tip: 'Dumbbell tegen je borst, zak tussen je knieën.',
    cues: ['Dumbbell tegen je borst.', 'Ellebogen tussen je knieën.', 'Goede leeroefening voor de squat.'],
  },
  {
    id: 'smith-squat', name: 'Smith machine squat', equip: 'machine', primary: ['quads'], secondary: ['billen'], img: 'Smith_Machine_Squat',
    tip: 'Voeten iets voor de stang, rechte romp.',
    cues: ['Voeten iets voor je lichaam.', 'Rug neutraal.', 'Haken altijd inhaken na de set.'],
  },
  {
    id: 'bss', name: 'Bulgarian split squat', equip: 'dumbbell', primary: ['quads'], secondary: ['billen'], img: 'Split_Squat_with_Dumbbells', imgApprox: true,
    tip: 'Achterste voet op een bank, zak recht naar beneden.',
    cues: ['Achterste voet op de bank, voorste voet ver genoeg naar voor.', 'Zak recht naar beneden.', 'Meer romp voorover = meer billen.'],
  },
  {
    id: 'lunge', name: 'Dumbbell lunge', equip: 'dumbbell', primary: ['quads'], secondary: ['billen'], img: 'Dumbbell_Lunges',
    tip: 'Grote stap, achterste knie bijna op de grond.',
    cues: ['Grote stap naar voor.', 'Voorste knie in lijn met je tenen.', 'Duw terug via je voorste hiel.'],
  },
  {
    id: 'step-up', name: 'Dumbbell step-up', equip: 'dumbbell', primary: ['quads'], secondary: ['billen'], img: 'Dumbbell_Step_Ups',
    tip: 'Hele voet op de bank, duw jezelf omhoog met het voorste been.',
    cues: ['Hele voet op de bank of box.', 'Niet afzetten met je achterste been.', 'Knievriendelijk bij een lage box.'],
  },
  {
    id: 'bb-rdl', name: 'Barbell Romanian deadlift', equip: 'barbell', primary: ['hamstrings'], secondary: ['billen'], img: 'Romanian_Deadlift',
    tip: 'Heupen naar achter, stang langs je benen, stop bij een stretch.',
    cues: ['Heupen naar achter, knieën licht gebogen.', 'Stang langs je benen.', 'Stop zodra je rug wil afronden.'],
  },
  {
    id: 'sl-rdl', name: 'Single-leg Romanian deadlift', equip: 'dumbbell', primary: ['hamstrings'], secondary: ['billen'], img: 'Kettlebell_One-Legged_Deadlift', imgApprox: true,
    tip: 'Op één been kantelen, achterste been in lijn met je romp.',
    cues: ['Licht gewicht, eerst balans.', 'Heup recht houden, niet openklappen.', 'Lichte onderrugbelasting.'],
  },
  {
    id: 'nordic', name: 'Nordic hamstring curl', equip: 'bodyweight', primary: ['hamstrings'], img: 'Natural_Glute_Ham_Raise', imgApprox: true,
    tip: 'Voeten vast, langzaam voorover laten zakken.',
    cues: ['Voeten stevig vast.', 'Zo traag mogelijk zakken.', 'Vang jezelf op met je handen.'],
  },
  {
    id: 'pull-through', name: 'Cable pull-through', equip: 'cable', primary: ['billen'], secondary: ['hamstrings'], img: 'Pull_Through',
    tip: 'Heupscharnier met een kabel tussen je benen; vriendelijk voor je onderrug.',
    cues: ['Heupen naar achter, rug neutraal.', 'Duw je heupen naar voor.', 'Knijp je billen bovenaan.'],
  },
  {
    id: 'hip-abduction', name: 'Hip abduction (machine)', equip: 'machine', primary: ['billen'], img: 'Thigh_Abductor',
    tip: 'Knieën naar buiten duwen tegen de kussens.',
    cues: ['Rug tegen de leuning of licht voorover.', 'Gecontroleerd terug.', 'Volle beweging.'],
  },
  {
    id: 'hip-adduction', name: 'Hip adduction (machine)', equip: 'machine', primary: ['quads'], img: 'Thigh_Adductor',
    tip: 'Benen naar elkaar toe duwen; traint je binnendijen.',
    cues: ['Start in een comfortabele stretch.', 'Gecontroleerd tempo.', 'Niet laten wegschieten.'],
  },
  {
    id: 'glute-kickback', name: 'Cable glute kickback', equip: 'cable', primary: ['billen'], img: 'Glute_Kickback', imgApprox: true,
    tip: 'Been naar achter duwen met de bil, romp stil.',
    cues: ['Romp stil, buik aangespannen.', 'Niet hol trekken.', 'Knijp 1 tel.'],
  },
  {
    id: 'smith-calf', name: 'Smith machine calf raise', equip: 'machine', primary: ['kuiten'], img: 'Smith_Machine_Calf_Raise',
    tip: 'Op een verhoging staan voor een diepe stretch.',
    cues: ['Bal van je voet op de rand.', 'Volledige stretch, 1 tel pauze.', 'Knieën gestrekt maar niet op slot.'],
  },

  // ---------- Buik ----------
  {
    id: 'plank', name: 'Plank', equip: 'time', primary: ['buik'], img: 'Plank',
    tip: 'Lichaam in één lijn, billen en buik aangespannen.',
    cues: ['Ellebogen onder je schouders.', 'Billen aanspannen: geen holle rug.', 'Adem rustig door.'],
  },
  {
    id: 'ab-wheel', name: 'Ab wheel rollout', equip: 'bodyweight', primary: ['buik'], img: 'Ab_Roller',
    tip: 'Rol uit zover je rug neutraal blijft.',
    cues: ['Start op je knieën.', 'Niet verder dan je rug recht kan blijven.', 'Onderrug-klachten? Kies dead bug.'],
  },
  {
    id: 'pallof', name: 'Pallof press', equip: 'cable', primary: ['buik'], img: 'Pallof_Press',
    tip: 'Kabel opzij, armen recht vooruit drukken zonder te draaien.',
    cues: ['Zijwaarts naast de kabel.', 'Duw je armen recht vooruit.', 'Weersta het draaien: rugvriendelijk.'],
  },
  {
    id: 'hanging-leg-raise', name: 'Hanging leg raise', equip: 'bodyweight', primary: ['buik'], img: 'Hanging_Leg_Raise',
    tip: 'Benen gestrekt omhoog, bekken kantelen.',
    cues: ['Geen zwaai.', 'Kantel je bekken bovenaan.', 'Te zwaar? Knieën gebogen.'],
  },
  {
    id: 'reverse-crunch', name: 'Reverse crunch', equip: 'bodyweight', primary: ['buik'], img: 'Reverse_Crunch',
    tip: 'Op je rug, knieën naar je borst en je bekken van de grond rollen.',
    cues: ['Rol je bekken op.', 'Rustig terug.', 'Onderrug blijft dicht bij de grond.'],
  },
  {
    id: 'woodchop', name: 'Cable woodchop', equip: 'cable', primary: ['buik'], img: 'Standing_Cable_Wood_Chop',
    tip: 'Diagonaal trekken vanuit je romp, armen bijna gestrekt.',
    cues: ['Draai vanuit je romp, niet alleen je armen.', 'Heupen mogen meedraaien.', 'Gecontroleerd terug.'],
  },
]
