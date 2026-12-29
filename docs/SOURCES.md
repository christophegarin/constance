# Sources des repères de santé

Tous les seuils et conseils viennent d’organismes français ou de l’OMS. Ils sont codés dans `shared/metrics.js` et `shared/reminders.js`, et chaque écran affiche sa source.

« Lu » signifie que le passage a été vérifié dans le document original, en décembre 2026. « Extrait » signifie que seul un extrait donné par un moteur de recherche a été vu. Les pages ameli.fr refusent la lecture automatique : aucune n’a pu être relue directement.

**Ce travail n’a pas été validé par un professionnel de santé. Une relecture médicale est recommandée avant une large diffusion.**

| Repère | Source | Vérification |
| --- | --- | --- |
| Trois mesures le matin, trois avant le coucher, trois jours, puis moyenne | [HAS et SFHTA](https://www.has-sante.fr/jcms/c_2059286/fr/prise-en-charge-de-l-hypertension-arterielle-de-l-adulte), [Assurance Maladie et SFHTA](https://www.sfhta.eu/wp-content/uploads/2025/06/Brochure-4-pages-version-web-imprimable_VF.pdf), [Assurance Maladie, après avis de la HAS](https://www.sfhta.eu/wp-content/uploads/2025/06/memo_mesure_pression_arterielle_hors_du_cabinet_medical_cnam-2.pdf) | Lu. Les documents écrivent « quelques minutes », « 2 minutes » ou « au moins une minute » entre deux mesures. L’app demande au moins une minute. |
| Hypertension en automesure à partir de 135/85 mmHg | [HAS et SFHTA](https://www.has-sante.fr/jcms/c_2059286/fr/prise-en-charge-de-l-hypertension-arterielle-de-l-adulte), [Assurance Maladie, après avis de la HAS](https://www.sfhta.eu/wp-content/uploads/2025/06/memo_mesure_pression_arterielle_hors_du_cabinet_medical_cnam-2.pdf) | Lu. |
| Alerte à partir de 180/110 mmHg | [HAS et SFHTA](https://www.has-sante.fr/jcms/c_2059286/fr/prise-en-charge-de-l-hypertension-arterielle-de-l-adulte), [Assurance Maladie, après avis de la HAS](https://www.sfhta.eu/wp-content/uploads/2025/06/memo_mesure_pression_arterielle_hors_du_cabinet_medical_cnam-2.pdf) | Lu. C’est la définition française de l’HTA sévère. La fiche actuelle de l’OMS cite « habituellement 180/120 ou plus ». L’app garde le seuil français, plus prudent. « Contacter un médecin sans attendre » est notre formulation : la HAS demande de ne pas retarder la prise en charge. |
| Systolique < 145 acceptée à domicile après 80 ans, sous traitement | [HAS et SFHTA](https://www.has-sante.fr/jcms/c_2059286/fr/prise-en-charge-de-l-hypertension-arterielle-de-l-adulte) | Lu. |
| Signes qui doivent faire appeler le 15 ou le 112 | [OMS](https://www.who.int/fr/news-room/fact-sheets/detail/hypertension) | Signes lus (extrait de la liste). L’OMS dit de « consulter immédiatement un professionnel de santé » ; le renvoi au 15 ou au 112 est notre adaptation à la France. |
| Sel, marche de 30 minutes, alcool | [Assurance Maladie et SFHTA](https://www.sfhta.eu/wp-content/uploads/2025/06/Brochure-4-pages-version-web-imprimable_VF.pdf), [OMS Méditerranée orientale](https://www.emro.who.int/fr/world-health-days/journee-mondiale-de-la-sante-2013/facts-high-blood-pressure-factsheet-whd-2013.html) | Marche et alcool : lu. Les 5 g de sel : extrait seulement. Le mémo de l’Assurance Maladie cite 6 g. |
| Rythme de 60 à 80 au repos, tachycardie > 100, bradycardie < 50 | [Fédération française de cardiologie](https://www.fedecardio.org/je-m-informe/les-troubles-du-rythme-cardiaque/), [Fédération française de cardiologie](https://www.fedecardio.org/wp-content/uploads/2021/03/2020-TROUBLE-RYTHME-Web.pdf) | Lu. La Fédération est une association reconnue d’utilité publique, pas une autorité de santé. |
| SpO₂ : normal au-dessus de 94 %, contact médical à 94 % et moins, urgence à 90 % et moins | [OMS Afrique](https://www.afro.who.int/sites/default/files/Covid-19/Techinical%20documents/GUIDELINES%20FOR%20THE%20USE%20OF%20PULSE%20OXIMETRY%20IN%20MONITORING%20COVID-19%20PATIENTS%20IN%20HBIC-%20French.pdf) | Lu. Le document vise les patients COVID-19 suivis à domicile et classe 94 % à la fois en « normal » et en « à hospitaliser » : l’app retient le plus prudent. Une maladie respiratoire chronique demande une cible personnelle. |
| IMC adulte : 18,5, 25 et 30 | [OMS](https://www.who.int/fr/news-room/fact-sheets/detail/obesity-and-overweight), [HAS](https://www.has-sante.fr/jcms/c_964938/fr/surpoids-et-obesite-de-l-adulte-prise-en-charge-medicale-de-premier-recours) | Lu. Mesure au moins une fois par an. |
| Tour de taille : à partir de 80 cm (femme), 94 cm (homme) | [HAS](https://www.has-sante.fr/jcms/c_964938/fr/surpoids-et-obesite-de-l-adulte-prise-en-charge-medicale-de-premier-recours), [HAS](https://www.has-sante.fr/upload/docs/application/pdf/2023-02/guide._parcours_surpoids-obesite_de_ladulte.pdf) | Lu. Le guide HAS de 2023 cite aussi 88 et 102 cm comme objectifs de suivi ; l’app ne les utilise pas. |
| IMC et taille de 5 à 19 ans | [OMS](https://www.who.int/tools/growth-reference-data-for-5to19-years), [OMS](https://www.who.int/fr/news-room/fact-sheets/detail/obesity-and-overweight) | Seuils lus : surpoids au-dessus de +1 écart-type, obésité au-dessus de +2, maigreur en dessous de −2. L’app ne qualifie pas la maigreur. Les courbes du carnet de santé français peuvent donner un classement différent. |
| Glycémie à jeun : 1,10 et 1,26 g/L | [HAS](https://www.has-sante.fr/upload/docs/application/pdf/2026-01/dir3/note_cadrage_depistage_diabete_type_2_vf.pdf), [Assurance Maladie](https://www.ameli.fr/assure/sante/themes/diabete-adulte/diabete-symptomes-evolution/diagnostic-diabete) | Lu pour la HAS. Le conseil en cas de valeur basse n’est pas traité. |
| Fièvre au-dessus de 38 °C | [HAS](https://www.has-sante.fr/upload/docs/application/pdf/2016-10/fiche_memo_-_prise_en_charge_de_la_fievre_chez_lenfant.pdf), [Assurance Maladie](https://www.ameli.fr/assure/sante/bons-gestes/soins/prendre-temperature) | Lu, dans un document consacré à l’enfant. |

## Ce que l’app ne dit pas, volontairement

- **Grossesse** : les repères de tension ne s’appliquent pas, l’app renvoie vers un professionnel.
- **Moins de 18 ans** : ni la tension ni le pouls ne sont interprétés.
- **Moins de 5 ans** : l’IMC n’est pas interprété.
- **Tension basse et hypoglycémie** : aucun message, faute de source retenue.
- **Conditions de pesée** : aucun conseil, faute de source retenue.
- **Rythme quotidien ou hebdomadaire des rappels** : réglage de confort, sauf la règle des 3.

## Courbes de croissance

`shared/who-data.js` est produit par `scripts/build-who.py` à partir des tables LMS 2007 du dépôt [WorldHealthOrganization/anthroplus](https://github.com/WorldHealthOrganization/anthroplus), sous licence GPL version 3 ou ultérieure. C’est pourquoi Constance est sous AGPL-3.0-or-later.

## Modifier un seuil

Citez le document officiel dans la demande de fusion, ajoutez-le à `SOURCES` et ajoutez un test dans `shared/test`.
