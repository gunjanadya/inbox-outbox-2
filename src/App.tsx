import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  Archive,
  ArrowLeft,
  Undo2,
  CheckCircle2,
  Inbox,
  FolderCog,
  Info,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Sun,
} from 'lucide-react';
import { supabase } from './lib/supabase';
import { applyTheme, getInitialTheme, type Theme } from './lib/theme';
import type { Artifact, Topic, UserProfile, ArtifactStatus } from './types';
import { AuthScreen } from './components/AuthScreen';
import { OnboardingTopicsScreen } from './components/OnboardingTopicsScreen';
import { CaptureLanding } from './components/CaptureLanding';
import { InboxOverview, type InboxSelection } from './components/InboxOverview';
import { EditArtifactModal } from './components/EditArtifactModal';
import { TopicManager } from './components/TopicManager';
import { ArchiveView } from './components/ArchiveView';
import { AboutView } from './components/AboutView';
import { SearchBox } from './components/SearchBox';
import { SearchResults } from './components/SearchResults';

type AppView = 'capture' | 'inbox' | 'topics' | 'archive' | 'about';

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [view, setView] = useState<AppView>('capture');
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [completedBanner, setCompletedBanner] = useState<{
    key: number;
    title: string;
    artifactId: string;
    previousStatus: ArtifactStatus;
  } | null>(null);
  // Pauses the banner's countdown while the pointer is on it or Undo has focus.
  const [completedBannerPaused, setCompletedBannerPaused] = useState(false);
  const [inboxSelection, setInboxSelection] = useState<InboxSelection>({ kind: 'overview' });
  const [editingArtifact, setEditingArtifact] = useState<Artifact | null>(null);
  const [loadingUserState, setLoadingUserState] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(() => getInitialTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [menuOpen]);

  const loadUserState = useCallback(async (userId: string) => {
    setLoadingUserState(true);
    setLoadError(null);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const { error: setupError } = await supabase.rpc('ensure_user_setup', {
        user_timezone: timezone,
      });
      if (setupError) throw setupError;

      const { error: expireError } = await supabase.rpc('expire_artifacts');
      if (expireError) throw expireError;

      const [profileRes, topicsRes, artifactsRes] = await Promise.all([
        supabase
          .from('user_profiles')
          .select('*')
          .eq('user_id', userId)
          .single(),
        supabase
          .from('topics')
          .select('*')
          .eq('user_id', userId)
          .order('is_system', { ascending: true })
          .order('name', { ascending: true }),
        supabase
          .from('artifacts')
          .select('*')
          .eq('user_id', userId)
          .order('captured_at', { ascending: false }),
      ]);

      if (profileRes.error) throw profileRes.error;
      if (topicsRes.error) throw topicsRes.error;
      if (artifactsRes.error) throw artifactsRes.error;

      setProfile(profileRes.data as UserProfile);
      setTopics((topicsRes.data ?? []) as Topic[]);
      setArtifacts((artifactsRes.data ?? []) as Artifact[]);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Failed to load your account data.'
      );
    } finally {
      setLoadingUserState(false);
    }
  }, []);

  const refreshArtifactsWithExpiry = useCallback(async (userId: string) => {
    const { data: expiredCount } = await supabase.rpc('expire_artifacts');
    if (typeof expiredCount === 'number' && expiredCount > 0) {
      const { data } = await supabase
        .from('artifacts')
        .select('*')
        .eq('user_id', userId)
        .order('captured_at', { ascending: false });
      if (data) setArtifacts(data as Artifact[]);
    }
  }, []);

  useEffect(() => {
    if (!session?.user) {
      setProfile(null);
      setTopics([]);
      setArtifacts([]);
      setView('capture');
      setMenuOpen(false);
      setEditingArtifact(null);
      setLoadError(null);
      return;
    }
    void loadUserState(session.user.id);
  }, [session?.user, loadUserState]);

  const processArtifact = useCallback(async (artifactId: string) => {
    setArtifacts((prev) =>
      prev.map((a) =>
        a.id === artifactId ? { ...a, ai_status: 'pending', ai_error: null } : a
      )
    );

    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

    try {
      const { data, error } = await supabase.functions.invoke<{
        artifact?: Artifact;
        diagnostic?: string;
        error?: string;
      }>('process-artifact', {
        body: { artifact_id: artifactId, timezone },
      });

      if (data?.diagnostic) {
        console.warn('process-artifact diagnostic:', data.diagnostic);
      }

      if (error || !data?.artifact) {
        console.error('process-artifact invoke error:', error, data);
        throw new Error(error?.message || data?.error || 'AI unable to parse link');
      }

      setArtifacts((prev) =>
        prev.map((a) => (a.id === artifactId ? data.artifact! : a))
      );
    } catch (err) {
      console.error('processArtifact fallback error:', err);
      await supabase
        .from('artifacts')
        .update({
          ai_status: 'parse_failed',
          ai_error: 'AI unable to parse link',
        })
        .eq('id', artifactId);

      setArtifacts((prev) =>
        prev.map((a) =>
          a.id === artifactId
            ? {
                ...a,
                ai_status: 'parse_failed',
                ai_error: 'AI unable to parse link',
              }
            : a
        )
      );
    }
  }, []);

  async function handleSignOut() {
    setMenuOpen(false);
    await supabase.auth.signOut();
  }

  function handleArtifactCreated(artifact: Artifact) {
    setArtifacts((prev) => [artifact, ...prev]);
    void processArtifact(artifact.id);
  }

  // Green "Marked complete" banner at the top. It hides when its CSS animation
  // ends (see banner-in in index.css), which pauses while hovered or focused.
  function showCompletedBanner(artifact: Artifact, previousStatus: ArtifactStatus) {
    setCompletedBannerPaused(false);
    setCompletedBanner({
      key: Date.now(),
      title: artifact.page_title || artifact.url,
      artifactId: artifact.id,
      previousStatus,
    });
  }

  async function handleUndoComplete() {
    if (!completedBanner) return;
    const { artifactId, previousStatus } = completedBanner;
    setCompletedBanner(null);

    const { data, error } = await supabase
      .from('artifacts')
      .update({ status: previousStatus })
      .eq('id', artifactId)
      .select('*')
      .single();

    if (!error && data) {
      setArtifacts((prev) => prev.map((a) => (a.id === artifactId ? (data as Artifact) : a)));
    }
  }

  function handleArtifactUpdated(updated: Artifact) {
    const before = artifacts.find((a) => a.id === updated.id);
    if (before && before.status !== 'completed' && updated.status === 'completed') {
      showCompletedBanner(updated, before.status);
    }
    setArtifacts((prev) =>
      prev.map((a) => (a.id === updated.id ? updated : a))
    );
    setEditingArtifact(null);
  }

  async function handleCompleteArtifact(artifactId: string) {
    const previousStatus = artifacts.find((a) => a.id === artifactId)?.status ?? 'active';
    const { data, error } = await supabase
      .from('artifacts')
      .update({ status: 'completed' })
      .eq('id', artifactId)
      .select('*')
      .single();

    if (!error && data) {
      setArtifacts((prev) =>
        prev.map((a) => (a.id === artifactId ? (data as Artifact) : a))
      );
      showCompletedBanner(data as Artifact, previousStatus);
    }
  }

  async function handleConfirmSuggestion(artifactId: string) {
    const artifact = artifacts.find((a) => a.id === artifactId);
    if (!artifact?.suggested_topic_id) return;

    const { data, error } = await supabase
      .from('artifacts')
      .update({ topic_id: artifact.suggested_topic_id, suggested_topic_id: null })
      .eq('id', artifactId)
      .select('*')
      .single();

    if (error) {
      console.error('Confirm suggestion failed:', error);
      return;
    }
    if (data) {
      setArtifacts((prev) =>
        prev.map((a) => (a.id === artifactId ? (data as Artifact) : a))
      );
    }
  }

  function navigateTo(nextView: AppView) {
    setMenuOpen(false);
    setSearchQuery('');
    // Entering the inbox always starts at the topic list.
    if (nextView === 'inbox') setInboxSelection({ kind: 'overview' });
    setView(nextView);
    if ((nextView === 'inbox' || nextView === 'archive') && session?.user) {
      void refreshArtifactsWithExpiry(session.user.id);
    }
  }

  if (!authReady || (session && loadingUserState && !profile)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page">
        <Loader2 className="h-6 w-6 animate-spin text-fg-subtle" />
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-page px-4">
        <div className="w-full max-w-md rounded-2xl border border-danger-line bg-surface p-6 shadow-sm">
          <h1 className="text-base font-semibold text-fg">Unable to load account</h1>
          <p className="mt-2 text-sm text-danger-fg">{loadError}</p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => void loadUserState(session.user.id)}
              className="rounded-lg btn-primary px-3 py-2 text-xs"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="rounded-lg btn-secondary px-3 py-2 text-xs"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profile && !profile.onboarding_completed) {
    return (
      <OnboardingTopicsScreen
        userId={session.user.id}
        onComplete={() => loadUserState(session.user.id)}
        onSignOut={handleSignOut}
      />
    );
  }

  const uncategorizedTopic = topics.find((t) => t.is_system) ?? null;
  const archivedCount = artifacts.filter((a) => a.status !== 'active').length;
  const activeCount = artifacts.length - archivedCount;
  const searching = searchQuery.trim().length > 0;
  // Hide "Back to topics" only when the inbox's topic list is already showing.
  const onTopicList = view === 'inbox' && inboxSelection.kind === 'overview' && !searching;

  return (
    <div className="min-h-screen bg-page px-4 pt-8 pb-28 sm:pt-10">
      <div className="mx-auto max-w-lg">
        <header className="relative mb-6 flex h-10 items-center">
          <button
            type="button"
            onClick={() => navigateTo('capture')}
            className="flex min-w-0 items-center gap-3 pr-12 text-left"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-on-accent">
              <Inbox className="h-4 w-4" />
            </div>
            <div
              // Same duration and easing as SearchBox's width animation.
              className={`min-w-0 transition-opacity duration-300 ease-out ${
                searchExpanded ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <h1 className="text-base font-semibold text-fg">Inbox/Outbox</h1>
              <p className="truncate text-xs text-fg-subtle">{session.user.email}</p>
            </div>
          </button>

          {/* Expands leftward over the title and email, stopping at the logo. */}
          <SearchBox
            value={searchQuery}
            onChange={setSearchQuery}
            onExpandedChange={setSearchExpanded}
          />
        </header>

        {searching && (
          <SearchResults
            query={searchQuery}
            artifacts={artifacts}
            topics={topics}
            onEditArtifact={(artifact) => setEditingArtifact(artifact)}
            onCompleteArtifact={handleCompleteArtifact}
            onRetryAi={processArtifact}
          />
        )}

        {!searching && view === 'capture' && (
          <CaptureLanding
            userId={session.user.id}
            uncategorizedTopicId={uncategorizedTopic?.id ?? null}
            onArtifactCreated={handleArtifactCreated}
            onViewInbox={() => navigateTo('inbox')}
          />
        )}

        {!searching && view === 'inbox' && (
          <InboxOverview
            artifacts={artifacts}
            topics={topics}
            onRetryAi={processArtifact}
            onEditArtifact={(artifact) => setEditingArtifact(artifact)}
            onCompleteArtifact={handleCompleteArtifact}
            onConfirmSuggestion={handleConfirmSuggestion}
            selected={inboxSelection}
            onSelect={setInboxSelection}
          />
        )}

        {!searching && view === 'topics' && (
          <TopicManager
            userId={session.user.id}
            topics={topics}
            onTopicsChanged={() => loadUserState(session.user.id)}
          />
        )}

        {!searching && view === 'archive' && (
          <ArchiveView
            artifacts={artifacts}
            topics={topics}
          />
        )}

        {!searching && view === 'about' && (
          <AboutView />
        )}
      </div>

      {completedBanner && (
        <div
          key={completedBanner.key}
          role="status"
          aria-live="polite"
          onAnimationEnd={() => setCompletedBanner(null)}
          style={{ animationPlayState: completedBannerPaused ? 'paused' : 'running' }}
          className="animate-banner-in pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]"
        >
          {/* Solid surface underneath: the success tint is translucent in dark mode, and this floats over content. */}
          <div
            onPointerEnter={() => setCompletedBannerPaused(true)}
            onPointerLeave={() => setCompletedBannerPaused(false)}
            onFocus={() => setCompletedBannerPaused(true)}
            onBlur={() => setCompletedBannerPaused(false)}
            className="pointer-events-auto w-full max-w-lg rounded-xl bg-surface shadow-lg"
          >
            <div className="flex items-center gap-2 rounded-xl notice-success px-3.5 py-2.5 text-sm">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success-icon" />
              <span className="min-w-0 flex-1 truncate">
                <span className="font-semibold">Marked complete:</span> {completedBanner.title}
              </span>
              <button
                type="button"
                onClick={handleUndoComplete}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-success-solid px-2.5 py-1 text-xs font-medium text-on-tone hover:bg-success-solid-hover"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Undo
              </button>
            </div>
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-page/90 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-lg grid-cols-3 items-center px-4 py-2.5">
          <div>
            {!onTopicList && (
              <button
                type="button"
                onClick={() => navigateTo('inbox')}
                aria-label="Back to topics"
                title="Back to topics"
                className="inline-flex items-center rounded-lg btn-icon p-2"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
          </div>

          <span className="text-center text-xs text-fg-subtle">
            {activeCount} active item{activeCount === 1 ? '' : 's'}
          </span>

          <div className="flex justify-end">
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  aria-label="Open menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg btn-icon p-2"
                >
                  <Menu className="h-4 w-4" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 bottom-full z-40 mb-2 w-52 rounded-xl border border-line bg-surface p-1.5 shadow-lg">
                    <button
                      type="button"
                      onClick={() => navigateTo('topics')}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-fg-muted hover:bg-subtle"
                    >
                      <FolderCog className="h-4 w-4 text-fg-faint" />
                      Manage topics
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('archive')}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-fg-muted hover:bg-subtle"
                    >
                      <span className="flex items-center gap-2">
                        <Archive className="h-4 w-4 text-fg-faint" />
                        Archive
                      </span>
                      {archivedCount > 0 && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-fg-muted">
                          {archivedCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={theme === 'dark'}
                      onClick={() =>
                        setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
                      }
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-fg-muted hover:bg-subtle"
                    >
                      <span className="flex items-center gap-2">
                        {theme === 'dark' ? (
                          <Moon className="h-4 w-4 text-fg-faint" />
                        ) : (
                          <Sun className="h-4 w-4 text-fg-faint" />
                        )}
                        Dark mode
                      </span>
                      <span
                        className={`relative inline-flex h-4 w-7 items-center rounded-full transition ${
                          theme === 'dark' ? 'bg-accent' : 'bg-line-strong'
                        }`}
                      >
                        <span
                          className={`inline-block h-3 w-3 transform rounded-full transition ${
                            theme === 'dark'
                              ? 'translate-x-3.5 bg-surface'
                              : 'translate-x-0.5 bg-surface'
                          }`}
                        />
                      </span>
                    </button>
                    <div className="my-1 border-t border-line-soft" />
                    <button
                      type="button"
                      onClick={() => void handleSignOut()}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-fg-muted hover:bg-subtle"
                    >
                      <LogOut className="h-4 w-4 text-fg-faint" />
                      Sign out
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('about')}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-fg-muted hover:bg-subtle"
                    >
                      <Info className="h-4 w-4 text-fg-faint" />
                      About
                    </button>
                  </div>
                )}
              </div>
          </div>
        </div>
      </nav>

      {editingArtifact && (
        <EditArtifactModal
          artifact={editingArtifact}
          topics={topics}
          onClose={() => setEditingArtifact(null)}
          onSaved={handleArtifactUpdated}
        />
      )}
    </div>
  );
}

export default App;
