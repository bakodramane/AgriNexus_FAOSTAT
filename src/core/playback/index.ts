// Pure period playback reducer (M5-10; P-SH-08, R-UX-05). Zero React or browser globals.
// Reimplemented in idea from AgriWorld src/components/Timeline.tsx (MIT, ee36c4af0673bcd0ce6c13b675715d525d95a63a)
// and Zero Hunger Explorer src/components/TimeMachineBar.tsx (Apache-2.0, 57f67c3b54a01198259695c4560677cb66f88865).
// Steps strictly through the series' own native periods in chronological order; never interpolates
// or invents periods. Guards reduced motion, stops at the end by default, waits for data before
// advancing, and tracks a monotonic request sequence so stale slice loads are aborted/ignored.

export type PlaybackPauseReason = 'user' | 'end' | 'blur' | 'hidden' | 'reduced_motion' | 'held_shards';

export interface PlaybackState {
  playing: boolean;
  /** Target native period_id for playback, or null when idle. */
  currentPeriodId: string | null;
  /** True while waiting for the current step's data to settle before advancing. */
  waitingForData: boolean;
  /** Monotonic request token incremented on each step or cancellation to reject stale responses. */
  requestSeq: number;
  /** Reason playback paused or stopped, for accessible announcements and testing. */
  pauseReason: PlaybackPauseReason | null;
  /** Loop back to the first native period at the end (default false: stop at last period). */
  loop: boolean;
}

export type PlaybackAction =
  | {
      type: 'PLAY';
      periods: readonly string[];
      currentPeriodId: string | null;
      reducedMotion: boolean;
      dataReady: boolean;
      hasHeldEarlier?: boolean;
    }
  | {
      type: 'PAUSE';
      reason: Exclude<PlaybackPauseReason, 'end'>;
    }
  | {
      type: 'STEP_BACK';
      periods: readonly string[];
      currentPeriodId: string | null;
      dataReady?: boolean;
    }
  | {
      type: 'STEP_FORWARD';
      periods: readonly string[];
      currentPeriodId: string | null;
      dataReady?: boolean;
    }
  | {
      type: 'DATA_READY';
      requestSeq: number;
    }
  | {
      type: 'TICK';
      periods: readonly string[];
      currentPeriodId: string | null;
      dataReady: boolean;
      reducedMotion: boolean;
      /** When true, the next period's slice is already loaded synchronously; defaults to false. */
      nextDataReady?: boolean;
    }
  | {
      type: 'RESET';
      currentPeriodId?: string | null;
    };

export function initialPlaybackState(currentPeriodId: string | null = null, loop = false): PlaybackState {
  return {
    playing: false,
    currentPeriodId,
    waitingForData: false,
    requestSeq: 0,
    pauseReason: null,
    loop,
  };
}

/** Extract native period identifiers in order without inventing or interpolating intermediate periods. */
export function nativePeriodIds(periods: readonly { period_id: string }[]): string[] {
  return periods.map((p) => p.period_id);
}

/** True when an async slice response belongs to an older step and must be discarded/aborted. */
export function isStalePlaybackRequest(requestSeq: number, currentSeq: number): boolean {
  return requestSeq !== currentSeq;
}

export function playbackReducer(state: PlaybackState, action: PlaybackAction): PlaybackState {
  switch (action.type) {
    case 'PLAY': {
      if (action.reducedMotion) {
        return {
          ...state,
          playing: false,
          waitingForData: false,
          requestSeq: state.requestSeq + 1,
          pauseReason: 'reduced_motion',
        };
      }
      if (action.periods.length < 2) {
        return {
          ...state,
          playing: false,
          waitingForData: false,
          pauseReason: action.hasHeldEarlier ? 'held_shards' : 'end',
        };
      }
      const idx = action.currentPeriodId ? action.periods.indexOf(action.currentPeriodId) : action.periods.length - 1;
      const startPeriod =
        idx < 0 || idx >= action.periods.length - 1
          ? (action.periods[0] as string)
          : (action.periods[idx] as string);
      const restarting = startPeriod !== action.currentPeriodId;
      return {
        ...state,
        playing: true,
        currentPeriodId: startPeriod,
        waitingForData: restarting ? true : !action.dataReady,
        requestSeq: state.requestSeq + 1,
        pauseReason: null,
      };
    }

    case 'PAUSE': {
      if (!state.playing && state.pauseReason === action.reason && !state.waitingForData) return state;
      return {
        ...state,
        playing: false,
        waitingForData: false,
        requestSeq: state.requestSeq + 1,
        pauseReason: action.reason,
      };
    }

    case 'STEP_BACK': {
      if (action.periods.length === 0) {
        return {
          ...state,
          playing: false,
          waitingForData: false,
          requestSeq: state.requestSeq + 1,
          pauseReason: 'user',
        };
      }
      const cur = action.currentPeriodId ?? state.currentPeriodId;
      const idx = cur ? action.periods.indexOf(cur) : action.periods.length - 1;
      const nextIdx = idx <= 0 ? 0 : idx - 1;
      const target = action.periods[nextIdx] as string;
      const changed = target !== cur;
      return {
        ...state,
        playing: false,
        currentPeriodId: target,
        waitingForData: changed && action.dataReady === false,
        requestSeq: changed || state.playing ? state.requestSeq + 1 : state.requestSeq,
        pauseReason: 'user',
      };
    }

    case 'STEP_FORWARD': {
      if (action.periods.length === 0) {
        return {
          ...state,
          playing: false,
          waitingForData: false,
          requestSeq: state.requestSeq + 1,
          pauseReason: 'user',
        };
      }
      const cur = action.currentPeriodId ?? state.currentPeriodId;
      const idx = cur ? action.periods.indexOf(cur) : action.periods.length - 1;
      const nextIdx = idx < 0 || idx >= action.periods.length - 1 ? action.periods.length - 1 : idx + 1;
      const target = action.periods[nextIdx] as string;
      const changed = target !== cur;
      return {
        ...state,
        playing: false,
        currentPeriodId: target,
        waitingForData: changed && action.dataReady === false,
        requestSeq: changed || state.playing ? state.requestSeq + 1 : state.requestSeq,
        pauseReason: 'user',
      };
    }

    case 'DATA_READY': {
      if (isStalePlaybackRequest(action.requestSeq, state.requestSeq)) return state;
      if (!state.waitingForData) return state;
      return {
        ...state,
        waitingForData: false,
      };
    }

    case 'TICK': {
      if (!state.playing) return state;
      if (action.reducedMotion) {
        return {
          ...state,
          playing: false,
          waitingForData: false,
          requestSeq: state.requestSeq + 1,
          pauseReason: 'reduced_motion',
        };
      }
      if (!action.dataReady || state.waitingForData) return state;
      if (action.periods.length === 0) {
        return {
          ...state,
          playing: false,
          waitingForData: false,
          requestSeq: state.requestSeq + 1,
          pauseReason: 'end',
        };
      }
      const cur = action.currentPeriodId ?? state.currentPeriodId;
      const idx = cur ? action.periods.indexOf(cur) : -1;
      if (idx < 0 || idx >= action.periods.length - 1) {
        if (state.loop && action.periods.length >= 2) {
          return {
            ...state,
            playing: true,
            currentPeriodId: action.periods[0] as string,
            waitingForData: !action.nextDataReady,
            requestSeq: state.requestSeq + 1,
            pauseReason: null,
          };
        }
        return {
          ...state,
          playing: false,
          currentPeriodId: action.periods[action.periods.length - 1] ?? state.currentPeriodId,
          waitingForData: false,
          requestSeq: state.requestSeq + 1,
          pauseReason: 'end',
        };
      }
      return {
        ...state,
        playing: true,
        currentPeriodId: action.periods[idx + 1] as string,
        waitingForData: !action.nextDataReady,
        requestSeq: state.requestSeq + 1,
        pauseReason: null,
      };
    }

    case 'RESET': {
      return {
        ...initialPlaybackState(action.currentPeriodId ?? null, state.loop),
        requestSeq: state.requestSeq + 1,
      };
    }
  }
}
