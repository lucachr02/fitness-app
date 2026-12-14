// Eingebaute Übungsdatenbank

export const MUSCLES = [
  'Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Quadrizeps',
  'Beinbeuger', 'Gesäß', 'Waden', 'Bauch', 'Unterarme', 'Ganzkörper',
];

export const EQUIPMENT = ['Langhantel', 'Kurzhantel', 'SZ-Stange', 'Maschine', 'Kabelzug', 'Körpergewicht', 'Kettlebell', 'Sonstiges'];

// [id, Name, Muskel, Equipment]
const RAW = [
  ['bench', 'Bankdrücken', 'Brust', 'Langhantel'],
  ['incline-bench', 'Schrägbankdrücken', 'Brust', 'Langhantel'],
  ['db-bench', 'Kurzhantel-Bankdrücken', 'Brust', 'Kurzhantel'],
  ['db-incline', 'Kurzhantel-Schrägbankdrücken', 'Brust', 'Kurzhantel'],
  ['chest-press', 'Brustpresse', 'Brust', 'Maschine'],
  ['pec-deck', 'Butterfly', 'Brust', 'Maschine'],
  ['cable-fly', 'Kabel-Crossover', 'Brust', 'Kabelzug'],
  ['dips-chest', 'Dips (Brust)', 'Brust', 'Körpergewicht'],
  ['pushup', 'Liegestütze', 'Brust', 'Körpergewicht'],

  ['pullup', 'Klimmzüge', 'Rücken', 'Körpergewicht'],
  ['chinup', 'Klimmzüge Untergriff', 'Rücken', 'Körpergewicht'],
  ['lat-pulldown', 'Latzug', 'Rücken', 'Kabelzug'],
  ['bb-row', 'Langhantelrudern', 'Rücken', 'Langhantel'],
  ['db-row', 'Kurzhantelrudern einarmig', 'Rücken', 'Kurzhantel'],
  ['cable-row', 'Kabelrudern sitzend', 'Rücken', 'Kabelzug'],
  ['tbar-row', 'T-Bar-Rudern', 'Rücken', 'Langhantel'],
  ['machine-row', 'Rudern an der Maschine', 'Rücken', 'Maschine'],
  ['deadlift', 'Kreuzheben', 'Rücken', 'Langhantel'],
  ['hyperext', 'Hyperextensions', 'Rücken', 'Körpergewicht'],
  ['shrug', 'Shrugs', 'Rücken', 'Kurzhantel'],

  ['ohp', 'Schulterdrücken (Langhantel)', 'Schultern', 'Langhantel'],
  ['db-ohp', 'Kurzhantel-Schulterdrücken', 'Schultern', 'Kurzhantel'],
  ['arnold', 'Arnold Press', 'Schultern', 'Kurzhantel'],
  ['lateral-raise', 'Seitheben', 'Schultern', 'Kurzhantel'],
  ['cable-lateral', 'Seitheben am Kabel', 'Schultern', 'Kabelzug'],
  ['front-raise', 'Frontheben', 'Schultern', 'Kurzhantel'],
  ['rear-delt-fly', 'Reverse Butterfly', 'Schultern', 'Maschine'],
  ['face-pull', 'Face Pulls', 'Schultern', 'Kabelzug'],

  ['bb-curl', 'Langhantel-Curls', 'Bizeps', 'Langhantel'],
  ['db-curl', 'Kurzhantel-Curls', 'Bizeps', 'Kurzhantel'],
  ['hammer-curl', 'Hammer Curls', 'Bizeps', 'Kurzhantel'],
  ['ez-curl', 'SZ-Curls', 'Bizeps', 'SZ-Stange'],
  ['preacher-curl', 'Scott-Curls', 'Bizeps', 'SZ-Stange'],
  ['cable-curl', 'Kabel-Curls', 'Bizeps', 'Kabelzug'],
  ['conc-curl', 'Konzentrationscurls', 'Bizeps', 'Kurzhantel'],

  ['pushdown', 'Trizepsdrücken am Kabel', 'Trizeps', 'Kabelzug'],
  ['overhead-ext', 'Überkopf-Trizepsstrecken', 'Trizeps', 'Kabelzug'],
  ['skullcrusher', 'French Press (SZ)', 'Trizeps', 'SZ-Stange'],
  ['cgbp', 'Enges Bankdrücken', 'Trizeps', 'Langhantel'],
  ['dips-tri', 'Dips (Trizeps)', 'Trizeps', 'Körpergewicht'],
  ['kickback', 'Trizeps-Kickbacks', 'Trizeps', 'Kurzhantel'],

  ['squat', 'Kniebeugen', 'Quadrizeps', 'Langhantel'],
  ['front-squat', 'Frontkniebeugen', 'Quadrizeps', 'Langhantel'],
  ['leg-press', 'Beinpresse', 'Quadrizeps', 'Maschine'],
  ['hack-squat', 'Hackenschmidt-Kniebeugen', 'Quadrizeps', 'Maschine'],
  ['leg-ext', 'Beinstrecker', 'Quadrizeps', 'Maschine'],
  ['lunge', 'Ausfallschritte', 'Quadrizeps', 'Kurzhantel'],
  ['bss', 'Bulgarian Split Squats', 'Quadrizeps', 'Kurzhantel'],
  ['goblet', 'Goblet Squats', 'Quadrizeps', 'Kurzhantel'],

  ['rdl', 'Rumänisches Kreuzheben', 'Beinbeuger', 'Langhantel'],
  ['lying-curl', 'Beinbeuger liegend', 'Beinbeuger', 'Maschine'],
  ['seated-curl', 'Beinbeuger sitzend', 'Beinbeuger', 'Maschine'],
  ['nordic', 'Nordic Curls', 'Beinbeuger', 'Körpergewicht'],

  ['hip-thrust', 'Hip Thrusts', 'Gesäß', 'Langhantel'],
  ['glute-bridge', 'Glute Bridge', 'Gesäß', 'Körpergewicht'],
  ['abductor', 'Abduktoren-Maschine', 'Gesäß', 'Maschine'],
  ['cable-kickback', 'Kabel-Kickbacks (Gesäß)', 'Gesäß', 'Kabelzug'],

  ['calf-stand', 'Wadenheben stehend', 'Waden', 'Maschine'],
  ['calf-seated', 'Wadenheben sitzend', 'Waden', 'Maschine'],

  ['crunch', 'Crunches', 'Bauch', 'Körpergewicht'],
  ['cable-crunch', 'Kabel-Crunches', 'Bauch', 'Kabelzug'],
  ['hanging-leg', 'Beinheben hängend', 'Bauch', 'Körpergewicht'],
  ['ab-wheel', 'Ab Wheel', 'Bauch', 'Sonstiges'],
  ['russian-twist', 'Russian Twists', 'Bauch', 'Körpergewicht'],

  ['wrist-curl', 'Handgelenk-Curls', 'Unterarme', 'Kurzhantel'],
  ['farmer', 'Farmer’s Walk', 'Unterarme', 'Kurzhantel'],

  ['kb-swing', 'Kettlebell Swings', 'Ganzkörper', 'Kettlebell'],
  ['power-clean', 'Power Clean', 'Ganzkörper', 'Langhantel'],
  ['thruster', 'Thrusters', 'Ganzkörper', 'Langhantel'],
  ['burpee', 'Burpees', 'Ganzkörper', 'Körpergewicht'],
];

export const BUILTIN = RAW.map(([id, name, muscle, equipment]) => ({ id, name, muscle, equipment }));
export const BUILTIN_MAP = new Map(BUILTIN.map((e) => [e.id, e]));
