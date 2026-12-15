export type CourseSlug =
  | 'english-speaking'
  | 'computer-basics'
  | 'cv-making'
  | 'interview-preparation';

export interface CourseSyllabusOutline {
  lessonNumber: number;
  title: string;
  urduTitle: string;
  durationMinutes: number;
}

export interface PublicCourseSummary {
  slug: CourseSlug;
  title: string;
  urduTitle: string;
  tagline: string;
  urduTagline: string;
  pricePKR: number;
  lessonsCount: number;
  durationLabel: string;
  level: string;
  whatYouWillLearn: string[];
  lessonOutlines: CourseSyllabusOutline[];
}

export const PUBLIC_COURSES: PublicCourseSummary[] = [
  {
    slug: 'english-speaking',
    title: 'English Speaking',
    urduTitle: 'انگلش اسپیکنگ کورس',
    tagline: 'Speak clear, confident English for jobs, remote clients, and interviews — taught in easy Urdu.',
    urduTagline: 'نوکری، آن لائن کام اور انٹرویو کے لیے آسان اردو میں اعتماد کے ساتھ انگلش بولنا سیکھیں۔',
    pricePKR: 1500,
    lessonsCount: 12,
    durationLabel: '12 Lessons · Self-Paced',
    level: 'Beginner to Confident',
    whatYouWillLearn: [
      'Rozmarrah aur office ki aam bol-chaal (Daily & workplace English in Urdu)',
      'Bina jhijhak apna taaruf aur kaam samjhane ka tariqa',
      'Client calls, Zoom meetings, aur formal emails ke ready-to-use jumle',
      'Tenses ki aam ghaltiyan door karke saaf jumle banana',
      'Interview aur job application mein fluent English bolne ki practice',
      '12 practical speaking drills aur dialogue scripts',
    ],
    lessonOutlines: [
      { lessonNumber: 1, title: 'Confident Greetings & First Impressions', urduTitle: 'پراعتماد سلام اور پہلا تاثر', durationMinutes: 15 },
      { lessonNumber: 2, title: 'Simple Sentence Structure (Present, Past, Future)', urduTitle: 'آسان جملے بنانے کا طریقہ', durationMinutes: 20 },
      { lessonNumber: 3, title: 'Talking About Your Daily Routine & Work', urduTitle: 'اپنے روزمرہ اور کام کا بیان', durationMinutes: 18 },
      { lessonNumber: 4, title: 'Polite Requests & Professional Manners', urduTitle: 'شائستہ گزارش اور پیشہ ورانہ انداز', durationMinutes: 15 },
      { lessonNumber: 5, title: 'Office & Workplace Vocabulary You Actually Need', urduTitle: 'دفتر اور کام کی ضروری انگلش', durationMinutes: 20 },
      { lessonNumber: 6, title: 'Speaking Clearly on Audio & Video Calls', urduTitle: 'آڈیو اور ویڈیو کال پر صاف گفتگو', durationMinutes: 18 },
      { lessonNumber: 7, title: 'Writing Clear Professional Messages & Emails', urduTitle: 'پیشہ ورانہ میسجز اور ای میل لکھنا', durationMinutes: 20 },
      { lessonNumber: 8, title: 'Answering Client Questions Smoothly', urduTitle: 'کلائنٹ کے سوالوں کا مؤثر جواب', durationMinutes: 18 },
      { lessonNumber: 9, title: 'Common Grammar Mistakes Pakistanis Make (And Fixes)', urduTitle: 'عام گرامر غلطیاں اور درستگی', durationMinutes: 22 },
      { lessonNumber: 10, title: 'Handling Difficult Conversations Calmly', urduTitle: 'مشکل گفتگو کو پرسکون انداز میں سنبھالنا', durationMinutes: 16 },
      { lessonNumber: 11, title: 'English for Job Interviews & Self-Introduction', urduTitle: 'انٹرویو اور تعارف کے لیے انگلش', durationMinutes: 25 },
      { lessonNumber: 12, title: '7-Day Spoken English Fluency Challenge', urduTitle: '7 دن کی روزانہ اسپیکنگ پریکٹس', durationMinutes: 20 },
    ],
  },
  {
    slug: 'computer-basics',
    title: 'Computer Basics',
    urduTitle: 'کمپیوٹر بیسکس کورس',
    tagline: 'Master essential office computer skills, Word, Excel, Email, and online safety from scratch.',
    urduTagline: 'دفتر اور آن لائن کام کے لیے کمپیوٹر، ورڈ، ایکسل، ای میل اور اکاؤنٹ سیفٹی صفر سے سیکھیں۔',
    pricePKR: 1500,
    lessonsCount: 10,
    durationLabel: '10 Lessons · Practical Office Skills',
    level: 'Complete Beginner',
    whatYouWillLearn: [
      'Computer aur laptop chalane ke tamam buniyadi tools aur shortcuts',
      'Files, folders, aur PDF documents sahi tarah manage aur save karna',
      'Microsoft Word aur Google Docs mein clean letters, reports aur applications banana',
      'Excel aur Google Sheets mein hisaab-kitaab, formulas aur tables banana',
      'Professional Email bhejna, attachments lagana aur online forms bharna',
      'Fraud, fake links, OTP/PIN scams se apna account 100% mehfooz rakhna',
    ],
    lessonOutlines: [
      { lessonNumber: 1, title: 'Understanding Hardware, Keyboard & Fast Typing Habits', urduTitle: 'کمپیوٹر، کی بورڈ اور ٹائپنگ کی بنیاد', durationMinutes: 18 },
      { lessonNumber: 2, title: 'Windows Desktop, Files & Folder Organization', urduTitle: 'فائلیں اور فولڈرز محفوظ ترتیب سے رکھنا', durationMinutes: 16 },
      { lessonNumber: 3, title: 'Essential Keyboard Shortcuts That Save Hours', urduTitle: 'وقت بچانے والے ضروری شارٹ کٹس', durationMinutes: 14 },
      { lessonNumber: 4, title: 'Microsoft Word & Google Docs: Formatting Documents', urduTitle: 'ورڈ اور گوگل ڈاکس میں پروفیشنل دستاویزات', durationMinutes: 24 },
      { lessonNumber: 5, title: 'Microsoft Excel Basics: Sheets, SUM & Everyday Formulas', urduTitle: 'ایکسل میں حساب کتاب اور آسان فارمولے', durationMinutes: 25 },
      { lessonNumber: 6, title: 'Creating & Reading PDF Files Cleanly', urduTitle: 'پی ڈی ایف فائل بنانا اور ایڈٹ کرنا', durationMinutes: 15 },
      { lessonNumber: 7, title: 'Professional Email Writing & Attachment Rules', urduTitle: 'پروفیشنل ای میل اور فائل اٹیچمنٹ', durationMinutes: 18 },
      { lessonNumber: 8, title: 'Google Drive & Cloud Backup So Data Never Gets Lost', urduTitle: 'گوگل ڈرائیو پر ڈیٹا محفوظ رکھنا', durationMinutes: 16 },
      { lessonNumber: 9, title: 'Filling Online Job Forms & Uploading Documents', urduTitle: 'آن لائن جاب فارم اور دستاویزات اپلوڈ کرنا', durationMinutes: 18 },
      { lessonNumber: 10, title: 'Account Safety: Passwords, OTP & Anti-Scam Protection', urduTitle: 'آن لائن سیفٹی اور فراڈ سے بچاؤ', durationMinutes: 20 },
    ],
  },
  {
    slug: 'cv-making',
    title: 'CV Making',
    urduTitle: 'سی وی میکنگ کورس',
    tagline: 'Learn how to build high-converting, ATS-friendly CVs that get shortlisted in Pakistan and abroad.',
    urduTagline: 'ایسی پروفیشنل اور ATS فرینڈلی سی وی بنانا سیکھیں جو پاکستان اور بیرون ملک شارٹ لسٹ ہو۔',
    pricePKR: 1000,
    lessonsCount: 8,
    durationLabel: '8 Lessons · Templates Included',
    level: 'All Job Seekers',
    whatYouWillLearn: [
      'Recruiters aur ATS software CV kaise check karte hain (5-second test)',
      'CV ke top par strong Professional Summary aur Headline likhna',
      'Experience kam ho ya zyada — apni skills ko strong points mein likhna',
      'Freshers aur students ke liye bina experience ke behtareen CV banana',
      'Wo 7 ghaltiyan jin ki wajah se achi CV reject ho jati hai',
      'International remote aur Gulf jobs ke liye CV customize karne ka tariqa',
    ],
    lessonOutlines: [
      { lessonNumber: 1, title: 'Why Most CVs Get Rejected in 6 Seconds', urduTitle: 'اکثر سی وی چند سیکنڈ میں کیوں مسترد ہوتی ہیں', durationMinutes: 15 },
      { lessonNumber: 2, title: 'Clean ATS Structure vs Fancy Graphic Templates', urduTitle: 'سادہ اے ٹی ایس ڈیزائن بمقابلہ رنگین سی وی', durationMinutes: 16 },
      { lessonNumber: 3, title: 'Writing a High-Impact Career Summary', urduTitle: 'مؤثر پروفیشنل سمری لکھنے کا طریقہ', durationMinutes: 18 },
      { lessonNumber: 4, title: 'Turning Simple Duties Into Achievement Bullets', urduTitle: 'عام کام کو بڑی کامیابی کے طور پر لکھنا', durationMinutes: 22 },
      { lessonNumber: 5, title: 'CV Strategy for Freshers & Career Switchers', urduTitle: 'فریشرز اور نئے امیدواروں کے لیے سی وی', durationMinutes: 18 },
      { lessonNumber: 6, title: 'Choosing Keywords Straight From Job Descriptions', urduTitle: 'جاب اشتہار سے صحیح الفاظ سی وی میں شامل کرنا', durationMinutes: 18 },
      { lessonNumber: 7, title: 'Cover Message & Email Script When Applying', urduTitle: 'اپلائی کرتے وقت ساتھ بھیجنے والا تعارفی پیغام', durationMinutes: 15 },
      { lessonNumber: 8, title: 'Final 10-Point CV Quality Audit Checklist', urduTitle: 'بھیجنے سے پہلے 10 نکاتی فائنل چیک لسٹ', durationMinutes: 14 },
    ],
  },
  {
    slug: 'interview-preparation',
    title: 'Interview Preparation',
    urduTitle: 'انٹرویو کی تیاری کورس',
    tagline: 'Complete Urdu + English mastery for HR rounds, salary talks, body language, and real job offers.',
    urduTagline: 'HR سوالات، تنخواہ پر بات چیت، باڈی لینگویج اور جاب آفر حاصل کرنے کی مکمل ٹریننگ۔',
    pricePKR: 1000,
    lessonsCount: 10,
    durationLabel: '10 Lessons · Urdu + English Scripts',
    level: 'Freshers & Experienced',
    whatYouWillLearn: [
      '"Tell me about yourself" ka 60-second winning jawab Urdu + English mein',
      'STAR method ke zariye mushkil sawalat ka professional jawab dena',
      'HR rounds aur salary negotiation mein apna haq aur package behtar karwana',
      'Weakness aur employment gap jaise tricky sawalon ko smartly handle karna',
      'Online video interview aur in-person interview ki poori tayari aur body language',
      'Interview khatam hone par interviewer se poochne wale smart sawal',
    ],
    lessonOutlines: [
      { lessonNumber: 1, title: 'Before the Interview: Research & Preparation Plan', urduTitle: 'انٹرویو سے پہلے مکمل تحقیق اور تیاری', durationMinutes: 15 },
      { lessonNumber: 2, title: 'Mastering Self-Introduction (Urdu & English Blueprint)', urduTitle: 'اپنا تعارف کرانے کا بہترین فارمولا', durationMinutes: 20 },
      { lessonNumber: 3, title: 'Top Common Questions & How Recruiters Score You', urduTitle: 'عام سوالات اور نمبر ملنے کا معیار', durationMinutes: 22 },
      { lessonNumber: 4, title: 'The STAR Method for Behavioral Questions', urduTitle: 'تجرباتی سوالات کے لیے اسٹار فارمولا', durationMinutes: 20 },
      { lessonNumber: 5, title: 'Handling Strengths, Weaknesses & Mistakes', urduTitle: 'خوبیوں، کمزوریوں اور غلطیوں کے جوابات', durationMinutes: 18 },
      { lessonNumber: 6, title: 'HR Questions & Explaining Job Changes or Gaps', urduTitle: 'ایچ آر سوالات اور وقفے کی وضاحت', durationMinutes: 18 },
      { lessonNumber: 7, title: 'Salary Discussion & Smart Negotiation Scripts', urduTitle: 'تنخواہ پر اعتماد سے بات کرنے کا طریقہ', durationMinutes: 20 },
      { lessonNumber: 8, title: 'Body Language, Eye Contact & Voice Confidence', urduTitle: 'باڈی لینگویج، آواز اور پراعتماد انداز', durationMinutes: 16 },
      { lessonNumber: 9, title: 'Online Video & Remote Interview Readiness', urduTitle: 'آن لائن ویڈیو انٹرویو کے اصول', durationMinutes: 15 },
      { lessonNumber: 10, title: 'Smart Closing Questions & Follow-Up Message', urduTitle: 'انٹرویو کے آخر میں پوچھنے والے سوالات', durationMinutes: 16 },
    ],
  },
];

export interface InterviewKitQaItem {
  id: string;
  category: 'common' | 'hr';
  questionEnglish: string;
  questionUrdu: string;
  whyAskedUrdu: string;
  bestAnswerUrdu: string;
  bestAnswerEnglish: string;
  mistakeToAvoidUrdu: string;
}

export const INTERVIEW_KIT_QAS: InterviewKitQaItem[] = [
  {
    id: 'iq_common_1',
    category: 'common',
    questionEnglish: '01. Tell me about yourself.',
    questionUrdu: 'اپنے بارے میں بتائیں۔',
    whyAskedUrdu: 'انٹرویو لینے والا دیکھنا چاہتا ہے کہ آپ مختصر، صاف اور کام کے مطابق اپنا تعارف کرا سکتے ہیں یا نہیں۔',
    bestAnswerUrdu:
      'اپنا تعارف 3 حصوں میں دیں: (1) آپ کا موجودہ یا حالیہ کام اور اہم مہارت، (2) آپ کا پچھلا تجربہ یا تعلیم جو اس نوکری سے جڑی ہے، (3) آپ اس کمپنی میں کیا بہتری لا سکتے ہیں۔ ذاتی خاندانی تفصیلات کے بجائے اپنی مہارت پر توجہ دیں۔',
    bestAnswerEnglish:
      'I am a dedicated professional with hands-on experience in [Your Field]. Over the past [X years / my training], I have focused on delivering accurate work on time and supporting team goals through [Key Skill 1] and [Key Skill 2]. I am excited about this role because my practical background matches your team’s daily priorities.',
    mistakeToAvoidUrdu: 'لمبی ذاتی کہانی سنانا یا صرف سی وی پڑھ کر سنا دینا۔',
  },
  {
    id: 'iq_common_2',
    category: 'common',
    questionEnglish: '02. Why should we hire you?',
    questionUrdu: 'ہم آپ کو دوسری امیدواروں پر ترجیح کیوں دیں؟',
    whyAskedUrdu: 'کمپنی جاننا چاہتی ہے کہ آپ کی موجودگی سے ان کا کون سا مسئلہ حل ہوگا۔',
    bestAnswerUrdu:
      'اپنی 2 یا 3 ایسی خوبیاں بتائیں جو اس جاب کے اشتہار میں مانگی گئی ہیں، اور ساتھ ایک عملی مثال دیں کہ آپ وقت کی پابندی، صفائی اور ذمہ داری سے کام پورا کرتے ہیں۔',
    bestAnswerEnglish:
      'You should select me because I combine reliability, fast learning, and direct experience in the core tasks this role requires. I verify my work carefully before submission, communicate updates clearly, and stay calm under tight deadlines.',
    mistakeToAvoidUrdu: 'یہ کہنا کہ "مجھے پیسوں کی سخت ضرورت ہے" — اس کے بجائے کمپنی کو ملنے والا فائدہ بتائیں۔',
  },
  {
    id: 'iq_common_3',
    category: 'common',
    questionEnglish: '03. What are your greatest strengths?',
    questionUrdu: 'آپ کی سب سے بڑی خوبیاں کیا ہیں؟',
    whyAskedUrdu: 'وہ جاننا چاہتے ہیں کہ آپ اپنے کس ہنر پر سب سے زیادہ بھروسہ کرتے ہیں۔',
    bestAnswerUrdu:
      'صرف 2 مضبوط خوبیاں بتائیں، جیسے "ذمہ داری سے کام وقت پر مکمل کرنا" اور "لوگوں یا کلائنٹس سے شائستہ گفتگو" — اور ہر خوبی کے ساتھ ایک چھوٹی مثال ضرور دیں۔',
    bestAnswerEnglish:
      'My strongest skills are structured organization and clear communication. I break larger tasks into daily priorities so nothing is missed, and I keep clients or managers informed early if anything needs attention.',
    mistakeToAvoidUrdu: 'بغیر کسی مثال کے 10 خوبیاں گنوا دینا۔',
  },
  {
    id: 'iq_common_4',
    category: 'common',
    questionEnglish: '04. What is your biggest weakness?',
    questionUrdu: 'آپ کی سب سے بڑی کمزوری کیا ہے؟',
    whyAskedUrdu: 'کمپنی دیکھتی ہے کہ آپ خود کو کتنا جانتے ہیں اور اپنی کمی کو کیسے سدھارتے ہیں۔',
    bestAnswerUrdu:
      'ایسی چھوٹی پیشہ ورانہ عادت بتائیں جو کام خراب نہ کرے (مثلاً کام کو بار بار چیک کرنے میں تھوڑا وقت لگ جانا) اور فوراً یہ بھی بتائیں کہ اب آپ نے اسے بہتر کرنے کے لیے کیا طریقہ اپنایا ہے۔',
    bestAnswerEnglish:
      'Earlier, I used to spend extra time double-checking minor details on every document. Now I follow a concise 3-step checklist with clear time blocks so my accuracy stays high without slowing down delivery.',
    mistakeToAvoidUrdu: 'یہ کہنا کہ "مجھ میں کوئی کمزوری نہیں" یا "مجھے غصہ بہت آتا ہے۔"',
  },
  {
    id: 'iq_common_5',
    category: 'common',
    questionEnglish: '05. How do you handle work pressure or tight deadlines?',
    questionUrdu: 'آپ دباؤ یا کم وقت میں کام کیسے سنبھالتے ہیں؟',
    whyAskedUrdu: 'پتہ چلانا کہ ہنگامی صورت حال میں آپ گھبراتے تو نہیں۔',
    bestAnswerUrdu:
      'بتائیں کہ دباؤ میں آپ کام کو چھوٹے حصوں میں بانٹتے ہیں، سب سے ضروری کام پہلے کرتے ہیں، اور خاموش رہنے کے بجائے ٹیم کو وقت پر اپڈیٹ دیتے رہتے ہیں۔',
    bestAnswerEnglish:
      'When deadlines are tight, I stay calm, list all tasks by urgency, focus on one priority at a time without distractions, and confirm clear expectations with my supervisor early.',
    mistakeToAvoidUrdu: 'یہ کہنا کہ "میں دباؤ میں کام نہیں کر سکتا۔"',
  },
  {
    id: 'iq_common_6',
    category: 'common',
    questionEnglish: '06. Where do you see yourself in 3 years?',
    questionUrdu: 'اگلے 3 سال میں آپ خود کو کہاں دیکھتے ہیں؟',
    whyAskedUrdu: 'کمپنی چیک کرتی ہے کہ آپ سنجیدہ ہیں اور کچھ عرصہ ان کے ساتھ کام کرنا چاہتے ہیں۔',
    bestAnswerUrdu:
      'بتائیں کہ پہلے آپ اس رول میں مکمل مہارت حاصل کرنا چاہتے ہیں، پھر زیادہ ذمہ داریاں سنبھال کر کمپنی کی ترقی کا حصہ بننا چاہتے ہیں۔',
    bestAnswerEnglish:
      'In the next three years, I aim to master this role, become a dependable senior contributor in your team, and take on larger projects while helping new team members grow.',
    mistakeToAvoidUrdu: 'یہ کہنا کہ "میں چند ماہ بعد اپنی الگ کمپنی کھول لوں گا۔"',
  },
  {
    id: 'iq_hr_1',
    category: 'hr',
    questionEnglish: '01. What are your salary expectations?',
    questionUrdu: 'آپ کی تنخواہ کی توقع کتنی ہے؟',
    whyAskedUrdu: 'HR چیک کرتا ہے کہ آپ کا مطالبہ کمپنی کے بجٹ اور مارکیٹ کے مطابق ہے یا نہیں۔',
    bestAnswerUrdu:
      'پہلے مارکیٹ ریٹ جانچ کر ایک معقول رینج بتائیں، اور یہ واضح کریں کہ آپ کام سیکھنے اور کارکردگی کی بنیاد پر گفتگو کے لیے تیار ہیں۔',
    bestAnswerEnglish:
      'Based on my skills and current market standards for this role, I am looking for a fair package in the range of [Min – Max], and I am open to discussing overall growth and performance benefits.',
    mistakeToAvoidUrdu: 'پہلے ہی جملے میں ضد کرنا یا بغیر سوچے بہت زیادہ یا بہت کم رقم بول دینا۔',
  },
  {
    id: 'iq_hr_2',
    category: 'hr',
    questionEnglish: '02. Why did you leave your last job (or why a gap)?',
    questionUrdu: 'آپ نے پچھلی نوکری کیوں چھوڑی (یا کام میں وقفہ کیوں آیا)؟',
    whyAskedUrdu: 'HR دیکھتا ہے کہ آپ پرانی جگہ کے بارے میں منفی بات تو نہیں کرتے۔',
    bestAnswerUrdu:
      'پرانے باس یا کمپنی کی برائی ہرگز نہ کریں۔ سادہ اور مثبت وجہ بتائیں جیسے بہتر سیکھنے کے مواقع، کیریئر گروتھ، یا خاندانی/تعلیمی مصروفیت جو اب مکمل ہو چکی ہے۔',
    bestAnswerEnglish:
      'I am grateful for the experience I gained there, and now I am ready for a role where I can take on broader responsibilities and continue growing professionally.',
    mistakeToAvoidUrdu: 'پچھلے منیجر یا ساتھیوں کی شکایت یا غیبت کرنا۔',
  },
  {
    id: 'iq_hr_3',
    category: 'hr',
    questionEnglish: '03. How do you handle disagreement with a teammate or manager?',
    questionUrdu: 'اگر کسی ساتھی یا منیجر سے اختلاف ہو جائے تو آپ کیا کرتے ہیں؟',
    whyAskedUrdu: 'ٹیم ورک اور صبر جانچنے کے لیے۔',
    bestAnswerUrdu:
      'بتائیں کہ آپ ذاتی بحث کے بجائے بات غور سے سنتے ہیں، حقائق سامنے رکھتے ہیں، اور مشترکہ مقصد یعنی کام کی بہتری کے مطابق حل نکالتے ہیں۔',
    bestAnswerEnglish:
      'I listen patiently first to understand their point of view, discuss the facts respectfully in private rather than arguing, and focus on whichever solution delivers the best outcome for the team.',
    mistakeToAvoidUrdu: 'یہ کہنا کہ "میری بات ہمیشہ صحیح ہوتی ہے۔"',
  },
  {
    id: 'iq_hr_4',
    category: 'hr',
    questionEnglish: '04. Are you comfortable with online/remote shifts or flexible hours?',
    questionUrdu: 'کیا آپ آن لائن کام یا مقررہ شفٹ کے اوقات میں کام کر سکتے ہیں؟',
    whyAskedUrdu: 'آپ کی دستیابی اور وقت کی پابندی پکی کرنے کے لیے۔',
    bestAnswerUrdu:
      'صاف ہاں یا اپنی اصل دستیابی بتائیں، اور یقین دلائیں کہ آپ کے پاس پرامن جگہ، انٹرنیٹ اور وقت پر کام شروع کرنے کا انتظام موجود ہے۔',
    bestAnswerEnglish:
      'Yes, I have a reliable workspace setup and am fully comfortable maintaining punctual attendance and responsive communication during the required shift hours.',
    mistakeToAvoidUrdu: 'جھوٹا وعدہ کرنا جو بعد میں نبھا نہ سکیں۔',
  },
  {
    id: 'iq_hr_5',
    category: 'hr',
    questionEnglish: '05. How soon can you join if selected?',
    questionUrdu: 'اگر آپ منتخب ہو جائیں تو کب جوائن کر سکتے ہیں؟',
    whyAskedUrdu: 'کمپنی جوائننگ کی تاریخ طے کرنا چاہتی ہے۔',
    bestAnswerUrdu:
      'اگر آپ فوری دستیاب ہیں تو کہیں کہ میں فوراً یا 1–2 دن میں جوائن کر سکتا ہوں؛ اگر پرانی جگہ نوٹس دینا ہے تو ایماندارانہ تاریخ بتائیں۔',
    bestAnswerEnglish:
      'I am available to start immediately once formalities are finalized (or after a brief handover period of [X days] so my previous commitments close responsibly).',
    mistakeToAvoidUrdu: 'مبہم جواب دینا جیسے "دیکھیں گے، سوچ کر بتاؤں گا۔"',
  },
  {
    id: 'iq_hr_6',
    category: 'hr',
    questionEnglish: '06. Do you have any questions for us?',
    questionUrdu: 'کیا آپ ہم سے کوئی سوال پوچھنا چاہتے ہیں؟',
    whyAskedUrdu: 'یہ چیک کرنے کے لیے کہ آپ واقعی اس جاب میں دلچسپی رکھتے ہیں۔',
    bestAnswerUrdu:
      'کبھی "نہیں، کوئی سوال نہیں" نہ کہیں۔ 1 یا 2 اچھے سوال پوچھیں، جیسے پہلے 30 دنوں میں مجھ سے کیا کام متوقع ہوگا یا ٹیم کا کام کرنے کا انداز کیسا ہے۔',
    bestAnswerEnglish:
      'Yes, thank you! What does strong performance look like in the first 90 days for this role, and what is the main priority the team is focusing on right now?',
    mistakeToAvoidUrdu: 'پہلا ہی سوال چھٹیوں یا جلدی گھر جانے کا پوچھنا۔',
  },
];

export interface SelfIntroTemplate {
  id: string;
  label: string;
  labelUrdu: string;
  englishScript: string;
  urduScript: string;
}

export const SELF_INTRO_TEMPLATES: SelfIntroTemplate[] = [
  {
    id: 'intro_fresher',
    label: 'Fresher / Recent Graduate',
    labelUrdu: 'فریشر / نیا امیدوار',
    englishScript:
      'Assalam o Alaikum and thank you for this opportunity. My name is [Your Name], and I am from [Your City]. I have completed [Your Education/Training] and developed strong practical skills in [Skill 1] and [Skill 2]. During my projects, I practiced maintaining high accuracy and meeting every deadline. I am eager to start my career with your organization, learn fast, and contribute responsibly from Day 1.',
    urduScript:
      'السلام علیکم! اس موقع کے لیے آپ کا شکریہ۔ میرا نام [آپ کا نام] ہے اور میرا تعلق [آپ کا شہر] سے ہے۔ میں نے [اپنی تعلیم/کورس] مکمل کیا ہے اور [مہارت 1] اور [مہارت 2] میں عملی مہارت حاصل کی ہے۔ میں وقت کی پابندی اور صفائی سے کام کرنے پر یقین رکھتا/رکھتی ہوں اور پہلے دن سے محنت اور سیکھنے کے جذبے کے ساتھ آپ کی ٹیم کا مفید حصہ بننا چاہتا/چاہتی ہوں۔',
  },
  {
    id: 'intro_experienced',
    label: 'Experienced Professional',
    labelUrdu: 'تجربہ کار امیدوار',
    englishScript:
      'Hello and thank you for having me. I am [Your Name] from [Your City], with [X Years] of experience in [Your Field]. In my previous role, I handled [Main Responsibility] and improved work efficiency through consistent follow-through and clear team communication. I am now looking for a growth-focused role where my experience in [Core Skill] can directly help your team reach its goals.',
    urduScript:
      'السلام علیکم اور وقت دینے کا شکریہ۔ میرا نام [آپ کا نام] ہے، تعلق [آپ کا شہر] سے ہے، اور مجھے [اپنا شعبہ] میں [تعداد] سال کا عملی تجربہ ہے۔ پچھلے کام میں میری ذمہ داری [بنیادی ذمہ داری] سنبھالنا تھی جہاں میں نے وقت پر اور معیاری کام کی فراہمی کو یقینی بنایا۔ اب میں اپنی اس مہارت کے ساتھ آپ کے ادارے میں مزید بہتر نتائج دینا چاہتا/چاہتی ہوں۔',
  },
  {
    id: 'intro_remote',
    label: 'Online / Remote Worker',
    labelUrdu: 'آن لائن / گھر سے کام کرنے والے',
    englishScript:
      'Greetings! I am [Your Name], based in [Your City], specializing in [Your Remote Skill]. I work comfortably in remote setups with dependable internet, structured daily reporting, and strong English and Urdu communication. My focus is delivering clean, timely work for clients and teams without requiring constant supervision.',
    urduScript:
      'السلام علیکم! میرا نام [آپ کا نام] ہے اور میں [آپ کا شہر] سے آن لائن کام کرتا/کرتی ہوں۔ میری خاص مہارت [اپنی مہارت] میں ہے۔ میرے پاس کام کے لیے مستقل انٹرنیٹ، پرسکون ماحول اور روزانہ رپورٹ دینے کا مکمل نظم موجود ہے، اور میں بغیر بار بار یاد دہانی کے مقررہ وقت پر معیاری کام مکمل کر کے دیتا/دیتی ہوں۔',
  },
];

export interface ConfidenceTipItem {
  number: string;
  titleUrdu: string;
  titleEnglish: string;
  detailUrdu: string;
}

export const CONFIDENCE_TIPS_URDU: ConfidenceTipItem[] = [
  {
    number: '01',
    titleUrdu: 'آہستہ اور واضح بولیں',
    titleEnglish: 'Speak Calmly & Clearly',
    detailUrdu: 'جلدی بولنے سے گھبراہٹ ظاہر ہوتی ہے۔ ہر سوال کے بعد 1 سے 2 سیکنڈ رک کر سوچیں، پھر پرسکون آواز میں جواب شروع کریں۔',
  },
  {
    number: '02',
    titleUrdu: 'سیدھا بیٹھیں اور نظر ملا کر بات کریں',
    titleEnglish: 'Posture & Steady Eye Contact',
    detailUrdu: 'کمر سیدھی رکھیں، کندھے ڈھیلے نہ چھوڑیں اور چہرے پر ہلکی مسکراہٹ رکھیں۔ آن لائن انٹرویو ہو تو کیمرے کے لینز کی طرف دیکھ کر بات کریں۔',
  },
  {
    number: '03',
    titleUrdu: 'آئینے کے سامنے 3 منٹ روز پریکٹس کریں',
    titleEnglish: 'Daily 3-Minute Mirror Rehearsal',
    detailUrdu: 'انٹرویو سے پہلے اپنا تعارف کم از کم 5 بار اونچی آواز میں بول کر مشق کریں۔ دماغ پہلے سے تیار ہو تو زبان نہیں اٹکتی۔',
  },
  {
    number: '04',
    titleUrdu: 'اگر کوئی سوال سمجھ نہ آئے تو ادب سے دوبارہ پوچھیں',
    titleEnglish: 'Clarify Politely Instead of Guessing',
    detailUrdu: 'اندازے سے غلط جواب دینے کے بجائے کہیں: "Sorry, could you please clarify the question once?" یہ پیشہ ورانہ اعتماد کی نشانی ہے۔',
  },
  {
    number: '05',
    titleUrdu: 'جواب نہ آنے پر جھوٹ نہ بولیں',
    titleEnglish: 'Be Honest When Unsure',
    detailUrdu: 'اگر کوئی ٹیکنیکل بات نہیں آتی تو سچائی سے کہیں کہ فی الحال یہ نہیں آتا لیکن میں اسے جلد سیکھنے کی صلاحیت رکھتا/رکھتی ہوں۔',
  },
  {
    number: '06',
    titleUrdu: 'صاف ستھرا اور سادہ پیشہ ورانہ لباس پہنیں',
    titleEnglish: 'Clean, Neat Attire',
    detailUrdu: 'چاہے دفتر میں انٹرویو ہو یا گھر سے ویڈیو کال، صاف استری شدہ سادہ لباس آپ کے اندر خود بخود اعتماد پیدا کرتا ہے۔',
  },
  {
    number: '07',
    titleUrdu: 'کمپنی کے کام کا نام اور مقصد پہلے پڑھ کر جائیں',
    titleEnglish: 'Know What the Company Does',
    detailUrdu: 'انٹرویو سے 15 منٹ پہلے کمپنی کی ویب سائٹ یا جاب ڈسکرپشن دوبارہ پڑھ لیں تاکہ آپ ان کے کام کے مطابق جواب دے سکیں۔',
  },
  {
    number: '08',
    titleUrdu: 'انٹرویو کے آخر میں شکریہ ادا کریں',
    titleEnglish: 'Close With Gratitude',
    detailUrdu: 'آخر میں کہیں: "Thank you for your time, I look forward to hearing from you." اچھا اختتام دیرپا اثر چھوڑتا ہے۔',
  },
];

export function formatCourseSlugTitle(slug: CourseSlug): string {
  const found = PUBLIC_COURSES.find((c) => c.slug === slug);
  return found ? found.title : slug;
}
