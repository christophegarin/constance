# Constance

Carnet de suivi des constantes de santé, sur le web et sur Android : tension, pouls, oxygène, poids, IMC, et croissance des enfants.

- **Tension en trois mesures**, moyenne calculée automatiquement
- **Repères et conseils** issus de l'Assurance Maladie, de la HAS, de la Fédération française de cardiologie et de l'OMS ([liste et vérifications](docs/SOURCES.md))
- **Graphiques** comparés aux repères
- **Rappels** par notification Android, qui fonctionnent hors ligne une fois réglés
- **Export** PDF et CSV
- **Partage avec le médecin** : e-mail avec un PDF qui ne contient que ce que vous avez choisi
- **Profils enfants** gérés par les parents
- **En option** : glycémie à jeun, tour de taille, température

> Constance aide à suivre des mesures. Elle ne pose pas de diagnostic et ne remplace pas un médecin. En cas d'urgence, appelez le 15 ou le 112.

## Installer avec Docker Compose

Il faut Docker, un nom de domaine servi en HTTPS par votre reverse proxy, et un serveur SMTP.

Récupérez le code, puis placez-vous dans son dossier et créez votre configuration :

```bash
cp .env.example .env && chmod 600 .env
```

Remplissez `.env`. Pour le mot de passe de la base :

```bash
openssl rand -hex 32
```

Lancez l'application :

```bash
docker compose up -d --build
```

La base se crée et se met à jour toute seule au démarrage. L'application écoute sur `127.0.0.1:3000` ; `BIND` et `PORT` changent cette adresse.

### Reverse proxy

Transmettez tout le domaine vers ce port, avec les en-têtes `X-Forwarded-For` et `X-Forwarded-Proto`. Exemple pour Caddy :

```
constance.exemple.fr {
    reverse_proxy 127.0.0.1:3000
}
```

Exemple pour nginx :

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

`PUBLIC_URL` doit être exactement l'adresse vue dans le navigateur, sinon les connexions sont refusées. N'exposez pas le port directement sur Internet : l'application fait confiance aux en-têtes du proxy pour limiter les tentatives de connexion.

### Sauvegarder et restaurer

```bash
docker compose exec -T db pg_dump -U constance -Fc constance > constance.dump
```

Restaurez dans une base vide, application arrêtée :

```bash
docker compose exec -T db pg_restore -U constance -d constance --clean --if-exists < constance.dump
```

La sauvegarde contient des données de santé en clair : chiffrez-la et protégez-la.

### Mettre à jour

Faites une sauvegarde, puis :

```bash
git pull && docker compose up -d --build
```

## Application Android

### APK par GitHub Actions

Dans les réglages du dépôt, page « Secrets and variables », puis « Actions » :

| Type | Nom | Contenu |
| --- | --- | --- |
| Variable | `API_URL` | Adresse de votre serveur, par exemple `https://constance.exemple.fr` |
| Secret | `ANDROID_KEYSTORE_BASE64` | Votre clé de signature encodée en base64 |
| Secret | `ANDROID_KEYSTORE_PASSWORD` | Son mot de passe |

Créez la clé une seule fois, et conservez-la hors du dépôt. Sans elle, les mises à jour ne s'installeront plus par-dessus l'ancienne version :

```bash
keytool -genkeypair -v -keystore constance.p12 -storetype PKCS12 -alias constance -keyalg RSA -keysize 4096 -validity 10000
```

```bash
base64 -w0 constance.p12
```

Un tag `v1.2.3` publie l'APK signé dans les « Releases ». Le lancement manuel du workflow « APK Android » le laisse en pièce jointe ; sans clé, il produit un APK de test.

### APK sur votre machine

Il faut Node 24, Java 21 et le SDK Android 37.

```bash
npm ci && VITE_API_URL=https://constance.exemple.fr npm run build && npx -w web cap sync android
```

```bash
cd web/android && ./gradlew assembleDebug
```

L'adresse du serveur peut aussi se changer sur l'écran de connexion de l'app.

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

## Sécurité

Voir [SECURITY.md](SECURITY.md). Aucun secret ne doit entrer dans le dépôt : `.env` et les clés de signature sont ignorés par git.

## Licence

[AGPL-3.0-or-later](LICENSE). Si vous proposez une version modifiée en ligne, vous devez en publier le code. Police Atkinson Hyperlegible sous licence OFL.
