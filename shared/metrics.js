/**
 * Règles médicales de Constance.
 * Chaque repère affiché cite une entrée de SOURCES. Ne rien ajouter ici sans source officielle
 * française (HAS, Assurance Maladie, sociétés savantes) ou de l'OMS. Voir docs/SOURCES.md.
 */
import { valueAt } from './who.js';

export const SOURCES = {
  ameliTA: ['Assurance Maladie', 'Comment prendre sa tension artérielle à domicile ?', 'https://www.ameli.fr/assure/sante/bons-gestes/soins/prendre-tension-arterielle-domicile'],
  hasTA: ['HAS et SFHTA', 'Prise en charge de l’hypertension artérielle de l’adulte', 'https://www.has-sante.fr/jcms/c_2059286/fr/prise-en-charge-de-l-hypertension-arterielle-de-l-adulte'],
  cnamTA: ['Assurance Maladie et SFHTA', 'Bien pratiquer l’automesure tensionnelle', 'https://www.sfhta.eu/wp-content/uploads/2025/06/Brochure-4-pages-version-web-imprimable_VF.pdf'],
  cnamMemo: ['Assurance Maladie, après avis de la HAS', 'Mesure de la pression artérielle en dehors du cabinet médical', 'https://www.sfhta.eu/wp-content/uploads/2025/06/memo_mesure_pression_arterielle_hors_du_cabinet_medical_cnam-2.pdf'],
  omsTA: ['OMS', 'Hypertension : principaux faits', 'https://www.who.int/fr/news-room/fact-sheets/detail/hypertension'],
  omsSel: ['OMS Méditerranée orientale', 'Principaux faits sur l’hypertension artérielle', 'https://www.emro.who.int/fr/world-health-days/journee-mondiale-de-la-sante-2013/facts-high-blood-pressure-factsheet-whd-2013.html'],
  omsIMC: ['OMS', 'Principaux repères sur l’obésité et le surpoids', 'https://www.who.int/fr/news-room/fact-sheets/detail/obesity-and-overweight'],
  omsCourbes: ['OMS', 'Références de croissance, 5 à 19 ans', 'https://www.who.int/tools/growth-reference-data-for-5to19-years'],
  ameliIMC: ['Assurance Maladie', 'Calcul d’IMC, tour de taille et bilan médical', 'https://www.ameli.fr/assure/sante/themes/surpoids-obesite-adulte/calcul-imc-bilan-medical'],
  hasIMC: ['HAS', 'Surpoids et obésité de l’adulte : prise en charge de premier recours', 'https://www.has-sante.fr/jcms/c_964938/fr/surpoids-et-obesite-de-l-adulte-prise-en-charge-medicale-de-premier-recours'],
  hasGuide: ['HAS', 'Guide du parcours de soins : surpoids et obésité de l’adulte (2023)', 'https://www.has-sante.fr/upload/docs/application/pdf/2023-02/guide._parcours_surpoids-obesite_de_ladulte.pdf'],
  hasEnf: ['HAS', 'Surpoids et obésité de l’enfant et de l’adolescent', 'https://www.has-sante.fr/jcms/c_964941/fr/surpoids-et-obesite-de-l-enfant-et-de-l-adolescent-actualisation-des-recommandations-2003'],
  ffc: ['Fédération française de cardiologie', 'Les troubles du rythme cardiaque', 'https://www.fedecardio.org/je-m-informe/les-troubles-du-rythme-cardiaque/'],
  ffcRepos: ['Fédération française de cardiologie', 'Brochure « Les troubles du rythme »', 'https://www.fedecardio.org/wp-content/uploads/2021/03/2020-TROUBLE-RYTHME-Web.pdf'],
  omsO2: ['OMS Afrique', 'Oxymétrie de pouls à domicile (contexte COVID-19)', 'https://www.afro.who.int/sites/default/files/Covid-19/Techinical%20documents/GUIDELINES%20FOR%20THE%20USE%20OF%20PULSE%20OXIMETRY%20IN%20MONITORING%20COVID-19%20PATIENTS%20IN%20HBIC-%20French.pdf'],
  ameliGly: ['Assurance Maladie', 'Symptômes et diagnostic du diabète', 'https://www.ameli.fr/assure/sante/themes/diabete-adulte/diabete-symptomes-evolution/diagnostic-diabete'],
  hasDiab: ['HAS', 'Dépistage du diabète de type 2, note de cadrage (2026)', 'https://www.has-sante.fr/upload/docs/application/pdf/2026-01/dir3/note_cadrage_depistage_diabete_type_2_vf.pdf'],
  hasFievre: ['HAS', 'Prise en charge de la fièvre chez l’enfant', 'https://www.has-sante.fr/upload/docs/application/pdf/2016-10/fiche_memo_-_prise_en_charge_de_la_fievre_chez_lenfant.pdf'],
  sfmu: ['Société française de médecine d’urgence', 'FRENCH, grille de tri aux urgences (2018)', 'https://www.sfmu.org/upload/referentielsSFMU/FRENCH_A4_v181003.pdf'],
  sfmuIoa: ['Société française de médecine d’urgence', 'Référentiel de l’infirmier organisateur de l’accueil (2020)', 'https://www.sfmu.org/upload/referentielsSFMU/IOA_r%C3%A9f%C3%A9rentiel_SFMU2020.pdf'],
  ameliHypo: ['Assurance Maladie', 'Diabète : hypoglycémie, hyperglycémie et acidocétose', 'https://www.ameli.fr/assure/sante/themes/diabete-adulte/diabete-symptomes-evolution/acido-cetose-hypoglycemie-hyperglycemie'],
  ffd: ['Fédération française des diabétiques', 'Glycémie', 'https://www.federationdesdiabetiques.org/information/glycemie'],
  spfVaccins: ['Santé publique France', 'Les vaccins à tous les âges, calendrier 2026', 'https://professionnels.vaccination-info-service.fr/Ressources'],
  spVaccins: ['Service Public', 'Calendrier des vaccinations', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F724'],
  spEnfant: ['Service Public', 'Examens médicaux obligatoires de l’enfant', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F967'],
  spDents: ['Service Public', 'M’T dents tous les ans, de 3 à 24 ans', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F243'],
  ameliDents: ['Assurance Maladie', 'Prévenir la maladie des gencives', 'https://www.ameli.fr/assure/sante/themes/maladie-gencives/prevention'],
  incaDepistage: ['Institut national du cancer', 'Détecter tôt pour mieux soigner', 'https://www.cancer.fr/toute-l-information-sur-les-cancers/se-faire-depister/detecter-tot-pour-mieux-soigner'],
  ameliVue: ['Assurance Maladie', 'Diagnostiquer tôt l’hypertonie oculaire et le glaucome', 'https://www.ameli.fr/assure/sante/themes/glaucome/symptomes-diagnostic'],
  mbp: ['Ministère de la Santé', 'Mon bilan prévention', 'https://sante.gouv.fr/mon-bilan-prevention-en-quoi-ca-consiste'],
  ameliT: ['Assurance Maladie', 'Comment bien prendre la température ?', 'https://www.ameli.fr/assure/sante/bons-gestes/soins/prendre-temperature'],
};

/** Signes repris de la fiche OMS sur l'hypertension ; 15 et 112 sont les numéros d'urgence en France. */
export const URGENCE = 'En cas de douleur dans la poitrine, de difficulté à respirer, de confusion, de trouble de la vue ou de maux de tête intenses, appelez le 15 ou le 112.';

/** Résultat d'évaluation. level : ok | warn | alert | none. call : '15' ou 'medecin' si la valeur est extrême. */
const R = (level, title, tips, sources = [], urgent = false, call = null) => ({ level, title, tips, sources, urgent, call });
const ALERT = (call, title, tips, sources) => R('alert', title, tips, sources, true, call);
const RECHECK = 'Reprenez tout de suite la mesure au calme.';
/** Repère de tension : objectif fixé par le médecin s'il existe, sinon 135/85. */
export const bpGoal = (p) => p.bpTarget ?? { sys: 135, dia: 85 };
const fr = (n, d = 1) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

export const bmi = (kg, cm) => kg / (cm / 100) ** 2;

/** Âge révolu en années à une date donnée. birth : 'AAAA-MM-JJ'. */
export function ageAt(birth, at = new Date()) {
  const [y, m, d] = birth.slice(0, 10).split('-').map(Number), n = new Date(at);
  return n.getFullYear() - y - (n.getMonth() + 1 < m || (n.getMonth() + 1 === m && n.getDate() < d) ? 1 : 0);
}
export function monthsAt(birth, at = new Date()) {
  const [y, m, d] = birth.slice(0, 10).split('-').map(Number), n = new Date(at);
  return (n.getFullYear() - y) * 12 + n.getMonth() + 1 - m + (n.getDate() - d) / 30.4375;
}
export const isAdult = (p, at) => ageAt(p.birthDate, at) >= 18;

function evalBmi(kg, ctx) {
  const i = bmi(kg, ctx.heightCm), t = 'IMC ' + fr(i);
  if (!ctx.adult) {
    const over = valueAt('bmi', ctx.sex, ctx.months, 1), obese = valueAt('bmi', ctx.sex, ctx.months, 2);
    if (over == null) return R('none', t, ['Avant 5 ans, l’IMC se lit sur les courbes du carnet de santé, avec le médecin qui suit l’enfant.'], ['hasEnf']);
    if (i > obese) return R('warn', t + ', zone obésité pour l’âge', ['L’IMC dépasse 2 écarts-types au-dessus de la médiane de l’OMS. Montrez cette courbe au médecin qui suit l’enfant.'], ['omsIMC', 'hasEnf']);
    if (i > over) return R('warn', t + ', zone surpoids pour l’âge', ['L’IMC dépasse 1 écart-type au-dessus de la médiane de l’OMS. Parlez-en au médecin, surtout si la courbe monte rapidement.'], ['omsIMC', 'hasEnf']);
    return R('none', t, ['L’IMC est sous le seuil de surpoids de l’OMS pour cet âge. L’évolution de la courbe compte plus qu’une valeur isolée.'], ['omsIMC', 'hasEnf']);
  }
  if (i >= 30) return R('warn', t + ', zone obésité', ['Parlez-en à votre médecin, qui évaluera votre situation dans son ensemble.', 'Entre 25 et 35, mesurez aussi votre tour de taille.'], ['omsIMC', 'hasIMC', 'ameliIMC']);
  if (i >= 25) return R('warn', t + ', zone surpoids', ['En simple surpoids, l’objectif est avant tout de ne pas prendre de poids.', 'Mesurez aussi votre tour de taille : il précise le risque.'], ['hasIMC', 'ameliIMC']);
  if (i < 18.5) return R('warn', t + ', zone maigreur', ['Parlez-en à votre médecin, surtout si la perte de poids est récente ou involontaire.'], ['hasIMC']);
  return R('ok', t + ', zone de référence', ['Votre IMC se situe entre 18,5 et 25. Mesurez-le au moins une fois par an.'], ['hasIMC', 'hasGuide']);
}

const ENCEINTE = 'Enceinte, contactez rapidement votre maternité, votre sage-femme ou votre médecin : ces repères ne couvrent pas la grossesse.';
const KID = 'Les repères de l’adulte ne s’appliquent pas aux enfants. Montrez ce relevé au médecin qui suit l’enfant.';

/** min/max : bornes de saisie (plausibilité), pas des repères médicaux. */
export const METRICS = {
  ta: {
    name: 'Tension artérielle', short: 'Tension', unit: 'mmHg', digits: 0, min: 60, max: 280, min2: 30, max2: 180, axis: [60, 160],
    tips: ['Évitez l’effort, le tabac, le café et les repas pendant les 30 minutes qui précèdent.', 'Asseyez-vous au calme 3 à 5 minutes, dos appuyé, jambes décroisées, pieds à plat.', 'Posez le bras nu sur la table, brassard 2 cm au-dessus du pli du coude, à hauteur du cœur.', 'Utilisez toujours le même bras, sans parler ni bouger, avec un tensiomètre de bras validé.'], tipSources: ['cnamTA', 'ameliTA'],
    evaluate(v, ctx, v2) {
      if (!ctx.adult) return R('none', 'Mesure enregistrée', [KID], ['hasTA']);
      if (v >= 220) return ALERT('15', 'Tension extrêmement élevée', [`${RECHECK} Si la valeur se confirme, appelez le 15 ou le 112.`, ENCEINTE], ['sfmu', 'hasTA']);
      if (v >= 180 || v2 >= 110) return ALERT('medecin', 'Tension très élevée', ['Appelez votre médecin sans attendre, même si vous vous sentez bien. La HAS parle d’hypertension sévère à ce niveau.', ENCEINTE], ['hasTA', 'cnamMemo', 'omsTA', 'sfmu']);
      if (v <= 70) return ALERT('15', 'Tension extrêmement basse', [`${RECHECK} Si la valeur se confirme, allongez-vous et appelez le 15 ou le 112.`], ['sfmu']);
      if (v <= 90) return ALERT('medecin', 'Tension basse', [`${RECHECK} Si la valeur se confirme et n’est pas habituelle pour vous, appelez votre médecin.`, 'En cas de malaise ou de sueurs froides, appelez le 15 ou le 112.'], ['sfmu']);
      const g = ctx.target;
      if (g) return v >= g.sys || v2 >= g.dia
        ? R('warn', `Au-dessus de votre objectif de ${g.sys}/${g.dia}`, ['Cet objectif vous a été fixé par votre médecin. Une seule série ne permet pas de conclure : mesurez matin et soir pendant 3 jours, puis montrez-lui le relevé.', 'Ne modifiez jamais un traitement sans avis médical.', ENCEINTE], ['hasTA', 'cnamTA'])
        : R('ok', `Sous votre objectif de ${g.sys}/${g.dia}`, ['Cet objectif vous a été fixé par votre médecin. Le repère général à domicile est de 135/85 mmHg.'], ['hasTA', 'cnamTA']);
      if (v >= 135 || v2 >= 85) return R('warn', 'Au-dessus du repère de 135/85', ['Une seule série ne permet pas de conclure. Mesurez matin et soir pendant 3 jours, puis montrez le relevé à votre médecin.', ...(ctx.age >= 80 ? ['Après 80 ans, sous traitement, la HAS accepte une systolique inférieure à 145 à domicile. Votre médecin fixe votre objectif.'] : []), 'Moins de 5 g de sel par jour, au moins 30 minutes de marche quotidienne et peu d’alcool aident à faire baisser la tension.', 'Ne modifiez jamais un traitement sans avis médical.', ENCEINTE], ['hasTA', 'cnamTA', 'omsSel']);
      return R('ok', 'Sous le repère de 135/85', ['À domicile, l’hypertension se définit à partir de 135/85 mmHg. Seul votre médecin peut fixer un objectif différent.', 'Même sans symptôme, une mesure par an est recommandée.'], ['hasTA', 'cnamTA']);
    },
  },
  poids: { name: 'Poids', short: 'Poids', unit: 'kg', digits: 1, min: 1, max: 400, tips: [], tipSources: [], evaluate: evalBmi },
  fc: {
    name: 'Rythme cardiaque', short: 'Pouls', unit: 'bpm', digits: 0, min: 25, max: 250, axis: [44, 108],
    tips: ['Mesurez au repos : l’effort et les émotions accélèrent le cœur.', 'Sans appareil, posez l’index et le majeur sur l’artère du poignet, comptez 15 secondes et multipliez par 4.'], tipSources: ['ffcRepos'],
    evaluate(v, ctx) {
      if (!ctx.adult) return v >= (ctx.age < 1 ? 180 : 160)
        ? ALERT('15', 'Rythme très rapide pour un enfant', [`${RECHECK} Si la valeur se confirme au repos, appelez le 15 ou le 112.`], ['sfmu'])
        : R('none', 'Mesure enregistrée', [KID]);
      if (v >= 130) return ALERT('15', 'Rythme très rapide', [`${RECHECK} Si la valeur se confirme au repos, appelez le 15 ou le 112.`], ['sfmu']);
      if (v <= 40) return ALERT('15', 'Rythme très lent', [`${RECHECK} Si la valeur se confirme, appelez le 15 ou le 112.`, 'Un rythme lent peut être normal chez un sportif entraîné : votre médecin peut vous le confirmer.'], ['sfmu', 'ffcRepos']);
      if (v > 100) return R('warn', 'Rythme rapide au repos', ['Au-dessus de 100 battements par minute, on parle de tachycardie. Reprenez la mesure au calme. Si cela persiste, consultez.'], ['ffc'], true);
      if (v < 50) return R('warn', 'Rythme lent au repos', ['En dessous de 50 battements par minute, on parle de bradycardie. Elle est normale chez le sportif entraîné ; sinon, parlez-en à votre médecin.'], ['ffc', 'ffcRepos'], true);
      return R('ok', 'Ni trop lent ni trop rapide', ['Au repos, le cœur bat le plus souvent entre 60 et 80 fois par minute. On parle de tachycardie au-dessus de 100 et de bradycardie en dessous de 50.'], ['ffcRepos', 'ffc']);
    },
  },
  spo2: {
    name: 'Oxymètre de pouls', short: 'Oxygène', unit: '%', digits: 0, min: 50, max: 100, axis: [86, 100],
    tips: ['Retirez le vernis ou le faux ongle : ils faussent la mesure vers le bas.', 'Réchauffez vos mains : des doigts froids faussent aussi la mesure.', 'Attendez 30 à 60 secondes, au calme et sans bouger, avant de lire la valeur.'], tipSources: ['omsO2'],
    evaluate(v) {
      if (v <= 90) return ALERT('15', 'Oxygène dangereusement bas', ['À 90 % et moins, l’OMS parle d’urgence médicale. Vérifiez le capteur, puis appelez le 15 ou le 112 si la valeur se confirme.', 'Avec une maladie respiratoire chronique, suivez la cible donnée par votre médecin.'], ['omsO2', 'sfmu']);
      if (v <= 94) return R('warn', 'Oxygène sous le repère', ['Vérifiez le placement du capteur et reprenez la mesure. Si la valeur se confirme, contactez un médecin sans attendre.', 'Avec une maladie respiratoire chronique, suivez la cible donnée par votre médecin.'], ['omsO2'], true);
      return R('ok', 'Au-dessus de 94 %', ['Repère de l’OMS, établi pour le suivi à domicile pendant l’épidémie de COVID-19. Si vous êtes essoufflé, consultez même avec une valeur normale.'], ['omsO2']);
    },
  },
  taille: {
    name: 'Taille', short: 'Taille', unit: 'cm', digits: 1, min: 40, max: 230, childOnly: true,
    tips: ['La taille sert à calculer l’IMC et à suivre la croissance.'], tipSources: ['hasEnf'],
    evaluate: () => R('none', 'Taille enregistrée', ['Les prochains IMC seront calculés avec cette taille. Montrez la courbe au médecin qui suit l’enfant.'], ['hasEnf']),
  },
  gly: {
    name: 'Glycémie à jeun', short: 'Glycémie', unit: 'g/L', digits: 2, min: 0.2, max: 6,
    tips: ['Mesurez à jeun. Le diagnostic repose sur une prise de sang en laboratoire, pas sur un lecteur personnel.'], tipSources: ['ameliGly'],
    evaluate(v) {
      if (v < 0.7) return ALERT('medecin', 'Hypoglycémie', ['Prenez tout de suite l’équivalent de 15 g de sucre, reposez-vous, puis mesurez de nouveau après 15 minutes.', 'Appelez le 15 ou le 112 si la glycémie ne remonte pas ou si l’état s’aggrave. Ne donnez rien à avaler à une personne inconsciente.', 'Prévenez votre médecin, surtout sous insuline ou sous traitement du diabète.'], ['ameliHypo', 'ffd']);
      if (v >= 2.5) return ALERT('medecin', 'Glycémie très élevée', ['Appelez votre médecin aujourd’hui. Si vous avez de quoi le faire, recherchez des corps cétoniques.', 'Appelez le 15 ou le 112 en cas d’acétone, de vomissements, de douleur au ventre, de somnolence ou de confusion.'], ['ffd', 'ameliHypo', 'sfmu']);
      if (v >= 1.26) return R('warn', 'Glycémie élevée', ['Le diabète se définit par une glycémie à jeun d’au moins 1,26 g/L, constatée à 2 reprises. Consultez votre médecin.'], ['ameliGly', 'hasDiab']);
      if (v >= 1.1) return R('warn', 'Zone de prédiabète', ['Entre 1,10 et 1,25 g/L à jeun, parlez-en à votre médecin.'], ['ameliGly', 'hasDiab']);
      return R('none', 'Sous 1,10 g/L', ['La valeur se situe entre le seuil d’hypoglycémie, 0,70 g/L, et celui du prédiabète.'], ['ameliGly']);
    },
  },
  tt: {
    name: 'Tour de taille', short: 'Tour de taille', unit: 'cm', digits: 0, min: 30, max: 250,
    tips: ['Mesurez à mi-distance entre la dernière côte et le haut de l’os de la hanche.', 'Tenez le mètre ruban à l’horizontale, bras le long du corps, à la fin d’une expiration normale.'], tipSources: ['hasGuide'],
    evaluate(v, ctx) {
      if (!ctx.adult) return R('none', 'Mesure enregistrée', [KID]);
      return v >= (ctx.sex === 'F' ? 80 : 94)
        ? R('warn', 'Au-dessus du repère', ['À partir de 80 cm chez la femme et 94 cm chez l’homme, le risque de diabète et de maladie cardiovasculaire augmente. Parlez-en à votre médecin.'], ['hasIMC', 'ameliIMC'])
        : R('ok', 'Sous le repère', ['Le repère est de 80 cm chez la femme et 94 cm chez l’homme.'], ['hasIMC', 'ameliIMC']);
    },
  },
  temp: {
    name: 'Température', short: 'Température', unit: '°C', digits: 1, min: 33, max: 43,
    tips: ['Le seuil dépend du mode de prise : 38 °C par voie rectale ou dans l’oreille, 37,5 °C dans la bouche.'], tipSources: ['ameliT'],
    evaluate(v, ctx) {
      if (v <= 35.2) return ALERT('15', 'Température très basse', ['Vérifiez le thermomètre et reprenez la mesure. Si la valeur se confirme, réchauffez-vous et appelez le 15 ou le 112.'], ['sfmu']);
      if (v > 38 && ctx.months < 3) return ALERT('15', 'Fièvre avant 3 mois', ['Avant 3 mois, la fièvre demande un avis médical immédiat. Appelez le 15 ou le 112.'], ['hasFievre']);
      if (v >= 40) return ALERT('medecin', 'Fièvre très élevée', ['Appelez un médecin aujourd’hui.', 'Appelez le 15 ou le 112 en cas de confusion, de maux de tête intenses ou de taches violacées sur la peau.'], ['sfmu']);
      return v > 38
      ? R('warn', 'Fièvre', ['Au-dessus de 38 °C, on parle de fièvre. Demandez un avis médical si elle persiste ou vous inquiète.'], ['hasFievre', 'ameliT'])
      : R('none', 'Température enregistrée', ['Pas de fièvre si la mesure est rectale ou dans l’oreille. Dans la bouche, le seuil est de 37,5 °C.'], ['ameliT']);
    },
  },
};
export const KINDS = Object.keys(METRICS);

/** Constantes visibles pour un profil. */
export const kindsFor = (p) => KINDS.filter((k) => (!METRICS[k].childOnly || !isAdult(p)));

/** Contexte d'évaluation à la date de la mesure. heights : mesures de taille, triées par date croissante. */
export function context(p, at, heights = []) {
  const t = +new Date(at), known = heights.filter((h) => +new Date(h.measuredAt) <= t + 864e5);
  return { adult: isAdult(p, at), age: ageAt(p.birthDate, at), target: p.bpTarget ?? null, sex: p.sex, months: monthsAt(p.birthDate, at), heightCm: known.at(-1)?.value ?? heights[0]?.value ?? p.heightCm };
}
export const evaluate = (m, p, heights) => METRICS[m.kind].evaluate(m.value, context(p, m.measuredAt, heights), m.value2);
export const format = (kind, v, v2) => (kind === 'ta' ? `${Math.round(v)}/${Math.round(v2)}` : fr(v, METRICS[kind].digits));

/** Lignes de repère horizontales : [valeur, libellé, danger ?]. */
export function references(kind, p) {
  const o2 = [[94, 'Bas : 94 % et moins'], [90, 'Danger : 90 % et moins', true]], gly = [[1.26, 'Diabète : 1,26 g/L'], [1.1, 'Prédiabète : 1,10 g/L'], [0.7, 'Hypoglycémie : 0,70 g/L', true]], temp = [[38, 'Fièvre au-dessus de 38 °C']];
  if (!isAdult(p)) return { spo2: o2, gly, temp }[kind] ?? [];
  const kg25 = 25 * (p.heightCm / 100) ** 2, g = bpGoal(p), w = p.bpTarget ? 'Objectif' : 'Repère', cm = p.sex === 'F' ? 80 : 94;
  return { ta: [[g.sys, `${w} ${g.sys}`], [g.dia, `${w} ${g.dia}`]], imc: [[25, 'Surpoids à partir de 25'], [18.5, 'Maigreur sous 18,5']], poids: [[kg25, `IMC 25 : ${fr(kg25)} kg`]], fc: [[100, 'Haut : tachycardie au-dessus de 100'], [50, 'Bas : bradycardie en dessous de 50']], spo2: o2, gly, tt: [[cm, `Repère ${cm} cm`]], temp }[kind] ?? [];
}
/** Seuils d'alerte, tracés seulement quand les mesures s'en approchent. */
export const dangers = (kind, p) => (isAdult(p) ? { ta: [[180, 'Alerte 180'], [110, 'Alerte 110']], fc: [[130, 'Danger : 130 et plus'], [40, 'Danger : 40 et moins']], gly: [[2.5, 'Alerte : 2,50 g/L']], temp: [[40, 'Alerte : 40 °C']] }[kind] : null) ?? [];
/** Zone habituelle : [bas, haut, libellé]. */
export const usualRange = (kind, p) => (kind === 'fc' && isAdult(p) ? [60, 80, 'Habituel au repos : 60 à 80'] : null);

/** Courbes OMS pour un enfant de 5 à 19 ans : [libellé, z]. */
export const childCurves = (kind) => ({ imc: ['bmi', [['Obésité', 2], ['Surpoids', 1], ['Médiane OMS', 0]]], taille: ['height', [['+2 écarts-types', 2], ['Médiane OMS', 0], ['−2 écarts-types', -2]]] })[kind];

const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
/** Moyenne des 3 prises : [[sys, dia, pouls|null] x 3]. */
export function averageReadings(r) {
  const pulses = r.map((x) => x[2]).filter(Boolean);
  return { value: Math.round(avg(r.map((x) => x[0]))), value2: Math.round(avg(r.map((x) => x[1]))), pulse: pulses.length ? Math.round(avg(pulses)) : null };
}

/** Règle des 3 : 3 jours, matin et soir. start : 'AAAA-MM-JJ' local. Les tensions sont rangées par demi-journée. */
export function bpSeries(start, measurements, localDay) {
  if (!start) return null;
  const slots = Array(6).fill(null), s = Date.parse(start + 'T00:00Z');
  for (const m of measurements) {
    if (m.kind !== 'ta') continue;
    const { day, hour } = localDay(m.measuredAt), d = Math.round((Date.parse(day + 'T00:00Z') - s) / 864e5);
    if (d >= 0 && d < 3) slots[d * 2 + (hour >= 14 ? 1 : 0)] ??= m;
  }
  const done = slots.filter(Boolean);
  return { slots, count: done.length, mean: done.length ? { value: Math.round(avg(done.map((m) => m.value))), value2: Math.round(avg(done.map((m) => m.value2))) } : null };
}
