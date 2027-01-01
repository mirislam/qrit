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
import type { ActiveTab, HistoryEntry, SavedQrCode, ToastMessage } from './types';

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
  const [activeTab, setActiveTab] = useState<ActiveTab>('generator');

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
    <div className="flex min-h-screen flex-col">
      <Header
        onSignIn={() => setShowLogin(true)}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        quotaCount={quotaCount}
        quotaLimit={quotaLimit}
      />

      {!user && showLogin && <LoginGate onClose={() => setShowLogin(false)} />}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 sm:py-9">
        <div hidden={activeTab !== 'generator'}>
          <GeneratorView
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
      </main>

      <footer className="border-t border-[var(--border-subtle)] py-5 text-center text-xs text-[var(--text-secondary)]">
        <p>
          QR it · Free QR Code Generator · Up to {quotaLimit} saved codes per Google
          account
        </p>
      </footer>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
