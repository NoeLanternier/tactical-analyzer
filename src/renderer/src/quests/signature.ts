import { sig } from './build'
import type { Quest } from './types'

// Défis signature : un défi taillé pour un champion, autour de ce qui le rend unique. Les
// compétences ne sont pas visibles dans les données de la partie : chaque défi passe par une
// trace mesurable (puissance de Veigar, PV de Cho'Gath, portée de Kog'Maw, dégâts bruts de Vayne,
// éliminations pendant que Karthus est mort…).

export const SIGNATURE: Quest[] = [
  // --- Tes champions --------------------------------------------------------------------------
  sig(
    'morde_realm',
    'Mordekaiser',
    3,
    ['Le Royaume des morts', 'The Realm of Death'],
    [
      'Ton ultime emmène une victime dans un duel sans témoin. Signe quatre éliminations en solo.',
      'Your ultimate drags a victim into a duel with no witnesses. Get four solo kills.'
    ],
    'solo>=4'
  ),
  sig(
    'morde_iron',
    'Mordekaiser',
    3,
    ['Seigneur de fer', 'Lord of iron'],
    [
      'Ton bouclier se nourrit des dégâts : 40 000 dégâts atténués et huit éliminations.',
      'Your shield feeds on damage: mitigate 40,000 damage and get eight kills.'
    ],
    'mitig>=40000 k>=8'
  ),
  sig(
    'ww_thirst',
    'Warwick',
    4,
    ['Soif de sang', 'Blood thirst'],
    [
      'Plus ils saignent, plus tu guéris : 30 000 soins et dix éliminations.',
      'The more they bleed, the more you heal: 30,000 healing and ten kills.'
    ],
    'heal>=30000 k>=10'
  ),
  sig(
    'ww_hunt',
    'Warwick',
    2,
    ['La traque', 'The hunt'],
    [
      'Tu sens les blessés de l’autre côté de la carte : 650 de vitesse de déplacement.',
      'You smell the wounded across the map: 650 move speed.'
    ],
    'pMS>=650'
  ),
  sig(
    'lillia_prance',
    'Lillia',
    3,
    ['La fée qui court', 'The running fawn'],
    [
      'Chaque fleur qui touche te fait galoper : 650 de vitesse et 15 assistances.',
      'Every bloom that lands makes you prance: 650 move speed and 15 assists.'
    ],
    'pMS>=650 a>=15'
  ),
  sig(
    'lillia_dream',
    'Lillia',
    3,
    ['Le grand sommeil', 'The long sleep'],
    [
      'Endors-les tous : participe à un ace et inflige 30 secondes de contrôle.',
      'Put them all to sleep: take part in an ace and deal 30 seconds of crowd control.'
    ],
    'ace>=1 cc>=30'
  ),
  sig(
    'amumu_hug',
    'Amumu',
    3,
    ['Câlin collectif', 'Group hug'],
    [
      'Ta malédiction les attrape tous : un ace et 15 assistances.',
      'Your curse catches them all: an ace and 15 assists.'
    ],
    'ace>=1 a>=15'
  ),
  sig(
    'amumu_friend',
    'Amumu',
    2,
    ['Un ami, enfin', 'A friend, at last'],
    [
      'Tu cherches juste un ami : 70 % de participation et la victoire.',
      'You just want a friend: 70% kill participation and a win.'
    ],
    'kp>=70 win'
  ),
  sig(
    'cho_grow',
    'Chogath',
    3,
    ['Le Festin', 'Feast'],
    [
      'Chaque victime dévorée te fait grandir : atteins 5 000 PV.',
      'Every victim devoured makes you bigger: reach 5,000 health.'
    ],
    'pHP>=5000'
  ),
  sig(
    'cho_titan',
    'Chogath',
    5,
    ['La Terreur du Néant', 'Terror of the Void'],
    ['Deviens gigantesque : 6 500 PV.', 'Become gigantic: 6,500 health.'],
    'pHP>=6500'
  ),
  sig(
    'cho_true',
    'Chogath',
    3,
    ['Bouchée finale', 'Final bite'],
    [
      'Ton ultime inflige des dégâts bruts : 3 000 dégâts bruts et une victoire.',
      'Your ultimate deals true damage: 3,000 true damage and a win.'
    ],
    'dmgT>=3000 win'
  ),
  sig(
    'rammus_ok',
    'Rammus',
    3,
    ['OK.', 'OK.'],
    [
      'Tu te roules en boule et tu fonces : 1 000 de vitesse de déplacement.',
      'Curl up and roll: 1,000 move speed.'
    ],
    'pMS>=1000'
  ),
  sig(
    'rammus_shell',
    'Rammus',
    3,
    ['Carapace', 'Shell'],
    [
      'Ta posture défensive double tes défenses : 500 d’armure.',
      'Your defensive stance doubles your defenses: 500 armor.'
    ],
    'pArm>=500'
  ),
  sig(
    'veigar_evil',
    'Veigar',
    3,
    ['Le Mal en personne', 'Evil incarnate'],
    [
      'Chaque coup te rend plus puissant : 800 de puissance.',
      'Every hit makes you stronger: 800 ability power.'
    ],
    'pAP>=800'
  ),
  sig(
    'veigar_ultimate',
    'Veigar',
    5,
    ['Le Mal ultime', 'Ultimate evil'],
    [
      'Une puissance infinie, ou presque : 1 500 de puissance.',
      'Infinite power, almost: 1,500 ability power.'
    ],
    'pAP>=1500'
  ),
  sig(
    'shyv_dragon',
    'Shyvana',
    3,
    ['Sang de dragon', 'Dragon blood'],
    [
      'Chaque dragon abattu renforce ta forme draconique : achève trois dragons.',
      'Every dragon slain strengthens your dragon form: secure three dragons.'
    ],
    'drag>=3'
  ),
  sig(
    'teemo_ghost',
    'Teemo',
    4,
    ['Capitaine, toujours en service', 'Captain, always on duty'],
    [
      'Tes champignons travaillent même quand tu es mort : une élimination pendant que tu es mort.',
      'Your mushrooms keep working when you are dead: a kill while dead.'
    ],
    'wd>=1'
  ),
  sig(
    'teemo_scout',
    'Teemo',
    3,
    ['Éclaireur prudent', 'Cautious scout'],
    ['20 000 dégâts magiques, au plus deux morts.', '20,000 magic damage, at most two deaths.'],
    'dmgM>=20000 d<=2'
  ),
  sig(
    'mundo_where',
    'DrMundo',
    3,
    ['Mundo va où il veut', 'Mundo goes where he pleases'],
    ['Aucun soin ne lui résiste : 25 000 soins.', 'No healing like it: 25,000 healing.'],
    'heal>=25000'
  ),
  sig(
    'mundo_big',
    'DrMundo',
    3,
    ['Mundo grandit', 'Mundo grows'],
    ['Atteins 5 500 PV.', 'Reach 5,500 health.'],
    'pHP>=5500'
  ),
  sig(
    'zyra_garden',
    'Zyra',
    4,
    ['Jardin posthume', 'Posthumous garden'],
    [
      'Tes plantes te vengent : une élimination pendant que tu es morte.',
      'Your plants avenge you: a kill while dead.'
    ],
    'wd>=1'
  ),
  sig(
    'zyra_roots',
    'Zyra',
    3,
    ['Racines', 'Roots'],
    [
      '40 secondes de contrôle et 25 000 dégâts magiques.',
      '40 seconds of crowd control and 25,000 magic damage.'
    ],
    'cc>=40 dmgM>=25000'
  ),
  sig(
    'viego_crown',
    'Viego',
    3,
    ['La couronne brisée', 'The broken crown'],
    [
      'Possède tes victimes et enchaîne : un triplé et dix éliminations.',
      'Possess your victims and chain: a triple kill and ten kills.'
    ],
    'multi>=3 k>=10'
  ),
  sig(
    'morg_binding',
    'Morgana',
    3,
    ['Entrave', 'Binding'],
    [
      'Chaque entrave peut décider d’un combat : 60 secondes de contrôle.',
      'Every bind can decide a fight: 60 seconds of crowd control.'
    ],
    'cc>=60'
  ),
  sig(
    'sej_fury',
    'Sejuani',
    3,
    ['Fureur du Nord', 'Fury of the North'],
    ['60 secondes de contrôle et 15 assistances.', '60 seconds of crowd control and 15 assists.'],
    'cc>=60 a>=15'
  ),
  sig(
    'malph_granite',
    'Malphite',
    3,
    ['Granite', 'Granite'],
    ['Ta peau devient roche : 400 d’armure.', 'Your skin turns to stone: 400 armor.'],
    'pArm>=400'
  ),
  sig(
    'malph_force',
    'Malphite',
    3,
    ['Force imparable', 'Unstoppable force'],
    ['Un seul impact, trois victimes : un triplé.', 'One impact, three victims: a triple kill.'],
    'multi>=3'
  ),
  sig(
    'zaahen_duel',
    'Zaahen',
    3,
    ['L’épreuve du duel', 'Trial by duel'],
    [
      'Prouve ta valeur seul contre tous : trois éliminations en solo et la victoire.',
      'Prove your worth alone: three solo kills and a win.'
    ],
    'solo>=3 win'
  ),
  // --- Top ------------------------------------------------------------------------------------
  sig(
    'aatrox',
    'Aatrox',
    3,
    ['Le Fléau des Darkin', 'The Darkin Blade'],
    ['Ton épée boit le sang : 20 000 soins.', 'Your blade drinks blood: 20,000 healing.'],
    'heal>=20000'
  ),
  sig(
    'camille',
    'Camille',
    3,
    ['Précision hextech', 'Hextech precision'],
    [
      'Tes coupes ignorent les armures : 12 000 dégâts bruts.',
      'Your cuts ignore armor: 12,000 true damage.'
    ],
    'dmgT>=12000'
  ),
  sig(
    'darius',
    'Darius',
    3,
    ['La Guillotine', 'The Guillotine'],
    [
      'Ton ultime se recharge à chaque exécution : un triplé et 8 000 dégâts bruts.',
      'Your ultimate resets on every execution: a triple kill and 8,000 true damage.'
    ],
    'multi>=3 dmgT>=8000'
  ),
  sig(
    'fiora',
    'Fiora',
    3,
    ['Grand défi', 'Grand challenge'],
    ['Frappe les points vitaux : 15 000 dégâts bruts.', 'Strike the vitals: 15,000 true damage.'],
    'dmgT>=15000'
  ),
  sig(
    'fiora_duel',
    'Fiora',
    4,
    ['Duelliste de Demacia', 'Demacian duelist'],
    ['Cinq éliminations en solo.', 'Five solo kills.'],
    'solo>=5'
  ),
  sig(
    'garen',
    'Garen',
    2,
    ['Justice de Demacia', 'Demacian Justice'],
    [
      'Ton ultime frappe en dégâts bruts : 5 000 dégâts bruts.',
      'Your ultimate deals true damage: 5,000 true damage.'
    ],
    'dmgT>=5000'
  ),
  sig(
    'gnar',
    'Gnar',
    3,
    ['GNAR !', 'GNAR!'],
    [
      'Méga transformation, méga combat : un triplé.',
      'Mega transformation, mega fight: a triple kill.'
    ],
    'multi>=3'
  ),
  sig(
    'gwen',
    'Gwen',
    3,
    ['Coupe parfaite', 'Perfect snip'],
    [
      'Le cœur des ciseaux frappe en dégâts bruts : 8 000 dégâts bruts.',
      'The center of the snip deals true damage: 8,000 true damage.'
    ],
    'dmgT>=8000'
  ),
  sig(
    'illaoi',
    'Illaoi',
    3,
    ['Épreuve de l’esprit', 'Test of spirit'],
    [
      'Trois éliminations en solo et 8 000 dégâts aux tours.',
      'Three solo kills and 8,000 damage to towers.'
    ],
    'solo>=3 towD>=8000'
  ),
  sig(
    'irelia',
    'Irelia',
    3,
    ['Danse des lames', 'Blade dance'],
    [
      'Chaque élimination recharge ta ruée : un triplé.',
      'Every kill resets your dash: a triple kill.'
    ],
    'multi>=3'
  ),
  sig(
    'jax',
    'Jax',
    3,
    ['Grand maître', 'Grandmaster'],
    [
      'Avec une lanterne pour arme : trois éliminations en solo et deux tours.',
      'With a lamppost for a weapon: three solo kills and two towers.'
    ],
    'solo>=3 tow>=2'
  ),
  sig(
    'jayce',
    'Jayce',
    3,
    ['Défenseur de demain', 'Defender of tomorrow'],
    [
      'Marteau et canon : 30 000 dégâts et deux tours.',
      'Hammer and cannon: 30,000 damage and two towers.'
    ],
    'dmg>=30000 tow>=2'
  ),
  sig(
    'kayle',
    'Kayle',
    3,
    ['Ascension', 'Ascension'],
    [
      'Ta puissance arrive tard, mais elle arrive : cinq éliminations après 30 minutes.',
      'Your power comes late, but it comes: five kills after 30 minutes.'
    ],
    'kLate>=5'
  ),
  sig(
    'kennen',
    'Kennen',
    3,
    ['Tempête', 'Storm'],
    ['Au cœur de la tempête : un triplé.', 'In the eye of the storm: a triple kill.'],
    'multi>=3'
  ),
  sig(
    'kled',
    'Kled',
    3,
    ['À L’ATTAAAAQUE !', 'CHAAAAARGE!'],
    [
      'La charge de Skaarl : 1 000 de vitesse de déplacement.',
      'Skaarl’s charge: 1,000 move speed.'
    ],
    'pMS>=1000'
  ),
  sig(
    'ksante',
    'KSante',
    3,
    ['Le roc de Nazumah', 'The pride of Nazumah'],
    ['70 000 dégâts atténués.', 'Mitigate 70,000 damage.'],
    'mitig>=70000'
  ),
  sig(
    'nasus',
    'Nasus',
    3,
    ['Gardien des sables', 'Curator of the sands'],
    [
      'Les tours tombent sous le bâton : 12 000 dégâts aux tours et 250 sbires et monstres.',
      'Towers fall to the staff: 12,000 damage to towers and 250 CS.'
    ],
    'towD>=12000 cs>=250'
  ),
  sig(
    'olaf',
    'Olaf',
    3,
    ['Berserker', 'Berserker'],
    [
      'Tes coups imprudents frappent en dégâts bruts : 10 000 dégâts bruts.',
      'Your reckless swings deal true damage: 10,000 true damage.'
    ],
    'dmgT>=10000'
  ),
  sig(
    'ornn',
    'Ornn',
    3,
    ['Forge de la montagne', 'The mountain forge'],
    ['300 d’armure et 150 de résistance magique.', '300 armor and 150 magic resist.'],
    'pArm>=300 pMR>=150'
  ),
  sig(
    'pantheon',
    'Pantheon',
    3,
    ['Grande Chute', 'Grand Starfall'],
    [
      'Tu tombes du ciel n’importe où : des éliminations sur les trois voies avant 14 minutes.',
      'You fall from the sky anywhere: takedowns in all three lanes before 14 minutes.'
    ],
    'lanes>=3'
  ),
  sig(
    'poppy',
    'Poppy',
    3,
    ['Gardienne du marteau', 'Keeper of the hammer'],
    [
      '40 secondes de contrôle et 30 000 dégâts atténués.',
      '40 seconds of crowd control and 30,000 damage mitigated.'
    ],
    'cc>=40 mitig>=30000'
  ),
  sig(
    'quinn',
    'Quinn',
    3,
    ['Les ailes de Demacia', 'Demacia’s wings'],
    [
      'Valor t’emporte partout : 700 de vitesse et trois voies.',
      'Valor carries you anywhere: 700 move speed and all three lanes.'
    ],
    'pMS>=700 lanes>=3'
  ),
  sig(
    'renekton',
    'Renekton',
    3,
    ['Le Boucher des sables', 'The Butcher of the Sands'],
    ['12 000 soins et deux éliminations en solo.', '12,000 healing and two solo kills.'],
    'heal>=12000 solo>=2'
  ),
  sig(
    'riven',
    'Riven',
    3,
    ['Lame de l’exil', 'Blade of the exile'],
    [
      'Ton ultime exécute les fuyards : un triplé.',
      'Your ultimate executes those who flee: a triple kill.'
    ],
    'multi>=3'
  ),
  sig(
    'rumble',
    'Rumble',
    3,
    ['L’Égaliseur', 'The Equalizer'],
    [
      'Un tapis de roquettes : un triplé et 30 000 dégâts magiques.',
      'A carpet of rockets: a triple kill and 30,000 magic damage.'
    ],
    'multi>=3 dmgM>=30000'
  ),
  sig(
    'sett',
    'Sett',
    3,
    ['Le Boss', 'The Boss'],
    [
      'Le centre de ton coup de tête frappe en dégâts bruts : 6 000 dégâts bruts.',
      'The center of your Haymaker deals true damage: 6,000 true damage.'
    ],
    'dmgT>=6000'
  ),
  sig(
    'shen',
    'Shen',
    3,
    ['Unis', 'Stand united'],
    [
      'Tu protèges tes alliés où qu’ils soient : 70 % de participation et trois voies.',
      'You protect allies wherever they are: 70% kill participation and all three lanes.'
    ],
    'kp>=70 lanes>=3'
  ),
  sig(
    'singed',
    'Singed',
    2,
    ['Traînée toxique', 'Toxic trail'],
    ['Cours, cours encore : 650 de vitesse de déplacement.', 'Run, keep running: 650 move speed.'],
    'pMS>=650'
  ),
  sig(
    'singed_dead',
    'Singed',
    4,
    ['Poison persistant', 'Lingering poison'],
    [
      'Ton poison tue même après toi : une élimination pendant que tu es mort.',
      'Your poison kills even after you: a kill while dead.'
    ],
    'wd>=1'
  ),
  sig(
    'sion',
    'Sion',
    3,
    ['Colosse mort-vivant', 'Undead juggernaut'],
    [
      'Chaque victime nourrit ton fourneau : 6 000 PV.',
      'Every victim feeds your furnace: 6,000 health.'
    ],
    'pHP>=6000'
  ),
  sig(
    'sion_glory',
    'Sion',
    4,
    ['Gloire dans la mort', 'Glory in death'],
    [
      'Ta carcasse continue le combat : une élimination pendant que tu es mort.',
      'Your corpse keeps fighting: a kill while dead.'
    ],
    'wd>=1'
  ),
  sig(
    'tahm',
    'TahmKench',
    3,
    ['Le roi des rivières', 'The river king'],
    [
      'Tout avaler, tout encaisser : 60 000 dégâts subis.',
      'Swallow everything, take everything: 60,000 damage taken.'
    ],
    'taken>=60000'
  ),
  sig(
    'trundle',
    'Trundle',
    3,
    ['Roi des trolls', 'Troll king'],
    ['Trois tours pour le dernier coup.', 'Last-hit three towers.'],
    'tow>=3'
  ),
  sig(
    'tryndamere',
    'Tryndamere',
    3,
    ['Rage indomptée', 'Undying rage'],
    [
      'Ta fureur fait tomber les critiques : un coup critique de 1 500 et huit éliminations.',
      'Your fury rains crits: a 1,500 critical strike and eight kills.'
    ],
    'crit>=1500 k>=8'
  ),
  sig(
    'urgot',
    'Urgot',
    3,
    ['Purge', 'Purge'],
    ['Huit éliminations et 40 000 dégâts subis.', 'Eight kills and 40,000 damage taken.'],
    'k>=8 taken>=40000'
  ),
  sig(
    'vlad',
    'Vladimir',
    3,
    ['Le Saigneur', 'The Crimson Reaper'],
    [
      'Ton sang est ta puissance : 3 500 PV et 20 000 soins.',
      'Your blood is your power: 3,500 health and 20,000 healing.'
    ],
    'pHP>=3500 heal>=20000'
  ),
  sig(
    'voli',
    'Volibear',
    3,
    ['Le tonnerre incarné', 'Thunder incarnate'],
    [
      'Ton saut éteint les tours : 6 000 dégâts aux tours et six éliminations.',
      'Your leap shuts down towers: 6,000 damage to towers and six kills.'
    ],
    'towD>=6000 k>=6'
  ),
  sig(
    'yorick',
    'Yorick',
    3,
    ['Berger des âmes', 'Shepherd of souls'],
    [
      'Ta dame et tes goules rasent tout : trois tours et 12 000 dégâts aux tours.',
      'Your maiden and ghouls raze everything: three towers and 12,000 damage to towers.'
    ],
    'tow>=3 towD>=12000'
  ),
  sig(
    'gp',
    'Gangplank',
    3,
    ['Le fléau des mers', 'Saltwater scourge'],
    [
      'Barils et pillages : 16 000 or et un coup critique de 1 200.',
      'Barrels and plunder: 16,000 gold and a 1,200 critical strike.'
    ],
    'gold>=16000 crit>=1200'
  ),
  sig(
    'ambessa',
    'Ambessa',
    3,
    ['Matriarche de guerre', 'Matriarch of war'],
    ['Un triplé.', 'A triple kill.'],
    'multi>=3'
  ),
  // --- Jungle ---------------------------------------------------------------------------------
  sig(
    'belveth',
    'Belveth',
    3,
    ['Impératrice du Néant', 'Empress of the Void'],
    [
      'Chaque élimination accélère tes coups : 2,5 de vitesse d’attaque.',
      'Every takedown speeds up your strikes: 2.5 attack speed.'
    ],
    'pAS>=2.5'
  ),
  sig(
    'briar',
    'Briar',
    3,
    ['Frénésie', 'Frenzy'],
    ['15 000 soins et huit éliminations.', '15,000 healing and eight kills.'],
    'heal>=15000 k>=8'
  ),
  sig(
    'diana',
    'Diana',
    3,
    ['Clair de lune', 'Moonfall'],
    ['Attire-les tous : un triplé.', 'Pull them all in: a triple kill.'],
    'multi>=3'
  ),
  sig(
    'ekko',
    'Ekko',
    3,
    ['Retour vers le passé', 'Chronobreak'],
    [
      'Ton ultime efface les erreurs : huit éliminations, au plus trois morts.',
      'Your ultimate erases mistakes: eight kills, at most three deaths.'
    ],
    'k>=8 d<=3'
  ),
  sig(
    'elise',
    'Elise',
    3,
    ['Reine araignée', 'Spider queen'],
    [
      'Ganks précoces : deux éliminations avant 10 minutes et cinq participations avant 15.',
      'Early ganks: two kills before 10 minutes and five takedowns before 15.'
    ],
    'k10>=2 td15>=5'
  ),
  sig(
    'eve',
    'Evelynn',
    3,
    ['L’étreinte de l’agonie', 'Agony’s embrace'],
    [
      'Tu frappes depuis l’ombre : trois éliminations en solo.',
      'You strike from the shadows: three solo kills.'
    ],
    'solo>=3'
  ),
  sig(
    'fiddle',
    'Fiddlesticks',
    3,
    ['Le corbeau', 'The crow'],
    ['Surgis du buisson : un triplé.', 'Burst out of the brush: a triple kill.'],
    'multi>=3'
  ),
  sig(
    'gragas',
    'Gragas',
    3,
    ['Tournée générale', 'Drinks on me'],
    [
      '30 secondes de contrôle et 25 000 dégâts atténués.',
      '30 seconds of crowd control and 25,000 damage mitigated.'
    ],
    'cc>=30 mitig>=25000'
  ),
  sig(
    'graves',
    'Graves',
    3,
    ['Hors-la-loi', 'The outlaw'],
    [
      'Vole leur jungle : 20 monstres pris chez l’adversaire.',
      'Steal their jungle: 20 enemy jungle monsters.'
    ],
    'ejcs>=20'
  ),
  sig(
    'hecarim',
    'Hecarim',
    3,
    ['Charge de l’ombre', 'Shadow charge'],
    [
      'Plus tu cours, plus tu frappes fort : 800 de vitesse de déplacement.',
      'The faster you run, the harder you hit: 800 move speed.'
    ],
    'pMS>=800'
  ),
  sig(
    'ivern',
    'Ivern',
    3,
    ['L’ami des arbres', 'Friend of the forest'],
    [
      'Tu ne fais de mal à personne : au plus une élimination, 15 assistances, victoire.',
      'You harm no one: at most one kill, 15 assists, a win.'
    ],
    'k<=1 a>=15 win'
  ),
  sig(
    'j4',
    'JarvanIV',
    3,
    ['Cataclysme', 'Cataclysm'],
    [
      'Enferme-les dans ton arène : un ace et 30 secondes de contrôle.',
      'Trap them in your arena: an ace and 30 seconds of crowd control.'
    ],
    'ace>=1 cc>=30'
  ),
  sig(
    'kayn',
    'Kayn',
    2,
    ['La faux de Darkin', 'The Darkin scythe'],
    ['Ombre ou Rhaast, peu importe : dix éliminations.', 'Shadow or Rhaast, who cares: ten kills.'],
    'k>=10'
  ),
  sig(
    'khazix',
    'Khazix',
    4,
    ['Évolution', 'Evolution'],
    [
      'Les proies isolées sont les meilleures : cinq éliminations en solo.',
      'Isolated prey is the best prey: five solo kills.'
    ],
    'solo>=5'
  ),
  sig(
    'kindred',
    'Kindred',
    3,
    ['Les marques', 'The marks'],
    [
      'Chasse dans la jungle adverse : 15 monstres pris chez l’adversaire.',
      'Hunt in the enemy jungle: 15 enemy jungle monsters.'
    ],
    'ejcs>=15'
  ),
  sig(
    'lee',
    'LeeSin',
    3,
    ['Le moine aveugle', 'The blind monk'],
    [
      'Trois éliminations avant 10 minutes et 60 % de participation.',
      'Three kills before 10 minutes and 60% kill participation.'
    ],
    'k10>=3 kp>=60'
  ),
  sig(
    'yi',
    'MasterYi',
    3,
    ['Style Wuju', 'Wuju style'],
    [
      'Ta lame frappe en dégâts bruts : 10 000 dégâts bruts.',
      'Your blade deals true damage: 10,000 true damage.'
    ],
    'dmgT>=10000'
  ),
  sig(
    'yi_reset',
    'MasterYi',
    4,
    ['Highlander', 'Highlander'],
    [
      'Chaque élimination réduit tes délais : un quadruplé.',
      'Every takedown cuts your cooldowns: a quadra kill.'
    ],
    'multi>=4'
  ),
  sig(
    'nidalee',
    'Nidalee',
    3,
    ['La chasseresse', 'The huntress'],
    [
      'Deux éliminations avant 10 minutes et 10 monstres pris chez l’adversaire.',
      'Two kills before 10 minutes and 10 enemy jungle monsters.'
    ],
    'k10>=2 ejcs>=10'
  ),
  sig(
    'noc',
    'Nocturne',
    3,
    ['Paranoïa', 'Paranoia'],
    [
      'Éteins les lumières : trois voies avant 14 minutes et deux éliminations dans la jungle adverse.',
      'Lights out: all three lanes before 14 minutes and two kills in the enemy jungle.'
    ],
    'lanes>=3 kEJ>=2'
  ),
  sig(
    'nunu',
    'Nunu',
    3,
    ['Le garçon et son yéti', 'The boy and his yeti'],
    [
      'Ton Châtiment amélioré dévore les monstres : achève trois dragons.',
      'Your empowered smite devours monsters: secure three dragons.'
    ],
    'drag>=3'
  ),
  sig(
    'nunu_steal',
    'Nunu',
    4,
    ['Vol de goûter', 'Snack theft'],
    [
      'Dévore un objectif sous le nez de l’adversaire.',
      'Devour an objective right under the enemy’s nose.'
    ],
    'steal>=1'
  ),
  sig(
    'reksai',
    'RekSai',
    3,
    ['La reine des sables', 'The Void burrower'],
    [
      'Tu les sens sous terre : trois éliminations dans la jungle adverse.',
      'You feel them through the ground: three kills in the enemy jungle.'
    ],
    'kEJ>=3'
  ),
  sig(
    'shaco',
    'Shaco',
    3,
    ['La boîte à surprises', 'Jack in the box'],
    [
      'Une participation avant 3 minutes et deux éliminations en solo.',
      'A takedown before 3 minutes and two solo kills.'
    ],
    'td3>=1 solo>=2'
  ),
  sig(
    'skarner',
    'Skarner',
    3,
    ['Gardien des cristaux', 'Crystal guardian'],
    [
      'Emporte-les : 40 secondes de contrôle et 10 assistances.',
      'Carry them off: 40 seconds of crowd control and 10 assists.'
    ],
    'cc>=40 a>=10'
  ),
  sig(
    'udyr',
    'Udyr',
    3,
    ['L’esprit sauvage', 'The spirit walker'],
    ['600 de vitesse et 40 000 dégâts subis.', '600 move speed and 40,000 damage taken.'],
    'pMS>=600 taken>=40000'
  ),
  sig(
    'vi',
    'Vi',
    3,
    ['Pas de quartier', 'Cease and desist'],
    [
      'Ton ultime ne lâche pas sa cible : deux éliminations avant 10 minutes et 30 secondes de contrôle.',
      'Your ultimate never lets go: two kills before 10 minutes and 30 seconds of crowd control.'
    ],
    'k10>=2 cc>=30'
  ),
  sig(
    'wukong',
    'MonkeyKing',
    3,
    ['Cyclone', 'Cyclone'],
    ['Un triplé.', 'A triple kill.'],
    'multi>=3'
  ),
  sig(
    'xin',
    'XinZhao',
    2,
    ['Sénéchal de Demacia', 'Seneschal of Demacia'],
    ['Deux éliminations avant 10 minutes.', 'Two kills before 10 minutes.'],
    'k10>=2'
  ),
  sig(
    'zac',
    'Zac',
    3,
    ['Arme secrète', 'Secret weapon'],
    [
      'Tes morceaux te soignent : 12 000 soins et 40 secondes de contrôle.',
      'Your blobs heal you: 12,000 healing and 40 seconds of crowd control.'
    ],
    'heal>=12000 cc>=40'
  ),
  sig(
    'karthus',
    'Karthus',
    3,
    ['Requiem', 'Requiem'],
    [
      'Même mort, tu chantes : deux éliminations pendant que tu es mort.',
      'Even dead, you sing: two kills while dead.'
    ],
    'wd>=2'
  ),
  sig(
    'karthus_global',
    'Karthus',
    3,
    ['La voix de la mort', 'The voice of death'],
    ['Dix éliminations.', 'Ten kills.'],
    'k>=10'
  ),
  // --- Milieu ---------------------------------------------------------------------------------
  sig(
    'ahri',
    'Ahri',
    3,
    ['Charme', 'Charm'],
    [
      'Trois éliminations en solo et 60 % de participation.',
      'Three solo kills and 60% kill participation.'
    ],
    'solo>=3 kp>=60'
  ),
  sig(
    'akali',
    'Akali',
    3,
    ['Assassin renégat', 'Rogue assassin'],
    ['Quatre éliminations en solo.', 'Four solo kills.'],
    'solo>=4'
  ),
  sig(
    'akshan',
    'Akshan',
    3,
    ['Le vengeur', 'The avenger'],
    ['Deux éliminations en solo et deux tours.', 'Two solo kills and two towers.'],
    'solo>=2 tow>=2'
  ),
  sig(
    'anivia',
    'Anivia',
    3,
    ['Cryophénix', 'Cryophoenix'],
    [
      '40 secondes de contrôle et 30 000 dégâts magiques.',
      '40 seconds of crowd control and 30,000 magic damage.'
    ],
    'cc>=40 dmgM>=30000'
  ),
  sig(
    'annie',
    'Annie',
    3,
    ['Tu as vu mon ours ?', 'Have you seen my bear?'],
    ['Tibbers ne fait pas dans le détail : un triplé.', 'Tibbers is not subtle: a triple kill.'],
    'multi>=3'
  ),
  sig(
    'asol',
    'AurelionSol',
    3,
    ['Forgeur d’étoiles', 'Star forger'],
    ['40 000 dégâts magiques.', '40,000 magic damage.'],
    'dmgM>=40000'
  ),
  sig(
    'aurora',
    'Aurora',
    3,
    ['Entre les mondes', 'Between worlds'],
    ['Trois éliminations en solo.', 'Three solo kills.'],
    'solo>=3'
  ),
  sig(
    'azir',
    'Azir',
    3,
    ['Empereur des sables', 'Emperor of the sands'],
    [
      'Tes soldats sapent les tours : deux tours et 8 000 dégâts aux tours.',
      'Your soldiers sap towers: two towers and 8,000 damage to towers.'
    ],
    'tow>=2 towD>=8000'
  ),
  sig(
    'cassio',
    'Cassiopeia',
    3,
    ['Étreinte du serpent', 'Serpent’s embrace'],
    [
      'Sans bottes mais rapide : 500 de vitesse et 40 000 dégâts magiques.',
      'No boots but fast: 500 move speed and 40,000 magic damage.'
    ],
    'pMS>=500 dmgM>=40000'
  ),
  sig(
    'corki',
    'Corki',
    3,
    ['Le colis spécial', 'The special delivery'],
    ['30 000 dégâts et deux tours.', '30,000 damage and two towers.'],
    'dmg>=30000 tow>=2'
  ),
  sig(
    'fizz',
    'Fizz',
    3,
    ['Le farceur des mers', 'The tidal trickster'],
    [
      'Deux éliminations avant 10 minutes, dont deux en solo.',
      'Two kills before 10 minutes and two solo kills.'
    ],
    'k10>=2 solo>=2'
  ),
  sig(
    'galio',
    'Galio',
    3,
    ['Héroïque entrée', 'Hero’s entrance'],
    [
      'Ton ultime traverse la carte : 200 de résistance magique et deux voies avant 14 minutes.',
      'Your ultimate crosses the map: 200 magic resist and two lanes before 14 minutes.'
    ],
    'pMR>=200 lanes>=2'
  ),
  sig(
    'hwei',
    'Hwei',
    3,
    ['Le peintre visionnaire', 'The visionary painter'],
    ['35 000 dégâts magiques.', '35,000 magic damage.'],
    'dmgM>=35000'
  ),
  sig(
    'kassadin',
    'Kassadin',
    3,
    ['Le marcheur du Néant', 'Void walker'],
    [
      'Ton heure vient tard : quatre éliminations après 30 minutes et 2 500 de mana.',
      'Your time comes late: four kills after 30 minutes and 2,500 mana.'
    ],
    'kLate>=4 pMana>=2500'
  ),
  sig(
    'kata',
    'Katarina',
    3,
    ['Lame sinistre', 'Sinister blade'],
    [
      'Chaque élimination relance ta danse : un quadruplé.',
      'Every takedown resets your dance: a quadra kill.'
    ],
    'multi>=4'
  ),
  sig(
    'leblanc',
    'Leblanc',
    3,
    ['La Rose noire', 'The Black Rose'],
    ['Quatre éliminations en solo.', 'Four solo kills.'],
    'solo>=4'
  ),
  sig(
    'lissandra',
    'Lissandra',
    3,
    ['La sorcière de glace', 'The ice witch'],
    ['50 secondes de contrôle.', '50 seconds of crowd control.'],
    'cc>=50'
  ),
  sig(
    'lux',
    'Lux',
    3,
    ['Étincelle finale', 'Final spark'],
    [
      '35 % des dégâts de ton équipe et 30 000 dégâts.',
      '35% of your team’s damage and 30,000 damage.'
    ],
    'share>=35 dmg>=30000'
  ),
  sig(
    'malz',
    'Malzahar',
    3,
    ['Le prophète du Néant', 'Prophet of the Void'],
    [
      '40 secondes de contrôle et 25 000 dégâts magiques.',
      '40 seconds of crowd control and 25,000 magic damage.'
    ],
    'cc>=40 dmgM>=25000'
  ),
  sig(
    'mel',
    'Mel',
    3,
    ['L’âme de Noxus', 'The soul of Noxus'],
    ['30 000 dégâts magiques et 10 assistances.', '30,000 magic damage and 10 assists.'],
    'dmgM>=30000 a>=10'
  ),
  sig(
    'naafiri',
    'Naafiri',
    3,
    ['La meute', 'The pack'],
    ['Douze éliminations.', 'Twelve kills.'],
    'k>=12'
  ),
  sig(
    'neeko',
    'Neeko',
    3,
    ['Floraison', 'Pop blossom'],
    ['Surgis au milieu d’eux : un triplé.', 'Pop out among them: a triple kill.'],
    'multi>=3'
  ),
  sig(
    'ori',
    'Orianna',
    3,
    ['Onde de choc', 'Shockwave'],
    ['Un triplé et un ace.', 'A triple kill and an ace.'],
    'multi>=3 ace>=1'
  ),
  sig(
    'qiyana',
    'Qiyana',
    3,
    ['Impératrice des éléments', 'Empress of the elements'],
    ['Un triplé.', 'A triple kill.'],
    'multi>=3'
  ),
  sig(
    'ryze',
    'Ryze',
    3,
    ['Le mage runique', 'The rune mage'],
    ['Ta puissance vient du mana : 3 000 de mana.', 'Your power comes from mana: 3,000 mana.'],
    'pMana>=3000'
  ),
  sig(
    'ryze_realm',
    'Ryze',
    3,
    ['Distorsion', 'Realm warp'],
    ['Trois voies avant 14 minutes.', 'All three lanes before 14 minutes.'],
    'lanes>=3'
  ),
  sig(
    'sylas',
    'Sylas',
    3,
    ['Le révolutionnaire', 'The unshackled'],
    ['12 000 soins et huit éliminations.', '12,000 healing and eight kills.'],
    'heal>=12000 k>=8'
  ),
  sig(
    'syndra',
    'Syndra',
    3,
    ['Puissance déchaînée', 'Unleashed power'],
    ['40 000 dégâts magiques.', '40,000 magic damage.'],
    'dmgM>=40000'
  ),
  sig(
    'taliyah',
    'Taliyah',
    3,
    ['Le mur de pierre', 'Weaver’s wall'],
    [
      'Chevauche ton mur : trois voies avant 14 minutes.',
      'Ride your wall: all three lanes before 14 minutes.'
    ],
    'lanes>=3'
  ),
  sig(
    'talon',
    'Talon',
    3,
    ['L’ombre de Noxus', 'Blade’s shadow'],
    [
      'Par-dessus les murs : trois voies avant 14 minutes et deux éliminations avant 10.',
      'Over the walls: all three lanes before 14 minutes and two kills before 10.'
    ],
    'lanes>=3 k10>=2'
  ),
  sig(
    'tf',
    'TwistedFate',
    3,
    ['Destinée', 'Destiny'],
    [
      'Le tricheur est partout : trois voies avant 14 minutes.',
      'The card master is everywhere: all three lanes before 14 minutes.'
    ],
    'lanes>=3'
  ),
  sig(
    'tf_gold',
    'TwistedFate',
    3,
    ['Mains pleines', 'Loaded dice'],
    ['17 000 or gagnés.', '17,000 gold earned.'],
    'gold>=17000'
  ),
  sig(
    'vex',
    'Vex',
    3,
    ['La morose', 'The gloomist'],
    [
      '30 secondes de contrôle et huit éliminations.',
      '30 seconds of crowd control and eight kills.'
    ],
    'cc>=30 k>=8'
  ),
  sig(
    'viktor',
    'Viktor',
    3,
    ['La glorieuse évolution', 'Glorious evolution'],
    ['40 000 dégâts magiques.', '40,000 magic damage.'],
    'dmgM>=40000'
  ),
  sig(
    'xerath',
    'Xerath',
    3,
    ['Artillerie arcanique', 'Arcane artillery'],
    ['35 % des dégâts de ton équipe.', '35% of your team’s damage.'],
    'share>=35'
  ),
  sig(
    'yasuo',
    'Yasuo',
    2,
    ['La voie du vagabond', 'Way of the wanderer'],
    [
      'Tes critiques sont doublés : 100 % de chances de coup critique.',
      'Your crit chance is doubled: 100% crit chance.'
    ],
    'pCrit>=100'
  ),
  sig(
    'yasuo_tornado',
    'Yasuo',
    3,
    ['Dernier souffle', 'Last breath'],
    ['Un triplé.', 'A triple kill.'],
    'multi>=3'
  ),
  sig(
    'yone',
    'Yone',
    3,
    ['L’inoublié', 'The unforgotten'],
    ['100 % de chances de coup critique et un triplé.', '100% crit chance and a triple kill.'],
    'pCrit>=100 multi>=3'
  ),
  sig(
    'zed',
    'Zed',
    3,
    ['Maître des ombres', 'Master of shadows'],
    ['Quatre éliminations en solo.', 'Four solo kills.'],
    'solo>=4'
  ),
  sig(
    'ziggs',
    'Ziggs',
    2,
    ['Expert en démolition', 'Demolition expert'],
    [
      'Ta charge creuse achève les tours : trois tours.',
      'Your satchel finishes towers: three towers.'
    ],
    'tow>=3'
  ),
  sig(
    'ziggs_big',
    'Ziggs',
    3,
    ['Méga bombe', 'Mega bomb'],
    ['15 000 dégâts aux tours.', '15,000 damage to towers.'],
    'towD>=15000'
  ),
  sig(
    'zoe',
    'Zoe',
    3,
    ['L’étoile filante', 'The shooting star'],
    [
      '35 % des dégâts de ton équipe et 30 000 dégâts magiques.',
      '35% of your team’s damage and 30,000 magic damage.'
    ],
    'share>=35 dmgM>=30000'
  ),
  sig(
    'velkoz',
    'Velkoz',
    3,
    ['Fission organique', 'Organic deconstruction'],
    [
      'Tes recherches frappent en dégâts bruts : 10 000 dégâts bruts.',
      'Your research deals true damage: 10,000 true damage.'
    ],
    'dmgT>=10000'
  ),
  sig(
    'heimer',
    'Heimerdinger',
    4,
    ['Tourelles autonomes', 'Self-sufficient turrets'],
    [
      'Tes tourelles tirent sans toi : une élimination pendant que tu es mort.',
      'Your turrets fire without you: a kill while dead.'
    ],
    'wd>=1'
  ),
  sig(
    'brand',
    'Brand',
    4,
    ['Brasier posthume', 'Posthumous blaze'],
    [
      'Ta brûlure achève même après toi : une élimination pendant que tu es mort.',
      'Your burn finishes them after you: a kill while dead.'
    ],
    'wd>=1'
  ),
  sig(
    'brand_fire',
    'Brand',
    3,
    ['Pyroclasme', 'Pyroclasm'],
    ['Un triplé.', 'A triple kill.'],
    'multi>=3'
  ),
  // --- Tireurs --------------------------------------------------------------------------------
  sig(
    'aphelios',
    'Aphelios',
    3,
    ['L’arme des fidèles', 'The weapon of the faithful'],
    ['40 000 dégâts aux champions.', '40,000 damage to champions.'],
    'dmg>=40000'
  ),
  sig(
    'ashe',
    'Ashe',
    3,
    ['Flèche de cristal', 'Crystal arrow'],
    ['30 secondes de contrôle et 25 000 dégâts.', '30 seconds of crowd control and 25,000 damage.'],
    'cc>=30 dmg>=25000'
  ),
  sig(
    'cait',
    'Caitlyn',
    3,
    ['La shérif de Piltover', 'Sheriff of Piltover'],
    [
      '80 sbires et monstres à 10 minutes, 10 d’avance sur ton vis-à-vis.',
      '80 CS at 10 minutes, 10 ahead of your opponent.'
    ],
    'cs10>=80 csd10>=10'
  ),
  sig(
    'draven',
    'Draven',
    3,
    ['Bienvenue dans la ligue de Draven', 'Welcome to the League of Draven'],
    [
      'L’adoration de la foule : 18 000 or et six éliminations sans mourir.',
      'The crowd’s adoration: 18,000 gold and a six-kill spree.'
    ],
    'gold>=18000 spree>=6'
  ),
  sig(
    'ezreal',
    'Ezreal',
    3,
    ['L’explorateur prodige', 'The prodigal explorer'],
    ['60 d’accélération de compétence et 30 000 dégâts.', '60 ability haste and 30,000 damage.'],
    'pHaste>=60 dmg>=30000'
  ),
  sig(
    'jhin',
    'Jhin',
    3,
    ['La quatrième balle', 'The fourth shot'],
    [
      'Chaque quatrième tir est une œuvre d’art : un coup critique de 2 000.',
      'Every fourth shot is art: a 2,000 critical strike.'
    ],
    'crit>=2000'
  ),
  sig(
    'jhin_four',
    'Jhin',
    4,
    ['La perfection', 'Perfection'],
    [
      'Exactement 4 éliminations, 4 assistances, et la victoire.',
      'Exactly 4 kills, 4 assists, and the win.'
    ],
    'k=4 a=4 win'
  ),
  sig(
    'jinx',
    'Jinx',
    4,
    ['Super méga roquette', 'Super mega rocket'],
    [
      'Chaque élimination t’excite davantage : un quadruplé.',
      'Every takedown gets you more excited: a quadra kill.'
    ],
    'multi>=4'
  ),
  sig(
    'jinx_rockets',
    'Jinx',
    2,
    ['Fishbones', 'Fishbones'],
    ['Avec les roquettes : 700 de portée.', 'With rockets: 700 range.'],
    'pRange>=700'
  ),
  sig(
    'kaisa',
    'Kaisa',
    3,
    ['Fille du Néant', 'Daughter of the Void'],
    ['Douze éliminations.', 'Twelve kills.'],
    'k>=12'
  ),
  sig(
    'kalista',
    'Kalista',
    3,
    ['La lance de la vengeance', 'Spear of vengeance'],
    [
      'Ta déchirure achève les monstres : trois monstres épiques.',
      'Your rend finishes monsters: three epic monsters.'
    ],
    'epic>=3'
  ),
  sig(
    'kog',
    'KogMaw',
    2,
    ['Bio-arcanique', 'Bio-arcane barrage'],
    [
      'Ton W allonge ta portée : 700 de portée d’attaque.',
      'Your W extends your range: 700 attack range.'
    ],
    'pRange>=700'
  ),
  sig(
    'kog_surprise',
    'KogMaw',
    4,
    ['Surprise icathienne', 'Icathian surprise'],
    [
      'Tu exploses en mourant : une élimination pendant que tu es mort.',
      'You explode when you die: a kill while dead.'
    ],
    'wd>=1'
  ),
  sig(
    'lucian',
    'Lucian',
    3,
    ['Le purificateur', 'The purifier'],
    ['Un triplé.', 'A triple kill.'],
    'multi>=3'
  ),
  sig(
    'mf',
    'MissFortune',
    3,
    ['Pluie de balles', 'Bullet time'],
    ['Un triplé et 35 000 dégâts.', 'A triple kill and 35,000 damage.'],
    'multi>=3 dmg>=35000'
  ),
  sig(
    'nilah',
    'Nilah',
    3,
    ['La joie incarnée', 'Joy unbound'],
    ['Un triplé.', 'A triple kill.'],
    'multi>=3'
  ),
  sig(
    'samira',
    'Samira',
    3,
    ['Style S', 'S rank style'],
    ['Monte le style jusqu’au bout : un quadruplé.', 'Max out your style: a quadra kill.'],
    'multi>=4'
  ),
  sig(
    'senna',
    'Senna',
    3,
    ['La rédemptrice', 'The redeemer'],
    [
      'Chaque âme recueillie allonge ta portée : 675 de portée d’attaque.',
      'Every soul collected extends your range: 675 attack range.'
    ],
    'pRange>=675'
  ),
  sig(
    'sivir',
    'Sivir',
    3,
    ['À la chasse', 'On the hunt'],
    ['650 de vitesse et deux tours.', '650 move speed and two towers.'],
    'pMS>=650 tow>=2'
  ),
  sig(
    'smolder',
    'Smolder',
    3,
    ['Le petit dragon', 'The little dragon'],
    [
      'Tes flammes grandissent avec le temps : quatre éliminations après 30 minutes.',
      'Your flames grow over time: four kills after 30 minutes.'
    ],
    'kLate>=4'
  ),
  sig(
    'trist',
    'Tristana',
    3,
    ['Charge explosive', 'Explosive charge'],
    ['Fais sauter les tours : trois tours.', 'Blow up the towers: three towers.'],
    'tow>=3'
  ),
  sig(
    'twitch',
    'Twitch',
    3,
    ['Arrosage', 'Spray and pray'],
    [
      'Ton ultime allonge ta portée : 850 de portée et un triplé.',
      'Your ultimate extends your range: 850 range and a triple kill.'
    ],
    'pRange>=850 multi>=3'
  ),
  sig(
    'varus',
    'Varus',
    3,
    ['La flèche de la vengeance', 'Arrow of retribution'],
    ['35 000 dégâts aux champions.', '35,000 damage to champions.'],
    'dmg>=35000'
  ),
  sig(
    'vayne',
    'Vayne',
    3,
    ['Carreaux d’argent', 'Silver bolts'],
    [
      'Ton troisième coup frappe en dégâts bruts : 15 000 dégâts bruts.',
      'Every third hit deals true damage: 15,000 true damage.'
    ],
    'dmgT>=15000'
  ),
  sig(
    'xayah',
    'Xayah',
    3,
    ['La rebelle', 'The rebel'],
    ['Un triplé.', 'A triple kill.'],
    'multi>=3'
  ),
  sig(
    'zeri',
    'Zeri',
    3,
    ['L’étincelle de Zaun', 'The spark of Zaun'],
    ['800 de vitesse de déplacement.', '800 move speed.'],
    'pMS>=800'
  ),
  sig(
    'yunara',
    'Yunara',
    3,
    ['Le chemin intérieur', 'The inner path'],
    ['2 de vitesse d’attaque et huit éliminations.', '2.0 attack speed and eight kills.'],
    'pAS>=2 k>=8'
  ),
  // --- Supports -------------------------------------------------------------------------------
  sig(
    'alistar',
    'Alistar',
    3,
    ['Le minotaure', 'The minotaur'],
    ['60 secondes de contrôle et 20 assistances.', '60 seconds of crowd control and 20 assists.'],
    'cc>=60 a>=20'
  ),
  sig(
    'bard',
    'Bard',
    3,
    ['Le gardien errant', 'The wandering caretaker'],
    [
      'Suis les carillons : 550 de vitesse et trois voies avant 14 minutes.',
      'Follow the chimes: 550 move speed and all three lanes before 14 minutes.'
    ],
    'pMS>=550 lanes>=3'
  ),
  sig(
    'blitz',
    'Blitzcrank',
    3,
    ['Le grappin', 'The grab'],
    [
      'Cinq participations avant 15 minutes et 70 % de participation.',
      'Five takedowns before 15 minutes and 70% kill participation.'
    ],
    'td15>=5 kp>=70'
  ),
  sig(
    'braum',
    'Braum',
    3,
    ['Le cœur de Freljord', 'The heart of the Freljord'],
    [
      'Ton bouclier arrête tout : 40 000 dégâts atténués.',
      'Your shield stops everything: 40,000 damage mitigated.'
    ],
    'mitig>=40000'
  ),
  sig(
    'janna',
    'Janna',
    3,
    ['L’œil de la tempête', 'Eye of the storm'],
    ['20 assistances, au plus deux morts.', '20 assists, at most two deaths.'],
    'a>=20 d<=2'
  ),
  sig(
    'karma',
    'Karma',
    3,
    ['L’éclairée', 'The enlightened one'],
    ['600 de vitesse et 15 assistances.', '600 move speed and 15 assists.'],
    'pMS>=600 a>=15'
  ),
  sig(
    'leona',
    'Leona',
    3,
    ['L’aube radieuse', 'Radiant dawn'],
    ['70 secondes de contrôle.', '70 seconds of crowd control.'],
    'cc>=70'
  ),
  sig(
    'lulu',
    'Lulu',
    3,
    ['Métamorphose', 'Whimsy'],
    ['20 assistances, au plus trois morts, victoire.', '20 assists, at most three deaths, a win.'],
    'a>=20 d<=3 win'
  ),
  sig(
    'milio',
    'Milio',
    3,
    ['La flamme douce', 'The gentle flame'],
    ['20 assistances et 8 000 soins.', '20 assists and 8,000 healing.'],
    'a>=20 heal>=8000'
  ),
  sig(
    'nami',
    'Nami',
    3,
    ['La faiseuse de marées', 'The tidecaller'],
    ['12 000 soins et 15 assistances.', '12,000 healing and 15 assists.'],
    'heal>=12000 a>=15'
  ),
  sig(
    'naut',
    'Nautilus',
    3,
    ['Le titan des profondeurs', 'Titan of the depths'],
    ['80 secondes de contrôle.', '80 seconds of crowd control.'],
    'cc>=80'
  ),
  sig(
    'pyke',
    'Pyke',
    3,
    ['L’éventreur des docks', 'The bloodharbor ripper'],
    [
      'Ce support n’en est pas un : dix éliminations en support.',
      'This support is no support: ten kills as support.'
    ],
    'k>=10',
    { role: 'support' }
  ),
  sig(
    'rakan',
    'Rakan',
    3,
    ['Le charmeur', 'The charmer'],
    ['600 de vitesse et 20 assistances.', '600 move speed and 20 assists.'],
    'pMS>=600 a>=20'
  ),
  sig(
    'rell',
    'Rell',
    3,
    ['La vierge de fer', 'The iron maiden'],
    ['60 secondes de contrôle.', '60 seconds of crowd control.'],
    'cc>=60'
  ),
  sig(
    'renata',
    'Renata',
    3,
    ['La chimiobaronne', 'The chem-baroness'],
    ['20 assistances et 30 secondes de contrôle.', '20 assists and 30 seconds of crowd control.'],
    'a>=20 cc>=30'
  ),
  sig(
    'seraphine',
    'Seraphine',
    3,
    ['La chanteuse étoilée', 'The starry-eyed songstress'],
    ['20 assistances et 20 000 dégâts magiques.', '20 assists and 20,000 magic damage.'],
    'a>=20 dmgM>=20000'
  ),
  sig(
    'sona',
    'Sona',
    3,
    ['Virtuose', 'Virtuoso'],
    ['25 assistances et 80 d’accélération de compétence.', '25 assists and 80 ability haste.'],
    'a>=25 pHaste>=80'
  ),
  sig(
    'soraka',
    'Soraka',
    3,
    ['L’enfant des étoiles', 'The starchild'],
    ['25 000 soins.', '25,000 healing.'],
    'heal>=25000'
  ),
  sig(
    'soraka_peace',
    'Soraka',
    3,
    ['Paix céleste', 'Celestial peace'],
    ['Aucune élimination, 20 assistances, victoire.', 'No kills, 20 assists, a win.'],
    'k=0 a>=20 win'
  ),
  sig(
    'swain',
    'Swain',
    3,
    ['Le grand général', 'The grand general'],
    [
      'Ta nuée dévore les âmes : 3 200 PV et 15 000 soins.',
      'Your flock devours souls: 3,200 health and 15,000 healing.'
    ],
    'pHP>=3200 heal>=15000'
  ),
  sig(
    'taric',
    'Taric',
    4,
    ['Le bouclier de Valoran', 'The shield of Valoran'],
    [
      'La beauté de la protection : aucune élimination, 25 assistances, victoire.',
      'The beauty of protection: no kills, 25 assists, a win.'
    ],
    'k=0 a>=25 win'
  ),
  sig(
    'thresh',
    'Thresh',
    3,
    ['Le geôlier', 'The chain warden'],
    [
      'Chaque âme récoltée te renforce : 250 d’armure.',
      'Every soul collected makes you sturdier: 250 armor.'
    ],
    'pArm>=250'
  ),
  sig(
    'yuumi',
    'Yuumi',
    4,
    ['Le chat magique', 'The magical cat'],
    [
      '12 000 soins, 25 assistances, au plus une mort.',
      '12,000 healing, 25 assists, at most one death.'
    ],
    'heal>=12000 a>=25 d<=1'
  ),
  sig(
    'zilean',
    'Zilean',
    3,
    ['Le gardien du temps', 'The chronokeeper'],
    ['600 de vitesse et 20 assistances.', '600 move speed and 20 assists.'],
    'pMS>=600 a>=20'
  )
]
