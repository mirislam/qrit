import { createPortal } from 'react-dom';
import { useCallback, useEffect, useState } from 'react';
import { GeneratorView } from './components/GeneratorView';
import { Header } from './components/Header';
import { HistoryView } from './components/HistoryView';
import { LoginGate } from './components/LoginGate';
import { SavedCodesView } from './components/SavedCodesView';
import { ToastStack } from './components/Toast';
import { useAuth } from './context/AuthContext';
import {
  createQrCode,
  deleteQrCode,
  downloadQrCode,
  listHistory,
  listQrCodes,
  type CreateQrCodeInput,
} from './lib/api';
import type { ActiveTab, PresetType, HistoryEntry, SavedQrCode, ToastMessage } from './types';

const root = document.getElementById('root')!;
const startingPreset = root.dataset.preset as PresetType | undefined;
const initialTitle = document.title;
const generatorPath = startingPreset ? location.pathname : '/';
const currentTab = (): ActiveTab => {
  if (location.pathname === '/app/saved') return 'saved';
  if (location.pathname === '/app/history') return 'history';
  return 'generator';
};

export default function App() {
  const { user } = useAuth();
  // Preserve the editor on guest → account. Discard drafts, toasts and pending
  // account state together on logout or a switch to a different identity.
  const uid = user?.uid;
  const [session, setSession] = useState({ uid, key: 0 });
  if (session.uid !== uid) {
    setSession({ uid, key: session.key + (session.uid ? 1 : 0) });
  }
  return <Workspace key={session.key} />;
}

function Workspace() {
  const { user, loading } = useAuth();
  const [showLogin, setShowLogin] = useState(false);
  const [activeTab, selectTab] = useState(currentTab);
  function setActiveTab(tab: ActiveTab) {
    if (tab === 'generator' && !startingPreset) {
      location.assign('/');
      return;
    }
    const path = tab === 'generator' ? generatorPath : '/app/' + tab;
    if (location.pathname !== path) history.pushState(null, '', path);
    selectTab(tab);
    window.scrollTo(0, 0);
  }

  useEffect(() => {
    const onPop = () => selectTab(currentTab());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (activeTab === 'generator') {
      document.title = initialTitle;
      return;
    }
    document.title = activeTab === 'saved' ? 'My Saved QR Codes | QR_it' : 'Generation History | QR_it';
    if (!startingPreset) return;
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex,nofollow';
    document.head.appendChild(robots);
    return () => robots.remove();
  }, [activeTab]);

  const [savedItems, setSavedItems] = useState<SavedQrCode[]>([]);
  const [quotaCount, setQuotaCount] = useState(0);
  const [quotaLimit, setQuotaLimit] = useState(50);
  const [loadingSaved, setLoadingSaved] = useState(false);

  const [historyItems, setHistoryItems] = useState<HistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((tone: ToastMessage['tone'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshSaved = useCallback(async () => {
    setLoadingSaved(true);
    try {
      const res = await listQrCodes();
      setSavedItems(res.items);
      setQuotaCount(res.count);
      setQuotaLimit(res.limit);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoadingSaved(false);
    }
  }, [notify]);

  const refreshHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await listHistory();
      setHistoryItems(res.items);
    } catch (err) {
      notify('error', (err as Error).message);
    } finally {
      setLoadingHistory(false);
    }
  }, [notify]);

  useEffect(() => {
    if (!user) {
      setSavedItems([]);
      setHistoryItems([]);
      setQuotaCount(0);
      return;
    }
    setShowLogin(false);
    refreshSaved();
    refreshHistory();
  }, [user, refreshSaved, refreshHistory]);

  const handleSaveQr = useCallback(
    async (input: CreateQrCodeInput): Promise<boolean> => {
      if (!user) return false;
      try {
        const res = await createQrCode(input, user.uid);
        setSavedItems((prev) => [res.item, ...prev]);
        setQuotaCount(res.count);
        setQuotaLimit(res.limit);
        notify('success', `Saved "${res.item.title}" (${res.count}/${res.limit} slots used).`);
        refreshHistory();
        return true;
      } catch (err) {
        notify('error', (err as Error).message);
        return false;
      }
    },
    [notify, refreshHistory, user]
  );

  const handleDeleteQr = useCallback(
    async (id: string) => {
      try {
        const res = await deleteQrCode(id);
        setSavedItems((prev) => prev.filter((item) => item.id !== id));
        setQuotaCount(res.count);
        setQuotaLimit(res.limit);
        notify('info', `QR code deleted (${res.count}/${res.limit} slots used).`);
        refreshHistory();
      } catch (err) {
        notify('error', (err as Error).message);
      }
    },
    [notify, refreshHistory]
  );

  const handleDownloadById = useCallback(
    async (qrId: string, title: string, format: 'png' | 'svg') => {
      try {
        await downloadQrCode(qrId, title, format);
        notify('success', `Downloaded ${format.toUpperCase()} for "${title}".`);
        refreshHistory();
      } catch (err) {
        notify('error', (err as Error).message);
      }
    },
    [notify, refreshHistory]
  );

  const handleDownloadQr = useCallback(
    async (qr: SavedQrCode, format: 'png' | 'svg') => {
      await handleDownloadById(qr.id, qr.title, format);
    },
    [handleDownloadById]
  );

  return (
    <div data-tab={activeTab}>
      {createPortal(<Header
        onSignIn={() => setShowLogin(true)}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        quotaCount={quotaCount}
        quotaLimit={quotaLimit}
      />, document.getElementById('site-header')!)}

      {!user && showLogin && <LoginGate onClose={() => setShowLogin(false)} />}
      {activeTab !== 'generator' && !user && (
        <section className="glass-card mx-auto max-w-lg space-y-4 rounded-3xl p-8 text-center">
          <h1 className="text-2xl font-bold">{activeTab === 'saved' ? 'My Saved QR Codes' : 'Generation History'}</h1>
          <p>{loading ? 'Checking sign-in…' : 'Sign in to open your account.'}</p>
          <button disabled={loading} onClick={() => setShowLogin(true)} className="rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white">
            Sign in to continue
          </button>
          <a className="block underline" href="/">Open the free generator</a>
        </section>
      )}
      {startingPreset && (
        <div hidden={activeTab !== 'generator'}>
          <GeneratorView
            initialPreset={startingPreset}
            quotaCount={quotaCount}
            quotaLimit={quotaLimit}
            signedIn={Boolean(user)}
            checkingAuth={loading}
            onSignIn={() => setShowLogin(true)}
            onSave={handleSaveQr}
            onOpenSaved={() => setActiveTab('saved')}
            onNotify={notify}
          />
        </div>
      )}

      {user && activeTab === 'saved' && (
        <SavedCodesView
          items={savedItems}
          loading={loadingSaved}
          quotaLimit={quotaLimit}
          onDownload={handleDownloadQr}
          onDelete={handleDeleteQr}
          onGoToGenerator={() => setActiveTab('generator')}
        />
      )}

      {user && activeTab === 'history' && (
        <HistoryView
          items={historyItems}
          loading={loadingHistory}
          onRefresh={refreshHistory}
          onDownloadById={handleDownloadById}
        />
      )}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
