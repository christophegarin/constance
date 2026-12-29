# Sécurité

## Signaler une faille

N'ouvrez pas de ticket public. Utilisez « Report a vulnerability » dans l'onglet « Security » du dépôt.

## Ce qui est en place

- Mots de passe hachés avec scrypt ; jetons de session et liens d'e-mail stockés uniquement sous forme d'empreinte
- Double authentification (TOTP), obligatoire pour les administrateurs : clé chiffrée en AES-256-GCM, code à usage unique, 10 codes de secours, blocage après 10 échecs
- Administration séparée : aucune route ne renvoie de donnée de santé, et un compte administrateur est refusé sur toutes les routes du carnet
- Journal des connexions (6 mois) et des actions des administrateurs (1 an)
- Cookie de session `HttpOnly`, `Secure`, `SameSite=Strict`, contrôle de l'origine, politique de contenu stricte
- Limites sur les connexions, les inscriptions et les envois à un médecin
- Conteneur sans privilège, en lecture seule ; base de données sans accès à Internet
- Fiche d'urgence hors ligne : copie facultative, non chiffrée et lisible sans mot de passe sur le téléphone, effacée en quittant le compte
- Android : sauvegarde automatique désactivée, HTTPS obligatoire

## Ce qui reste à la charge de l'hébergeur

- L'interface d'administration ne montre aucune donnée de santé, mais la personne qui gère le serveur peut techniquement lire la base : limitez cet accès
- Garder `APP_SECRET` hors du dépôt, avec les sauvegardes
- Chiffrer le disque et les sauvegardes : la base n'est pas chiffrée par l'application
- Tenir à jour Docker, le reverse proxy et l'application
- Respecter le RGPD et les règles sur l'hébergement des données de santé
- Un e-mail envoyé au médecin sort du serveur : il n'est pas chiffré de bout en bout
