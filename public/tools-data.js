// Practice-tool data (risk matrix presets, hierarchy drills, field decisions, flashcards) and UI strings.
window.T={
heroT:["Learn mine safety the way a site runs it","Apprenez la sécurité minière comme un site la pratique"],
heroP:["Short lessons built on the structure of ISO 45001, applied to open-pit and underground mining in the DRC. Pick your path, then work down the pit one bench at a time.","Des leçons courtes construites sur la structure de l’ISO 45001, appliquées aux mines à ciel ouvert et souterraines en RDC. Choisissez votre parcours, puis descendez la fosse, gradin par gradin."],
pAgent:["Safety agent path","Parcours agent de sécurité"],pCon:["Contractor path","Parcours sous-traitant"],
progL:["Your progress","Votre progression"],cont:["Continue","Continuer"],
pitT:["The pit: your modules","La fosse : vos modules"],
copy:["These lessons explain the requirements in plain words and point to clause numbers. They do not reproduce the ISO text: get the official standard from ISO or your national standards body. DRC law references are for study; always check the current official text.","Ces leçons expliquent les exigences avec des mots simples et renvoient aux numéros d’articles. Elles ne reproduisent pas le texte ISO : procurez-vous la norme officielle auprès de l’ISO ou de votre organisme national de normalisation. Les références au droit congolais servent à l’étude ; vérifiez toujours le texte officiel en vigueur."],
toolsT:["Practice on the job","S’entraîner sur le terrain"],
tRisk:["Risk matrix","Matrice des risques"],tRiskD:["Rate a hazard by likelihood and severity, see what action it calls for.","Évaluez un danger selon la probabilité et la gravité, et voyez l’action requise."],
tHier:["Hierarchy drill","Hiérarchie des mesures"],tHierD:["Put real mine controls in order, from most to least effective.","Classez de vraies mesures minières, de la plus efficace à la moins efficace."],
tField:["Field decisions","Décisions de terrain"],tFieldD:["Six situations from the pit and the plant. Stop, fix or carry on?","Six situations dans la fosse et l’usine. Arrêter, corriger ou continuer ?"],
tCards:["Flashcards","Cartes mémoire"],tCardsD:["The terms every auditor and inspector will use with you.","Les termes que tout auditeur et inspecteur utilisera avec vous."],
back:["← Back to the pit","← Retour à la fosse"],
riskT:["How serious is this hazard?","Quelle est la gravité de ce danger ?"],
riskP:["Tap a cell: likelihood across, severity up. Try the examples, then rate a hazard from your own site. Real sites define their own scales (clause 6.1.2.2 asks for a defined method); this is a common 5×5 version.","Touchez une case : probabilité en horizontal, gravité en vertical. Essayez les exemples, puis évaluez un danger de votre site. Chaque site définit ses propres échelles (l’article 6.1.2.2 demande une méthode définie) ; voici une version 5×5 courante."],
axis:["Across: likelihood 1 (rare) → 5 (almost certain). Up: severity 1 (first aid) → 5 (fatality).","Horizontal : probabilité 1 (rare) → 5 (presque certain). Vertical : gravité 1 (premiers soins) → 5 (décès)."],
hierT:["Most effective control first","La mesure la plus efficace d’abord"],
hierP:["Clause 8.1.2 sets the order: eliminate, substitute, engineering and work reorganisation, administrative controls including training, then PPE. Tap the controls in that order.","L’article 8.1.2 fixe l’ordre : éliminer, substituer, mesures techniques et réorganisation du travail, mesures administratives dont la formation, puis EPI. Touchez les mesures dans cet ordre."],
fieldT:["What do you do?","Que faites-vous ?"],cardsT:["Say it before you flip it","Dites-le avant de retourner"],
lesson:["Lesson","Leçon"],quiz:["Quiz","Quiz"],prev:["Previous","Précédent"],next:["Next","Suivant"],toQuiz:["Take the quiz","Passer au quiz"],
finish:["Mark module complete","Terminer le module"],retry:["Try again","Réessayer"],
of:["of","sur"],modsDone:["modules done","modules terminés"],here:["You are here","Vous êtes ici"],
start:["Start","Commencer"],allDone:["Path complete. Review any module or practise the tools.","Parcours terminé. Révisez un module ou entraînez-vous avec les outils."],
benches:["benches","gradins"],check:["Check my order","Vérifier mon ordre"],reset:["Reset","Recommencer"],
flip:["Tap to flip","Touchez pour retourner"],
scoreMsg:["correct","correctes"],passed:["Passed. Module saved.","Réussi. Module enregistré."],
needs:["You need 2 of 3 to pass. Read the explanations and try again.","Il faut 2 sur 3 pour réussir. Lisez les explications et réessayez."]
};
window.RISKP=[
[["Truck vs light vehicle, heavy rain","Camion contre véhicule léger, forte pluie"],4,5],
[["Silica dust at the crusher, sprays broken","Silice au concasseur, brumisation en panne"],4,4],
[["Slip on a wet plant walkway","Glissade sur passerelle mouillée"],3,2],
[["Rockfall from a scaled bench","Chute de pierre d’un gradin purgé"],2,5]
];
window.BANDS=[
[4,"var(--ok)",["Low","Faible"],["Manage with routine procedures. Review when something changes.","Gérer par les procédures courantes. Revoir en cas de changement."]],
[9,"#c98a12",["Medium","Moyen"],["Add controls and set a deadline. Supervisor approval needed.","Ajouter des mesures avec une échéance. Accord du superviseur requis."]],
[16,"var(--red)",["High","Élevé"],["Do not start until controls higher up the hierarchy are in place. Manager approval.","Ne pas commencer avant des mesures plus hautes dans la hiérarchie. Accord du responsable."]],
[25,"#7a0f0a",["Critical","Critique"],["Stop. Work cannot go ahead at this level. Eliminate or redesign the task.","Arrêter. Le travail ne peut pas se faire à ce niveau. Éliminer ou repenser la tâche."]]
];
window.HZ=[
{h:["Falls from height while cleaning spillage under a raised conveyor","Chute de hauteur en nettoyant les déversements sous un convoyeur surélevé"],
o:[[["Redesign chutes so spillage no longer builds up under the conveyor","Revoir les goulottes pour qu’aucun déversement ne s’accumule sous le convoyeur"],0],[["Clean with a long-reach vacuum truck from the ground instead of climbing","Nettoyer depuis le sol avec un camion aspirateur au lieu de grimper"],1],[["Install fixed guardrails on the walkway","Installer des garde-corps fixes sur la passerelle"],2],[["Permit to work and training for work at height","Permis de travail et formation au travail en hauteur"],3],[["Full-body harness clipped to an anchor","Harnais complet accroché à un point d’ancrage"],4]]},
{h:["Silica dust exposure at the primary crusher","Exposition à la silice au concasseur primaire"],
o:[[["Move crushing to a fully automated, unmanned station","Passer à un concassage automatisé sans personnel"],0],[["Feed wetter ore from a different stockpile","Alimenter avec du minerai plus humide d’un autre stock"],1],[["Water sprays, enclosure and extraction at transfer points","Brumisation, capotage et aspiration aux points de transfert"],2],[["Limit time in the zone, rotate tasks, health surveillance","Limiter le temps en zone, alterner les tâches, surveillance médicale"],3],[["Fit-tested respirators","Masques respiratoires ajustés et testés"],4]]}
];
window.LV=[["Eliminate","Éliminer"],["Substitute","Substituer"],["Engineering","Technique"],["Administrative","Administratif"],["PPE","EPI"]];
window.FD=[
{s:["Fresh cracks and small rocks falling from the bench above an excavator that is loading trucks.","Des fissures récentes et de petites pierres tombent du gradin au-dessus d’une pelle qui charge des camions."],
o:[[["Let the loading continue and report at the end of the shift","Laisser charger et signaler en fin de poste"],0],[["Stop the work, move people and equipment clear, call the geotechnical engineer","Arrêter, éloigner personnes et engins, appeler le géotechnicien"],2],[["Tell the operator to load faster and finish the block","Dire à l’opérateur de charger plus vite pour finir le bloc"],0]],
x:["Imminent serious danger: stop, clear the area, get the specialist (7.3 f, 8.2). Ground movement can accelerate without warning.","Danger grave et imminent : arrêter, dégager, appeler le spécialiste (7.3 f, 8.2). Un mouvement de terrain peut s’accélérer sans prévenir."]},
{s:["A contractor fitter arrives at the gate without site induction. He says the job only takes one hour.","Un mécanicien sous-traitant arrive à la barrière sans induction. Il dit que le travail ne prend qu’une heure."],
o:[[["Let him in with a colleague, it is only one hour","Le laisser entrer avec un collègue, ce n’est qu’une heure"],0],[["No access until he completes the induction, or per site rules a short visitor induction with a permanent escort and no hazardous work","Pas d’accès sans induction, ou selon les règles du site une induction visiteur avec escorte permanente et aucun travail dangereux"],2],[["Ask him to sign a paper saying he accepts the risk","Lui faire signer une décharge de responsabilité"],0]],
x:["Contractors must meet the site’s requirements before working (8.1.4.2). Signing away risk does not exist in the standard: the mine keeps responsibility.","Les sous-traitants doivent respecter les exigences du site avant de travailler (8.1.4.2). Une décharge n’existe pas dans la norme : la mine reste responsable."]},
{s:["A fitter is about to clear a blockage on a conveyor. He says isolation is not needed because he will be quick.","Un mécanicien va dégager un bourrage sur un convoyeur. Il dit que la consignation est inutile car il fera vite."],
o:[[["Stand by the stop button while he works","Rester près du bouton d’arrêt pendant qu’il travaille"],1],[["Stop him: isolate, lock, tag and test for zero energy before anyone touches it","L’arrêter : isoler, cadenasser, étiqueter et vérifier l’absence d’énergie avant toute intervention"],2],[["Let him go ahead, he is experienced","Le laisser faire, il est expérimenté"],0]],
x:["A person at a stop button is a weak administrative control; human reaction is too slow. Lockout makes the energy physically unavailable. Quick jobs are when conveyors kill.","Une personne au bouton d’arrêt est une mesure administrative faible : la réaction humaine est trop lente. La consignation rend l’énergie physiquement indisponible. C’est pendant les interventions rapides que les convoyeurs tuent."]},
{s:["Heavy rain has made the haul road slippery. Production wants to keep hauling at full speed.","La forte pluie a rendu la piste glissante. La production veut continuer à pleine vitesse."],
o:[[["Apply the wet-weather rule: lower speed limits, bigger gaps, or pause hauling until the road is treated","Appliquer la règle temps de pluie : vitesse réduite, distances accrues, ou pause jusqu’au traitement de la piste"],2],[["Keep going, the drivers know the road","Continuer, les chauffeurs connaissent la piste"],0],[["Tell drivers to be careful","Dire aux chauffeurs de faire attention"],1]],
x:["Same hazard, higher risk. A site rule for wet weather is planned control (6.1.4, 8.1.1). ‘Be careful’ is not a control.","Même danger, risque plus élevé. Une règle temps de pluie est une mesure planifiée (6.1.4, 8.1.1). « Faites attention » n’est pas une mesure."]},
{s:["A worker tells you privately about a near-miss with a reversing loader. He asks you not to report it because he fears losing his job.","Un travailleur vous parle en privé d’un presque-accident avec une chargeuse en marche arrière. Il demande de ne pas le signaler par peur de perdre son emploi."],
o:[[["Keep it secret to protect him","Garder le secret pour le protéger"],0],[["Report the hazard without naming him if possible, and escalate any threat of reprisal","Signaler le danger sans le nommer si possible, et remonter toute menace de représailles"],2],[["Report it with his name so he learns a lesson","Le signaler avec son nom pour qu’il apprenne"],0]],
x:["The hazard must be fixed before the next near-miss becomes a fatality, and the worker must be protected (5.1 k, 5.4 c). Fear of reporting is a system problem for leadership.","Le danger doit être traité avant que le prochain presque-accident devienne mortel, et le travailleur protégé (5.1 k, 5.4 c). La peur de signaler est un problème de système pour la direction."]},
{s:["The dust sprays at the crusher are broken. The supervisor says: give everyone extra masks and carry on.","La brumisation du concasseur est en panne. Le superviseur dit : donnez des masques en plus et continuez."],
o:[[["Accept, masks protect them","Accepter, les masques protègent"],0],[["Masks as a temporary measure only, raise an urgent repair order, limit time in the zone, record it","Masques en mesure temporaire uniquement, demande de réparation urgente, temps limité en zone, enregistrement"],2],[["Shut the whole mine","Fermer toute la mine"],1]],
x:["Losing an engineering control drops you to PPE, the weakest level (8.1.2). Keep it short, restore the sprays, and treat it as a nonconformity.","Perdre une mesure technique vous ramène aux EPI, le niveau le plus faible (8.1.2). Limitez la durée, réparez, et traitez-le comme une non-conformité."]}
];
window.FC=[
[["Hazard","Danger"],["A source that could cause injury or ill health.","Une source pouvant causer une blessure ou une atteinte à la santé."]],
[["OH&S risk","Risque SST"],["Likelihood of a work-related hazardous event or exposure combined with how severe the harm could be.","La probabilité d’un événement ou d’une exposition dangereuse liée au travail, combinée à la gravité du dommage."]],
[["Worker","Travailleur"],["Anyone doing work under the organisation’s control, including contractors and agency staff.","Toute personne travaillant sous le contrôle de l’organisme, sous-traitants et intérimaires compris."]],
[["Incident","Incident"],["An event from work that causes or could cause injury or ill health. A near-miss is one.","Un événement lié au travail qui cause ou pourrait causer une blessure ou une atteinte à la santé. Le presque-accident en est un."]],
[["Nonconformity","Non-conformité"],["A requirement that is not met.","Une exigence non satisfaite."]],
[["Corrective action","Action corrective"],["Action to remove the cause of an incident or nonconformity so it does not happen again.","Action pour éliminer la cause d’un incident ou d’une non-conformité et éviter qu’il ne se reproduise."]],
[["Consultation","Consultation"],["Asking for views before deciding.","Demander des avis avant de décider."]],
[["Participation","Participation"],["Taking part in the decision.","Prendre part à la décision."]],
[["Competence","Compétence"],["Being able to use knowledge and skills to get the intended result.","Être capable d’appliquer connaissances et savoir-faire pour obtenir le résultat voulu."]],
[["Documented information","Information documentée"],["Information that must be controlled and kept: documents (maintained) and records (retained as evidence).","Information à maîtriser et conserver : documents (tenus à jour) et enregistrements (conservés comme preuve)."]],
[["Continual improvement","Amélioration continue"],["Repeated effort to get better over time, not necessarily everywhere at once.","Effort répété pour progresser dans le temps, pas forcément partout à la fois."]],
[["Top management","Direction"],["The people who direct and control the organisation at the highest level. They keep ultimate accountability.","Les personnes qui dirigent l’organisme au plus haut niveau. Elles gardent la responsabilité finale."]]
];
