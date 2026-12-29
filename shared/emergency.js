/** Fiche d'urgence. Un champ vide s'affiche « Non renseigné » : l'absence d'information n'est jamais présentée comme une réponse. */
export const BLOOD = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];
export const MAX_PEOPLE = 3;
/** Lignes de la fiche, dans l'ordre de lecture : [libellé, valeur ou null, important ?]. */
export const emergencyLines = (e) => [
  ['Allergies', e.noAllergy ? 'Aucune connue' : e.allergies || null, !!e.allergies],
  ['Traitements en cours', e.treatments || null],
  ['Maladies et antécédents', e.conditions || null],
  ['Dispositifs et implants', e.devices || null],
  ['Groupe sanguin déclaré', e.blood ? `${e.blood.replace('-', '−')} (à vérifier)` : null],
  ['À savoir', e.notes || null],
];
