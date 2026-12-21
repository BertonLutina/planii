/* Journal des versions de Planii — source unique de la page « Notes de version » ET du numéro de version affiché.

   RÈGLE : à chaque mise à jour, ajouter une entrée EN TÊTE de RELEASES, avec un nouveau numéro de version,
   puis aligner `version` dans planii-vite/package.json et planii-mobile/package.json + app.json.
   Une entrée = ce qui a été ajouté (added), modifié (changed) et corrigé (fixed).
   Ce fichier est dupliqué à l'identique dans planii-mobile/src/lib/releases.ts : le garder synchronisé.
   Langues : fr et en sont rédigées ; les autres langues affichent l'anglais. */

export type ReleaseKind = 'added' | 'changed' | 'fixed'
/** Sur quelle appli la modification s'applique ; absent = web et mobile. */
export type ReleaseTarget = 'web' | 'mobile'
export type ReleaseLang = 'fr' | 'en'
export type Localized = Record<ReleaseLang, string>
export type ReleaseItem = { kind: ReleaseKind; text: Localized; on?: ReleaseTarget }
export type Release = { version: string; date: string; title: Localized; items: ReleaseItem[] }

const a = (fr: string, en: string, on?: ReleaseTarget): ReleaseItem => ({ kind: 'added', text: { fr, en }, on })
const c = (fr: string, en: string, on?: ReleaseTarget): ReleaseItem => ({ kind: 'changed', text: { fr, en }, on })
const f = (fr: string, en: string, on?: ReleaseTarget): ReleaseItem => ({ kind: 'fixed', text: { fr, en }, on })

export const RELEASES: Release[] = [
  {
    version: '1.22.0', date: '2026-12-21',
    title: { fr: 'Un tableau Kanban plus fluide', en: 'A smoother Kanban board' },
    items: [
      a('Quand vous glissez une tâche, la colonne visée s’illumine, un emplacement « Déposer ici » s’ouvre, les compteurs se mettent à jour en direct et la carte d’origine devient une silhouette en pointillés.', 'When you drag a task, the target column lights up, a “Drop here” slot opens, the counters update live and the original card turns into a dashed outline.'),
      a('Le tableau se déplace aussi au clavier : Espace prend la carte, les flèches gauche et droite choisissent la colonne, Espace dépose, Échap annule, Entrée ouvre la tâche. Chaque action est annoncée aux lecteurs d’écran.', 'The board can also be driven from the keyboard: Space picks up the card, the left and right arrows choose the column, Space drops, Escape cancels, Enter opens the task. Every action is announced to screen readers.'),
      a('Les cartes affichent un anneau d’avancement des sous-tâches et passent l’échéance en orange quand elle tombe aujourd’hui ou demain. Un voile estompe le bord du tableau quand d’autres colonnes sont cachées.', 'Cards show a subtask progress ring and turn the due date orange when it falls today or tomorrow. A fade softens the board edge when other columns are hidden.'),
    ],
  },
  {
    version: '1.21.0', date: '2026-12-21',
    title: { fr: 'Un classement plus juste', en: 'A fairer ranking' },
    items: [
      a('Le classement des équipes ne compte plus seulement les tâches terminées : il suit un indice sur 100 fait de la production (40 %), de la fiabilité (30 %), de la régularité (15 %) et de la collaboration (15 %).', 'Team ranking no longer just counts finished tasks: it follows a score out of 100 made of output (40%), reliability (30%), regularity (15%) and teamwork (15%).'),
      a('Chaque tâche terminée pèse selon sa priorité, son effort estimé et sa ponctualité ; le travail récent compte plus que l’ancien, et une tâche rouverte fait perdre des points.', 'Each finished task is weighted by its priority, estimated effort and timeliness; recent work counts more than old work, and a reopened task costs points.'),
      a('Une grande équipe n’écrase plus une petite : la production est ramenée à la taille de l’équipe, et une équipe où une seule personne travaille perd sur la collaboration.', 'A big team no longer crushes a small one: output is scaled to team size, and a team where only one person works loses on teamwork.'),
      a('Chaque ligne du classement détaille les 4 mesures pour comprendre pourquoi une équipe est devant. Le niveau (🥉🥈🥇) reste basé sur les points cumulés.', 'Each ranking row details the 4 measures so you can see why a team is ahead. The level (🥉🥈🥇) is still based on cumulative points.'),
    ],
  },
  {
    version: '1.20.0', date: '2026-12-21',
    title: { fr: 'Renvoyer l’e-mail d’un rendez-vous', en: 'Resend an appointment email' },
    items: [
      a('Dans l’onglet Rendez-vous, le bouton « Renvoyer l’e-mail » renvoie l’invitation avec le fichier .ics à tout le monde, ou seulement aux personnes cochées (membres du projet et invités extérieurs).', 'In the Appointments tab, the “Resend email” button sends the invitation again with the .ics file to everyone, or only to the people you tick (project members and external guests).'),
      a('Un récapitulatif indique pour chaque personne si le mail est parti, si elle a coupé ces e-mails dans son profil, ou s’il a échoué. Une même personne ne peut pas être relancée deux fois en moins d’une minute.', 'A summary shows for each person whether the email went out, whether they turned these emails off in their profile, or whether it failed. The same person cannot be sent two resends within a minute.'),
      a('Le créateur du rendez-vous et les responsables du projet peuvent renvoyer ; on ne peut écrire qu’aux personnes déjà dans le rendez-vous, et le renvoi ne crée pas de nouvelle notification dans l’appli.', 'The appointment’s creator and project leads can resend; you can only write to people already in the appointment, and a resend does not create a new in-app notification.'),
    ],
  },
  {
    version: '1.19.1', date: '2026-12-21',
    title: { fr: 'Une vraie adresse e-mail pour s’inscrire', en: 'A real email address to sign up' },
    items: [
      f('À l’inscription, l’adresse doit contenir un « @ » : une adresse saisie comme un site web (nom.be) est refusée, sur le web, sur mobile et côté serveur. Même contrôle pour l’adresse d’une invitation.', 'When signing up, the address must contain an “@”: an address typed like a website (name.be) is refused, on web, mobile and on the server. Same check for an invitation’s address.'),
      f('Un compte créé avec une adresse sans « @ » (queweta.secretariat.be) est corrigé en queweta.secretariat@gmail.com.', 'An account created with an address without “@” (queweta.secretariat.be) is corrected to queweta.secretariat@gmail.com.'),
    ],
  },
  {
    version: '1.19.0', date: '2026-12-21',
    title: { fr: 'Repoussez la date de livraison en un geste', en: 'Push the delivery date back in one tap' },
    items: [
      c('La date de livraison du projet est cliquable : touchez-la, choisissez une nouvelle date (ou +1 semaine, +2 semaines, +1 mois) et la page se met à jour tout de suite, y compris quand la date était dépassée.', 'The project’s delivery date is clickable: tap it, pick a new date (or +1 week, +2 weeks, +1 month) and the page updates right away, even when the date had passed.'),
      c('Les chefs de projet peuvent aussi décaler la date de livraison, plus seulement le propriétaire. Eux seuls ne peuvent pas modifier le reste du projet.', 'Project leads can now move the delivery date too, not only the owner. They still cannot edit the rest of the project.'),
      a('Un projet sans date de livraison propose « + Date de livraison » pour en ajouter une, et la date peut être retirée.', 'A project without a delivery date offers “+ Delivery date” to add one, and the date can be removed.'),
    ],
  },
  {
    version: '1.18.0', date: '2026-12-21',
    title: { fr: 'Des e-mails dans la langue de chacun, modifiables par l’admin', en: 'Emails in everyone’s language, editable by the admin' },
    items: [
      a('Nouvelle page « Modèles d’e-mails » dans l’espace admin (super-admin) : tous les e-mails de Planii, dans les 9 langues. On modifie un texte, on voit l’aperçu en direct, on enregistre, ou on s’envoie un e-mail de test.', 'New “Email templates” page in the admin space (super-admin): every Planii email, in all 9 languages. Edit a text, see the live preview, save it, or send yourself a test email.', 'web'),
      c('Chaque personne reçoit ses e-mails dans la langue de son compte : néerlandais, espagnol, portugais, italien, grec, russe et swahili n’affichent plus de texte en anglais ni en français.', 'Everyone gets their emails in the language of their account: Dutch, Spanish, Portuguese, Italian, Greek, Russian and Swahili no longer show English or French text.'),
      f('Le pied de page des e-mails, les statuts par défaut, les rôles (client, prestataire, membre) et la date des rendez-vous étaient restés en français ; ils suivent maintenant la langue du destinataire.', 'The email footer, the default statuses, the roles (client, provider, member) and the appointment date were stuck in French; they now follow the recipient’s language.'),
    ],
  },
  {
    version: '1.17.0', date: '2026-12-21',
    title: { fr: 'Suivez les tâches que vous avez attribuées', en: 'Follow the tasks you assigned' },
    items: [
      a('Si vous attribuez une tâche, vous recevez maintenant un e-mail quand l’autre personne la fait avancer : nouveau statut, tâche terminée, commentaire, fichier ajouté, priorité, heures ou transfert.', 'If you assign a task, you now get an email when the other person moves it forward: new status, task completed, comment, file added, priority, hours or transfer.'),
      a('Vous ne recevez rien pour vos propres actions. Un réglage « Suivi des tâches que j’ai attribuées » dans Profil › Notifications par e-mail permet de les couper.', 'You get nothing for your own actions. A “Follow-up on tasks I assigned” setting in Profile › Email notifications lets you turn them off.'),
    ],
  },
  {
    version: '1.16.1', date: '2026-12-18',
    title: { fr: 'Les icônes et les notifications réparées sur Android', en: 'Icons and notifications fixed on Android' },
    items: [
      f('Les icônes de la barre du bas s’affichent de nouveau sur Android.', 'The bottom bar icons show up again on Android.', 'mobile'),
      f('La fenêtre des notifications montre enfin la liste : onglets et notifications ne sont plus écrasés.', 'The notifications window now shows the list: tabs and notifications are no longer squashed.', 'mobile'),
      c('Sur iPhone (iOS 26), les boutons cloche et aide prennent l’effet de verre Liquid Glass du système.', 'On iPhone (iOS 26), the bell and help buttons get the system’s Liquid Glass look.', 'mobile'),
    ],
  },
  {
    version: '1.16.0', date: '2026-12-18',
    title: { fr: 'Plus de place sur Android, notifications plus claires', en: 'More room on Android, clearer notifications' },
    items: [
      a('Sur Android, la barre de navigation du système est masquée : l’application occupe tout l’écran. Balayez depuis le bas pour la faire apparaître un instant.', 'On Android, the system navigation bar is hidden: the app uses the whole screen. Swipe up from the bottom to bring it back for a moment.', 'mobile'),
      c('Les notifications montrent maintenant qui a fait quoi, avec sa photo, comme sur le web : onglets « Tout », « Tâches » et « Projets », commentaire lisible, fichier à télécharger et lien vers le projet.', 'Notifications now show who did what, with their picture, like on the web: “All”, “Tasks” and “Projects” tabs, readable comment, file to download and a link to the project.', 'mobile'),
    ],
  },
  {
    version: '1.15.0', date: '2026-12-18',
    title: { fr: 'Invitez qui vous voulez à un rendez-vous', en: 'Invite anyone to an appointment' },
    items: [
      a('Dans « Nouvelle tâche », le nouveau type « Rendez-vous » crée directement un rendez-vous : date, heures, membres du projet et invités extérieurs.', 'In “New task”, the new “Appointment” type creates an appointment right away: date, times, project members and outside guests.'),
      a('Tapez une adresse e-mail puis « , » ou Entrée : elle devient une pastille que vous pouvez retirer d’un clic, comme dans Outlook. Vous pouvez aussi coller plusieurs adresses d’un coup.', 'Type an email address then “,” or Enter: it becomes a chip you can remove with one click, like in Outlook. You can also paste several addresses at once.'),
      a('Chaque invité reçoit un e-mail avec le fichier .ics pour l’ajouter à son agenda. Il est prévenu si le rendez-vous change ou s’il est annulé.', 'Each guest gets an email with the .ics file to add it to their calendar. They are told if the appointment changes or is cancelled.'),
    ],
  },
  {
    version: '1.14.0', date: '2026-12-17',
    title: { fr: 'Ajoutez vos rendez-vous à votre agenda', en: 'Add your appointments to your calendar' },
    items: [
      a('Sur chaque rendez-vous, le bouton « Ajouter à l’agenda » l’envoie dans Apple Calendrier, Outlook, Google Agenda, Thunderbird ou Android.', 'On every appointment, the “Add to calendar” button sends it to Apple Calendar, Outlook, Google Calendar, Thunderbird or Android.'),
      a('Les e-mails de rendez-vous contiennent maintenant un fichier .ics : un clic dans votre messagerie suffit pour l’ajouter à votre agenda.', 'Appointment emails now include an .ics file: one click in your mail app adds it to your calendar.'),
      a('Un rappel 15 minutes avant est ajouté automatiquement.', 'A reminder 15 minutes before is added automatically.'),
    ],
  },
  {
    version: '1.13.0', date: '2026-12-15',
    title: { fr: 'Des notifications claires : qui a fait quoi', en: 'Clear notifications: who did what' },
    items: [
      c('Chaque notification dit qui a agi et sur quoi, avec sa photo, dans votre langue.', 'Each notification says who did what, with their photo, in your language.', 'web'),
      a('Lisez le commentaire ou téléchargez le fichier directement depuis la notification, et cliquez sur le nom pour ouvrir le projet.', 'Read the comment or download the file right from the notification, and click the name to open the project.', 'web'),
      a('Des onglets « Tout », « Tâches » et « Projets », et un bouton pour tout marquer comme lu.', '“All”, “Tasks” and “Projects” tabs, and a button to mark everything as read.', 'web'),
      f('Sur ordinateur, la cloche des notifications apparaît maintenant en haut de l’écran.', 'On a computer, the notification bell now shows at the top of the screen.', 'web'),
    ],
  },
  {
    version: '1.12.7', date: '2026-12-13',
    title: { fr: 'Le clavier ne cache plus ce que vous écrivez', en: 'The keyboard no longer hides what you type' },
    items: [
      f('Sur téléphone, le champ dans lequel vous écrivez reste visible au-dessus du clavier, y compris les grandes zones de texte : l’écran suit votre texte au fil de la saisie.', 'On your phone, the field you are typing in stays visible above the keyboard, including large text boxes: the screen follows your text as you write.', 'mobile'),
      f('Clavier ouvert, vous pouvez faire défiler formulaires et listes jusqu’en bas, et les boutons comme « Enregistrer » restent accessibles.', 'With the keyboard open, you can scroll forms and lists all the way down, and buttons such as “Save” stay within reach.', 'mobile'),
    ],
  },
  {
    version: '1.12.6', date: '2026-12-08',
    title: { fr: 'Regardez une tâche sans risquer de la changer', en: 'Look at a task without changing it by mistake' },
    items: [
      c('Cliquez sur une tâche pour la lire : tout est affiché, et rien ne peut être modifié par erreur. Vous pouvez toujours la commenter.', 'Click a task to read it: everything is shown and nothing can be changed by mistake. You can still comment.'),
      c('Pour la modifier, ouvrez le menu ⋯ et choisissez « Modifier la tâche ».', 'To change it, open the ⋯ menu and choose “Edit task”.'),
      c('Sur une sous-tâche, cliquez sur le nom de la tâche principale (↳) : Planii vous y emmène et la met en évidence.', 'On a subtask, click the main task’s name (↳): Planii takes you to it and highlights it.'),
    ],
  },
  {
    version: '1.12.5', date: '2026-12-08',
    title: { fr: 'Découpez une tâche et partagez le travail', en: 'Split a task and share the work' },
    items: [
      c('Ajouter une sous-tâche ouvre une vraie fiche : responsable, échéance, priorité, fichiers… « Enregistrer » pour passer à la suivante, « Terminer » quand vous avez fini.', 'Adding a subtask opens a full form: assignee, due date, priority, files… “Save” to move on to the next one, “Done” when you have finished.'),
      a('Si on vous confie une sous-tâche d’une tâche menée par quelqu’un d’autre, elle apparaît aussi dans vos tâches du projet.', 'If you are given a subtask of someone else’s task, it also shows up among your tasks in the project.'),
      a('La fiche d’une tâche montre toutes ses sous-tâches et qui s’en occupe.', 'A task shows all its subtasks and who is doing each one.'),
    ],
  },
  {
    version: '1.12.4', date: '2026-12-08',
    title: { fr: 'Qui fait quoi, dès la création', en: 'Who does what, from the start' },
    items: [
      a('Choisissez la personne responsable au moment de créer une sous-tâche. Pour travailler à plusieurs, créez une sous-tâche par personne.', 'Pick who is responsible when you create a subtask. To work together, create one subtask per person.'),
      a('En vue Colonnes, la photo ou les initiales de la personne apparaissent à côté de chaque sous-tâche.', 'In Columns view, the person’s picture or initials appear next to each subtask.', 'web'),
      f('« Ajouter une sous-tâche » fonctionne maintenant aussi en vue Tableau et Grille.', '“Add a subtask” now also works in Table and Grid views.', 'web'),
    ],
  },
  {
    version: '1.12.3', date: '2026-12-08',
    title: { fr: 'Des e-mails de transfert plus clairs', en: 'Clearer transfer emails' },
    items: [
      c('Quand une tâche change de mains, chacun sait ce qui s’est passé : « Vous avez transféré la tâche à… » ou « … vous a transféré la tâche ».', 'When a task changes hands, everyone knows what happened: “You transferred the task to…” or “… transferred the task to you”.'),
      f('Ces e-mails arrivent désormais dans votre langue, et plus en anglais.', 'These emails now arrive in your language instead of English.'),
    ],
  },
  {
    version: '1.12.2', date: '2026-12-06',
    title: { fr: 'Sachez qui vous a confié une tâche', en: 'Know who gave you a task' },
    items: [
      c('L’e-mail et la notification d’une nouvelle tâche indiquent le nom de la personne qui vous l’a attribuée.', 'The email and notification for a new task now name the person who assigned it to you.'),
    ],
  },
  {
    version: '1.12.1', date: '2026-11-28',
    title: { fr: 'La date de livraison, seulement si vous en voulez une', en: 'A delivery date only if you want one' },
    items: [
      c('En créant ou en modifiant un projet, activez ou non « Avec une date de livraison ». Sans date, le projet n’est jamais affiché « en retard ».', 'When creating or editing a project, switch “Has a delivery date” on or off. With no date, the project is never shown as late.'),
      f('Le compteur de tâches terminées reste bien lisible dans le cercle, même sur les gros projets.', 'The completed-tasks counter stays readable inside the circle, even on big projects.', 'web'),
    ],
  },
  {
    version: '1.12.0', date: '2026-11-28',
    title: { fr: 'Quitter un projet et trier vos urgences', en: 'Leave a project and focus on what is urgent' },
    items: [
      a('Vous pouvez quitter un projet depuis son menu ⋯. Vos tâches redeviennent « à prendre » et les responsables du projet sont prévenus. La personne qui a créé le projet peut le supprimer.', 'You can leave a project from its ⋯ menu. Your tasks become “to take” again and the project leads are told. The person who created the project can delete it instead.'),
      a('Affichez seulement les tâches d’une priorité (P1 à P6) grâce au filtre du projet.', 'Show only the tasks of one priority (P1 to P6) with the project filter.'),
    ],
  },
  {
    version: '1.11.2', date: '2026-11-19',
    title: { fr: 'Connexion et inscription dans toutes les langues', en: 'Sign in and sign up in every language' },
    items: [
      f('La page de connexion et d’inscription est maintenant traduite en néerlandais, espagnol, portugais, italien, grec, russe et swahili (elle n’existait qu’en français et en anglais).', 'The sign in and sign up page is now translated into Dutch, Spanish, Portuguese, Italian, Greek, Russian and Swahili (it only existed in French and English).'),
    ],
  },
  {
    version: '1.11.1', date: '2026-11-18',
    title: { fr: 'Listes de sélection plus lisibles', en: 'Clearer drop-down lists' },
    items: [
      f('Les listes de sélection (langue, tri, statut, priorité…) affichent un chevron à distance du bord du cadre, à la couleur du thème, au lieu d’une flèche collée au contour.', 'Drop-down lists (language, sort, status, priority…) show a chevron set back from the frame’s edge, in the theme colour, instead of an arrow stuck to the border.', 'web'),
    ],
  },
  {
    version: '1.11.0', date: '2026-11-18',
    title: { fr: 'Connexion et inscription mobiles repensées', en: 'Redesigned mobile sign in and sign up' },
    items: [
      c('Nouvel écran de connexion et d’inscription, dans l’univers de la page d’accueil : halos, titre « Vos projets avancent. Vous gardez la main. », onglets « Se connecter » / « S’inscrire », clair et sombre.', 'New sign in and sign up screen, in the look of the home page: glows, “Your projects move forward. You stay in control.” headline, “Sign in” / “Sign up” tabs, light and dark.', 'mobile'),
      a('Jauge de solidité du mot de passe à l’inscription, et bouton pour changer de thème et de langue dès l’écran de connexion.', 'Password strength meter when signing up, and a button to change theme and language right from the sign in screen.', 'mobile'),
      c('Les quatre fournisseurs (Google, Microsoft, LinkedIn, Yahoo) s’affichent avec leur nom.', 'The four providers (Google, Microsoft, LinkedIn, Yahoo) now show their name.', 'mobile'),
    ],
  },
  {
    version: '1.10.0', date: '2026-11-18',
    title: { fr: 'Connexion et inscription repensées', en: 'Redesigned sign in and sign up' },
    items: [
      c('Nouvelle page de connexion et d’inscription, dans l’univers de la page d’accueil : un discours à gauche, le formulaire à droite, onglets « Se connecter » / « Créer un compte », clair et sombre.', 'New sign in and sign up page, in the look of the home page: the pitch on the left, the form on the right, “Sign in” / “Sign up” tabs, light and dark.', 'web'),
      a('Œil pour afficher ou masquer le mot de passe, et jauge de solidité à l’inscription.', 'Eye button to show or hide the password, and a strength meter when signing up.', 'web'),
      c('Les quatre fournisseurs (Google, Microsoft, LinkedIn, Yahoo) s’affichent avec leur nom.', 'The four providers (Google, Microsoft, LinkedIn, Yahoo) now show their name.', 'web'),
    ],
  },
  {
    version: '1.9.1', date: '2026-11-18',
    title: { fr: 'Équipes visibles sans attendre le serveur', en: 'Teams visible without waiting for the server' },
    items: [
      f('Les cartes de projet affichent les avatars de l’équipe (initiales, trois au plus, puis « +N ») même quand le serveur n’envoie pas encore les photos : l’appli lit alors les membres de chaque projet.', 'Project cards show the team avatars (initials, three at most, then “+N”) even when the server does not send the photos yet: the app then reads each project’s members.', 'mobile'),
    ],
  },
  {
    version: '1.9.0', date: '2026-11-18',
    title: { fr: 'Accueil mobile repensé', en: 'Redesigned mobile Home' },
    items: [
      c('Accueil plus simple, comme sur le web : « Ta journée » avec ta prochaine tâche et un anneau de progression, la semaine, et des tuiles qui filtrent une seule liste de tâches.', 'Simpler Home, like the web: “Your day” with your next task and a progress ring, the week, and tiles that filter a single task list.', 'mobile'),
      c('Le statut d’une tâche se change depuis le menu « … » de sa ligne.', 'A task’s status is changed from the “…” menu on its row.', 'mobile'),
      a('« Mes projets » : l’avancement de chaque projet actif, à un appui de son ouverture.', '“My projects”: the progress of each active project, one tap from opening it.', 'mobile'),
      c('Couleurs et polices de la page projet, en clair et en sombre ; le score et les vues Tableau et Agenda restent disponibles.', 'Colours and fonts of the project page, in light and dark; the score and the Board and Agenda views are still there.', 'mobile'),
    ],
  },
  {
    version: '1.8.0', date: '2026-11-18',
    title: { fr: 'Écran Projets mobile repensé', en: 'Redesigned mobile Projects screen' },
    items: [
      c('Écran Projets plus simple, comme sur le web : recherche, onglets Actifs / Terminés, puces de libellés qui filtrent la liste et tri en un bouton.', 'Simpler Projects screen, like the web: search, Active / Done tabs, label chips that filter the list and a one-button sort.', 'mobile'),
      c('Nouvelles cartes de projet : icône teintée par le libellé, avancement en grand, échéance, pastille rouge quand la livraison est dépassée.', 'New project cards: label-tinted icon, large progress, due date, red badge when delivery is overdue.', 'mobile'),
      a('L’équipe apparaît en photos (ou initiales), trois au plus, puis une pastille « +N » qui compte les autres.', 'The team shows as photos (or initials), three at most, then a “+N” badge counting the others.', 'mobile'),
      a('Recherche d’un projet par son nom.', 'Search a project by name.', 'mobile'),
    ],
  },
  {
    version: '1.7.0', date: '2026-11-18',
    title: { fr: 'Équipes visibles sur les projets', en: 'Teams visible on projects' },
    items: [
      c('Les cartes de projet montrent les photos des membres (ou leurs initiales), trois au plus, puis une pastille « +N » qui compte les autres.', 'Project cards show member photos (or initials), three at most, then a “+N” badge counting the others.', 'web'),
    ],
  },
  {
    version: '1.6.0', date: '2026-11-18',
    title: { fr: 'Accueil repensé', en: 'Redesigned Home' },
    items: [
      c('Accueil plus simple : « Ta journée » avec ta prochaine tâche et un anneau de progression, une bande de la semaine, et des tuiles qui filtrent une seule liste de tâches.', 'Simpler Home: “Your day” with your next task and a progress ring, a week strip, and tiles that filter a single task list.', 'web'),
      c('Le statut d’une tâche se change depuis sa ligne (menu sur la pastille de statut), à la place de l’appui long avec glisser-déposer.', 'A task’s status is changed from its row (menu on the status pill), instead of long-press and drag.', 'web'),
      a('« Mes projets » : l’avancement de chaque projet actif, à un clic de son ouverture.', '“My projects”: the progress of each active project, one click from opening it.', 'web'),
      c('Les vues Tableau et Agenda de l’accueil et le score restent disponibles, avec les couleurs et les polices de la page projet, en clair et en sombre.', 'The Board and Agenda views of Home and the score are still there, with the colours and fonts of the project page, in light and dark.', 'web'),
    ],
  },
  {
    version: '1.5.0', date: '2026-11-18',
    title: { fr: 'Page Projets repensée', en: 'Redesigned Projects page' },
    items: [
      c('Page Projets plus simple : recherche, onglets Actifs / Terminés, puces de libellés qui filtrent la liste, tri et bascule cartes / tableau sur une seule barre.', 'Simpler Projects page: search, Active / Done tabs, label chips that filter the list, sort and cards / table switch on a single bar.', 'web'),
      c('Nouvelles cartes de projet : icône teintée par le libellé, avancement en grand, échéance, et une pastille rouge quand la livraison est dépassée.', 'New project cards: label-tinted icon, large progress, due date, and a red badge when delivery is overdue.', 'web'),
      a('Recherche d’un projet par son nom.', 'Search a project by name.', 'web'),
      c('Vue tableau remise au même style, clair et sombre.', 'Table view restyled to match, light and dark.', 'web'),
    ],
  },
  {
    version: '1.4.0', date: '2026-11-17',
    title: { fr: 'Écran projet mobile redessiné', en: 'Redesigned mobile project screen' },
    items: [
      c('Écran projet redessiné comme sur le web : en-tête compact avec barre de progression et pastille de retard, pastilles de statut et de personnes qui défilent, tâches groupées par statut (statuts vides masqués).', 'Project screen redesigned like the web: compact header with progress bar and late badge, scrolling status and people pills, tasks grouped by status (empty statuses hidden).', 'mobile'),
      c('Nouvelles cartes de tâche : pastille de statut, priorité, titre, échéance, avatar du responsable, et recherche, filtre de statut et tri en haut de la liste.', 'New task cards: status pill, priority, title, due date, assignee avatar, with search, status filter and sort above the list.', 'mobile'),
      a('Un trombone avec le nombre de fichiers apparaît sur les tâches qui en contiennent.', 'A paperclip with the file count shows on tasks that have files.', 'mobile'),
      a('Bouton flottant « + » avec le micro et l’import au-dessus, et barre d’onglets du projet en bas de l’écran.', 'Floating “+” button with the microphone and import above it, and a project tab bar at the bottom of the screen.', 'mobile'),
      a('« Nouvelle tâche » s’ouvre en feuille du bas : titre, description, photos et fichiers, responsable, statut, priorité, type, échéance et heures.', '“New task” opens as a bottom sheet: title, description, photos and files, assignee, status, priority, type, due date and hours.', 'mobile'),
      f('Thème sombre : les champs de formulaire suivent la couleur du thème au lieu d’être plus foncés que leur feuille.', 'Dark theme: form fields now follow the theme colour instead of being darker than their sheet.', 'mobile'),
    ],
  },
  {
    version: '1.3.0', date: '2026-11-17',
    title: { fr: 'Page projet redessinée', en: 'Redesigned project page' },
    items: [
      a('« Nouvelle tâche » s’ouvre dans une fenêtre, avec l’ajout de photos et de fichiers par glisser-déposer.', '“New task” opens in a dialog, with photo and file upload by drag and drop.', 'web'),
      a('Un trombone avec le nombre de fichiers apparaît sur les tâches qui en contiennent (tableau, grille, colonnes).', 'A paperclip with the file count shows on tasks that have files (table, grid, columns).', 'web'),
      a('Nouvelle vue « Tableau » : tâches groupées par statut, statuts vides masqués, avec recherche, filtre par statut et tri.', 'New “Table” view: tasks grouped by status, empty statuses hidden, with search, status filter and sort.', 'web'),
      c('Page projet redessinée : en-tête compact avec anneau de progression, filtres par personne en pastilles, colonnes vides repliées. Sur téléphone : barre d’onglets en bas et boutons flottants.', 'Redesigned project page: compact header with a progress ring, people filters as pills, empty columns collapsed. On phones: bottom tab bar and floating buttons.', 'web'),
      c('Un clic sur une tâche ouvre « Modifier la tâche » (fichiers, commentaires, historique).', 'Clicking a task opens “Edit the task” (files, comments, history).', 'web'),
      f('Thème sombre : les champs de formulaire suivent la couleur du thème au lieu d’être plus foncés que leur fenêtre.', 'Dark theme: form fields now follow the theme colour instead of being darker than their dialog.', 'web'),
    ],
  },
  {
    version: '1.2.0', date: '2026-11-17',
    title: { fr: 'Connecteur IA, pièces jointes et notes de version', en: 'AI connector, attachments and release notes' },
    items: [
      a('Connecteur MCP : pilotez vos projets, tâches et rendez-vous depuis Claude, ChatGPT ou Gemini, avec un accès que vous autorisez et pouvez révoquer.', 'MCP connector: drive your projects, tasks and appointments from Claude, ChatGPT or Gemini, with access you grant and can revoke.'),
      a('Pièces jointes sur les tâches.', 'File attachments on tasks.'),
      a('Verrouillage biométrique (Face ID / empreinte) pour ouvrir l’application.', 'Biometric lock (Face ID / fingerprint) to open the app.', 'mobile'),
      a('Page « Notes de version » avec le numéro de version et un bouton de vérification des mises à jour.', '“Release notes” page with the version number and an update check button.'),
    ],
  },
  {
    version: '1.1.0', date: '2026-11-13',
    title: { fr: 'Appels vidéo de projet', en: 'Project video calls' },
    items: [
      a('Visioconférence de projet (LiveKit) avec caméra et micro.', 'Project video calls (LiveKit) with camera and microphone.'),
      c('Depuis l’accueil du mobile, ouvrez directement une tâche.', 'From the mobile home, open a task directly.', 'mobile'),
    ],
  },
  {
    version: '1.0.4', date: '2026-10-24',
    title: { fr: 'Réinitialisation du mot de passe renforcée', en: 'Hardened password reset' },
    items: [
      c('Réinitialisation du mot de passe plus sûre : délai d’attente par compte et alerte e-mail lors d’un changement.', 'Safer password reset: per-account cooldown and an email alert when the password changes.'),
      f('Les e-mails de réinitialisation sont envoyés en arrière-plan, sans ralentir la page.', 'Reset emails are now sent in the background without slowing the page.'),
    ],
  },
  {
    version: '1.0.3', date: '2026-09-21',
    title: { fr: 'Mot de passe oublié et accessibilité', en: 'Forgot password and accessibility' },
    items: [
      a('« Mot de passe oublié » par e-mail, sur le web et sur mobile.', '“Forgot password” by email, on web and mobile.'),
      c('Accessibilité web (WCAG 2.2 AA) : libellés des fenêtres traduits, contrastes corrigés.', 'Web accessibility (WCAG 2.2 AA): translated dialog labels, contrast fixes.', 'web'),
      f('L’application web ne garde plus de données privées de l’API en cache.', 'The web app no longer caches private API data.', 'web'),
    ],
  },
  {
    version: '1.0.2', date: '2026-08-17',
    title: { fr: 'L’application mobile arrive', en: 'The mobile app arrives' },
    items: [
      a('Application mobile Planii (iOS et Android) : accueil, projets, agenda, classement et profil.', 'Planii mobile app (iOS and Android): home, projects, agenda, leaderboard and profile.', 'mobile'),
    ],
  },
  {
    version: '1.0.1', date: '2026-07-26',
    title: { fr: 'Connexion sociale, photos et import', en: 'Social sign-in, photos and import' },
    items: [
      a('Connexion avec Google, Microsoft, LinkedIn et Yahoo.', 'Sign in with Google, Microsoft, LinkedIn and Yahoo.'),
      a('Photos de profil pour les utilisateurs et les projets.', 'Profile pictures for users and projects.'),
      a('Import de tâches depuis un tableur, avec création en masse.', 'Spreadsheet task import with bulk creation.'),
      a('Préférences de notifications e-mail par type, dans le profil.', 'Per-type email notification preferences in the profile.'),
      c('Nouvel écran de connexion : fond flou, panneau « verre » et thème clair/sombre selon l’heure.', 'New sign-in screen: blurred background, glass panel and a light/dark theme by time of day.'),
      c('La dictée et la lecture vocale utilisent la langue de l’application.', 'Speech recognition and read-aloud use the app language.'),
    ],
  },
  {
    version: '1.0.0', date: '2026-07-20',
    title: { fr: 'Planii en 9 langues', en: 'Planii in 9 languages' },
    items: [
      a('Application traduite en 9 langues : français, anglais, néerlandais, espagnol, portugais, italien, grec, russe et swahili.', 'App translated into 9 languages: French, English, Dutch, Spanish, Portuguese, Italian, Greek, Russian and Swahili.'),
      a('E-mails envoyés dans la langue de chaque destinataire.', 'Emails sent in each recipient’s language.'),
      a('Bouton agrandir/réduire sur toutes les fenêtres.', 'Expand/collapse button on every dialog.', 'web'),
      c('Le bouton « + Nouveau » de l’accueil crée désormais un projet.', 'The home “+ New” button now creates a project.', 'web'),
      f('Fenêtre agrandie : elle s’élargit enfin vraiment.', 'Expanded dialog: it now really gets wider.', 'web'),
      f('Plantage de l’accueil corrigé (erreur React #310).', 'Fixed a crash on the home screen (React error #310).', 'web'),
    ],
  },
  {
    version: '0.9.0', date: '2026-07-16',
    title: { fr: 'Refonte 2026 et sécurité', en: '2026 redesign and security' },
    items: [
      c('Refonte visuelle : palette indigo-violet, icônes unifiées, mode clair retravaillé, système de design.', 'Visual redesign: indigo-violet palette, unified icons, refined light mode, design system.'),
      c('Projets : nouvelles cartes et vue Tableau.', 'Projects: new cards and a Table view.'),
      a('Guide contextuel : bouton d’aide par page et visite interactive.', 'Contextual guide: a help button on each page and an interactive tour.'),
      a('Bouton « + » du mobile adapté à la page (projet, rendez-vous ou tâche).', 'Mobile “+” button adapted to the page (project, appointment or task).', 'mobile'),
      a('Page publique Politique de confidentialité (RGPD).', 'Public Privacy Policy page (GDPR).'),
      c('Profil : informations en lecture seule avec un bouton « Modifier ».', 'Profile: read-only details with an “Edit” button.'),
      c('Sécurité renforcée : en-têtes de protection, accès restreints aux domaines Planii, validation systématique des données.', 'Stronger security: protective headers, access limited to Planii domains, systematic input validation.'),
      f('L’application ne se fige plus en usage normal (limite de requêtes mieux réglée).', 'The app no longer freezes in normal use (request limit tuned).'),
      f('Double cloche sur mobile corrigée.', 'Fixed the duplicated bell on mobile.', 'web'),
    ],
  },
  {
    version: '0.8.0', date: '2026-07-13',
    title: { fr: 'Rendez-vous', en: 'Appointments' },
    items: [
      a('Rendez-vous dans l’agenda.', 'Appointments in the agenda.'),
      f('Erreur 500 sur les projets, l’agenda et l’administration (comparaison de dates) corrigée.', 'Fixed a 500 error on projects, agenda and admin (date comparison).'),
    ],
  },
  {
    version: '0.5.0', date: '2026-07-09',
    title: { fr: 'Les fondations', en: 'The foundations' },
    items: [
      a('Espace administrateur : statistiques, utilisateurs, projets, tâches, journal d’audit et rôles.', 'Admin area: statistics, users, projects, tasks, audit log and roles.'),
      a('Rôles de projet, types de tâches personnalisables et bibliothèque de rôles.', 'Project roles, customizable task types and a role library.'),
      a('Dictée vocale dans tous les champs et assistant vocal de création de tâche.', 'Voice dictation in every field and a guided voice assistant to create tasks.'),
      a('Notifications par e-mail et en temps réel.', 'Email and real-time notifications.'),
      a('Tri, regroupement par personne et glisser-déposer persistant.', 'Sorting, grouping by person and persistent drag-and-drop.'),
      a('Agenda : vue Année et mois plus lisible.', 'Agenda: Year view and a clearer month view.'),
      f('Message d’erreur de suppression de tâche corrigé.', 'Fixed the task deletion error message.'),
    ],
  },
]

export const APP_VERSION = RELEASES[0].version

/** Texte dans la langue demandée ; repli sur l’anglais pour les langues non rédigées. */
export function pick(text: Localized, lang: string): string {
  return (text as Record<string, string>)[lang] ?? text.en
}
