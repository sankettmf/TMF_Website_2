import React, { useState, useEffect } from 'react';
import { testimonials, Testimonial } from '../data/merchData';
import { businessConfig } from '../data/config';
import { Star, ChevronLeft, ChevronRight, Quote, ExternalLink } from 'lucide-react';

function isSafeHttpsUrl(value?: string): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function normalizeRemoteReviews(payload: unknown): Testimonial[] | null {
  const rawList = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { reviews?: unknown }).reviews)
      ? (payload as { reviews: unknown[] }).reviews
      : null;

  if (!rawList || rawList.length === 0) return null;

  const cleaned: Testimonial[] = [];
  rawList.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const item = entry as Record<string, unknown>;
    const name = typeof item.name === 'string'
      ? item.name.trim()
      : typeof item.author_name === 'string'
        ? item.author_name.trim()
        : '';
    const review = typeof item.review === 'string'
      ? item.review.trim()
      : typeof item.text === 'string'
        ? item.text.trim()
        : '';
    if (!name || !review) return;

    const rawRating = typeof item.rating === 'number' ? item.rating : 5;
    const rating = Math.min(5, Math.max(1, Math.round(rawRating)));
    const product = typeof item.product === 'string' && item.product.trim()
      ? item.product.trim()
      : undefined;

    cleaned.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `live-g-${idx}`,
      name,
      review,
      rating,
      product,
      avatarText: getInitials(name),
      source: 'google'
    });
  });

  return cleaned.length > 0 ? cleaned : null;
}

export const TestimonialsSection: React.FC = () => {
  const [reviews, setReviews] = useState<Testimonial[]>(testimonials);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAutoPlay, setIsAutoPlay] = useState(true);
  const [embedFailed, setEmbedFailed] = useState(false);

  const liveEndpoint = isSafeHttpsUrl(businessConfig.googleReviewsEndpoint)
    ? businessConfig.googleReviewsEndpoint
    : undefined;
  const liveEmbedUrl = isSafeHttpsUrl(businessConfig.googleReviewsEmbedUrl)
    ? businessConfig.googleReviewsEmbedUrl
    : undefined;
  const googleReviewsUrl = isSafeHttpsUrl(businessConfig.googleReviewsUrl)
    ? businessConfig.googleReviewsUrl
    : businessConfig.socials.maps;

  // Optional serverless/proxy Google Reviews fetcher (gracefully falls back to verified local reviews)
  useEffect(() => {
    if (!liveEndpoint) return;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 6000);

    fetch(liveEndpoint, { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const parsed = normalizeRemoteReviews(data);
        if (parsed) {
          setReviews(parsed);
          setCurrentIndex(0);
        }
      })
      .catch(() => {
        // Keep verified fallback reviews on network error or rate limit
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [liveEndpoint]);

  const showEmbedWidget = Boolean(liveEmbedUrl && !liveEndpoint && !embedFailed);

  useEffect(() => {
    if (showEmbedWidget || !isAutoPlay || reviews.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % reviews.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [showEmbedWidget, isAutoPlay, reviews.length]);

  const safeIndex = currentIndex % reviews.length;
  const current = reviews[safeIndex];

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + reviews.length) % reviews.length);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % reviews.length);
  };

  return (
    <section className="py-14 lg:py-16 bg-transparent relative overflow-hidden">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <p className="text-xs font-bold text-[#E5382C] uppercase tracking-widest">
            COMMUNITY ENDORSEMENTS · VERIFIED GOOGLE REVIEWS
          </p>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#141414] font-display tracking-tight">
            WHAT OUR CLIENTS <span className="text-[#E5382C]">SAY</span>
          </h2>
          <p className="text-sm sm:text-base text-[#635F56] leading-relaxed">
            Real 5-star reviews from customers across Nashik who ordered custom T-shirts, hoodies, and mugs from The Merch Foundry.
          </p>
        </div>

        {/* Live Google Reviews Widget Slot (if configured via VITE_GOOGLE_REVIEWS_EMBED_URL) */}
        {showEmbedWidget ? (
          <div className="relative bg-white border border-[#E8E4DC] rounded-2xl p-3 sm:p-4 shadow-atelier transition-all duration-300 overflow-hidden">
            <iframe
              src={liveEmbedUrl}
              title="The Merch Foundry Google Reviews"
              loading="lazy"
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
              referrerPolicy="no-referrer"
              onError={() => setEmbedFailed(true)}
              className="w-full min-h-[340px] border-0 rounded-xl bg-white"
            />
          </div>
        ) : (
          /* Verified Fallback / API-Synced Testimonial Card */
          <div
            onMouseEnter={() => setIsAutoPlay(false)}
            onMouseLeave={() => setIsAutoPlay(true)}
            className="relative bg-white border border-[#E8E4DC] rounded-2xl p-6 sm:p-8 shadow-atelier transition-all duration-300"
          >
            <Quote className="w-12 h-12 text-[#E5382C]/10 absolute top-6 right-6 pointer-events-none" />

            {/* Star Rating & Source */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mb-4 pr-10">
              <div className="flex items-center gap-1" aria-label={`${current.rating} out of 5 stars`}>
                {[...Array(current.rating)].map((_, i) => (
                  <Star key={i} size={17} className="fill-[#E5382C] text-[#E5382C]" />
                ))}
              </div>
              <span className="text-xs font-semibold text-[#736E65]">
                Verified Google Review
              </span>
              {current.product && (
                <span className="text-[11px] font-semibold text-[#635F56] bg-[#FAF6ED] border border-[#EBE3D3] px-2.5 py-0.5 rounded-full">
                  Product: {current.product}
                </span>
              )}
            </div>

            {/* Review text */}
            <p className="text-base sm:text-xl text-[#141414] font-medium leading-relaxed italic mb-6 whitespace-pre-line">
              "{current.review}"
            </p>

            {/* Author info */}
            <div className="flex items-center justify-between pt-5 border-t border-[#F0ECE4]">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-full bg-[#FAF6ED] text-[#E5382C] border border-[#EBE3D3] font-black text-sm flex items-center justify-center font-display shrink-0">
                  {current.avatarText}
                </div>
                <div>
                  <h4 className="text-base font-bold text-[#141414]">
                    {current.name}
                  </h4>
                </div>
              </div>

              {/* Navigation buttons */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrev}
                  className="p-2.5 rounded-xl bg-[#f8fafc] hover:bg-[#F3EFE9] text-[#141414] transition-colors border border-[#E8E4DC]"
                  aria-label="Previous testimonial"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  onClick={handleNext}
                  className="p-2.5 rounded-xl bg-[#f8fafc] hover:bg-[#F3EFE9] text-[#141414] transition-colors border border-[#E8E4DC]"
                  aria-label="Next testimonial"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

            {/* Dots Indicator */}
            <div className="flex justify-center gap-2 mt-6">
              {reviews.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentIndex(idx)}
                  className={`transition-all duration-300 rounded-full ${
                    safeIndex === idx
                      ? 'w-6 h-2 bg-[#E5382C]'
                      : 'w-2 h-2 bg-[#DCD6CA]'
                  }`}
                  aria-label={`Jump to review ${idx + 1}`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Google Reviews CTA Link */}
        <div className="mt-6 flex justify-center">
          <a
            href={googleReviewsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-[#E8E4DC] hover:border-[#E5382C] text-xs sm:text-sm font-bold text-[#141414] hover:text-[#E5382C] transition-all shadow-sm group"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            <span>Read more / Leave a review on Google</span>
            <ExternalLink size={14} className="text-[#736E65] group-hover:text-[#E5382C] transition-colors" />
          </a>
        </div>
      </div>
    </section>
  );
};
