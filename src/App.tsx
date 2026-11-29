import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CustomCursor } from './components/CustomCursor';
import { LandingPage } from './components/LandingPage';
import { AuthModal } from './components/AuthModal';
import { AssistantWorkspace, type AssistantTab } from './components/AssistantWorkspace';

function KalamAppShell() {
  const {
    user,
    profile,
    isGuestMode,
    selectedLanguage,
    setSelectedLanguage,
    enterGuestMode,
  } = useAuth();

  const [view, setView] = useState<'landing' | 'assistant'>('landing');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | undefined>(undefined);
  const [pendingTab, setPendingTab] = useState<AssistantTab>('assistant');

  // Support ?autostart=1 for instant direct entry into the voice-first assistant
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      if (!user && !isGuestMode) {
        enterGuestMode();
      }
      setView('assistant');
    }
  }, [user, isGuestMode, enterGuestMode]);

  const handleLaunchAssistant = (
    initialPrompt?: string,
    initialTab: AssistantTab = 'assistant',
  ) => {
    setPendingPrompt(initialPrompt);
    setPendingTab(initialTab);
    if (!user && !isGuestMode) {
      enterGuestMode();
    }
    setView('assistant');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const userDisplayName =
    user && user.emailVerified ? profile?.displayName || user.displayName || 'Account' : null;

  return (
    <>
      <CustomCursor />

      {view === 'landing' ? (
        <LandingPage
          selectedLanguage={selectedLanguage}
          onSelectLanguage={setSelectedLanguage}
          onOpenAuth={() => setAuthModalOpen(true)}
          onLaunchAssistant={handleLaunchAssistant}
          userDisplayName={userDisplayName}
        />
      ) : (
        <AssistantWorkspace
          initialPrompt={pendingPrompt}
          initialTab={pendingTab}
          onConsumeInitialPrompt={() => setPendingPrompt(undefined)}
          onReturnHome={() => setView('landing')}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setAuthModalOpen(false);
          setView('assistant');
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <KalamAppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
