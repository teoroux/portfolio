# Balades de Koda : app Android

Détecte toute seule les balades : une marche de plus de 10 minutes hors de la maison devient une balade avec Koda.
Le trajet, les km et la durée vont dans les widgets (canal ntfy.sh en clair : dates, km, minutes) et dans l'app web
`balades/` (trajets chiffrés AES-GCM avec le code des téléphones, sur un canal dont le nom dépend de la clé).

- En veille : position économe toutes les 2 min et détection d'activité de Google.
- En marche : GPS précis toutes les 5 s. Fin au retour à la maison, après 6 min sans bouger, ou en voiture.
- Toutes les 3 h : échange avec les widgets ; toutes les 8 h : renvoi chiffré des trajets de la semaine,
  car ntfy.sh ne garde les messages que 12 h.

## Compiler

```
echo "sdk.dir=/chemin/vers/android-sdk" > local.properties
./gradlew assembleRelease
```

L'APK signé est copié dans `balades/koda-android.apk`. La clé de signature (`keystore/`) n'est pas dans le dépôt :
sans elle, la compilation signe avec la clé de debug, et une nouvelle version demande de désinstaller l'ancienne.
