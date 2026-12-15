export type CourseSlug =
  | 'english-speaking'
  | 'computer-basics'
  | 'cv-making'
  | 'interview-preparation';

export interface ProtectedLesson {
  lessonNumber: number;
  title: string;
  urduTitle: string;
  durationMinutes: number;
  urduExplanation: string;
  englishKeyLines: string[];
  practiceExercise: string;
}

export interface ProtectedCourseVault {
  slug: CourseSlug;
  title: string;
  urduTitle: string;
  pricePKR: number;
  lessons: ProtectedLesson[];
}

export const COURSE_PRICE_MAP: Record<CourseSlug, { title: string; pricePKR: number }> = {
  'english-speaking': { title: 'English Speaking Course (12 Lessons)', pricePKR: 1500 },
  'computer-basics': { title: 'Computer Basics Course (10 Lessons)', pricePKR: 1500 },
  'cv-making': { title: 'CV Making Course (8 Lessons)', pricePKR: 1000 },
  'interview-preparation': { title: 'Interview Preparation Course (10 Lessons)', pricePKR: 1000 },
};

export const PROTECTED_COURSES_CONTENT: Record<CourseSlug, ProtectedCourseVault> = {
  'english-speaking': {
    slug: 'english-speaking',
    title: 'English Speaking',
    urduTitle: 'انگلش اسپیکنگ کورس',
    pricePKR: 1500,
    lessons: [
      {
        lessonNumber: 1,
        title: 'Confident Greetings & First Impressions',
        urduTitle: 'پراعتماد سلام اور پہلا تاثر',
        durationMinutes: 15,
        urduExplanation:
          'کسی بھی نئے کلائنٹ، باس یا انٹرویو لینے والے سے بات شروع کرتے وقت لمبے جملے بولنے کی ضرورت نہیں۔ صاف آواز، مسکراہٹ اور وقت کے مطابق مختصر سلام بولیں۔ "How do you do" پرانا ہو چکا ہے، آج کل سادہ اور پروفیشنل جملے استعمال ہوتے ہیں۔',
        englishKeyLines: [
          'Good morning! It is a pleasure to speak with you today.',
          'Hello, thank you for taking the time to connect with me.',
          'I hope you are having a productive day so far.',
        ],
        practiceExercise: 'آئینے کے سامنے کھڑے ہو کر تینوں جملے دو بار آہستہ اور صاف تلفظ کے ساتھ دہرائیں۔',
      },
      {
        lessonNumber: 2,
        title: 'Simple Sentence Structure (Present, Past, Future)',
        urduTitle: 'آسان جملے بنانے کا طریقہ',
        durationMinutes: 20,
        urduExplanation:
          'انگلش جملے کی آسان ترتیب ہے: کام کرنے والا (Subject) + کام (Verb) + تفصیل (Object)۔ روزمرہ کی عادت کے لیے Present، گزرے ہوئے کام کے لیے Past (2nd form)، اور آئندہ کے لیے "will" استعمال کریں۔',
        englishKeyLines: [
          'Present: I manage daily client messages and update reports.',
          'Past: Yesterday, I completed the presentation before the deadline.',
          'Future: Tomorrow, I will review the full checklist carefully.',
        ],
        practiceExercise: 'اپنے آج کے 3 کام انگریزی میں "I + verb" فارمولے سے لکھیں اور اونچی آواز میں پڑھیں۔',
      },
      {
        lessonNumber: 3,
        title: 'Talking About Your Daily Routine & Work',
        urduTitle: 'اپنے روزمرہ اور کام کا بیان',
        durationMinutes: 18,
        urduExplanation:
          'جب کوئی پوچھے "What do you do on a typical day?" تو گھبرانے کے بجائے صبح سے شام تک کے 3 اہم کام ترتیب سے بتائیں۔ First, Then, Finally جیسے الفاظ بات کو پروفیشنل بنا دیتے ہیں۔',
        englishKeyLines: [
          'First, I check priority emails and plan my tasks for the morning.',
          'Then, I focus on completing core assignments with full accuracy.',
          'Finally, I send a clear progress summary before logging off.',
        ],
        practiceExercise: 'اپنی اصل روٹین کو First / Then / Finally لگا کر 45 سیکنڈ میں بولنے کی مشق کریں۔',
      },
      {
        lessonNumber: 4,
        title: 'Polite Requests & Professional Manners',
        urduTitle: 'شائستہ گزارش اور پیشہ ورانہ انداز',
        durationMinutes: 15,
        urduExplanation:
          'دفتر یا کلائنٹ سے سیدھا حکم دینے والے الفاظ ("Send me this" / "Do it now") اچھے نہیں لگتے۔ ان کی جگہ Could you please، Would you mind، یا May I لگا کر بات کریں تو سامنے والا فوراً عزت دیتا ہے۔',
        englishKeyLines: [
          'Could you please share the updated details when you have a moment?',
          'I would appreciate it if you could confirm by tomorrow morning.',
          'Thank you for your patience and quick support.',
        ],
        practiceExercise: 'اپنے کسی بھی عام حکم کو "Could you please..." سے شائستہ گزارش میں بدلیں۔',
      },
      {
        lessonNumber: 5,
        title: 'Office & Workplace Vocabulary You Actually Need',
        urduTitle: 'دفتر اور کام کی ضروری انگلش',
        durationMinutes: 20,
        urduExplanation:
          'بھاری مشکل ڈکشنری الفاظ رٹنے کے بجائے دفتر میں روز استعمال ہونے والے آسان الفاظ سیکھیں: Deadline (آخری وقت)، Follow-up (تازہ صورتحال پوچھنا)، Feedback (رائے)، Priority (ترجیح)، Update (نئی اطلاع)۔',
        englishKeyLines: [
          'This task is my top priority for today.',
          'I am writing to follow up on our discussion from yesterday.',
          'Please let me know your feedback so I can refine the draft.',
        ],
        practiceExercise: 'ان تینوں جملوں کو نوٹ بک میں لکھ کر اپنے کام کی مثال کے ساتھ دہرائیں۔',
      },
      {
        lessonNumber: 6,
        title: 'Speaking Clearly on Audio & Video Calls',
        urduTitle: 'آڈیو اور ویڈیو کال پر صاف گفتگو',
        durationMinutes: 18,
        urduExplanation:
          'آن لائن کال پر آواز کٹ جائے یا بات سمجھ نہ آئے تو چپ مت رہیں۔ مختصر اور شائستہ الفاظ میں دوبارہ پوچھیں اور کال ختم کرنے سے پہلے اگلا قدم پکا کریں۔',
        englishKeyLines: [
          'Sorry, your voice broke up slightly. Could you repeat that last part?',
          'Just to confirm, our next step is to finalize the document by Friday.',
          'Thank you for the clear briefing. I will keep you posted.',
        ],
        practiceExercise: 'موبائل ریکارڈر آن کر کے اپنی آواز میں یہ 3 جملے ریکارڈ کریں اور سن کر رفتار بہتر بنائیں۔',
      },
      {
        lessonNumber: 7,
        title: 'Writing Clear Professional Messages & Emails',
        urduTitle: 'پروفیشنل میسجز اور ای میل لکھنا',
        durationMinutes: 20,
        urduExplanation:
          'اچھی ای میل کے 4 حصے ہوتے ہیں: (1) واضح Subject، (2) سلام، (3) اصل بات 2–3 سطروں میں، (4) صاف اختتام۔ لمبے پیراگراف کے بجائے چھوٹی سطریں لکھیں۔',
        englishKeyLines: [
          'Subject: Progress Update & Next Steps',
          'I have completed the requested review and summarized the key points below.',
          'Please let me know if you need any adjustments. Best regards,',
        ],
        practiceExercise: 'اپنے منیجر یا کلائنٹ کو کام مکمل ہونے کی ایک مختصر 4 سطروں والی ای میل لکھیں۔',
      },
      {
        lessonNumber: 8,
        title: 'Answering Client Questions Smoothly',
        urduTitle: 'کلائنٹ کے سوالوں کا مؤثر جواب',
        durationMinutes: 18,
        urduExplanation:
          'کلائنٹ قیمت، وقت یا کوالٹی کے بارے میں سوال کرے تو گھبرائے بغیر پہلے ان کے سوال کی تعریف کریں، پھر واضح وقت اور حل بتائیں۔',
        englishKeyLines: [
          'That is a very good question — here is how we ensure quality at every step.',
          'We usually complete this within two working days with full review.',
          'Let me check that detail carefully and update you shortly.',
        ],
        practiceExercise: 'کسی فرضی کلائنٹ کے "کتنا وقت لگے گا؟" سوال کا اوپر دیے جملوں میں جواب دیں۔',
      },
      {
        lessonNumber: 9,
        title: 'Common Grammar Mistakes Pakistanis Make (And Fixes)',
        urduTitle: 'عام گرامر غلطیاں اور درستگی',
        durationMinutes: 22,
        urduExplanation:
          'عام غلطیاں جو فورا پہچانی جاتی ہیں: "I am having" کی جگہ "I have" بولیں؛ "Discuss about" غلط ہے، صرف "Discuss" بولیں؛ "Return back" کی جگہ صرف "Return"؛ اور "Revert back" کی جگہ "Reply" استعمال کریں۔',
        englishKeyLines: [
          'Correct: I have two years of experience. (Not: I am having...)',
          'Correct: Let us discuss the project timeline. (Not: discuss about...)',
          'Correct: Please reply by evening. (Not: revert back...)',
        ],
        practiceExercise: 'اپنی پرانی لکھی ہوئی انگریزی تحریر میں ان 3 غلطیوں کو چیک کریں اور درست کریں۔',
      },
      {
        lessonNumber: 10,
        title: 'Handling Difficult Conversations Calmly',
        urduTitle: 'مشکل گفتگو کو پرسکون انداز میں سنبھالنا',
        durationMinutes: 16,
        urduExplanation:
          'اگر کبھی غلطی ہو جائے یا کام میں تاخیر ہو تو بحث یا بہانے کے بجائے ذمہ داری قبول کریں اور فوراً حل کا نیا وقت دیں۔ اس سے بھروسہ بڑھتا ہے۔',
        englishKeyLines: [
          'I understand your concern, and I take full responsibility for resolving this.',
          'Here is what happened, and here is my exact plan to fix it today.',
          'Thank you for bringing this to my attention early.',
        ],
        practiceExercise: 'ایک فرضی تاخیر کی معذرت اور حل کا 2 سطروں والا پروفیشنل پیغام تیار کریں۔',
      },
      {
        lessonNumber: 11,
        title: 'English for Job Interviews & Self-Introduction',
        urduTitle: 'انٹرویو اور تعارف کے لیے انگلش',
        durationMinutes: 25,
        urduExplanation:
          'انٹرویو میں روانی اس لیے ٹوٹتی ہے کہ ہم اردو میں سوچ کر ترجمہ کرتے ہیں۔ اپنا 60 سیکنڈ کا تعارف، 2 خوبیاں اور 1 کامیابی پہلے سے انگریزی میں تیار رکھیں۔',
        englishKeyLines: [
          'I bring consistent reliability, clear communication, and practical experience.',
          'One key project I am proud of involved organizing our workflow and saving time.',
          'I am confident I can support your team smoothly from the first week.',
        ],
        practiceExercise: 'Interview Kit پیج پر جا کر Sania AI کے ساتھ لائیو انٹرویو پریکٹس کریں۔',
      },
      {
        lessonNumber: 12,
        title: '7-Day Spoken English Fluency Challenge',
        urduTitle: '7 دن کی روزانہ اسپیکنگ پریکٹس',
        durationMinutes: 20,
        urduExplanation:
          'روز صرف 10 منٹ انگریزی پڑھنا کافی نہیں — روز 5 منٹ بولنا ضروری ہے۔ دن 1–2 تعارف بولیں، دن 3–4 آفس جملے بولیں، دن 5–6 سوال جواب ریکارڈ کریں، اور دن 7 میں بغیر رکے 2 منٹ بولیں۔',
        englishKeyLines: [
          'Consistency beats perfection — speaking 10 minutes daily transforms confidence.',
          'I learn new practical phrases each day and apply them in real life.',
          'I am ready to communicate clearly with local and international teams.',
        ],
        practiceExercise: 'آج سے 7 دن تک روز 2 منٹ کا وائس نوٹ صرف اپنی پریکٹس کے لیے ریکارڈ کر کے سنیں۔',
      },
    ],
  },
  'computer-basics': {
    slug: 'computer-basics',
    title: 'Computer Basics',
    urduTitle: 'کمپیوٹر بیسکس کورس',
    pricePKR: 1500,
    lessons: [
      {
        lessonNumber: 1,
        title: 'Understanding Hardware, Keyboard & Fast Typing Habits',
        urduTitle: 'کمپیوٹر، کی بورڈ اور ٹائپنگ کی بنیاد',
        durationMinutes: 18,
        urduExplanation:
          'کمپیوٹر کے بنیادی حصے: Monitor، Keyboard، Mouse/Touchpad، اور System Unit۔ کی بورڈ پر Home Row (A S D F اور J K L ;) پر انگلیاں رکھنے کی عادت ڈالیں تاکہ ایک انگلی سے ڈھونڈ کر ٹائپ نہ کرنا پڑے۔',
        englishKeyLines: [
          'Shift + Letter = Capital Letter | Caps Lock toggles all caps.',
          'Backspace deletes to the left; Delete removes characters to the right.',
          'Enter confirms commands or starts a new line cleanly.',
        ],
        practiceExercise: 'Notepad کھول کر کی بورڈ دیکھے بغیر 5 سادہ سطریں آہستہ اور درست ٹائپ کریں۔',
      },
      {
        lessonNumber: 2,
        title: 'Windows Desktop, Files & Folder Organization',
        urduTitle: 'فائلیں اور فولڈرز محفوظ ترتیب سے رکھنا',
        durationMinutes: 16,
        urduExplanation:
          'ساری فائلیں Desktop پر بکھیرنے سے کمپیوٹر سست اور کام گم ہو جاتا ہے۔ Documents میں واضح فولڈرز بنائیں جیسے "CVs"، "Certificates"، "Office Work" اور ہر فائل کو صاف نام دیں۔',
        englishKeyLines: [
          'Right-click -> New -> Folder to organize documents by category.',
          'Always name files clearly (e.g., Ali-Khan-CV-2026.pdf instead of doc1.pdf).',
          'Check Recycle Bin before assuming a deleted file is permanently gone.',
        ],
        practiceExercise: 'اپنے Documents فولڈر میں 3 نئے منظم فولڈرز بنا کر موجودہ فائلیں ترتیب دیں۔',
      },
      {
        lessonNumber: 3,
        title: 'Essential Keyboard Shortcuts That Save Hours',
        urduTitle: 'وقت بچانے والے ضروری شارٹ کٹس',
        durationMinutes: 14,
        urduExplanation:
          'ماؤس سے بار بار کلک کرنے کے بجائے کی بورڈ شارٹ کٹس آپ کے کام کی رفتار دوگنی کر دیتے ہیں۔ یہ 6 شارٹ کٹس ہر دفتر میں کام آتے ہیں۔',
        englishKeyLines: [
          'Ctrl + C (Copy) | Ctrl + X (Cut) | Ctrl + V (Paste)',
          'Ctrl + Z (Undo last mistake) | Ctrl + S (Save file immediately)',
          'Ctrl + F (Find any word on a page) | Alt + Tab (Switch open windows)',
        ],
        practiceExercise: 'آج پورے دن ماؤس کے بجائے Ctrl+C، Ctrl+V اور Ctrl+S استعمال کرنے کی عادت ڈالیں۔',
      },
      {
        lessonNumber: 4,
        title: 'Microsoft Word & Google Docs: Formatting Documents',
        urduTitle: 'ورڈ اور گوگل ڈاکس میں پروفیشنل دستاویزات',
        durationMinutes: 24,
        urduExplanation:
          'اچھی دستاویز میں 1 یا 2 صاف فونٹس (جیسے Arial یا Calibri)، برابر Margins، واضح Headings (Bold اور بڑا سائز)، اور بلیٹ پوائنٹس ہوتے ہیں۔ رنگ برنگی تحریر پروفیشنل نہیں لگتی۔',
        englishKeyLines: [
          'Use Headings for section titles and 11pt–12pt readable size for body text.',
          'Line spacing 1.15 keeps letters and CVs clean and easy to scan.',
          'Always run Spell Check before saving or printing.',
        ],
        practiceExercise: 'Word یا Google Docs میں ایک سادہ درخواست (Application) صاف ہیڈنگ کے ساتھ تیار کریں۔',
      },
      {
        lessonNumber: 5,
        title: 'Microsoft Excel Basics: Sheets, SUM & Everyday Formulas',
        urduTitle: 'ایکسل میں حساب کتاب اور آسان فارمولے',
        durationMinutes: 25,
        urduExplanation:
          'Excel میں ہر فارمولا "=" نشان سے شروع ہوتا ہے۔ Columns (A, B, C) اور Rows (1, 2, 3) مل کر Cell بناتے ہیں جیسے B2۔ روزمرہ کے جمع، تفریق اور اوسط کے لیے بنیادی فارمولے کافی ہوتے ہیں۔',
        englishKeyLines: [
          '=SUM(B2:B10) calculates the total of numbers in cells B2 through B10.',
          '=AVERAGE(B2:B10) finds the average value automatically.',
          'Use clear column headers in Row 1 (Date, Item, Quantity, Total).',
        ],
        practiceExercise: 'ایک نئی شیٹ بنا کر ہفتے کے 5 اخراجات درج کریں اور نیچے =SUM() سے کل ٹوٹل نکالیں۔',
      },
      {
        lessonNumber: 6,
        title: 'Creating & Reading PDF Files Cleanly',
        urduTitle: 'پی ڈی ایف فائل بنانا اور ایڈٹ کرنا',
        durationMinutes: 15,
        urduExplanation:
          'جاب کے لیے سی وی یا آفیشل لیٹر ہمیشہ PDF فارمیٹ میں بھیجیں کیونکہ Word فائل دوسرے کے موبائل یا لیپ ٹاپ پر کھل کر بگڑ سکتی ہے، جبکہ PDF بالکل ویسی ہی رہتی ہے۔',
        englishKeyLines: [
          'In Word or Google Docs: File -> Save As / Download -> PDF (.pdf).',
          'Open the saved PDF once to verify page breaks and margins look clean.',
          'Keep PDF file sizes small and clearly named before sending.',
        ],
        practiceExercise: 'اپنی ایک Word/Docs فائل کو PDF میں Export کریں اور کھول کر معیار چیک کریں۔',
      },
      {
        lessonNumber: 7,
        title: 'Professional Email Writing & Attachment Rules',
        urduTitle: 'پروفیشنل ای میل اور فائل اٹیچمنٹ',
        durationMinutes: 18,
        urduExplanation:
          'جاب ای میل بھیجتے وقت Subject میں خالی کچھ نہ چھوڑیں۔ اپنی اصل بات مختصر لکھیں، فائل Attach کر کے یقین کر لیں کہ وہ واقعی لگ گئی ہے، اور آخر میں اپنا نام لکھیں۔',
        englishKeyLines: [
          'Subject: Application for [Job Title] — [Your Full Name]',
          'Always attach files first before clicking Send so you never forget.',
          'Double-check recipient email spelling before hitting Send.',
        ],
        practiceExercise: 'اپنے ہی ای میل پر ایک ڈرافٹ بنا کر پروفیشنل جاب ای میل فارمیٹ کی مشق کریں۔',
      },
      {
        lessonNumber: 8,
        title: 'Google Drive & Cloud Backup So Data Never Gets Lost',
        urduTitle: 'گوگل ڈرائیو پر ڈیٹا محفوظ رکھنا',
        durationMinutes: 16,
        urduExplanation:
          'اگر موبائل یا کمپیوٹر خراب ہو جائے تو کلاؤڈ بیک اپ آپ کی محنت بچا لیتا ہے۔ اپنی ضروری سی وی، اسناد اور فائلیں Google Drive میں محفوظ فولڈر بنا کر اپلوڈ رکھیں۔',
        englishKeyLines: [
          'Upload important CVs and scanned certificates into a private Drive folder.',
          'Keep sharing permissions set to Restricted unless intentionally sharing a link.',
          'Sync work documents so you can access them safely from any trusted device.',
        ],
        practiceExercise: 'اپنے گوگل ڈرائیو میں "Career Vault" فولڈر بنا کر اپنی اہم دستاویزات محفوظ کریں۔',
      },
      {
        lessonNumber: 9,
        title: 'Filling Online Job Forms & Uploading Documents',
        urduTitle: 'آن لائن جاب فارم اور دستاویزات اپلوڈ کرنا',
        durationMinutes: 18,
        urduExplanation:
          'آن لائن فارم بھرتے وقت ہجے (Spelling)، تاریخ پیدائش اور فائل کا سائز (مثلاً PDF under 2MB) دھیان سے پڑھیں۔ Submit دبانے سے پہلے پورا فارم ایک نظر دوبارہ چیک کریں۔',
        englishKeyLines: [
          'Read required (*) field instructions carefully before submitting.',
          'Match your form name and details identically with your official ID and CV.',
          'Save the confirmation screenshot or reference ID after applying.',
        ],
        practiceExercise: 'اپنے تمام بنیادی کوائف (تعلیم، مہارت، شہر) ایک صاف نوٹ میں محفوظ رکھیں تاکہ فارم جلدی بھر سکیں۔',
      },
      {
        lessonNumber: 10,
        title: 'Account Safety: Passwords, OTP & Anti-Scam Protection',
        urduTitle: 'آن لائن سیفٹی اور فراڈ سے بچاؤ',
        durationMinutes: 20,
        urduExplanation:
          'کبھی بھی کسی کو اپنا PIN، Password یا OTP نہ بتائیں، چاہے کوئی کمپنی یا بینک کا نمائندہ بن کر فون کرے۔ جعلی جاب آفرز جو پہلے رجسٹریشن فیس مانگیں ان سے ہوشیار رہیں۔',
        englishKeyLines: [
          'Never share your PIN, password, or 6-digit OTP with anyone.',
          'Use unique passwords (letters + numbers + symbols) for your main email.',
          'Always verify links and avoid downloading unknown executable files.',
        ],
        practiceExercise: 'اپنے اہم ای میل اکاؤنٹ پر مضبوط پاسورڈ اور 2-Step Verification فعال کریں۔',
      },
    ],
  },
  'cv-making': {
    slug: 'cv-making',
    title: 'CV Making',
    urduTitle: 'سی وی میکنگ کورس',
    pricePKR: 1000,
    lessons: [
      {
        lessonNumber: 1,
        title: 'Why Most CVs Get Rejected in 6 Seconds',
        urduTitle: 'اکثر سی وی چند سیکنڈ میں کیوں مسترد ہوتی ہیں',
        durationMinutes: 15,
        urduExplanation:
          'HR منیجرز ایک سی وی پر اوسطاً صرف 6 سے 10 سیکنڈ نظر ڈالتے ہیں۔ اگر اوپر واضح عہدے کا نام نہ ہو، پیراگراف بہت لمبے ہوں، یا پرانی غیر ضروری معلومات بھری ہوں تو سی وی آگے نہیں جاتی۔',
        englishKeyLines: [
          'Put your Target Role clearly right below your name at the top.',
          'Avoid cluttered colors, icons, or multi-column boxes that confuse scanners.',
          'Lead with your strongest, most relevant skills and experience first.',
        ],
        practiceExercise: 'اپنی موجودہ سی وی کو 6 سیکنڈ کے لیے دیکھیں — کیا آپ کا ہدف اور مرکزی مہارت فوراً نظر آتی ہے؟',
      },
      {
        lessonNumber: 2,
        title: 'Clean ATS Structure vs Fancy Graphic Templates',
        urduTitle: 'سادہ اے ٹی ایس ڈیزائن بمقابلہ رنگین سی وی',
        durationMinutes: 16,
        urduExplanation:
          'زیادہ تر بڑی کمپنیاں ATS سافٹ ویئر استعمال کرتی ہیں جو تصاویر، ٹیکسٹ باکسز اور گرافکس نہیں پڑھ سکتا۔ سفید پس منظر پر سیاہ صاف تحریر اور معیاری عنوانات سب سے کامیاب رہتے ہیں۔',
        englishKeyLines: [
          'Standard sections: Header -> Professional Summary -> Core Skills -> Experience -> Education.',
          'Skip progress bars like "Communication: 85%" — software cannot read graphics.',
          'Keep formatting uniform across dates, job titles, and bullet points.',
        ],
        practiceExercise: 'اگر آپ کی سی وی میں گرافک بارز یا پیچیدہ ڈبے ہیں تو انہیں سادہ بلیٹ لسٹ میں تبدیل کریں۔',
      },
      {
        lessonNumber: 3,
        title: 'Writing a High-Impact Career Summary',
        urduTitle: 'مؤثر پروفیشنل سمری لکھنے کا طریقہ',
        durationMinutes: 18,
        urduExplanation:
          '"Looking for a challenging position..." جیسے پرانے جملے اب کارآمد نہیں۔ اس کی جگہ 3 سطروں میں بتائیں کہ آپ کون ہیں، آپ کے پاس کون سی 3 مہارتیں ہیں، اور آپ کمپنی کو کیا فائدہ دیں گے۔',
        englishKeyLines: [
          'Formula: [Role Title] + [Experience/Training] + [Top 3 Skills] + [Value Delivered].',
          'Example: Detail-oriented Operations Coordinator experienced in reporting, scheduling, and client support.',
          'Tailor the summary slightly whenever applying to a different category of role.',
        ],
        practiceExercise: 'اس فارمولے کے مطابق اپنی 3 سطروں کی نئی Professional Summary لکھیں۔',
      },
      {
        lessonNumber: 4,
        title: 'Turning Simple Duties Into Achievement Bullets',
        urduTitle: 'عام کام کو بڑی کامیابی کے طور پر لکھنا',
        durationMinutes: 22,
        urduExplanation:
          'صرف یہ لکھنے کے بجائے کہ "Handled emails"، مضبوط Action Verb سے شروع کریں اور بتائیں کام کیسے بہتر ہوا۔ مثلاً: Managed، Organized، Reduced، Improved، Delivered۔',
        englishKeyLines: [
          'Weak: Responsible for daily spreadsheets.',
          'Strong: Maintained daily inventory and sales spreadsheets with 100% accuracy and zero missed deadlines.',
          'Start every bullet with a clear action verb in consistent tense.',
        ],
        practiceExercise: 'اپنے پچھلے تجربے کے 3 کاموں کو مضبوط Action Verbs لگا کر دوبارہ لکھیں۔',
      },
      {
        lessonNumber: 5,
        title: 'CV Strategy for Freshers & Career Switchers',
        urduTitle: 'فریشرز اور نئے امیدواروں کے لیے سی وی',
        durationMinutes: 18,
        urduExplanation:
          'اگر آپ نے پہلے نوکری نہیں کی تو گھبرائیں نہیں۔ اپنی تعلیم، کورسز، یونیورسٹی یا ذاتی پریکٹس پروجیکٹس، کمپیوٹر اسکلز اور کمیونیکیشن کی صلاحیت کو نمایاں کر کے 1 صفحے کی مضبوط سی وی بنائیں۔',
        englishKeyLines: [
          'Include a dedicated "Projects & Practical Training" section when experience is limited.',
          'Highlight transferable habits: punctuality, Excel reporting, Urdu & English fluency.',
          'Keep fresher CVs crisp on 1 well-balanced page.',
        ],
        practiceExercise: 'اپنے سیکھے ہوئے کورسز یا پروجیکٹس میں سے 2 اہم کام ایک ایک سطر میں لکھیں۔',
      },
      {
        lessonNumber: 6,
        title: 'Choosing Keywords Straight From Job Descriptions',
        urduTitle: 'جاب اشتہار سے صحیح الفاظ سی وی میں شامل کرنا',
        durationMinutes: 18,
        urduExplanation:
          'جس نوکری کے لیے اپلائی کر رہے ہوں اس کے اشتہار میں جو 5 اہم الفاظ لکھے ہوں (جیسے Customer Support، MS Excel، Scheduling، CRM) وہی الفاظ سچائی کے ساتھ اپنی Skills اور Summary میں شامل کریں۔',
        englishKeyLines: [
          'Read the job post carefully and list the top 5 repeated skill terms.',
          'Mirror those exact terms naturally inside your Core Skills and bullets.',
          'Never invent skills you cannot demonstrate during the interview.',
        ],
        practiceExercise: 'SUN AI Jobs سیکشن سے ایک جاب کھولیں اور اس کے 5 اہم الفاظ نوٹ کریں۔',
      },
      {
        lessonNumber: 7,
        title: 'Cover Message & Email Script When Applying',
        urduTitle: 'اپلائی کرتے وقت ساتھ بھیجنے والا تعارفی پیغام',
        durationMinutes: 15,
        urduExplanation:
          'سی وی کے ساتھ خالی ای میل نہ بھیجیں۔ 4 سطروں کا صاف پیغام لکھیں جس میں آپ جس رول کے لیے اپلائی کر رہے ہیں اس کا نام، اپنی 2 خاص مہارتیں، اور انٹرویو کے لیے دستیابی لکھی ہو۔',
        englishKeyLines: [
          'Dear Hiring Team, Please find attached my CV for the [Target Role] opening.',
          'With hands-on skills in [Skill A] and [Skill B], I am ready to contribute reliably from Day 1.',
          'Thank you for your consideration. I look forward to speaking with you.',
        ],
        practiceExercise: 'اپنے لیے ایک مختصر 4 سطری ای میل کور پیغام تیار کر کے محفوظ کر لیں۔',
      },
      {
        lessonNumber: 8,
        title: 'Final 10-Point CV Quality Audit Checklist',
        urduTitle: 'بھیجنے سے پہلے 10 نکاتی فائنل چیک لسٹ',
        durationMinutes: 14,
        urduExplanation:
          'فائنل PDF بھیجنے سے پہلے: ہجے کی غلطیاں نہ ہوں، تاریخیں ترتیب سے ہوں، رابطے کا ای میل اور شہر درست لکھا ہو، صفحہ کٹا ہوا نہ ہو، اور فائل کا نام آپ کے اپنے نام پر ہو۔',
        englishKeyLines: [
          'Verify zero spelling or grammar typos across every heading and bullet.',
          'Export strictly as PDF and preview on both mobile and desktop screens.',
          'You can also test your draft anytime inside SUN AI Instant CV Check.',
        ],
        practiceExercise: 'SUN AI ہوم پیج پر موجود Instant CV Check ٹول میں اپنی سی وی ٹیسٹ کریں۔',
      },
    ],
  },
  'interview-preparation': {
    slug: 'interview-preparation',
    title: 'Interview Preparation',
    urduTitle: 'انٹرویو کی تیاری کورس',
    pricePKR: 1000,
    lessons: [
      {
        lessonNumber: 1,
        title: 'Before the Interview: Research & Preparation Plan',
        urduTitle: 'انٹرویو سے پہلے مکمل تحقیق اور تیاری',
        durationMinutes: 15,
        urduExplanation:
          'بغیر تیاری کے انٹرویو میں جانا موقع ضائع کرنے کے برابر ہے۔ ایک دن پہلے کمپنی کیا کرتی ہے، ان کے کلائنٹس کون ہیں، اور آپ کی سی وی پر کون سے 3 نقاط سب سے اہم ہیں — یہ سب پکا کر لیں۔',
        englishKeyLines: [
          'Review the exact job duties and match 1 personal example to each duty.',
          'Keep your CV printout or digital copy open in front of you.',
          'Test audio, camera, and lighting 20 minutes early for online interviews.',
        ],
        practiceExercise: 'اپنے اگلے ٹارگٹ رول کی 3 اہم ذمہ داریوں کے سامنے اپنی ایک ایک مثال لکھیں۔',
      },
      {
        lessonNumber: 2,
        title: 'Mastering Self-Introduction (Urdu & English Blueprint)',
        urduTitle: 'اپنا تعارف کرانے کا بہترین فارمولا',
        durationMinutes: 20,
        urduExplanation:
          '"Tell me about yourself" تقریباً ہر انٹرویو کا پہلا سوال ہوتا ہے اور یہی آپ کا تاثر بناتا ہے۔ Present + Past + Future فارمولا استعمال کر کے 60 سیکنڈ میں صاف اور دلکش تعارف کرائیں۔',
        englishKeyLines: [
          'Present: Currently, I specialize in [Main Skill] with a focus on quality execution.',
          'Past: Previously, I worked on [Experience/Training] where I developed [Strength].',
          'Future: I want to bring this discipline to help your team achieve its targets.',
        ],
        practiceExercise: 'Interview Kit پیج پر Self-Introduction Builder سے اپنا تعارف بنا کر 3 بار دہرائیں۔',
      },
      {
        lessonNumber: 3,
        title: 'Top Common Questions & How Recruiters Score You',
        urduTitle: 'عام سوالات اور نمبر ملنے کا معیار',
        durationMinutes: 22,
        urduExplanation:
          'انٹرویو لینے والے 3 چیزیں نمبر دینے کے لیے دیکھتے ہیں: (1) آپ کا جواب کتنا واضح اور سچا ہے، (2) کیا آپ کے پاس عملی مثال ہے، (3) کیا آپ سیکھنے کا مثبت رویہ رکھتے ہیں۔',
        englishKeyLines: [
          'Keep each answer between 45 and 75 seconds — clear, structured, and focused.',
          'Back up claims with specific examples instead of vague praise.',
          'Conclude answers cleanly instead of trailing off with "uhh, that is all."',
        ],
        practiceExercise: 'کم از کم 4 عام سوالوں کے اپنے ذاتی جوابات مختصر پوائنٹس میں لکھیں۔',
      },
      {
        lessonNumber: 4,
        title: 'The STAR Method for Behavioral Questions',
        urduTitle: 'تجرباتی سوالات کے لیے اسٹار فارمولا',
        durationMinutes: 20,
        urduExplanation:
          'جب پوچھا جائے "Tell me about a time when..." تو STAR فارمولا لگائیں: Situation (حالات کیا تھے)، Task (آپ کا کام کیا تھا)، Action (آپ نے کیا قدم اٹھایا)، Result (نتیجہ کیا نکلا)۔',
        englishKeyLines: [
          'Situation: During a busy reporting week, our schedule was tight.',
          'Action: I prioritized urgent files and coordinated checklists with the team.',
          'Result: We submitted everything on time with zero errors.',
        ],
        practiceExercise: 'اپنی زندگی یا کام کا کوئی ایک چیلنج STAR کے چاروں حصوں میں لکھ کر مشق کریں۔',
      },
      {
        lessonNumber: 5,
        title: 'Handling Strengths, Weaknesses & Mistakes',
        urduTitle: 'خوبیوں، کمزوریوں اور غلطیوں کے جوابات',
        durationMinutes: 18,
        urduExplanation:
          'کمزوری بتاتے وقت ایسی بات نہ کہیں جو آپ کو نااہل ثابت کرے۔ ہمیشہ حقیقی مگر معمولی عادت بتائیں اور ساتھ بتائیں کہ اب آپ نے کون سا بہتر نظام بنا لیا ہے۔',
        englishKeyLines: [
          'Strength: Dependability and verifying details before final delivery.',
          'Weakness: Previously spent extra time perfecting minor formatting.',
          'Fix: Now I use structured time blocks and checklists to deliver quickly and cleanly.',
        ],
        practiceExercise: 'اپنی 2 حقیقی خوبیاں اور 1 محفوظ کمزوری + اس کا حل زبانی بول کر چیک کریں۔',
      },
      {
        lessonNumber: 6,
        title: 'HR Questions & Explaining Job Changes or Gaps',
        urduTitle: 'ایچ آر سوالات اور وقفے کی وضاحت',
        durationMinutes: 18,
        urduExplanation:
          'HR راؤنڈ میں پرانی نوکری چھوڑنے یا وقفے (Gap) کے بارے میں صاف گوئی اور مثبت انداز اختیار کریں۔ یہ بتائیں کہ اس وقفے میں آپ نے کون سی نئی مہارت سیکھی اور اب آپ مکمل طور پر تیار ہیں۔',
        englishKeyLines: [
          'During that period, I focused on upgrading my practical skills in [Skill].',
          'I am grateful for my previous experience and ready for long-term growth here.',
          'I prefer healthy teamwork and transparent communication.',
        ],
        practiceExercise: 'اپنے کسی کیریئر وقفے یا تبدیلی کا مثبت 2 سطری جواب تیار کریں۔',
      },
      {
        lessonNumber: 7,
        title: 'Salary Discussion & Smart Negotiation Scripts',
        urduTitle: 'تنخواہ پر اعتماد سے بات کرنے کا طریقہ',
        durationMinutes: 20,
        urduExplanation:
          'تنخواہ پوچھی جائے تو گھبرائیں نہیں اور بالکل کم رقم بھی نہ بولیں۔ پہلے مارکیٹ کی معقول رینج بتائیں اور اپنی مہارت، ذمہ داری اور سیکھنے کی رفتار کے مطابق پراعتماد بات کریں۔',
        englishKeyLines: [
          'I am looking for a competitive package between [X] and [Y] based on market norms.',
          'My priority is the right long-term fit where my performance brings strong value.',
          'Could you share the compensation band budgeted for this position?',
        ],
        practiceExercise: 'اپنے شہر اور مہارت کے مطابق اپنی کم از کم اور مناسب سیلری رینج طے کریں۔',
      },
      {
        lessonNumber: 8,
        title: 'Body Language, Eye Contact & Voice Confidence',
        urduTitle: 'باڈی لینگویج، آواز اور پراعتماد انداز',
        durationMinutes: 16,
        urduExplanation:
          'آپ کے الفاظ سے زیادہ آپ کا انداز بولتا ہے۔ سیدھا بیٹھیں، ہاتھ پرسکون رکھیں، بات کرتے وقت آنکھوں یا کیمرے کی طرف دیکھیں، اور تیز دوڑنے کے بجائے ٹھہر ٹھہر کر بات کریں۔',
        englishKeyLines: [
          'Pause for 1 second before answering — calm silence looks executive.',
          'Maintain open posture and a natural welcoming expression.',
          'End sentences with steady tone rather than rising uncertainty.',
        ],
        practiceExercise: 'اپنے فون کی ویڈیو آن کر کے 1 منٹ خود کو دیکھتے ہوئے اپنا تعارف ریکارڈ کریں۔',
      },
      {
        lessonNumber: 9,
        title: 'Online Video & Remote Interview Readiness',
        urduTitle: 'آن لائن ویڈیو انٹرویو کے اصول',
        durationMinutes: 15,
        urduExplanation:
          'ویڈیو انٹرویو میں روشنی آپ کے چہرے کے سامنے سے ہونی چاہیے، پیچھے صاف دیوار ہو، شور نہ ہو، اور بیک اپ انٹرنیٹ تیار ہو۔ اسکرین پر نیچے دیکھنے کے بجائے کیمرے کی آنکھ میں دیکھیں۔',
        englishKeyLines: [
          'Keep notifications muted and background tidy before joining the call.',
          'Use clear earphones/mic so there is zero echo.',
          'Keep a small notepad beside you for key points.',
        ],
        practiceExercise: 'اپنے کمرے میں ویڈیو کال کا زاویہ اور روشنی چیک کر کے بہترین جگہ منتخب کریں۔',
      },
      {
        lessonNumber: 10,
        title: 'Smart Closing Questions & Follow-Up Message',
        urduTitle: 'انٹرویو کے آخر میں پوچھنے والے سوالات',
        durationMinutes: 16,
        urduExplanation:
          'انٹرویو کے آخر میں سوال پوچھنے کا موقع ملے تو ضرور اچھا سوال کریں۔ اور انٹرویو کے چند گھنٹوں بعد شائستہ Thank-You پیغام بھیجنا آپ کو 80% دیگر امیدواروں سے ممتاز بنا دیتا ہے۔',
        englishKeyLines: [
          'What does success in the first 90 days look like for this role?',
          'What is the next step in your selection timeline?',
          'Thank you again for a thoughtful conversation today — I truly appreciate the opportunity.',
        ],
        practiceExercise: 'Sania AI چیٹ کھول کر آج اپنا ایک مکمل فرضی انٹرویو (Mock Interview) دیں!',
      },
    ],
  },
};
