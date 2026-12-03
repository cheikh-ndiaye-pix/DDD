# TataPay · Dakar Dem Dikk (version séparée)
Projet Firebase : ddd-d7696 (déjà configuré dans index.html).

1. Nouveau dépôt GitHub avec tous ces fichiers (index.html à la racine, dossier api/), puis nouveau projet Vercel.
2. Variables Vercel : FIREBASE_SERVICE_ACCOUNT (clé de compte de service du projet ddd-d7696 : console Firebase > Paramètres > Comptes de service > Générer une clé), ALLOWED_ORIGINS (https://TON-DOMAINE.vercel.app), FRONTEND_URL (même valeur), ADMIN_UID (l'uid Firebase du compte admin), plus les variables e-mail / IA déjà utilisées par l'ancienne application.
3. Firebase > Authentication : activer E-mail/Mot de passe ; domaines autorisés : ajouter le domaine Vercel.
4. Firebase > Firestore : créer la base, puis publier des règles de sécurité.
5. Firebase > Storage : si utilisé, publier storage.rules.
6. Créer le compte admin (ADMIN_EMAIL dans index.html) depuis l'application, puis son document users/{uid} avec role=admin.
