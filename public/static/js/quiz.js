(() => {
  const englishQuestions = [
    ['In “The Twelve Days of Christmas,” what is given on the fifth day?', ['Five calling birds', 'Five golden rings', 'Five geese a-laying', 'Five swans a-swimming'], 'Five golden rings! The song’s gifts grow more and more spectacular as the days go by.'],
    ['Which country is credited with starting the tradition of putting up a Christmas tree?', ['England', 'Germany', 'Norway', 'United States'], 'Germany is widely credited with popularising the decorated Christmas tree tradition.'],
    ['What popular Christmas drink is also known as “milk punch”?', ['Wassail', 'Hot buttered rum', 'Eggnog', 'Mulled wine'], 'Eggnog is the creamy festive favourite also known as milk punch.'],
    ['In Home Alone, where are the McCallisters going when they leave Kevin behind?', ['London', 'Rome', 'Paris', 'Madrid'], 'They are flying to Paris — and Kevin wakes up to a very quiet house.'],
    ['What colour are mistletoe berries? (A little Christmas trick question!)', ['Red', 'White', 'Purple', 'Green'], 'Mistletoe berries are white. Holly berries are the familiar bright red ones.'],
    ['How many ghosts appear in Charles Dickens’ A Christmas Carol?', ['Three', 'Four', 'Five', 'Six'], 'Four: Jacob Marley, then the Spirits of Christmas Past, Present and Yet to Come.'],
    ['Which of Santa’s reindeer is named after another animal?', ['Vixen', 'Comet', 'Blitzen', 'Prancer'], 'Vixen is also a name for a female fox.'],
    ['What was the first song broadcast from space, on 16 December 1965?', ['“Silent Night”', '“Jingle Bells”', '“White Christmas”', '“Joy to the World”'], '“Jingle Bells” was played by astronauts aboard Gemini 6 — a first little Christmas from space.'],
    ['In which modern-day country was Saint Nicholas born?', ['Greece', 'Italy', 'Turkey', 'Israel'], 'Saint Nicholas was born in Patara, in the region of ancient Lycia, in modern-day Turkey.'],
    ['What do many people in Japan traditionally eat for Christmas dinner?', ['Domino’s Pizza', 'McDonald’s', 'KFC', 'Subway'], 'A famous 1974 campaign helped make KFC a much-loved Christmas meal tradition in Japan.'],
    ['Which U.S. state first declared Christmas an official holiday in 1836?', ['New York', 'Massachusetts', 'Alabama', 'Pennsylvania'], 'Alabama was the first U.S. state to recognise Christmas as an official holiday.'],
    ['In “Winter Wonderland,” what do the singers call the snowman they build?', ['Frosty', 'Parson Brown', 'Jack Frost', 'Uncle Sam'], 'They pretend the snowman is Parson Brown, who can marry them while they’re in town.'],
    ['What did the other reindeer not let Rudolph do because of his shiny red nose?', ['Pull the sleigh', 'Eat with them', 'Join in any reindeer games', 'Fly at night'], 'They wouldn’t let Rudolph join in their reindeer games — until his bright nose helped guide the sleigh.'],
    ['Which song is recognised as the best-selling Christmas single of all time?', ['“All I Want for Christmas Is You”', '“Last Christmas”', '“White Christmas”', '“Do They Know It’s Christmas?”'], 'Bing Crosby’s “White Christmas” holds the record, with tens of millions of copies sold.'],
    ['Which country gifts a Christmas tree to London each year as thanks for support during World War II?', ['Sweden', 'Denmark', 'Norway', 'Finland'], 'Norway’s tree stands in Trafalgar Square as a symbol of friendship and gratitude.'],
  ].map(([q, choices, fact], index) => ({ q, choices, fact, round: Math.floor(index / 5) }));

  const tamilQuestions = [
    ['“The Twelve Days of Christmas” பாடலில், ஐந்தாம் நாளில் என்ன பரிசாகக் கொடுக்கப்படுகிறது?', ['ஐந்து பாடும் பறவைகள்', 'ஐந்து தங்க மோதிரங்கள்', 'ஐந்து வாத்துகள்', 'ஐந்து அன்னங்கள்'], 'சரியான பதில்: ஐந்து தங்க மோதிரங்கள்! பாடலில் ஒவ்வொரு நாளும் பரிசுகள் அதிகரித்துக் கொண்டே செல்கின்றன.'],
    ['கிறிஸ்துமஸ் மரத்தை அலங்கரிக்கும் வழக்கத்தைத் தொடங்கிய நாடாக எது கருதப்படுகிறது?', ['இங்கிலாந்து', 'ஜெர்மனி', 'நார்வே', 'அமெரிக்கா'], 'அலங்கரிக்கப்பட்ட கிறிஸ்துமஸ் மர வழக்கத்தைப் பிரபலப்படுத்திய நாடாக ஜெர்மனி கருதப்படுகிறது.'],
    ['“Milk punch” என்றும் அழைக்கப்படும் பிரபலமான கிறிஸ்துமஸ் பானம் எது?', ['வாசெயில்', 'சூடான வெண்ணெய் ரம்', 'எக்நாக்', 'மசாலா வைன்'], 'எக்நாக் ஒரு கிரீமியான பண்டிகைப் பானம்; இது milk punch என்றும் அழைக்கப்படுகிறது.'],
    ['Home Alone திரைப்படத்தில், கெவினை விட்டுவிட்டு மெக்காலிஸ்டர் குடும்பம் எந்த நகரத்திற்குச் செல்கிறது?', ['லண்டன்', 'ரோம்', 'பாரிஸ்', 'மாட்ரிட்'], 'அவர்கள் பாரிஸுக்குப் பறக்கிறார்கள் — கெவின் மட்டும் அமைதியான வீட்டில் விழித்தெழுகிறான்!'],
    ['மிஸ்டில்டோ செடியின் பழங்கள் என்ன நிறம்? (இது ஒரு சிறிய தந்திரக் கேள்வி!)', ['சிவப்பு', 'வெள்ளை', 'ஊதா', 'பச்சை'], 'மிஸ்டில்டோ பழங்கள் வெள்ளை. ஹாலி செடியில்தான் பொதுவாக சிவப்பு பழங்கள் இருக்கும்.'],
    ['சார்ல்ஸ் டிக்கன்ஸின் A Christmas Carol கதையில் எத்தனை ஆவிகள் வருகின்றன?', ['மூன்று', 'நான்கு', 'ஐந்து', 'ஆறு'], 'நான்கு: ஜேக்கப் மார்லி, பின்னர் கடந்தகாலம், நிகழ்காலம், எதிர்காலக் கிறிஸ்துமஸின் ஆவிகள்.'],
    ['சாண்டாவின் கலைமான்களில், வேறொரு விலங்கின் பெயரைக் கொண்டது எது?', ['விக்சன்', 'காமெட்', 'பிளிட்சன்', 'பிரான்சர்'], 'Vixen என்பது பெண் நரியைக் குறிக்கும் பெயரும் ஆகும்.'],
    ['1965 டிசம்பர் 16 அன்று விண்வெளியில் ஒலிபரப்பப்பட்ட முதல் பாடல் எது?', ['“Silent Night”', '“Jingle Bells”', '“White Christmas”', '“Joy to the World”'], 'ஜெமினி 6 விண்வெளி வீரர்கள் “Jingle Bells” பாடலை வாசித்தனர் — விண்வெளியில் ஒரு சிறிய கிறிஸ்துமஸ் தருணம்!'],
    ['புனித நிக்கோலஸ் பிறந்த இடம் இன்று எந்த நாட்டில் உள்ளது?', ['கிரீஸ்', 'இத்தாலி', 'துருக்கி', 'இஸ்ரேல்'], 'புனித நிக்கோலஸ் பண்டைய லீசியாவின் படாராவில் பிறந்தார்; அந்த இடம் இன்றைய துருக்கியில் உள்ளது.'],
    ['ஜப்பானில் 1974-ஆம் ஆண்டின் பிரபல விளம்பரத்திற்குப் பிறகு, கிறிஸ்துமஸ் விருந்தில் பலர் பாரம்பரியமாக உண்பது எது?', ['டொமினோஸ் பீட்சா', 'மெக்டொனால்ட்ஸ்', 'KFC', 'சப்வே'], '1974-ஆம் ஆண்டின் பிரபல விளம்பரம் ஜப்பானில் KFC-ஐ கிறிஸ்துமஸ் உணவுப் பழக்கமாகப் பிரபலப்படுத்தியது.'],
    ['1836-ஆம் ஆண்டில் கிறிஸ்துமஸை அதிகாரப்பூர்வ விடுமுறையாக முதலில் அறிவித்த அமெரிக்க மாநிலம் எது?', ['நியூயார்க்', 'மாசசூசெட்ஸ்', 'அலபாமா', 'பென்சில்வேனியா'], 'கிறிஸ்துமஸை அதிகாரப்பூர்வ விடுமுறையாக முதலில் அங்கீகரித்த அமெரிக்க மாநிலம் அலபாமா.'],
    ['“Winter Wonderland” பாடலில், அவர்கள் உருவாக்கும் பனிமனிதனுக்கு என்ன பெயர் சொல்கிறார்கள்?', ['ஃப்ராஸ்டி', 'பார்சன் பிரவுன்', 'ஜாக் ஃப்ராஸ்ட்', 'அங்கிள் சாம்'], 'அந்தப் பாடலில் பனிமனிதனை பார்சன் பிரவுன் என்று கற்பனை செய்கிறார்கள்.'],
    ['சிவப்பு மூக்கு காரணமாக மற்ற கலைமான்கள் ரூடால்ஃபை எதைச் செய்ய விடவில்லை?', ['பனிச்சறுக்கு வண்டியை இழுக்க', 'அவர்களுடன் உணவருந்த', 'கலைமான் விளையாட்டுகளில் சேர', 'இரவில் பறக்க'], 'அவர்கள் ரூடால்ஃபை விளையாட்டுகளில் சேர விடவில்லை; பின்னர் அவனது ஒளிரும் மூக்கு வழிகாட்டியது.'],
    ['எல்லாக் காலத்திலும் அதிகம் விற்பனையான கிறிஸ்துமஸ் தனிப்பாடலாகக் கருதப்படுவது எது?', ['“All I Want for Christmas Is You”', '“Last Christmas”', '“White Christmas”', '“Do They Know It’s Christmas?”'], 'பிங் கிராஸ்பியின் “White Christmas” பல கோடி பிரதிகள் விற்று சாதனை படைத்தது.'],
    ['இரண்டாம் உலகப் போரின்போது பிரிட்டனுக்கு அளித்த ஆதரவுக்கு நன்றியாக, லண்டனுக்கு ஆண்டுதோறும் கிறிஸ்துமஸ் மரம் வழங்கும் நாடு எது?', ['ஸ்வீடன்', 'டென்மார்க்', 'நார்வே', 'பின்லாந்து'], 'நார்வே வழங்கும் மரம் டிரஃபல்கர் சதுக்கத்தில் நட்புக்கும் நன்றிக்கும் அடையாளமாக நிற்கிறது.'],
  ].map(([q, choices, fact], index) => ({ q, choices, fact, round: Math.floor(index / 5) }));

  const rounds = [
    { en: { name: 'WARM-UP', subtitle: 'A few merry ones to get us glowing.', difficulty: 'EASY' }, ta: { name: 'தொடக்கச் சுற்று', subtitle: 'மகிழ்ச்சியுடன் தொடங்கும் சில எளிய கேள்விகள்.', difficulty: 'எளிது' }, points: 1 },
    { en: { name: 'STEPPING IT UP', subtitle: 'You’re in the Christmas spirit — ready for the next set?', difficulty: 'MEDIUM' }, ta: { name: 'அடுத்த நிலை', subtitle: 'கிறிஸ்துமஸ் உற்சாகம் வந்துவிட்டது — அடுத்த சுற்றுக்குத் தயாரா?', difficulty: 'நடுத்தரம்' }, points: 2 },
    { en: { name: 'THE TIE-BREAKERS', subtitle: 'The final five: take a breath and give them your best.', difficulty: 'HARD' }, ta: { name: 'சவாலான இறுதிச் சுற்று', subtitle: 'இறுதி ஐந்து கேள்விகள் — நிதானமாகச் சிந்தித்து முயலுங்கள்.', difficulty: 'கடினம்' }, points: 3 },
  ];
  const stories = [
    { en: { eyebrow: 'A NATIVITY MOMENT', title: 'A quiet night, a lasting light', text: 'Mary and Joseph welcomed the infant Jesus in Bethlehem. The Nativity story reminds us that a moment of hope can begin in the simplest of places. Take a breath, enjoy the glow, and get ready for the next round.', alt: 'The infant Jesus resting in a manger' }, ta: { eyebrow: 'இயேசு பிறப்பின் தருணம்', title: 'அமைதியான இரவு; என்றும் நிலைக்கும் ஒளி', text: 'பெத்லகேமில் மரியாளும் யோசேப்பும் குழந்தை இயேசுவை வரவேற்றனர். எளிமையான இடத்தில்கூட நம்பிக்கையின் ஒளி பிறக்கலாம் என்பதை இயேசு பிறப்பின் கதை நினைவூட்டுகிறது. சிறிது ஓய்வெடுத்து அடுத்த சுற்றுக்குத் தயாராகுங்கள்.', alt: 'முன்னணையில் உறங்கும் குழந்தை இயேசு' }, photo: '/static/images/crib/characters/infant-jesus.png' },
    { en: { eyebrow: 'FOLLOW THE STAR', title: 'A journey guided by wonder', text: 'The wise men followed a star and brought gifts for the newborn child. Every journey is made brighter by curiosity — and you’re already halfway through yours. Your final round is waiting whenever you are.', alt: 'A wise king bringing a golden gift' }, ta: { eyebrow: 'நட்சத்திரத்தைப் பின்தொடருங்கள்', title: 'வியப்பால் வழிநடத்தப்பட்ட பயணம்', text: 'ஞானிகள் ஒரு நட்சத்திரத்தைப் பின்தொடர்ந்து புதிதாகப் பிறந்த குழந்தைக்குப் பரிசுகளைக் கொண்டு வந்தனர். ஆர்வம் ஒவ்வொரு பயணத்தையும் ஒளிரச் செய்கிறது. நீங்கள் பாதி வழியைக் கடந்துவிட்டீர்கள்; இறுதிச் சுற்று உங்களுக்காகக் காத்திருக்கிறது.', alt: 'பொன் பரிசு கொண்டுவந்த ஞானி அரசர்' }, photo: '/static/images/crib/characters/magi-gold.png' },
  ];
  const copy = {
    en: {
      dashboard: 'Dashboard', welcomeKicker: '✦ A LITTLE CHRISTMAS ADVENTURE ✦', title: 'The <em>Christmas</em><br>Wonder Quiz',
      lead: 'Gather a little Christmas knowledge, follow the Nativity story, and see how many merry moments you can collect.', rounds: '🎄 3 playful rounds', timer: '⏱ 45 seconds each', stars: '✨ Up to 30 stars', language: 'Choose your language', start: 'Begin the adventure',
      integrity: 'Focus changes are counted as warnings. Screenshots and external AI tools cannot be reliably detected by a website; please play fairly.', time: 'Time to answer', seconds: 'sec', gameNote: 'Take your best guess — the fun fact comes with every answer.',
      question: 'Question', of: 'of', star: 'star', starsPlural: 'stars', correct: 'Lovely answer —', wrong: 'Not quite, and that’s okay. The answer is', timeout: 'Time’s up — no worries! The answer is',
      continue: 'Continue', storyContinue: 'Continue the journey', resultKicker: 'YOUR CHRISTMAS ADVENTURE', resultTitle: 'Merry memories made!', outOf: ' / 30 stars', reviewTitle: 'Little lessons to take with you', reviewLead: 'Here are the answers to revisit — every new fact is a win.', replay: 'Play again', dashboardBack: 'Back to dashboard',
      encouragementHigh: 'You’re a Christmas star — what a wonderful run through the rounds!', encouragementMid: 'You brought lovely Christmas cheer to every round. Well played!', encouragementLow: 'Thanks for joining the adventure. Every new fact is a little treasure — keep learning at your own pace!',
      warning: count => `Focus warning ${count} of 5. Please keep the quiz tab open; more than five focus changes will disqualify this attempt.`, disqualified: 'This attempt has been disqualified after more than five focus changes. Your result is saved for review. Please take a little break; you can keep learning and try another time.',
      blocked: 'This account already has a disqualified quiz attempt and cannot start another attempt.', startError: 'The quiz could not connect to score storage. Please try again in a moment.',
      saved: 'Your score and answer review were saved securely.', saveError: 'Your score is on screen, but Supabase could not save it: ', saving: 'Saving your result…',
      roundComplete: (n, c, s) => `Round ${n} complete · ${c} of 5 right · ${s} ${s === 1 ? 'star' : 'stars'}`,
      roundScore: (n, name, score, max) => `Round ${n} · ${name}: ${score} / ${max} stars`,
      reviewItem: (n, selected, correct) => `Question ${n} · Your answer: ${selected} · Correct answer: ${correct}`,
      noMistakes: 'Every answer was right — wonderful work!', disqualifiedTitle: 'A pause in this adventure', resultTitleDisqualified: 'A pause in this adventure', reviewDisqualified: 'Use these answers as gentle learning notes. You can keep growing your knowledge.',
      copyBlocked: 'For fairness, copying questions is disabled while the quiz is active.', warningError: 'Could not save the focus warning. Stay on this page and keep the connection open.',
    },
    ta: {
      dashboard: 'முகப்புப் பலகை', welcomeKicker: '✦ ஒரு சிறிய கிறிஸ்துமஸ் சாகசம் ✦', title: '<em>கிறிஸ்துமஸ்</em><br>அறிவுத் திருவிழா',
      lead: 'கிறிஸ்துமஸ் அறிவை மகிழ்ச்சியுடன் சோதியுங்கள்; இயேசு பிறப்பின் கதையை நினைவுகூர்ந்து நட்சத்திரங்களைச் சேகரியுங்கள்.', rounds: '🎄 3 மகிழ்ச்சியான சுற்றுகள்', timer: '⏱ ஒவ்வொரு கேள்விக்கும் 45 வினாடிகள்', stars: '✨ அதிகபட்சம் 30 நட்சத்திரங்கள்', language: 'உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்', start: 'சாகசத்தைத் தொடங்குங்கள்',
      integrity: 'திரையை விட்டு வெளியேறுவது எச்சரிக்கையாகக் கணக்கிடப்படும். திரைப்பிடிப்பு அல்லது வெளிப்புற AI பயன்பாட்டை இணையதளம் நம்பகமாகக் கண்டறிய முடியாது; நேர்மையாக விளையாடுங்கள்.', time: 'பதிலளிக்க மீதமுள்ள நேரம்', seconds: 'நொடி', gameNote: 'உங்கள் சிறந்த பதிலைத் தேர்ந்தெடுங்கள் — ஒவ்வொரு பதிலுடனும் ஒரு சுவாரஸ்யத் தகவலும் வரும்.',
      question: 'கேள்வி', of: '/', star: 'நட்சத்திரம்', starsPlural: 'நட்சத்திரங்கள்', correct: 'அருமையான பதில் —', wrong: 'பரவாயில்லை; சரியான பதில்', timeout: 'நேரம் முடிந்தது; கவலை வேண்டாம்! சரியான பதில்',
      continue: 'தொடர்க', storyContinue: 'பயணத்தைத் தொடர்க', resultKicker: 'உங்கள் கிறிஸ்துமஸ் சாகசம்', resultTitle: 'மகிழ்ச்சியான நினைவுகள்!', outOf: ' / 30 நட்சத்திரங்கள்', reviewTitle: 'உங்களுடன் எடுத்துச் செல்லும் சிறு பாடங்கள்', reviewLead: 'மீண்டும் பார்க்க வேண்டிய பதில்கள் இங்கே — ஒவ்வொரு புதிய தகவலும் ஒரு வெற்றி.', replay: 'மீண்டும் விளையாடு', dashboardBack: 'முகப்புப் பலகைக்குச் செல்லுங்கள்',
      encouragementHigh: 'நீங்கள் கிறிஸ்துமஸ் நட்சத்திரம் — எல்லாச் சுற்றுகளிலும் அற்புதமாக விளையாடினீர்கள்!', encouragementMid: 'ஒவ்வொரு சுற்றிலும் மகிழ்ச்சியான கிறிஸ்துமஸ் உற்சாகத்தை கொண்டு வந்தீர்கள். நன்றாக விளையாடினீர்கள்!', encouragementLow: 'இந்தச் சாகசத்தில் இணைந்ததற்கு நன்றி. ஒவ்வொரு புதிய தகவலும் ஒரு பொக்கிஷம் — உங்கள் வேகத்தில் தொடர்ந்து கற்றுக்கொள்ளுங்கள்!',
      warning: count => `கவன எச்சரிக்கை ${count} / 5. வினாடி வினா பக்கத்திலேயே இருங்கள்; ஐந்துக்கும் மேற்பட்ட முறை வெளியேறினால் இந்த முயற்சி தகுதி நீக்கம் செய்யப்படும்.`, disqualified: 'ஐந்துக்கும் மேற்பட்ட முறை வினாடி வினா பக்கத்தை விட்டு வெளியேறியதால் இந்த முயற்சி தகுதி நீக்கம் செய்யப்பட்டது. உங்கள் முடிவு கற்றலுக்காகச் சேமிக்கப்பட்டுள்ளது. சிறிது ஓய்வெடுத்து, தொடர்ந்து கற்றுக்கொள்ளுங்கள்.',
      blocked: 'இந்தக் கணக்கில் தகுதி நீக்கம் செய்யப்பட்ட முயற்சி ஏற்கனவே உள்ளது; புதிய முயற்சியைத் தொடங்க முடியாது.', startError: 'மதிப்பெண் சேமிப்பகத்துடன் இணைக்க முடியவில்லை. சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.',
      saved: 'உங்கள் மதிப்பெண்ணும் பதில் மறுபார்வையும் பாதுகாப்பாகச் சேமிக்கப்பட்டன.', saveError: 'மதிப்பெண் திரையில் உள்ளது; ஆனால் Supabase சேமிக்கவில்லை: ', saving: 'முடிவைச் சேமிக்கிறது…',
      roundComplete: (n, c, s) => `சுற்று ${n} முடிந்தது · 5-இல் ${c} சரி · ${s} ${s === 1 ? 'நட்சத்திரம்' : 'நட்சத்திரங்கள்'}`,
      roundScore: (n, name, score, max) => `சுற்று ${n} · ${name}: ${score} / ${max} நட்சத்திரங்கள்`,
      reviewItem: (n, selected, correct) => `கேள்வி ${n} · உங்கள் பதில்: ${selected} · சரியான பதில்: ${correct}`,
      noMistakes: 'எல்லாப் பதில்களும் சரி — அருமை!', resultTitleDisqualified: 'இந்தச் சாகசத்தில் ஒரு சிறிய இடைவேளை', reviewDisqualified: 'இந்தப் பதில்களை மென்மையான கற்றல் குறிப்புகளாகப் பயன்படுத்துங்கள். தொடர்ந்து அறிவை வளர்த்துக்கொள்ளலாம்.',
      copyBlocked: 'நியாயத்திற்காக, வினாடி வினா நடக்கும்போது கேள்விகளை நகலெடுக்க முடியாது.', warningError: 'கவன எச்சரிக்கையைச் சேமிக்க முடியவில்லை. இந்தப் பக்கத்திலேயே இருந்து இணைய இணைப்பைத் தொடருங்கள்.',
    },
  };

  const $ = id => document.getElementById(id);
  const screens = { welcome: $('quizWelcome'), game: $('quizGame'), story: $('quizStory'), result: $('quizResult') };
  let language = localStorage.getItem('sathryx-quiz-language') === 'ta' ? 'ta' : 'en';
  let questionIndex = 0, totalScore = 0, roundScores = [0, 0, 0], roundCorrect = [0, 0, 0];
  let userAnswers = Array(15).fill(-1), answerDetails = [], secondsLeft = 45, timerId = null;
  let locked = false, quizActive = false, away = false, focusWarnings = 0, attemptId = null;

  const ui = () => copy[language];
  const questionBank = () => language === 'ta' ? tamilQuestions : englishQuestions;
  function showScreen(which) {
    Object.entries(screens).forEach(([key, node]) => { node.hidden = key !== which; });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function applyLanguage() {
    const text = ui();
    document.documentElement.lang = language === 'ta' ? 'ta' : 'en';
    $('quizDashboardLink').textContent = text.dashboard;
    $('quizWelcomeKicker').textContent = text.welcomeKicker;
    $('quizTitle').innerHTML = text.title;
    $('quizLead').textContent = text.lead;
    $('pillRounds').textContent = text.rounds;
    $('pillTimer').textContent = text.timer;
    $('pillStars').textContent = text.stars;
    $('languageLabel').textContent = text.language;
    $('quizStart').innerHTML = `${text.start} <span>↗</span>`;
    $('quizIntegrityNote').textContent = text.integrity;
    $('quizTimeLabel').textContent = text.time;
    $('quizSecondsLabel').textContent = text.seconds;
    $('quizGameNote').textContent = text.gameNote;
    $('quizContinue').innerHTML = `${text.continue} <span>→</span>`;
    $('storyContinue').innerHTML = `${text.storyContinue} <span>→</span>`;
    $('resultKicker').textContent = text.resultKicker;
    $('resultOutOf').textContent = text.outOf;
    $('quizReviewTitle').textContent = text.reviewTitle;
    $('quizReviewLead').textContent = text.reviewLead;
    $('quizReplay').innerHTML = `${text.replay} <span>↻</span>`;
    $('quizResultDashboard').textContent = text.dashboardBack;
    $('languageEnglish').setAttribute('aria-pressed', String(language === 'en'));
    $('languageTamil').setAttribute('aria-pressed', String(language === 'ta'));
  }
  function selectLanguage(next) {
    if (quizActive || !copy[next]) return;
    language = next;
    localStorage.setItem('sathryx-quiz-language', language);
    applyLanguage();
  }
  function stopTimer() { if (timerId) clearInterval(timerId); timerId = null; }
  function showWarning(message, disqualified = false) {
    const banner = $('quizIntegrityWarning');
    banner.textContent = message;
    banner.classList.toggle('is-disqualified', disqualified);
    banner.hidden = false;
  }
  async function postJSON(url, body) {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok || !data.ok) throw Object.assign(new Error(data.message || 'Request failed'), { status: response.status, data });
    return data;
  }

  async function startQuiz() {
    $('quizStart').disabled = true;
    $('quizStartStatus').textContent = '';
    try {
      const data = await postJSON('/api/quiz/start', {});
      attemptId = data.attempt_id;
      focusWarnings = data.warning_count || 0;
      questionIndex = Number.isInteger(data.next_question) ? data.next_question : 0;
      if (!attemptId) throw new Error(ui().startError);
      answerDetails = data.answers || [];
      userAnswers = Array(15).fill(-1);
      roundScores = [0, 0, 0]; roundCorrect = [0, 0, 0];
      answerDetails.forEach(answer => {
        const index = answer.question_number - 1;
        userAnswers[index] = answer.selected_choice_index == null ? -1 : answer.selected_choice_index;
        if (answer.is_correct) { const roundIndex = Math.floor(index / 5); roundScores[roundIndex] += rounds[roundIndex].points; roundCorrect[roundIndex] += 1; }
      });
      totalScore = data.score || 0;
    } catch (error) {
      if (error.status === 403 && error.data?.disqualified) {
        $('quizStartStatus').textContent = ui().blocked;
        $('quizStart').hidden = true;
      } else if (error.status === 409 && error.data?.submitted) {
        $('quizStartStatus').textContent = error.message;
        $('quizStart').hidden = true;
      } else {
        $('quizStartStatus').textContent = error.message || ui().startError;
      }
      $('quizStart').disabled = false;
      return;
    }
    quizActive = true;
    document.body.classList.add('quiz-active');
    $('quizIntegrityWarning').hidden = focusWarnings <= 0;
    $('quizIntegrityWarning').textContent = focusWarnings > 0 ? ui().warning(focusWarnings) : '';
    $('quizIntegrityWarning').classList.remove('is-disqualified');
    if (questionIndex >= 15) { completeQuiz(false); return; }
    if (questionIndex >= 5 && (questionIndex === 5 || questionIndex === 10)) showStory(questionIndex === 5 ? 0 : 1);
    else { showScreen('game'); renderQuestion(); }
  }

  function startTimer() {
    stopTimer();
    secondsLeft = 45;
    $('quizTimer').textContent = secondsLeft;
    $('quizTimerBar').style.width = '100%';
    $('quizTimerBar').classList.remove('is-urgent');
    timerId = setInterval(() => {
      secondsLeft -= 1;
      $('quizTimer').textContent = secondsLeft;
      $('quizTimerBar').style.width = `${Math.max(0, secondsLeft / 45 * 100)}%`;
      if (secondsLeft <= 10) $('quizTimerBar').classList.add('is-urgent');
      if (secondsLeft <= 0) {
        stopTimer(); locked = true;
        gradeCurrent(-1, true);
      }
    }, 1000);
  }
  function renderQuestion() {
    const question = questionBank()[questionIndex];
    const round = rounds[question.round];
    const details = round[language];
    locked = false;
    $('quizRoundLabel').textContent = `${language === 'ta' ? 'சுற்று' : 'ROUND'} ${question.round + 1} · ${details.name}`;
    $('quizRoundSubtitle').textContent = details.subtitle;
    $('quizScore').textContent = totalScore;
    $('quizProgressText').textContent = `${ui().question} ${questionIndex + 1} ${ui().of} 15`;
    $('quizProgressBar').style.width = `${questionIndex / 15 * 100}%`;
    $('quizDifficulty').textContent = `${details.difficulty} · ${round.points} ${round.points === 1 ? ui().star : ui().starsPlural}`;
    $('quizQuestionNumber').textContent = String(questionIndex + 1).padStart(2, '0');
    $('quizQuestion').textContent = question.q;
    $('quizFeedback').hidden = true;
    $('quizContinue').hidden = true;
    const answers = $('quizAnswers');
    answers.replaceChildren();
    question.choices.forEach((choice, index) => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'quiz-answer';
      button.innerHTML = `<span class="answer-letter">${String.fromCharCode(65 + index)}</span><span class="answer-copy"></span><span class="answer-check" aria-hidden="true">✦</span>`;
      button.querySelector('.answer-copy').textContent = choice;
      button.addEventListener('click', () => {
        if (locked || !quizActive) return;
        locked = true; stopTimer();
        gradeCurrent(index, false);
      });
      answers.append(button);
    });
    const card = $('quizQuestionCard');
    card.classList.remove('quiz-enter');
    requestAnimationFrame(() => card.classList.add('quiz-enter'));
    startTimer();
  }
  async function gradeCurrent(selected, timedOut) {
    const question = questionBank()[questionIndex];
    const round = rounds[question.round];
    userAnswers[questionIndex] = selected;
    const buttons = [...$('quizAnswers').querySelectorAll('.quiz-answer')];
    buttons.forEach(button => { button.disabled = true; });
    try {
      const grade = await postJSON('/api/quiz/answer', { attempt_id: attemptId, question_number: questionIndex + 1, selected_choice_index: selected });
      const detail = grade.answers[grade.answers.length - 1];
      answerDetails = grade.answers;
      const correctChoice = grade.correct_choice_index;
      const correct = grade.is_correct;
      if (correct) {
        totalScore = grade.total_score; roundScores[question.round] += grade.points_awarded; roundCorrect[question.round] += 1;
        $('quizScore').textContent = totalScore;
      }
      buttons.forEach((button, index) => {
        if (index === correctChoice) button.classList.add('answer-right');
        if (index === selected && index !== correctChoice) button.classList.add('answer-wrong');
      });
      if (correct) setFeedback(`${ui().correct} +${grade.points_awarded} ${grade.points_awarded === 1 ? ui().star : ui().starsPlural}! ${question.fact}`, true);
      else if (timedOut) setFeedback(`${ui().timeout} ${String.fromCharCode(65 + correctChoice)}. ${question.fact}`, false);
      else setFeedback(`${ui().wrong} ${String.fromCharCode(65 + correctChoice)}. ${question.fact}`, false);
    } catch (error) {
      $('quizFeedback').className = 'quiz-feedback is-gentle';
      $('quizFeedback').textContent = error.message || ui().startError;
      $('quizFeedback').hidden = false;
      $('quizContinue').hidden = true;
      buttons.forEach(button => { button.disabled = false; });
      locked = false;
    }
  }
  function setFeedback(message, positive) {
    const feedback = $('quizFeedback');
    feedback.className = `quiz-feedback ${positive ? 'is-correct' : 'is-gentle'}`;
    feedback.textContent = message; feedback.hidden = false; $('quizContinue').hidden = false;
  }
  function nextStep() {
    if (!quizActive) return;
    questionIndex += 1;
    if (questionIndex === 5 || questionIndex === 10) { showStory(questionIndex === 5 ? 0 : 1); return; }
    if (questionIndex >= 15) { completeQuiz(false); return; }
    renderQuestion();
  }
  function showStory(index) {
    const story = stories[index][language];
    $('storyEyebrow').textContent = story.eyebrow;
    $('storyTitle').textContent = story.title;
    $('storyText').textContent = story.text;
    $('storyPhoto').src = stories[index].photo;
    $('storyPhoto').alt = story.alt;
    $('storyRoundScore').textContent = ui().roundComplete(index + 1, roundCorrect[index], roundScores[index]);
    showScreen('story');
  }
  function populateReview() {
    const list = $('quizReviewList');
    list.replaceChildren();
    const bank = questionBank();
    const wrong = answerDetails.filter(answer => !answer.is_correct).map(answer => ({ question: bank[answer.question_number - 1], index: answer.question_number - 1, answer }));
    $('quizReviewLead').textContent = disqualified
      ? ui().reviewDisqualified
      : wrong.length ? ui().reviewLead : ui().noMistakes;
    wrong.forEach(({ question, index, answer }) => {
      const article = document.createElement('article'); article.className = 'quiz-review-card';
      const title = document.createElement('h4'); title.textContent = `${language === 'ta' ? 'கேள்வி' : 'Question'} ${index + 1}: ${question.q}`;
      const yourAnswer = document.createElement('p');
      yourAnswer.className = 'review-your-answer';
      yourAnswer.textContent = `${language === 'ta' ? 'உங்கள் பதில்' : 'Your answer'}: ${userAnswers[index] < 0 ? (language === 'ta' ? 'பதிலளிக்கவில்லை' : 'Not answered') : question.choices[userAnswers[index]]}`;
      const correctAnswer = document.createElement('p'); correctAnswer.className = 'review-correct-answer';
      correctAnswer.textContent = `${language === 'ta' ? 'சரியான பதில்' : 'Correct answer'}: ${question.choices[answer.correct_choice_index]}`;
      const fact = document.createElement('p'); fact.className = 'review-fact'; fact.textContent = question.fact;
      article.append(title, yourAnswer, correctAnswer, fact); list.append(article);
    });
    $('quizReviewSection').hidden = wrong.length === 0 && !disqualified;
  }

  let disqualified = false;
  async function saveResults() {
    $('quizSaveStatus').textContent = ui().saving;
    try {
      const result = await postJSON('/api/quiz/finish', { attempt_id: attemptId, language, warning_count: focusWarnings });
      totalScore = result.score; answerDetails = result.answers || [];
      roundScores = [0, 0, 0]; roundCorrect = [0, 0, 0];
      answerDetails.forEach(answer => {
        if (answer.is_correct) { const roundIndex = Math.floor((answer.question_number - 1) / 5); roundScores[roundIndex] += rounds[roundIndex].points; roundCorrect[roundIndex] += 1; }
      });
      answerDetails.forEach(answer => { userAnswers[answer.question_number - 1] = answer.selected_choice_index == null ? -1 : answer.selected_choice_index; });
      $('resultScore').textContent = totalScore;
      $('quizSaveStatus').textContent = ui().saved;
      $('quizSaveStatus').classList.add('is-saved');
      disqualified = result.disqualified;
      renderResultContent();
    } catch (error) {
      $('quizSaveStatus').textContent = `${ui().saveError}${error.message || ''}`;
      $('quizSaveStatus').classList.remove('is-saved');
    }
  }
  function renderResultContent() {
    const text = ui();
    $('resultTitle').textContent = disqualified ? text.resultTitleDisqualified : text.resultTitle;
    $('resultMessage').textContent = disqualified ? text.disqualified : totalScore >= 24 ? text.encouragementHigh : totalScore >= 14 ? text.encouragementMid : text.encouragementLow;
    $('resultScore').textContent = totalScore;
    const rows = $('resultRounds'); rows.replaceChildren();
    rounds.forEach((round, index) => {
      const row = document.createElement('div'); row.className = 'result-round-row';
      const label = document.createElement('span'); label.textContent = text.roundScore(index + 1, round[language].name, roundScores[index], round.points * 5);
      const value = document.createElement('b'); value.textContent = `${roundScores[index]} / ${round.points * 5} ✦`;
      row.append(label, value); rows.append(row);
    });
    $('quizReplay').hidden = disqualified;
    populateReview();
  }
  async function completeQuiz(isDisqualified) {
    if (!quizActive && !isDisqualified) return;
    quizActive = false; disqualified = isDisqualified; stopTimer(); document.body.classList.remove('quiz-active');
    $('quizProgressBar').style.width = '100%';
    $('resultCrown').textContent = isDisqualified ? '❄' : '🏆';
    $('quizSaveStatus').classList.remove('is-saved');
    renderResultContent(); showScreen('result');
    await saveResults();
  }
  function recordAway() {
    if (!quizActive || away) return;
    away = true;
    postJSON('/api/quiz/warning', { attempt_id: attemptId }).then(data => {
      focusWarnings = data.warning_count;
      if (data.disqualified || focusWarnings > 5) {
        disqualified = true;
        showWarning(ui().disqualified, true);
        completeQuiz(true);
      } else {
        showWarning(ui().warning(focusWarnings));
      }
    }).catch(() => {
      focusWarnings += 1;
      showWarning(ui().warningError);
      if (focusWarnings > 5) completeQuiz(true);
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) recordAway(); else away = false;
  });
  window.addEventListener('blur', recordAway);
  window.addEventListener('focus', () => { away = false; });
  document.addEventListener('copy', event => {
    if (!quizActive) return;
    event.preventDefault(); showWarning(ui().copyBlocked);
  });
  document.addEventListener('contextmenu', event => { if (quizActive) event.preventDefault(); });
  document.addEventListener('keydown', event => {
    if (quizActive && (event.key === 'PrintScreen' || ((event.ctrlKey || event.metaKey) && ['c', 'x', 'p', 's'].includes(event.key.toLowerCase())))) event.preventDefault();
  });

  $('languageEnglish').addEventListener('click', () => selectLanguage('en'));
  $('languageTamil').addEventListener('click', () => selectLanguage('ta'));
  $('quizStart').addEventListener('click', startQuiz);
  $('quizContinue').addEventListener('click', nextStep);
  $('storyContinue').addEventListener('click', () => { if (quizActive) { showScreen('game'); renderQuestion(); } });
  $('quizReplay').addEventListener('click', startQuiz);

  for (let index = 0; index < 22; index += 1) {
    const flake = document.createElement('i'); flake.className = 'quiz-flake'; flake.textContent = index % 4 === 0 ? '❄' : '·';
    flake.style.left = `${Math.random() * 100}%`;
    flake.style.animationDelay = `${Math.random() * -20}s`;
    flake.style.animationDuration = `${12 + Math.random() * 14}s`;
    $('quizSnow').append(flake);
  }
  applyLanguage();
})();
