# CPF QR QUEST — Installation officielle

## 1. Dépôt GitHub
Crée un dépôt public (ou utilise ton dépôt actuel). Décompresse le ZIP et charge les fichiers à la racine de la branche `main`. Il faut aussi créer `.github/workflows/deploy.yml` avec le contenu fourni dans ce pack (le dossier `.github` peut être masqué sur ton ordinateur). Si tu remplaces un ancien site, retire les anciens fichiers qui contiennent la clé, sans modifier les anciennes données Firebase.

## 2. Configuration de la clé
GitHub > Settings > Secrets and variables > Actions > New repository secret. Nom : `FIREBASE_API_KEY`. Valeur : seulement la clé Web API Firebase de Project settings > General > Your apps. Ne mets pas le mot de passe du jury. Ne copie pas la clé dans les fichiers. La clé est injectée lors du build, et reste publique dans le site déployé : ce mécanisme évite de la committer mais ne la rend pas secrète. Vérifie ses restrictions dans Google Cloud > APIs & Services > Credentials. Utilise uniquement une clé Web restreinte aux API Firebase nécessaires. Si la clé précédente était exposée et autorisait d'autres API, remplace-la après avoir vérifié les applications qui en dépendent.

## 3. Publication
GitHub > Settings > Pages > Source : GitHub Actions. Dans Actions > Deploy CPF QR QUEST > Run workflow, sélectionne main. Le workflow installe Firebase et jsQR, les compile dans un fichier local vendor.js et publie le dossier dist. Aucun CDN JavaScript externe n'est nécessaire au chargement. Le navigateur doit toujours pouvoir accéder aux services Firebase/Google. Attends le statut vert avant d'ouvrir le site. Si le workflow a démarré avant l'ajout de la clé, relance-le.

## 4. Firebase
Dans Realtime Database > Rules, publie les règles de firebase-rules.json. Si ce projet héberge d'autres applications, conserve leurs règles spécifiques et ajoute uniquement le bloc cpfQuestOfficial. Lecture publique des scores uniquement, écriture réservée au compte Firebase admin@cpf.edu.lb. Tous les jurys partagent ce compte et ses droits administrateur. Active Email/Password et conserve ton utilisateur actuel. Ne rends pas la base entièrement publique en écriture.

## 5. Test réel
Ouvre le site GitHub Pages sur le TBI avec ?view=tbi et sur un téléphone avec ?view=jury. Connecte-toi avec le mot de passe Firebase existant, ouvre Administration et initialise seulement si aucune compétition n'existe. Démarre le chronomètre, choisis une station et les points, puis scanne un dossard. Le TBI doit actualiser le score après confirmation Firebase. Scanne à nouveau le même dossard à la même station : aucun doublon. La saisie manuelle est disponible en cas de problème de caméra. Il n'existe pas de mode démonstration.

## Vérification
Les fichiers sources ont été contrôlés localement. Le téléchargement npm et la connexion à ton projet Firebase ne peuvent pas être testés ici. Le workflow doit être exécuté sur GitHub et la caméra/synchronisation vérifiées sur tes appareils.

## Modes de compétition et accès
Le jury utilise le compte Firebase existant. Le verrou local de l'administration est un confort d'interface, pas une séparation des autorisations Firebase. Pour une vraie séparation, créer un compte administrateur distinct et publier des règles par rôle côté serveur. Les QR existants sont réutilisés en mode planning, libre ou QR uniquement. Une équipe ne reçoit des points qu'une fois par station, quel que soit le mode. Les absences et changements de planning ne suppriment pas les résultats précédents.
