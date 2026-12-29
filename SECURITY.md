# Sécurité

## Signaler une faille

N'ouvrez pas de ticket public. Utilisez « Report a vulnerability » dans l'onglet « Security » du dépôt.

## Ce qui est en place

- Mots de passe hachés avec scrypt ; jetons de session et liens d'e-mail stockés uniquement sous forme d'empreinte
- Cookie de session `HttpOnly`, `Secure`, `SameSite=Strict`, contrôle de l'origine, politique de contenu stricte
- Limites sur les connexions, les inscriptions et les envois à un médecin
- Conteneur sans privilège, en lecture seule ; base de données sans accès à Internet
- Android : sauvegarde automatique désactivée, HTTPS obligatoire

## Ce qui reste à la charge de l'hébergeur

- Chiffrer le disque et les sauvegardes : la base n'est pas chiffrée par l'application
- Tenir à jour Docker, le reverse proxy et l'application
- Respecter le RGPD et les règles sur l'hébergement des données de santé
- Un e-mail envoyé au médecin sort du serveur : il n'est pas chiffré de bout en bout
