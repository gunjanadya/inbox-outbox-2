import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  Archive,
  FolderCog,
  Inbox,
  Loader2,
  LogOut,
  Menu,
} from 'lucide-react';
import { supabase } from './lib/supabase';
import type { Artifact, Topic, UserProfile } from './types';
import { AuthScreen } from './components/AuthScreen';
import { OnboardingTopicsScreen } from './components/OnboardingTopicsScreen';
import { CaptureLanding } from './components/CaptureLanding';
import { InboxOverview } from './components/InboxOverview';
import { EditArtifactModal } from './components/EditArtifactModal';
import { TopicManager } from './components/TopicManager';
import { ArchiveView } from './components/ArchiveView';

type AppView = 'capture' | 'inbox' | 'topics' | 'archive';

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [view, setView] = useState<AppView>('capture');
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingArtifact, setEditingArtifact] = useState<Artifact | null>(null);
  const [loadingUserState, setLoadingUserState] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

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

  function handleArtifactUpdated(updated: Artifact) {
    setArtifacts((prev) =>
      prev.map((a) => (a.id === updated.id ? updated : a))
    );
    setEditingArtifact(null);
  }

  function navigateTo(nextView: AppView) {
    setMenuOpen(false);
    setView(nextView);
    if ((nextView === 'inbox' || nextView === 'archive') && session?.user) {
      void refreshArtifactsWithExpiry(session.user.id);
    }
  }

  if (!authReady || (session && loadingUserState && !profile)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-6 w-6 animate-spin text-slate-600" />
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
          <h1 className="text-base font-semibold text-slate-900">Unable to load account</h1>
          <p className="mt-2 text-sm text-red-700">{loadError}</p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => void loadUserState(session.user.id)}
              className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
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

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:py-10">
      <div className="mx-auto max-w-lg">
        <header className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigateTo('capture')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Inbox className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-900">Inbox/Outbox</h1>
              <p className="text-xs text-slate-500">{session.user.email}</p>
            </div>
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"
            >
              <Menu className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 z-40 mt-2 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => navigateTo('topics')}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <FolderCog className="h-4 w-4 text-slate-400" />
                  Manage topics
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('archive')}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2">
                    <Archive className="h-4 w-4 text-slate-400" />
                    Archive
                  </span>
                  {archivedCount > 0 && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                      {archivedCount}
                    </span>
                  )}
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <LogOut className="h-4 w-4 text-slate-400" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </header>

        {view === 'capture' && (
          <CaptureLanding
            userId={session.user.id}
            uncategorizedTopicId={uncategorizedTopic?.id ?? null}
            onArtifactCreated={handleArtifactCreated}
            onViewInbox={() => navigateTo('inbox')}
          />
        )}

        {view === 'inbox' && (
          <InboxOverview
            artifacts={artifacts}
            topics={topics}
            onBackToCapture={() => navigateTo('capture')}
            onRetryAi={processArtifact}
            onEditArtifact={(artifact) => setEditingArtifact(artifact)}
          />
        )}

        {view === 'topics' && (
          <TopicManager
            userId={session.user.id}
            topics={topics}
            onBack={() => navigateTo('capture')}
            onTopicsChanged={() => loadUserState(session.user.id)}
          />
        )}

        {view === 'archive' && (
          <ArchiveView
            artifacts={artifacts}
            topics={topics}
            onBack={() => navigateTo('capture')}
          />
        )}
      </div>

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
