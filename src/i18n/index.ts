/**
 * Minimal localization.
 * English is the source; French covers menus, buttons, the tutorial, contracts
 * and the shop. Champion names, chapters, stages and lore proper nouns stay in
 * their original voice.
 */

export type Language = 'en' | 'fr'

type Dict = Record<string, string>

const en: Dict = {
  'common.back': 'Back',
  'common.close': 'Close',
  'common.next': 'Next',
  'common.prev': 'Prev',
  'common.finish': 'Finish',
  'common.skip': 'Skip',
  'common.strike': 'Strike',
  'common.claim': 'Claim',
  'common.equip': 'Equip',
  'common.equipped': 'Equipped',
  'common.owned': 'Owned',
  'common.notOwned': 'Not owned',
  'common.export': 'Export',
  'common.import': 'Import',
  'common.reset': 'Reset',
  'common.confirm': 'Confirm',
  'common.off': 'Off',
  'common.language': 'Language',
  'common.standard': 'Std',
  'common.large': 'Large',

  'menu.vanguard': 'Salt-Reach Vanguard',
  'menu.commandLedger': 'Command ledger',
  'menu.play': 'Play',
  'menu.campaign': 'The Salt Road · Ch. {n}',
  'menu.draft': 'Draft',
  'menu.draftNote': 'Muster five',
  'menu.compendium': 'Compendium',
  'menu.compendiumNote': 'Lore & roster',
  'menu.duel': 'Duel',
  'menu.duelNote': 'PvP table',
  'menu.settings': 'Settings',
  'menu.settingsNote': 'Sound · display',
  'menu.credits': 'Credits',
  'menu.creditsNote': 'The makers',
  'menu.manual': 'Field Manual',
  'menu.warLedger': 'War Ledger',
  'menu.fullscreen': 'Fullscreen',
  'menu.windowed': 'Windowed',
  'menu.mustered': 'Five champions · {n}★ mustered',
  'menu.edit': 'Edit',
  'menu.yourWarband': 'Your Warband',
  'menu.chapter': 'Chapter {n}',
  'menu.continueRun': 'Continue Run · Depth {n}/7',
  'menu.footer': '39 champions · no packs · the road remembers',

  'auth.gateTitle': 'Sign in or sign up',
  'auth.gateSubtitle': 'Your warband follows the account',
  'auth.continueGuest': 'Continue as guest',
  'auth.guest': 'Guest',
  'auth.signInUp': 'Sign in / Sign up',
  'auth.friends': 'Friends',
  'auth.signOut': 'Sign out',
  'auth.dialogTitle': 'Account',
  'auth.dialogSubtitle': 'Username and password · no email',
  'auth.registerTab': 'Sign up',
  'auth.loginTab': 'Sign in',
  'auth.username': 'Username',
  'auth.usernamePlaceholder': 'your name',
  'auth.usernameHint': '2-24 letters, numbers, spaces, dots, dashes or underscores.',
  'auth.password': 'Password',
  'auth.passwordHint': 'At least 8 characters. Never shared with anyone.',
  'auth.create': 'Create account',
  'auth.enter': 'Sign in',
  'auth.busy': 'Working…',
  'auth.close': 'Close',
  'auth.friendsNeedAccount': 'Sign in to add friends and send duel invites.',
  'auth.keptLocal': 'Your progress on this device is kept and linked to the account.',
  'auth.offline': 'The account service is unreachable. Your local save is untouched.',
  'cloud.title': 'Cloud Save',
  'redeem.title': 'Redeem Code',
  'redeem.note': 'Gems are granted by the server, once per account.',
  'redeem.placeholder': 'IP-XXXXX-XXXXX-XXXXX-XXXXX',
  'redeem.button': 'Redeem',
  'redeem.signIn': 'Sign in to redeem a code.',
  'redeem.offline': 'Server unavailable - nothing was granted.',
  'redeem.granted': '+{gems} gems - balance {balance}',
  'redeem.invalid': 'That code is not valid.',
  'redeem.already': 'This code was already used on this account.',
  'redeem.expired': 'This code has expired.',
  'redeem.disabled': 'This code is disabled.',
  'redeem.rateLimited': 'Too many attempts - wait a minute.',
  'redeem.notConfigured': 'Redeem codes are not configured on this server.',
  'redeem.failed': 'Could not reach the server - nothing was granted.',
  'cloud.sync': 'Sync',
  'cloud.retry': 'Retry connection',
  'cloud.local': 'Local save',
  'cloud.connecting': 'Linking…',
  'cloud.registered': 'Cloud · registered',
  'cloud.guest': 'Cloud · guest',
  'cloud.offline': 'Offline · local save',
  'cloud.lastSync': 'Last sync',

  'settings.title': 'Settings',
  'settings.subtitle': 'Sound, rules, access and saved progress',
  'settings.soundMix': 'Sound Mix',
  'settings.quickRules': 'Quick Rules',
  'settings.accessibility': 'Accessibility',
  'settings.reduceMotion': 'Reduce Motion',
  'settings.reduceMotionNote': 'Stills embers, glints and springs.',
  'settings.battleSpeed': 'Battle Speed',
  'settings.battleSpeedNote': 'Strikes, wards and spoils.',
  'settings.textSize': 'Text Size',
  'settings.textSizeNote': 'Scales labels and lore.',
  'settings.autoMute': 'Auto-Mute Emotes',
  'settings.autoMuteNote': 'Hides opponent emotes entirely.',
  'settings.difficulty': 'Opponent Difficulty',
  'settings.language': 'Language',
  'settings.languageNote': 'Interface only · lore stays in its own voice.',
  'settings.progressSave': 'Progress & Save',
  'settings.server': 'Duelling Server',
  'settings.serverNote': 'Backend for PvP, cloud save and live ops. PvE stays offline.',
  'settings.serverSave': 'Save',
  'settings.serverReset': 'Default',
  'settings.serverSaved': 'Saved. The next connection uses this address.',
  'settings.serverInvalid': 'That is not a valid http(s) address.',
  'settings.serverResetNote': 'Back to the built-in default address.',
  'settings.done': 'Done',

  'tutorial.title': 'Field Tutorial',
  'tutorial.step': 'Field Tutorial · {a} of {b}',
  'tutorial.kicker1': 'First Strike',
  'tutorial.title1': 'Direct Clash',
  'tutorial.body1':
    'Striking the same column deals +1 damage and ignores Flank Cover. The number on the enemy card is not an estimate: it is the exact damage the engine will apply.',
  'tutorial.kicker2': 'Second Strike',
  'tutorial.title2': 'Cross-Strike & Flank Cover',
  'tutorial.body2':
    'Striking another column is reduced by 1 for every living 3★ ally beside the target, up to −2. Two Levies are flanking here, so the preview already shows the reduced number.',
  'tutorial.kicker3': 'Third Lesson',
  'tutorial.title3': 'Exposed, then Winded',
  'tutorial.body3':
    'A striker steps forward EXPOSED and takes +2 damage until its next turn. Then it pulls back WINDED and must rest. This rhythm is what stops one champion from striking every turn.',
  'tutorial.detail3': 'One attack per turn · Exposed +2 taken · Winded rests',
  'tutorial.afterStrike': 'After striking',
  'tutorial.nextTurn': 'Next turn',
  'tutorial.notStruck': 'A champion that has not struck yet.',
  'tutorial.exposed': 'EXPOSED · takes +2 damage until it pulls back.',
  'tutorial.winded': 'WINDED · rests this turn and cannot attack.',

  'liveops.title': 'War Ledger',
  'liveops.subtitle': 'Contracts · cosmetics · shop · non-expiring pass',
  'liveops.tab.contracts': 'Contracts',
  'liveops.tab.cosmetics': 'Cosmetics',
  'liveops.tab.shop': 'Shop',
  'liveops.tab.ledger': 'War Ledger',
  'liveops.tab.record': 'War Record',
  'liveops.inProgress': 'In progress',
  'liveops.claimed': 'Claimed',
  'liveops.claimBrass': 'Claim +{n}',
  'liveops.neverExpires': 'Never expires',
  'liveops.noMatches': 'No duels recorded yet. War Dispatch keeps your last matches after each PvP battle.',
  'liveops.warDispatch': 'War Dispatch · {n} events',
  'liveops.paymentsUnavailable': 'Not available',
  'liveops.paymentsNote': 'Payments are not configured in this build. No purchase was made.',
  'liveops.noPower': 'Nothing here sells champions, packs or power.',
  'liveops.rule': 'Cosmetics only. Champions, packs, stars and power are never sold.',
  'liveops.offline': 'The ledger server is unavailable.',
  'liveops.offlineNote': 'PvE and your local save are unaffected.',
  'liveops.retry': 'Retry',
  'liveops.loading': 'Consulting the ledger…',

  'contract.play-3.name': 'Take the Field',
  'contract.play-3.text': 'Fight three engagements.',
  'contract.win-1.name': 'Break a Line',
  'contract.win-1.text': 'Win one engagement.',
  'contract.emote-2.name': 'Table Manners',
  'contract.emote-2.text': 'Offer two emotes.',

  'shop.sku-frame-eclipse': 'Eclipse Frame',
  'shop.sku-back-candle': 'Candle Card Back',
  'shop.sku-banner-throne': 'Salt Throne Banner',

  'emote.bow': 'Bow',
  'emote.taunt': 'Taunt',
  'emote.well-fought': 'Well Fought',
  'emote.guard': 'Guard',

  'bot.levy': 'Levy Bot',
  'bot.sworn': 'Sworn Bot',
  'bot.calamity': 'Calamity Bot',

  'rotate.title': 'Turn the Device',
  'rotate.body': 'Iron Parley is played on a wide war-table. Rotate to landscape for the full board.',
  'rotate.continue': 'Continue Anyway',
}

const fr: Dict = {
  'common.back': 'Retour',
  'common.close': 'Fermer',
  'common.next': 'Suivant',
  'common.prev': 'Précédent',
  'common.finish': 'Terminer',
  'common.skip': 'Passer',
  'common.strike': 'Frapper',
  'common.claim': 'Réclamer',
  'common.equip': 'Équiper',
  'common.equipped': 'Équipé',
  'common.owned': 'Possédé',
  'common.notOwned': 'Non possédé',
  'common.export': 'Exporter',
  'common.import': 'Importer',
  'common.reset': 'Réinitialiser',
  'common.confirm': 'Confirmer',
  'common.off': 'Off',
  'common.language': 'Langue',
  'common.standard': 'Std',
  'common.large': 'Grand',

  'menu.vanguard': 'Avant-garde du Sel',
  'menu.commandLedger': 'Registre de commandement',
  'menu.play': 'Jouer',
  'menu.campaign': 'The Salt Road · Ch. {n}',
  'menu.draft': 'Recrutement',
  'menu.draftNote': 'Cinq champions',
  'menu.compendium': 'Compendium',
  'menu.compendiumNote': 'Lore et roster',
  'menu.duel': 'Duel',
  'menu.duelNote': 'Table JcJ',
  'menu.settings': 'Réglages',
  'menu.settingsNote': 'Son · affichage',
  'menu.credits': 'Crédits',
  'menu.creditsNote': 'Les artisans',
  'menu.manual': 'Manuel de campagne',
  'menu.warLedger': 'Registre de guerre',
  'menu.fullscreen': 'Plein écran',
  'menu.windowed': 'Fenêtré',
  'menu.mustered': 'Cinq champions · {n}★ rassemblés',
  'menu.edit': 'Modifier',
  'menu.yourWarband': 'Votre bande de guerre',
  'menu.chapter': 'Chapitre {n}',
  'menu.continueRun': 'Reprendre la course · Profondeur {n}/7',
  'menu.footer': '39 champions · aucun pack · la route se souvient',

  'auth.gateTitle': 'Connexion ou inscription',
  'auth.gateSubtitle': 'Votre bande suit le compte',
  'auth.continueGuest': 'Continuer en invité',
  'auth.guest': 'Invité',
  'auth.signInUp': 'Connexion / Inscription',
  'auth.friends': 'Amis',
  'auth.signOut': 'Déconnexion',
  'auth.dialogTitle': 'Compte',
  'auth.dialogSubtitle': "Nom d'utilisateur et mot de passe · sans courriel",
  'auth.registerTab': 'Inscription',
  'auth.loginTab': 'Connexion',
  'auth.username': "Nom d'utilisateur",
  'auth.usernamePlaceholder': 'votre nom',
  'auth.usernameHint': '2-24 lettres, chiffres, espaces, points, tirets ou soulignés.',
  'auth.password': 'Mot de passe',
  'auth.passwordHint': 'Au moins 8 caractères. Jamais partagé.',
  'auth.create': 'Créer le compte',
  'auth.enter': 'Se connecter',
  'auth.busy': 'En cours…',
  'auth.close': 'Fermer',
  'auth.friendsNeedAccount': 'Connectez-vous pour ajouter des amis et envoyer des invitations.',
  'auth.keptLocal': 'Votre progression sur cet appareil est conservée et liée au compte.',
  'auth.offline': 'Le service de compte est injoignable. Votre sauvegarde locale est intacte.',
  'cloud.title': 'Sauvegarde cloud',
  'redeem.title': 'Code de récompense',
  'redeem.note': 'Les gemmes sont accordées par le serveur, une fois par compte.',
  'redeem.placeholder': 'IP-XXXXX-XXXXX-XXXXX-XXXXX',
  'redeem.button': 'Utiliser',
  'redeem.signIn': 'Connectez-vous pour utiliser un code.',
  'redeem.offline': 'Serveur indisponible - rien n’a été accordé.',
  'redeem.granted': '+{gems} gemmes - solde {balance}',
  'redeem.invalid': 'Ce code n’est pas valide.',
  'redeem.already': 'Ce code a déjà été utilisé sur ce compte.',
  'redeem.expired': 'Ce code a expiré.',
  'redeem.disabled': 'Ce code est désactivé.',
  'redeem.rateLimited': 'Trop de tentatives - attendez une minute.',
  'redeem.notConfigured': 'Les codes ne sont pas configurés sur ce serveur.',
  'redeem.failed': 'Serveur injoignable - rien n’a été accordé.',
  'cloud.sync': 'Synchroniser',
  'cloud.retry': 'Réessayer',
  'cloud.local': 'Sauvegarde locale',
  'cloud.connecting': 'Liaison…',
  'cloud.registered': 'Cloud · compte',
  'cloud.guest': 'Cloud · invité',
  'cloud.offline': 'Hors ligne · sauvegarde locale',
  'cloud.lastSync': 'Dernière synchro',

  'settings.title': 'Réglages',
  'settings.subtitle': 'Son, règles, accès et sauvegarde',
  'settings.soundMix': 'Mixage sonore',
  'settings.quickRules': 'Règles rapides',
  'settings.accessibility': 'Accessibilité',
  'settings.reduceMotion': 'Réduire les animations',
  'settings.reduceMotionNote': 'Fige braises, reflets et ressorts.',
  'settings.battleSpeed': 'Vitesse de combat',
  'settings.battleSpeedNote': 'Frappes, protections et butin.',
  'settings.textSize': 'Taille du texte',
  'settings.textSizeNote': 'Ajuste libellés et lore.',
  'settings.autoMute': 'Couper les emotes',
  'settings.autoMuteNote': 'Masque entièrement les emotes adverses.',
  'settings.difficulty': 'Difficulté adverse',
  'settings.language': 'Langue',
  'settings.languageNote': "Interface uniquement · le lore garde sa voix d'origine.",
  'settings.progressSave': 'Progression et sauvegarde',
  'settings.server': 'Serveur de duel',
  'settings.serverNote': 'Serveur pour le PvP, la sauvegarde cloud et les événements. Le PvE reste hors ligne.',
  'settings.serverSave': 'Enregistrer',
  'settings.serverReset': 'Défaut',
  'settings.serverSaved': 'Enregistré. La prochaine connexion utilisera cette adresse.',
  'settings.serverInvalid': "Ce n'est pas une adresse http(s) valide.",
  'settings.serverResetNote': "Retour à l'adresse par défaut.",
  'settings.done': 'Terminé',

  'tutorial.title': 'Tutoriel de campagne',
  'tutorial.step': 'Tutoriel · {a} sur {b}',
  'tutorial.kicker1': 'Première frappe',
  'tutorial.title1': 'Choc direct',
  'tutorial.body1':
    "Frapper sur la même colonne inflige +1 dégât et ignore la Couverture de flanc. Le nombre affiché sur la carte ennemie n'est pas une estimation : c'est exactement ce que le moteur appliquera.",
  'tutorial.kicker2': 'Deuxième frappe',
  'tutorial.title2': 'Frappe croisée et Couverture de flanc',
  'tutorial.body2':
    "Frapper une autre colonne subit −1 par allié 3★ vivant à côté de la cible, jusqu'à −2. Deux Levées sont ici en flanc, l'aperçu affiche donc déjà le nombre réduit.",
  'tutorial.kicker3': 'Troisième leçon',
  'tutorial.title3': 'Exposé, puis Épuisé',
  'tutorial.body3':
    "Un attaquant avance EXPOSÉ et subit +2 dégâts jusqu'à son prochain tour. Ensuite il recule ÉPUISÉ et doit se reposer. Ce rythme empêche un champion de frapper chaque tour.",
  'tutorial.detail3': 'Une attaque par tour · Exposé +2 subis · Épuisé se repose',
  'tutorial.afterStrike': 'Après la frappe',
  'tutorial.nextTurn': 'Tour suivant',
  'tutorial.notStruck': "Un champion qui n'a pas encore frappé.",
  'tutorial.exposed': 'EXPOSÉ · subit +2 dégâts avant de reculer.',
  'tutorial.winded': 'ÉPUISÉ · se repose ce tour et ne peut pas attaquer.',

  'liveops.title': 'Registre de guerre',
  'liveops.subtitle': 'Contrats · apparences · boutique · pass sans expiration',
  'liveops.tab.contracts': 'Contrats',
  'liveops.tab.cosmetics': 'Apparences',
  'liveops.tab.shop': 'Boutique',
  'liveops.tab.ledger': 'Registre',
  'liveops.tab.record': 'Archives',
  'liveops.inProgress': 'En cours',
  'liveops.claimed': 'Réclamé',
  'liveops.claimBrass': 'Réclamer +{n}',
  'liveops.neverExpires': "N'expire jamais",
  'liveops.noMatches': 'Aucun duel enregistré. War Dispatch conserve vos derniers matchs après chaque combat JcJ.',
  'liveops.warDispatch': 'War Dispatch · {n} événements',
  'liveops.paymentsUnavailable': 'Indisponible',
  'liveops.paymentsNote': 'Les paiements ne sont pas configurés dans cette version. Aucun achat effectué.',
  'liveops.noPower': 'Rien ici ne vend de champions, de packs ou de puissance.',
  'liveops.rule': 'Apparences uniquement. Les champions, packs, étoiles et puissance ne sont jamais vendus.',
  'liveops.offline': 'Le serveur du registre est indisponible.',
  'liveops.offlineNote': 'Le PvE et votre sauvegarde locale ne sont pas affectés.',
  'liveops.retry': 'Réessayer',
  'liveops.loading': 'Consultation du registre…',

  'contract.play-3.name': 'Prendre le terrain',
  'contract.play-3.text': 'Livrer trois engagements.',
  'contract.win-1.name': 'Briser une ligne',
  'contract.win-1.text': 'Gagner un engagement.',
  'contract.emote-2.name': 'Savoir-vivre',
  'contract.emote-2.text': 'Offrir deux emotes.',

  'shop.sku-frame-eclipse': 'Cadre Éclipse',
  'shop.sku-back-candle': 'Dos de carte Bougie',
  'shop.sku-banner-throne': 'Bannière du Trône de Sel',

  'emote.bow': 'Salut',
  'emote.taunt': 'Provocation',
  'emote.well-fought': 'Bien joué',
  'emote.guard': 'Garde',

  'bot.levy': 'Bot Levée',
  'bot.sworn': 'Bot Assermenté',
  'bot.calamity': 'Bot Calamité',

  'rotate.title': "Tournez l'appareil",
  'rotate.body': 'Iron Parley se joue sur une large table de guerre. Passez en mode paysage pour voir tout le plateau.',
  'rotate.continue': 'Continuer quand même',

  'mutator.salt-wind.name': 'Vent de sel',
  'mutator.salt-wind.text': 'Un vent de sel balaie la ligne : les champions 3★ gagnent +1 ATQ.',
  'mutator.lean-year.name': "L'Année maigre",
  'mutator.lean-year.text': 'Les rations manquent : chaque champion entre avec 1 PV de moins.',
  'mutator.bell-tithe.name': 'Dîme de la cloche',
  'mutator.bell-tithe.text': 'La cloche prend sa dîme : les champions 4★ gagnent +2 PV.',
  'mutator.blood-moon.name': 'Lune de sang',
  'mutator.blood-moon.text': 'La lune est haute et les lames aussi : tous les champions gagnent +1 ATQ.',
  'mutator.iron-tax.name': 'Impôt de fer',
  'mutator.iron-tax.text': "La Couronne arme sa ligne : les champions ennemis gagnent +2 PV.",
  'mutator.grave-fog.name': 'Brouillard de tombes',
  'mutator.grave-fog.text': 'Le brouillard s’épaissit : les champions ennemis frappent pour +1 ATQ.',
  'mutator.crown-of-ash.name': 'Couronne de cendre',
  'mutator.crown-of-ash.text': 'La couronne du chapitre est là : les champions ennemis gagnent +3 PV et +1 ATQ.',
  'mutator.eclipse-oath.name': "Serment de l'éclipse",
  'mutator.eclipse-oath.text': 'Le soleil est avalé : tous les champions gagnent +1 ATQ, et l’ennemi +2 PV.',
}

const DICTS: Record<Language, Dict> = { en, fr }

export function translate(
  language: Language,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const template = DICTS[language]?.[key] ?? en[key] ?? key
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`))
}

export const LANGUAGES: Array<{ id: Language; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'fr', label: 'Français' },
]

/**
 * Translates the War Dispatch sentences generated by the rules engine.
 * The engine stays language-free; this maps its fixed sentence patterns.
 * Anything unrecognized falls back to the original text.
 */
export function translateDispatch(language: Language, text: string): string {
  if (language !== 'fr') return text
  if (text.startsWith('Enemy ')) return `Ennemi ${translateDispatch('fr', text.slice(6))}`

  let m = text.match(/^The warbands deploy\.$/)
  if (m) return 'Les bandes de guerre se déploient.'

  m = text.match(/^(.+) clashes directly with (.+) for (\d+) damage( — LETHAL)?\.$/)
  if (m) return `${m[1]} heurte directement ${m[2]} pour ${m[3]} dégâts${m[4] ? ' — LÉTAL' : ''}.`

  m = text.match(/^(.+) strikes (.+) for (\d+) damage( — LETHAL)?\.$/)
  if (m) return `${m[1]} frappe ${m[2]} pour ${m[3]} dégâts${m[4] ? ' — LÉTAL' : ''}.`

  m = text.match(/^(.+) falls to the grave\.$/)
  if (m) return `${m[1]} tombe au tombeau.`

  m = text.match(/^(.+) is winded and cannot attack this turn\.$/)
  if (m) return `${m[1]} est épuisé et ne peut pas attaquer ce tour.`

  m = text.match(/^(.+) is no longer winded\.$/)
  if (m) return `${m[1]} n'est plus épuisé.`

  m = text.match(/^(.+)'s winded cleared \(last champion standing\)\.$/)
  if (m) return `L'épuisement de ${m[1]} est levé (dernier champion debout).`

  m = text.match(/^Opening Parley available: swap 2 allies or grant Guarded to 1 ally\.$/)
  if (m) return "Parley d'ouverture possible : échanger 2 alliés ou accorder Garde à 1 allié."

  m = text.match(/^(.+)'s brand sears (.+) for (\d+) damage( — LETHAL)?\.$/)
  if (m) return `La marque de ${m[1]} brûle ${m[2]} pour ${m[3]} dégâts${m[4] ? ' — LÉTAL' : ''}.`

  return text
}
