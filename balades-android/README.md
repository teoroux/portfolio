# Balades de Koda : app Android

> **En pause depuis décembre 2026.** L'app n'est plus en ligne : le site ne garde qu'une page « en pause »,
> et tout le code est sur la branche `claude/gracious-hypatia-i9no46`.
>
> Premier vrai test sur un téléphone : la balade a bien été détectée (la notification l'annonçait),
> mais rien n'a été enregistré au retour à la maison. Pistes à vérifier en reprenant :
> - le trajet en cours n'est gardé qu'en mémoire : si Android arrête ou relance le service pendant la marche
>   (économie de batterie), il est perdu sans rien dire ;
> - une balade jugée trop courte (moins de 10 min ou de 300 m de points précis) est jetée sans prévenir ;
> - sans position précise (±35 m) pendant 6 min, la balade se termine, et peut alors être jugée trop courte.
>
> À faire : écrire le trajet en cours sur le téléphone, garder un journal visible dans les réglages,
> et prévenir par une notification quand une balade est jetée, avec la raison.

Détecte toute seule les balades : une marche de plus de 10 minutes hors de la maison devient une balade avec Koda.
Le trajet, les km et la durée vont dans les widgets (canal ntfy.sh en clair : dates, km, minutes) et dans l'app web
`balades/` (trajets chiffrés AES-GCM avec le code des téléphones, sur un canal dont le nom dépend de la clé).

- En veille : position économe toutes les 2 min et détection d'activité de Google.
- En marche : GPS précis toutes les 5 s. Fin au retour à la maison, après 6 min sans bouger, ou en voiture.
- L'écran de l'app affiche la page `balades/` (jours, trajets, cartes) ; elle lit les balades détectées
  par un pont JavaScript (`KodaNative`), sans attendre le réseau. Les réglages sont dans « Détection automatique ».
- Widget d'écran d'accueil (`KodaWidget`, 4 × 2) : 3 jours avant, aujourd'hui, 3 jours après, et un bouton
  pour cocher la journée à la main. Il se met à jour toutes les 30 min et après chaque balade.
- Toutes les 3 h : échange avec les widgets ; toutes les 8 h : renvoi chiffré des trajets de la semaine,
  car ntfy.sh ne garde les messages que 12 h.

## Compiler

```
echo "sdk.dir=/chemin/vers/android-sdk" > local.properties
./gradlew assembleRelease
```

L'APK signé est copié dans `balades/koda-android.apk`. La clé de signature (`keystore/`) n'est pas dans le dépôt :
sans elle, la compilation signe avec la clé de debug, et une nouvelle version demande de désinstaller l'ancienne.
