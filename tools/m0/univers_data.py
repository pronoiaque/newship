# Données de l'univers NewShip ×10 — source unique, lue par gen_universe10.py
# Format d'une ligne de lieu :
#   id | corps | nom | indice | [ID=]savoir | requis (virgules, ou -) | [révélations en plus]
# Sans « ID= », le savoir prend l'identifiant K-<id du lieu>.

ARCS = [
 ("envol",   "L'Envol",      "Le village, la Navette d'ivoire, apprendre à voler et à lire les fils."),
 ("vime",    "Vime",         "Ce que l'exploratrice disparue avait compris par le calcul, sans boucle."),
 ("chant",   "Le Chant",     "Diapason, sa lune et la Navette : le premier accord."),
 ("souffle", "Le Souffle",   "Soufflet et sa lune-bulle : le deuxième accord."),
 ("rebours", "Le Rebours",   "Reflux et Remous, le temps à l'envers : le troisième accord."),
 ("anneau",  "L'Anneau",     "Ourlet, Maille et Ganse : comment la Graine fut tissée, et quand y entrer."),
 ("exode",   "L'Exode",      "La Carène et la Dérive : d'où viennent les Tisserands, et leur débat."),
 ("bourre",  "La Bourre",    "La ceinture de fibres : apprendre le voyage par fil."),
 ("confins", "Les Confins",  "Frimas, Grésil, la Balise et l'Errante : une autre Graine attend."),
 ("coeur",   "Le Cœur",      "L'Ombrelle et la Veilleuse : la Graine boit-elle l'étoile ?"),
 ("finale",  "La Graine",    "Le Seuil, le Métier et le choix."),
]

# id, nom, type, parent, gravité, taille, arc, mécanique (dict), palette
CORPS = [
 ("veilleuse","La Veilleuse","etoile",None,"1/r2","geante","coeur",dict(nom="Fin de vie",supernova_s=1320,avertissement_s=1200),["#ff6a3d","#ffb07a","#fff4e0"]),
 ("cendre","Cendre","planete_naine","veilleuse","1/r","petite","vime",dict(nom="Engloutissement",avalee_s=900),["#5a524c","#ff9a5a"]),
 ("lisiere","Lisière","planete","veilleuse","1/r","moyenne","vime",dict(nom="Crépuscule mobile",fenetre_cite_givree_s=[480,780],vitesse_deg_min=-7,phase_deg=44),["#7a2f1d","#cfe3f2","#c77d8e"]),
 ("escarbille","Escarbille","lune","lisiere","1/r","petite","vime",dict(nom="Éruptions-catapultes",periode_s=180,duree_s=8),["#2b2423","#ff8a3a"]),
 ("osier","Osier","planete","veilleuse","1/r","moyenne","envol",dict(nom="Brises porteuses",periode_s=40),["#5f7f3a","#a7b86a","#d8c27a"]),
 ("bobine","Bobine","lune","osier","1/r","petite","envol",dict(nom="Gravité filaire",rayon_influence_fil_m=6),["#3b3550","#f1ead8"]),
 ("pelote","Pelote","lune","osier","1/r","petite","envol",dict(nom="Jour éclair",rotation_s=120),["#6d6a5e","#c9a66b"]),
 ("fanal","Fanal","satellite_artificiel","osier","aucune","minuscule","envol",dict(nom="École d'apesanteur"),["#c9a66b","#9be37a"]),
 ("diapason","Diapason","planete","veilleuse","1/r","moyenne","chant",dict(nom="Le Chant",periode_s=90,fenetre_s=12),["#bfe9f5","#e8d0ff"]),
 ("harmonique","Harmonique","lune","diapason","1/r","petite","chant",dict(nom="Gravité pulsée",periode_s=90,facteur_chant=2.0,facteur_repos=0.5),["#d7f2fa","#b9a6e8"]),
 ("navette","Navette","lune_guidee",["diapason","soufflet"],"1/r","petite","chant",dict(nom="Orbite en huit guidée",passage_diapason_s=300,passage_soufflet_s=960,cinematique=True),["#d9d4c4"]),
 ("soufflet","Soufflet","planete","veilleuse","1/r","grande","souffle",dict(nom="Respiration",periode_s=240,expiration_s=[0,120],inspiration_s=[120,240]),["#c48a4a","#7a5233","#e8c89a"]),
 ("bulle","Bulle","lune_flottante","soufflet","1/r","petite","souffle",dict(nom="Ballon atmosphérique",suit_respiration=True),["#f3e3c8","#c9e8f0"]),
 ("fuseau","Fuseau","asteroide","veilleuse","1/r","minuscule","bourre",dict(nom="Pesanteur centrifuge",rotation_s=20),["#8a7f6a","#d6c7a5"]),
 ("devidoir","Dévidoir","asteroide","veilleuse","1/r","minuscule","bourre",dict(nom="Fil qui s'allonge",jonction_rouet_s=840),["#7d735f","#f1ead8"]),
 ("quenouille","Quenouille","asteroide","veilleuse","1/r","minuscule","bourre",dict(nom="Fibres inflammables"),["#b39a6b","#ff8a3a"]),
 ("rouet","Rouet","asteroide","veilleuse","1/r","petite","bourre",dict(nom="Roue tournante",alignement_s=60),["#9a8d74","#9fe3e8"]),
 ("reflux","Reflux","planete","veilleuse","1/r","moyenne","rebours",dict(nom="Temps à rebours",pont_entier_s=[900,1140]),["#7d8088","#a9b3c2","#7fd1ff"]),
 ("remous","Remous","lune","reflux","1/r","petite","rebours",dict(nom="Micro-boucles",duree_micro_boucle_s=30),["#6f7a8c","#7fd1ff"]),
 ("ourlet","Ourlet","planete","veilleuse","1/r","moyenne","anneau",dict(nom="Anneau qui se défait",chutes_s=[390,720,1050]),["#efe9dc","#d6c7a5"]),
 ("maille","Maille","lune_artificielle","ourlet","1/r","petite","anneau",dict(nom="Sas à éclipse",periode_eclipse_s=300,ouverture_s=40),["#9aa3ad","#9fe3e8"]),
 ("ganse","Ganse","lune","ourlet","1/r","petite","anneau",dict(nom="Treuil de l'anneau",suit_les_chutes=True),["#a89c84","#f1ead8"]),
 ("frimas","Frimas","geante_de_glace","veilleuse","1/r","grande","confins",dict(nom="Givrage",duree_max_atmo_s=90,iles_coulent_s=1080),["#9cc7e6","#e8f4ff","#6aa0c8"]),
 ("gresil","Grésil","lune","frimas","1/r","petite","confins",dict(nom="Nuit polaire",jour_s=[600,720]),["#2a3346","#cfe3f2"]),
 ("balise","La Balise des Confins","station","veilleuse","aucune","petite","confins",dict(nom="Alignement d'émission",alignement_s=1230),["#9aa3ad","#f1ead8"]),
 ("errante","L'Errante","comete","veilleuse","1/r","petite","confins",dict(nom="Queue-fil",perihelie_s=600),["#dfe9f2","#9fe3e8"]),
 ("ombrelle","L'Ombrelle","station","veilleuse","aucune","petite","coeur",dict(nom="Cône d'ombre",retrecit_apres_s=1020),["#2b2730","#f1ead8"]),
 ("carene","La Carène","epave","veilleuse","aucune","grande","exode",dict(nom="Roulis",periode_bascule_s=180),["#5d5a66","#f1ead8"]),
 ("derive","La Dérive","fragment","carene","1/r","petite","exode",dict(nom="Lumière fossile",supernova_figee=True),["#3a4a7a","#fff4e0"]),
 ("graine","La Graine","anomalie","veilleuse","1/r2","minuscule","finale",dict(nom="Cocon au périastre",excentricite=0.6,cocon_ouvert_s=[1140,1290]),["#000000","#f1ead8","#d8a7ff"]),
]

PNJ = [
 ("clisse","Doyenne Clisse","os1",[("R-ACCORDS","Légende vannière : « trois chants ouvrent la porte du ciel »."),("R-NAVETTE","La Navette d'ivoire n'a jamais été froide, dit Clisse."),("R-MUSEE","Clisse avoue que les « cordes » du musée n'ont jamais été lues.")]),
 ("jonc","Jonc","os2",[("R-REACTEUR","Jonc : le réacteur « grésille » quand on frôle un fil."),("R-QUENOUILLE","Jonc : « Ne pose jamais la Nasse moteur allumé sur un caillou de fibres. »")]),
 ("liane","Liane","os4",[("R-PUITS","Liane dit que le vieux puits de Claie « chante » la nuit."),("R-BERCEUSE","Liane fredonne une berceuse que personne ne lui a apprise.")]),
 ("rotin","Rotin","os8",[("R-VIME","Rotin : Vime est partie vers Lisière il y a dix ans et n'est jamais revenue."),("R-ANNEAU","Rotin a vu l'anneau d'Ourlet perdre des pans."),("R-BOURRE","Rotin : entre Soufflet et Reflux flottent des cailloux de fibres.")]),
 ("sisal","Sisal","pe1",[("R-ERRANTE","Sisal : une comète revient cette année, pour la première fois depuis mille ans."),("R-CENDRE","Sisal : Cendre fume plus que d'habitude.")]),
 ("raphia","Raphia","os4",[("R-CARENE","Raphia la conteuse : une épave énorme tourne au-delà d'Ourlet."),("R-CONFINS","Raphia : au bout du système, une tour clignote."),("R-TROIS","Raphia : « Les anciens étaient trois à décider. »")]),
 ("chanvre","Chanvre","os1",[("R-OMBRELLE","Chanvre l'astronome : une voile brille tout près de l'étoile."),("R-FRIMAS","Chanvre : la géante bleue a des aurores en forme de fils."),("R-TACHE","Chanvre : une tache sombre grandit sur la Veilleuse.")]),
 ("jute","Jute","os2",[("R-REMOUS","Jute : sur la lune de Reflux, j'ai vu deux fois le même rocher tomber."),("R-HARMONIQUE","Jute : sur la lune de Diapason, on saute à toucher le ciel.")]),
 ("alfa","Alfa","os5",[("R-LICHENS","Alfa l'herboriste : nos lichens viennent du ciel."),("R-SAULES","Alfa : les saules géants poussent toujours en ligne droite.")]),
]

LIEUX = {
"envol": """
os1 | osier | La Hune | La Navette d'ivoire dort sous une cloche de verre. | F-PEIGNE=Le Peigne traduit les glyphes-nœuds en parcourant un fil. | - | R-GRAINE=Au télescope de la Hune : un point noir frôle parfois la Veilleuse.
os2 | osier | La Rampe d'envol | La Nasse attend, rapiécée, au bout de la rampe. | F-NOEUD-ENVOL=Jonc m'a appris le nœud d'envol : deux boucles, un tour mort, et l'amarre lâche. La Nasse est à moi. | -
os3 | osier | Le Puits aux échos | Au fond du vieux puits, un fil chante tout bas. | F-NAVETTE-IVOIRE=Un fil du puits dit : « Qui touchera la navette se souviendra. » | F-PEIGNE
os4 | osier | Claie, la place aux lanternes | Le cœur du village, où l'on raconte les voyages. | Les Vanniers sont arrivés à Claie il y a trois siècles en suivant une « corde du ciel » tombée. | -
os5 | osier | La Combe des saules géants | Les plus vieux saules poussent autour d'un fil tombé. | Les saules géants poussent le long d'un fil tisserand enfoui qui nourrit la forêt. | K-os4
os6 | osier | L'Atelier de Jonc | Établi, cuivre, résine. | Le réacteur de la Nasse est fait d'une pièce tisserande récupérée sur Pelote. | F-NOEUD-ENVOL
os7 | osier | La Colline aux brises | Le pollen doré monte en colonnes. | F-BRISES=Les brises porteuses montent toutes les 40 s le long des colonnes de pollen : elles aident à décoller. | -
os8 | osier | La Cabane de Rotin | Des cartes punaisées, une absente marquée en rouge. | Rotin a cartographié les fils visibles d'Osier : l'un d'eux pointe vers la Bourre. | -
os9 | osier | Le Musée bas | Des fragments de fil sous verre, mal étiquetés. | Les fragments du musée ne sont pas des cordes : ce sont des textes. | F-PEIGNE | R-FRESQUES=Une étiquette du musée parle de « fresques qui ne se voient qu'au jour », sur une lune lointaine.
os10 | osier | La Falaise d'argile | Des nœuds pétrifiés dans l'argile. | Des fils fossiles prouvent que les Tisserands sont venus sur Osier bien avant les Vanniers. | F-PEIGNE
os11 | osier | Le Gué de la rivière lente | On dit que l'eau y coule en rond. | La rivière tourne autour d'un nœud enfoui qui déforme l'espace. | K-os10
os12 | osier | Le Hamac | Votre hamac, sous le grand saule. Tout recommence ici. | Au réveil, la Navette d'ivoire est toujours tiède. | F-BOUCLE
pe1 | pelote | L'Avant-poste de Pelote | Trois cabanes d'osier ancrées au roc. | Sisal, le veilleur de Pelote, note depuis des années des passages qu'il ne comprend pas. | F-NOEUD-ENVOL
pe2 | pelote | La Mine de cuivre | Les Vanniers y extraient des débris tisserands. | Le « cuivre » de Pelote est un alliage tisserand qui conduit la mémoire des fils. | K-pe1
pe3 | pelote | Le Cadran solaire | Une journée dure deux minutes ici. | F-PELOTE-JOUR=Pelote tourne sur elle-même en 120 s : il faut marcher avec la lumière. | -
pe4 | pelote | La Lunette de Sisal | Un registre rempli de croix. | Le registre de Sisal montre un objet noir qui revient… toujours à la même heure. | K-pe1
pe5 | pelote | La Crevasse aux lanternes | Des lanternes descendent dans le noir. | Au fond, un fil relie Pelote à Osier : la lune est cousue à sa planète. | F-PELOTE-JOUR
pe6 | pelote | Le Puits de la pièce | La cavité d'où vient le réacteur de la Nasse. | Le réacteur vient d'un moteur de navette tisserande : la Nasse peut « entendre » les fils. | K-pe2,K-os6
fa1 | fanal | Le Fanal | La première lanterne des Vanniers dans le vide. | F-EVA=En apesanteur, la combinaison se dirige au jetpack ; le Fanal sert d'école. | F-NOEUD-ENVOL
fa2 | fanal | La Nacelle du Fanal | Les noms des premiers pilotes, gravés dans le bois. | Le nom de Vime est gravé avec une date d'il y a dix ans, et une seconde date effacée. | F-EVA
fa3 | fanal | L'Antenne du Fanal | Elle capte un bruit régulier venu d'au-delà d'Ourlet. | Le Fanal capte un signal des Confins, répété toutes les 22 minutes. | F-EVA
bo1 | bobine | L'Écheveau | Des fils se croisent en tous sens ; le sol change de côté. | F-GRAV-FIL=Sur Bobine, la pesanteur suit les fils. | -
bo2 | bobine | Le Nœud premier | Le plus vieux nœud du système. | Le Nœud premier est plus ancien que la Veilleuse elle-même. | F-GRAV-FIL
bo3 | bobine | La Spirale | Un fil s'enroule jusqu'au pôle. | En suivant un fil, la pesanteur vous mène d'un hémisphère à l'autre sans jamais tomber. | F-GRAV-FIL
bo4 | bobine | Le Fil de rappel | Un fil tendu vers Osier, qui vibre. | F-FIL-NOTE=Les fils vibrent quand on les touche : leur note dit où ils mènent. | K-bo3
bo5 | bobine | La Chambre d'écheveau | Une salle au cœur de la lune, sans haut ni bas. | Fil d'Ourdisse : « Nous avons cousu chaque monde pour qu'il tienne jusqu'à la fin. » | K-bo3
""",
"vime": """
li1 | lisiere | Camp de Vime | Le campement de l'exploratrice disparue, figé dans le givre. | F-LISIERE-FENETRE=Notes de Vime : la Cité givrée émerge entre 08:00 et 13:00. | F-NOEUD-ENVOL | F-VIME-CALCUL=Vime avait calculé l'heure exacte de la mort de la Veilleuse.
li2 | lisiere | La Cité givrée | Des tours de fil sortent de la glace quand le crépuscule passe. | Les rues de la Cité mènent toutes à une salle où « l'ombre arrive avant l'objet ». | F-LISIERE-FENETRE
li3 | lisiere | La Chambre des plis | Une salle où l'ombre arrive avant l'objet. | F-REFLUX-SENS=Dans les plis du temps, l'effet précède la cause : certains nœuds se lisent à rebours. | K-li2 | F-GRAINE-NATURE=Les Tisserands ont noué une Graine qui « rejoue » un système pour l'apprendre.
li4 | lisiere | La Face brûlée | Du verre noir à perte de vue. | Sur la face brûlée, des fils fondus forment un mot : « trop tôt ». | -
li5 | lisiere | La Bande du crépuscule | Le seul endroit où l'on respire. | F-LISIERE-BANDE=La bande vivable avance d'environ un degré par minute vers la face gelée. | -
li6 | lisiere | Le Deuxième camp de Vime | Plus loin dans le froid, un abri à moitié enseveli. | Vime a compris que Lisière précesse « trop vite pour être naturelle ». | F-LISIERE-BANDE,F-VIME-CALCUL
li7 | lisiere | Les Tours de fil | Des tours qui chantent quand le crépuscule les touche. | Les tours mesurent le temps qui reste avant la fin de la Veilleuse. | F-LISIERE-FENETRE
li8 | lisiere | La Caverne au carnet | Un carnet roulé dans de la toile cirée. | F-VIME-CARNET=Vime avait prédit la supernova à la minute près, sans boucle, par le calcul des tours. | K-li6,K-li7
li9 | lisiere | L'Observatoire du terminateur | Une coupole tisserande à cheval sur l'ombre. | Les Tisserands lisaient Lisière comme une horloge : son terminateur en est l'aiguille. | F-LISIERE-BANDE
li10 | lisiere | La Crevasse chaude | Une fissure qui souffle de l'air chaud. | F-LISIERE-RACCOURCI=Un passage souterrain relie la face brûlée à la Cité, même hors de la fenêtre. | K-li4
li11 | lisiere | La Cité basse | Les étages enfouis de la Cité givrée. | Fil de Trame : « Et si le témoin ne voulait pas ? » | F-LISIERE-RACCOURCI
li12 | lisiere | Le Mausolée de verre | Des silhouettes de fil, debout dans le verre. | Des Tisserands ont choisi de rester sur Lisière plutôt que d'entrer dans la Graine. | K-li11 | F-TRAME-REFUS=Au début, Trame a refusé la Graine.
li13 | lisiere | La Dernière borne de Vime | Une balise vannière, pile vide. | F-VIME-DESTIN=Dernier message de Vime : elle partait pour Cendre, « voir l'étoile de près ». | F-VIME-CARNET
es1 | escarbille | La Bouche-catapulte | La lune tousse ; quelque chose brille très haut au-dessus. | F-ESCARBILLE-RYTHME=Escarbille entre en éruption toutes les 3 minutes. | F-NOEUD-ENVOL
es2 | escarbille | L'Aiguille | Une flèche tisserande en orbite basse, hors de portée… sauf d'un bond. | F-MAILLE-OMBRE=Depuis l'Aiguille : le sas de Maille ne s'ouvre que dans l'ombre d'Ourlet. | F-ESCARBILLE-RYTHME
es3 | escarbille | Les Cheminées alignées | Six bouches en ligne droite. | Les bouches visent Maille : les Tisserands se servaient des éruptions comme d'un canon. | -
es4 | escarbille | La Coulée froide | Une lave noire figée en vagues. | La lave est figée en plein mouvement : le temps s'y est arrêté le jour où la Graine fut nouée. | -
es5 | escarbille | La Pointe de l'Aiguille | Le sommet, d'où l'on voit tout le système. | Depuis la pointe, on voit que tous les fils du système convergent vers la Graine. | F-MAILLE-OMBRE
es6 | escarbille | La Grotte de basalte | Un abri contre les éruptions. | Vime s'est abritée ici : ses traces mènent vers l'Aiguille. | F-ESCARBILLE-RYTHME
ce1 | cendre | Le Rivage de cendre | Un sol gris qui fume sous la Veilleuse. | F-CENDRE-AVALEE=Cendre est engloutie par la Veilleuse vers 15:00 : il faut partir avant. | -
ce2 | cendre | La Mésange | Le vaisseau de Vime, posé de travers. | F-VIME-MESANGE=Vime a atterri sur Cendre et n'en est jamais repartie. | F-VIME-DESTIN
ce3 | cendre | Le Journal de la Mésange | Des pages calcinées sur les bords. | V-VIME=Vime a compris qu'il existait une boucle et qu'il fallait un témoin ; elle a choisi de ne pas l'être. | F-VIME-MESANGE
ce4 | cendre | Le Puits de lumière | Un trou droit vers le cœur de la planète naine. | Cendre est creuse : les Tisserands y gardaient de quoi mesurer la vie de l'étoile. | F-CENDRE-AVALEE
ce5 | cendre | Le Thermomètre stellaire | Une colonne de fil qui rougit. | F-ETOILE-AGE=Mesure tisserande : la Veilleuse aurait dû vivre encore mille ans. | K-ce4
ce6 | cendre | La Tranchée d'ombre | Un sillon où l'on survit quelques minutes de plus. | Dans la tranchée, on tient jusqu'à 15:30 : juste le temps de lire la dernière stèle. | F-CENDRE-AVALEE
ce7 | cendre | La Dernière stèle | Une stèle tournée vers l'étoile. | Fil de Lisse : « La Graine boit l'étoile. Nous l'avons voulu. » | K-ce6
""",
"chant": """
di1 | diapason | Les Orgues de quartz | Le vent fait chanter des colonnes creuses. | F-DIAPASON-CHANT=Toutes les 90 s, la croûte de Diapason devient traversable pendant 12 s. | F-NOEUD-ENVOL
di2 | diapason | La Faille du Chant | Toutes les 90 secondes, la croûte devient eau. | Sous la croûte s'ouvre une cavité immense, pleine de lumière. | F-DIAPASON-CHANT
di3 | diapason | Le Cœur résonant | Au centre, une note tenue depuis des éons. | A-CRISTAL=Premier accord : la note tenue du Cœur résonant. | K-di2,F-ACCORDAGE
di4 | diapason | Le Champ d'arcs-en-ciel | La lumière se brise en mille couleurs. | Chaque couleur correspond à une note : Diapason écrit en lumière. | -
di5 | diapason | Les Géodes chantantes | Des bulles de cristal où l'on entend des voix. | Les géodes ont enregistré des Tisserands en train de chanter le Chant. | F-PEIGNE
di6 | diapason | Le Pont de prismes | Un pont de lumière solide, par moments. | Le pont de prismes ne tient que pendant le Chant. | F-DIAPASON-CHANT
di7 | diapason | La Salle des diapasons | Des fourches de cristal hautes comme des tours. | F-ACCORDAGE=Le cornet d'écoute s'accorde sur une note tenue si l'on règle sa fréquence en suivant l'écho. | K-di6
di8 | diapason | Le Prisonnier du cristal | Une silhouette figée dans la croûte. | Un Tisserand est piégé dans le cristal depuis qu'il a raté la fenêtre. | F-DIAPASON-CHANT
di9 | diapason | La Cavité intérieure | Un ciel intérieur, avec son propre soleil de quartz. | Le soleil de quartz est une copie miniature de la Veilleuse. | K-di2
di10 | diapason | Les Racines de lumière | Des filaments plongent vers le centre. | Les filaments portent le Chant jusqu'à la Navette. | K-di9
di11 | diapason | La Chambre d'écoute | Un amphithéâtre tourné vers le haut. | Fil d'Ourdisse : « Le Chant est une clé, pas une arme. » | K-di9
di12 | diapason | La Brèche du pôle | Une fissure permanente au pôle nord. | F-DIAPASON-POLE=Au pôle, la croûte est fêlée : on entre sans attendre le Chant. | K-di4
di13 | diapason | Le Miroir de quartz | Une surface parfaitement lisse. | Le miroir montre Diapason avant les Tisserands : un monde mort. | F-DIAPASON-POLE
di14 | diapason | Le Cénotaphe du Chant | Des noms gravés en nœuds. | Les compositeurs du Chant sont morts avant l'exode, sans voir la Graine. | K-di11 | R-STATION=Un nom gravé renvoie à une « station d'écoute » sur la lune de Diapason.
ha1 | harmonique | La Plaine pulsante | La pesanteur change toutes les 90 s. | F-HARMONIQUE-POULS=La pesanteur d'Harmonique double pendant le Chant et faiblit le reste du temps. | -
ha2 | harmonique | Les Sauts longs | Des empreintes très espacées. | Entre deux Chants, on peut sauter jusqu'à presque quitter la lune. | F-HARMONIQUE-POULS
ha3 | harmonique | L'Écho inversé | Ici, le son revient avant d'être émis. | Harmonique renvoie le Chant avec un décalage : d'où son nom. | -
ha4 | harmonique | Le Diapason géant | Une fourche de cristal plantée dans la lune. | La fourche accorde Diapason entier : sans elle, le Chant se désaccorderait. | K-ha2
ha5 | harmonique | La Station d'écoute | Une coupole tisserande intacte. | Les Tisserands y écoutaient tout le système ; les trois accords y sont nommés. | K-ha4
ha6 | harmonique | La Grotte du silence | Le seul endroit sans aucun son. | Dans le silence absolu, le Peigne lit un fil caché : la Navette a un pilote. | F-PEIGNE
ha7 | harmonique | Le Cratère accordé | Un cratère parfaitement circulaire qui résonne. | Le cratère amplifie le Chant : on l'entend jusqu'à Soufflet. | F-HARMONIQUE-POULS
na1 | navette | L'Atelier de la Navette | Un métier à tisser qui relie deux mondes. | F-LIENS=Les fils relient les mondes ; la Navette les parcourt. | F-NAVETTE-HORAIRE
na2 | navette | La Cabine du pilote | Un siège vide, un fil pour gouvernail. | Le pilote de la Navette est un Tisserand dissous dans son fil de guidage. | F-NAVETTE-HORAIRE,K-ha6
na3 | navette | La Soute à fils | Des bobines prêtes à partir. | La Navette transportait des fils neufs pour réparer l'anneau d'Ourlet. | F-NAVETTE-HORAIRE
na4 | navette | Le Hublot en huit | Une fenêtre d'où l'on voit les deux mondes. | La trajectoire en huit dessine le symbole tisserand du « lien ». | F-NAVETTE-HORAIRE
na5 | navette | Le Carnet de bord tisserand | Un fil noué de chiffres. | F-NAVETTE-SAUT=Au croisement du huit, on peut sauter de la Navette vers la Bourre. | K-na4
""",
"souffle": """
so1 | soufflet | La Corniche-abri | Un surplomb où les Tisserands attendaient la fin de la tempête. | F-SOUFFLET-CYCLE=Soufflet respire : 2 min d'expiration, 2 min d'inspiration. | F-NOEUD-ENVOL
so2 | soufflet | Les Grands Soufflets | Des poumons de fil grands comme des montagnes. | F-NAVETTE-HORAIRE=La Navette frôle Diapason à 05:00 et Soufflet à 16:00. | F-SOUFFLET-CYCLE
so3 | soufflet | Le Canyon des souffles | On n'en voit le fond qu'à l'expiration. | A-SOUFFLE=Deuxième accord : le rythme de la respiration de Soufflet. | F-SOUFFLET-CYCLE,F-RYTHME
so4 | soufflet | La Mer de brume | Un océan de brouillard ocre. | La brume monte et descend comme une marée, au rythme des soufflets. | -
so5 | soufflet | Les Abris de pierre | Des huttes rondes à demi enfouies. | Les abris tournent le dos au vent d'inspiration : ils en donnent la direction. | F-SOUFFLET-CYCLE
so6 | soufflet | La Valve du nord | Une valve tisserande grande comme une colline. | F-RYTHME=Le rythme du souffle se lit sur la valve : quatre temps, deux longs, deux brefs. | K-so5
so7 | soufflet | Le Lac de pression | Un lac qui se vide à l'expiration. | Au fond du lac vidé, une porte s'ouvre pendant deux minutes. | F-SOUFFLET-CYCLE
so8 | soufflet | La Salle des poumons | Derrière la porte du lac, une chambre qui respire. | Fil de Lisse : « Chaque souffle, une seconde de plus » : les soufflets pompent le temps. | K-so7
so9 | soufflet | Les Colonnes de vent | Des tourbillons fixes entre les canyons. | Les colonnes portent la Nasse jusqu'à la haute atmosphère sans carburant. | -
so10 | soufflet | Le Village perché | Des maisons tisserandes sur des pics. | Les Tisserands vivaient au-dessus de la tempête et ne touchaient jamais le sol. | K-so9
so11 | soufflet | Le Jardin de lichens | Des lichens argentés comme la peau des Vanniers. | Ces lichens sont la souche de ceux qui couvrent les Vanniers : nos peuples sont liés. | -
so12 | soufflet | La Fosse écrasée | Le fond du canyon, là où la pression tue. | Un explorateur tisserand y est mort écrasé : il avait mal compté le souffle. | K-so7
so13 | soufflet | L'Œil de la tempête | Un calme parfait au milieu des vents. | Au centre de la tempête, on survit à l'inspiration. | F-SOUFFLET-CYCLE
so14 | soufflet | Les Archives du vent | Des fils tendus qui sifflent des textes. | Fil de Trame : « La Graine ne doit pas choisir le témoin à sa place. » | K-so13
so15 | soufflet | Le Port de la Navette | Un quai vide au sommet d'une montagne. | La Navette accoste ici à 16:00 : il faut être sur le quai. | F-NAVETTE-HORAIRE
so16 | soufflet | La Grande Valve | La valve maîtresse, à l'arrêt. | Bloquer la Grande Valve fait cesser la respiration… jusqu'à la boucle suivante. | F-RYTHME
so17 | soufflet | Les Canyons rouges | Des parois couleur rouille. | Les parois portent des cartes : la Bourre y est dessinée comme une « réserve de fil ». | - | F-BOURRE-CARTE=La Bourre est entre l'orbite de Soufflet et celle de Reflux.
bu1 | bulle | La Membrane | Une paroi souple et irisée. | F-BULLE-MONTEE=Bulle monte à l'expiration et descend à l'inspiration : on y entre quand elle affleure. | -
bu2 | bulle | Le Ventre de Bulle | Un espace creux et tiède. | Bulle est un ballon tisserand : une maison volante. | F-BULLE-MONTEE
bu3 | bulle | La Nurserie | Des berceaux de fil. | Des enfants tisserands ont grandi ici, à l'abri de la tempête. | K-bu2
bu4 | bulle | La Salle des jeux | Des jouets de fil encore tendus. | Un jeu tisserand apprend aux enfants à compter le souffle. | K-bu3
bu5 | bulle | La Lucarne haute | On voit la Veilleuse à travers la membrane. | Les fresques de Bulle montrent une Veilleuse jeune, plus petite. | F-BULLE-MONTEE
bu6 | bulle | Le Lest | Des sacs de pierre suspendus. | Couper le lest fait monter Bulle hors de l'atmosphère pendant une minute. | K-bu2
bu7 | bulle | Le Grenier à graines | Des réserves de graines de saule. | Les saules d'Osier viennent de ces graines : les Tisserands les ont semés. | K-bu2 | F-SAULES-TISSES=Les saules sont des plantes tisserandes : leurs fibres font de bons fils.
bu8 | bulle | La Chambre de la berceuse | Un fil qui chante une berceuse. | La berceuse est le deuxième accord, chanté lentement. | K-bu4
bu9 | bulle | Le Nid de Lisse | Un bureau rempli de fils noués. | Dernier nœud du journal de Lisse : « Le témoin sera un enfant. » | K-bu8
""",
"rebours": """
re1 | reflux | Le Champ de débris montants | Les pierres y tombent vers le haut. | F-REFLUX-PONT=Le Pont à rebours est entier entre 15:00 et 19:00. | F-NOEUD-ENVOL
re2 | reflux | Le Pont à rebours | Il se construit tout seul ; il sera entier plus tard. | Le pont mène à l'Archive inversée. | F-REFLUX-PONT
re3 | reflux | L'Archive inversée | Les nœuds y sont noués à l'envers. | A-REBOURS=Troisième accord : la mélodie de l'Archive, à jouer inversée. | K-re2,F-REFLUX-SENS,F-REFLUX-HORLOGE | V-TEMOIN=La Graine a besoin d'un témoin : son journal est sa nourriture.
re4 | reflux | La Cité qui se relève | Les murs remontent de minute en minute. | La cité n'est entière qu'à 22:00, au moment exact où tout disparaît. | -
re5 | reflux | Les Pas à rebours | Des empreintes apparaissent avant les pas. | Sur Reflux, on voit les traces de ce qu'on va faire. | -
re6 | reflux | L'Horloge à rebours | Une horloge qui recule. | F-REFLUX-HORLOGE=L'horloge de Reflux donne à la seconde le temps restant avant la supernova. | K-re4
re7 | reflux | La Tour d'écoute inverse | On y entend des sons qui n'ont pas encore eu lieu. | On y entend la supernova, très loin, à l'envers. | F-REFLUX-HORLOGE
re8 | reflux | Les Jardins figés | Des plantes qui rajeunissent. | Les fleurs de Reflux fanent vers le bouton : elles reviennent de la mort. | -
re9 | reflux | La Bibliothèque des fins | Des textes sur ce qui n'est pas arrivé. | Les Tisserands y ont écrit toutes les fins : Semer, Dénouer… et une troisième, effacée. | A-REBOURS
re10 | reflux | Le Chantier inversé | Des machines qui démontent ce qu'elles construisent. | Le pont est construit par le futur : quelqu'un, plus tard, l'a défait pour qu'il existe maintenant. | F-REFLUX-PONT
re11 | reflux | Le Belvédère | Une terrasse au-dessus du champ. | Vus d'ici, le pont et la cité forment une phrase. | K-re4
re12 | reflux | La Chambre de lecture | Un pupitre où les nœuds se lisent dans les deux sens. | Lu à rebours, un nœud dit l'inverse de ce qu'il dit à l'endroit : la vérité tisserande est double. | F-REFLUX-SENS
re13 | reflux | La Crypte silencieuse | Sous l'Archive, des fils coupés. | Des fils ont été tranchés exprès : quelqu'un a voulu effacer la troisième fin. | K-re9 | R-TROISIEME=Un fragment épargné par les ciseaux : « …transmettre… ».
re14 | reflux | Les Ruines du début | Ce qui reste du pont à 00:00. | À 00:00, les ruines portent des brûlures : la supernova, vue à rebours. | -
re15 | reflux | Le Pilier du temps | Un pilier immobile alors que tout bouge. | F-REFLUX-PILIER=Le pilier est le seul objet de Reflux qui suit le temps normal ; il pointe vers Remous. | K-re5
re16 | reflux | L'Escalier sans fin | Il descend quand on monte. | L'escalier mène au pied du pilier, où l'on peut attendre le pont sans danger. | F-REFLUX-PILIER
re17 | reflux | La Porte du rebours | Une porte qui s'ouvre de l'autre côté. | Fil d'Ourdisse : « Pour lire le Chant à rebours, il faut l'avoir entendu à l'endroit. » | K-re12
rm1 | remous | Le Tourbillon | La poussière tourne en rond, toujours la même. | F-REMOUS-BOUCLE=Sur Remous, des zones rejouent les mêmes 30 secondes : on en sort à reculons. | -
rm2 | remous | La Zone qui se répète | Vous avez déjà vu ce rocher tomber. | Une micro-boucle se comprend comme la grande : seul le savoir en sort. | F-REMOUS-BOUCLE
rm3 | remous | Le Banc d'essai | Des instruments tisserands en cercle. | Remous était le laboratoire de la Graine : on y essayait des boucles courtes. | K-rm2
rm4 | remous | Le Journal des essais | Un fil noué de dates qui se répètent. | Les premiers essais ont piégé des Tisserands dans des boucles de 30 s, pour toujours. | K-rm3
rm5 | remous | Les Prisonniers du tourbillon | Des silhouettes qui refont sans fin le même geste. | On peut briser leur micro-boucle… mais ils s'effacent alors. | K-rm4
rm6 | remous | La Faille d'entrée | Un passage entre deux boucles. | Entre deux micro-boucles, une faille mène au centre de Remous. | F-REMOUS-BOUCLE
rm7 | remous | Le Centre immobile | Ici, rien ne bouge. | Au centre, le temps est arrêté : c'est un éclat de la Graine. | K-rm6
rm8 | remous | Le Sceau | Une plaque scellée de nœuds. | V-GRAINE-ESSAI=La Graine a été essayée ici, au prix de vies tisserandes : on connaissait son coût. | K-rm7,K-rm5
rm9 | remous | La Vigie de Remous | On y voit Reflux à l'envers. | Depuis la vigie, le pilier de Reflux pointe vers la Graine. | F-REFLUX-PILIER
""",
"anneau": """
ou1 | ourlet | Les Dunes d'étoffe | Du sable blanc tissé de fibres. | F-OURLET-CHUTES=Les pans de l'anneau tombent à 06:30, 12:00 et 17:30. | F-NOEUD-ENVOL
ou2 | ourlet | Le Puits de 12:00 | Le ciel s'ouvre à midi. | Le puits de 12:00 mène aux galeries des métiers. | F-OURLET-CHUTES
ou3 | ourlet | La Galerie des métiers | Sous les dunes, les métiers où l'anneau fut tissé. | F-COCON=Le cocon de la Graine se détend à la chaleur de la Veilleuse. | K-ou2
ou4 | ourlet | Le Puits de 06:30 | Le premier pan tombe tôt. | Le puits de 06:30 mène à une salle de plans. | F-OURLET-CHUTES
ou5 | ourlet | La Salle des plans | Des plans de la Graine, en fil. | La Graine est le nœud de toute la matière d'un ancien anneau, compressée. | K-ou4
ou6 | ourlet | Le Puits de 17:30 | Le dernier pan, le plus grand. | Le puits de 17:30 ouvre une cité enfouie ; il faut en ressortir avant 19:00. | F-OURLET-CHUTES
ou7 | ourlet | La Cité enfouie | Des rues sous le sable tissé. | Fil d'Ourdisse : « Nous avons défait notre plus belle œuvre pour en faire une Graine. » | K-ou6
ou8 | ourlet | Les Métiers géants | Des métiers à tisser plus grands que la Nasse. | Les métiers tissent encore : un fil réparé le reste jusqu'à la fin de la boucle. | F-COCON
ou9 | ourlet | L'Ombre de l'anneau | Une bande sombre sur les dunes. | L'ombre de l'anneau trace au sol la course de Maille. | -
ou10 | ourlet | L'Orée du désert | Des colonnes d'étoffe pétrifiée. | Les colonnes sont des pans tombés lors de boucles plus anciennes que la vôtre. | - | F-BOUCLES-ANCIENNES=La Graine a peut-être déjà bouclé avant vous, avec d'autres témoins.
ou11 | ourlet | Le Lac de fibres | Une étendue de fil fondu. | Le lac reflète l'anneau : on y lit les heures des chutes. | -
ou12 | ourlet | Le Puits caché | Un puits qu'aucune chute n'a ouvert. | F-OURLET-RACCOURCI=Un puits permanent, dans l'ombre de l'anneau, mène aux galeries sans attendre de chute. | K-ou9
ou13 | ourlet | La Fileuse | La dernière tisserande d'Ourlet, faite de fil. | La Fileuse répète : « Le cocon se dénoue au chaud, au plus près. » | F-COCON
ma1 | maille | L'Observatoire de la Graine | Ils savaient exactement quand elle passerait. | F-GRAINE-PERIASTRE=Le cocon de la Graine est ouvert entre 19:00 et 21:30. | K-ma2
ma2 | maille | Le Sas hexagonal | Il ne s'ouvre que dans l'ombre. | Le sas se referme 40 s après l'entrée dans l'ombre d'Ourlet. | F-MAILLE-OMBRE
ma3 | maille | Le Couloir des hexagones | Des cellules vides par milliers. | Chaque cellule abritait un Tisserand endormi avant l'exode. | K-ma2
ma4 | maille | La Salle des calculs | Des fils tendus en équations. | Les calculs prévoient la supernova… et une date de germination. | K-ma2
ma5 | maille | La Lentille | Une lentille de fil pointée vers la Veilleuse. | La lentille concentre la lumière de l'étoile sur le cocon pour l'aider à s'ouvrir. | K-ma4
ma6 | maille | Le Dortoir vide | Des couches tissées, toutes ouvertes. | Tous les dormeurs sont partis dans la Graine, sauf un. | K-ma3
ma7 | maille | Le Dernier dormeur | Une couche encore fermée. | Le dernier dormeur est Trame : elle a refusé d'entrer dans la Graine. | K-ma6
ga1 | ganse | L'Ancre | Des câbles partent de la lune vers l'anneau. | F-GANSE-TREUIL=Les câbles de Ganse se rétractent à chaque chute : on peut les remonter juste après. | -
ga2 | ganse | Le Treuil | Une machine immense, en marche. | Le treuil retient l'anneau : sans lui, tout tomberait d'un coup. | F-GANSE-TREUIL
ga3 | ganse | Le Câble maître | Le plus gros câble, vers le cœur de l'anneau. | En remontant le câble maître, on entre dans l'anneau. | F-GANSE-TREUIL
ga4 | ganse | Le Cœur de l'anneau | À l'intérieur de l'étoffe. | L'anneau est la dernière réserve de fil : la Graine en consommera le reste en germant. | K-ga3
ga5 | ganse | La Cabine de contrôle | Des leviers de fil. | Un levier règle la vitesse des chutes : on peut les avancer d'une minute. | K-ga2
ga6 | ganse | Le Mémorial de l'anneau | Des noms tissés dans le câble. | Les tisserands de l'anneau se sont dissous dans le câble pour le tenir. | K-ga3
""",
"exode": """
ca1 | carene | La Coque | Une épave immense qui tourne lentement. | F-CARENE-ROULIS=Dans la Carène, la pesanteur change de direction toutes les 3 minutes. | -
ca2 | carene | Le Sas d'arrimage | Un sas tordu, entrouvert. | La Carène est l'arche qui a amené les Tisserands ici. | -
ca3 | carene | Le Pont principal | Des sièges tournés vers une étoile absente. | L'arche fuyait une étoile morte, très loin d'ici. | K-ca2
ca4 | carene | Les Cales | Des milliers de berceaux de fil. | L'arche transportait des Tisserands endormis, comme ceux de Maille. | F-CARENE-ROULIS
ca5 | carene | La Salle du conseil | Trois sièges face à face. | V-DEBAT=Ourdisse voulait la Graine, Trame la refusait, Lisse a tranché : on tisserait, mais le témoin choisirait. | K-ca3,K-ca4
ca6 | carene | Le Jardin de bord | Des saules morts, en pots. | Les saules viennent du monde natal tisserand. | F-CARENE-ROULIS
ca7 | carene | Les Machines | Un réacteur éteint, semblable à celui de la Nasse. | Le réacteur de la Nasse est un modèle réduit de celui de la Carène. | -
ca8 | carene | La Brèche | Un trou dans la coque, vers l'extérieur. | L'arche a été percée par un débris de la Dérive : elles ont voyagé ensemble. | F-CARENE-ROULIS
ca9 | carene | La Bibliothèque de l'arche | Des fils empilés jusqu'au plafond. | La langue tisserande avait vingt-deux mots pour « fin ». | F-PEIGNE | F-LANGUE=Les nœuds de la bibliothèque complètent le dictionnaire du Peigne.
ca10 | carene | La Chambre d'Ourdisse | Des plans partout. | Ourdisse a voulu qu'aucune Graine ne germe sans témoin : par prudence, pas par cruauté. | V-DEBAT
ca11 | carene | La Chambre de Trame | Des fils coupés, partout. | Trame a coupé les fils de la troisième fin pour épargner au témoin un choix trop lourd. | V-DEBAT
ca12 | carene | La Chambre de Lisse | Un journal sans fin. | Lisse a écrit : « Que le témoin sache tout, puis qu'il choisisse. » | V-DEBAT
ca13 | carene | La Proue | Une figure de proue de fil. | La figure de proue montre un enfant tenant une navette : le témoin était prévu. | K-ca3
ca14 | carene | Le Puits de gravité | Un cylindre où la pesanteur tourne. | F-CARENE-DERIVE=Le puits de gravité mène à la Dérive, attachée à la Carène par un fil. | F-CARENE-ROULIS
ca15 | carene | L'Infirmerie | Des lits vides. | Des Tisserands sont morts pendant le voyage : la Graine porte aussi leur mémoire. | K-ca4
de1 | derive | Le Fragment | Un morceau de planète qui dérive. | F-DERIVE-FOSSILE=La Dérive est figée à l'instant de la mort de l'étoile tisserande : on marche dans une supernova arrêtée. | F-CARENE-DERIVE
de2 | derive | La Ville d'origine | Des maisons qui ressemblent à celles des Vanniers. | Les Tisserands vivaient comme les Vanniers : ils tressaient. | F-DERIVE-FOSSILE
de3 | derive | La Lumière arrêtée | Une vague de lumière immobile. | La lumière figée est un bouclier : la première Graine l'a arrêtée pour sauver ce fragment. | F-DERIVE-FOSSILE
de4 | derive | L'École | Des dessins d'enfants en fil. | Les enfants tisserands dessinaient leur étoile en bleu : elle était jeune quand elle est morte. | K-de2
de5 | derive | Le Premier métier | Le premier métier à tisser du monde natal. | La première Graine fut tissée ici, en hâte, la nuit de la fin. | K-de2
de6 | derive | La Place de l'adieu | Des statues tournées vers le ciel. | Ceux qui sont restés ont choisi de ne pas devenir fil. | K-de3
de7 | derive | Le Cratère de la Graine | Un trou parfait. | V-EXODE=Les Tisserands ont fui leur étoile en se tissant dans les fils ; ils y sont encore. | K-de5
de8 | derive | La Maison d'Ourdisse | Un atelier modeste. | Ourdisse tressait des paniers avant de concevoir la Graine. | K-de2
de9 | derive | Le Fil d'origine | Un fil qui part vers les étoiles. | Un fil part de la Dérive hors du système : il mène aux Confins. | V-EXODE
de10 | derive | La Faille de lumière | Une fissure où la lumière se remet à bouger. | Le bouclier faiblit : la Dérive ne survivra pas à la germination. | K-de3
de11 | derive | Le Musée des peuples | Des portraits d'espèces inconnues. | Les Tisserands n'étaient pas les premiers : une autre Graine les avait accueillis jadis. | K-de9
""",
"bourre": """
fu1 | fuseau | La Pointe nord | La pesanteur tire vers les extrémités. | F-FUSEAU-CENTRI=Fuseau tourne si vite que la pesanteur pousse vers ses pointes. | -
fu2 | fuseau | La Taille | Le milieu, où l'on flotte. | Au milieu de Fuseau, on flotte : c'est là qu'est la porte. | F-FUSEAU-CENTRI
fu3 | fuseau | L'Atelier de filage | Des fibres brutes en écheveaux. | Fuseau filait les fibres de la Bourre en fil tisserand. | K-fu2
fu4 | fuseau | La Pointe sud | Le bout opposé, plus usé. | La pointe sud porte une carte gravée. | F-FUSEAU-CENTRI
fu5 | fuseau | La Carte des fils | Toutes les routes du système. | F-CARTE-FILS=Les fils forment un réseau entre les mondes : on peut s'y accrocher. | K-fu4
fu6 | fuseau | Le Poste de garde | Un abri tisserand. | Un gardien protégeait les fils des débris. | K-fu2
fu7 | fuseau | Le Moyeu | L'axe de rotation. | Depuis le moyeu, un fil part vers Dévidoir. | K-fu2
dv1 | devidoir | La Bobine-mère | Un fil sort de l'astéroïde. | F-DEVIDOIR-FIL=Le fil de Dévidoir s'allonge pendant la boucle et atteint Rouet vers 14:00. | -
dv2 | devidoir | Le Mécanisme | Des engrenages de fil. | Le mécanisme déroule le fil à vitesse constante. | F-DEVIDOIR-FIL
dv3 | devidoir | Le Bout du fil | L'extrémité qui avance. | On peut chevaucher le bout du fil jusqu'à Rouet. | F-DEVIDOIR-FIL
dv4 | devidoir | La Salle des poulies | Des poulies immenses. | F-ACCROCHE=Le Peigne peut s'accrocher à un fil tendu : la tension tire alors le voyageur. | K-dv2,F-PEIGNE
dv5 | devidoir | La Réserve | Des écheveaux par milliers. | La Bourre est la réserve de fil du système : tout ce qui fut tissé vient d'ici. | -
dv6 | devidoir | La Fenêtre de Dévidoir | On voit Soufflet et Reflux. | La ceinture sépare le monde du souffle de celui du rebours. | -
qu1 | quenouille | Le Manteau de fibres | Des fibres brutes partout. | F-QUENOUILLE-FEU=Les fibres de Quenouille s'enflamment au contact du réacteur : on s'y pose moteur coupé. | -
qu2 | quenouille | La Clairière brûlée | Une zone calcinée. | Quelqu'un s'est posé ici moteur allumé : la Mésange de Vime. | F-QUENOUILLE-FEU
qu3 | quenouille | Le Cœur de fibre | Au centre, une graine de saule. | Une graine de saule géante dort au cœur de Quenouille. | F-QUENOUILLE-FEU | F-GRAINE-SAULE=La graine de saule de Quenouille germerait si on la plantait sur Osier.
qu4 | quenouille | Le Séchoir | Des fibres tendues vers la lumière. | Les Tisserands séchaient la fibre à la lumière de la Veilleuse. | F-QUENOUILLE-FEU
qu5 | quenouille | La Hutte du cardeur | Un peigne géant. | Le Peigne vannier copie un peigne de cardeur tisserand. | F-PEIGNE
qu6 | quenouille | Le Fil d'allumage | Un fil qui brûle lentement, depuis toujours. | Le fil d'allumage compte les boucles : il a brûlé de presque rien. | K-qu4
ro1 | rouet | La Roue | Une roue immense qui tourne. | F-ROUET-ALIGN=L'entrée du Rouet s'aligne toutes les 60 s. | -
ro2 | rouet | Le Moyeu du Rouet | Le centre immobile. | Le moyeu est un nœud de fils venus de tout le système. | F-ROUET-ALIGN
ro3 | rouet | La Salle des aiguillages | Des fils partent dans toutes les directions. | V-VOYAGE-FIL=Voyage par fil : accroché au Peigne au moment où le fil est tendu, on est tiré jusqu'au monde qu'il relie. | K-ro2,F-ACCROCHE,F-CARTE-FILS
ro4 | rouet | La Jante | Le bord de la roue, où l'on court. | Sur la jante, la pesanteur est celle d'Osier. | F-ROUET-ALIGN
ro5 | rouet | L'Atelier des fils neufs | Des fils prêts à poser. | Les fils neufs étaient destinés à l'anneau d'Ourlet. | K-ro2
ro6 | rouet | Le Poste de l'aiguilleur | Un siège devant mille fils. | F-HORAIRES-FILS=Tableau de l'aiguilleur : chaque fil n'est tendu qu'à des heures précises. | V-VOYAGE-FIL
ro7 | rouet | Le Fil des Confins | Un fil qui part très loin. | Un fil du Rouet mène aux Confins. | V-VOYAGE-FIL
""",
"confins": """
fr1 | frimas | La Haute atmosphère | Des nuages de glace bleue. | F-FRIMAS-GIVRE=Dans l'atmosphère de Frimas, la Nasse givre et s'alourdit : 90 s au plus. | -
fr2 | frimas | Les Aurores-fils | Des aurores en forme de fils. | Les aurores de Frimas sont des fils qui brillent ; ils montent vers la Balise. | -
fr3 | frimas | L'Île de cristal | Une île flottante de glace et de fil. | Les îles flottent tant qu'il fait doux : elles coulent à 18:00. | F-FRIMAS-GIVRE
fr4 | frimas | La Station de glace | Une station tisserande dans un iceberg. | La station écoutait l'espace au-delà du système. | K-fr3
fr5 | frimas | Le Récepteur | Une antenne pointée vers l'extérieur. | L'antenne a reçu une réponse, il y a longtemps. | K-fr4
fr6 | frimas | La Réponse | Un message noué, venu d'ailleurs. | F-REPONSE=Un message en nœuds étrangers : un autre peuple, ailleurs, a reçu une Graine. | K-fr5,F-PEIGNE
fr7 | frimas | L'Océan de neige fondue | Une mer grise sous les nuages. | Sous l'océan dorment des sphères noires. | F-FRIMAS-GIVRE
fr8 | frimas | Le Cimetière de graines | Des sphères noires et froides. | Toutes les Graines ne germent pas : celles-ci n'ont jamais trouvé de témoin. | K-fr7
fr9 | frimas | La Tempête bleue | Un vortex permanent. | Au centre de la tempête, un fil mène à Grésil. | F-FRIMAS-GIVRE
fr10 | frimas | Le Pôle chantant | Un pôle où la glace siffle. | La glace siffle le Chant, une octave plus bas. | - | F-CHANT-GRAVE=Le Chant joué une octave plus bas ouvre aussi la Balise.
gs1 | gresil | La Nuit de Grésil | Une lune presque toujours noire. | F-GRESIL-JOUR=Grésil n'est éclairée qu'entre 10:00 et 12:00 ; sinon, la lanterne est indispensable. | -
gs2 | gresil | Les Fresques de lumière | Des fresques visibles seulement au jour. | Les fresques montrent une Graine qui germe en étoile, et un peuple qui s'en va. | F-GRESIL-JOUR
gs3 | gresil | La Grotte des lanternes | Des lanternes vannières très anciennes. | Des Vanniers sont venus ici avant Vime : on l'avait oublié. | -
gs4 | gresil | Le Puits noir | Un puits sans fond. | Le puits mène à une salle d'où l'on voit les Confins. | K-gs3
gs5 | gresil | La Salle des confins | Une carte du ciel au-delà. | La carte situe l'autre Graine : un système voisin, sans étoile encore. | K-gs4,F-REPONSE
ba1 | balise | La Balise | Une tour au bord du système. | F-BALISE-FENETRE=La Balise émet vers l'extérieur ; elle n'est alignée avec la Graine qu'à 20:30. | -
ba2 | balise | La Salle d'émission | Des fils tendus vers le vide. | La Balise peut transmettre un journal entier. | F-BALISE-FENETRE
ba3 | balise | Le Registre des envois | Des nœuds de dates. | Les Tisserands n'ont jamais rien envoyé : ils attendaient le témoin. | K-ba2
ba4 | balise | Le Fil sortant | Un fil qui part vers les étoiles. | Le fil sortant mène à l'autre Graine : on peut y envoyer un savoir. | K-ba3,F-REPONSE
ba5 | balise | La Chambre de veille | Une couche vide, tournée vers l'extérieur. | V-CONFINS=Une autre Graine attend un témoin, ailleurs : on peut lui transmettre ce qu'on sait. | K-ba4,K-gs5
er1 | errante | Le Noyau | Un rocher de glace qui fume. | F-ERRANTE-PASSAGE=L'Errante passe au plus près de la Veilleuse vers 10:00, puis repart vers les Confins. | -
er2 | errante | La Queue-fil | La queue est un fil lumineux. | La queue de l'Errante est un fil tisserand : on peut la chevaucher. | F-ERRANTE-PASSAGE
er3 | errante | La Grotte du noyau | Une cavité dans la glace. | L'Errante est un messager : elle fait l'aller-retour vers les Confins une fois par millénaire. | K-er2
er4 | errante | Les Inscriptions gelées | Des nœuds dans la glace. | L'Errante a rapporté la réponse de l'autre Graine. | K-er3
er5 | errante | La Chevauchée | Accroché à la queue. | En chevauchant la queue, on rejoint la Balise en deux minutes. | K-er2,V-VOYAGE-FIL
er6 | errante | Le Sillage | Des débris qui suivent la comète. | Le sillage contient des fragments d'une étoile inconnue. | F-ERRANTE-PASSAGE | F-AUTRE-ETOILE=Les fragments du sillage viennent de l'étoile de l'autre Graine.
""",
"coeur": """
om1 | ombrelle | La Voile | Une voile immense entre l'étoile et la station. | F-OMBRELLE-OMBRE=Près de l'étoile, on ne survit que dans l'ombre de la voile, qui rétrécit après 17:00. | -
om2 | ombrelle | Le Quai d'ombre | Un quai dans le cône d'ombre. | Il faut aborder l'Ombrelle par l'arrière, dans l'ombre. | F-OMBRELLE-OMBRE
om3 | ombrelle | La Salle des sondes | Des sondes de fil prêtes à plonger. | Les sondes plongeaient dans l'étoile pour mesurer sa vie. | K-om2
om4 | ombrelle | Le Rapport des sondes | Un fil noué de mesures. | F-VEILLEUSE-ACCEL=Les sondes montrent que la Veilleuse meurt trop vite : quelque chose boit sa matière. | K-om3,F-ETOILE-AGE
om5 | ombrelle | Le Canal de matière | Un fil épais qui part de l'étoile. | Un fil de matière relie la Veilleuse à la Graine. | F-VEILLEUSE-ACCEL
om6 | ombrelle | La Salle de contrôle | Des leviers bloqués. | On pouvait fermer le canal : quelqu'un a bloqué les leviers. | K-om5
om7 | ombrelle | Le Journal de l'Ombrelle | Un journal d'équipe. | V-COEUR=La Graine accélère la mort de la Veilleuse pour germer : sans elle, les Vanniers auraient eu mille ans de plus. | K-om6,F-VEILLEUSE-ACCEL
om8 | ombrelle | Le Dortoir de l'équipe | Des couches tournées vers l'ombre. | L'équipe de l'Ombrelle était divisée, comme le conseil de l'arche. | K-om2
om9 | ombrelle | La Voile déchirée | Le bord de la voile, qui s'effiloche. | La voile perd un fil par boucle… et se refait à chaque réveil. | F-OMBRELLE-OMBRE
om10 | ombrelle | La Chapelle de la lumière | Un lieu de recueillement tisserand. | Les Tisserands vénéraient la lumière, et ont pourtant choisi de la boire. | K-om8
om11 | ombrelle | L'Atelier des voiles | Des métiers à voiles. | On peut réparer la voile pour rester plus longtemps près de l'étoile. | K-om9
om12 | ombrelle | Le Sas solaire | Un sas qui s'ouvre vers l'étoile. | L'ouvrir, c'est mourir ; mais on voit la surface de la Veilleuse de tout près. | K-om11
om13 | ombrelle | La Mémoire de Trame | Un fil coupé, puis renoué. | Trame a bloqué elle-même les leviers : elle avait changé d'avis. | K-om6,V-DEBAT
om14 | ombrelle | La Mesure finale | Une colonne de chiffres. | Sans la Graine, la Veilleuse se serait éteinte doucement, sans supernova. | V-COEUR
ve1 | veilleuse | La Couronne | Le bord brûlant de l'étoile. | Dans la couronne, les fils de matière se voient à l'œil nu. | F-OMBRELLE-OMBRE
ve2 | veilleuse | Les Protubérances | Des arches de feu. | Les protubérances suivent les fils : l'étoile aussi est tissée. | K-ve1
ve3 | veilleuse | La Tache sombre | Une tache qui grandit. | La tache est le point où la Graine boit l'étoile. | K-ve1
ve4 | veilleuse | L'Orbite rasante | Une trajectoire au ras de la surface. | À l'orbite rasante, le temps ralentit : la boucle y semble plus longue. | K-ve1
ve5 | veilleuse | Le Vent stellaire | Un souffle qui pousse la Nasse. | Le vent stellaire peut lancer la Nasse vers Ourlet. | -
ve6 | veilleuse | Le Point d'équilibre | Des débris flottent, immobiles. | Ces débris sont ceux d'une première Ombrelle, détruite. | - | R-OMBRELLE-1=Un débris porte le nom d'une première Ombrelle, brûlée.
ve7 | veilleuse | L'Éclipse de Cendre | Cendre passe devant l'étoile. | Quand Cendre passe devant, le fil de matière apparaît en ombre chinoise. | F-CENDRE-AVALEE
ve8 | veilleuse | Le Dernier regard | L'étoile se boursoufle. | À 20:00, la Veilleuse gonfle : ce n'est pas sa mort, c'est la Graine qui tire. | V-COEUR
""",
"finale": """
gr1 | graine | Le Seuil | Les fils s'écartent… si on sait leur parler. | V-CHANT=Le Chant est accordé : la Graine s'ouvre au témoin. | F-GRAINE-PERIASTRE,F-COCON,A-CRISTAL,A-SOUFFLE,A-REBOURS,V-VOYAGE-FIL,F-GRAINE-NATURE
gr2 | graine | Le Métier | Le cœur du nœud. On y choisit. | V-CHOIX=Semer ou Dénouer. | V-CHANT,V-EXODE
gr3 | graine | La Chambre des témoins | Des silhouettes d'enfants de toutes espèces. | D'autres témoins sont passés ici, dans d'autres Graines : tous ont choisi. | V-CHANT,V-TEMOIN
gr4 | graine | Le Fil d'au-delà | Un fil sort de la Graine vers les Confins. | V-TRANSMETTRE=Troisième fin : transmettre son journal à l'autre Graine. | V-CHANT,V-CONFINS
gr5 | graine | Le Cocon intérieur | La face intérieure du cocon. | Les fils du cocon sont les Tisserands eux-mêmes, endormis. | V-CHANT
gr6 | graine | Le Nœud des noms | Chaque fil porte un nom vannier. | La Graine connaît déjà le nom de chaque Vannier : elle les a appris par vous. | V-CHANT,V-TEMOIN
""",
}

INTERIEURS = set("""os9 pe6 bo5 li8 li11 ce4 ce5 di3 di9 di10 di11 so8 bu2 bu3 bu4 bu5 bu6 bu7 bu8 bu9 rm7
ma1 ma2 ma3 ma4 ma5 ma6 ma7 ga4 ca3 ca4 ca5 ca6 ca7 ca9 ca10 ca11 ca12 ca14 ca15 fu3 dv2 dv4 qu3 ro2 ro3 ro5 ro6
fr4 fr5 fr6 gs4 gs5 ba2 ba3 ba4 ba5 er3 om3 om4 om5 om6 om7 om8 om10 om11 om12 om13 om14
na1 na2 na3 na4 na5 es2 gr1 gr2 gr3 gr4 gr5 gr6""".split())

FINS = [
 dict(id="semer", nom="Semer", requis=["V-CHOIX"], resume="Offrir son journal : la Graine germe, une étoile neuve s'allume ; les Vanniers vivent dans sa mémoire."),
 dict(id="denouer", nom="Dénouer", requis=["V-CHOIX"], resume="Trancher le fil : la boucle cesse ; une dernière journée libre, jusqu'à la fin."),
 dict(id="transmettre", nom="Transmettre", requis=["V-CHOIX","V-TRANSMETTRE"], secrete=True, resume="Envoyer son journal à l'autre Graine : un autre peuple saura, ailleurs."),
]
