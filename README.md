# Constance

[![Tests](https://github.com/christophegarin/constance/actions/workflows/ci.yml/badge.svg)](https://github.com/christophegarin/constance/actions/workflows/ci.yml) [![Licence AGPL-3.0](https://img.shields.io/badge/licence-AGPL--3.0-4543c9)](LICENSE)

**Un carnet de suivi des constantes de santé, sur le web et sur Android, à héberger chez soi.** [English version](README.en.md)

![Accueil de Constance sur ordinateur et sur téléphone](docs/captures/apercu.webp)

*Captures avec des données fictives.*

## Le problème

Une mesure de tension isolée dit peu de chose. La HAS et la SFHTA recommandent trois mesures le matin et trois le soir, pendant trois jours, puis une moyenne. Sur papier, cela fait dix-huit mesures à noter, à moyenner et à transmettre.

Constance guide les mesures, calcule la moyenne, la situe par rapport aux repères officiels et prépare un PDF pour le médecin. La personne choisit ce qu'elle partage.

## Ce que fait l'application

- **Tension en trois mesures**, moyenne calculée automatiquement
- **Repères et conseils** issus de l'Assurance Maladie, de la HAS, de la Fédération française de cardiologie et de l'OMS ([liste et vérifications](docs/SOURCES.md))
- **Objectif de tension personnel**, quand votre médecin en a fixé un ; sinon 135/85
- **Alertes** si une valeur est extrême : fenêtre à l'écran et notification Android, avec le bon numéro, 15 ou médecin traitant
- **Graphiques** comparés aux repères
- **Rappels** par notification Android, qui fonctionnent hors ligne : série de tension tous les 3 mois, poids chaque mois et tour de taille chaque année par défaut, le tout réglable
- **Export** PDF et CSV
- **Partage avec le médecin** : e-mail avec un PDF qui ne contient que ce que vous avez choisi
- **Profils enfants** gérés par les parents
- **Prévention** : dentiste, dépistages, bilans, avec un rythme ajustable selon votre praticien
- **Carnet de vaccination** comparé au calendrier 2026
- **Praticiens** : coordonnées, appel et envoi en un geste
- **Espace utilisateur** : mot de passe, dernières connexions, double authentification et codes de secours
- **Administration** des comptes et statistiques, sans accès aux données de santé

![Connexion, mesure guidée, suivi, vaccins et mode sombre sur téléphone](docs/captures/mobile.webp)

![Graphique de tension et partage avec le médecin](docs/captures/web.webp)

> Constance aide à suivre des mesures. Elle ne pose pas de diagnostic et ne remplace pas un médecin. En cas d'urgence, appelez le 15 ou le 112.

## Les choix qui structurent le projet

- **Rien d'inventé.** Chaque repère médical cite une autorité française, l'OMS ou une société savante. [SOURCES.md](docs/SOURCES.md) dit ce qui a été lu, et ce qui reste un choix de l'application.
- **L'administrateur ne voit aucune donnée de santé.** Il gère les comptes et des totaux anonymes. Des tests vérifient que ses accès au carnet sont refusés.
- **Le partage est un geste volontaire.** Rien n'est coché d'avance, et le PDF ne contient que la sélection.
- **Des notifications discrètes.** Aucune valeur de santé sur l'écran verrouillé.
- **Un seul code pour le web et Android.** Les calculs et les repères sont partagés avec le serveur.
- **Peu de dépendances.** Interface en JavaScript sans framework, graphiques en SVG faits pour le projet.

![Tableau de bord d'administration, sans donnée de santé](docs/captures/administration.webp)

## Architecture

```mermaid
flowchart LR
  W[Navigateur] -->|HTTPS| P[Reverse proxy]
  A[App Android<br>Capacitor] -->|HTTPS| P
  P --> S[Serveur Node.js<br>Fastify]
  S -->|réseau interne| D[(PostgreSQL)]
  S -->|SMTP, PDF joint| M[Médecin choisi]
```

| Partie | Technique |
| --- | --- |
| Interface | JavaScript, Vite, SVG |
| Android | Capacitor, notifications locales |
| Serveur | Node.js 24, Fastify, PDFKit, Nodemailer |
| Données | PostgreSQL 17, migrations automatiques |
| Sécurité | scrypt, TOTP, AES-256-GCM, sessions révocables, politique de contenu stricte ([détails](SECURITY.md)) |
| Qualité | tests unitaires, tests d'API sur une vraie base, parcours complet dans un navigateur, GitHub Actions |
| Déploiement | Docker Compose, conteneur en lecture seule, base sans accès à Internet |

## Installer

Il faut Docker, un nom de domaine en HTTPS et un serveur SMTP. Le [guide d'installation](docs/INSTALLATION.md) couvre Docker Compose, Pangolin, Caddy, nginx, les sauvegardes et l'APK signé.

## Développer

```bash
npm ci
```

Le serveur a besoin de PostgreSQL et des variables décrites dans `.env.example`. `npm run dev:server` et `npm run dev:web` lancent les deux parties.

Les tests effacent leur base, dont le nom doit contenir « test » :

```bash
TEST_DATABASE_URL=postgres://postgres@localhost:5432/constance_test npm test
```

| Dossier | Contenu |
| --- | --- |
| `shared` | Repères, sources, calculs, rappels : communs au serveur, au web et à Android |
| `server` | API Fastify, PostgreSQL, PDF, e-mails |
| `web` | Interface, et projet Android dans `web/android` |
| `e2e` | Parcours complet dans un navigateur |

## Comment le projet a été réalisé

Constance a été développée avec Claude Code, l'assistant de programmation d'Anthropic, et l'historique git le signale. Le besoin, les règles de confidentialité, le périmètre et les choix d'interface ont été fixés par l'auteur du projet.

La suite est décrite dans la [feuille de route](docs/ROADMAP.md).

## Licence

[AGPL-3.0-or-later](LICENSE). Si vous proposez une version modifiée en ligne, vous devez en publier le code : indiquez son adresse dans `SOURCE_URL`. Les courbes de croissance viennent d'un dépôt de l'OMS sous licence GPL. Police Atkinson Hyperlegible sous licence OFL.
