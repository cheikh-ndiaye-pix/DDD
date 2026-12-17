# Détection automatique des paiements — partie Android

`index.html` (mis à jour) contient déjà toute la logique. Ces fichiers ajoutent ce qu'une page web ne peut pas faire : **lire les SMS et notifications Wave / Orange Money**.

## Comment ça marche
- **Receveur** : un SMS « reçu » arrive → l'app lit le montant → elle le rapproche d'une demande « J'ai payé » en attente (même opérateur, même montant, moins de 15 min) → le ticket est validé seul.
- **Client** : son SMS « envoyé » correspond au montant à payer → l'app appuie toute seule sur « J'ai payé ».
- Un même SMS ne peut valider qu'un seul ticket (collection Firestore `smsPayments`).
- S'il y a plusieurs demandes du même montant et moins de SMS que de demandes, l'app ne devine pas : le receveur valide à la main.

## Mise en place (une seule fois)
1. `npm i @capacitor/core @capacitor/cli @capacitor/android`
2. `npx cap init TataPay sn.tatapay.app --web-dir www`, mettez `index.html` dans `www/`, puis `npx cap add android`
3. Copiez les 5 fichiers `.kt` dans `android/app/src/main/java/sn/tatapay/app/` (adaptez `package` si votre identifiant diffère).
4. Collez `AndroidManifest-ajouts.xml` dans `AndroidManifest.xml`.
5. Dans `MainActivity`, avant `super.onCreate(...)` : `registerPlugin(PaymentListenerPlugin::class.java)`
6. `npx cap sync android`, puis construisez l'APK avec Android Studio.
7. Sur le téléphone : ouvrez l'accueil receveur → « Autoriser SMS / notifications ».

## Règles Firestore à ajouter
```
match /smsPayments/{id} {
  allow create: if request.auth != null && request.resource.data.receiverUid == request.auth.uid;
  allow read, delete: if request.auth != null && resource.data.receiverUid == request.auth.uid;
}
```

## À savoir avant de lancer
- **Formats de SMS non vérifiés** : le lecteur est tolérant (montant + « reçu / envoyé »), mais testez avec de vrais SMS Wave et Orange Money. Ajustez `Senders.kt` (noms d'expéditeur, paquets des applis).
- **Test sans téléphone** : dans la console du navigateur, `tpSimulate('Vous avez reçu 151 F de Test','wave')` avec une demande de 150 F + 1 F en attente.
- **Android seulement** (iPhone n'autorise pas la lecture des SMS).
- **Google Play** restreint fortement `RECEIVE_SMS` et l'accès aux notifications : prévoyez une diffusion de l'APK en direct, ou une demande de dérogation.
- **Sécurité** : un faux SMS venant d'un expéditeur usurpé pourrait tromper l'app. Le filtre sur les expéditeurs réduit le risque mais ne le supprime pas. Pour une garantie totale, il faut la solution 1 (confirmation par le serveur du prestataire).
