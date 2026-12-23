import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PortfolioProvider } from '../../context/PortfolioContext';
import { AudioEngineProvider } from '../../context/AudioEngineContext';
import { Album7665Section, ReleaseTab } from '../Album7665Section';

const ReleasesHarness: React.FC = () => {
  const [releaseTab, setReleaseTab] = useState<ReleaseTab>('ALBUM');
  return (
    <PortfolioProvider>
      <AudioEngineProvider>
        <Album7665Section releaseTab={releaseTab} onChangeReleaseTab={setReleaseTab} />
      </AudioEngineProvider>
    </PortfolioProvider>
  );
};

describe('Album7665Section auto-advance on track end (React Testing Library)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('moves both left wheel and right tracklist automatically when a Single or EP track finishes', async () => {
    const audioInstances: HTMLAudioElement[] = [];
    const NativeAudio = globalThis.Audio;
    vi.spyOn(globalThis, 'Audio').mockImplementation(function MockAudio() {
      const instance = new NativeAudio();
      instance.play = vi.fn().mockResolvedValue(undefined);
      instance.pause = vi.fn();
      audioInstances.push(instance);
      return instance;
    } as unknown as typeof Audio);

    const user = userEvent.setup();
    render(<ReleasesHarness />);

    const audio = audioInstances[0];
    expect(audio).toBeDefined();

    // Jump to EP and start the final EP track ("NARA NIMO")
    await user.click(screen.getByRole('button', { name: 'EP' }));
    expect(screen.getByRole('heading', { level: 3, name: 'HRLD EP' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /nara nimo/i }));

    // When NARA NIMO ends, both left focal cover and right panel move to LAB U LAB (SINGLE)
    act(() => {
      audio.dispatchEvent(new Event('ended'));
    });

    expect(await screen.findByRole('heading', { level: 3, name: 'LAB U LAB' })).toBeInTheDocument();
    expect(screen.getByText('SINGLE / 1 TRACK')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /play lab u lab/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'SINGLE' })).toHaveClass('bg-[#FACC15]');

    // When the Single LAB U LAB ends, both left focal cover and right panel wrap cleanly to 7665 (ALBUM)
    act(() => {
      audio.dispatchEvent(new Event('ended'));
    });

    expect(await screen.findByRole('heading', { level: 3, name: '7665' })).toBeInTheDocument();
    expect(screen.getByText('ALBUM / 7 TRACKS')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /play 7665/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ALBUM' })).toHaveClass('bg-[#FACC15]');
  });
});
