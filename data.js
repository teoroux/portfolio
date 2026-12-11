// ============================================================
//  CONTENU DU PORTFOLIO
//  Ajouter un projet : copier un bloc { ... } et changer les champs.
//  - id     : nom court sans espace ni accent (sert à l'adresse de la page)
//  - cat    : "Vidéo", "Photo" ou "Design"
//  - date   : "AAAA-MM" (sert au tri, le plus récent en premier)
//  - court  : la phrase affichée sous la miniature
//  - texte  : paragraphes de la page du projet
//  - videos : [["identifiant YouTube", "titre"], ...]
//  - images : ["images/mon-projet-1.jpg", ...] (la 1re sert de miniature)
//  - couleur, mot : visuel de remplacement tant qu'il n'y a pas d'image
// ============================================================
const PROJETS = [
  {
    id: "stade-poitevin",
    titre: "Ambitions d'un club centenaire",
    cat: "Vidéo",
    date: "2023-11",
    client: "Stade Poitevin FC",
    court: "Documentaire sur plus de vingt ans d'histoire du Stade Poitevin.",
    texte: [
      "« Ambitions d'un club centenaire » retrace avec passion l'histoire du Stade Poitevin, des années 90 à nos jours. Il revient sur son parcours exceptionnel en Coupe de France, notamment la victoire mémorable face à l'AS Monaco de Lilian Thuram et Didier Deschamps.",
      "Le documentaire analyse plus de deux décennies d'évolution du club : sa formation, sa direction et surtout ses ambitions. Une plongée dans le passé, le présent et le futur d'un club resté fidèle à son héritage.",
      "Trois teasers ont été livrés au club en complément. La sortie a été soutenue par une vaste campagne d'affichage dans tout le paysage pictavien, et le projet a reçu de très bons retours."
    ],
    videos: [["1-j3IhDQ3hI", "Ambitions d'un club centenaire"]],
    images: []
  },
  {
    id: "salon-tatouage",
    titre: "Le Créateur",
    cat: "Vidéo",
    date: "2023-09",
    client: "Joseph Bottreau, tatoueur",
    court: "Clip de rentrée pour un salon de tatouage installé au cœur de la nature.",
    texte: [
      "Après une première vidéo réalisée au début de ma carrière, j'ai retravaillé avec le tatoueur Joseph Bottreau pour sa vidéo de rentrée. Il m'a laissé une totale liberté créative : j'ai imaginé un univers où son salon s'installe au cœur de la nature.",
      "J'y ai exploré de nouveaux outils : l'intelligence artificielle, des plans en slow motion et des textes d'Albert Camus, pour un concentré poétique entre nature, art et technologie.",
      "La seconde vidéo est notre toute première collaboration : une qualité moindre, mais le témoin de mon évolution ces dernières années."
    ],
    videos: [["yF5LWyvgkcM", "Le Créateur"], ["AdnnCGa-SJM", "Première vidéo avec Joseph Bottreau"]],
    images: []
  },
  {
    id: "vendanges-2023",
    titre: "Reportage des vendanges 2023",
    cat: "Photo",
    date: "2023-10",
    client: "Domaine Ampelidæ",
    court: "Plus de 500 photos des vendanges, d'août à octobre, au domaine Ampelidæ.",
    texte: [
      "Reportage photo sur les vendanges d'août à octobre au domaine viticole Ampelidæ.",
      "Plus de 500 photos finalisées pour les nombreux canaux de communication du domaine : réseaux sociaux, presse et sites internet."
    ],
    videos: [], images: [], couleur: "#6b1f2a", mot: "Vendanges"
  },
  {
    id: "ampelidae-videos",
    titre: "Vidéos pour le domaine Ampelidæ",
    cat: "Vidéo",
    date: "2023-06",
    client: "Domaine Ampelidæ",
    court: "Présentations, reels et interviews pour un domaine viticole du Haut-Poitou.",
    texte: [
      "J'ai réalisé de nombreuses vidéos pour le domaine Ampelidæ : présentations de l'entreprise, reels pour Instagram et interviews de l'équipe.",
      "Voici un aperçu de ces créations, des métiers du domaine aux vendanges en passant par le château."
    ],
    videos: [["tBHkcnOSIU8", "Métier Ampelidæ"], ["xQliIbBVLmg", "Vendanges manuelles"], ["wU11AMwSSfs", "Vendange"], ["Ege4_cYBYqk", "Chaîne de production"], ["_RQZ6-Ux4lg", "Château"]],
    images: []
  },
  {
    id: "fc-nevada",
    titre: "Marque de vêtements FC Nevada",
    cat: "Design",
    date: "2023-04",
    client: "FC Nevada, club de futsal",
    court: "Des sweats décalés pour un club de futsal, près de 50 vendus.",
    texte: [
      "Avec un groupe d'amis, nous avons fondé le FC Nevada, un club de futsal inspiré de la mythique Renault Nevada, voiture culte de notre jeunesse. L'équipe joue en championnat au Game Parc de Migné-Auxances.",
      "Un compte Instagram au ton très décalé fait vivre la communauté, en parfaite adéquation avec l'ADN du club.",
      "Nous concevons régulièrement des sweats à l'effigie de la voiture. La collection « Nevada Park » s'est vendue à près de 50 exemplaires : de quoi financer un des 20 matchs de la saison et renforcer le sentiment d'appartenance des supporters. Les prochains designs sont encore plus loufoques."
    ],
    videos: [], images: [], couleur: "#8a3b12", mot: "Nevada"
  },
  {
    id: "gymnastique-futuroscope",
    titre: "Gymnastique rythmique à l'Arena Futuroscope",
    cat: "Photo",
    date: "2023-03",
    client: "Arena Futuroscope",
    court: "Shooting d'une compétition de gymnastique rythmique.",
    texte: ["Shooting photo d'une compétition de gymnastique rythmique à l'Arena du Futuroscope."],
    videos: [], images: [], couleur: "#3b2a6b", mot: "GR"
  },
  {
    id: "charte-ampelidae",
    titre: "Charte graphique d'Ampelidæ",
    cat: "Design",
    date: "2022-11",
    client: "Domaine Ampelidæ",
    court: "Affiches, étiquettes et dépliant pour un domaine viticole bio.",
    texte: [
      "Pour exister localement, un domaine doit être ancré dans son environnement. Ampelidæ organisait deux à trois portes ouvertes par an : j'ai conçu les affiches pour les panneaux publicitaires et les posters destinés aux cavistes. Elles définissaient aussi la charte de l'événement sur les réseaux sociaux, le plan du site, etc.",
      "Pour une nouvelle gamme de trois cépages destinée à l'export, la direction voulait une étiquette blanche avec un dessin simple de son chien, Pépin. J'ai choisi un dessin « one line » réalisé à partir d'une de mes photos. L'illustration a été retenue pour la gamme « Monsieur Pépin ». Chaque cépage se reconnaît à son nœud papillon : rouge pour le pinot noir, jaune pour le sauvignon du Val de Loire, vert pour le sauvignon de France.",
      "Pour le lancement des visites guidées du domaine, j'ai réalisé un dépliant triptyque. Le papier recyclé envisagé s'est révélé trop coûteux : il a laissé place à une version au fond rayé bleu et blanc."
    ],
    videos: [], images: [], couleur: "#1d3557", mot: "Ampelidæ"
  },
  {
    id: "football-jaunay",
    titre: "Football, saison 2022/2023",
    cat: "Photo",
    date: "2022-12",
    client: "US Jaunay-Clan (USJM)",
    court: "Photos officielles d'un match de l'US Jaunay-Clan pour le club et ses sponsors.",
    texte: [
      "Fin 2022, juste avant la trêve hivernale, le club de Jaunay-Clan avait besoin de photos officielles pour ses réseaux sociaux et la communication de ses nombreux sponsors.",
      "Un match sous haute tension, conclu par une victoire à l'arraché, et des dirigeants très satisfaits des clichés."
    ],
    videos: [], images: [], couleur: "#1f4a3a", mot: "USJM"
  },
  {
    id: "logo-coussay",
    titre: "Logo du club de Coussay-en-Mirebeau",
    cat: "Design",
    date: "2020-08",
    client: "Club de Coussay-en-Mirebeau",
    court: "Refonte du logo d'un club de foot de village, autour de la tour de son château.",
    texte: [
      "Pour les nouveaux survêtements de la saison 2020/2021, le club de Coussay-en-Mirebeau devait moderniser son logo datant de 1993.",
      "Le village est emblématisé par son château. J'ai revisité l'emblème du club autour de la tour principale, dans une approche minimaliste pour une lisibilité optimale : la tour s'inscrit dans un blason circulaire, avec le nom de la ville et la date de fondation, absents de l'ancien logo.",
      "Le logo existe en deux couleurs, emblématiques du club depuis sa création : rouge sur fond clair, blanc sur fond foncé.",
      "Une fois validé, il a orné un sweat et un maillot d'entraînement, accompagnés d'un shooting photo pour la communication du club et de ses sponsors. La saison suivante, un nouveau maillot de match l'a arboré à son tour."
    ],
    videos: [], images: [], couleur: "#a3161a", mot: "Coussay"
  }
];

// ---- Outils partagés ----
PROJETS.sort((a, b) => b.date.localeCompare(a.date));
const MOIS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const annee = p => p.date.slice(0, 4);
const miniature = p => p.images.length ? p.images[0]
  : p.videos.length ? `https://i.ytimg.com/vi/${p.videos[0][0]}/hqdefault.jpg` : null;
const visuel = (p, lazy = true) => {
  const src = miniature(p);
  return src
    ? `<img src="${src}" alt="" ${lazy ? 'loading="lazy"' : ''}>`
    : `<span class="mot" style="background:${p.couleur}">${p.mot}</span>`;
};
