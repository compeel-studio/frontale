# Frontale

Prototype de démonstration d'une application de gestion locative et financière (propriétaire / démarcheur).
Next.js (App Router) · TypeScript · Tailwind CSS · shadcn/ui · Lucide · Recharts. Aucun backend : les données vivent dans le navigateur (`localStorage`).

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint
npm run build
```

Déploiement : importer le dépôt dans Vercel (aucune variable d'environnement requise).

## Démonstration (3 minutes)

1. Choisir le rôle **Démarcheur** (en haut à droite).
2. **Locations → Nouvelle location** : logement, client, dates (disponibilité vérifiée en direct), tarif, suppléments.
3. **Enregistrer et générer la facture**.
4. Basculer sur **Propriétaire** : la facture apparaît dans le tableau de bord (facturé), l'activité du démarcheur et la liste des factures.
5. **Enregistrer un paiement** : l'encaissé et le reste à encaisser se mettent à jour.
6. Le bouton **Réinitialiser la démo** restaure le jeu de données.

## Dépenses

Section **Dépenses** : une dépense (logement, libellé, catégorie, montant, date) s'enregistre avant d'être réglée, puis se règle en un ou plusieurs règlements.
Le statut (non payée / partiellement payée / payée) est toujours calculé à partir des règlements ; un règlement ne peut pas dépasser le reste à payer.
Les justificatifs (image ou PDF, 3 Mo max) restent uniquement en mémoire dans l'onglet : ni stockés, ni envoyés, ils disparaissent au rechargement.

## Cockpit financier (tableau de bord)

Quatre onglets partagent les mêmes filtres (période et logement) : **Vue d'ensemble** (encaissé, dépenses payées, solde des flux, reste à encaisser, graphique des entrées et sorties, alertes), **Revenus** (facturé, encaissé, reste à encaisser, évolution), **Dépenses** (enregistrées, payées, reste à payer, répartition par catégorie) et **Performance des logements** (classement par encaissements avec dépenses payées et solde des flux).

Toutes les valeurs sont calculées dans `src/lib/analytics.ts` à partir des logements, locations, factures et paiements.

- **Entrées** : facturé (date de facture), encaissé (date de chaque paiement), reste à encaisser.
- **Sorties** : dépenses enregistrées (date de la dépense), dépenses payées (date de chaque règlement), reste à payer.
- **Solde de trésorerie observé** = encaissé − dépenses payées. **Résultat simplifié** = facturé − dépenses enregistrées. Ce sont des soldes calculés à partir des opérations saisies dans Frontale, pas un solde bancaire ni un bénéfice comptable.
- **Facturé** : factures émises dans la période. Ce n'est jamais un encaissement.
- **Encaissé** : paiements enregistrés dont la date est dans la période.
- **Reste à encaisser** : solde actuel des factures émises dans la période.
- Variation vs période précédente de même durée, affichée seulement si l'historique la couvre entièrement.
- Performance par logement (facturé, encaissé, dépenses, solde des flux), répartition des dépenses par catégorie, solde cumulé, , comparateur (2 à 3 logements), exploration par logement, balance âgée, points d'attention déduits des chiffres.

## Conventions de facturation (`src/lib/finance.ts`)

- Nuit : départ − arrivée, le jour de départ n'est pas compté.
- Semaine : périodes de 7 jours, toute semaine entamée est facturée.
- Mois : de date à date (du 5 au 5), tout mois entamé est facturé.
- Deux séjours ne peuvent pas se chevaucher ; un départ le jour d'une arrivée est autorisé.
- Une facture conserve une copie figée des montants de la location.

Les données de démonstration (`src/lib/seed.ts`) sont générées de façon déterministe, relativement à la date du jour.
