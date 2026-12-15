import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  Mail,
  MessageCircle,
  RefreshCw,
  Share2,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { getActiveSiteUrl } from '../data/seedCatalog';
import { useMarketplace } from '../context/MarketplaceContext';
import { safeFetchJson } from '../utils/safeFetch';

export type InfoPageKind = 'about' | 'privacy' | 'return' | 'contact';

export const InfoPages: React.FC<{ page: InfoPageKind }> = ({ page }) => {
  const { navigateTo, notify, publicPaymentInfo } = useMarketplace();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const cleanWa = publicPaymentInfo.whatsappNumber.replace(/\D/g, '');
  const waHref = cleanWa
    ? `https://wa.me/${cleanWa.startsWith('0') ? `92${cleanWa.slice(1)}` : cleanWa}?text=${encodeURIComponent(
        'Hello SUN AI Team! I need help.'
      )}`
    : '';

  const handleSubmitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const res = await safeFetchJson<{ ok?: boolean }>(
        '/api/public/contact',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            email,
            subject: subject || 'SUN AI Support Inquiry',
            message,
          }),
        },
        'Could not send inquiry.'
      );
      if (!res.ok) {
        notify(res.errorText || 'Please complete Name, Email/Phone, and Message.', 'error');
        return;
      }
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      notify('Message received! SUN AI team will reply quickly.', 'success');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-8">
      <button
        type="button"
        onClick={() => navigateTo('/')}
        className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-bold text-zinc-800 hover:border-pink-500 hover:text-pink-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to SUN AI Home</span>
      </button>

      {page === 'about' && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-7 sm:p-10 shadow-sm space-y-6">
          <div className="border-b border-zinc-100 pb-5">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
              About SUN AI
            </p>
            <h1 className="mt-2 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
              International Jobs, Practical Courses &amp; Career Growth Hub
            </h1>
            <p className="mt-3 text-sm sm:text-base leading-relaxed text-zinc-600">
              At SUN AI, you get High-Salary International Online/Home Work Jobs (USA, UK, Canada, Australia, Dubai,
              Saudi Arabia, Qatar, Germany &amp; Europe), Practical Career Courses, Urdu + English Interview Preparation,
              ATS Resume Maker (500 PKR), Instant CV Auto-Fix, and Corporate Business Files (3L / 5L / 10L) all in one place.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-pink-100 bg-pink-50/50 p-4 space-y-1.5">
              <Truck className="h-5 w-5 text-pink-600" />
              <h2 className="text-sm font-bold text-zinc-950">Verified Digital Access</h2>
              <p className="text-xs text-zinc-600">
                Pay securely via JazzCash or Easypaisa; courses, resumes, and files unlock once Owner verifies your TID.
              </p>
            </div>
            <div className="rounded-xl border border-pink-100 bg-pink-50/50 p-4 space-y-1.5">
              <FileCheck2 className="h-5 w-5 text-pink-600" />
              <h2 className="text-sm font-bold text-zinc-950">International Jobs &amp; Prep</h2>
              <p className="text-xs text-zinc-600">
                Browse global openings with real company links plus Urdu + English interview preparation with Sania AI.
              </p>
            </div>
            <div className="rounded-xl border border-pink-100 bg-pink-50/50 p-4 space-y-1.5">
              <ShieldCheck className="h-5 w-5 text-pink-600" />
              <h2 className="text-sm font-bold text-zinc-950">SUN AI</h2>
              <p className="text-xs text-zinc-600">
                Real-time Order Tracking, WhatsApp support, and Invite &amp; Earn 5% discount (SUNAI5).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-zinc-950 p-5 text-white">
            <div>
              <p className="text-sm font-bold text-white">Share SUN AI with Friends</p>
              <p className="text-xs text-zinc-400">Invite friends &amp; use code SUNAI5 for 5% OFF.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(getActiveSiteUrl());
                notify('SUN AI share link copied!', 'success');
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-pink-600 px-4 py-2 text-xs font-bold text-white hover:bg-pink-500"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Copy Share Link</span>
            </button>
          </div>
        </section>
      )}

      {page === 'privacy' && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-7 sm:p-10 shadow-sm space-y-5">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
            Privacy &amp; Data Protection
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
            Privacy Policy
          </h1>
          <div className="space-y-4 text-sm leading-relaxed text-zinc-600">
            <p>
              <strong>1. Customer Account Safety:</strong> Your mobile number, name, and password
              are stored securely and used strictly to track your Orders, Courses, and Job Applications.
            </p>
            <p>
              <strong>2. Payment Proof Verification:</strong> Transaction IDs (TID) and payment screenshots
              are verified by the Owner solely to confirm and unlock your purchased Courses, Resumes, and Business Files. We never sell or share customer data with any third party.
            </p>
            <p>
              <strong>3. Strict Session Privacy:</strong> Every logged-in customer can view only their own personal
              Orders, Courses, and Applied Jobs. Other users&apos; data remains 100% hidden and protected.
            </p>
          </div>
        </section>
      )}

      {page === 'return' && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-7 sm:p-10 shadow-sm space-y-5">
          <div className="flex items-center gap-2 text-pink-600">
            <RefreshCw className="h-5 w-5" />
            <p className="text-xs font-extrabold uppercase tracking-[0.2em]">Customer Guarantee</p>
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
            7-Day Service &amp; Revision Guarantee
          </h1>
          <div className="space-y-4 text-sm leading-relaxed text-zinc-600">
            <p>
              <strong>1. Verified Access:</strong> Courses, Resumes, and Business Files open as soon as the Owner verifies your JazzCash / Easypaisa payment TID.
            </p>
            <p>
              <strong>2. Revision Support:</strong> If you need corrections on your Resume or Business File, message us with your Order ID on the Contact page or WhatsApp within 7 days.
            </p>
            <p>
              <strong>3. Verified Refunds:</strong> If a duplicate payment or verification issue occurs, verified JazzCash / Easypaisa refunds are handled directly by the Owner within 24–48 working hours.
            </p>
          </div>
        </section>
      )}

      {page === 'contact' && (
        <section className="rounded-2xl border border-zinc-200 bg-white p-7 sm:p-10 shadow-sm space-y-6">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-pink-600">
              SUN AI Help &amp; Order Support
            </p>
            <h1 className="mt-1 font-editorial text-3xl sm:text-4xl font-bold text-zinc-950">
              Contact Us
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              Send a message below for help with any order, payment proof, job application, or Business File.
            </p>
          </div>

          {waHref && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div>
                <p className="text-xs font-bold text-emerald-900">Direct WhatsApp Support &amp; Payment Proof</p>
                <p className="font-mono text-sm font-bold text-emerald-700">{publicPaymentInfo.whatsappNumber}</p>
              </div>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          )}

          {sent ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
              <h2 className="mt-2 text-lg font-bold text-zinc-950">Message Received!</h2>
              <p className="mt-1 text-xs text-zinc-600">Our team will contact you shortly.</p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-4 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-bold text-zinc-900 hover:border-pink-500"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitContact(e)} className="grid gap-4 sm:grid-cols-2">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name *"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
              <input
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Phone Number or Email *"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject (e.g. Order Help / Job Question)"
                className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your message here *"
                className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-950 outline-none focus:border-pink-500 focus:bg-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="sm:col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-pink-600 px-6 py-3 text-sm font-bold text-white hover:bg-pink-500 disabled:opacity-50"
              >
                <Mail className="h-4 w-4" />
                <span>{busy ? 'Sending...' : 'Send Message'}</span>
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
};
