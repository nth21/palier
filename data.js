// kind: "poids" (kg + répétitions) ou "temps" (secondes). step : écart entre deux charges. each : par haltère.
const p = (name, muscle, lo, hi, rest, step, start, how, alt, extra = {}) =>
  ({ name, muscle, lo, hi, rest, step, start, how, alt, kind: 'poids', ...extra });
const t = (name, muscle, lo, hi, rest, how, alt, extra = {}) =>
  ({ name, muscle, lo, hi, rest, step: 5, start: 0, how, alt, kind: 'temps', ...extra });
const each = { each: true };

export const EX = {
  presse: p('Presse à cuisses', 'Cuisses', 8, 12, 120, 5, 40, ['Pieds largeur d’épaules, au milieu du plateau.', 'Descends lentement sans décoller le bas du dos du dossier.', 'Pousse avec tout le pied, sans verrouiller les genoux en haut.'], ['squatguide', 'goblet', 'legext']),
  goblet: p('Goblet squat', 'Cuisses', 8, 12, 120, 2, 8, ['Tiens l’haltère à la verticale contre la poitrine.', 'Descends entre tes jambes, buste droit et talons au sol.', 'Remonte en gardant les genoux dans l’axe des pieds.'], ['presse', 'squatguide', 'fentes']),
  squatguide: p('Squat à la Smith machine', 'Cuisses', 8, 12, 120, 5, 10, ['Barre sur le haut du dos, pieds légèrement en avant.', 'Descends jusqu’à avoir les cuisses proches de l’horizontale.', 'Règle les sécurités avant de commencer. Note seulement le poids des disques.'], ['presse', 'goblet']),
  legext: p('Leg extension', 'Cuisses', 10, 15, 90, 5, 15, ['Aligne tes genoux avec l’axe de la machine.', 'Tends les jambes sans à-coup.', 'Redescends en deux à trois secondes.'], ['presse', 'goblet']),
  fentes: p('Fentes avec haltères', 'Cuisses', 8, 12, 90, 2, 4, ['Un haltère dans chaque main, fais un grand pas.', 'Descends à la verticale, buste droit.', 'Compte les répétitions pour une seule jambe.'], ['goblet', 'presse'], each),
  dchalt: p('Développé couché haltères', 'Pectoraux', 8, 12, 120, 2, 8, ['Serre les omoplates contre le banc, pieds bien à plat.', 'Descends les haltères au niveau de la poitrine, coudes à environ 45°.', 'Pousse vers le haut sans décoller les épaules.'], ['devmachine', 'dcbarre', 'incline'], each),
  devmachine: p('Développé machine', 'Pectoraux', 8, 12, 120, 5, 20, ['Règle le siège : poignées à hauteur du milieu de la poitrine.', 'Garde les omoplates serrées contre le dossier.', 'Pousse, puis reviens lentement.'], ['dchalt', 'incline', 'dcbarre']),
  dcbarre: p('Développé couché barre', 'Pectoraux', 8, 12, 120, 2.5, 20, ['Mains un peu plus larges que les épaules.', 'Descends la barre au milieu de la poitrine en la contrôlant.', 'Demande une parade ou règle les sécurités. Compte la barre (souvent 20 kg).'], ['dchalt', 'devmachine']),
  incline: p('Développé incliné haltères', 'Pectoraux', 8, 12, 120, 2, 6, ['Banc incliné à environ 30°.', 'Descends les haltères vers le haut de la poitrine.', 'Pousse à la verticale, omoplates serrées.'], ['dchalt', 'devmachine'], each),
  tirage: p('Tirage vertical', 'Dos', 8, 12, 120, 5, 25, ['Cale tes cuisses, mains un peu plus larges que les épaules.', 'Amène la barre vers le haut de la poitrine en tirant les coudes vers le bas.', 'Remonte lentement, sans te balancer.'], ['tiragesupi', 'pullassist']),
  tiragesupi: p('Tirage vertical prise serrée', 'Dos', 8, 12, 120, 5, 25, ['Paumes vers toi, mains à largeur d’épaules.', 'Tire les coudes vers les côtes.', 'Contrôle la remontée jusqu’à avoir les bras presque tendus.'], ['tirage', 'pullassist']),
  pullassist: p('Pullover à la poulie', 'Dos', 10, 15, 90, 2.5, 10, ['Debout face à la poulie haute, bras presque tendus.', 'Amène la barre vers les cuisses avec le dos.', 'Garde les coudes fixes.'], ['tirage', 'tiragesupi']),
  rowing: p('Rowing à la poulie', 'Dos', 8, 12, 120, 5, 25, ['Assis, dos droit, genoux un peu fléchis.', 'Tire la poignée vers le nombril en serrant les omoplates.', 'Reviens lentement sans arrondir le dos.'], ['rowhalt', 'rowmachine']),
  rowhalt: p('Rowing haltère à un bras', 'Dos', 8, 12, 90, 2, 10, ['Un genou et une main sur le banc, dos plat.', 'Tire l’haltère vers la hanche.', 'Compte les répétitions pour un seul bras.'], ['rowing', 'rowmachine']),
  rowmachine: p('Rowing machine', 'Dos', 8, 12, 120, 5, 20, ['Poitrine contre l’appui.', 'Tire les coudes vers l’arrière en serrant les omoplates.', 'Reviens lentement.'], ['rowing', 'rowhalt']),
  legcurl: p('Leg curl', 'Arrière des cuisses', 10, 15, 90, 5, 15, ['Aligne tes genoux avec l’axe de la machine.', 'Ramène les talons vers les fesses sans décoller les hanches.', 'Reviens en deux à trois secondes.'], ['sdtr', 'hipthrust']),
  sdtr: p('Soulevé de terre roumain', 'Arrière des cuisses', 8, 12, 120, 2, 8, ['Un haltère dans chaque main, genoux légèrement fléchis.', 'Recule les fesses en gardant le dos plat, haltères le long des jambes.', 'Arrête-toi quand l’arrière des cuisses tire, puis remonte.'], ['legcurl', 'hipthrust'], each),
  hipthrust: p('Hip thrust machine', 'Fessiers', 8, 12, 120, 5, 20, ['Haut du dos contre l’appui, pieds à plat.', 'Monte les hanches jusqu’à aligner épaules, hanches et genoux.', 'Garde le menton rentré.'], ['sdtr', 'legcurl']),
  elevlat: p('Élévations latérales', 'Épaules', 12, 15, 60, 1, 3, ['Coudes légèrement fléchis.', 'Monte les bras sur les côtés jusqu’à hauteur d’épaules.', 'Redescends lentement. Léger et propre vaut mieux que lourd.'], ['elevpoulie', 'devepaules'], each),
  elevpoulie: p('Élévations latérales à la poulie', 'Épaules', 12, 15, 60, 1.25, 2.5, ['Poulie en bas, câble devant toi.', 'Monte le bras jusqu’à hauteur d’épaule.', 'Compte les répétitions pour un seul bras.'], ['elevlat', 'devepaules']),
  devepaules: p('Développé épaules machine', 'Épaules', 8, 12, 90, 5, 10, ['Poignées à hauteur des épaules, dos contre le dossier.', 'Pousse vers le haut sans cambrer.', 'Redescends lentement.'], ['elevlat', 'elevpoulie']),
  curl: p('Curl biceps', 'Biceps', 10, 15, 60, 1, 5, ['Coudes collés au corps.', 'Monte les haltères sans balancer le buste.', 'Redescends en deux à trois secondes.'], ['curlpoulie', 'marteau'], each),
  curlpoulie: p('Curl à la poulie', 'Biceps', 10, 15, 60, 2.5, 10, ['Poulie en bas, coudes fixes.', 'Monte la barre vers les épaules.', 'Garde la tension en redescendant.'], ['curl', 'marteau']),
  marteau: p('Curl marteau', 'Biceps', 10, 15, 60, 1, 5, ['Paumes face à face, coudes au corps.', 'Monte sans tourner les poignets.', 'Redescends lentement.'], ['curl', 'curlpoulie'], each),
  triceps: p('Extensions triceps poulie', 'Triceps', 10, 15, 60, 2.5, 10, ['Coudes collés au corps, buste légèrement penché.', 'Tends les bras vers le bas.', 'Remonte jusqu’à avoir les avant-bras à l’horizontale.'], ['tricepscorde', 'barrefront']),
  tricepscorde: p('Extensions triceps corde', 'Triceps', 10, 15, 60, 2.5, 7.5, ['Même mouvement avec la corde.', 'Écarte légèrement les mains en bas.', 'Garde les coudes immobiles.'], ['triceps', 'barrefront']),
  barrefront: p('Extensions triceps au-dessus de la tête', 'Triceps', 10, 15, 60, 2, 6, ['Assis, un seul haltère tenu à deux mains.', 'Descends-le derrière la tête, coudes vers l’avant.', 'Tends les bras sans cambrer.'], ['triceps', 'tricepscorde']),
  ecarte: p('Écarté à la machine', 'Pectoraux', 10, 15, 90, 5, 15, ['Dos contre le dossier, poignées à hauteur de poitrine.', 'Rapproche les bras devant toi, coudes légèrement fléchis.', 'Reviens lentement, sans laisser partir les épaules en arrière.'], ['ecartepoulie', 'devmachine']),
  ecartepoulie: p('Écarté à la poulie', 'Pectoraux', 10, 15, 90, 2.5, 5, ['Poulies à hauteur d’épaules, un pas en avant.', 'Ramène les mains devant la poitrine, coudes légèrement fléchis.', 'Reviens en contrôlant. Note la charge d’un seul côté.'], ['ecarte', 'devmachine']),
  facepull: p('Face pull à la poulie', 'Arrière des épaules', 12, 15, 60, 2.5, 7.5, ['Corde à hauteur du visage, bras tendus.', 'Tire vers le front en écartant les mains et les coudes.', 'Serre les omoplates, puis reviens lentement.'], ['oiseau', 'oiseaumachine']),
  oiseau: p('Oiseau avec haltères', 'Arrière des épaules', 12, 15, 60, 1, 3, ['Buste penché, dos plat.', 'Écarte les bras sur les côtés, coudes légèrement fléchis.', 'Redescends lentement, sans élan.'], ['facepull', 'oiseaumachine'], each),
  oiseaumachine: p('Oiseau à la machine', 'Arrière des épaules', 12, 15, 60, 5, 10, ['Poitrine contre le dossier, poignées à hauteur d’épaules.', 'Écarte les bras vers l’arrière.', 'Reviens en deux à trois secondes.'], ['facepull', 'oiseau']),
  mollets: p('Mollets debout à la machine', 'Mollets', 10, 15, 60, 5, 30, ['Avant du pied sur la marche, talons dans le vide.', 'Monte le plus haut possible et marque une seconde.', 'Descends lentement jusqu’à sentir l’étirement.'], ['molletspresse', 'molletsassis']),
  molletspresse: p('Mollets à la presse', 'Mollets', 10, 15, 60, 5, 40, ['Avant du pied en bas du plateau, jambes presque tendues.', 'Pousse avec la pointe des pieds.', 'Reviens lentement et garde les sécurités en place.'], ['mollets', 'molletsassis']),
  molletsassis: p('Mollets assis', 'Mollets', 10, 15, 60, 5, 15, ['Appui sur les cuisses, avant du pied sur la marche.', 'Monte les talons le plus haut possible.', 'Descends lentement.'], ['mollets', 'molletspresse']),
  planche: t('Gainage planche', 'Abdominaux', 30, 60, 60, ['Appui sur les avant-bras, coudes sous les épaules.', 'Serre les abdos et les fesses, corps aligné.', 'Arrête dès que le bas du dos se creuse.'], ['planchegenoux', 'planchecote']),
  planchegenoux: t('Planche sur les genoux', 'Abdominaux', 30, 60, 60, ['Comme la planche, avec les genoux au sol.', 'Garde une ligne droite des genoux aux épaules.', 'Respire normalement.'], ['planche', 'planchecote']),
  planchecote: t('Planche latérale', 'Abdominaux', 20, 45, 60, ['Appui sur un avant-bras, coude sous l’épaule.', 'Monte les hanches et garde le corps aligné.', 'Fais les deux côtés, note le temps d’un seul.'], ['planche', 'planchegenoux']),
};

export const PROGRAM = {
  push: { name: 'Push', about: 'Pectoraux, épaules, triceps', list: [['dchalt', 3], ['incline', 3], ['ecarte', 3], ['devepaules', 3], ['elevlat', 3], ['triceps', 3]] },
  pull: { name: 'Pull', about: 'Dos, arrière des épaules, biceps', list: [['tirage', 3], ['rowing', 3], ['pullassist', 3], ['facepull', 3], ['curl', 3], ['marteau', 2]] },
  leg: { name: 'Leg', about: 'Jambes, mollets, abdos', list: [['presse', 3], ['sdtr', 3], ['legext', 3], ['legcurl', 3], ['mollets', 3], ['planche', 3]] },
};

// Zones allumées sur la silhouette, et cadrage du gros plan pendant la séance.
const HAUT = '60 90 604 586', HAUT_DOS = '784 90 604 586', BAS_DOS = '834 640 504 490';
export const MUSCLES = {
  'Cuisses': { front: ['quadriceps'], view: 'front', box: '110 540 504 480' },
  'Pectoraux': { front: ['chest'], view: 'front', box: HAUT },
  'Dos': { back: ['upper-back', 'trapezius'], view: 'back', box: HAUT_DOS },
  'Arrière des cuisses': { back: ['hamstring', 'gluteal'], view: 'back', box: BAS_DOS },
  'Fessiers': { back: ['gluteal'], view: 'back', box: BAS_DOS },
  'Épaules': { front: ['deltoids'], back: ['deltoids'], view: 'front', box: HAUT },
  'Arrière des épaules': { back: ['deltoids'], view: 'back', box: HAUT_DOS },
  'Mollets': { back: ['calves'], view: 'back', box: '834 880 504 480' },
  'Biceps': { front: ['biceps'], view: 'front', box: '60 200 604 586' },
  'Triceps': { back: ['triceps'], view: 'back', box: '784 200 604 586' },
  'Abdominaux': { front: ['abs', 'obliques'], view: 'front', box: '110 300 504 490' },
};
