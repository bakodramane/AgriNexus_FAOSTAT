// Lazy-loaded period playback runtime (M5-10; P-SH-08, R-UX-05). Mounted only when the reader
// activates playback so cold map loads pay zero extra JS, timer, or listener cost.
import { type RefObject, useEffect, useReducer, useRef } from 'react';
import {
  initialPlaybackState,
  isStalePlaybackRequest,
  type PlaybackPauseReason,
  playbackReducer,
} from '@/core';

export const PLAYBACK_STEP_MS = 850;

export interface PlaybackEngineProps {
  /** Native period IDs in chronological order. */
  periodIds: readonly string[];
  /** Currently rendered period ID. */
  activePeriodId: string | null;
  /** True when observations for `activePeriodId` are loaded and not waiting on shards. */
  dataReady: boolean;
  /** True when OS prefers-reduced-motion is active. */
  reducedMotion: boolean;
  /** True when low-bandwidth mode is holding older decade shards. */
  hasHeldEarlier: boolean;
  /** Container ref for the period control bar; leaving focus pauses playback. */
  containerRef: RefObject<HTMLDivElement | null>;
  /** Commit the next period to view state (and update map + table). */
  onStepPeriod: (periodId: string) => void;
  /** Notify parent when playback stops or pauses (unmounts engine). */
  onStopped: (reason: PlaybackPauseReason) => void;
}

export default function PlaybackEngine({
  periodIds,
  activePeriodId,
  dataReady,
  reducedMotion,
  hasHeldEarlier,
  containerRef,
  onStepPeriod,
  onStopped,
}: PlaybackEngineProps) {
  const [state, dispatch] = useReducer(playbackReducer, activePeriodId, (initial) =>
    initialPlaybackState(initial, false),
  );
  const stepControllerRef = useRef<AbortController | null>(null);
  const startedRef = useRef(false);
  const lastCommittedRef = useRef<string | null>(activePeriodId);
  const onStepRef = useRef(onStepPeriod);
  const onStoppedRef = useRef(onStopped);

  useEffect(() => {
    onStepRef.current = onStepPeriod;
    onStoppedRef.current = onStopped;
  });

  // Start playback once mounted.
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    dispatch({
      type: 'PLAY',
      periods: periodIds,
      currentPeriodId: activePeriodId,
      reducedMotion,
      dataReady,
      hasHeldEarlier,
    });
  }, [periodIds, activePeriodId, reducedMotion, dataReady, hasHeldEarlier]);

  // Abort any in-flight step controller whenever requestSeq advances or the engine unmounts.
  useEffect(() => {
    stepControllerRef.current?.abort();
    const controller = new AbortController();
    stepControllerRef.current = controller;
    return () => {
      controller.abort();
    };
  }, [state.requestSeq]);

  // Commit the target period whenever playback advances it.
  useEffect(() => {
    if (!state.playing || !state.currentPeriodId) return;
    if (state.currentPeriodId !== lastCommittedRef.current) {
      lastCommittedRef.current = state.currentPeriodId;
      onStepRef.current(state.currentPeriodId);
    }
  }, [state.playing, state.currentPeriodId, state.requestSeq]);

  // Wait for the target period's data AND one painted frame before marking the step ready (R-UX-05).
  useEffect(() => {
    if (!state.playing || !state.waitingForData) return;
    if (!dataReady || activePeriodId !== state.currentPeriodId) return;
    const seq = state.requestSeq;
    const controller = stepControllerRef.current;
    const frameId = requestAnimationFrame(() => {
      if (controller?.signal.aborted) return;
      if (!isStalePlaybackRequest(seq, state.requestSeq)) {
        dispatch({ type: 'DATA_READY', requestSeq: seq });
      }
    });
    return () => cancelAnimationFrame(frameId);
  }, [state.playing, state.waitingForData, state.currentPeriodId, state.requestSeq, dataReady, activePeriodId]);

  // Schedule the next native period tick only once the current period is settled.
  useEffect(() => {
    if (!state.playing || state.waitingForData || !dataReady) return;
    const timer = window.setTimeout(() => {
      dispatch({
        type: 'TICK',
        periods: periodIds,
        currentPeriodId: activePeriodId,
        dataReady,
        reducedMotion,
      });
    }, PLAYBACK_STEP_MS);
    return () => window.clearTimeout(timer);
  }, [state.playing, state.waitingForData, state.requestSeq, periodIds, activePeriodId, dataReady, reducedMotion]);

  // Pause when reduced motion turns on mid-playback.
  useEffect(() => {
    if (reducedMotion && state.playing) {
      dispatch({ type: 'PAUSE', reason: 'reduced_motion' });
    }
  }, [reducedMotion, state.playing]);

  // Pause when tab is hidden, window blurs, or focus leaves the period control bar.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) dispatch({ type: 'PAUSE', reason: 'hidden' });
    };
    const onWindowBlur = () => {
      dispatch({ type: 'PAUSE', reason: 'blur' });
    };
    const container = containerRef.current;
    const onFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget as Node | null;
      if (container && next && container.contains(next)) return;
      // Ignore transient null relatedTarget on the play button itself; pause on leaving focus.
      if (next !== null) dispatch({ type: 'PAUSE', reason: 'blur' });
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onWindowBlur);
    container?.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onWindowBlur);
      container?.removeEventListener('focusout', onFocusOut);
    };
  }, [containerRef]);

  // Report pause/end back to IndicatorView once started.
  useEffect(() => {
    if (startedRef.current && !state.playing && state.pauseReason !== null) {
      onStoppedRef.current(state.pauseReason);
    }
  }, [state.playing, state.pauseReason]);

  return null;
}
