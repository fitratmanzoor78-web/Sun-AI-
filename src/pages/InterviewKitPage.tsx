import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardCopy,
  Eye,
  EyeOff,
  MessageSquare,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  CONFIDENCE_TIPS_URDU,
  INTERVIEW_KIT_QAS,
  SELF_INTRO_TEMPLATES,
} from '../data/learningCatalog';
import { useMarketplace } from '../context/MarketplaceContext';

type KitTab = 'common' | 'hr' | 'self-intro' | 'tips';

const PRACTICED_KEY = 'sunai_interview_practiced_v1';

function loadPracticedIds(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(PRACTICED_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export const InterviewKitPage: React.FC = () => {
  const { navigateTo, notify, customerNickname } = useMarketplace();
  const [activeTab, setActiveTab] = useState<KitTab>('common');
  const [practiceHideAnswers, setPracticeHideAnswers] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [practicedMap, setPracticedMap] = useState<Record<string, boolean>>(loadPracticedIds);

  // Interactive Self-Intro Personalizer (Urdu + English)
  const [selectedTemplateId, setSelectedTemplateId] = useState(SELF_INTRO_TEMPLATES[0].id);
  const [introName, setIntroName] = useState(customerNickname || '');
  const [introCity, setIntroCity] = useState('');
  const [introSkill, setIntroSkill] = useState('');
  const [introEduOrExp, setIntroEduOrExp] = useState('');

  const filteredQas = useMemo(() => {
    if (activeTab === 'hr') return INTERVIEW_KIT_QAS.filter((q) => q.category === 'hr');
    return INTERVIEW_KIT_QAS.filter((q) => q.category === 'common');
  }, [activeTab]);

  const practicedCount = useMemo(
    () => INTERVIEW_KIT_QAS.filter((q) => practicedMap[q.id]).length,
    [practicedMap]
  );

  function togglePracticed(id: string) {
    setPracticedMap((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(PRACTICED_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }

  function startSaniaPractice(topic?: string) {
    window.dispatchEvent(new CustomEvent('sunai:open-interview-practice', { detail: { topic } }));
  }

  const activeTemplate =
    SELF_INTRO_TEMPLATES.find((t) => t.id === selectedTemplateId) || SELF_INTRO_TEMPLATES[0];

  const personalizedEnglishIntro = useMemo(() => {
    let text = activeTemplate.englishScript;
    if (introName.trim()) text = text.replace(/\[Your Name\]/g, introName.trim());
    if (introCity.trim()) text = text.replace(/\[Your City\]/g, introCity.trim());
    if (introSkill.trim()) {
      text = text
        .replace(/\[Skill 1\] and \[Skill 2\]/g, introSkill.trim())
        .replace(/\[Your Remote Skill\]/g, introSkill.trim())
        .replace(/\[Core Skill\]/g, introSkill.trim())
        .replace(/\[Your Field\]/g, introSkill.trim());
    }
    if (introEduOrExp.trim()) {
      text = text
        .replace(/\[Your Education\/Training\]/g, introEduOrExp.trim())
        .replace(/\[X Years\]/g, introEduOrExp.trim())
        .replace(/\[Main Responsibility\]/g, introEduOrExp.trim());
    }
    return text;
  }, [activeTemplate, introName, introCity, introSkill, introEduOrExp]);

  const personalizedUrduIntro = useMemo(() => {
    let text = activeTemplate.urduScript;
    if (introName.trim()) text = text.replace(/\[آپ کا نام\]/g, introName.trim());
    if (introCity.trim()) text = text.replace(/\[آپ کا شہر\]/g, introCity.trim());
    if (introSkill.trim()) {
      text = text
        .replace(/\[مہارت 1\] اور \[مہارت 2\]/g, introSkill.trim())
        .replace(/\[اپنی مہارت\]/g, introSkill.trim())
        .replace(/\[اپنا شعبہ\]/g, introSkill.trim());
    }
    if (introEduOrExp.trim()) {
      text = text
        .replace(/\[اپنی تعلیم\/کورس\]/g, introEduOrExp.trim())
        .replace(/\[تعداد\]/g, introEduOrExp.trim())
        .replace(/\[بنیادی ذمہ داری\]/g, introEduOrExp.trim());
    }
    return text;
  }, [activeTemplate, introName, introCity, introSkill, introEduOrExp]);

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard?.writeText(text);
      notify(`${label} copied!`, 'success');
    } catch {
      notify('Could not copy automatically — select text manually.', 'error');
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigateTo('/')}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-bold text-zinc-700 hover:border-pink-400 hover:text-pink-600"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Home</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigateTo('/courses')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-bold text-zinc-800 hover:border-pink-400"
          >
            <BookOpen className="h-4 w-4 text-pink-600" />
            <span>Explore Courses</span>
          </button>
          <button
            type="button"
            onClick={() => startSaniaPractice()}
            className="inline-flex items-center gap-2 rounded-xl bg-pink-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-pink-500"
          >
            <MessageSquare className="h-4 w-4" />
            <span>Practice Interview with Sania AI</span>
          </button>
        </div>
      </div>

      {/* Hero Header */}
      <div className="mt-6 rounded-3xl border border-pink-200 bg-gradient-to-br from-zinc-950 via-zinc-900 to-pink-950 p-6 sm:p-9 text-white shadow-xl">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-300">
              SUN AI · Complete Interview Preparation Center
            </p>
            <h1 className="mt-2 font-editorial text-3xl sm:text-4xl font-bold leading-tight">
              Interview Kit in Urdu &amp; English
            </h1>
            <p className="mt-2 text-sm sm:text-base text-zinc-200" dir="rtl">
              نوکری کے انٹرویو کی مکمل تیاری اردو اور انگلش میں — عام سوالات، HR سوالات، اپنا تعارف (Self-Introduction)، اور اعتماد بڑھانے کے اصول۔ پڑھیں، مشق کریں اور Sania AI کے ساتھ لائیو پریکٹس کریں۔
            </p>
          </div>
          <div className="shrink-0 rounded-2xl border border-white/15 bg-white/10 p-4 text-center backdrop-blur">
            <p className="text-[11px] font-bold uppercase tracking-wider text-pink-200">
              Your Practice Progress
            </p>
            <p className="mt-1 font-mono text-2xl font-black text-white">
              {practicedCount} / {INTERVIEW_KIT_QAS.length}
            </p>
            <p className="text-[11px] text-zinc-300">Questions Practiced</p>
            <button
              type="button"
              onClick={() => startSaniaPractice('Full Mock Interview in Urdu and English')}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-pink-600 px-4 py-2 text-xs font-bold text-white hover:bg-pink-500"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Live Mock Interview</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('common')}
            className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
              activeTab === 'common'
                ? 'bg-zinc-950 text-white'
                : 'border border-zinc-200 bg-white text-zinc-700 hover:border-pink-400'
            }`}
          >
            Common Questions (6)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hr')}
            className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
              activeTab === 'hr'
                ? 'bg-zinc-950 text-white'
                : 'border border-zinc-200 bg-white text-zinc-700 hover:border-pink-400'
            }`}
          >
            HR Questions (6)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('self-intro')}
            className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
              activeTab === 'self-intro'
                ? 'bg-pink-600 text-white'
                : 'border border-zinc-200 bg-white text-zinc-700 hover:border-pink-400'
            }`}
          >
            Self-Introduction (Urdu + English)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tips')}
            className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
              activeTab === 'tips'
                ? 'bg-emerald-600 text-white'
                : 'border border-zinc-200 bg-white text-zinc-700 hover:border-emerald-400'
            }`}
          >
            Confidence Tips (Urdu)
          </button>
        </div>

        {(activeTab === 'common' || activeTab === 'hr') && (
          <button
            type="button"
            onClick={() => setPracticeHideAnswers((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
              practiceHideAnswers
                ? 'border-pink-500 bg-pink-50 text-pink-700'
                : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
            }`}
          >
            {practiceHideAnswers ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            <span>{practiceHideAnswers ? 'Practice Mode ON (Answers Hidden)' : 'Enable Practice Mode'}</span>
          </button>
        )}
      </div>

      {/* Tab 1 & 2: Common & HR Q&As */}
      {(activeTab === 'common' || activeTab === 'hr') && (
        <div className="mt-6 space-y-5">
          {filteredQas.map((qa) => {
            const isAnswerVisible = !practiceHideAnswers || Boolean(revealedIds[qa.id]);
            const isDone = Boolean(practicedMap[qa.id]);
            return (
              <div
                key={qa.id}
                className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-md bg-pink-50 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-pink-700">
                      {qa.category === 'hr' ? 'HR Interview Round' : 'Common Interview Question'}
                    </span>
                    <h2 className="mt-2 text-lg sm:text-xl font-extrabold text-zinc-950">
                      {qa.questionEnglish}
                    </h2>
                    <p className="mt-1 text-base font-bold text-pink-700" dir="rtl">
                      {qa.questionUrdu}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => togglePracticed(qa.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border ${
                        isDone
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-emerald-400'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{isDone ? 'Practiced' : 'Mark Practiced'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startSaniaPractice(qa.questionEnglish)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-3 py-1.5 text-xs font-bold text-white hover:bg-zinc-800"
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-pink-400" />
                      <span>Practice with Sania</span>
                    </button>
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-zinc-100 bg-zinc-50 p-3 text-xs sm:text-sm text-zinc-700" dir="rtl">
                  <strong className="text-zinc-950">یہ سوال کیوں پوچھا جاتا ہے:</strong> {qa.whyAskedUrdu}
                </div>

                {/* Practice Draft Input */}
                <div className="mt-4">
                  <label className="block text-xs font-bold text-zinc-700">
                    Apna Jawab Practice Karein (Write your own answer before checking):
                  </label>
                  <textarea
                    rows={2}
                    value={draftNotes[qa.id] || ''}
                    onChange={(e) => setDraftNotes((prev) => ({ ...prev, [qa.id]: e.target.value }))}
                    placeholder="Type your practice answer in Urdu or English..."
                    className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs sm:text-sm text-zinc-900 outline-none focus:border-pink-500 focus:bg-white"
                  />
                </div>

                {practiceHideAnswers && !isAnswerVisible ? (
                  <button
                    type="button"
                    onClick={() => setRevealedIds((prev) => ({ ...prev, [qa.id]: true }))}
                    className="mt-3 inline-flex items-center gap-2 rounded-xl bg-pink-600 px-4 py-2 text-xs font-bold text-white hover:bg-pink-500"
                  >
                    <Eye className="h-4 w-4" />
                    <span>Show Best Urdu + English Answer</span>
                  </button>
                ) : (
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4" dir="rtl">
                      <p className="text-xs font-extrabold text-emerald-900">
                        بہترین جواب (اردو رہنمائی):
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed text-zinc-900">
                        {qa.bestAnswerUrdu}
                      </p>
                    </div>
                    <div className="rounded-xl border border-pink-200 bg-pink-50/60 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-pink-900">
                          Best Sample Answer (English):
                        </p>
                        <button
                          type="button"
                          onClick={() => void copyText(qa.bestAnswerEnglish, 'English answer')}
                          className="inline-flex items-center gap-1 rounded-lg border border-pink-200 bg-white px-2 py-1 text-[11px] font-bold text-pink-700 hover:bg-pink-100"
                        >
                          <ClipboardCopy className="h-3 w-3" />
                          <span>Copy</span>
                        </button>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-zinc-900">
                        {qa.bestAnswerEnglish}
                      </p>
                    </div>
                  </div>
                )}

                <p className="mt-3 text-xs text-rose-700 font-semibold" dir="rtl">
                  اس غلطی سے بچیں: {qa.mistakeToAvoidUrdu}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 3: Self-Introduction Urdu + English */}
      {activeTab === 'self-intro' && (
        <div className="mt-6 space-y-6">
          <div className="rounded-2xl border border-pink-200 bg-white p-5 sm:p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-2xl font-bold text-zinc-950">
                  Self-Introduction Builder (Urdu + English)
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-zinc-600" dir="rtl">
                  اپنی تفصیل لکھیں اور انٹرویو کے لیے تیار اردو اور انگلش تعارف حاصل کریں۔
                </p>
              </div>
              <button
                type="button"
                onClick={() => startSaniaPractice('My Self-Introduction in Urdu and English')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800"
              >
                <UserCheck className="h-4 w-4 text-pink-400" />
                <span>Test My Intro with Sania AI</span>
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {SELF_INTRO_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplateId(tpl.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    selectedTemplateId === tpl.id
                      ? 'bg-pink-600 text-white'
                      : 'border border-zinc-200 bg-zinc-50 text-zinc-800 hover:border-pink-400'
                  }`}
                >
                  {tpl.label} · {tpl.labelUrdu}
                </button>
              ))}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                value={introName}
                onChange={(e) => setIntroName(e.target.value)}
                placeholder="Your Full Name"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
              <input
                value={introCity}
                onChange={(e) => setIntroCity(e.target.value)}
                placeholder="Your City (e.g. Lahore)"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
              <input
                value={introSkill}
                onChange={(e) => setIntroSkill(e.target.value)}
                placeholder="Your Top Skills (e.g. Excel, English)"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
              <input
                value={introEduOrExp}
                onChange={(e) => setIntroEduOrExp(e.target.value)}
                placeholder="Education or Experience"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs sm:text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-zinc-950">English Self-Introduction</h3>
                  <button
                    type="button"
                    onClick={() => void copyText(personalizedEnglishIntro, 'English Self-Introduction')}
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-3 py-1 text-[11px] font-bold text-white hover:bg-zinc-800"
                  >
                    <ClipboardCopy className="h-3 w-3" />
                    <span>Copy English</span>
                  </button>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-zinc-800">{personalizedEnglishIntro}</p>
              </div>

              <div className="rounded-2xl border border-pink-200 bg-pink-50/50 p-5" dir="rtl">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-pink-900">اردو تعارف (Urdu Self-Introduction)</h3>
                  <button
                    type="button"
                    onClick={() => void copyText(personalizedUrduIntro, 'Urdu Self-Introduction')}
                    className="inline-flex items-center gap-1 rounded-lg bg-pink-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-pink-500"
                  >
                    <ClipboardCopy className="h-3 w-3" />
                    <span>کاپی کریں</span>
                  </button>
                </div>
                <p className="mt-3 text-base leading-relaxed text-zinc-900">{personalizedUrduIntro}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Confidence Tips in Urdu */}
      {activeTab === 'tips' && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {CONFIDENCE_TIPS_URDU.map((tip) => (
            <div
              key={tip.number}
              className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-lg bg-emerald-100 px-2.5 py-1 font-mono text-xs font-black text-emerald-800">
                  Tip {tip.number}
                </span>
                <span className="text-xs font-bold text-zinc-500">{tip.titleEnglish}</span>
              </div>
              <h3 className="mt-3 text-lg font-extrabold text-zinc-950" dir="rtl">
                {tip.titleUrdu}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-700" dir="rtl">
                {tip.detailUrdu}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
