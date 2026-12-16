import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Send,
  Copy,
  Check,
  Mail,
  Phone,
  MessageCircle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Loader2,
} from 'lucide-react';

export type InquiryKind = 'event' | 'collab' | 'sync' | 'press';

const INQUIRY_OPTIONS: { id: InquiryKind; label: string }[] = [
  { id: 'event', label: 'Live Show / Event' },
  { id: 'collab', label: 'Feature / Collab' },
  { id: 'sync', label: 'Sync / Licensing' },
  { id: 'press', label: 'Press / Management' },
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MANAGEMENT_EMAIL = 'haroldvicada72@gmail.com';
// On desktop, facebook.com/messages/t shares the user's logged-in Facebook session (avoids messenger.com's separate login wall); on mobile, m.me opens the Messenger app directly
const isMobileDevice =
  typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const MESSENGER_URL = isMobileDevice
  ? 'https://m.me/HRLDVICADA1111'
  : 'https://www.facebook.com/messages/t/100029049523343/';
const FORMSUBMIT_AJAX_URL = 'https://formsubmit.co/ajax/2864737c9e34869531d40bafa79745a3';
const WEB3FORMS_API_URL = 'https://api.web3forms.com/submit';
const WEB3FORMS_ACCESS_KEY = (
  (import.meta as ImportMeta & { env?: { VITE_WEB3FORMS_KEY?: string } }).env
    ?.VITE_WEB3FORMS_KEY ?? '979ab93f-af57-4002-a369-91b3abe0ec65'
).trim();

type DeliveryOutcome = 'ok' | 'rejected' | 'blocked' | 'timeout';

async function postInquiryRequest(
  url: string,
  body: FormData | Record<string, string | boolean>,
  timeoutMs: number
): Promise<{ outcome: DeliveryOutcome; errorMessage: string }> {
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const isFormData = body instanceof FormData;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: isFormData
        ? { Accept: 'application/json' }
        : { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: isFormData ? body : JSON.stringify(body),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => null)) as
      | { success?: boolean | string; message?: string }
      | null;

    if (res.ok && (data === null || data.success === true || data.success === 'true')) {
      return { outcome: 'ok', errorMessage: '' };
    }
    return {
      outcome: 'rejected',
      errorMessage: data?.message?.trim() || `HTTP ${res.status}`,
    };
  } catch {
    return {
      outcome: timedOut ? 'timeout' : 'blocked',
      errorMessage: timedOut ? 'Request timed out' : 'Network blocked',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

interface LocationSuggestion {
  id: string;
  primary: string;
  secondary: string;
  fullLabel: string;
}

const QUICK_LOCATIONS: LocationSuggestion[] = [
  {
    id: 'quick-cdo',
    primary: 'Cagayan de Oro',
    secondary: 'Northern Mindanao, Philippines',
    fullLabel: 'Cagayan de Oro, Philippines',
  },
  {
    id: 'quick-mnl',
    primary: 'Manila',
    secondary: 'Metro Manila, Philippines',
    fullLabel: 'Manila, Metro Manila, Philippines',
  },
  {
    id: 'quick-bgc',
    primary: 'Bonifacio Global City (BGC)',
    secondary: 'Taguig, Metro Manila',
    fullLabel: 'BGC, Taguig, Metro Manila',
  },
  {
    id: 'quick-mkt',
    primary: 'Makati',
    secondary: 'Metro Manila, Philippines',
    fullLabel: 'Makati, Metro Manila, Philippines',
  },
  {
    id: 'quick-qc',
    primary: 'Quezon City',
    secondary: 'Metro Manila, Philippines',
    fullLabel: 'Quezon City, Metro Manila, Philippines',
  },
  {
    id: 'quick-moa',
    primary: 'Pasay / Mall of Asia',
    secondary: 'Metro Manila, Philippines',
    fullLabel: 'Pasay, Metro Manila, Philippines',
  },
  {
    id: 'quick-ceb',
    primary: 'Cebu City',
    secondary: 'Central Visayas, Philippines',
    fullLabel: 'Cebu City, Philippines',
  },
  {
    id: 'quick-dvo',
    primary: 'Davao City',
    secondary: 'Davao Region, Philippines',
    fullLabel: 'Davao City, Philippines',
  },
  {
    id: 'quick-ilo',
    primary: 'Iloilo City',
    secondary: 'Western Visayas, Philippines',
    fullLabel: 'Iloilo City, Philippines',
  },
  {
    id: 'quick-bag',
    primary: 'Baguio City',
    secondary: 'Cordillera, Philippines',
    fullLabel: 'Baguio City, Philippines',
  },
];

const locationQueryCache = new Map<string, LocationSuggestion[]>();

function filterLocalLocations(query: string): LocationSuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return QUICK_LOCATIONS.slice(0, 5);
  return QUICK_LOCATIONS.filter(
    (loc) =>
      loc.primary.toLowerCase().includes(q) ||
      loc.secondary.toLowerCase().includes(q) ||
      loc.fullLabel.toLowerCase().includes(q)
  );
}

function createTimedSignal(parentSignal: AbortSignal, timeoutMs: number): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const ctrl = new AbortController();
  const onParentAbort = () => ctrl.abort();
  parentSignal.addEventListener('abort', onParentAbort, { once: true });
  const timerId = window.setTimeout(() => ctrl.abort(), timeoutMs);
  return {
    signal: ctrl.signal,
    cleanup: () => {
      window.clearTimeout(timerId);
      parentSignal.removeEventListener('abort', onParentAbort);
    },
  };
}

function dedupeSuggestions(items: Omit<LocationSuggestion, 'id'>[], prefix: string): LocationSuggestion[] {
  const seen = new Set<string>();
  const unique: LocationSuggestion[] = [];
  for (const item of items) {
    if (!item.primary || seen.has(item.fullLabel.toLowerCase())) continue;
    seen.add(item.fullLabel.toLowerCase());
    unique.push({ ...item, id: `${prefix}-${unique.length}` });
  }
  return unique;
}

async function fetchFromPhoton(query: string, signal: AbortSignal): Promise<LocationSuggestion[]> {
  const res = await fetch(
    `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6&lang=en`,
    { signal }
  );
  if (!res.ok) throw new Error('Photon API error');
  const data = (await res.json()) as {
    features?: Array<{
      properties?: {
        name?: string;
        city?: string;
        town?: string;
        state?: string;
        country?: string;
      };
    }>;
  };
  const raw = (data.features ?? []).map((feat) => {
    const p = feat.properties ?? {};
    const primary = p.name || p.city || p.town || p.state || '';
    const locality = p.city && p.city !== primary ? p.city : p.town && p.town !== primary ? p.town : '';
    const secondary = [locality, p.state, p.country].filter(Boolean).join(', ');
    return { primary, secondary, fullLabel: secondary ? `${primary}, ${secondary}` : primary };
  });
  return dedupeSuggestions(raw, 'photon');
}

async function fetchFromOpenMeteo(query: string, signal: AbortSignal): Promise<LocationSuggestion[]> {
  const res = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&language=en&format=json`,
    { signal }
  );
  if (!res.ok) throw new Error('Open-Meteo API error');
  const data = (await res.json()) as {
    results?: Array<{ name?: string; admin1?: string; country?: string }>;
  };
  const raw = (data.results ?? []).map((r) => {
    const primary = r.name ?? '';
    const secondary = [r.admin1, r.country].filter(Boolean).join(', ');
    return { primary, secondary, fullLabel: secondary ? `${primary}, ${secondary}` : primary };
  });
  return dedupeSuggestions(raw, 'openmeteo');
}

async function fetchFromNominatim(query: string, signal: AbortSignal): Promise<LocationSuggestion[]> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=jsonv2&addressdetails=1&limit=6&accept-language=en`,
    { signal }
  );
  if (!res.ok) throw new Error('Nominatim API error');
  const data = (await res.json()) as Array<{
    name?: string;
    display_name?: string;
    address?: { city?: string; town?: string; state?: string; country?: string };
  }>;
  const raw = data.map((item) => {
    const fallbackName = item.display_name?.split(',')[0]?.trim() ?? '';
    const primary = item.name || fallbackName;
    const addr = item.address ?? {};
    const locality = addr.city && addr.city !== primary ? addr.city : addr.town && addr.town !== primary ? addr.town : '';
    const secondary = [locality, addr.state, addr.country].filter(Boolean).join(', ');
    return { primary, secondary, fullLabel: secondary ? `${primary}, ${secondary}` : primary };
  });
  return dedupeSuggestions(raw, 'nominatim');
}

// Parallel race across Photon + Open-Meteo (3.5s cap) with cache, plus Nominatim fallback if both return empty
async function fetchLocationsWithFallback(
  query: string,
  signal: AbortSignal
): Promise<LocationSuggestion[]> {
  const cacheKey = query.trim().toLowerCase();
  const cached = locationQueryCache.get(cacheKey);
  if (cached) return cached;

  const raceFastProviders = async (): Promise<LocationSuggestion[]> => {
    const timed = createTimedSignal(signal, 3500);
    try {
      const attempt = async (
        fn: (q: string, s: AbortSignal) => Promise<LocationSuggestion[]>
      ) => {
        const res = await fn(query, timed.signal);
        if (res.length === 0) throw new Error('Empty results');
        return res;
      };
      return await Promise.any([attempt(fetchFromPhoton), attempt(fetchFromOpenMeteo)]);
    } finally {
      timed.cleanup();
    }
  };

  try {
    const fast = await raceFastProviders();
    locationQueryCache.set(cacheKey, fast);
    return fast;
  } catch {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  }

  // Last-resort Nominatim fallback (short 2.5s cap) before instant offline presets
  const nomTimed = createTimedSignal(signal, 2500);
  try {
    const nomResults = await fetchFromNominatim(query, nomTimed.signal);
    if (nomResults.length > 0) {
      locationQueryCache.set(cacheKey, nomResults);
      return nomResults;
    }
  } catch {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  } finally {
    nomTimed.cleanup();
  }

  return filterLocalLocations(query);
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatReadableDate(iso: string): string {
  if (!iso) return 'Flexible / TBD';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

interface InquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InquiryModal: React.FC<InquiryModalProps> = ({ isOpen, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const submitInFlightRef = useRef(false);

  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const todayIso = useMemo(() => toIsoDate(today), [today]);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [targetDate, setTargetDate] = useState('');
  const [dateFlexible, setDateFlexible] = useState(false);

  const [kind, setKind] = useState<InquiryKind>('event');
  const [replyMethod, setReplyMethod] = useState<'email' | 'phone' | 'messenger'>('email');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [messengerHandle, setMessengerHandle] = useState('');
  const [callWindow, setCallWindow] = useState('Afternoon (1 PM - 5 PM)');
  const [locationOrOrg, setLocationOrOrg] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  // 3-API dynamic location autocomplete for Live Show / Event ("City & Venue")
  const locationBoxRef = useRef<HTMLDivElement | null>(null);
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationResults, setLocationResults] = useState<LocationSuggestion[]>(QUICK_LOCATIONS);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => onClose();
    dialog.addEventListener('close', handleClose);

    let handleOutsideClick: ((e: MouseEvent) => void) | null = null;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      handleOutsideClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) dialog.close();
      };
      dialog.addEventListener('click', handleOutsideClick);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (handleOutsideClick) dialog.removeEventListener('click', handleOutsideClick);
    };
  }, [onClose]);

  useEffect(() => {
    if (kind !== 'event' || !locationOpen) {
      setLocationLoading(false);
      return;
    }

    const query = locationOrOrg.trim();
    if (query.length < 2) {
      setLocationResults(QUICK_LOCATIONS.slice(0, 5));
      setLocationLoading(false);
      setHighlightedIdx(-1);
      return;
    }

    const cacheHit = locationQueryCache.get(query.toLowerCase());
    if (cacheHit) {
      setLocationResults(cacheHit);
      setLocationLoading(false);
      setHighlightedIdx(cacheHit.length > 0 ? 0 : -1);
      return;
    }

    // Show instant local matches immediately while parallel geocoding completes
    const localMatches = filterLocalLocations(query);
    if (localMatches.length > 0) {
      setLocationResults(localMatches);
      setHighlightedIdx(0);
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLocationLoading(true);
      try {
        const mapped = await fetchLocationsWithFallback(query, controller.signal);
        if (!controller.signal.aborted) {
          setLocationResults(mapped);
          setHighlightedIdx(mapped.length > 0 ? 0 : -1);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError' && !controller.signal.aborted) {
          setLocationResults(filterLocalLocations(query));
        }
      } finally {
        setLocationLoading(false);
      }
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
      setLocationLoading(false);
    };
  }, [locationOrOrg, locationOpen, kind]);

  useEffect(() => {
    if (!locationOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (locationBoxRef.current && !locationBoxRef.current.contains(e.target as Node)) {
        setLocationOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [locationOpen]);

  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = firstOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ day: number | null; iso: string | null; isPast: boolean }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, iso: null, isPast: true });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const cellDate = new Date(viewYear, viewMonth, d);
      cells.push({
        day: d,
        iso: toIsoDate(cellDate),
        isPast: cellDate < today,
      });
    }
    return cells;
  }, [viewYear, viewMonth, today]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const canGoPrevMonth =
    viewYear > today.getFullYear() ||
    (viewYear === today.getFullYear() && viewMonth > today.getMonth());

  const stepMonth = (delta: -1 | 1) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    if (
      next.getFullYear() < today.getFullYear() ||
      (next.getFullYear() === today.getFullYear() && next.getMonth() < today.getMonth())
    ) {
      return;
    }
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const handleSelectCalendarDate = (iso: string) => {
    setTargetDate(iso);
    setDateFlexible(false);
  };

  const handleSelectLocation = (item: LocationSuggestion) => {
    setLocationOrOrg(item.fullLabel);
    setLocationOpen(false);
    setHighlightedIdx(-1);
  };

  const submittedDateLabel =
    dateFlexible || !targetDate ? 'Flexible / TBD' : formatReadableDate(targetDate);

  const dateDisplay = dateFlexible
    ? 'Flexible Date'
    : targetDate
      ? formatReadableDate(targetDate)
      : 'Select on calendar';

  const kindLabel = INQUIRY_OPTIONS.find((o) => o.id === kind)?.label ?? 'Inquiry';

  const buildBrief = () => {
    const replyLine =
      replyMethod === 'phone'
        ? `Phone Call (${phone.trim()})`
        : replyMethod === 'messenger'
          ? `Facebook Messenger (${messengerHandle.trim()})`
          : `Email (${email.trim()})`;
    return [
      `HRLD VICADA — ${kindLabel} Inquiry`,
      '',
      `From: ${name.trim()}`,
      `Reply Via: ${replyLine}`,
      replyMethod === 'phone' ? `Best Time to Call: ${callWindow}` : null,
      locationOrOrg.trim()
        ? `${kind === 'event' ? 'City & Venue' : 'Company / Link'}: ${locationOrOrg.trim()}`
        : null,
      `Preferred Date: ${submittedDateLabel}`,
      '',
      'Details:',
      message.trim(),
    ]
      .filter((line): line is string => line !== null)
      .join('\n');
  };

  const buildMailtoHref = () => {
    const trimmedLoc = locationOrOrg.trim();
    const subject = `[HRLD VICADA] ${kindLabel} — ${name.trim()}${trimmedLoc ? ` (${trimmedLoc})` : ''}`;
    return `mailto:${MANAGEMENT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
      buildBrief()
    )}`;
  };

  const handleCopyBrief = () => {
    navigator.clipboard?.writeText(buildBrief()).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitInFlightRef.current || submitting) return;

    const hasContact =
      replyMethod === 'phone'
        ? Boolean(phone.trim())
        : replyMethod === 'messenger'
          ? Boolean(messengerHandle.trim())
          : Boolean(email.trim());
    if (!name.trim() || !hasContact || !message.trim()) return;

    // Silent no-op for automated honeypot fills
    if (honeypot.trim()) {
      setSubmitted(true);
      return;
    }

    submitInFlightRef.current = true;
    setSubmitting(true);
    setSubmitError(null);

    const trimmedName = name.trim();
    const trimmedLoc = locationOrOrg.trim();
    const locationLabel = kind === 'event' ? 'Venue' : 'Organization';
    const subject = `[HRLD VICADA] ${kindLabel} — ${trimmedName}${trimmedLoc ? ` (${trimmedLoc})` : ''}`;

    const viaLabel =
      replyMethod === 'phone'
        ? 'Phone Call (Callback Requested)'
        : replyMethod === 'messenger'
          ? 'Facebook Messenger'
          : 'Email';

    // Single-word Title-Case labels prevent FormSubmit/PHP from inserting underscores in email tables
    const readableFields: Array<[string, string]> = [
      ['Name', trimmedName],
      ['Category', kindLabel],
      ['Date', submittedDateLabel],
      [locationLabel, trimmedLoc || 'Flexible / Not specified'],
      ['Via', viaLabel],
    ];

    if (replyMethod === 'email') {
      readableFields.push(['Email', email.trim()]);
    } else if (replyMethod === 'messenger') {
      readableFields.push(['Messenger', messengerHandle.trim()]);
    } else {
      readableFields.push(['Phone', phone.trim()]);
      readableFields.push(['Schedule', callWindow]);
    }
    readableFields.push(['Message', message.trim()]);

    try {
      // 1) Primary: Web3Forms (fast JSON API, zero activation loop)
      if (WEB3FORMS_ACCESS_KEY) {
        const primaryPayload: Record<string, string | boolean> = {
          access_key: WEB3FORMS_ACCESS_KEY,
          from_name: 'HRLD VICADA Booking',
          subject,
          botcheck: Boolean(honeypot),
          ...Object.fromEntries(readableFields),
        };
        if (replyMethod === 'email') {
          primaryPayload.replyto = email.trim();
        }

        const primaryRes = await postInquiryRequest(WEB3FORMS_API_URL, primaryPayload, 20000);
        if (primaryRes.outcome === 'ok') {
          setSubmitted(true);
          return;
        }

        // If Web3Forms timed out after sending, do NOT fire a second provider to prevent duplicate emails
        if (primaryRes.outcome === 'timeout') {
          setSubmitError(
            `Sending is taking longer than usual. If confirmation doesn't appear, use Open Email App below.`
          );
          return;
        }
      }

      // 2) Secondary Fallback: FormSubmit via FormData only when Web3Forms failed or was blocked before sending
      const formBody = new FormData();
      formBody.append('_subject', subject);
      formBody.append('_template', 'table');
      formBody.append('_honey', honeypot);
      if (replyMethod === 'email') {
        formBody.append('_replyto', email.trim());
      }
      for (const [label, value] of readableFields) {
        formBody.append(label, value);
      }

      const fallbackRes = await postInquiryRequest(FORMSUBMIT_AJAX_URL, formBody, 25000);
      if (fallbackRes.outcome === 'ok') {
        setSubmitted(true);
        return;
      }

      setSubmitError(
        `Could not send right now. Try again in a moment, or email ${MANAGEMENT_EMAIL} directly.`
      );
    } finally {
      submitInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmitted(false);
    setSubmitError(null);
    setHoneypot('');
    setName('');
    setEmail('');
    setPhone('');
    setMessengerHandle('');
    setLocationOrOrg('');
    setTargetDate('');
    setDateFlexible(false);
    setMessage('');
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
      aria-labelledby="inquiry-modal-title"
      className="m-auto w-[min(95vw,940px)] max-lg:max-h-[92vh] max-lg:overflow-y-auto lg:overflow-visible rounded-[28px] border border-white/15 bg-[#101418] p-5 sm:p-8 text-[#F4F3EF] shadow-2xl"
    >
      <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 id="inquiry-modal-title" className="font-poster text-3xl sm:text-4xl tracking-wide text-[#FACC15]">
            BOOKING &amp; INQUIRIES
          </h1>
          <p className="mt-1 text-sm text-white/70">
            Shows, features, sync, or press — lock in a date and drop the details below.
          </p>
        </div>

        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          autoFocus
          aria-label="Close inquiry modal"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white hover:bg-[#FACC15] hover:text-[#0B0C0E] transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {submitted ? (
        <div className="py-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#0D4F2B] text-[#FACC15]">
            <Check className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-bold text-[#F4F3EF]">
            {replyMethod === 'phone'
              ? `Callback locked in for ${name}`
              : replyMethod === 'messenger'
                ? `Messenger brief sent for ${name}`
                : 'Message received'}
          </h2>
          <p className="mt-2 font-mono-tech text-xs tracking-wide text-[#FACC15]/90 max-w-md mx-auto">
            {kindLabel} · {submittedDateLabel}
            {replyMethod === 'phone' ? ` · Call ${phone} (${callWindow})` : ''}
            {replyMethod === 'messenger' ? ` · FB: ${messengerHandle}` : ''}
          </p>
          <p className="mt-2.5 text-sm text-white/65 max-w-md mx-auto leading-relaxed">
            {replyMethod === 'messenger'
              ? 'Delivered to Hrld Vicada. Want to message right away? Copy your brief and paste it directly on Messenger.'
              : "Delivered straight to Hrld Vicada's inbox. We'll review your details and reach back out soon."}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleCopyBrief}
              className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-6 py-3 font-mono-tech text-xs font-bold text-[#0B0C0E] hover:scale-105 transition-transform cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied Brief' : 'Copy Brief'}</span>
            </button>

            <a
              href={MESSENGER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-[#22C55E]/45 bg-[#0D4F2B] px-6 py-3 text-xs font-bold text-[#FACC15] hover:bg-[#16A34A] hover:text-[#0B0C0E] transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Message on Messenger</span>
            </a>

            <a
              href={buildMailtoHref()}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-xs font-medium text-white hover:border-[#22C55E] transition-colors"
            >
              <Mail className="h-4 w-4" />
              <span>Open Email App</span>
            </a>

            <button
              type="button"
              onClick={resetForm}
              className="rounded-full px-4 py-3 text-xs text-white/60 hover:text-white cursor-pointer"
            >
              New Inquiry
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left 5 Cols: Custom Monthly Calendar Picker (Kerls pattern in Hrld colors) */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-3xl border border-white/12 bg-gradient-to-br from-[#0D4F2B]/35 via-[#0B0C0E] to-[#0B0C0E] p-5">
            <div>
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-2 text-[#F4F3EF]">
                  <CalendarIcon className="h-4 w-4 text-[#FACC15]" />
                  <span className="font-display text-lg font-bold tracking-tight">
                    {monthLabel}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => stepMonth(-1)}
                    disabled={!canGoPrevMonth}
                    aria-label="Previous month"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#F4F3EF] transition-colors hover:border-[#FACC15] hover:text-[#FACC15] disabled:cursor-not-allowed disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepMonth(1)}
                    aria-label="Next month"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#F4F3EF] transition-colors hover:border-[#FACC15] hover:text-[#FACC15] cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-7 gap-1 text-center font-mono-tech text-[10px] tracking-widest text-white/50 uppercase">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="py-1.5">
                    {day}
                  </div>
                ))}
              </div>

              <div
                className="mt-1 grid grid-cols-7 gap-1"
                role="grid"
                aria-label={`Calendar for ${monthLabel}`}
              >
                {calendarDays.map((cell, index) => {
                  if (!cell.day || !cell.iso) {
                    return <div key={`empty-${index}`} className="mx-auto h-9 w-9 sm:h-10 sm:w-10" />;
                  }

                  const isSelected = !dateFlexible && targetDate === cell.iso;
                  const isToday = cell.iso === todayIso;

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      disabled={cell.isPast}
                      onClick={() => handleSelectCalendarDate(cell.iso!)}
                      aria-pressed={isSelected}
                      aria-label={formatReadableDate(cell.iso)}
                      className={`mx-auto flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full font-mono-tech text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FACC15] ${
                        cell.isPast
                          ? 'cursor-not-allowed text-white/18'
                          : isSelected
                            ? 'bg-[#FACC15] font-bold text-[#0B0C0E] shadow-md cursor-pointer'
                            : isToday
                              ? 'border border-[#22C55E] font-semibold text-[#F4F3EF] hover:bg-white/10 cursor-pointer'
                              : 'text-white/75 hover:bg-white/10 hover:text-white cursor-pointer'
                      }`}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/10 pt-4">
              <span className="font-mono-tech text-xs text-[#F4F3EF]">{dateDisplay}</span>

              <button
                type="button"
                onClick={() => {
                  setDateFlexible((prev) => !prev);
                  if (!dateFlexible) setTargetDate('');
                }}
                aria-pressed={dateFlexible}
                className={`rounded-full border px-3.5 py-1.5 font-mono-tech text-[10px] tracking-wider uppercase transition-colors cursor-pointer ${
                  dateFlexible
                    ? 'border-[#22C55E] bg-[#0D4F2B] text-[#FACC15] font-bold'
                    : 'border-white/15 bg-white/5 text-white/70 hover:border-white/35 hover:text-white'
                }`}
              >
                Flexible Date
              </button>
            </div>
          </div>

          {/* Right 7 Cols: Contact Method, Purpose, 3-API Location Search, Time for Phone Calls */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
            {/* Preferred Contact Method (Email vs Phone Call) */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
              <span className="font-mono-tech text-[11px] tracking-widest text-white/60 uppercase">
                Preferred Contact
              </span>

              <div
                role="group"
                aria-label="Preferred contact method"
                className="inline-flex rounded-full border border-white/15 bg-[#0B0C0E] p-1"
              >
                <button
                  type="button"
                  onClick={() => setReplyMethod('email')}
                  aria-pressed={replyMethod === 'email'}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono-tech text-[10px] tracking-wider uppercase transition-colors cursor-pointer ${
                    replyMethod === 'email'
                      ? 'bg-[#FACC15] text-[#0B0C0E] font-bold'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  <Mail className="h-3 w-3" />
                  Email
                </button>
                <button
                  type="button"
                  onClick={() => setReplyMethod('phone')}
                  aria-pressed={replyMethod === 'phone'}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono-tech text-[10px] tracking-wider uppercase transition-colors cursor-pointer ${
                    replyMethod === 'phone'
                      ? 'bg-[#0D4F2B] text-[#FACC15] border border-[#22C55E]/40 font-bold'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  <Phone className="h-3 w-3" />
                  Phone Call
                </button>
                <button
                  type="button"
                  onClick={() => setReplyMethod('messenger')}
                  aria-pressed={replyMethod === 'messenger'}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono-tech text-[10px] tracking-wider uppercase transition-colors cursor-pointer ${
                    replyMethod === 'messenger'
                      ? 'bg-[#0D4F2B] text-[#FACC15] border border-[#22C55E]/40 font-bold'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  <MessageCircle className="h-3 w-3" />
                  Messenger
                </button>
              </div>
            </div>

            {/* Name & Email/Phone/Messenger */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="inq-name" className="block font-mono-tech text-[11px] tracking-widest text-white/60 mb-1.5">
                  YOUR NAME OR ORG *
                </label>
                <input
                  id="inq-name"
                  name="name"
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Promoter, brand, or artist name"
                  className="w-full rounded-2xl border border-white/15 bg-[#0B0C0E] px-4 py-2.5 text-sm text-[#F4F3EF] placeholder:text-white/35 focus:border-[#FACC15] focus:outline-none"
                />
              </div>

              {replyMethod === 'phone' ? (
                <div>
                  <label htmlFor="inq-phone" className="block font-mono-tech text-[11px] tracking-widest text-white/60 mb-1.5">
                    PHONE / VIBER / WHATSAPP *
                  </label>
                  <input
                    id="inq-phone"
                    name="phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+63 9XX XXX XXXX"
                    className="w-full rounded-2xl border border-white/15 bg-[#0B0C0E] px-4 py-2.5 text-sm text-[#F4F3EF] placeholder:text-white/35 focus:border-[#FACC15] focus:outline-none"
                  />
                </div>
              ) : replyMethod === 'messenger' ? (
                <div>
                  <label htmlFor="inq-messenger" className="block font-mono-tech text-[11px] tracking-widest text-white/60 mb-1.5">
                    YOUR FB / MESSENGER *
                  </label>
                  <input
                    id="inq-messenger"
                    name="messenger"
                    type="text"
                    required
                    autoComplete="off"
                    value={messengerHandle}
                    onChange={(e) => setMessengerHandle(e.target.value)}
                    placeholder="FB name or m.me/username"
                    className="w-full rounded-2xl border border-white/15 bg-[#0B0C0E] px-4 py-2.5 text-sm text-[#F4F3EF] placeholder:text-white/35 focus:border-[#FACC15] focus:outline-none"
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="inq-email" className="block font-mono-tech text-[11px] tracking-widest text-white/60 mb-1.5">
                    EMAIL *
                  </label>
                  <input
                    id="inq-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full rounded-2xl border border-white/15 bg-[#0B0C0E] px-4 py-2.5 text-sm text-[#F4F3EF] placeholder:text-white/35 focus:border-[#FACC15] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Purpose Dropdown & City/Venue (3-API Autocomplete for Events) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="inq-purpose" className="block font-mono-tech text-[11px] tracking-widest text-white/60 mb-1.5">
                  PURPOSE
                </label>
                <select
                  id="inq-purpose"
                  name="purpose"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as InquiryKind)}
                  className="hrld-select"
                >
                  {INQUIRY_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div ref={locationBoxRef} className="relative">
                <label htmlFor="inq-loc" className="block font-mono-tech text-[11px] tracking-widest text-white/60 mb-1.5">
                  {kind === 'event' ? 'CITY & VENUE' : kind === 'collab' ? 'DEMO OR SOCIAL LINK' : 'COMPANY OR PUBLICATION'}
                </label>
                <div className="relative">
                  <input
                    id="inq-loc"
                    name="locationOrOrg"
                    type={kind === 'collab' ? 'url' : 'text'}
                    value={locationOrOrg}
                    autoComplete="off"
                    role={kind === 'event' ? 'combobox' : undefined}
                    aria-expanded={kind === 'event' ? locationOpen : undefined}
                    aria-controls={kind === 'event' ? 'inq-location-listbox' : undefined}
                    aria-autocomplete={kind === 'event' ? 'list' : undefined}
                    onFocus={() => {
                      if (kind === 'event') setLocationOpen(true);
                    }}
                    onChange={(e) => {
                      setLocationOrOrg(e.target.value);
                      if (kind === 'event') setLocationOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (kind !== 'event' || !locationOpen) return;
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setHighlightedIdx((prev) =>
                          locationResults.length === 0 ? -1 : (prev + 1) % locationResults.length
                        );
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setHighlightedIdx((prev) =>
                          locationResults.length === 0
                            ? -1
                            : (prev - 1 + locationResults.length) % locationResults.length
                        );
                      } else if (e.key === 'Enter' && highlightedIdx >= 0 && locationResults[highlightedIdx]) {
                        e.preventDefault();
                        handleSelectLocation(locationResults[highlightedIdx]);
                      } else if (e.key === 'Escape') {
                        setLocationOpen(false);
                      }
                    }}
                    placeholder={
                      kind === 'event'
                        ? 'Search city or venue...'
                        : kind === 'collab'
                          ? 'https://...'
                          : 'Outlet, brand, or label'
                    }
                    className={`w-full rounded-2xl border border-white/15 bg-[#0B0C0E] py-2.5 pl-4 text-sm text-[#F4F3EF] placeholder:text-white/35 focus:border-[#FACC15] focus:outline-none ${
                      kind === 'event' ? 'pr-10' : 'pr-4'
                    }`}
                  />
                  {kind === 'event' && (
                    <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-white/45">
                      {locationLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#FACC15]" />
                      ) : (
                        <MapPin className="h-4 w-4" />
                      )}
                    </span>
                  )}
                </div>

                {kind === 'event' && locationOpen && (
                  <ul
                    id="inq-location-listbox"
                    role="listbox"
                    aria-label="Location suggestions"
                    className="absolute right-0 left-0 z-30 mt-1.5 max-h-56 overflow-y-auto rounded-2xl border border-white/15 bg-[#0B0C0E] p-1.5 shadow-[0_18px_40px_rgba(0,0,0,0.8)]"
                  >
                    {locationResults.length === 0 ? (
                      <li className="px-3 py-2 text-xs text-white/60">
                        {locationLoading ? 'Searching locations...' : 'No matching places found. Keep typing your venue.'}
                      </li>
                    ) : (
                      locationResults.map((item, idx) => {
                        const isHighlighted = idx === highlightedIdx;
                        return (
                          <li key={item.id} role="option" aria-selected={isHighlighted}>
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelectLocation(item);
                              }}
                              onMouseEnter={() => setHighlightedIdx(idx)}
                              className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer ${
                                isHighlighted
                                  ? 'bg-[#0D4F2B] text-[#F4F3EF]'
                                  : 'text-[#F4F3EF] hover:bg-white/6'
                              }`}
                            >
                              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FACC15]" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-xs font-semibold">{item.primary}</span>
                                {item.secondary && (
                                  <span className="block truncate text-[11px] text-white/55">{item.secondary}</span>
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })
                    )}
                  </ul>
                )}
              </div>
            </div>

            {/* Best Time to Call (Single clean dropdown when Phone Call is chosen) */}
            {replyMethod === 'phone' && (
              <div>
                <label htmlFor="inq-call-window" className="block font-mono-tech text-[11px] tracking-widest text-white/60 mb-1.5">
                  BEST TIME TO CALL
                </label>
                <select
                  id="inq-call-window"
                  name="callWindow"
                  value={callWindow}
                  onChange={(e) => setCallWindow(e.target.value)}
                  className="hrld-select"
                >
                  <option value="Morning (9 AM - 12 PM)">Morning (9 AM - 12 PM)</option>
                  <option value="Afternoon (1 PM - 5 PM)">Afternoon (1 PM - 5 PM)</option>
                  <option value="Evening (6 PM - 9 PM)">Evening (6 PM - 9 PM)</option>
                  <option value="Flexible / Anytime">Flexible / Anytime</option>
                </select>
              </div>
            )}

            {/* Details & Honeypot */}
            <div>
              <input
                type="text"
                name="_honey"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />
              <label htmlFor="inq-msg" className="block font-mono-tech text-[11px] tracking-widest text-white/60 mb-1.5">
                DETAILS *
              </label>
              <textarea
                id="inq-msg"
                name="message"
                required
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share set time, project details, licensing scope, or press questions..."
                className="w-full rounded-2xl border border-white/15 bg-[#0B0C0E] px-4 py-2.5 text-sm text-[#F4F3EF] placeholder:text-white/35 focus:border-[#FACC15] focus:outline-none resize-y"
              />
            </div>

            {submitError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-400/35 bg-red-950/35 px-4 py-2.5 text-xs text-red-200"
              >
                <span>{submitError}</span>
                <a
                  href={buildMailtoHref()}
                  className="font-mono-tech font-bold text-[#FACC15] underline underline-offset-2"
                >
                  Open Email App
                </a>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3 font-mono-tech text-xs text-white/50">
                <span>Direct: {MANAGEMENT_EMAIL}</span>
                <a
                  href={MESSENGER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#22C55E]/35 bg-[#0D4F2B]/55 px-3 py-1 text-[11px] font-semibold text-[#FACC15] hover:border-[#FACC15] hover:bg-[#0D4F2B] transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>Direct Messenger</span>
                </a>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-7 py-3 text-sm font-bold text-[#0B0C0E] transition-transform duration-200 hover:scale-[1.03] disabled:opacity-60 disabled:pointer-events-none cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>{submitting ? 'Sending...' : 'Send Inquiry'}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  );
};
