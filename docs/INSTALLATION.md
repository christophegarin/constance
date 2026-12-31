# Installer Constance

[Retour à la présentation](../README.md)

## Installer avec Docker Compose

Il faut Docker, un nom de domaine servi en HTTPS par votre reverse proxy, et un serveur SMTP.

Récupérez le code :

```bash
git clone https://github.com/christophegarin/constance.git && cd constance
```

Créez votre configuration :

```bash
cp .env.example .env && chmod 600 .env
```

Remplissez `.env`. Pour `POSTGRES_PASSWORD`, puis pour `APP_SECRET` (deux valeurs différentes) :

```bash
openssl rand -hex 32
```

Lancez l'application :

```bash
docker compose up -d --build
```

La base se crée et se met à jour toute seule au démarrage. L'application écoute sur `127.0.0.1:3000` ; `BIND` et `PORT` changent cette adresse.

### Créer le premier administrateur

```bash
docker compose exec app node server/src/cli.js create-admin admin@exemple.fr
```

La commande affiche un lien, valable 24 heures, pour choisir le mot de passe. À la première connexion, l'application demande d'activer la double authentification : elle est obligatoire pour les administrateurs.

Un compte administrateur n'a pas de carnet de santé. Pour suivre vos propres mesures, créez-vous un compte utilisateur avec une autre adresse.

Ensuite, tout se fait dans « Comptes » : créer un compte (la personne reçoit une invitation par e-mail), envoyer un lien de mot de passe, réinitialiser la double authentification, suspendre, supprimer. Les inscriptions libres sont fermées tant que `SIGNUP_OPEN` ne vaut pas `true`.

Un administrateur qui a perdu son téléphone et ses codes de secours :

```bash
docker compose exec app node server/src/cli.js reset-mfa admin@exemple.fr
```

### Pangolin

Créez une ressource publique HTTP pour votre domaine, puis :

1. **Désactivez l'authentification de Pangolin sur cette ressource.** Elle est active par défaut et bloquerait l'application Android et les liens reçus par e-mail. Constance gère ses propres comptes.
2. Donnez comme cible le port de Constance :
   - connecteur sur la même machine, en réseau `host` : `127.0.0.1`, port `3000` ;
   - connecteur dans un conteneur du même réseau Docker que `app` (`constance_front`) : `app`, port `3000` ;
   - connecteur sur une autre machine : mettez l'IP locale du serveur dans `BIND`, et utilisez-la comme cible.
3. Vérifiez dans « Comptes » que l'IP de votre dernière connexion est bien la vôtre. Si c'est une adresse privée (`172.…`, `10.…`), l'adresse d'origine n'est pas transmise dans `X-Forwarded-For` : les limites de tentatives seraient alors partagées entre tous les visiteurs.

En option, les règles de la ressource peuvent refuser `/api/admin/*` hors de votre réseau.

### Autre reverse proxy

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

L'adresse du serveur se lit dans l'APK, et les APK produits par un dépôt public sont téléchargeables. Pour ne pas y relier votre serveur, laissez `API_URL` vide (chacun saisira l'adresse une fois), ou lancez la construction depuis un dépôt privé.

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
