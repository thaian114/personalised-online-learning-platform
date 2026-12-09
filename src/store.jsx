import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { goals } from './data';
import { FeedbackToast, playFeedbackSound, silenceFeedbackSound } from './feedback';
import {
  assessmentsApi,
  auth,
  coursesApi,
  getToken,
  learningApi,
  notificationsApi,
  onUnauthorized,
  setToken,
  staffApi,
  toPlacement,
  toQuizResult,
} from './api';

// Only UI conveniences are kept in the browser (quiz drafts). Everything else comes from the API.
const DRAFT_KEY = 'luma-drafts-v2';
const SOUND_KEY = 'luma-feedback-sound';
const Store = createContext(null);

function emptyData() {
  return {
    session: null,
    profile: { name: '', email: '', goal: goals[0], dailyMinutes: 20, level: 'A1' },
    placement: null,
    courses: [],
    users: [],
    enrolled: [],
    completed: {},
    quizResults: {},
    submissions: [],
    reports: [],
    discussions: [],
    notifications: [],
    logs: [],
    stats: null,
  };
}

function readDrafts() {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY));
    return {
      quizDrafts: saved?.quizDrafts && typeof saved.quizDrafts === 'object' ? saved.quizDrafts : {},
      placementDraft:
        saved?.placementDraft && typeof saved.placementDraft === 'object' ? saved.placementDraft : {},
    };
  } catch {
    return { quizDrafts: {}, placementDraft: {} };
  }
}

// Which slices each role needs, and how to load them.
const LOADERS = {
  courses: async (role) =>
    role === 'student' ? coursesApi.published() : coursesApi.manageable(),
  progress: async () => {
    const p = await learningApi.progress();
    return { enrolled: p.enrolledCourses || [], completed: p.completed || {} };
  },
  quizResults: async () => {
    const list = await assessmentsApi.myQuizResults();
    return {
      quizResults: Object.fromEntries(list.map((q) => [q.courseId + '-' + q.lessonId, toQuizResult(q)])),
    };
  },
  submissions: async (role) =>
    role === 'student' ? assessmentsApi.mySubmissions() : assessmentsApi.instructorSubmissions(),
  notifications: async () => notificationsApi.list(),
  discussions: async () => staffApi.discussions(),
  users: async () =>
    (await staffApi.users()).map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      active: u.active,
      level: u.level,
      goal: u.goal,
    })),
  reports: async () => staffApi.reports(),
  logs: async () => staffApi.logs(),
  stats: async () => staffApi.stats(),
};

const ROLE_SLICES = {
  student: ['courses', 'progress', 'quizResults', 'submissions', 'notifications'],
  instructor: ['courses', 'submissions', 'discussions', 'notifications'],
  admin: ['courses', 'users', 'reports', 'logs', 'stats', 'notifications'],
};

export function StoreProvider({ children }) {
  const [state, setState] = useState(() => ({ ...emptyData(), ...readDrafts() }));
  const [booting, setBooting] = useState(() => Boolean(getToken()));
  const [toast, setToast] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return localStorage.getItem(SOUND_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const sessionRef = useRef(null);
  sessionRef.current = state.session;

  const playFeedback = useCallback(
    (tone) => {
      if (soundEnabled) void playFeedbackSound(tone);
    },
    [soundEnabled],
  );
  // REUSE(FEEDBACK): notify(message, 'success' | 'danger' | 'primary'); success/danger có âm.
  const notify = useCallback(
    (message, tone = 'success') => {
      setToast({ message, tone, id: crypto.randomUUID() });
      playFeedback(tone);
    },
    [playFeedback],
  );
  function toggleSound() {
    const enabled = !soundEnabled;
    setSoundEnabled(enabled);
    if (!enabled) silenceFeedbackSound();
    try {
      localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off');
    } catch {
      // Keep the preference in memory when storage is unavailable.
    }
  }
  // REUSE(STORE): update() merges the top level only; use it for local UI state (drafts)
  // and to apply data returned by the API. Never put fetch/notify inside the updater.
  const update = useCallback(
    (change) =>
      setState((previous) => ({
        ...previous,
        ...(typeof change === 'function' ? change(previous) : change),
      })),
    [],
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ quizDrafts: state.quizDrafts, placementDraft: state.placementDraft }),
      );
    } catch {
      // Drafts are a convenience only.
    }
  }, [state.quizDrafts, state.placementDraft]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  /** Reload slices from the API. refresh() reloads everything the current role needs. */
  const refresh = useCallback(
    async (...keys) => {
      const session = sessionRef.current;
      if (!session) return;
      const wanted = keys.length ? keys : ROLE_SLICES[session.role] || [];
      const results = await Promise.allSettled(wanted.map((key) => LOADERS[key](session.role)));
      if (sessionRef.current?.userId !== session.userId) return; // user switched meanwhile
      const patch = {};
      const failed = [];
      results.forEach((result, i) => {
        const key = wanted[i];
        if (result.status === 'rejected') return failed.push(key);
        const value = result.value;
        if (key === 'progress' || key === 'quizResults') Object.assign(patch, value);
        else patch[key] = value;
      });
      setState((previous) => ({ ...previous, ...patch }));
      if (failed.length) notify('Không tải được một phần dữ liệu. Hãy thử tải lại trang.', 'danger');
    },
    [notify],
  );

  /** Apply an auth payload ({ token, session, profile, data.placement }) and load role data. */
  const applySession = useCallback(
    async (payload) => {
      const token = payload.token;
      if (token) setToken(token);
      const session = payload.session || payload.data?.session;
      const profile = payload.profile || payload.data?.profile;
      const placement = payload.data?.placement || payload.placement || null;
      sessionRef.current = session;
      setState((previous) => ({
        ...emptyData(),
        quizDrafts: previous.quizDrafts,
        placementDraft: previous.placementDraft,
        session,
        profile: { ...emptyData().profile, ...profile },
        placement: toPlacement(placement),
      }));
      await refresh();
      return session;
    },
    [refresh],
  );

  const logout = useCallback(() => {
    void auth.logout();
    setToken(null);
    sessionRef.current = null;
    setState((previous) => ({ ...emptyData(), quizDrafts: previous.quizDrafts, placementDraft: {} }));
  }, []);

  const applyRef = useRef(applySession);
  applyRef.current = applySession;

  // Restore the session from a saved token on first load.
  useEffect(() => {
    onUnauthorized(() => {
      setToken(null);
      sessionRef.current = null;
      setState((previous) => ({ ...emptyData(), quizDrafts: previous.quizDrafts }));
    });
    if (!getToken()) return;
    let cancelled = false;
    auth
      .me()
      .then((payload) => (cancelled ? null : applyRef.current(payload)))
      .catch(() => setToken(null))
      .finally(() => !cancelled && setBooting(false));
    return () => {
      cancelled = true;
    };
  }, []);

  async function login(email, password) {
    return applySession(await auth.login(email, password));
  }
  async function register(data) {
    return applySession(await auth.register(data));
  }
  async function demoLogin(role) {
    return applySession(await auth.demo(role));
  }

  return (
    <Store.Provider
      value={{
        state,
        update,
        notify,
        refresh,
        login,
        register,
        demoLogin,
        logout,
        booting,
        soundEnabled,
        toggleSound,
        playFeedback,
      }}
    >
      {children}
      <FeedbackToast toast={toast} onClose={() => setToast(null)} />
    </Store.Provider>
  );
}

export function useStore() {
  return useContext(Store);
}

// REUSE(FEEDBACK): [error, setError] + <FormError error={error} />; setError('') xóa lỗi.
// error là { message, id }, không phải string; mỗi lần báo lỗi tạo animation và âm một lần.
export function useFormError() {
  const [error, setError] = useState(null);
  const { playFeedback } = useStore();
  function reportError(message) {
    setError(message ? { message, id: crypto.randomUUID() } : null);
    if (message) playFeedback('danger');
  }
  return [error, reportError];
}

/** Small helper for async handlers: pending flag + error toast. */
export function useAction() {
  const { notify } = useStore();
  const [pending, setPending] = useState(false);
  const run = useCallback(
    async (fn, { success, onError } = {}) => {
      if (pending) return undefined;
      setPending(true);
      try {
        const result = await fn();
        if (success) notify(success);
        return result;
      } catch (error) {
        if (onError) onError(error.message);
        else notify(error.message || 'Đã xảy ra lỗi', 'danger');
        return undefined;
      } finally {
        setPending(false);
      }
    },
    [notify, pending],
  );
  return [pending, run];
}
