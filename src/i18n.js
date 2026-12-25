export const T = {
  ar: {
    hints: 'التلميحات', hintsOn: '💡 مفعّلة', hintsOff: 'متوقفة', goal: 'أول من يصل إلى 1000 نقطة يربح',
    docTitle: 'Doodlio | ارسم، خمّن، واربح!', loading: 'Doodlio يتحمّل…',
    tagline: 'ارسم، خمّن، واربح مع صحابك',
    headline: 'ارسم، خمّن، واربح!', lead: 'تحدّى أصدقاءك في لعبة الرسم والتخمين أونلاين', onlineNow: 'متصلون الآن', connecting: 'جارٍ الاتصال…', mascotAlt: 'قط يحمل قلم رصاص', copyShort: 'نسخ',
    features: [['globe', 'العب في Doodlio', 'مع أصدقائك من أي جهاز'], ['bolt', 'جولات سريعة', 'رسم وتخمين مباشر'], ['trophy', 'نظام نقاط', 'الأسرع يتصدر'], ['users', 'حتى 12 لاعباً', 'غرفة خاصة برابط']],
    drawerTag: 'يرسم', gotIt: 'عرفها', waitingPlayer: 'بانتظار لاعب…', emptyChat: 'لا رسائل بعد', youAreDrawer: 'أنت الرسام، ارسم:', youGuess: 'خمّن الآن!', youGotIt: 'أحسنت! الكلمة هي:',
    secretHint: 'اختيارك سري، لن يراه الآخرون', getReady: 'استعد للتخمين', roundResults: 'نتائج الجولة', pts: 'نقطة',
    steps: [['أنشئ غرفة', 'اختر اسمك وصورتك ووقت الرسم'], ['ادعُ أصدقاءك', 'انسخ الرابط وأرسله لهم'], ['ارسم وخمّن', 'الأسرع في التخمين يجمع نقاطاً أكثر']], create: 'إنشاء غرفة', join: 'الانضمام إلى غرفة', joinBtn: 'ادخل', name: 'اسمك', avatar: 'اختر صورتك',
    code: 'رمز الغرفة', rounds: 'عدد الجولات', time: 'وقت الرسم (ثانية)', back: 'رجوع', lobby: 'غرفة الانتظار', copy: 'نسخ رابط الدعوة', copied: 'تم النسخ ✓',
    start: 'ابدأ اللعبة', need2: 'تحتاج لاعبين على الأقل', waitHost: 'في انتظار صاحب الغرفة…', players: 'اللاعبون', round: 'الجولة', choose: 'اختر ما سترسمه',
    choosing: 'يختار الآن…', yourWord: 'ارسم', isDrawing: 'يرسم الآن', type: 'اكتب تخمينك…', send: 'إرسال', chat: 'المحادثة', youDraw: 'أنت ترسم، المحادثة مغلقة',
    theWord: 'الكلمة كانت', time_: 'انتهى الوقت!', allGuessed: 'الكل عرفها!', drawerLeft: 'الرسام غادر', nobody: 'لم يربح أحد نقاطاً',
    final: 'النتائج النهائية', winner: 'الفائز', again: 'العب مرة أخرى', toLobby: 'العودة للانتظار', leave: 'خروج', reconnecting: 'انقطع الاتصال بـ Doodlio، جارٍ إعادة المحاولة…',
    pen: 'قلم', eraser: 'ممحاة', undo: 'تراجع', redo: 'إعادة', clear: 'مسح', bg: 'الخلفية', host: 'المضيف', leaderboard: 'الترتيب', size: 'الحجم',
    joined: n => `${n} دخل الغرفة`, left: n => `${n} غادر`, guessed: (n, p) => `${n} خمّن الكلمة! +${p}`, tooClose: 'رسالتك تحتوي على الإجابة، لم تُرسل', drawerMuted: 'لا يمكنك الكتابة وأنت ترسم', slow: 'مهلاً، أنت ترسل بسرعة',
    errors: { noRoom: 'الغرفة غير موجودة', full: 'الغرفة ممتلئة', name: 'اكتب اسمك', busy: 'Doodlio لا يستجيب، حاول مرة أخرى' }
  },
  en: {
    hints: 'Hints', hintsOn: '💡 On', hintsOff: 'Off', goal: 'First to 1000 points wins',
    docTitle: 'Doodlio | Draw, guess and win!', loading: 'Doodlio is loading…',
    tagline: 'Draw, guess and win with your friends',
    headline: 'Draw, guess and win!', lead: 'Challenge your friends in an online drawing and guessing game', onlineNow: 'online now', connecting: 'Connecting…', mascotAlt: 'A cat holding a pencil', copyShort: 'Copy',
    features: [['globe', 'Play Doodlio', 'With friends on any device'], ['bolt', 'Quick rounds', 'Live drawing and guessing'], ['trophy', 'Scoring', 'The fastest leads'], ['users', 'Up to 12 players', 'Private room by link']],
    drawerTag: 'drawing', gotIt: 'got it', waitingPlayer: 'Waiting for a player…', emptyChat: 'No messages yet', youAreDrawer: "You're the artist, draw:", youGuess: 'Guess now!', youGotIt: 'Nice! The word is:',
    secretHint: "Your pick is secret", getReady: 'Get ready to guess', roundResults: 'Round results', pts: 'points',
    steps: [['Create a room', 'Pick your name, avatar and draw time'], ['Invite friends', 'Copy the link and send it'], ['Draw and guess', 'Faster guesses score more']], create: 'Create room', join: 'Join a room', joinBtn: 'Join', name: 'Your name', avatar: 'Pick an avatar',
    code: 'Room code', rounds: 'Rounds', time: 'Draw time (seconds)', back: 'Back', lobby: 'Lobby', copy: 'Copy invite link', copied: 'Copied ✓',
    start: 'Start game', need2: 'At least 2 players needed', waitHost: 'Waiting for the host…', players: 'Players', round: 'Round', choose: 'Pick what to draw',
    choosing: 'is choosing…', yourWord: 'Draw', isDrawing: 'is drawing', type: 'Type your guess…', send: 'Send', chat: 'Chat', youDraw: 'You are drawing, chat is off',
    theWord: 'The word was', time_: "Time's up!", allGuessed: 'Everyone got it!', drawerLeft: 'The drawer left', nobody: 'No points this turn',
    final: 'Final results', winner: 'Winner', again: 'Play again', toLobby: 'Back to lobby', leave: 'Leave', reconnecting: 'Lost connection to Doodlio, reconnecting…',
    pen: 'Pen', eraser: 'Eraser', undo: 'Undo', redo: 'Redo', clear: 'Clear', bg: 'Background', host: 'Host', leaderboard: 'Leaderboard', size: 'Size',
    joined: n => `${n} joined`, left: n => `${n} left`, guessed: (n, p) => `${n} guessed it! +${p}`, tooClose: 'Your message contains the answer, not sent', drawerMuted: "You can't chat while drawing", slow: 'Slow down',
    errors: { noRoom: 'Room not found', full: 'Room is full', name: 'Enter your name', busy: 'Doodlio is not responding, try again' }
  }
};
