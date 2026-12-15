import React, { useRef, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, Layers, Send, Share2 } from 'lucide-react';
import { getActiveSiteUrl } from '../data/seedCatalog';
import { useMarketplace } from '../context/MarketplaceContext';
import { safeFetchJson } from '../utils/safeFetch';

interface ProjectPackageTier {
  id: '3_lakh' | '5_lakh' | '10_lakh';
  label: string;
  priceText: string;
  featured?: boolean;
  features: string[];
}

const PROJECT_PACKAGES: ProjectPackageTier[] = [
  {
    id: '3_lakh',
    label: 'Package 1 - 3 Lakh Project',
    priceText: 'Rs 300,000',
    features: ['Small website / shop', '1 month support', 'Clean Pink/Black/White design'],
  },
  {
    id: '5_lakh',
    label: 'Package 2 - 5 Lakh Project',
    priceText: 'Rs 500,000',
    featured: true,
    features: ['Full website + shop', 'WhatsApp & JazzCash order system', '3 months support'],
  },
  {
    id: '10_lakh',
    label: 'Package 3 - 10 Lakh Project',
    priceText: 'Rs 1,000,000',
    features: [
      'Full business website + app architecture',
      'Payment + live order tracking system',
      '6 months support + Owner training',
    ],
  },
];

export const ProjectPackagesPage: React.FC = () => {
  const { notify } = useMarketplace();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedPackage, setSelectedPackage] = useState<string>(PROJECT_PACKAGES[0].label);
  const [projectDetails, setProjectDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const formRef = useRef<HTMLDivElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const handleSelectPackage = (packageLabel: string) => {
    setSelectedPackage(packageLabel);
    setSubmittedId(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => nameInputRef.current?.focus(), 220);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!name.trim() || !phone.trim() || !selectedPackage.trim() || !projectDetails.trim()) {
      notify('Please complete Name, Phone, Which Package, and Project Details.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await safeFetchJson<{ ok?: boolean; applicationId?: string }>(
        '/api/public/project-apply',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            phone: phone.trim(),
            selectedPackage,
            projectDetails: projectDetails.trim(),
          }),
        },
        'Could not submit your project application. Please try again.'
      );

      if (!res.ok || !res.data?.ok) {
        notify(res.errorText || 'Could not submit your project application.', 'error');
        return;
      }

      setSubmittedId(res.data.applicationId || 'SUBMITTED');
      setName('');
      setPhone('');
      setProjectDetails('');
      notify('Project application submitted to SUN AI!', 'success');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-12 sm:px-6">
      {/* Header */}
      <section className="rounded-3xl bg-zinc-950 p-7 sm:p-10 text-white shadow-xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-pink-400">
              SUN AI
            </p>
            <h1 className="font-editorial text-4xl font-bold text-white sm:text-5xl">
              SUN AI Project Packages (3L · 5L · 10L)
            </h1>
            <p className="text-sm leading-relaxed text-zinc-300 sm:text-base">
              Bring your business online! Choose a complete website, shop, and order-tracking package tailored
              to your stage of growth at SUN AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              className="inline-flex items-center gap-2 rounded-xl bg-pink-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-pink-500"
            >
              <Layers className="h-4 w-4" />
              <span>Apply for Project</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const shareUrl = getActiveSiteUrl();
                if (navigator.share) {
                  void navigator
                    .share({
                      title: 'SUN AI',
                      text: `Check out SUN AI website & business build packages${shareUrl ? `: ${shareUrl}` : ''}`,
                      url: shareUrl,
                    })
                    .catch(() => {
                      void navigator.clipboard?.writeText(shareUrl);
                      notify('SUN AI share link copied!', 'success');
                    });
                } else {
                  void navigator.clipboard?.writeText(shareUrl);
                  notify('SUN AI share link copied!', 'success');
                }
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-zinc-900 px-4 py-2.5 text-xs font-bold text-pink-300 hover:border-pink-400"
            >
              <Share2 className="h-4 w-4" />
              <span>Share SUN AI</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3 Project Package Cards */}
      <section aria-label="SUN AI Project Packages" className="grid gap-6 lg:grid-cols-3">
        {PROJECT_PACKAGES.map((pkg) => {
          const isSelected = selectedPackage === pkg.label;
          return (
            <article
              key={pkg.id}
              className={`flex flex-col justify-between rounded-2xl border p-6 transition-all ${
                pkg.featured
                  ? 'border-pink-500 bg-zinc-950 text-white shadow-xl'
                  : 'border-zinc-200 bg-white text-zinc-950 shadow-sm'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-xs font-extrabold uppercase tracking-[0.18em] ${pkg.featured ? 'text-pink-400' : 'text-pink-600'}`}>
                    SUN AI Build
                  </p>
                  {pkg.featured && (
                    <span className="rounded-md bg-pink-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      Recommended
                    </span>
                  )}
                </div>

                <h2 className="mt-2 font-editorial text-2xl font-bold sm:text-3xl">{pkg.label}</h2>
                <p className={`mt-2 font-mono text-xl font-extrabold tabular-nums ${pkg.featured ? 'text-pink-300' : 'text-pink-600'}`}>
                  {pkg.priceText}
                </p>

                <ul className={`mt-6 space-y-3 border-t pt-5 text-sm ${pkg.featured ? 'border-white/10 text-zinc-300' : 'border-zinc-100 text-zinc-600'}`}>
                  {pkg.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleSelectPackage(pkg.label)}
                className={`mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-colors ${
                  isSelected || pkg.featured
                    ? 'bg-pink-600 text-white hover:bg-pink-500'
                    : 'bg-zinc-950 text-white hover:bg-pink-600'
                }`}
              >
                <span>Apply for Project</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </article>
          );
        })}
      </section>

      {/* Apply for Project Application Form */}
      <section
        ref={formRef}
        id="project-application-form"
        aria-label="Apply for Project Form"
        className="mx-auto max-w-2xl rounded-2xl border border-pink-200 bg-white p-6 sm:p-8 shadow-lg"
      >
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">SUN AI Project Desk</p>
        <h2 className="mt-1 font-editorial text-3xl font-bold text-zinc-950">Apply for Project</h2>
        <p className="mt-1 text-xs text-zinc-500">Select your package and share your project requirements below.</p>

        {submittedId ? (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
            <h3 className="mt-3 text-lg font-bold text-zinc-950">Application Received</h3>
            <p className="mt-1 text-xs text-zinc-600">
              Thank you for applying with SUN AI. Reference:{' '}
              <span className="font-mono font-bold text-emerald-700">{submittedId}</span>
            </p>
            <button
              type="button"
              onClick={() => setSubmittedId(null)}
              className="mt-4 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-bold text-zinc-900 hover:border-pink-500"
            >
              Submit Another Application
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-zinc-700">Name *</label>
                <input
                  ref={nameInputRef}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-700">Phone *</label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Your phone number"
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700">Which Package *</label>
              <select
                required
                value={selectedPackage}
                onChange={(e) => setSelectedPackage(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              >
                {PROJECT_PACKAGES.map((pkg) => (
                  <option key={pkg.id} value={pkg.label}>
                    {pkg.label} ({pkg.priceText})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-700">Project Details *</label>
              <textarea
                required
                rows={4}
                value={projectDetails}
                onChange={(e) => setProjectDetails(e.target.value)}
                placeholder="Describe your website, shop, features, or business goals..."
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-pink-600 px-6 py-3 text-sm font-extrabold text-white hover:bg-pink-500 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? 'Submitting...' : 'Submit Project Application'}</span>
            </button>
          </form>
        )}
      </section>
    </div>
  );
};
