// Languages TwinStudio offers, and the few strings the main process shows itself in native dialogs.
// The renderer's own text lives in assets/i18n/<code>.json; assets/i18n.js keeps the same list and mapping.
export const languageCodes = Object.freeze(['en', 'ar', 'de', 'ka', 'fr', 'it', 'ja', 'zh-CN', 'zh-TW', 'ru', 'ko', 'cs', 'es', 'vi', 'pt', 'tr', 'th', 'et']);

export const isLanguagePreference = (value) => value === 'system' || languageCodes.includes(value);

// The closest supported language for an OS locale such as "ar-SA", "zh-Hant-HK" or "pt_BR". English otherwise.
export function systemLanguage(locale) {
  const tag = typeof locale === 'string' ? locale.trim().replace(/_/g, '-').toLowerCase() : '';
  const [base, ...rest] = tag.split('-');
  if (base === 'zh') return rest.some((part) => ['hant', 'tw', 'hk', 'mo'].includes(part)) ? 'zh-TW' : 'zh-CN';
  return languageCodes.find((code) => code === base) ?? 'en';
}

export const resolveLanguage = (preference, locale) => (preference === 'system' || !languageCodes.includes(preference) ? systemLanguage(locale) : preference);

// Native dialogs. English and Arabic; every other language uses English here.
const dialogs = {
  en: {
    consentTitle: 'Cloud build consent',
    consentMessage: (provider) => 'Send this project brief to ' + provider + '?',
    consentDestination: (host, model) => 'Destination: ' + host + ' · Model: ' + model,
    consentCharges: (study) => 'API charges may apply. TwinStudio sends the project brief and standard build instructions.' + study + ' Attached image files are not sent.',
    consentStudy: (characters, css, shots) => ' It includes a website study digest (' + characters + ' characters' + (css ? ', with a Full CSS excerpt' : '') + ')'
      + (shots ? ' and ' + shots + ' screenshot' + (shots === 1 ? '' : 's') + ' from that study' : '') + '.',
    consentLength: (characters, long) => 'Brief length: ' + characters + ' characters. It ' + (long ? 'begins:' : 'reads:'),
    consentKeep: 'Keep project saved',
    consentSend: (provider) => 'Send to ' + provider,
    openRouterNotice: 'OpenRouter may forward your brief to an underlying model provider.',
    deleteTitle: 'Delete project',
    deleteMessage: (name) => 'Delete "' + name + '"?',
    deleteDetail: (html, path, study, draft) => (draft ? 'A change is waiting for you to keep or discard it, and it will be deleted too. ' : '') + 'This removes the saved brief' + (html ? ' and its generated page' : '') + ' from ' + path + (study ? ', and its website study folder' : '') + '. It cannot be undone. Files you exported are not affected.',
    deleteKeep: 'Keep project',
    deleteConfirm: 'Delete project',
    filterText: 'Text', filterHtml: 'HTML', filterJson: 'JSON', filterImages: 'Images', filterGameFiles: 'Pictures, sounds, 3D models and fonts', filterGameFilesRust: 'Pictures, sounds and fonts',
    previewTitle: 'TwinStudio project preview',
    refineTitle: 'Cloud refinement consent',
    refineMessage: (provider, rounds) => 'Refine this project with ' + provider + ' for up to ' + rounds + ' round' + (rounds === 1 ? '' : 's') + '?',
    refineEach: (brief, html, limit, shots) => 'Each round sends the project brief (' + brief + ' characters), the current page HTML (' + html + ' characters now, at most ' + limit + '), the list of differences found by the comparison (up to 12 lines) and '
      + (shots ? shots + ' screenshots: the original and your build at 1440 px.' : 'no screenshots.'),
    refineStudy: (characters, css) => 'It also sends the website study digest (' + characters + ' characters' + (css ? ', with a Full CSS excerpt' : '') + ').',
    refineCharges: 'API charges may apply to every round. Refining stops early at your likeness goal. Attached image files are not sent.',
    refineKeep: 'Do not refine',
    refinePictures: 'Each round compares the page with your own pictures on this PC; the pictures themselves are not sent.',
    homeTitle: 'Home-network AI',
    homeMessage: (name, host) => 'Send this project to ' + name + ' at ' + host + ' over your home network?',
    homeDetail: 'The address starts with http://, so the brief and the page travel unencrypted over your home network, and other devices on that network could read them. Nothing goes to the internet. TwinStudio asks this once for this AI.',
    homeKeep: 'Do not send',
    homeSend: 'Send over home network',
    deepTitle: 'Full studies',
    deepMessage: 'Start new website studies in Full mode?',
    deepDetail: 'Full reads the original site’s own HTML, style sheets and the requests its page makes, not only what a visitor sees. Use it for your own site, or for one you are allowed to study. Each study can still be switched back to Skimmed. TwinStudio asks this once.',
    deepKeep: 'Keep Skimmed',
    deepUse: 'Use Full',
    engineTitle: 'Download a tool',
    engineMessage: (name, version) => 'Download ' + name + ' ' + version + '?',
    engineDetail: (file, mb, host, folder) => 'File: ' + file + '\nSize: ' + mb + ' MB\nFrom: ' + host + ' (the official GitHub release)\nTo: ' + folder
      + '\n\nTwinStudio checks the file against the SHA-256 checksum the release publishes, unpacks it there and deletes the download. It does not run the tool.',
    engineKeep: 'Do not download',
    engineDownload: 'Download',
    changeTitle: 'Cloud change consent',
    changeMessage: (provider) => 'Send this change request to ' + provider + '?',
    askTitle: 'Cloud question consent',
    askMessage: (provider) => 'Send this question to ' + provider + '?',
    changeSends: (request, html, limit) => 'TwinStudio sends your request (' + request + ' characters), the current page HTML (' + html + ' characters, at most ' + limit + ') and the project brief.',
    changeStudy: (characters) => 'It also sends a short website study digest (' + characters + ' characters).',
    changeCharges: 'API charges may apply. Attached image files and screenshots are not sent. Your request reads:',
    changeKeep: 'Do not send',
    // Settings → Safety
    consentAlways: 'Always for this project',
    consentAlwaysNote: (provider) => 'Always for this project sends this project’s later requests to ' + provider + ' without asking. Take it back on the project page or in Settings → Safety.',
    consentQuestions: 'Before building, TwinStudio first sends the same brief in one short request asking whether anything important is unclear. If the builder has questions, the build waits for your answers and then continues without asking you again.',
    revokeTitle: 'Take back cloud approvals',
    revokeMessage: (count) => 'Ask again before sending to a cloud AI? Projects with Always for this project: ' + count + '.',
    revokeDetail: 'These projects will ask before every cloud request again. Nothing else changes.',
    revokeKeep: 'Keep approvals',
    revokeConfirm: 'Take all back',
    // Settings → Plugins: starting a plugin by command runs a program on this PC
    pluginTitle: 'Start a plugin',
    pluginMessage: (name) => 'Start the plugin "' + name + '"? This runs a program on this PC.',
    pluginDetail: (line, folder) => 'Command line:\n' + line + (folder ? '\n\nWorking folder:\n' + folder : '')
      + '\n\nIt runs with your Windows account, so it can read and change what you can. TwinStudio gives it only a minimal environment and asks you before each tool call. Start it only if you trust this program. TwinStudio asks again if the command changes.',
    pluginKeep: 'Do not start',
    pluginStart: 'Start plugin',
    // Coding agents: asked before every run of an agent that sends the project to a cloud (no Always)
    agentTitle: 'Coding agent consent',
    agentMessage: (kind, name) => (kind === 'build' ? 'Let ' + name + ' build this project with a cloud AI?'
      : kind === 'ask' ? 'Send this question and the project’s files to ' + name + '?' : 'Send this change request and the project’s files to ' + name + '?'),
    agentDestination: (destination, model) => 'Destination: ' + destination + ' · Model: ' + model,
    agentClaudeDestination: 'Anthropic, through your Claude Code sign-in (your Claude plan or API key)',
    agentUnknownDestination: 'the model’s provider',
    agentDefaultModel: 'the agent’s default',
    agentSends: (kind) => (kind === 'build' ? 'The agent writes the project into a new work folder, and sends your brief and the files in that folder to its AI as it works.'
      : kind === 'ask' ? 'The agent reads a copy of the version in use, and sends the project’s files and your question to its AI. No file is changed.'
        : 'The agent works on a copy of the version in use, and sends the project’s files in that work folder and your request to its AI as it works. Nothing changes until you press Keep.'),
    agentCharges: 'Your plan’s limits or API charges may apply. The agent may read and write files only in the work folder; it may not run commands, use the web or MCP servers.',
    agentEveryTime: 'TwinStudio asks before every run of a coding agent that uses the cloud. There is no Always for this project for agents.',
    // A Godot game: the check with Godot may send Godot's errors back to the agent (godot.mjs).
    agentRust: 'This is a Rust game. Afterwards TwinStudio builds and runs it in its safety box on this PC to check it, and may send the error messages back to the agent up to 3 times as part of this run.',
    agentUnreal: 'This is an Unreal Engine game. Afterwards TwinStudio builds and runs it in its safety box on this PC to check it, and may send the error messages back to the agent up to 3 times as part of this run.',
    agentUnity: 'This is a Unity game. Afterwards TwinStudio compiles and runs it in its safety box on this PC to check it, and may send the error messages back to the agent up to 3 times as part of this run.',
    unrealKeyTitle: 'Unreal Engine',
    unrealKeyMessage: 'Let TwinStudio’s safety box read Unreal’s machine ID?',
    unrealKeyDetail: 'Unreal reads a machine ID from your registry (HKEY_CURRENT_USER\\Software\\Epic Games\\Unreal Engine\\Identifiers) every time it starts, and stops when it cannot. TwinStudio gives its safety box permission to read that one key, nothing else and no writing. If Unreal has not made the key yet, TwinStudio creates it with a random machine ID. You can take the permission back by deleting the key.',
    unrealKeyAllow: 'Allow',
    rustKitTitle: 'Rust game kit',
    rustKitMessage: 'Download the Rust game kit?',
    rustKitDetail: (n) => 'Cargo downloads ' + n + ' packages (about 150 MB) from crates.io: macroquad and the packages it needs, exactly the versions in TwinStudio’s Cargo.lock, each checked against its SHA-256. Nothing is built or run while downloading. They are kept in TwinStudio’s engines folder.',
    rustKitCancel: 'Cancel',
    rustKitDownload: 'Download',
    agentGodot: 'This is a Godot game. Afterwards TwinStudio runs Godot on this PC to check it, and may send Godot’s error messages back to the agent up to 3 times as part of this run.',
  },
  ar: {
    consentTitle: 'الموافقة على البناء السحابي',
    consentMessage: (provider) => 'هل تريد إرسال وصف المشروع إلى ' + provider + '؟',
    consentDestination: (host, model) => 'الوجهة: ' + host + ' · النموذج: ' + model,
    consentCharges: (study) => 'قد تُطبَّق رسوم على استخدام الواجهة البرمجية. يرسل TwinStudio وصف المشروع وتعليمات البناء المعتادة.' + study + ' لا تُرسَل ملفات الصور المرفقة.',
    consentStudy: (characters, css, shots) => ' ويتضمن ملخص دراسة الموقع (' + characters + ' حرفًا' + (css ? '، مع مقتطف CSS من الوضع العميق' : '') + ')'
      + (shots ? ' و' + shots + ' من لقطات الشاشة من تلك الدراسة' : '') + '.',
    consentLength: (characters, long) => 'طول الوصف: ' + characters + ' حرفًا. ' + (long ? 'بدايته:' : 'نصه:'),
    consentKeep: 'إبقاء المشروع محفوظًا',
    consentSend: (provider) => 'إرسال إلى ' + provider,
    openRouterNotice: 'قد يحوّل OpenRouter وصفك إلى مزوّد النموذج الذي يعمل خلفه.',
    deleteTitle: 'حذف المشروع',
    deleteMessage: (name) => 'هل تريد حذف "' + name + '"؟',
    deleteDetail: (html, path, study, draft) => (draft ? 'هناك تعديل ينتظر أن تحتفظ به أو تتجاهله، وسيُحذف هو أيضًا. ' : '') + 'سيُحذف الوصف المحفوظ' + (html ? ' وصفحته المُنشأة' : '') + ' من ' + path + (study ? '، ومجلد دراسة الموقع الخاص به' : '') + '. لا يمكن التراجع عن ذلك. لن تتأثر الملفات التي صدّرتها.',
    deleteKeep: 'إبقاء المشروع',
    deleteConfirm: 'حذف المشروع',
    filterText: 'نص', filterHtml: 'HTML', filterJson: 'JSON', filterImages: 'صور', filterGameFiles: 'صور وأصوات ونماذج ثلاثية الأبعاد وخطوط', filterGameFilesRust: 'صور وأصوات وخطوط',
    previewTitle: 'معاينة مشروع TwinStudio',
    refineTitle: 'الموافقة على التحسين السحابي',
    refineMessage: (provider, rounds) => 'هل تريد تحسين هذا المشروع باستخدام ' + provider + '؟ الحد الأقصى للجولات: ' + rounds + '.',
    refineEach: (brief, html, limit, shots) => 'تُرسِل كل جولة وصف المشروع (' + brief + ' حرفًا)، وشيفرة HTML للصفحة الحالية (' + html + ' حرفًا الآن، و' + limit + ' كحد أقصى)، وقائمة الفروق التي وجدتها المقارنة (حتى 12 سطرًا) '
      + (shots ? 'و' + shots + ' من لقطات الشاشة: الأصل ونسختك بعرض 1440 بكسل.' : 'من دون لقطات شاشة.'),
    refineStudy: (characters, css) => 'وتُرسِل أيضًا ملخص دراسة الموقع (' + characters + ' حرفًا' + (css ? '، مع مقتطف CSS من الوضع العميق' : '') + ').',
    refineCharges: 'قد تُطبَّق رسوم على استخدام الواجهة البرمجية في كل جولة. يتوقف التحسين مبكرًا عند بلوغ هدف التشابه. لا تُرسَل ملفات الصور المرفقة.',
    refineKeep: 'عدم التحسين',
    refinePictures: 'تقارن كل جولة الصفحة بصورك على هذا الجهاز، ولا تُرسَل الصور نفسها.',
    homeTitle: 'ذكاء اصطناعي على الشبكة المنزلية',
    homeMessage: (name, host) => 'هل تريد إرسال هذا المشروع إلى ' + name + ' على ' + host + ' عبر شبكتك المنزلية؟',
    homeDetail: 'يبدأ العنوان بـ http://، لذا ينتقل الوصف والصفحة عبر شبكتك المنزلية دون تشفير، ويمكن للأجهزة الأخرى على تلك الشبكة قراءتهما. لا يُرسَل شيء إلى الإنترنت. يسألك TwinStudio عن هذا مرة واحدة لهذا الذكاء الاصطناعي.',
    homeKeep: 'عدم الإرسال',
    homeSend: 'إرسال عبر الشبكة المنزلية',
    deepTitle: 'الدراسة العميقة',
    deepMessage: 'هل تريد أن تبدأ دراسات المواقع الجديدة بالوضع العميق؟',
    deepDetail: 'يقرأ الوضع العميق شيفرة HTML الخاصة بالموقع الأصلي وأوراق أنماطه والطلبات التي تجريها صفحته، لا ما يراه الزائر فقط. استخدمه لموقعك أنت، أو لموقع يُسمح لك بدراسته. يمكن إعادة أي دراسة إلى الغرفة النظيفة. يسألك TwinStudio عن هذا مرة واحدة.',
    deepKeep: 'إبقاء الغرفة النظيفة',
    deepUse: 'استخدام الوضع العميق',
    engineTitle: 'تنزيل أداة',
    engineMessage: (name, version) => 'هل تريد تنزيل ' + name + ' ' + version + '؟',
    engineDetail: (file, mb, host, folder) => 'الملف: ' + file + '\nالحجم: ' + mb + ' ميغابايت\nالمصدر: ' + host + ' (الإصدار الرسمي على GitHub)\nالوجهة: ' + folder
      + '\n\nيتحقق TwinStudio من الملف بمطابقته مع الـ SHA-256 checksum المنشور مع الإصدار، ثم يفك ضغطه هناك ويحذف الملف المنزَّل. ولا يشغّل الأداة.',
    engineKeep: 'عدم التنزيل',
    engineDownload: 'تنزيل',
    changeTitle: 'الموافقة على طلب تعديل سحابي',
    changeMessage: (provider) => 'هل تريد إرسال طلب التعديل هذا إلى ' + provider + '؟',
    askTitle: 'الموافقة على سؤال سحابي',
    askMessage: (provider) => 'هل تريد إرسال هذا السؤال إلى ' + provider + '؟',
    changeSends: (request, html, limit) => 'يرسل TwinStudio طلبك (' + request + ' حرفًا)، وشيفرة HTML للصفحة الحالية (' + html + ' حرفًا، و' + limit + ' كحد أقصى)، ووصف المشروع.',
    changeStudy: (characters) => 'ويرسل أيضًا ملخصًا قصيرًا لدراسة الموقع (' + characters + ' حرفًا).',
    changeCharges: 'قد تُطبَّق رسوم على استخدام الواجهة البرمجية. لا تُرسَل ملفات الصور المرفقة ولا لقطات الشاشة. نص طلبك:',
    changeKeep: 'عدم الإرسال',
    consentAlways: 'دائمًا لهذا المشروع',
    consentAlwaysNote: (provider) => 'يجعل خيار «دائمًا لهذا المشروع» طلبات هذا المشروع اللاحقة تُرسَل إلى ' + provider + ' دون سؤالك. يمكنك التراجع عنه من صفحة المشروع أو من الإعدادات ← الأمان.',
    consentQuestions: 'قبل البناء، يرسل TwinStudio الوصف نفسه في طلب قصير واحد يسأل فيه عمّا إذا كان شيء مهم غير واضح. إن كانت لدى أداة البناء أسئلة، ينتظر البناء إجاباتك ثم يكمل دون أن يسألك مرة أخرى.',
    revokeTitle: 'سحب موافقات الإرسال السحابي',
    revokeMessage: (count) => 'هل تريد أن يُطلب إذنك من جديد قبل الإرسال إلى ذكاء اصطناعي سحابي؟ عدد المشاريع التي اخترت لها «دائمًا لهذا المشروع»: ' + count + '.',
    revokeDetail: 'ستسألك هذه المشاريع من جديد قبل كل طلب سحابي. لن يتغير شيء آخر.',
    revokeKeep: 'إبقاء الموافقات',
    revokeConfirm: 'سحبها كلها',
    pluginTitle: 'تشغيل إضافة',
    pluginMessage: (name) => 'هل تريد تشغيل الإضافة "' + name + '"؟ سيشغّل هذا برنامجًا على هذا الجهاز.',
    pluginDetail: (line, folder) => 'سطر الأوامر (command):\n' + line + (folder ? '\n\nمجلد العمل:\n' + folder : '')
      + '\n\nيعمل البرنامج بحساب Windows الخاص بك، فيستطيع قراءة ما تستطيع قراءته وتغييره. لا يعطيه TwinStudio إلا بيئة تشغيل محدودة، ويسألك قبل كل استدعاء لأداة. لا تشغّله إلا إذا كنت تثق بهذا البرنامج. يسألك TwinStudio من جديد إذا تغيّر الأمر.',
    pluginKeep: 'عدم التشغيل',
    pluginStart: 'تشغيل الإضافة',
    agentTitle: 'الموافقة على وكيل البرمجة',
    agentMessage: (kind, name) => (kind === 'build' ? 'هل تسمح لـ ' + name + ' ببناء هذا المشروع باستخدام ذكاء اصطناعي سحابي؟'
      : kind === 'ask' ? 'هل تريد إرسال هذا السؤال وملفات المشروع إلى ' + name + '؟' : 'هل تريد إرسال طلب التعديل هذا وملفات المشروع إلى ' + name + '؟'),
    agentDestination: (destination, model) => 'الوجهة: ' + destination + ' · النموذج: ' + model,
    agentClaudeDestination: 'Anthropic، عبر تسجيل دخولك في Claude Code (اشتراك Claude أو مفتاح API)',
    agentUnknownDestination: 'مزوّد النموذج',
    agentDefaultModel: 'النموذج الافتراضي للوكيل',
    agentSends: (kind) => (kind === 'build' ? 'يكتب الوكيل المشروع في مجلد عمل جديد، ويرسل وصف مشروعك والملفات التي في ذلك المجلد إلى الذكاء الاصطناعي الذي يستخدمه أثناء العمل.'
      : kind === 'ask' ? 'يقرأ الوكيل نسخة من الإصدار المستخدم، ويرسل ملفات المشروع وسؤالك إلى الذكاء الاصطناعي الذي يستخدمه. لا يُغيَّر أي ملف.'
        : 'يعمل الوكيل على نسخة من الإصدار المستخدم، ويرسل ملفات المشروع التي في مجلد العمل هذا وطلبك إلى الذكاء الاصطناعي الذي يستخدمه أثناء العمل. لا يتغيّر شيء حتى تضغط «اعتماد».'),
    agentCharges: 'قد تنطبق حدود اشتراكك أو رسوم API. لا يُسمح للوكيل إلا بقراءة الملفات وكتابتها داخل مجلد العمل؛ ولا يُسمح له بتشغيل الأوامر ولا باستخدام الويب ولا خوادم MCP.',
    agentEveryTime: 'يسألك TwinStudio قبل كل تشغيل لوكيل برمجة يستخدم السحابة. لا يوجد خيار «دائمًا لهذا المشروع» للوكلاء.',
    agentRust: 'هذه لعبة Rust. بعد ذلك يبنيها TwinStudio ويشغّلها داخل صندوق الأمان على هذا الجهاز ليفحصها، وقد يرسل رسائل الأخطاء إلى الوكيل حتى 3 مرات ضمن هذا التشغيل.',
    agentUnreal: 'هذه لعبة Unreal Engine. بعد ذلك يبنيها TwinStudio ويشغّلها داخل صندوق الأمان على هذا الجهاز ليفحصها، وقد يرسل رسائل الأخطاء إلى الوكيل حتى 3 مرات ضمن هذا التشغيل.',
    agentUnity: 'هذه لعبة Unity. بعد ذلك يترجم TwinStudio شيفرتها ويشغّلها داخل صندوق الأمان على هذا الجهاز ليفحصها، وقد يرسل رسائل الأخطاء إلى الوكيل حتى 3 مرات ضمن هذا التشغيل.',
    unrealKeyTitle: 'Unreal Engine',
    unrealKeyMessage: 'هل تسمح لصندوق الأمان في TwinStudio بقراءة معرّف الجهاز الخاص بـ Unreal؟',
    unrealKeyDetail: 'يقرأ Unreal معرّفًا للجهاز من سجل Windows لديك (HKEY_CURRENT_USER\\Software\\Epic Games\\Unreal Engine\\Identifiers) في كل مرة يبدأ فيها، ويتوقف إذا لم يستطع. يمنح TwinStudio صندوق الأمان إذنًا بقراءة هذا المفتاح وحده، دون أي شيء آخر ودون كتابة. وإذا لم يكن Unreal قد أنشأ المفتاح بعد، ينشئه TwinStudio بمعرّف عشوائي. يمكنك سحب الإذن بحذف المفتاح.',
    unrealKeyAllow: 'السماح',
    rustKitTitle: 'عُدّة ألعاب Rust',
    rustKitMessage: 'هل تريد تنزيل عُدّة ألعاب Rust؟',
    rustKitDetail: (n) => 'ينزّل Cargo عدد ' + n + ' حزمة (نحو 150 ميغابايت) من crates.io: مكتبة macroquad والحزم التي تحتاجها، بالإصدارات المحددة في ملف Cargo.lock الخاص بـ TwinStudio تمامًا، ويتحقق من كل حزمة ببصمة SHA-256. لا يُبنى ولا يُشغَّل شيء منها أثناء التنزيل. تُحفظ في مجلد المحركات الخاص بـ TwinStudio.',
    rustKitCancel: 'إلغاء',
    rustKitDownload: 'تنزيل',
    agentGodot: 'هذه لعبة Godot. بعد ذلك يشغّل TwinStudio برنامج Godot على هذا الجهاز ليفحصها، وقد يرسل رسائل الأخطاء من Godot إلى الوكيل حتى 3 مرات ضمن هذا التشغيل.',
  },
};

export const dialogText = (language) => dialogs[language] ?? dialogs.en;
