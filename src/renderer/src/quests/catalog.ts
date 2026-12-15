import { q } from './build'
import { SIGNATURE } from './signature'
import type { Playlist, PlaylistId, Quest } from './types'

// Quêtes — catalogue complet.
//
// Chaque quête se vérifie sur les données de la partie (voir metrics.ts). Difficultés : 1 facile,
// 2 moyenne, 3 difficile, 4 très difficile, 5 légendaire. Durées : une partie, une série de
// parties, ou une saga au long cours (totaux, collections, épopées).

export const PLAYLISTS: Playlist[] = [
  {
    id: 'debut',
    icon: 'Sprout',
    name: ['Premiers pas', 'First steps'],
    desc: [
      'Pour lancer l’aventure : des objectifs simples, une partie à la fois.',
      'To start the journey: simple goals, one game at a time.'
    ]
  },
  {
    id: 'combat',
    icon: 'Swords',
    name: ['Bourreau', 'Executioner'],
    desc: [
      'Éliminations, multikills, séries : la gloire du combat.',
      'Kills, multikills, sprees: the glory of combat.'
    ]
  },
  {
    id: 'survie',
    icon: 'HeartPulse',
    name: ['Survivant', 'Survivor'],
    desc: [
      'Rester en vie, encaisser, renverser les parties perdues.',
      'Stay alive, soak damage, turn lost games around.'
    ]
  },
  {
    id: 'farm',
    icon: 'Wheat',
    name: ['Fermier de la Faille', 'Rift farmer'],
    desc: [
      'Sbires, monstres et or : la richesse se cultive.',
      'Minions, monsters and gold: wealth is grown.'
    ]
  },
  {
    id: 'vision',
    icon: 'Eye',
    name: ['L’Œil de la Faille', 'Eye of the Rift'],
    desc: ['Balises, contrôle de la vision, information.', 'Wards, vision control, information.']
  },
  {
    id: 'objectifs',
    icon: 'Castle',
    name: ['Maître des objectifs', 'Objective master'],
    desc: [
      'Dragons, Baron, tours : ce qui gagne vraiment les parties.',
      'Dragons, Baron, towers: what actually wins games.'
    ]
  },
  {
    id: 'jungle',
    icon: 'Trees',
    name: ['Roi de la jungle', 'Jungle king'],
    desc: [
      'En jungle : ganks, invasions, contrôle des monstres.',
      'In the jungle: ganks, invades, monster control.'
    ]
  },
  {
    id: 'voies',
    icon: 'Route',
    name: ['Seigneurs des voies', 'Lane lords'],
    desc: [
      'Un défi par poste : top, milieu, tireur et support.',
      'A challenge for each lane: top, mid, bot and support.'
    ]
  },
  {
    id: 'tank',
    icon: 'ShieldHalf',
    name: ['Rempart (tanks)', 'Bulwark (tanks)'],
    desc: [
      'Avec un tank : encaisser, contrôler, ouvrir les combats.',
      'With a tank: soak, crowd-control, start fights.'
    ]
  },
  {
    id: 'combattant',
    icon: 'Axe',
    name: ['Arène (combattants)', 'Arena (fighters)'],
    desc: [
      'Avec un combattant : duels, soins, pression sur les tours.',
      'With a fighter: duels, sustain, tower pressure.'
    ]
  },
  {
    id: 'assassin',
    icon: 'Moon',
    name: ['Ombres (assassins)', 'Shadows (assassins)'],
    desc: [
      'Avec un assassin : cibles prioritaires, embuscades, sang-froid.',
      'With an assassin: priority targets, ambushes, composure.'
    ]
  },
  {
    id: 'mage',
    icon: 'Sparkles',
    name: ['Arcanes (mages)', 'Arcana (mages)'],
    desc: [
      'Avec un mage : puissance, contrôle, explosions de dégâts.',
      'With a mage: power, control, burst.'
    ]
  },
  {
    id: 'tireur',
    icon: 'Crosshair',
    name: ['Précision (tireurs)', 'Precision (marksmen)'],
    desc: [
      'Avec un tireur : farm, dégâts continus, rester en vie.',
      'With a marksman: farm, sustained damage, staying alive.'
    ]
  },
  {
    id: 'support',
    icon: 'HandHeart',
    name: ['Gardiens (supports)', 'Wardens (supports)'],
    desc: [
      'Avec un support : protéger, voir, rendre les autres meilleurs.',
      'With a support: protect, see, make others better.'
    ]
  },
  {
    id: 'signature',
    icon: 'Star',
    name: ['Défis signature', 'Signature challenges'],
    desc: [
      'Un défi taillé pour un champion précis et ce qui le rend unique.',
      'A challenge built around one champion and what makes them unique.'
    ]
  },
  {
    id: 'exil',
    icon: 'Compass',
    name: ['Hors de ta zone', 'Out of your comfort zone'],
    desc: [
      'Nouveaux champions, autres postes, autres classes.',
      'New champions, other positions, other classes.'
    ]
  },
  {
    id: 'maudit',
    icon: 'Skull',
    name: ['Défis maudits', 'Cursed challenges'],
    desc: [
      'Des règles absurdes, à tenter plutôt en partie normale.',
      'Absurd rules, best tried in normal games.'
    ]
  },
  {
    id: 'epopee',
    icon: 'ScrollText',
    name: ['Épopées', 'Epics'],
    desc: [
      'Des histoires en plusieurs chapitres, chacun débloqué par le précédent.',
      'Stories in several chapters, each unlocked by the previous one.'
    ]
  },
  {
    id: 'collection',
    icon: 'Library',
    name: ['Collectionneur', 'Collector'],
    desc: [
      'Gagner avec de nombreux champions, classes et postes.',
      'Win with many champions, classes and positions.'
    ]
  },
  {
    id: 'marathon',
    icon: 'Mountain',
    name: ['Marathon', 'Marathon'],
    desc: [
      'Des totaux sur toutes tes parties : la patience paie.',
      'Totals across all your games: patience pays.'
    ]
  },
  {
    id: 'secret',
    icon: 'Lock',
    name: ['Secrets', 'Secrets'],
    desc: ['Cachés jusqu’à ce que tu les trouves.', 'Hidden until you find them.']
  }
]

const GENERAL: Quest[] = [
  // --- Premiers pas -----------------------------------------------------------------------------
  q(
    'd_first',
    'debut',
    1,
    ['Le premier pas', 'The first step'],
    ['Toute légende commence par une file d’attente.', 'Every legend starts in a queue.'],
    ''
  ),
  q(
    'd_win',
    'debut',
    1,
    ['Goût de la victoire', 'Taste of victory'],
    ['Le Nexus adverse a un goût particulier.', 'The enemy Nexus has a special taste.'],
    'win'
  ),
  q(
    'd_kda',
    'debut',
    1,
    ['Propre et net', 'Clean and tidy'],
    [
      'Plus d’éliminations et d’assistances, moins de morts.',
      'More kills and assists, fewer deaths.'
    ],
    'kda>=3'
  ),
  q(
    'd_kp',
    'debut',
    1,
    ['Esprit d’équipe', 'Team spirit'],
    ['Être là quand ça se passe.', 'Be there when it happens.'],
    'kp>=50'
  ),
  q(
    'd_cs',
    'debut',
    1,
    ['Les bases du farm', 'Farming basics'],
    ['Chaque sbire compte, chaque monstre aussi.', 'Every minion counts, every monster too.'],
    'csm>=6'
  ),
  q(
    'd_wards',
    'debut',
    1,
    ['Allumer la lumière', 'Turn on the lights'],
    ['Une balise posée, c’est une embuscade évitée.', 'A ward placed is an ambush avoided.'],
    'wards>=8'
  ),
  q(
    'd_drag',
    'debut',
    1,
    ['Premier dragon', 'First dragon'],
    ['Donne le coup final à un dragon.', 'Land the final blow on a dragon.'],
    'drag>=1'
  ),
  q(
    'd_tower',
    'debut',
    1,
    ['Démolition', 'Demolition'],
    ['Participe à la chute de deux tours.', 'Take part in bringing down two towers.'],
    'towTd>=2'
  ),
  q(
    'd_three',
    'debut',
    1,
    ['Échauffement', 'Warm-up'],
    ['Trois parties, n’importe lesquelles.', 'Three games, any of them.'],
    '',
    { n: 3 }
  ),
  q(
    'd_safe',
    'debut',
    1,
    ['Début propre', 'Clean start'],
    ['Aucune mort avant 10 minutes.', 'No death before 10 minutes.'],
    'd10=0'
  ),
  q(
    'd_double',
    'debut',
    1,
    ['Doublé', 'Double kill'],
    ['Deux d’un coup.', 'Two at once.'],
    'multi>=2'
  ),
  q(
    'd_cw',
    'debut',
    1,
    ['Un œil sur tout', 'An eye on everything'],
    ['Achète deux balises de contrôle.', 'Buy two control wards.'],
    'cw>=2'
  ),
  q(
    'd_lvl18',
    'debut',
    2,
    ['Niveau maximum', 'Max level'],
    ['Atteins le niveau 18.', 'Reach level 18.'],
    'lvl>=18'
  ),
  q(
    'd_evening',
    'debut',
    2,
    ['Soirée sur la Faille', 'A night on the Rift'],
    ['Trois parties le même jour.', 'Three games on the same day.'],
    '',
    { day: 3 }
  ),

  // --- Bourreau ---------------------------------------------------------------------------------
  q(
    'c_k10',
    'combat',
    2,
    ['Dix sur dix', 'Ten out of ten'],
    ['Dix éliminations en une partie.', 'Ten kills in one game.'],
    'k>=10'
  ),
  q(
    'c_k15',
    'combat',
    3,
    ['Machine à tuer', 'Killing machine'],
    [
      'Quinze éliminations : on commence à parler de toi.',
      'Fifteen kills: people start talking about you.'
    ],
    'k>=15'
  ),
  q(
    'c_k20',
    'combat',
    4,
    ['Carnage', 'Carnage'],
    ['Vingt éliminations en une partie.', 'Twenty kills in one game.'],
    'k>=20'
  ),
  q(
    'c_k25',
    'combat',
    5,
    ['Légende vivante', 'Living legend'],
    [
      'Vingt-cinq éliminations, et la victoire au bout.',
      'Twenty-five kills, and the win to go with it.'
    ],
    'k>=25 win',
    { title: ['Légende vivante', 'Living legend'] }
  ),
  q(
    'c_triple',
    'combat',
    2,
    ['Triplé', 'Triple kill'],
    ['Trois éliminations d’affilée.', 'Three kills in a row.'],
    'multi>=3'
  ),
  q(
    'c_quadra',
    'combat',
    3,
    ['Quadruplé', 'Quadra kill'],
    ['Il n’en manquait qu’un.', 'Only one was missing.'],
    'multi>=4'
  ),
  q(
    'c_penta',
    'combat',
    5,
    ['PENTAKILL', 'PENTAKILL'],
    ['Les cinq. Toute l’équipe adverse.', 'All five. The whole enemy team.'],
    'multi>=5',
    { title: ['Pentakiller', 'Pentakiller'] }
  ),
  q(
    'c_doubles',
    'combat',
    3,
    ['Festival de doublés', 'Double feature'],
    ['Trois doublés dans la même partie.', 'Three double kills in the same game.'],
    'x2>=3'
  ),
  q(
    'c_solo3',
    'combat',
    2,
    ['Duelliste', 'Duelist'],
    ['Trois éliminations sans aucune aide.', 'Three kills with no help at all.'],
    'solo>=3'
  ),
  q(
    'c_solo6',
    'combat',
    4,
    ['Personne ne m’arrête', 'Unstoppable'],
    ['Six éliminations en solo.', 'Six solo kills.'],
    'solo>=6'
  ),
  q(
    'c_spree8',
    'combat',
    3,
    ['Légendaire !', 'Legendary!'],
    ['Huit éliminations sans mourir.', 'Eight kills without dying.'],
    'spree>=8'
  ),
  q(
    'c_spree15',
    'combat',
    5,
    ['Divin', 'Godlike'],
    ['Quinze éliminations sans mourir.', 'Fifteen kills without dying.'],
    'spree>=15'
  ),
  q(
    'c_fb',
    'combat',
    2,
    ['Premier sang, encore', 'First blood, again'],
    ['Le premier sang dans trois parties.', 'First blood in three games.'],
    'fb=1',
    { n: 3 }
  ),
  q(
    'c_early',
    'combat',
    3,
    ['Démarrage canon', 'Explosive start'],
    ['Trois éliminations avant 10 minutes.', 'Three kills before 10 minutes.'],
    'k10>=3'
  ),
  q(
    'c_surgeon',
    'combat',
    3,
    ['Chirurgien', 'Surgeon'],
    [
      'KDA de 10 ou plus, avec au moins 5 éliminations.',
      'KDA of 10 or more, with at least 5 kills.'
    ],
    'kda>=10 k>=5'
  ),
  q(
    'c_kp80',
    'combat',
    3,
    ['Partout à la fois', 'Everywhere at once'],
    [
      '80 % de participation sur au moins 15 éliminations de ton équipe.',
      '80% kill participation on at least 15 team kills.'
    ],
    'kp>=80 teamK>=15'
  ),
  q(
    'c_dmg30',
    'combat',
    2,
    ['Gros bras', 'Heavy hitter'],
    ['30 000 dégâts aux champions.', '30,000 damage to champions.'],
    'dmg>=30000'
  ),
  q(
    'c_dmg50',
    'combat',
    4,
    ['Artillerie lourde', 'Heavy artillery'],
    ['50 000 dégâts aux champions.', '50,000 damage to champions.'],
    'dmg>=50000'
  ),
  q(
    'c_share',
    'combat',
    4,
    ['Armée d’un seul homme', 'One-man army'],
    ['40 % des dégâts de ton équipe.', '40% of your team’s damage.'],
    'share>=40'
  ),
  q(
    'c_late',
    'combat',
    3,
    ['Le temps des héros', 'Time for heroes'],
    ['Cinq éliminations après 30 minutes.', 'Five kills after 30 minutes.'],
    'kLate>=5'
  ),
  q(
    'c_mvp',
    'combat',
    3,
    ['Le plus dangereux', 'Most dangerous'],
    [
      'Premier aux dégâts et aux éliminations de la partie, et victoire.',
      'Top damage and top kills in the game, and a win.'
    ],
    'dmgRank=1 kRank=1 win'
  ),
  q(
    'c_aces',
    'combat',
    3,
    ['Grand ménage', 'Spring cleaning'],
    ['Participe à deux aces de ton équipe.', 'Take part in two team aces.'],
    'ace>=2'
  ),
  q(
    'c_base',
    'combat',
    3,
    ['Jusque dans leur lit', 'Into their beds'],
    ['Deux éliminations dans la base adverse.', 'Two kills in the enemy base.'],
    'kEB>=2'
  ),
  q(
    'c_streak',
    'combat',
    4,
    ['Domination', 'Domination'],
    [
      'Trois victoires d’affilée avec un KDA de 4 ou plus.',
      'Three wins in a row with a KDA of 4 or more.'
    ],
    'win kda>=4',
    { streak: 3 }
  ),

  // --- Survivant ---------------------------------------------------------------------------------
  q(
    's_d0',
    'survie',
    3,
    ['Intouchable', 'Untouchable'],
    [
      'Aucune mort dans une partie de 20 minutes ou plus.',
      'No death in a game of 20 minutes or more.'
    ],
    'd=0 dur>=20',
    { title: ['L’Intouchable', 'The Untouchable'] }
  ),
  q(
    's_ghost',
    'survie',
    4,
    ['Fantôme de la Faille', 'Ghost of the Rift'],
    [
      'Aucune mort, au moins 10 participations, une victoire de 25 minutes ou plus.',
      'No death, at least 10 takedowns, a win of 25 minutes or more.'
    ],
    'd=0 kda>=10 win dur>=25'
  ),
  q(
    's_careful',
    'survie',
    3,
    ['Prudence', 'Caution'],
    ['Au plus une mort, dans trois parties.', 'At most one death, in three games.'],
    'd<=1',
    { n: 3 }
  ),
  q(
    's_cold',
    'survie',
    4,
    ['Sang-froid', 'Cold blood'],
    [
      'Trois victoires d’affilée avec au plus deux morts.',
      'Three wins in a row with at most two deaths.'
    ],
    'win d<=2',
    { streak: 3 }
  ),
  q(
    's_life15',
    'survie',
    2,
    ['Longue vie', 'Long life'],
    ['Reste en vie 15 minutes d’affilée.', 'Stay alive for 15 minutes straight.'],
    'life>=15'
  ),
  q(
    's_life25',
    'survie',
    3,
    ['Increvable', 'Unkillable'],
    ['Reste en vie 25 minutes d’affilée.', 'Stay alive for 25 minutes straight.'],
    'life>=25'
  ),
  q(
    's_early5',
    'survie',
    3,
    ['Sans faux pas', 'No missteps'],
    [
      'Cinq parties d’affilée sans mourir avant 10 minutes.',
      'Five games in a row without dying before 10 minutes.'
    ],
    'd10=0',
    { streak: 5 }
  ),
  q(
    's_sponge',
    'survie',
    3,
    ['Éponge', 'Sponge'],
    ['40 000 dégâts subis, au plus cinq morts.', 'Take 40,000 damage, die at most five times.'],
    'taken>=40000 d<=5'
  ),
  q(
    's_wall',
    'survie',
    3,
    ['Mur de pierre', 'Stone wall'],
    ['50 000 dégâts atténués.', 'Mitigate 50,000 damage.'],
    'mitig>=50000'
  ),
  q(
    's_regen',
    'survie',
    2,
    ['Régénération', 'Regeneration'],
    ['15 000 points de soins.', '15,000 healing.'],
    'heal>=15000'
  ),
  q(
    's_comeback',
    'survie',
    3,
    ['Jamais abandonner', 'Never give up'],
    ['Gagne après avoir eu 5 000 or de retard.', 'Win after being 5,000 gold behind.'],
    'win deficit>=5000'
  ),
  q(
    's_miracle',
    'survie',
    5,
    ['Le miracle', 'The miracle'],
    ['Gagne après avoir eu 10 000 or de retard.', 'Win after being 10,000 gold behind.'],
    'win deficit>=10000',
    { title: ['Le Miraculé', 'The Miracle'] }
  ),
  q(
    's_long',
    'survie',
    2,
    ['Guerre d’usure', 'War of attrition'],
    ['Gagne une partie de 40 minutes ou plus.', 'Win a game of 40 minutes or more.'],
    'win dur>=40'
  ),

  // --- Fermier -----------------------------------------------------------------------------------
  q(
    'f_7',
    'farm',
    2,
    ['Fourche affûtée', 'Sharp pitchfork'],
    ['7 sbires et monstres par minute.', '7 CS per minute.'],
    'csm>=7'
  ),
  q('f_8', 'farm', 3, ['Moissonneur', 'Reaper'], ['8 par minute.', '8 per minute.'], 'csm>=8'),
  q(
    'f_9',
    'farm',
    4,
    ['Moissonneuse-batteuse', 'Combine harvester'],
    [
      '9 par minute sur une partie de 20 minutes ou plus.',
      '9 per minute over a game of 20 minutes or more.'
    ],
    'csm>=9 dur>=20'
  ),
  q(
    'f_10',
    'farm',
    5,
    ['Récolte divine', 'Divine harvest'],
    [
      '10 par minute sur une partie de 20 minutes ou plus.',
      '10 per minute over a game of 20 minutes or more.'
    ],
    'csm>=10 dur>=20',
    { title: ['Grand Moissonneur', 'Grand Reaper'] }
  ),
  q(
    'f_cs10a',
    'farm',
    2,
    ['Début studieux', 'Studious start'],
    ['70 sbires et monstres à 10 minutes.', '70 CS at 10 minutes.'],
    'cs10>=70'
  ),
  q(
    'f_cs10b',
    'farm',
    4,
    ['Dernier coup parfait', 'Perfect last hits'],
    ['85 sbires et monstres à 10 minutes.', '85 CS at 10 minutes.'],
    'cs10>=85'
  ),
  q(
    'f_300',
    'farm',
    3,
    ['Grenier plein', 'Full barn'],
    ['300 sbires et monstres en une partie.', '300 CS in one game.'],
    'cs>=300'
  ),
  q(
    'f_csd',
    'farm',
    3,
    ['Il ne farme plus', 'He stopped farming'],
    [
      '20 sbires d’avance sur ton vis-à-vis à 10 minutes.',
      '20 CS ahead of your opponent at 10 minutes.'
    ],
    'csd10>=20'
  ),
  q(
    'f_gpm',
    'farm',
    3,
    ['Pluie d’or', 'Golden rain'],
    ['500 or par minute.', '500 gold per minute.'],
    'gpm>=500'
  ),
  q(
    'f_20k',
    'farm',
    4,
    ['Coffre-fort', 'Vault'],
    ['20 000 or gagnés en une partie.', '20,000 gold earned in one game.'],
    'gold>=20000'
  ),
  q(
    'f_regular',
    'farm',
    3,
    ['Régularité', 'Consistency'],
    ['7 par minute, dans cinq parties.', '7 per minute, in five games.'],
    'csm>=7',
    { n: 5 }
  ),
  q(
    'f_gd15',
    'farm',
    3,
    ['Avance écrasante', 'Crushing lead'],
    [
      '2 000 or d’avance sur ton vis-à-vis à 15 minutes.',
      '2,000 gold ahead of your opponent at 15 minutes.'
    ],
    'gd15>=2000'
  ),
  q(
    'f_cs15',
    'farm',
    3,
    ['Quinze minutes de gloire', 'Fifteen minutes of fame'],
    ['120 sbires et monstres à 15 minutes.', '120 CS at 15 minutes.'],
    'cs15>=120'
  ),
  q(
    'f_rich',
    'farm',
    2,
    ['Le plus riche', 'The richest'],
    ['Le plus d’or de toute la partie.', 'The most gold in the whole game.'],
    'goldRank=1'
  ),
  q(
    'f_rush',
    'farm',
    3,
    ['Course à l’objet', 'Item rush'],
    [
      'Ton premier objet légendaire avant 9 minutes.',
      'Your first legendary item before 9 minutes.'
    ],
    'fi<=9'
  ),
  q(
    'f_rush2',
    'farm',
    4,
    ['Éclair doré', 'Golden flash'],
    ['Ton premier objet légendaire avant 7 min 30.', 'Your first legendary item before 7:30.'],
    'fi<=7.5'
  ),

  // --- Vision ------------------------------------------------------------------------------------
  q(
    'v_40',
    'vision',
    2,
    ['Lanterne', 'Lantern'],
    ['Score de vision de 40.', 'Vision score of 40.'],
    'vis>=40'
  ),
  q(
    'v_15',
    'vision',
    2,
    ['Phare', 'Lighthouse'],
    ['1,5 de vision par minute.', '1.5 vision per minute.'],
    'vism>=1.5'
  ),
  q(
    'v_25',
    'vision',
    4,
    ['L’œil qui voit tout', 'The all-seeing eye'],
    ['2,5 de vision par minute.', '2.5 vision per minute.'],
    'vism>=2.5'
  ),
  q(
    'v_wk10',
    'vision',
    3,
    ['Briseur de balises', 'Ward breaker'],
    ['Détruis 10 balises.', 'Destroy 10 wards.'],
    'wk>=10'
  ),
  q(
    'v_wk20',
    'vision',
    5,
    ['Chasseur de lumière', 'Light hunter'],
    ['Détruis 20 balises.', 'Destroy 20 wards.'],
    'wk>=20'
  ),
  q(
    'v_cw5',
    'vision',
    2,
    ['Investisseur', 'Investor'],
    ['Achète 5 balises de contrôle.', 'Buy 5 control wards.'],
    'cw>=5'
  ),
  q(
    'v_cw10',
    'vision',
    4,
    ['Actionnaire', 'Shareholder'],
    ['Achète 10 balises de contrôle.', 'Buy 10 control wards.'],
    'cw>=10'
  ),
  q(
    'v_rank',
    'vision',
    2,
    ['Le mieux informé', 'Best informed'],
    ['Meilleur score de vision de la partie.', 'Best vision score in the game.'],
    'visRank=1'
  ),
  q(
    'v_wards30',
    'vision',
    3,
    ['Semeur', 'Sower'],
    ['Pose 30 balises.', 'Place 30 wards.'],
    'wards>=30'
  ),
  q(
    'v_watch',
    'vision',
    3,
    ['Vigie', 'Lookout'],
    [
      '1,2 de vision par minute, cinq parties d’affilée.',
      '1.2 vision per minute, five games in a row.'
    ],
    'vism>=1.2',
    { streak: 5 }
  ),
  q(
    'v_100',
    'vision',
    5,
    ['Clairvoyant', 'Clairvoyant'],
    ['Score de vision de 100.', 'Vision score of 100.'],
    'vis>=100'
  ),

  // --- Objectifs ---------------------------------------------------------------------------------
  q(
    'o_drag2',
    'objectifs',
    2,
    ['Chasseur de dragons', 'Dragon hunter'],
    ['Achève deux dragons.', 'Secure two dragons.'],
    'drag>=2'
  ),
  q(
    'o_drag4',
    'objectifs',
    4,
    ['Tueur de dragons', 'Dragonslayer'],
    ['Achève quatre dragons.', 'Secure four dragons.'],
    'drag>=4'
  ),
  q(
    'o_soul',
    'objectifs',
    2,
    ['L’âme du dragon', 'Dragon soul'],
    ['Ton équipe prend l’âme et gagne.', 'Your team takes the soul and wins.'],
    'soul=1 win'
  ),
  q(
    'o_elder',
    'objectifs',
    3,
    ['Souffle ancestral', 'Elder breath'],
    ['Achève un dragon ancestral.', 'Secure an Elder dragon.'],
    'elder>=1'
  ),
  q(
    'o_baron',
    'objectifs',
    2,
    ['La main du Baron', 'Baron’s hand'],
    ['Achève un Baron Nashor.', 'Secure a Baron Nashor.'],
    'baron>=1'
  ),
  q(
    'o_baron2',
    'objectifs',
    4,
    ['Baronnie', 'Barony'],
    ['Achève deux Barons dans la même partie.', 'Secure two Barons in the same game.'],
    'baron>=2'
  ),
  q(
    'o_grubs',
    'objectifs',
    2,
    ['Exterminateur', 'Exterminator'],
    ['Achève trois larves du Néant.', 'Secure three void grubs.'],
    'grubs>=3'
  ),
  q(
    'o_herald',
    'objectifs',
    1,
    ['Messager', 'Messenger'],
    ['Achève le Héraut.', 'Secure the Herald.'],
    'herald>=1'
  ),
  q(
    'o_atakhan',
    'objectifs',
    3,
    ['Face à Atakhan', 'Facing Atakhan'],
    ['Achève Atakhan.', 'Secure Atakhan.'],
    'atak>=1'
  ),
  q(
    'o_epic4',
    'objectifs',
    4,
    ['Monstrologue', 'Monsterologist'],
    ['Achève quatre monstres épiques.', 'Secure four epic monsters.'],
    'epic>=4'
  ),
  q(
    'o_steal',
    'objectifs',
    4,
    ['Voleur de lumière', 'Light thief'],
    ['Vole un objectif à l’équipe adverse.', 'Steal an objective from the enemy team.'],
    'steal>=1',
    { title: ['Le Voleur', 'The Thief'] }
  ),
  q(
    'o_tow3',
    'objectifs',
    3,
    ['Démolisseur', 'Wrecker'],
    ['Donne le dernier coup à trois tours.', 'Last-hit three towers.'],
    'tow>=3'
  ),
  q(
    'o_towD',
    'objectifs',
    3,
    ['Bélier', 'Battering ram'],
    ['10 000 dégâts aux tours.', '10,000 damage to towers.'],
    'towD>=10000'
  ),
  q(
    'o_inhib',
    'objectifs',
    2,
    ['Brise-porte', 'Gatebreaker'],
    ['Détruis un inhibiteur.', 'Destroy an inhibitor.'],
    'inhib>=1'
  ),
  q(
    'o_clean',
    'objectifs',
    4,
    ['Table rase', 'Clean slate'],
    [
      'Ton équipe détruit les 11 tours adverses et gagne.',
      'Your team destroys all 11 enemy towers and wins.'
    ],
    'tTow>=11 win'
  ),
  q(
    'o_objD',
    'objectifs',
    3,
    ['Dévoreur d’objectifs', 'Objective eater'],
    ['50 000 dégâts aux objectifs.', '50,000 damage to objectives.'],
    'objD>=50000'
  ),

  // --- Roi de la jungle ----------------------------------------------------------------------------
  q(
    'j_clear',
    'jungle',
    2,
    ['Nettoyeur', 'Cleaner'],
    ['150 monstres de la jungle.', '150 jungle monsters.'],
    'jcs>=150',
    { role: 'jungle' }
  ),
  q(
    'j_poach',
    'jungle',
    3,
    ['Braconnier', 'Poacher'],
    ['20 monstres pris dans la jungle adverse.', '20 monsters taken from the enemy jungle.'],
    'ejcs>=20',
    { role: 'jungle' }
  ),
  q(
    'j_owner',
    'jungle',
    5,
    ['Propriétaire terrien', 'Landlord'],
    ['40 monstres pris dans la jungle adverse.', '40 monsters taken from the enemy jungle.'],
    'ejcs>=40',
    { role: 'jungle' }
  ),
  q(
    'j_three',
    'jungle',
    3,
    ['Trois voies, trois cadeaux', 'Three lanes, three gifts'],
    [
      'Participe à une élimination sur chaque voie avant 14 minutes.',
      'Get a takedown in every lane before 14 minutes.'
    ],
    'lanes>=3',
    { role: 'jungle' }
  ),
  q(
    'j_ganks',
    'jungle',
    3,
    ['Gankeur en série', 'Serial ganker'],
    ['Six participations avant 15 minutes.', 'Six takedowns before 15 minutes.'],
    'td15>=6',
    { role: 'jungle' }
  ),
  q(
    'j_invade',
    'jungle',
    3,
    ['Invasion niveau 1', 'Level 1 invade'],
    ['Une participation avant 3 minutes.', 'A takedown before 3 minutes.'],
    'td3>=1',
    { role: 'jungle' }
  ),
  q(
    'j_home',
    'jungle',
    3,
    ['Chez l’ennemi', 'In their house'],
    ['Trois éliminations dans la jungle adverse.', 'Three kills in the enemy jungle.'],
    'kEJ>=3',
    { role: 'jungle' }
  ),
  q(
    'j_duel',
    'jungle',
    3,
    ['Duel de junglers', 'Jungler duel'],
    ['Élimine trois fois le jungler adverse.', 'Kill the enemy jungler three times.'],
    'onJg>=3',
    { role: 'jungle' }
  ),
  q(
    'j_control',
    'jungle',
    3,
    ['Contrôle total', 'Total control'],
    [
      'Deux dragons et trois larves achevés par toi.',
      'Two dragons and three grubs secured by you.'
    ],
    'drag>=2 grubs>=3',
    { role: 'jungle' }
  ),
  q(
    'j_fullclear',
    'jungle',
    3,
    ['Tour complet', 'Full clear'],
    ['65 sbires et monstres à 10 minutes en jungle.', '65 CS at 10 minutes as jungler.'],
    'cs10>=65',
    { role: 'jungle' }
  ),
  q(
    'j_brain',
    'jungle',
    3,
    ['Le cerveau', 'The brain'],
    ['70 % de participation et victoire.', '70% kill participation and a win.'],
    'kp>=70 win',
    { role: 'jungle' }
  ),
  q(
    'j_light',
    'jungle',
    2,
    ['Jungle éclairée', 'Lit jungle'],
    ['1,2 de vision par minute en jungle.', '1.2 vision per minute as jungler.'],
    'vism>=1.2',
    { role: 'jungle' }
  ),
  q(
    'j_hungry',
    'jungle',
    3,
    ['Affamé', 'Hungry'],
    [
      '10 monstres d’avance sur le jungler adverse à 10 minutes.',
      '10 CS ahead of the enemy jungler at 10 minutes.'
    ],
    'csd10>=10',
    { role: 'jungle' }
  ),
  q(
    'j_pits',
    'jungle',
    3,
    ['Seigneur des fosses', 'Lord of the pits'],
    ['Achève trois monstres épiques.', 'Secure three epic monsters.'],
    'epic>=3',
    { role: 'jungle' }
  ),
  q(
    'j_shadow',
    'jungle',
    2,
    ['Fantôme des bois', 'Ghost of the woods'],
    [
      'Aucune mort avant 10 minutes, quatre participations avant 15.',
      'No death before 10 minutes, four takedowns before 15.'
    ],
    'd10=0 td15>=4',
    { role: 'jungle' }
  ),
  q(
    'j_king',
    'jungle',
    4,
    ['Roi incontesté', 'Undisputed king'],
    [
      'Trois victoires d’affilée en jungle avec 60 % de participation.',
      'Three jungle wins in a row with 60% kill participation.'
    ],
    'win kp>=60',
    { role: 'jungle', streak: 3, title: ['Roi de la jungle', 'Jungle King'] }
  ),

  // --- Seigneurs des voies ---------------------------------------------------------------------------
  q(
    't_island',
    'voies',
    2,
    ['L’île du top', 'Top lane island'],
    [
      'Au top : deux éliminations en solo, sans perdre au farm à 10 minutes.',
      'Top: two solo kills, not behind in CS at 10 minutes.'
    ],
    'solo>=2 csd10>=0',
    { role: 'top' }
  ),
  q(
    't_split',
    'voies',
    3,
    ['Split-push', 'Split push'],
    ['Au top : dernier coup sur deux tours.', 'Top: last-hit two towers.'],
    'tow>=2',
    { role: 'top' }
  ),
  q(
    't_tp',
    'voies',
    3,
    ['Atterrissage', 'Landing'],
    [
      'Au top avec Téléportation : participe à des éliminations sur deux voies avant 14 minutes.',
      'Top with Teleport: get takedowns in two lanes before 14 minutes.'
    ],
    'tp=1 lanes>=2',
    { role: 'top' }
  ),
  q(
    't_colossus',
    'voies',
    3,
    ['Colosse du top', 'Top lane colossus'],
    ['Au top : 50 000 dégâts subis et victoire.', 'Top: take 50,000 damage and win.'],
    'taken>=50000 win',
    { role: 'top' }
  ),
  q(
    'm_roam',
    'voies',
    3,
    ['Errance', 'Roamer'],
    [
      'Au milieu : participe à une élimination sur chaque voie avant 14 minutes.',
      'Mid: get a takedown in every lane before 14 minutes.'
    ],
    'lanes>=3',
    { role: 'mid' }
  ),
  q(
    'm_duel',
    'voies',
    3,
    ['Duel au sommet', 'Showdown'],
    [
      'Au milieu : élimine trois fois le mid adverse.',
      'Mid: kill the enemy mid laner three times.'
    ],
    'onMid>=3',
    { role: 'mid' }
  ),
  q(
    'm_waves',
    'voies',
    3,
    ['Vague après vague', 'Wave after wave'],
    ['Au milieu : 15 sbires d’avance à 10 minutes.', 'Mid: 15 CS ahead at 10 minutes.'],
    'csd10>=15',
    { role: 'mid' }
  ),
  q(
    'm_pillar',
    'voies',
    2,
    ['Pilier du milieu', 'Pillar of mid'],
    [
      'Au milieu : 30 % des dégâts de l’équipe et victoire.',
      'Mid: 30% of your team’s damage and a win.'
    ],
    'share>=30 win',
    { role: 'mid' }
  ),
  q(
    'b_sniper',
    'voies',
    3,
    ['Tireur d’élite', 'Sharpshooter'],
    ['Au poste de tireur : 8 sbires et monstres par minute.', 'As bot laner: 8 CS per minute.'],
    'csm>=8',
    { role: 'bot' }
  ),
  q(
    'b_glass',
    'voies',
    3,
    ['Canon protégé', 'Protected cannon'],
    [
      'Au poste de tireur : premier aux dégâts, au plus quatre morts.',
      'As bot laner: top damage, at most four deaths.'
    ],
    'dmgRank=1 d<=4',
    { role: 'bot' }
  ),
  q(
    'b_hyper',
    'voies',
    3,
    ['Hyper carry', 'Hyper carry'],
    [
      'Au poste de tireur : quatre éliminations après 30 minutes et victoire.',
      'As bot laner: four kills after 30 minutes and a win.'
    ],
    'kLate>=4 win',
    { role: 'bot' }
  ),
  q(
    'b_siege',
    'voies',
    2,
    ['Démolition méthodique', 'Methodical demolition'],
    ['Au poste de tireur : participe à cinq tours.', 'As bot laner: take part in five towers.'],
    'towTd>=5',
    { role: 'bot' }
  ),
  q(
    'p_light',
    'voies',
    3,
    ['Gardien de la lumière', 'Keeper of the light'],
    ['En support : 2,5 de vision par minute.', 'As support: 2.5 vision per minute.'],
    'vism>=2.5',
    { role: 'support' }
  ),
  q(
    'p_hands',
    'voies',
    2,
    ['Mille mains', 'A thousand hands'],
    ['En support : 20 assistances.', 'As support: 20 assists.'],
    'a>=20',
    { role: 'support' }
  ),
  q(
    'p_always',
    'voies',
    3,
    ['Toujours là', 'Always there'],
    [
      'En support : 70 % de participation et victoire.',
      'As support: 70% kill participation and a win.'
    ],
    'kp>=70 win',
    { role: 'support' }
  ),
  q(
    'p_shadow',
    'voies',
    3,
    ['Investisseur de l’ombre', 'Shadow investor'],
    ['En support : huit balises de contrôle.', 'As support: eight control wards.'],
    'cw>=8',
    { role: 'support' }
  ),
  q(
    'p_visit',
    'voies',
    3,
    ['Visite surprise', 'Surprise visit'],
    [
      'En support : participe à des éliminations sur deux voies avant 14 minutes.',
      'As support: get takedowns in two lanes before 14 minutes.'
    ],
    'lanes>=2',
    { role: 'support' }
  ),
  q(
    'p_gift',
    'voies',
    3,
    ['Ce kill est pour toi', 'This kill is yours'],
    [
      'En support : aucune élimination, 15 assistances, victoire.',
      'As support: no kills, 15 assists, a win.'
    ],
    'k=0 a>=15 win',
    { role: 'support' }
  ),

  // --- Classes -----------------------------------------------------------------------------------------
  q(
    'tk_wall',
    'tank',
    2,
    ['Mur vivant', 'Living wall'],
    ['Avec un tank : 50 000 dégâts subis.', 'With a tank: take 50,000 damage.'],
    'taken>=50000',
    { tag: 'Tank' }
  ),
  q(
    'tk_lock',
    'tank',
    3,
    ['Verrou', 'Lockdown'],
    [
      'Avec un tank : 50 secondes de contrôle infligé.',
      'With a tank: 50 seconds of crowd control.'
    ],
    'cc>=50',
    { tag: 'Tank' }
  ),
  q(
    'tk_fortress',
    'tank',
    3,
    ['Forteresse', 'Fortress'],
    ['Avec un tank : 70 000 dégâts atténués.', 'With a tank: mitigate 70,000 damage.'],
    'mitig>=70000',
    { tag: 'Tank' }
  ),
  q(
    'tk_front',
    'tank',
    2,
    ['Première ligne', 'Front line'],
    [
      'Avec un tank : 65 % de participation et victoire.',
      'With a tank: 65% kill participation and a win.'
    ],
    'kp>=65 win',
    { tag: 'Tank' }
  ),
  q(
    'tk_scales',
    'tank',
    3,
    ['Écailles d’acier', 'Steel scales'],
    ['Avec un tank : 300 d’armure.', 'With a tank: 300 armor.'],
    'pArm>=300',
    { tag: 'Tank' }
  ),
  q(
    'tk_hp',
    'tank',
    3,
    ['Colosse', 'Colossus'],
    ['Avec un tank : 5 000 PV maximum.', 'With a tank: 5,000 max health.'],
    'pHP>=5000',
    { tag: 'Tank' }
  ),
  q(
    'tk_hits',
    'tank',
    3,
    ['Le tank qui tape', 'The tank that hits'],
    ['Avec un tank : 30 000 dégâts aux champions.', 'With a tank: 30,000 damage to champions.'],
    'dmg>=30000',
    { tag: 'Tank' }
  ),
  q(
    'tk_armored',
    'tank',
    2,
    ['Blindé', 'Armored'],
    [
      'Avec un tank : quatre objets de tank et victoire.',
      'With a tank: four tank items and a win.'
    ],
    'tankIt>=4 win',
    { tag: 'Tank' }
  ),
  q(
    'tk_opener',
    'tank',
    3,
    ['Ouvre-bal', 'Opener'],
    [
      'Avec un tank : un ace d’équipe et 40 secondes de contrôle.',
      'With a tank: a team ace and 40 seconds of crowd control.'
    ],
    'ace>=1 cc>=40',
    { tag: 'Tank' }
  ),
  q(
    'fi_single',
    'combattant',
    2,
    ['Combat singulier', 'Single combat'],
    ['Avec un combattant : trois éliminations en solo.', 'With a fighter: three solo kills.'],
    'solo>=3',
    { tag: 'Fighter' }
  ),
  q(
    'fi_thirst',
    'combattant',
    2,
    ['Soif de combat', 'Battle thirst'],
    [
      'Avec un combattant : 12 000 soins, au plus cinq morts.',
      'With a fighter: 12,000 healing, at most five deaths.'
    ],
    'heal>=12000 d<=5',
    { tag: 'Fighter' }
  ),
  q(
    'fi_walls',
    'combattant',
    3,
    ['Briseur de murs', 'Wall breaker'],
    ['Avec un combattant : 8 000 dégâts aux tours.', 'With a fighter: 8,000 damage to towers.'],
    'towD>=8000',
    { tag: 'Fighter' }
  ),
  q(
    'fi_raw',
    'combattant',
    3,
    ['Puissance brute', 'Raw power'],
    [
      'Avec un combattant : 35 000 dégâts aux champions.',
      'With a fighter: 35,000 damage to champions.'
    ],
    'dmg>=35000',
    { tag: 'Fighter' }
  ),
  q(
    'fi_tornado',
    'combattant',
    3,
    ['Tornade', 'Tornado'],
    ['Avec un combattant : un triplé.', 'With a fighter: a triple kill.'],
    'multi>=3',
    { tag: 'Fighter' }
  ),
  q(
    'fi_late',
    'combattant',
    3,
    ['Duelliste du soir', 'Evening duelist'],
    [
      'Avec un combattant : trois éliminations après 30 minutes et victoire.',
      'With a fighter: three kills after 30 minutes and a win.'
    ],
    'kLate>=3 win',
    { tag: 'Fighter' }
  ),
  q(
    'fi_balance',
    'combattant',
    3,
    ['Équilibre', 'Balance'],
    [
      'Avec un combattant : KDA de 5 et 25 000 dégâts.',
      'With a fighter: KDA of 5 and 25,000 damage.'
    ],
    'kda>=5 dmg>=25000',
    { tag: 'Fighter' }
  ),
  q(
    'fi_gladiator',
    'combattant',
    4,
    ['Gladiateur', 'Gladiator'],
    ['Trois victoires d’affilée avec un combattant.', 'Three wins in a row with a fighter.'],
    'win',
    { tag: 'Fighter', streak: 3 }
  ),
  q(
    'as_blade',
    'assassin',
    3,
    ['Lame silencieuse', 'Silent blade'],
    ['Avec un assassin : quatre éliminations en solo.', 'With an assassin: four solo kills.'],
    'solo>=4',
    { tag: 'Assassin' }
  ),
  q(
    'as_contract',
    'assassin',
    3,
    ['Contrat rempli', 'Contract fulfilled'],
    [
      'Avec un assassin : 12 éliminations, au plus quatre morts.',
      'With an assassin: 12 kills, at most four deaths.'
    ],
    'k>=12 d<=4',
    { tag: 'Assassin' }
  ),
  q(
    'as_target',
    'assassin',
    2,
    ['Cible prioritaire', 'Priority target'],
    [
      'Avec un assassin : élimine trois fois le tireur adverse.',
      'With an assassin: kill the enemy ADC three times.'
    ],
    'onBot>=3',
    { tag: 'Assassin' }
  ),
  q(
    'as_chain',
    'assassin',
    3,
    ['Exécution en chaîne', 'Chain execution'],
    ['Avec un assassin : un triplé.', 'With an assassin: a triple kill.'],
    'multi>=3',
    { tag: 'Assassin' }
  ),
  q(
    'as_ambush',
    'assassin',
    3,
    ['Embuscade', 'Ambush'],
    [
      'Avec un assassin : deux éliminations dans la jungle adverse.',
      'With an assassin: two kills in the enemy jungle.'
    ],
    'kEJ>=2',
    { tag: 'Assassin' }
  ),
  q(
    'as_early',
    'assassin',
    3,
    ['Frappe précoce', 'Early strike'],
    [
      'Avec un assassin : trois éliminations avant 10 minutes.',
      'With an assassin: three kills before 10 minutes.'
    ],
    'k10>=3',
    { tag: 'Assassin' }
  ),
  q(
    'as_elusive',
    'assassin',
    3,
    ['Insaisissable', 'Elusive'],
    [
      'Avec un assassin : sept éliminations sans mourir.',
      'With an assassin: seven kills without dying.'
    ],
    'spree>=7',
    { tag: 'Assassin' }
  ),
  q(
    'as_perfect',
    'assassin',
    4,
    ['Ombre parfaite', 'Perfect shadow'],
    [
      'Avec un assassin : huit éliminations, au plus une mort.',
      'With an assassin: eight kills, at most one death.'
    ],
    'k>=8 d<=1',
    { tag: 'Assassin' }
  ),
  q(
    'mg_torrent',
    'mage',
    3,
    ['Torrent arcanique', 'Arcane torrent'],
    ['Avec un mage : 35 000 dégâts magiques.', 'With a mage: 35,000 magic damage.'],
    'dmgM>=35000',
    { tag: 'Mage' }
  ),
  q(
    'mg_heart',
    'mage',
    3,
    ['Cœur de l’équipe', 'Heart of the team'],
    ['Avec un mage : 35 % des dégâts de l’équipe.', 'With a mage: 35% of your team’s damage.'],
    'share>=35',
    { tag: 'Mage' }
  ),
  q(
    'mg_overload',
    'mage',
    3,
    ['Surcharge', 'Overload'],
    ['Avec un mage : 600 de puissance.', 'With a mage: 600 ability power.'],
    'pAP>=600',
    { tag: 'Mage' }
  ),
  q(
    'mg_endless',
    'mage',
    3,
    ['Incantation sans fin', 'Endless casting'],
    ['Avec un mage : 100 d’accélération de compétence.', 'With a mage: 100 ability haste.'],
    'pHaste>=100',
    { tag: 'Mage' }
  ),
  q(
    'mg_blast',
    'mage',
    3,
    ['Explosion', 'Blast'],
    ['Avec un mage : un triplé.', 'With a mage: a triple kill.'],
    'multi>=3',
    { tag: 'Mage' }
  ),
  q(
    'mg_control',
    'mage',
    2,
    ['Contrôle des foules', 'Crowd control'],
    ['Avec un mage : 40 secondes de contrôle.', 'With a mage: 40 seconds of crowd control.'],
    'cc>=40',
    { tag: 'Mage' }
  ),
  q(
    'mg_safe',
    'mage',
    4,
    ['Artillerie prudente', 'Careful artillery'],
    [
      'Avec un mage : 30 000 dégâts, au plus deux morts.',
      'With a mage: 30,000 damage, at most two deaths.'
    ],
    'dmg>=30000 d<=2',
    { tag: 'Mage' }
  ),
  q(
    'mg_library',
    'mage',
    3,
    ['Bibliothèque', 'Library'],
    [
      'Avec un mage : cinq objets de puissance et victoire.',
      'With a mage: five ability power items and a win.'
    ],
    'apIt>=5 win',
    { tag: 'Mage' }
  ),
  q(
    'mk_hand',
    'tireur',
    3,
    ['Main sûre', 'Steady hand'],
    ['Avec un tireur : 8,5 sbires et monstres par minute.', 'With a marksman: 8.5 CS per minute.'],
    'csm>=8.5',
    { tag: 'Marksman' }
  ),
  q(
    'mk_crit',
    'tireur',
    2,
    ['Critique !', 'Critical!'],
    ['Avec un tireur : un coup critique de 1 200.', 'With a marksman: a 1,200 critical strike.'],
    'crit>=1200',
    { tag: 'Marksman' }
  ),
  q(
    'mk_gun',
    'tireur',
    3,
    ['Mitrailleuse', 'Machine gun'],
    ['Avec un tireur : 2,2 de vitesse d’attaque.', 'With a marksman: 2.2 attack speed.'],
    'pAS>=2.2',
    { tag: 'Marksman' }
  ),
  q(
    'mk_rain',
    'tireur',
    3,
    ['Pluie de balles', 'Bullet rain'],
    [
      'Avec un tireur : 40 000 dégâts aux champions.',
      'With a marksman: 40,000 damage to champions.'
    ],
    'dmg>=40000',
    { tag: 'Marksman' }
  ),
  q(
    'mk_reach',
    'tireur',
    3,
    ['Hors de portée', 'Out of reach'],
    [
      'Avec un tireur : au plus deux morts et 25 000 dégâts.',
      'With a marksman: at most two deaths and 25,000 damage.'
    ],
    'd<=2 dmg>=25000',
    { tag: 'Marksman' }
  ),
  q(
    'mk_quadra',
    'tireur',
    4,
    ['Nettoyage', 'Cleanup'],
    ['Avec un tireur : un quadruplé.', 'With a marksman: a quadra kill.'],
    'multi>=4',
    { tag: 'Marksman' }
  ),
  q(
    'mk_siege',
    'tireur',
    3,
    ['Siège', 'Siege'],
    ['Avec un tireur : 10 000 dégâts aux tours.', 'With a marksman: 10,000 damage to towers.'],
    'towD>=10000',
    { tag: 'Marksman' }
  ),
  q(
    'mk_range',
    'tireur',
    3,
    ['Longue portée', 'Long range'],
    ['Avec un tireur : 700 de portée d’attaque.', 'With a marksman: 700 attack range.'],
    'pRange>=700',
    { tag: 'Marksman' }
  ),
  q(
    'mk_last',
    'tireur',
    3,
    ['Ultime rempart', 'Last stand'],
    [
      'Avec un tireur : quatre éliminations après 30 minutes et victoire.',
      'With a marksman: four kills after 30 minutes and a win.'
    ],
    'kLate>=4 win',
    { tag: 'Marksman' }
  ),
  q(
    'su_angel',
    'support',
    2,
    ['Ange gardien', 'Guardian angel'],
    [
      'Avec un support : 20 assistances, au plus quatre morts.',
      'With a support: 20 assists, at most four deaths.'
    ],
    'a>=20 d<=4',
    { tag: 'Support' }
  ),
  q(
    'su_spring',
    'support',
    3,
    ['Source de vie', 'Wellspring'],
    ['Avec un support : 12 000 soins.', 'With a support: 12,000 healing.'],
    'heal>=12000',
    { tag: 'Support' }
  ),
  q(
    'su_sentinel',
    'support',
    3,
    ['Sentinelle', 'Sentinel'],
    ['Avec un support : score de vision de 70.', 'With a support: vision score of 70.'],
    'vis>=70',
    { tag: 'Support' }
  ),
  q(
    'su_jailer',
    'support',
    3,
    ['Geôlier', 'Jailer'],
    ['Avec un support : 50 secondes de contrôle.', 'With a support: 50 seconds of crowd control.'],
    'cc>=50',
    { tag: 'Support' }
  ),
  q(
    'su_soul',
    'support',
    3,
    ['Âme de l’équipe', 'Soul of the team'],
    ['Avec un support : 75 % de participation.', 'With a support: 75% kill participation.'],
    'kp>=75',
    { tag: 'Support' }
  ),
  q(
    'su_sweeper',
    'support',
    3,
    ['Balayeur', 'Sweeper'],
    ['Avec un support : détruis 10 balises.', 'With a support: destroy 10 wards.'],
    'wk>=10',
    { tag: 'Support' }
  ),
  q(
    'su_peace',
    'support',
    3,
    ['Pacifiste', 'Pacifist'],
    [
      'Avec un support : aucune élimination, 20 assistances, victoire.',
      'With a support: no kills, 20 assists, a win.'
    ],
    'k=0 a>=20 win',
    { tag: 'Support' }
  ),
  q(
    'su_tempo',
    'support',
    2,
    ['Cadence', 'Tempo'],
    ['Avec un support : 80 d’accélération de compétence.', 'With a support: 80 ability haste.'],
    'pHaste>=80',
    { tag: 'Support' }
  ),

  // --- Hors de ta zone -----------------------------------------------------------------------------------
  q(
    'e_new',
    'exil',
    1,
    ['Nouvelle tête', 'New face'],
    ['Joue un champion que tu n’as jamais joué.', 'Play a champion you have never played.'],
    'newc=1'
  ),
  q(
    'e_newwin',
    'exil',
    3,
    ['Coup d’essai, coup de maître', 'Beginner’s luck'],
    [
      'Gagne avec un champion que tu n’avais jamais joué.',
      'Win with a champion you had never played.'
    ],
    'newc=1 win'
  ),
  q(
    'e_explorer',
    'exil',
    3,
    ['Explorateur', 'Explorer'],
    ['Joue cinq champions jamais joués avant.', 'Play five champions never played before.'],
    'newc=1',
    { distinct: ['champ', 5] }
  ),
  q(
    'e_voyager',
    'exil',
    5,
    ['Grand voyageur', 'Great voyager'],
    [
      'Gagne avec quinze champions jamais joués avant.',
      'Win with fifteen champions never played before.'
    ],
    'newc=1 win',
    { distinct: ['champ', 15], title: ['Grand voyageur', 'Great voyager'] }
  ),
  q(
    'e_air',
    'exil',
    2,
    ['Changement d’air', 'Change of scenery'],
    ['Gagne hors de ton poste habituel.', 'Win off your usual position.'],
    'offRole=1 win'
  ),
  q(
    'e_air3',
    'exil',
    3,
    ['Polyvalence', 'Versatility'],
    ['Gagne trois parties hors de ton poste habituel.', 'Win three games off your usual position.'],
    'offRole=1 win',
    { n: 3 }
  ),
  q(
    'e_rock',
    'exil',
    3,
    ['Le roc au milieu', 'Rock in the middle'],
    ['Gagne au milieu avec un tank.', 'Win in mid with a tank.'],
    'win',
    { role: 'mid', tag: 'Tank' }
  ),
  q(
    'e_wizard',
    'exil',
    3,
    ['Sorcier des bois', 'Wizard of the woods'],
    ['Gagne en jungle avec un mage.', 'Win in the jungle with a mage.'],
    'win',
    { role: 'jungle', tag: 'Mage' }
  ),
  q(
    'e_guard',
    'exil',
    3,
    ['Le tireur qui protège', 'The protective marksman'],
    ['Gagne en support avec un tireur.', 'Win as support with a marksman.'],
    'win',
    { role: 'support', tag: 'Marksman' }
  ),
  q(
    'e_supreally',
    'exil',
    3,
    ['Support… vraiment ?', 'Support… really?'],
    [
      'En support avec un assassin : huit éliminations.',
      'As support with an assassin: eight kills.'
    ],
    'k>=8',
    { role: 'support', tag: 'Assassin' }
  ),
  q(
    'e_melee',
    'exil',
    3,
    ['Corps à corps', 'Up close'],
    ['Gagne au poste de tireur avec un combattant.', 'Win as bot laner with a fighter.'],
    'win',
    { role: 'bot', tag: 'Fighter' }
  ),
  q(
    'e_flower',
    'exil',
    4,
    ['Fleur du top', 'Top lane flower'],
    ['Gagne au top avec un champion de support.', 'Win top with a support champion.'],
    'win',
    { role: 'top', tag: 'Support' }
  ),
  q(
    'e_assassin_jg',
    'exil',
    2,
    ['Prédateur', 'Predator'],
    ['Gagne en jungle avec un assassin.', 'Win in the jungle with an assassin.'],
    'win',
    { role: 'jungle', tag: 'Assassin' }
  ),
  q(
    'e_classes',
    'exil',
    4,
    ['Six vies', 'Six lives'],
    ['Gagne avec les six classes.', 'Win with all six classes.'],
    'win',
    { distinct: ['tag', 6] }
  ),

  // --- Défis maudits -----------------------------------------------------------------------------------
  q(
    'x_barefoot',
    'maudit',
    3,
    ['Pieds nus', 'Barefoot'],
    ['Gagne sans bottes une partie de 20 minutes ou plus.', 'Win a 20+ minute game without boots.'],
    'boots=0 win dur>=20',
    { cursed: true, notChamp: 'Cassiopeia' }
  ),
  q(
    'x_noflash',
    'maudit',
    2,
    ['Sans filet', 'No safety net'],
    ['Gagne sans Saut éclair.', 'Win without Flash.'],
    'flash=0 win',
    { cursed: true }
  ),
  q(
    'x_kamikaze',
    'maudit',
    3,
    ['Kamikaze', 'Kamikaze'],
    ['Gagne avec Fantôme et Embrasement.', 'Win with Ghost and Ignite.'],
    'ghost=1 ignite=1 win',
    { cursed: true }
  ),
  q(
    'x_smitelane',
    'maudit',
    3,
    ['Châtiment en voie', 'Lane smite'],
    ['Gagne avec Châtiment, hors jungle.', 'Win with Smite, outside the jungle.'],
    'smite=1 win',
    { cursed: true, role: ['top', 'mid', 'bot', 'support'] }
  ),
  q(
    'x_hoard',
    'maudit',
    2,
    ['Le dragon avare', 'The greedy dragon'],
    [
      'Garde 4 000 or en poche à un moment de la partie.',
      'Hold 4,000 unspent gold at some point in the game.'
    ],
    'pGold>=4000',
    { cursed: true }
  ),
  q(
    'x_glass',
    'maudit',
    4,
    ['Canon de verre', 'Glass cannon'],
    [
      'Niveau 14 ou plus sans dépasser 2 000 PV maximum, et huit éliminations.',
      'Level 14+ without ever exceeding 2,000 max health, and eight kills.'
    ],
    'lvl>=14 pHP<=2000 k>=8',
    { cursed: true }
  ),
  q(
    'x_armored_mm',
    'maudit',
    4,
    ['Tireur blindé', 'Armored marksman'],
    ['Gagne avec un tireur et trois objets de tank.', 'Win with a marksman and three tank items.'],
    'tankIt>=3 win',
    { cursed: true, tag: 'Marksman' }
  ),
  q(
    'x_tank_mage',
    'maudit',
    4,
    ['Mage en armure', 'Armored mage'],
    ['Gagne avec un mage et trois objets de tank.', 'Win with a mage and three tank items.'],
    'tankIt>=3 win',
    { cursed: true, tag: 'Mage' }
  ),
  q(
    'x_peaceful_mm',
    'maudit',
    4,
    ['Tireur pacifiste', 'Pacifist marksman'],
    [
      'Gagne avec un tireur sans aucune élimination, avec 10 assistances.',
      'Win with a marksman with no kills and 10 assists.'
    ],
    'k=0 a>=10 win',
    { cursed: true, tag: 'Marksman' }
  ),
  q(
    'x_captain',
    'maudit',
    3,
    ['Capitaine support', 'Captain support'],
    ['Gagne en support avec Teemo.', 'Win as support with Teemo.'],
    'win',
    { cursed: true, role: 'support', champ: 'Teemo' }
  ),
  q(
    'x_blind',
    'maudit',
    3,
    ['À l’aveugle', 'Blindfolded'],
    [
      'Gagne en posant au plus deux balises (20 minutes ou plus).',
      'Win placing at most two wards (20+ minutes).'
    ],
    'wards<=2 win dur>=20',
    { cursed: true }
  ),
  q(
    'x_heresy',
    'maudit',
    4,
    ['Hérésie', 'Heresy'],
    [
      'Gagne avec un tireur et trois objets de puissance.',
      'Win with a marksman and three ability power items.'
    ],
    'apIt>=3 win',
    { cursed: true, tag: 'Marksman' }
  ),
  q(
    'x_minimal',
    'maudit',
    4,
    ['Minimaliste', 'Minimalist'],
    [
      'Gagne une partie de 25 minutes ou plus avec au plus un objet légendaire.',
      'Win a 25+ minute game with at most one legendary item.'
    ],
    'leg<=1 dur>=25 win',
    { cursed: true }
  ),
  q(
    'x_tank_ad',
    'maudit',
    3,
    ['Tank sans armure', 'Tank without armor'],
    [
      'Gagne avec un tank et quatre objets de dégâts d’attaque.',
      'Win with a tank and four attack damage items.'
    ],
    'adIt>=4 win',
    { cursed: true, tag: 'Tank' }
  ),

  // --- Collectionneur ----------------------------------------------------------------------------------
  q(
    'co_5',
    'collection',
    2,
    ['Petite collection', 'Small collection'],
    ['Gagne avec cinq champions différents.', 'Win with five different champions.'],
    'win',
    { distinct: ['champ', 5] }
  ),
  q(
    'co_15',
    'collection',
    3,
    ['Belle collection', 'Fine collection'],
    ['Gagne avec quinze champions différents.', 'Win with fifteen different champions.'],
    'win',
    { distinct: ['champ', 15] }
  ),
  q(
    'co_30',
    'collection',
    4,
    ['Musée', 'Museum'],
    ['Gagne avec trente champions différents.', 'Win with thirty different champions.'],
    'win',
    { distinct: ['champ', 30] }
  ),
  q(
    'co_60',
    'collection',
    5,
    ['Panthéon', 'Pantheon'],
    ['Gagne avec soixante champions différents.', 'Win with sixty different champions.'],
    'win',
    { distinct: ['champ', 60], title: ['Collectionneur', 'Collector'] }
  ),
  q(
    'co_roles',
    'collection',
    4,
    ['Polyvalent', 'All-rounder'],
    ['Gagne aux cinq postes.', 'Win in all five positions.'],
    'win',
    { distinct: ['role', 5], title: ['Polyvalent', 'All-rounder'] }
  ),
  q(
    'co_runes',
    'collection',
    4,
    ['Runologue', 'Runologist'],
    ['Gagne avec huit clés de voûte différentes.', 'Win with eight different keystones.'],
    'win',
    { distinct: ['ks', 8] }
  ),
  q(
    'co_pentas',
    'collection',
    5,
    ['Pentas en série', 'Serial pentas'],
    ['Un pentakill avec deux champions différents.', 'A pentakill with two different champions.'],
    'multi>=5',
    { distinct: ['champ', 2] }
  ),
  q(
    'co_sig10',
    'collection',
    4,
    ['Spécialiste', 'Specialist'],
    ['Réussis dix défis signature.', 'Complete ten signature challenges.'],
    '',
    { quests: ['signature', 10] }
  ),
  q(
    'co_sig30',
    'collection',
    5,
    ['Maître de tous les styles', 'Master of all styles'],
    ['Réussis trente défis signature.', 'Complete thirty signature challenges.'],
    '',
    { quests: ['signature', 30], title: ['Maître des styles', 'Master of Styles'] }
  ),
  q(
    'co_cursed',
    'collection',
    4,
    ['Maudit', 'Cursed'],
    ['Réussis cinq défis maudits.', 'Complete five cursed challenges.'],
    '',
    { quests: ['maudit', 5], title: ['Le Maudit', 'The Cursed'] }
  ),

  // --- Marathon -----------------------------------------------------------------------------------------
  q(
    'ma_k100',
    'marathon',
    2,
    ['Cent têtes', 'A hundred heads'],
    ['100 éliminations au total.', '100 kills in total.'],
    '',
    { sum: ['k', 100] }
  ),
  q(
    'ma_k500',
    'marathon',
    4,
    ['Cinq cents têtes', 'Five hundred heads'],
    ['500 éliminations au total.', '500 kills in total.'],
    '',
    { sum: ['k', 500] }
  ),
  q(
    'ma_k1500',
    'marathon',
    5,
    ['Fléau de la Faille', 'Scourge of the Rift'],
    ['1 500 éliminations au total.', '1,500 kills in total.'],
    '',
    { sum: ['k', 1500], title: ['Fléau de la Faille', 'Scourge of the Rift'] }
  ),
  q(
    'ma_a500',
    'marathon',
    3,
    ['Toujours un coup de main', 'Always a helping hand'],
    ['500 assistances au total.', '500 assists in total.'],
    '',
    { sum: ['a', 500] }
  ),
  q(
    'ma_cs10k',
    'marathon',
    3,
    ['Dix mille sbires', 'Ten thousand minions'],
    ['10 000 sbires et monstres au total.', '10,000 CS in total.'],
    '',
    { sum: ['cs', 10000] }
  ),
  q(
    'ma_cs50k',
    'marathon',
    5,
    ['Fin de la famine', 'End of famine'],
    ['50 000 sbires et monstres au total.', '50,000 CS in total.'],
    '',
    { sum: ['cs', 50000] }
  ),
  q(
    'ma_wards',
    'marathon',
    3,
    ['Forêt de balises', 'Forest of wards'],
    ['500 balises posées au total.', '500 wards placed in total.'],
    '',
    { sum: ['wards', 500] }
  ),
  q(
    'ma_drag',
    'marathon',
    4,
    ['Cimetière de dragons', 'Dragon graveyard'],
    ['50 dragons achevés au total.', '50 dragons secured in total.'],
    '',
    { sum: ['drag', 50] }
  ),
  q(
    'ma_baron',
    'marathon',
    4,
    ['Collection de Barons', 'Baron collection'],
    ['20 Barons achevés au total.', '20 Barons secured in total.'],
    '',
    { sum: ['baron', 20] }
  ),
  q(
    'ma_towers',
    'marathon',
    3,
    ['Promoteur immobilier', 'Property developer'],
    ['Participe à 50 tours au total.', 'Take part in 50 towers in total.'],
    '',
    { sum: ['towTd', 50] }
  ),
  q(
    'ma_dmg',
    'marathon',
    4,
    ['Un million', 'One million'],
    ['1 000 000 dégâts aux champions au total.', '1,000,000 damage to champions in total.'],
    '',
    { sum: ['dmg', 1000000] }
  ),
  q(
    'ma_win50',
    'marathon',
    4,
    ['Cinquante victoires', 'Fifty wins'],
    ['50 victoires.', '50 wins.'],
    'win',
    { n: 50 }
  ),
  q(
    'ma_win200',
    'marathon',
    5,
    ['Deux cents victoires', 'Two hundred wins'],
    ['200 victoires.', '200 wins.'],
    'win',
    { n: 200, title: ['Conquérant', 'Conqueror'] }
  ),
  q('ma_games', 'marathon', 4, ['Centurion', 'Centurion'], ['100 parties.', '100 games.'], '', {
    n: 100,
    title: ['Centurion', 'Centurion']
  }),
  q(
    'ma_heal',
    'marathon',
    4,
    ['Infirmerie', 'Infirmary'],
    ['500 000 soins au total.', '500,000 healing in total.'],
    '',
    { sum: ['heal', 500000] }
  ),
  q(
    'ma_vision',
    'marathon',
    4,
    ['Archiviste', 'Archivist'],
    ['2 000 de score de vision au total.', '2,000 vision score in total.'],
    '',
    { sum: ['vis', 2000] }
  ),

  // --- Secrets ----------------------------------------------------------------------------------------------
  q(
    'sx_undead',
    'secret',
    3,
    ['Mort-vivant', 'Undead'],
    ['Élimine un champion pendant que tu es mort.', 'Kill a champion while you are dead.'],
    'wd>=1',
    { secret: true }
  ),
  q(
    'sx_vengeful',
    'secret',
    5,
    ['Fantôme vengeur', 'Vengeful ghost'],
    ['Trois éliminations pendant que tu es mort.', 'Three kills while you are dead.'],
    'wd>=3',
    { secret: true, title: ['Fantôme vengeur', 'Vengeful Ghost'] }
  ),
  q(
    'sx_444',
    'secret',
    3,
    ['Quatre, quatre, quatre', 'Four, four, four'],
    ['Exactement 4 éliminations, 4 morts, 4 assistances.', 'Exactly 4 kills, 4 deaths, 4 assists.'],
    'k=4 d=4 a=4',
    { secret: true }
  ),
  q(
    'sx_tourist',
    'secret',
    3,
    ['Le touriste', 'The tourist'],
    ['0/0/0 dans une victoire de 20 minutes ou plus.', '0/0/0 in a win of 20 minutes or more.'],
    'k=0 d=0 a=0 win dur>=20',
    { secret: true }
  ),
  q(
    'sx_fast',
    'secret',
    3,
    ['Expéditif', 'Expeditious'],
    ['Gagne en 20 minutes ou moins.', 'Win in 20 minutes or less.'],
    'win dur<=20',
    { secret: true }
  ),
  q(
    'sx_marathon',
    'secret',
    3,
    ['Marathonien', 'Marathoner'],
    ['Une partie de 50 minutes ou plus.', 'A game of 50 minutes or more.'],
    'dur>=50',
    { secret: true }
  ),
  q(
    'sx_crit',
    'secret',
    4,
    ['Coup de massue', 'Sledgehammer'],
    ['Un coup critique de 2 500.', 'A 2,500 critical strike.'],
    'crit>=2500',
    { secret: true }
  ),
  q(
    'sx_light',
    'secret',
    4,
    ['Vitesse lumière', 'Light speed'],
    ['1 000 de vitesse de déplacement.', '1,000 move speed.'],
    'pMS>=1000',
    { secret: true }
  ),
  q(
    'sx_fountain',
    'secret',
    4,
    ['Dans la fontaine', 'In the fountain'],
    ['Cinq éliminations dans la base adverse.', 'Five kills in the enemy base.'],
    'kEB>=5',
    { secret: true }
  ),
  q(
    'sx_pentaloss',
    'secret',
    5,
    ['Penta pour rien', 'Penta for nothing'],
    ['Un pentakill… dans une défaite.', 'A pentakill… in a loss.'],
    'multi>=5 loss',
    { secret: true }
  ),
  q(
    'sx_feast',
    'secret',
    5,
    ['Festin de dragons', 'Dragon feast'],
    ['Achève cinq dragons toi-même.', 'Secure five dragons yourself.'],
    'drag>=5',
    { secret: true }
  ),
  q(
    'sx_nightmare',
    'secret',
    4,
    ['Cauchemar du jungler', 'Jungler’s nightmare'],
    ['Élimine cinq fois le jungler adverse.', 'Kill the enemy jungler five times.'],
    'onJg>=5',
    { secret: true }
  ),
  q(
    'sx_despite',
    'secret',
    2,
    ['Victoire malgré tout', 'Victory despite it all'],
    ['Gagne en mourant au moins 12 fois.', 'Win while dying at least 12 times.'],
    'd>=12 win',
    { secret: true }
  ),
  q(
    'sx_bad_luck',
    'secret',
    3,
    ['Héros malchanceux', 'Unlucky hero'],
    ['Perds avec un KDA de 8 et 10 éliminations.', 'Lose with a KDA of 8 and 10 kills.'],
    'loss kda>=8 k>=10',
    { secret: true }
  ),
  q(
    'sx_smite_war',
    'secret',
    4,
    ['Guerre des Châtiments', 'Smite war'],
    ['Vole deux objectifs dans la même partie.', 'Steal two objectives in the same game.'],
    'steal>=2',
    { secret: true }
  )
]

// --- Épopées : chapitres débloqués les uns après les autres -----------------------------------------
function chain(
  prefix: string,
  steps: {
    name: [string, string]
    lore: [string, string]
    c: string
    tier: 1 | 2 | 3 | 4 | 5
    o?: Parameters<typeof q>[6]
  }[],
  title: [string, string]
): Quest[] {
  return steps.map((s, i) =>
    q(`${prefix}${i + 1}`, 'epopee', s.tier, s.name, s.lore, s.c, {
      ...s.o,
      ...(i > 0 ? { after: `${prefix}${i}` } : {}),
      ...(i === steps.length - 1 ? { title } : {})
    })
  )
}

/** Champions du Néant. */
const VOID = [
  'Chogath',
  'Khazix',
  'KogMaw',
  'Velkoz',
  'RekSai',
  'Kassadin',
  'Malzahar',
  'Kaisa',
  'Belveth'
]

const EPICS: Quest[] = [
  ...chain(
    'ep_world',
    [
      {
        tier: 2,
        name: ['Le tour du monde I : les hauteurs', 'Around the world I: the heights'],
        lore: [
          'Ton voyage commence au sommet de la carte. Gagne au top.',
          'Your journey starts at the top of the map. Win top.'
        ],
        c: 'win',
        o: { role: 'top' }
      },
      {
        tier: 2,
        name: ['Le tour du monde II : les bois', 'Around the world II: the woods'],
        lore: [
          'Les monstres t’attendent. Gagne en jungle.',
          'The monsters await. Win in the jungle.'
        ],
        c: 'win',
        o: { role: 'jungle' }
      },
      {
        tier: 2,
        name: ['Le tour du monde III : le cœur', 'Around the world III: the heart'],
        lore: ['Au centre de tout. Gagne au milieu.', 'At the center of everything. Win mid.'],
        c: 'win',
        o: { role: 'mid' }
      },
      {
        tier: 2,
        name: ['Le tour du monde IV : la voie du bas', 'Around the world IV: the bottom lane'],
        lore: [
          'Le tireur porte l’équipe. Gagne au poste de tireur.',
          'The marksman carries the team. Win as bot laner.'
        ],
        c: 'win',
        o: { role: 'bot' }
      },
      {
        tier: 3,
        name: [
          'Le tour du monde V : l’ombre du tireur',
          'Around the world V: the marksman’s shadow'
        ],
        lore: ['Dernière étape : gagne en support.', 'Final stop: win as support.'],
        c: 'win',
        o: { role: 'support' }
      }
    ],
    ['Globe-trotteur', 'Globetrotter']
  ),
  ...chain(
    'ep_dragon',
    [
      {
        tier: 1,
        name: ['Le Dragonnier I : l’œuf', 'Dragon rider I: the egg'],
        lore: ['Achève ton premier dragon de l’épopée.', 'Secure the first dragon of the epic.'],
        c: 'drag>=1'
      },
      {
        tier: 2,
        name: ['Le Dragonnier II : la couvée', 'Dragon rider II: the brood'],
        lore: ['Deux dragons et la victoire.', 'Two dragons and the win.'],
        c: 'drag>=2 win'
      },
      {
        tier: 3,
        name: ['Le Dragonnier III : l’âme', 'Dragon rider III: the soul'],
        lore: [
          'Ton équipe prend l’âme, dont deux dragons de ta main.',
          'Your team takes the soul, two dragons by your hand.'
        ],
        c: 'soul=1 drag>=2'
      },
      {
        tier: 4,
        name: ['Le Dragonnier IV : l’ancestral', 'Dragon rider IV: the elder'],
        lore: ['Achève le dragon ancestral et gagne.', 'Secure the Elder dragon and win.'],
        c: 'elder>=1 win'
      }
    ],
    ['Dragonnier', 'Dragon Rider']
  ),
  ...chain(
    'ep_light',
    [
      {
        tier: 1,
        name: ['De l’ombre à la lumière I', 'From shadow to light I'],
        lore: ['Un score de vision de 30.', 'A vision score of 30.'],
        c: 'vis>=30'
      },
      {
        tier: 2,
        name: ['De l’ombre à la lumière II', 'From shadow to light II'],
        lore: ['1,5 de vision par minute.', '1.5 vision per minute.'],
        c: 'vism>=1.5'
      },
      {
        tier: 3,
        name: ['De l’ombre à la lumière III', 'From shadow to light III'],
        lore: [
          'Huit balises détruites et quatre balises de contrôle.',
          'Eight wards destroyed and four control wards.'
        ],
        c: 'wk>=8 cw>=4'
      },
      {
        tier: 4,
        name: ['De l’ombre à la lumière IV', 'From shadow to light IV'],
        lore: ['2,5 de vision par minute et la victoire.', '2.5 vision per minute and the win.'],
        c: 'vism>=2.5 win'
      }
    ],
    ['Porteur de lumière', 'Lightbearer']
  ),
  ...chain(
    'ep_glad',
    [
      {
        tier: 1,
        name: ['Le Gladiateur I : l’arène', 'The Gladiator I: the arena'],
        lore: ['Une élimination en solo.', 'One solo kill.'],
        c: 'solo>=1'
      },
      {
        tier: 2,
        name: ['Le Gladiateur II : la foule', 'The Gladiator II: the crowd'],
        lore: ['Deux éliminations en solo et la victoire.', 'Two solo kills and the win.'],
        c: 'solo>=2 win'
      },
      {
        tier: 3,
        name: ['Le Gladiateur III : le champion', 'The Gladiator III: the champion'],
        lore: ['Quatre éliminations en solo.', 'Four solo kills.'],
        c: 'solo>=4'
      },
      {
        tier: 4,
        name: ['Le Gladiateur IV : la liberté', 'The Gladiator IV: freedom'],
        lore: [
          'Trois éliminations en solo, au plus deux morts, victoire.',
          'Three solo kills, at most two deaths, a win.'
        ],
        c: 'solo>=3 d<=2 win'
      }
    ],
    ['Gladiateur', 'Gladiator']
  ),
  ...chain(
    'ep_midas',
    [
      {
        tier: 1,
        name: ['Midas I : la première pièce', 'Midas I: the first coin'],
        lore: ['400 or par minute.', '400 gold per minute.'],
        c: 'gpm>=400'
      },
      {
        tier: 2,
        name: ['Midas II : la bourse', 'Midas II: the purse'],
        lore: ['450 or par minute et la victoire.', '450 gold per minute and the win.'],
        c: 'gpm>=450 win'
      },
      {
        tier: 3,
        name: ['Midas III : le trésor', 'Midas III: the treasure'],
        lore: ['18 000 or gagnés.', '18,000 gold earned.'],
        c: 'gold>=18000'
      },
      {
        tier: 4,
        name: ['Midas IV : le toucher d’or', 'Midas IV: the golden touch'],
        lore: ['550 or par minute.', '550 gold per minute.'],
        c: 'gpm>=550'
      }
    ],
    ['Midas', 'Midas']
  ),
  ...chain(
    'ep_wall',
    [
      {
        tier: 1,
        name: ['L’Inébranlable I', 'The Unshakable I'],
        lore: ['Au plus trois morts, victoire.', 'At most three deaths, a win.'],
        c: 'd<=3 win'
      },
      {
        tier: 2,
        name: ['L’Inébranlable II', 'The Unshakable II'],
        lore: [
          'Au plus deux morts en encaissant 30 000 dégâts.',
          'At most two deaths while taking 30,000 damage.'
        ],
        c: 'd<=2 taken>=30000'
      },
      {
        tier: 3,
        name: ['L’Inébranlable III', 'The Unshakable III'],
        lore: [
          'Aucune mort dans une partie de 25 minutes ou plus.',
          'No death in a game of 25 minutes or more.'
        ],
        c: 'd=0 dur>=25'
      },
      {
        tier: 5,
        name: ['L’Inébranlable IV', 'The Unshakable IV'],
        lore: [
          'Aucune mort, victoire, 30 minutes ou plus.',
          'No death, a win, 30 minutes or more.'
        ],
        c: 'd=0 win dur>=30'
      }
    ],
    ['L’Inébranlable', 'The Unshakable']
  ),
  ...chain(
    'ep_schools',
    [
      {
        tier: 2,
        name: ['Les six écoles I : le bouclier', 'The six schools I: the shield'],
        lore: ['Gagne avec un tank.', 'Win with a tank.'],
        c: 'win',
        o: { tag: 'Tank' }
      },
      {
        tier: 2,
        name: ['Les six écoles II : l’épée', 'The six schools II: the sword'],
        lore: ['Gagne avec un combattant.', 'Win with a fighter.'],
        c: 'win',
        o: { tag: 'Fighter' }
      },
      {
        tier: 2,
        name: ['Les six écoles III : la dague', 'The six schools III: the dagger'],
        lore: ['Gagne avec un assassin.', 'Win with an assassin.'],
        c: 'win',
        o: { tag: 'Assassin' }
      },
      {
        tier: 2,
        name: ['Les six écoles IV : le grimoire', 'The six schools IV: the grimoire'],
        lore: ['Gagne avec un mage.', 'Win with a mage.'],
        c: 'win',
        o: { tag: 'Mage' }
      },
      {
        tier: 2,
        name: ['Les six écoles V : l’arc', 'The six schools V: the bow'],
        lore: ['Gagne avec un tireur.', 'Win with a marksman.'],
        c: 'win',
        o: { tag: 'Marksman' }
      },
      {
        tier: 3,
        name: ['Les six écoles VI : le cœur', 'The six schools VI: the heart'],
        lore: ['Gagne avec un support.', 'Win with a support.'],
        c: 'win',
        o: { tag: 'Support' }
      }
    ],
    ['Maître des six écoles', 'Master of the Six Schools']
  ),
  ...chain(
    'ep_zaun',
    [
      {
        tier: 1,
        name: ['La traque de Zaun I : l’odeur du sang', 'The hunt of Zaun I: the scent of blood'],
        lore: ['Joue Warwick.', 'Play Warwick.'],
        c: '',
        o: { champ: 'Warwick' }
      },
      {
        tier: 2,
        name: ['La traque de Zaun II : la soif', 'The hunt of Zaun II: the thirst'],
        lore: ['Avec Warwick : 15 000 soins.', 'With Warwick: 15,000 healing.'],
        c: 'heal>=15000',
        o: { champ: 'Warwick' }
      },
      {
        tier: 3,
        name: ['La traque de Zaun III : la meute', 'The hunt of Zaun III: the pack'],
        lore: [
          'Avec Warwick : 650 de vitesse de déplacement et six éliminations.',
          'With Warwick: 650 move speed and six kills.'
        ],
        c: 'pMS>=650 k>=6',
        o: { champ: 'Warwick' }
      },
      {
        tier: 4,
        name: ['La traque de Zaun IV : la furie', 'The hunt of Zaun IV: the fury'],
        lore: [
          'Avec Warwick : 25 000 soins et la victoire.',
          'With Warwick: 25,000 healing and the win.'
        ],
        c: 'heal>=25000 win',
        o: { champ: 'Warwick' }
      }
    ],
    ['La Furie de Zaun', 'The Fury of Zaun']
  ),
  ...chain(
    'ep_realm',
    [
      {
        tier: 1,
        name: ['Le Royaume des morts I : l’armure', 'The Realm of Death I: the armor'],
        lore: ['Gagne avec Mordekaiser.', 'Win with Mordekaiser.'],
        c: 'win',
        o: { champ: 'Mordekaiser' }
      },
      {
        tier: 2,
        name: ['Le Royaume des morts II : l’exil', 'The Realm of Death II: the exile'],
        lore: [
          'Avec Mordekaiser : deux éliminations en solo.',
          'With Mordekaiser: two solo kills.'
        ],
        c: 'solo>=2',
        o: { champ: 'Mordekaiser' }
      },
      {
        tier: 3,
        name: [
          'Le Royaume des morts III : l’indestructible',
          'The Realm of Death III: the indestructible'
        ],
        lore: [
          'Avec Mordekaiser : 30 000 dégâts atténués et la victoire.',
          'With Mordekaiser: 30,000 damage mitigated and the win.'
        ],
        c: 'mitig>=30000 win',
        o: { champ: 'Mordekaiser' }
      },
      {
        tier: 4,
        name: ['Le Royaume des morts IV : le revenant', 'The Realm of Death IV: the revenant'],
        lore: [
          'Avec Mordekaiser : quatre éliminations en solo et 400 de puissance.',
          'With Mordekaiser: four solo kills and 400 ability power.'
        ],
        c: 'solo>=4 pAP>=400',
        o: { champ: 'Mordekaiser' }
      }
    ],
    ['Revenant de fer', 'Iron Revenant']
  ),
  ...chain(
    'ep_void',
    [
      {
        tier: 1,
        name: ['L’appel du Néant I', 'Call of the Void I'],
        lore: [
          'Joue un champion du Néant : Cho’Gath, Kha’Zix, Kog’Maw, Vel’Koz, Rek’Sai, Kassadin, Malzahar, Kai’Sa ou Bel’Veth.',
          'Play a Void champion: Cho’Gath, Kha’Zix, Kog’Maw, Vel’Koz, Rek’Sai, Kassadin, Malzahar, Kai’Sa or Bel’Veth.'
        ],
        c: '',
        o: { champ: VOID }
      },
      {
        tier: 2,
        name: ['L’appel du Néant II', 'Call of the Void II'],
        lore: ['Gagne avec un champion du Néant.', 'Win with a Void champion.'],
        c: 'win',
        o: { champ: VOID }
      },
      {
        tier: 3,
        name: ['L’appel du Néant III', 'Call of the Void III'],
        lore: ['Avec un champion du Néant : dix éliminations.', 'With a Void champion: ten kills.'],
        c: 'k>=10',
        o: { champ: VOID }
      },
      {
        tier: 4,
        name: ['L’appel du Néant IV', 'Call of the Void IV'],
        lore: [
          'Gagne avec trois champions du Néant différents.',
          'Win with three different Void champions.'
        ],
        c: 'win',
        o: { champ: VOID, distinct: ['champ', 3] }
      }
    ],
    ['Héraut du Néant', 'Void Herald']
  )
]

export const QUESTS: Quest[] = [...GENERAL, ...EPICS, ...SIGNATURE]

/** Quête par identifiant. */
export const QUEST_BY_ID = new Map(QUESTS.map((x) => [x.id, x]))

export function playlistOf(id: PlaylistId): Playlist {
  return PLAYLISTS.find((p) => p.id === id)!
}
