/**
 * Minimal localization.
 * English is the source; French covers menus, buttons, the tutorial, contracts
 * and the shop. Champion names, chapters, stages and lore proper nouns stay in
 * their original voice.
 */

export type Language = 'en' | 'fr' | 'ar'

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

const ar: Dict = {
  'common.back': 'رجوع',
  'common.close': 'إغلاق',
  'common.next': 'التالي',
  'common.prev': 'السابق',
  'common.finish': 'إنهاء',
  'common.skip': 'تخطي',
  'common.strike': 'اضرب',
  'common.claim': 'استلام',
  'common.equip': 'تجهيز',
  'common.equipped': 'مجهّز',
  'common.owned': 'مملوك',
  'common.notOwned': 'غير مملوك',
  'common.export': 'تصدير',
  'common.import': 'استيراد',
  'common.reset': 'إعادة تعيين',
  'common.confirm': 'تأكيد',
  'common.off': 'إيقاف',
  'common.language': 'اللغة',
  'common.standard': 'قياسي',
  'common.large': 'كبير',

  'menu.vanguard': 'طليعة Salt-Reach',
  'menu.commandLedger': 'سجل القيادة',
  'menu.play': 'العب',
  'menu.campaign': 'The Salt Road · الفصل {n}',
  'menu.draft': 'التجنيد',
  'menu.draftNote': 'خمسة أبطال',
  'menu.compendium': 'الموسوعة',
  'menu.compendiumNote': 'القصص والتشكيلة',
  'menu.duel': 'مبارزة',
  'menu.duelNote': 'طاولة اللاعبين',
  'menu.settings': 'الإعدادات',
  'menu.settingsNote': 'الصوت · العرض',
  'menu.credits': 'الشكر والتقدير',
  'menu.creditsNote': 'الصنّاع',
  'menu.manual': 'دليل الميدان',
  'menu.warLedger': 'سجل الحرب',
  'menu.fullscreen': 'ملء الشاشة',
  'menu.windowed': 'نافذة',
  'menu.mustered': 'خمسة أبطال · {n}★ مُجمّعة',
  'menu.edit': 'تعديل',
  'menu.yourWarband': 'فرقتك',
  'menu.chapter': 'الفصل {n}',
  'menu.continueRun': 'متابعة الجولة · العمق {n}/7',
  'menu.footer': '39 بطلًا · بلا حزم · الطريق يتذكر',

  'settings.title': 'الإعدادات',
  'settings.subtitle': 'الصوت والقواعد والوصول والتقدم المحفوظ',
  'settings.soundMix': 'مزج الصوت',
  'settings.quickRules': 'قواعد سريعة',
  'settings.accessibility': 'إمكانية الوصول',
  'settings.reduceMotion': 'تقليل الحركة',
  'settings.reduceMotionNote': 'يوقف الجمر واللمعان والحركات النابضة.',
  'settings.battleSpeed': 'سرعة القتال',
  'settings.battleSpeedNote': 'الضربات والدروع والغنائم.',
  'settings.textSize': 'حجم النص',
  'settings.textSizeNote': 'يضبط العناوين والقصص.',
  'settings.autoMute': 'كتم التعبيرات تلقائيًا',
  'settings.autoMuteNote': 'يخفي تعبيرات الخصم بالكامل.',
  'settings.difficulty': 'صعوبة الخصم',
  'settings.language': 'اللغة',
  'settings.languageNote': 'الواجهة فقط · تبقى القصص بلغتها الأصلية.',
  'settings.progressSave': 'التقدم والحفظ',
  'settings.server': 'خادم المبارزة',
  'settings.serverNote': 'خادم اللعب الجماعي والحفظ السحابي. يبقى الطور الفردي دون اتصال.',
  'settings.serverSave': 'حفظ',
  'settings.serverReset': 'الافتراضي',
  'settings.serverSaved': 'تم الحفظ. سيتصل الاتصال القادم بهذا العنوان.',
  'settings.serverInvalid': 'هذا ليس عنوان http(s) صالحًا.',
  'settings.serverResetNote': 'العودة إلى العنوان الافتراضي.',
  'settings.done': 'تم',

  'tutorial.title': 'دليل الميدان',
  'tutorial.step': 'الدليل · {a} من {b}',
  'tutorial.kicker1': 'الضربة الأولى',
  'tutorial.title1': 'المواجهة المباشرة',
  'tutorial.body1':
    'الضرب على العمود نفسه يمنح +1 ضرر ويتجاهل الغطاء الجانبي. الرقم على بطاقة العدو ليس تقديرًا: إنه الضرر الذي سيطبقه المحرك بالضبط.',
  'tutorial.kicker2': 'الضربة الثانية',
  'tutorial.title2': 'الضربة المتقاطعة والغطاء الجانبي',
  'tutorial.body2':
    'الضرب على عمود آخر ينقص بمقدار 1 لكل حليف 3★ حي بجوار الهدف، حتى −2. هناك مجندتان تحميان الجانب هنا، لذا يعرض المعاينة الرقم المخفّض بالفعل.',
  'tutorial.kicker3': 'الدرس الثالث',
  'tutorial.title3': 'مكشوف ثم منهك',
  'tutorial.body3':
    'يتقدم الضارب مكشوفًا ويتلقى +2 ضرر حتى دوره التالي. ثم يتراجع منهكًا وعليه أن يرتاح. هذا الإيقاع يمنع بطلًا واحدًا من الضرب كل دور.',
  'tutorial.detail3': 'هجوم واحد كل دور · مكشوف +2 ضرر · منهك يرتاح',
  'tutorial.afterStrike': 'بعد الضرب',
  'tutorial.nextTurn': 'الدور التالي',
  'tutorial.notStruck': 'بطل لم يضرب بعد.',
  'tutorial.exposed': 'مكشوف · يتلقى +2 ضرر حتى يتراجع.',
  'tutorial.winded': 'منهك · يرتاح هذا الدور ولا يمكنه الهجوم.',

  'liveops.title': 'سجل الحرب',
  'liveops.subtitle': 'العقود · المظاهر · المتجر · مسار دائم',
  'liveops.tab.contracts': 'العقود',
  'liveops.tab.cosmetics': 'المظاهر',
  'liveops.tab.shop': 'المتجر',
  'liveops.tab.ledger': 'السجل',
  'liveops.tab.record': 'السجلات',
  'liveops.inProgress': 'قيد التنفيذ',
  'liveops.claimed': 'تم الاستلام',
  'liveops.claimBrass': 'استلام +{n}',
  'liveops.neverExpires': 'لا ينتهي أبدًا',
  'liveops.noMatches': 'لا مبارزات مسجلة بعد. يحتفظ War Dispatch بآخر مبارياتك بعد كل مواجهة.',
  'liveops.warDispatch': 'إرساليات الحرب · {n} أحداث',
  'liveops.paymentsUnavailable': 'غير متاح',
  'liveops.paymentsNote': 'المدفوعات غير مهيأة في هذه النسخة. لم يتم أي شراء.',
  'liveops.noPower': 'لا شيء هنا يبيع أبطالًا أو حزمًا أو قوة.',
  'liveops.rule': 'مظاهر فقط. لا تُباع الأبطال أو الحزم أو النجوم أو القوة أبدًا.',
  'liveops.offline': 'خادم السجل غير متاح.',
  'liveops.offlineNote': 'لا يتأثر اللعب الفردي أو حفظك المحلي.',
  'liveops.retry': 'إعادة المحاولة',
  'liveops.loading': 'جارٍ مراجعة السجل…',

  'contract.play-3.name': 'خذ الميدان',
  'contract.play-3.text': 'خض ثلاثة مواجهات.',
  'contract.win-1.name': 'اكسر خطًا',
  'contract.win-1.text': 'اربح مواجهة واحدة.',
  'contract.emote-2.name': 'آداب المائدة',
  'contract.emote-2.text': 'قدّم تعبيرين.',

  'shop.sku-frame-eclipse': 'إطار الكسوف',
  'shop.sku-back-candle': 'ظهر بطاقة الشمعة',
  'shop.sku-banner-throne': 'راية عرش الملح',

  'emote.bow': 'انحناء',
  'emote.taunt': 'استفزاز',
  'emote.well-fought': 'أحسنت',
  'emote.guard': 'حماية',

  'bot.levy': 'بوت المجندة',
  'bot.sworn': 'بوت القسم',
  'bot.calamity': 'بوت الكارثة',

  'rotate.title': 'أدر الجهاز',
  'rotate.body': 'تُلعب Iron Parley على طاولة حرب عريضة. أدر الجهاز إلى الوضع الأفقي لرؤية اللوح كاملًا.',
  'rotate.continue': 'المتابعة على أي حال',

  'mutator.salt-wind.name': 'ريح الملح',
  'mutator.salt-wind.text': 'ريح مالحة تجرف الصف: أبطال 3★ يكتسبون +1 هجوم.',
  'mutator.lean-year.name': 'العام العجاف',
  'mutator.lean-year.text': 'المؤن شحيحة: كل بطل يدخل بـ1 نقطة صحة أقل.',
  'mutator.bell-tithe.name': 'عشر الجرس',
  'mutator.bell-tithe.text': 'الجرس يأخذ عشره: أبطال 4★ يكتسبون +2 صحة.',
  'mutator.blood-moon.name': 'قمر الدم',
  'mutator.blood-moon.text': 'القمر مرتفع والسيوف كذلك: كل الأبطال يكتسبون +1 هجوم.',
  'mutator.iron-tax.name': 'ضريبة الحديد',
  'mutator.iron-tax.text': 'التاج يجهّز صفه: أبطال العدو يكتسبون +2 صحة.',
  'mutator.grave-fog.name': 'ضباب القبور',
  'mutator.grave-fog.text': 'الضباب يثقل: أبطال العدو يضربون بـ+1 هجوم.',
  'mutator.crown-of-ash.name': 'تاج الرماد',
  'mutator.crown-of-ash.text': 'تاج الفصل حاضر: أبطال العدو يكتسبون +3 صحة و+1 هجوم.',
  'mutator.eclipse-oath.name': 'قسم الكسوف',
  'mutator.eclipse-oath.text': 'الشمس ابتُلعت: كل الأبطال يكتسبون +1 هجوم، والعدو +2 صحة.',
}

const DICTS: Record<Language, Dict> = { en, fr, ar }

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
  { id: 'ar', label: 'العربية' },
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
