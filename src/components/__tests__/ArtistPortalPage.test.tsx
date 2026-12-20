import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PortfolioProvider } from '../../context/PortfolioContext';
import { PORTFOLIO_DATA, PortfolioData } from '../../data/catalog';
import { ArtistPortalPage } from '../ArtistPortalPage';
import { BookingFooter } from '../BookingFooter';

function cloneBasePortfolio(): PortfolioData {
  return structuredClone(PORTFOLIO_DATA);
}

function mockPortalFetch(options: {
  authenticated?: boolean;
  portfolio?: PortfolioData;
  loginSucceeds?: boolean;
} = {}) {
  const {
    authenticated = false,
    portfolio = cloneBasePortfolio(),
    loginSucceeds = true,
  } = options;

  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = (init?.method || 'GET').toUpperCase();

    if (url.startsWith('/api/portal-auth')) {
      if (method === 'GET') {
        return new Response(
          JSON.stringify({ authenticated, configured: true, mode: 'local-dev' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (method === 'POST') {
        if (!loginSucceeds) {
          return new Response(
            JSON.stringify({ error: 'Incorrect password' }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({ authenticated: true, mode: 'local-dev' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (method === 'DELETE') {
        return new Response(
          JSON.stringify({ authenticated: false }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    if (url.startsWith('/api/portal-publish') && method === 'GET') {
      return new Response(
        JSON.stringify({ ok: true, mode: 'local-dev', portfolio }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('HRLD Artist Portal & Limits (React Testing Library)', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders login screen with Artist Video 3 backdrop, left-aligned Back to Site, and signs in', async () => {
    mockPortalFetch({ authenticated: false, loginSucceeds: true });
    const user = userEvent.setup();

    const { container } = render(
      <PortfolioProvider>
        <ArtistPortalPage onExitPortal={vi.fn()} />
      </PortfolioProvider>
    );

    const heading = await screen.findByRole('heading', { name: /hrld vicada portal/i });
    expect(heading).toHaveClass('mt-8');

    const backBtn = screen.getByRole('button', { name: /back to site/i });
    expect(backBtn.parentElement).toHaveClass('justify-start');

    const bgVideo = container.querySelector('video');
    expect(bgVideo).not.toBeNull();
    expect(bgVideo).toHaveAttribute('src', '/Artist/Artist%20Video%203.mp4');

    const passInput = screen.getByLabelText(/portal password/i);
    await user.type(passInput, 'hrld-dev');
    await user.click(screen.getByRole('button', { name: /enter artist portal/i }));

    expect(await screen.findByText(/admin portal/i)).toBeInTheDocument();
    expect(screen.getByText(/512 KB JSON/i)).toBeInTheDocument();
  });

  it('places all 6 section tabs in the sticky footer and keeps developer credit hardcoded & non-editable', async () => {
    mockPortalFetch({ authenticated: true });
    const user = userEvent.setup();

    render(
      <PortfolioProvider>
        <ArtistPortalPage onExitPortal={vi.fn()} />
      </PortfolioProvider>
    );

    await screen.findByText(/admin portal/i);

    const footer = screen.getByRole('contentinfo');
    const footerNav = within(footer).getByRole('navigation', { name: /portal sections/i });
    expect(within(footerNav).getByRole('button', { name: /tracks & releases/i })).toBeInTheDocument();
    expect(within(footerNav).getByRole('button', { name: /live & mvs/i })).toBeInTheDocument();
    expect(within(footerNav).getByRole('button', { name: /gallery & stickers/i })).toBeInTheDocument();
    expect(within(footerNav).getByRole('button', { name: /hero & marquee/i })).toBeInTheDocument();
    expect(within(footerNav).getByRole('button', { name: /story & links/i })).toBeInTheDocument();

    const bookingTab = within(footerNav).getByRole('button', { name: /booking & footer/i });
    await user.click(bookingTab);

    expect(await screen.findByLabelText(/management email/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/developer credit/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/developer url/i)).not.toBeInTheDocument();

    cleanup();
    render(
      <PortfolioProvider>
        <BookingFooter onOpenInquiry={vi.fn()} onScrollToTop={vi.fn()} onNavigateSection={vi.fn()} />
      </PortfolioProvider>
    );
    expect(screen.getByText('Developed by Wendel Lapura')).toBeInTheDocument();
    const devLink = screen.getByRole('link', { name: /wendellapura\.vercel\.app/i });
    expect(devLink).toHaveAttribute('href', 'https://wendellapura.vercel.app/');
  });

  it('supports adding unlimited albums/EPs and tracks independently with BPM completely removed', async () => {
    mockPortalFetch({ authenticated: true });
    const user = userEvent.setup();

    render(
      <PortfolioProvider>
        <ArtistPortalPage onExitPortal={vi.fn()} />
      </PortfolioProvider>
    );

    await screen.findByText(/admin portal/i);
    expect(screen.queryByLabelText(/\bbpm\b/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /new album/i }));
    expect(screen.getByRole('button', { name: /add track to new album 3/i })).toBeInTheDocument();
    expect(screen.getByText(/no tracks in new album 3 yet/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add track to new album 3/i }));
    expect(screen.getByText('#01 · NEW TRACK')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /7665 \(album · 7\)/i })).toBeInTheDocument();
  });

  it('enforces the 3-page (42-frame) gallery limit, soft warnings, and blocks inline data URIs', async () => {
    const densePortfolio = cloneBasePortfolio();
    while (densePortfolio.gallery.length < 42) {
      densePortfolio.gallery.push({
        ...densePortfolio.gallery[0],
        id: `extra-p-${densePortfolio.gallery.length}`,
      });
    }
    while (densePortfolio.videos.length < 25) {
      densePortfolio.videos.push({
        ...densePortfolio.videos[0],
        id: `extra-v-${densePortfolio.videos.length}`,
      });
    }
    while (densePortfolio.stickers.length < 37) {
      densePortfolio.stickers.push({
        ...densePortfolio.stickers[0],
        id: `extra-s-${densePortfolio.stickers.length}`,
      });
    }

    mockPortalFetch({ authenticated: true, portfolio: densePortfolio });
    const user = userEvent.setup();

    render(
      <PortfolioProvider>
        <ArtistPortalPage onExitPortal={vi.fn()} />
      </PortfolioProvider>
    );

    // Soft warnings surface above 24 clips and 36 stickers without blocking publish
    expect(
      await screen.findByText(/25 video clips exceeds recommended 24 clips/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/37 stickers exceeds recommended 36 stickers/i)).toBeInTheDocument();
    const publishBtn = screen.getByRole('button', { name: /publish live/i });
    expect(publishBtn).not.toBeDisabled();

    // Gallery capped cleanly at 42 frames (3 pages)
    const footer = screen.getByRole('contentinfo');
    await user.click(within(footer).getByRole('button', { name: /gallery & stickers/i }));
    expect(screen.getByText(/press & street frames \(42\/42\)/i)).toBeInTheDocument();
    const maxFramesBtn = screen.getByRole('button', { name: /max 42 frames reached/i });
    expect(maxFramesBtn).toBeDisabled();

    // Pasting a base64 data URI warns inline and blocks Publish Live
    await user.click(within(footer).getByRole('button', { name: /hero & marquee/i }));
    const heroLogoInput = screen.getByLabelText(/hero logo image url/i);
    fireEvent.change(heroLogoInput, { target: { value: 'data:image/png;base64,AAAA' } });

    expect(screen.getByText(/base64 data urls are blocked/i)).toBeInTheDocument();
    expect(publishBtn).toBeDisabled();
  });

  it('rejects oversized audio uploads client-side and opens VideoTrimmerModal on video selection', async () => {
    const fetchSpy = mockPortalFetch({ authenticated: true });
    const user = userEvent.setup();

    const { container } = render(
      <PortfolioProvider>
        <ArtistPortalPage onExitPortal={vi.fn()} />
      </PortfolioProvider>
    );

    await screen.findByText(/admin portal/i);

    // Reject oversized 26 MB WAV audio track before hitting upload API
    const audioInput = container.querySelector('input[type="file"][accept="audio/*"]') as HTMLInputElement;
    expect(audioInput).not.toBeNull();
    const bigWav = new File(['x'], 'master-stem.wav', { type: 'audio/wav' });
    Object.defineProperty(bigWav, 'size', { value: 26 * 1024 * 1024 });
    fireEvent.change(audioInput, { target: { files: [bigWav] } });

    expect(await screen.findByText(/export as 320kbps mp3 or m4a/i)).toBeInTheDocument();
    expect(
      fetchSpy.mock.calls.some(([u]) => String(u).includes('/api/portal-local-upload'))
    ).toBe(false);

    // Selecting a video in Live & MVs opens the 16s-30s VideoTrimmerModal
    const footer = screen.getByRole('contentinfo');
    await user.click(within(footer).getByRole('button', { name: /live & mvs/i }));

    const videoInput = container.querySelector('input[type="file"][accept="video/mp4,video/*"]') as HTMLInputElement;
    expect(videoInput).not.toBeNull();
    const mvClip = new File(['video-bytes'], 'full-mv.mp4', { type: 'video/mp4' });
    Object.defineProperty(mvClip, 'size', { value: 8 * 1024 * 1024 });
    fireEvent.change(videoInput, { target: { files: [mvClip] } });

    const trimmerDialog = await screen.findByRole('dialog', { name: /trim video clip/i });
    expect(within(trimmerDialog).getByText(/trim & optimize clip/i)).toBeInTheDocument();
    expect(within(trimmerDialog).getByText(/16s–30s highlight clip/i)).toBeInTheDocument();
  });

  it('provides friendly Frame Layout/Focus dropdowns and visual Sticker Wall board + sliders', async () => {
    mockPortalFetch({ authenticated: true });
    const user = userEvent.setup();

    render(
      <PortfolioProvider>
        <ArtistPortalPage onExitPortal={vi.fn()} />
      </PortfolioProvider>
    );

    await screen.findByText(/admin portal/i);

    const footer = screen.getByRole('contentinfo');
    await user.click(within(footer).getByRole('button', { name: /gallery & stickers/i }));

    // Raw Tailwind class inputs replaced by Frame Layout & Photo Focus dropdowns
    expect(screen.queryByLabelText(/grid span class/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/aspect class/i)).not.toBeInTheDocument();
    expect(screen.getAllByLabelText(/frame layout/i).length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText(/photo focus/i).length).toBeGreaterThan(0);

    // Visual sticker placement board + intuitive size/tilt sliders replace raw X/Y number boxes
    expect(screen.queryByLabelText(/x \(%\)/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/y \(%\)/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/interactive sticker placement board/i)).toBeInTheDocument();

    const sizeSlider = screen.getByLabelText(/sticker size/i) as HTMLInputElement;
    fireEvent.change(sizeSlider, { target: { value: '300' } });
    expect(screen.getByText('300px')).toBeInTheDocument();

    const tiltSlider = screen.getByLabelText(/tilt angle/i) as HTMLInputElement;
    fireEvent.change(tiltSlider, { target: { value: '12' } });
    expect(screen.getByText('12°')).toBeInTheDocument();
  });
});
