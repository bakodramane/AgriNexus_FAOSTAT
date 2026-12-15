// Pure period playback reducer tests (M5-10; P-SH-08, R-UX-05).
import { describe, expect, it } from 'vitest';
import {
  initialPlaybackState,
  isStalePlaybackRequest,
  nativePeriodIds,
  playbackReducer,
} from '@/core';

describe('period playback reducer (P-SH-08, R-UX-05)', () => {
  it('steps strictly through native annual, multi-year, and meteorological periods without inventing intermediate periods', () => {
    const multiYear = nativePeriodIds([
      { period_id: '2019-2021' },
      { period_id: '2020-2022' },
      { period_id: '2022-2024' }, // gap: 2021-2023 absent, must never be invented
    ]);
    let st = initialPlaybackState('2019-2021');
    st = playbackReducer(st, {
      type: 'PLAY',
      periods: multiYear,
      currentPeriodId: '2019-2021',
      reducedMotion: false,
      dataReady: true,
    });
    expect(st.playing).toBe(true);
    expect(st.currentPeriodId).toBe('2019-2021');

    st = playbackReducer(st, {
      type: 'TICK',
      periods: multiYear,
      currentPeriodId: st.currentPeriodId,
      dataReady: true,
      reducedMotion: false,
      nextDataReady: true,
    });
    expect(st.currentPeriodId).toBe('2020-2022');

    st = playbackReducer(st, {
      type: 'TICK',
      periods: multiYear,
      currentPeriodId: st.currentPeriodId,
      dataReady: true,
      reducedMotion: false,
      nextDataReady: true,
    });
    expect(st.currentPeriodId).toBe('2022-2024');

    // Meteorological years also step strictly as themselves.
    const met = nativePeriodIds([{ period_id: 'met-2020' }, { period_id: 'met-2023' }]);
    const stepped = playbackReducer(initialPlaybackState('met-2020'), {
      type: 'STEP_FORWARD',
      periods: met,
      currentPeriodId: 'met-2020',
    });
    expect(stepped.currentPeriodId).toBe('met-2023');
    expect(stepped.playing).toBe(false);
  });

  it('stops at the last period by default and restarts from the first period when Play is pressed at the end', () => {
    const periods = ['2020', '2021', '2022'];
    let st = playbackReducer(initialPlaybackState('2022'), {
      type: 'PLAY',
      periods,
      currentPeriodId: '2022',
      reducedMotion: false,
      dataReady: true,
    });
    expect(st.playing).toBe(true);
    expect(st.currentPeriodId).toBe('2020');
    // Restarting to another period waits for its data first.
    expect(st.waitingForData).toBe(true);
    st = playbackReducer(st, { type: 'DATA_READY', requestSeq: st.requestSeq });
    expect(st.waitingForData).toBe(false);

    // Advance 2020 -> 2021 -> 2022 -> stop
    st = playbackReducer(st, { type: 'TICK', periods, currentPeriodId: st.currentPeriodId, dataReady: true, reducedMotion: false, nextDataReady: true });
    expect(st.currentPeriodId).toBe('2021');
    st = playbackReducer(st, { type: 'TICK', periods, currentPeriodId: st.currentPeriodId, dataReady: true, reducedMotion: false, nextDataReady: true });
    expect(st.currentPeriodId).toBe('2022');
    st = playbackReducer(st, { type: 'TICK', periods, currentPeriodId: st.currentPeriodId, dataReady: true, reducedMotion: false, nextDataReady: true });
    expect(st.playing).toBe(false);
    expect(st.pauseReason).toBe('end');
    expect(st.currentPeriodId).toBe('2022');
  });

  it('loops only when the documented loop option is explicitly enabled', () => {
    const periods = ['2020', '2021'];
    let st = playbackReducer(initialPlaybackState('2020', true), {
      type: 'PLAY',
      periods,
      currentPeriodId: '2020',
      reducedMotion: false,
      dataReady: true,
    });
    st = playbackReducer(st, { type: 'TICK', periods, currentPeriodId: '2020', dataReady: true, reducedMotion: false, nextDataReady: true });
    expect(st.currentPeriodId).toBe('2021');
    st = playbackReducer(st, { type: 'TICK', periods, currentPeriodId: '2021', dataReady: true, reducedMotion: false, nextDataReady: true });
    expect(st.playing).toBe(true);
    expect(st.currentPeriodId).toBe('2020');
  });

  it('pauses on user interaction, focus blur, tab hidden, and manual steps', () => {
    const periods = ['2020', '2021', '2022'];
    const playing = playbackReducer(initialPlaybackState('2020'), {
      type: 'PLAY',
      periods,
      currentPeriodId: '2020',
      reducedMotion: false,
      dataReady: true,
    });

    for (const reason of ['user', 'blur', 'hidden', 'held_shards'] as const) {
      const paused = playbackReducer(playing, { type: 'PAUSE', reason });
      expect(paused.playing).toBe(false);
      expect(paused.pauseReason).toBe(reason);
      expect(paused.requestSeq).toBeGreaterThan(playing.requestSeq);
    }

    const back = playbackReducer(playing, { type: 'STEP_BACK', periods, currentPeriodId: '2021' });
    expect(back.playing).toBe(false);
    expect(back.currentPeriodId).toBe('2020');
    expect(back.pauseReason).toBe('user');
  });

  it('refuses auto-advance under prefers-reduced-motion on PLAY and pauses on TICK', () => {
    const periods = ['2020', '2021', '2022'];
    const refused = playbackReducer(initialPlaybackState('2020'), {
      type: 'PLAY',
      periods,
      currentPeriodId: '2020',
      reducedMotion: true,
      dataReady: true,
    });
    expect(refused.playing).toBe(false);
    expect(refused.pauseReason).toBe('reduced_motion');

    // If reduced motion turns on mid-playback, TICK pauses immediately without advancing.
    const started = playbackReducer(initialPlaybackState('2020'), {
      type: 'PLAY',
      periods,
      currentPeriodId: '2020',
      reducedMotion: false,
      dataReady: true,
    });
    const halted = playbackReducer(started, {
      type: 'TICK',
      periods,
      currentPeriodId: '2020',
      dataReady: true,
      reducedMotion: true,
    });
    expect(halted.playing).toBe(false);
    expect(halted.currentPeriodId).toBe('2020');
    expect(halted.pauseReason).toBe('reduced_motion');
  });

  it('waits for the current period data before advancing and rejects stale slice request tokens (R-UX-05)', () => {
    const periods = ['2020', '2021', '2022'];
    let st = playbackReducer(initialPlaybackState('2020'), {
      type: 'PLAY',
      periods,
      currentPeriodId: '2020',
      reducedMotion: false,
      dataReady: false,
    });
    expect(st.waitingForData).toBe(true);
    const seq1 = st.requestSeq;

    // Tick while data is not ready must NOT advance.
    const stillWaiting = playbackReducer(st, {
      type: 'TICK',
      periods,
      currentPeriodId: '2020',
      dataReady: false,
      reducedMotion: false,
    });
    expect(stillWaiting.currentPeriodId).toBe('2020');
    expect(stillWaiting.waitingForData).toBe(true);

    // Stale DATA_READY from an older sequence is ignored.
    expect(isStalePlaybackRequest(seq1 - 1, seq1)).toBe(true);
    const ignoredStale = playbackReducer(st, { type: 'DATA_READY', requestSeq: seq1 - 1 });
    expect(ignoredStale.waitingForData).toBe(true);

    // Matching DATA_READY unblocks the next step.
    st = playbackReducer(st, { type: 'DATA_READY', requestSeq: seq1 });
    expect(st.waitingForData).toBe(false);

    // Next TICK advances and bumps requestSeq so seq1 is now stale.
    st = playbackReducer(st, {
      type: 'TICK',
      periods,
      currentPeriodId: '2020',
      dataReady: true,
      reducedMotion: false,
    });
    expect(st.currentPeriodId).toBe('2021');
    expect(st.waitingForData).toBe(true);
    expect(isStalePlaybackRequest(seq1, st.requestSeq)).toBe(true);

    // Late arrival from seq1 must never mark seq2 ready.
    const afterLate = playbackReducer(st, { type: 'DATA_READY', requestSeq: seq1 });
    expect(afterLate.waitingForData).toBe(true);
  });
});
