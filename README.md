# Nails by XO — site + admin

Site vitrine animé, réservation avec acompte ou paiement complet, espace cliente (fidélité, anniversaire, parrainage), e-mails automatiques et back-office complet.
Réalisé par Wincom Consulting.

## Lancer en local

```bash
npm install
npm run db:migrate      # crée / met à jour les tables dans Supabase
npm run db:seed         # (base vide uniquement) tarifs, planning par défaut, styles, compte admin
npm run dev
```

Variables nécessaires : voir `.env.example`.

## Base de données et fichiers (Supabase)

- **Base PostgreSQL chez Supabase** (projet `nailsbyxo`, région Londres). `DATABASE_URL` = connexion du site sur le pooler en **mode transaction** (port 6543, `?pgbouncer=true&connection_limit=3`) ; `DIRECT_URL` = migrations (mode session, port 5432). Le mode session est limité à 15 clients au total : ne pas l'utiliser pour le site. Les fonctions Vercel tournent à Londres (`lhr1`, `vercel.json`), à côté de la base.
- **Migrations** dans `prisma/migrations/` : pour changer la base, modifier `prisma/schema.prisma` puis `npm run db:migrate:new -- nom_du_changement` (crée et applique la migration). En production : `npm run db:migrate`.
- **Sécurité** (migration `0002_securite`) : protection RLS sur toutes les tables et aucun droit pour les visiteurs ; la Data API de Supabase est désactivée. Le site lit et écrit la base uniquement côté serveur.
- **Fichiers dans Supabase Storage** (`src/lib/storage.ts`, clé `SUPABASE_SECRET_KEY`, côté serveur uniquement) :
  - espace public `site` : réalisations, grand visuel, photos des prestations ;
  - espace privé `inspi` : photos d'inspiration des clientes, lues via `/api/media/inspi/…` (lien temporaire d'une heure).
- **Envoi des fichiers** : les vidéos de l'admin vont directement du navigateur vers Supabase (Vercel limite une requête à 4,5 Mo), puis le serveur efface leur position GPS ; les photos de plus de 3,5 Mo sont allégées dans le navigateur. Chaque photo est nettoyée (sens corrigé, **métadonnées et GPS supprimés**, WebP en deux tailles). Vidéos : 50 Mo maximum (offre gratuite de Supabase).
- Sans `SUPABASE_URL` / `SUPABASE_SECRET_KEY`, les fichiers restent dans `./uploads` (développement hors ligne).
- Ancienne base locale gardée en sauvegarde : `prisma/dev.backup-avant-supabase.db`.

- Site : http://localhost:3000
- Admin : http://localhost:3000/admin — identifiants dans `.env` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`). À changer dans **Admin → Réglages** dès la première connexion.

## Français / anglais

- Le site public existe en deux langues : `/` (français) et `/en/...` (anglais), avec un sélecteur FR / EN dans l'en-tête. L'admin reste en français.
- `src/proxy.ts` sert `/en/...` avec la même page et la langue « en » ; les textes fixes sont traduits dans le code (`tr(lang)("FR", "EN")`).
- L'admin écrit **uniquement en français**. À chaque enregistrement, les textes modifiés sont traduits automatiquement en anglais par Claude (`src/lib/translate.ts`, clé `ANTHROPIC_API_KEY`) et gardés en base. Sans clé, un texte modifié s'affiche en français sur /en. Réglages → « Traduire tout le site en anglais » rattrape les textes manquants.
- Les e-mails des clientes partent dans la langue de leur dernière réservation ou inscription (`Client.lang`). Les alertes admin restent en français.

## Ce que l'admin contrôle

| Section | Contenu |
|---|---|
| Tableau de bord | CA, encaissements, RDV du jour, RDV non confirmés, à clôturer |
| Agenda | Vue semaine |
| Réservations | Détail, clôturer (encaissé sur place + frais de retard), absente, annuler, déplacer, ajouter un RDV pris en DM |
| Clientes | Fiches, notes, preuve du consentement marketing, cadeaux manuels |
| Prestations | Prix, **durées**, options (strass, XL…), photos, ordre, visibilité |
| Planning & dispos | Horaires par jour (fermeture après minuit possible), pauses, **majoration soirée** (ex. jeudi dès 19h +10 €), fermetures / créneaux bloqués, réservable X jours à l'avance, créneaux toutes les heures, **acompte en % (50 % par défaut) ou fixe** |
| Site & accueil | **Héros vidéo OU image**, textes, voile, à propos, adresse, règles du salon |
| Réalisations | Photos et vidéos (envoi multiple), classées par **prestation** et par **style** (filtres de /galerie), ★ accueil, masquer, ordre par glisser-déposer, actions groupées, styles modifiables |
| Codes promo | Codes en % ou en €, dates, nombre d'utilisations, une fois par cliente, 1re visite, bouton « Annoncer sur le site » |
| Annonces | Bandeau en haut du site ou pop-up, lien, couleurs, dates de début et de fin |
| Fidélité & cadeaux | Carte fidélité, bienvenue, parrainage, anniversaire |
| E-mails | Réglage des délais, aperçu de chaque modèle, journal, bouton « Lancer les envois » |
| Réglages | Connexions, **infos légales** (SIRET, adresse, médiateur, hébergeur, politique de report) qui remplissent /mentions-legales, /cgv et /confidentialite, mot de passe |

## E-mails automatiques

- **Toutes les clientes** : confirmation, rappel 24h + « Je confirme ma venue » (alerte admin quand elle confirme), merci + avis quand la pose est terminée, absence, annulation.
- **Seulement les abonnées** (case cochée, décochée par défaut) : 3 relances (J+18, J+28, J+45 avec cadeau), anniversaire (J-30, J-15, J-5), rappel « complète ton profil ».
- **Mot de passe oublié** : lien sécurisé valable 1 heure.
- Les relances et e-mails anniversaire s'arrêtent dès que la cliente reprend rendez-vous. Aucun e-mail n'est envoyé deux fois.

## Paiement (Stripe)

- `src/lib/stripe.ts` (API REST de Stripe, sans dépendance). Clés : `STRIPE_SECRET_KEY` (mode test aujourd'hui), `STRIPE_WEBHOOK_SECRET` (en ligne).
- « Payer » crée la réservation et ouvre **directement** Stripe Checkout (acompte ou totalité). Retour : `/reservation/<token>/retour` vérifie le paiement auprès de Stripe ; le webhook `/api/stripe/webhook` le valide aussi si la cliente ferme l'onglet (les deux sont sans risque de double traitement).
- Paiement abandonné : retour sur la réservation (« Paiement annulé »), bouton « Finaliser le paiement » → `/reservation/<token>/payer` rouvre Stripe.
- Réservation non payée après 30 min : la tâche planifiée vérifie chez Stripe (payée → validée), sinon ferme la page de paiement et libère le créneau. Paiement arrivé après la libération : réservation réactivée si le créneau est libre, sinon **remboursement automatique** + e-mail.
- Remboursements (`Booking.refundedCents`) : depuis la fiche réservation (« Rembourser… », total ou partiel, e-mail à la cliente) ; « Annuler (de ma part) » rembourse l'acompte (case cochée par défaut) ; annulation par la cliente après paiement total : seul l'acompte est gardé, le reste est remboursé automatiquement.
- Sans `STRIPE_SECRET_KEY`, le paiement est simulé (développement).

## À brancher plus tard

- `ANTHROPIC_API_KEY` : traduction anglaise automatique des textes de l'admin.

| Quoi | Comment |
|---|---|
| **Stripe en production** | Remplacer les clés de test par les clés live (`sk_live_…`). Dans Stripe → Développeurs → Webhooks : ajouter `https://<domaine>/api/stripe/webhook` avec les événements `checkout.session.completed` et `checkout.session.async_payment_succeeded`, puis copier la clé de signature dans `STRIPE_WEBHOOK_SECRET`. |
| **Resend** | `RESEND_API_KEY` et `EMAIL_FROM` dans l'environnement : les e-mails partent automatiquement (déjà codé). |
| **Envois planifiés** | `CRON_SECRET` + Vercel Cron toutes les heures sur `/api/cron`. |
| **Variables Supabase sur Vercel** | Copier `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY` dans les variables d'environnement du projet Vercel. |
| **Domaine** | `SITE_URL` (liens dans les e-mails). |
