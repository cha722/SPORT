# CPF QR QUEST - Nouveau format trois sports

## Mise en service
Les données anciennes sous `cpfQuestOfficial/state` ne sont ni migrées ni effacées. La nouvelle compétition utilise `cpfSportsV2`.
1. Dans Firebase Authentication > Users, créer les trois comptes `jury.football@cpf.edu.lb`, `jury.basketball@cpf.edu.lb`, `jury.tennis@cpf.edu.lb`, chacun avec un mot de passe différent et robuste. Conserver `admin@cpf.edu.lb`, mais changer son mot de passe s'il a été partagé avec les jurys. Ne jamais publier de mots de passe dans GitHub. Créer les comptes AVANT de publier les règles.
2. Dans Realtime Database > Rules, publier le contenu de `firebase-rules.json`. Conserver les éventuelles autres règles du projet. Les règles limitent les jurys à leur sport et aux matchs non clôturés; l'administration possède les droits de configuration et de correction. Les comptes Firebase utilisent Email/Password.
3. Ouvrir le site, bouton Administration en bas, saisir le mot de passe administrateur, puis Préparer le championnat. Les jurys choisissent leur sport et saisissent leur propre mot de passe. Tester les quatre accès avant le jour du championnat.
4. Le site utilise les trois sports simultanément, six matchs par sport, 10 minutes par défaut. Une durée de 8 minutes est recommandée pour une heure avec transitions. Le chrono général et les trois chronos de match sont indépendants. Les scores réels s'additionnent sans conversion. Le tennis de table et le basketball peuvent avoir plus de poids dans le classement global.
5. Le déploiement GitHub Actions conserve le secret FIREBASE_API_KEY existant. Les règles et comptes Firebase doivent être configurés dans la console; le déploiement Pages ne les publie pas.

Les tests npm utilisent des données locales, pas la vraie base. Tester également les règles dans l'émulateur Firebase et sur les appareils avant l'événement.

## Cartes des joueurs
Publier les règles Firebase mises à jour. Le registre privé `cpfPlayersV1` est séparé des scores publics. Dans Administration > Joueurs, sélectionner le sport et la classe puis attribuer les six cartes. Le jury peut vérifier les présences avec la caméra ou saisir le code imprimé. Les présences sont facultatives et séparées des résultats. Les noms restent enregistrés lors de la réinitialisation du championnat, les présences anciennes ne sont plus comptabilisées. Ne distribuer les mots de passe qu'aux personnes autorisées.
