import { GalleryWorkItem, StudioVideoItem } from '../types';

import emblemImg from '../assets/images/sun_emblem_gold_1794825637591.jpg';
import heroStudioImg from '../assets/images/sunai_pink_black_hero_1795934644289.jpg';
import heroAltImg from '../assets/images/hero_sania_studio_1795181082520.jpg';
import watchImg from '../assets/images/product_chronograph_watch_1795443873261.jpg';
import toteImg from '../assets/images/sunai_fashion_accessories_1795934644858.jpg';
import headphonesImg from '../assets/images/sunai_tech_gadgets_1795934646147.jpg';
import perfumeImg from '../assets/images/sunai_beauty_skincare_1795934645884.jpg';
import bagClassicImg from '../assets/images/product_leather_tote_1795443873611.jpg';
import audioClassicImg from '../assets/images/product_studio_headphones_1795443873001.jpg';
import serumClassicImg from '../assets/images/product_amber_perfume_1795443873706.jpg';
import gallery3LImg from '../assets/images/gallery_business_file_3l_1795181081624.jpg';
import gallery10LImg from '../assets/images/gallery_business_file_10l_1795181082486.jpg';
import galleryBrandImg from '../assets/images/gallery_brand_design_1795181082062.jpg';
import galleryWorkspaceImg from '../assets/images/gallery_strategy_workspace_1795181082295.jpg';
import videoPosterMainImg from '../assets/images/video_poster_showcase_1795181082798.jpg';
import videoPosterCinemaImg from '../assets/images/video_cinema_editing_1794825639541.jpg';

export const getActiveSiteUrl = (): string =>
  typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';

export const SITE_DOMAIN_URL = getActiveSiteUrl();
export const SITE_DOMAIN_LABEL = 'SUN AI';

export const ASSETS = {
  emblem: emblemImg,
  heroStudio: heroStudioImg,
  heroAlt: heroAltImg,
  watch: watchImg,
  tote: toteImg,
  headphones: headphonesImg,
  perfume: perfumeImg,
  bagClassic: bagClassicImg,
  audioClassic: audioClassicImg,
  serumClassic: serumClassicImg,
  gallery3L: gallery3LImg,
  gallery10L: gallery10LImg,
  galleryBrand: galleryBrandImg,
  galleryWorkspace: galleryWorkspaceImg,
  videoPosterMain: videoPosterMainImg,
  videoPosterCinema: videoPosterCinemaImg,
};


export const WORK_GALLERY_ITEMS: GalleryWorkItem[] = [
  {
    id: 'gal_3l_file',
    title: 'Executive 3 Lakh Business File',
    category: 'Business Documentation',
    description: '12-month structured launch roadmap, unit economics, and formal corporate profile.',
    image: ASSETS.gallery3L,
  },
  {
    id: 'gal_10l_file',
    title: '10 Lakh Super VIP Corporate File',
    category: 'Enterprise Strategy',
    description: '5-year institutional forecast, investor presentation deck structure, and expansion architecture.',
    image: ASSETS.gallery10L,
  },
  {
    id: 'gal_brand_design',
    title: 'Executive Brand Identity Kit',
    category: 'Brand Engineering',
    description: 'High-trust visual guidelines, stationery direction, and corporate presentation standards.',
    image: ASSETS.galleryBrand,
  },
  {
    id: 'gal_strategy_space',
    title: 'Career & Executive Readiness Suite',
    category: 'Career Development',
    description: 'ATS-optimized resumes, instant CV diagnostics, and structured interview coaching.',
    image: ASSETS.galleryWorkspace,
  },
];

export const STUDIO_VIDEOS: StudioVideoItem[] = [
  {
    id: 'vid_business_file',
    title: 'Corporate Business File Showcase',
    category: 'Business Documentation',
    src: '/videos/business_file_showcase.mp4',
    poster: ASSETS.videoPosterMain,
  },
  {
    id: 'vid_strategy',
    title: 'Corporate Strategy & Growth Overview',
    category: 'Executive Planning',
    src: '/videos/corporate_strategy_overview.mp4',
    poster: ASSETS.galleryWorkspace,
  },
  {
    id: 'vid_vip_portfolio',
    title: 'VIP Executive Portfolio Reel',
    category: 'VIP Suite',
    src: '/videos/vip_portfolio_showcase.mp4',
    poster: ASSETS.gallery10L,
  },
  {
    id: 'vid_commercial',
    title: 'Commercial Studio Presentation',
    category: 'Brand Media',
    src: '/videos/commercial_studio_reel.mp4',
    poster: ASSETS.galleryBrand,
  },
  {
    id: 'vid_cinema',
    title: 'Cinema Visual Grading Reel',
    category: 'Studio Craft',
    src: '/videos/cinema_grading_reel.mp4',
    poster: ASSETS.videoPosterCinema,
  },
];

export const INTERVIEW_QUESTIONS_KIT = [
  {
    q: '01. Tell me about yourself and your core strengths.',
    a: 'Structure your answer in 3 parts: Present role & measurable achievement (30s), Past experience relevant to this target role (30s), Future value you bring on Day 1 (20s).',
  },
  {
    q: '02. Why should our organization select you over other candidates?',
    a: 'Connect 2 specific job requirements directly to proven outcomes you delivered (speed, accuracy, revenue saved, or client satisfaction).',
  },
  {
    q: '03. Describe a high-pressure deadline you successfully met.',
    a: 'Use STAR: Situation (tight deadline), Task (your responsibility), Action (how you prioritized & communicated), Result (delivered on time with zero defects).',
  },
  {
    q: '04. What is your greatest professional weakness?',
    a: 'State a real, non-fatal habit (e.g., over-checking spreadsheets) paired immediately with the concrete system you now use to stay fast and accurate.',
  },
  {
    q: '05. How do you handle conflict with a teammate or client?',
    a: 'Focus on active listening, separating personal emotion from facts, confirming shared goals, and agreeing on one clear action plan in writing.',
  },
  {
    q: '06. What are your salary expectations for this position?',
    a: 'Share a researched market range based on your skills and city/remote tier, emphasizing total value and long-term performance growth.',
  },
  {
    q: '07. Where do you see yourself professionally in 3 years?',
    a: 'Show commitment to mastering the role first, taking ownership of larger client deliverables, and mentoring junior team members.',
  },
  {
    q: '08. How do you verify accuracy before submitting final work?',
    a: 'Explain your personal 3-step QA checklist: source verification, formatting & numbers review, and final clarity check from the client perspective.',
  },
  {
    q: '09. Tell us about a mistake you made and what changed afterward.',
    a: 'Take 100% ownership without blaming others, explain the immediate fix you applied, and describe the preventive habit you built.',
  },
  {
    q: '10. What smart questions should you ask the interviewer at the end?',
    a: 'Ask: "What does success look like in the first 90 days for this role?" and "What is the biggest bottleneck the team wants solved right now?"',
  },
];

export const CAREER_COURSES_TRACKS = [
  {
    id: 'crs_freelance',
    title: '01. International Freelancing & Client Acquisition',
    modules: 'Profile Positioning · Proposal Frameworks · Pricing Without Discounting · Client Retention',
  },
  {
    id: 'crs_english',
    title: '02. Executive Business English & Communication',
    modules: 'Formal Email Writing · Client Call Confidence · Clear Reporting · Objection Handling',
  },
  {
    id: 'crs_excel',
    title: '03. Practical Excel & Profit Reporting',
    modules: 'Clean Financial Ledgers · Formulas & Lookups · Margin Calculators · Monthly Dashboards',
  },
  {
    id: 'crs_marketing',
    title: '04. Digital Growth & Lead Conversion',
    modules: 'Offer Clarity · Organic Content Systems · Funnel Audit · Turning Inquiries into Paid Orders',
  },
];
