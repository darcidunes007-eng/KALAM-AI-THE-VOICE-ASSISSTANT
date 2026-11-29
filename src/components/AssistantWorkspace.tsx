import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Compass,
  Globe,
  History,
  Home,
  ImagePlus,
  Loader2,
  LogOut,
  Menu,
  MessageSquarePlus,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Settings,
  Square,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  addMessageRecord,
  createConversationRecord,
  deleteConversationRecord,
  fetchConversationMessages,
  subscribeUserConversations,
  updateConversationSummary,
  type ChatMessageRecord,
  type ConversationRecord,
} from '../services/firestoreService';
import { formatFileSize, validateAttachmentFile } from '../utils/fileValidation';
import {
  detectLanguageFromText,
  getLanguageConfig,
  matchBestSpeechVoice,
  SUPPORTED_LANGUAGES,
  type SupportedLanguage,
} from '../utils/languages';
import { normalizeOfficialSources, parseAssistantResponse, type OfficialSource } from '../utils/responseParser';
import { AudioPlaybackControls } from './AudioPlaybackControls';
import { DraftLetterCard } from './DraftLetterCard';
import { MarkdownMessage } from './MarkdownMessage';
import { OfficialSourcesList } from './OfficialSourcesList';
import { ServiceFinderView } from './ServiceFinderView';

export type AssistantTab = 'assistant' | 'services' | 'history' | 'languages' | 'settings';
type VoiceState = 'IDLE' | 'LISTENING' | 'PROCESSING' | 'RESPONDING' | 'ERROR';

interface LocalAttachment {
  name: string;
  mimeType: string;
  size: number;
  dataBase64: string;
  previewUrl: string | null;
}

interface AssistantWorkspaceProps {
  initialPrompt?: string;
  initialTab?: AssistantTab;
  onConsumeInitialPrompt: () => void;
  onReturnHome: () => void;
  onOpenAuth: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionInstanceLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function AssistantWorkspace({
  initialPrompt,
  initialTab = 'assistant',
  onConsumeInitialPrompt,
  onReturnHome,
  onOpenAuth,
}: AssistantWorkspaceProps) {
  const {
    user,
    profile,
    isGuestMode,
    selectedLanguage,
    setSelectedLanguage,
    savePreferences,
    logOut,
    getIdToken,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<AssistantTab>(initialTab);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Conversations & Messages
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // Assistant input & voice states
  const [voiceState, setVoiceState] = useState<VoiceState>('IDLE');
  const [inputText, setInputText] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [enableLiveSearch, setEnableLiveSearch] = useState(true);
  const [attachment, setAttachment] = useState<LocalAttachment | null>(null);
  const [recordingMode, setRecordingMode] = useState<'webspeech' | 'mediarecorder' | null>(null);
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Settings form state
  const [settingsName, setSettingsName] = useState(profile?.displayName || 'Citizen');
  const [speechRate, setSpeechRate] = useState(profile?.speechRate ?? 1.0);
  const [autoPlayVoice, setAutoPlayVoice] = useState(profile?.autoPlayVoice ?? false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const transcriptScrollRef = useRef<HTMLDivElement | null>(null);
  const lastInitialPromptRef = useRef<string | undefined>(undefined);
  const finalTranscriptRef = useRef<string>('');

  const isAuthenticatedVerified = Boolean(user && user.emailVerified);
  const langConfig = getLanguageConfig(selectedLanguage);

  // Sync profile preferences into local settings inputs
  useEffect(() => {
    if (profile) {
      setSettingsName(profile.displayName);
      setSpeechRate(profile.speechRate);
      setAutoPlayVoice(profile.autoPlayVoice);
    }
  }, [profile]);

  // Sync browser speech synthesis voices honestly
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => setBrowserVoices(window.speechSynthesis.getVoices());
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  // Subscribe to Firestore conversations for verified users
  useEffect(() => {
    if (!isAuthenticatedVerified || !user) return;
    const unsub = subscribeUserConversations(
      user.uid,
      (items) => setConversations(items),
      () => {
        setErrorBanner('Unable to sync saved conversations right now. You can continue chatting.');
      },
    );
    return () => unsub();
  }, [isAuthenticatedVerified, user]);

  // Auto-scroll transcript when messages change
  useEffect(() => {
    if (transcriptScrollRef.current) {
      transcriptScrollRef.current.scrollTop = transcriptScrollRef.current.scrollHeight;
    }
  }, [messages, voiceState]);

  // Handle initialTab update
  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  // Execute initialPrompt if passed from landing page examples/features
  useEffect(() => {
    if (initialPrompt && initialPrompt !== lastInitialPromptRef.current) {
      lastInitialPromptRef.current = initialPrompt;
      setActiveTab('assistant');
      void sendMessage(initialPrompt);
      onConsumeInitialPrompt();
    }
  }, [initialPrompt]);

  // Cleanup active recording on unmount
  useEffect(() => {
    return () => {
      stopAllCapture();
    };
  }, []);

  const stopAllCapture = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setRecordingMode(null);
  };

  const handleSelectConversation = async (conv: ConversationRecord) => {
    setActiveConversationId(conv.id);
    setSelectedLanguage(conv.language);
    setActiveTab('assistant');
    setSidebarOpen(false);

    if (isAuthenticatedVerified && user) {
      setLoadingMessages(true);
      try {
        const loaded = await fetchConversationMessages(user.uid, conv.id);
        setMessages(loaded);
      } catch {
        setErrorBanner('Could not load conversation messages. Please try again.');
      } finally {
        setLoadingMessages(false);
      }
    }
  };

  const handleStartNewConversation = () => {
    stopAllCapture();
    setActiveConversationId(null);
    setMessages([]);
    setErrorBanner(null);
    setVoiceState('IDLE');
    setActiveTab('assistant');
    setSidebarOpen(false);
  };

  const handleDeleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (isAuthenticatedVerified && user) {
      try {
        await deleteConversationRecord(user.uid, convId);
      } catch {
        setErrorBanner('Unable to delete conversation right now.');
        return;
      }
    } else {
      setConversations((prev) => prev.filter((c) => c.id !== convId));
    }
    if (activeConversationId === convId) {
      handleStartNewConversation();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validation = validateAttachmentFile(file);
    if (!validation.valid) {
      setErrorBanner(validation.error || 'Invalid file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setErrorBanner(null);
      setAttachment({
        name: file.name,
        mimeType: file.type,
        size: file.size,
        dataBase64: base64,
        previewUrl: file.type.startsWith('image/') ? result : null,
      });
    };
    reader.onerror = () => {
      setErrorBanner('Failed to read the selected file. Please try another file.');
    };
    reader.readAsDataURL(file);
  };

  const sendMessage = async (overrideText?: string) => {
    const textToSend = (overrideText ?? inputText).trim();
    if (!textToSend && !attachment) {
      setErrorBanner('Please speak, type a question, or attach a document before sending.');
      return;
    }

    const effectiveText = textToSend || `Please analyze this uploaded file (${attachment?.name}).`;

    // Detect if user clearly typed/spoke in a specific Indian script and offer or switch cleanly only if explicit?
    // Keep explicit language rule: never silently change language; detect only as a helpful hint or keep user's selection.
    const detectedScriptLang = detectLanguageFromText(effectiveText);
    const activeLang = selectedLanguage;

    setErrorBanner(null);
    setInputText('');
    setInterimTranscript('');
    setVoiceState('PROCESSING');

    const currentAttachment = attachment;
    setAttachment(null);

    let convId = activeConversationId;
    const titleCandidate = effectiveText.slice(0, 72) || 'Citizen Inquiry';

    if (!convId) {
      if (isAuthenticatedVerified && user) {
        try {
          const created = await createConversationRecord({
            uid: user.uid,
            title: titleCandidate,
            language: activeLang,
          });
          convId = created.id;
          setActiveConversationId(convId);
        } catch {
          convId = `local_${Date.now()}`;
          setActiveConversationId(convId);
        }
      } else {
        convId = `guest_${Date.now()}`;
        setActiveConversationId(convId);
        const now = Date.now();
        setConversations((prev) => [
          {
            id: convId!,
            userId: 'guest',
            title: titleCandidate,
            language: activeLang,
            category: 'General',
            lastMessagePreview: effectiveText.slice(0, 140),
            messageCount: 1,
            createdAtMs: now,
            updatedAtMs: now,
          },
          ...prev,
        ]);
      }
    }

    const userMsgLocal: ChatMessageRecord = {
      id: `u_${Date.now()}`,
      conversationId: convId,
      userId: user?.uid || 'guest',
      role: 'user',
      text: effectiveText,
      language: activeLang,
      attachmentName: currentAttachment?.name,
      createdAtMs: Date.now(),
    };

    const nextHistory = [...messages, userMsgLocal];
    setMessages(nextHistory);

    if (isAuthenticatedVerified && user && !convId.startsWith('local_')) {
      void addMessageRecord({
        uid: user.uid,
        conversationId: convId,
        role: 'user',
        text: effectiveText,
        language: activeLang,
        attachmentName: currentAttachment?.name,
      }).catch(() => {
        // Non-blocking persistence warning
      });
    }

    try {
      const token = await getIdToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 45_000);

      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          message: effectiveText,
          language: activeLang,
          enableSearch: enableLiveSearch,
          history: messages.slice(-10).map((m) => ({ role: m.role, text: m.text })),
          attachment: currentAttachment
            ? {
                mimeType: currentAttachment.mimeType,
                dataBase64: currentAttachment.dataBase64,
                name: currentAttachment.name,
              }
            : undefined,
        }),
      });
      window.clearTimeout(timeoutId);

      const data = (await res.json().catch(() => ({}))) as {
        text?: string;
        sources?: Array<{ title?: string; url?: string; description?: string }>;
        error?: string;
      };

      if (!res.ok || !data.text) {
        setVoiceState('ERROR');
        setErrorBanner(data.error || 'Could not get a response from KALAM AI. Please try again.');
        return;
      }

      setVoiceState('RESPONDING');
      const parsed = parseAssistantResponse(data.text, normalizeOfficialSources(data.sources || []));

      const assistantMsgLocal: ChatMessageRecord = {
        id: `a_${Date.now()}`,
        conversationId: convId,
        userId: user?.uid || 'guest',
        role: 'assistant',
        text: parsed.markdownBody,
        language: activeLang,
        sources: parsed.sources,
        draftLetter: parsed.draftLetter,
        createdAtMs: Date.now(),
      };

      const finalMsgs = [...nextHistory, assistantMsgLocal];
      setMessages(finalMsgs);

      if (isAuthenticatedVerified && user && !convId.startsWith('local_')) {
        void addMessageRecord({
          uid: user.uid,
          conversationId: convId,
          role: 'assistant',
          text: parsed.markdownBody,
          language: activeLang,
          sources: parsed.sources,
          draftLetter: parsed.draftLetter,
        }).catch(() => {});

        void updateConversationSummary({
          uid: user.uid,
          conversationId: convId,
          title: nextHistory.length === 1 ? titleCandidate : undefined,
          language: activeLang,
          lastMessagePreview: parsed.markdownBody.slice(0, 140),
          messageCount: finalMsgs.length,
        }).catch(() => {});
      } else {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  lastMessagePreview: parsed.markdownBody.slice(0, 140),
                  messageCount: finalMsgs.length,
                  updatedAtMs: Date.now(),
                }
              : c,
          ),
        );
      }

      if (detectedScriptLang && detectedScriptLang !== activeLang) {
        setErrorBanner(
          `Note: Your input appears to be in ${detectedScriptLang} script while your selected language is ${activeLang}. You can switch languages anytime from the top bar.`,
        );
      }

      setVoiceState('IDLE');
    } catch (err) {
      setVoiceState('ERROR');
      if (err instanceof DOMException && err.name === 'AbortError') {
        setErrorBanner('The request timed out. Please retry with a shorter question.');
      } else {
        setErrorBanner('Network disconnection or server error. Please check your connection and retry.');
      }
    }
  };

  const startVoiceRecording = async () => {
    setErrorBanner(null);
    setInterimTranscript('');
    finalTranscriptRef.current = '';

    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (RecognitionCtor) {
      try {
        const recognition = new RecognitionCtor();
        recognition.lang = langConfig.bcp47;
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
          let finalPart = '';
          let interimPart = '';
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            const piece = res[0]?.transcript || '';
            if (res.isFinal) {
              finalPart += piece + ' ';
            } else {
              interimPart += piece;
            }
          }
          finalTranscriptRef.current = finalPart.trim();
          const combined = `${finalPart}${interimPart}`.trim();
          setInterimTranscript(combined);
        };

        recognition.onerror = (ev) => {
          const code = ev.error || '';
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            setErrorBanner('Microphone permission was denied. Please enable microphone access in your browser settings or type your question below.');
            setVoiceState('ERROR');
            stopAllCapture();
          } else if (code === 'no-speech') {
            setErrorBanner('No speech was detected. Please tap the microphone and speak clearly.');
            setVoiceState('ERROR');
            stopAllCapture();
          } else if (code !== 'aborted') {
            // Fall back to MediaRecorder + Gemini transcription if Web Speech recognition fails
            stopAllCapture();
            void startMediaRecorderFallback();
          }
        };

        recognition.onend = () => {
          setRecordingMode(null);
        };

        recognitionRef.current = recognition;
        setRecordingMode('webspeech');
        setVoiceState('LISTENING');
        recognition.start();
        return;
      } catch {
        // Proceed to MediaRecorder fallback
      }
    }

    await startMediaRecorderFallback();
  };

  const startMediaRecorderFallback = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setVoiceState('ERROR');
      setErrorBanner('Voice recording is not supported in this browser. Please type your question below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
        if (blob.size < 200) {
          setVoiceState('IDLE');
          return;
        }
        setVoiceState('PROCESSING');
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const s = typeof reader.result === 'string' ? reader.result : '';
              resolve(s.includes(',') ? s.split(',')[1] : s);
            };
            reader.onerror = () => reject(new Error('Audio read error'));
            reader.readAsDataURL(blob);
          });

          const token = await getIdToken();
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (token) headers.Authorization = `Bearer ${token}`;

          const res = await fetch('/api/assistant/transcribe', {
            method: 'POST',
            headers,
            body: JSON.stringify({ mimeType, dataBase64: base64, language: selectedLanguage }),
          });
          const data = (await res.json().catch(() => ({}))) as { transcript?: string; error?: string };
          if (!res.ok || !data.transcript) {
            setVoiceState('ERROR');
            setErrorBanner(data.error || 'Could not transcribe audio. Please try again or type your question.');
            return;
          }
          await sendMessage(data.transcript);
        } catch {
          setVoiceState('ERROR');
          setErrorBanner('Speech transcription failed. Please try again.');
        }
      };

      mediaRecorderRef.current = recorder;
      setRecordingMode('mediarecorder');
      setVoiceState('LISTENING');
      recorder.start();
    } catch {
      setVoiceState('ERROR');
      setErrorBanner('Microphone permission is required for voice input. Allow access in your browser or type your question.');
    }
  };

  const stopVoiceRecordingAndSubmit = () => {
    if (recordingMode === 'webspeech' && recognitionRef.current) {
      const captured = (interimTranscript || finalTranscriptRef.current).trim();
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      setRecordingMode(null);
      if (captured) {
        void sendMessage(captured);
      } else {
        setVoiceState('IDLE');
        setErrorBanner('No speech was captured. Tap the microphone and speak clearly.');
      }
      return;
    }

    if (recordingMode === 'mediarecorder' && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingMode(null);
    }
  };

  const handleMicToggle = () => {
    if (voiceState === 'LISTENING') {
      stopVoiceRecordingAndSubmit();
    } else if (voiceState === 'IDLE' || voiceState === 'ERROR') {
      void startVoiceRecording();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSavedMsg(null);
    try {
      await savePreferences({
        displayName: settingsName.trim() || 'Citizen',
        preferredLanguage: selectedLanguage,
        speechRate,
        autoPlayVoice,
      });
      setSettingsSavedMsg('Preferences updated.');
    } catch {
      setSettingsSavedMsg('Saved locally. Sign in to sync across devices.');
    }
  };

  const navItems: Array<{ id: AssistantTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'assistant', label: 'Voice Assistant', icon: Mic },
    { id: 'services', label: 'Find Services', icon: Compass },
    { id: 'history', label: 'History', icon: History },
    { id: 'languages', label: 'Language', icon: Globe },
    { id: 'settings', label: 'Profile & Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#08090D] text-[#F7F3EA] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Minimal Navigation Sidebar */}
      <aside
        aria-label="Workspace Navigation"
        className={`fixed lg:static inset-y-0 left-0 z-50 w-72 bg-[#101117] border-r border-[#D4AF70]/20 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 border-b border-[#D4AF70]/15 flex items-center justify-between">
          <button
            type="button"
            onClick={onReturnHome}
            className="flex items-center gap-2.5 text-left group"
          >
            <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="text-[#D4AF70]">
              <path
                d="M16 4C18.5 9.5 22 13 27 15.5C22 18 18.5 21.5 16 28C13.5 21.5 10 18 5 15.5C10 13 13.5 9.5 16 4Z"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <circle cx="16" cy="15.5" r="2.5" fill="currentColor" />
            </svg>
            <span className="font-display text-lg font-semibold text-[#F7F3EA] group-hover:text-[#F5D78E] transition-colors">
              KALAM AI
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 text-[#AAA6A0] hover:text-[#F7F3EA]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4">
          <button
            type="button"
            onClick={handleStartNewConversation}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#D4AF70] text-[#08090D] text-xs font-semibold hover:bg-[#F5D78E] transition-colors"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>New Conversation</span>
          </button>
        </div>

        <nav className="px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors ${
                  active
                    ? 'bg-[#171821] text-[#F5D78E] border border-[#D4AF70]/30 font-medium'
                    : 'text-[#AAA6A0] hover:text-[#F7F3EA] hover:bg-[#171821]/60'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#D4AF70]' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Recent Conversations Preview */}
        <div className="mt-6 px-4 flex-1 overflow-y-auto space-y-2">
          <p className="text-[11px] uppercase tracking-wider text-[#AAA6A0] px-1">
            Recent Sessions
          </p>
          {conversations.length === 0 ? (
            <p className="text-xs text-[#AAA6A0]/70 px-1 py-2">
              {isAuthenticatedVerified
                ? 'Your saved conversations will appear here.'
                : 'Guest session history appears here temporarily.'}
            </p>
          ) : (
            <div className="space-y-1">
              {conversations.slice(0, 8).map((conv) => (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                    activeConversationId === conv.id
                      ? 'bg-[#20212B] text-[#F7F3EA]'
                      : 'text-[#AAA6A0] hover:bg-[#171821] hover:text-[#F7F3EA]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void handleSelectConversation(conv)}
                    className="flex-1 text-left truncate"
                  >
                    {conv.title}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => void handleDeleteConversation(conv.id, e)}
                    aria-label={`Delete conversation ${conv.title}`}
                    className="opacity-60 hover:opacity-100 text-[#AAA6A0] hover:text-red-300 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Account Footer */}
        <div className="p-4 border-t border-[#D4AF70]/15 space-y-2">
          {isAuthenticatedVerified && user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#20212B] border border-[#D4AF70]/30 flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4 text-[#D4AF70]" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#F7F3EA] truncate">
                    {profile?.displayName || user.displayName || 'Citizen'}
                  </p>
                  <p className="text-[11px] text-[#AAA6A0] truncate">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void logOut()}
                aria-label="Sign out"
                className="p-2 rounded-lg text-[#AAA6A0] hover:text-[#F7F3EA]"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full py-2.5 px-3 rounded-xl border border-[#D4AF70]/35 text-xs font-medium text-[#F5D78E] hover:bg-[#171821] transition-colors"
            >
              {isGuestMode ? 'Sign In to Save History' : 'Sign In / Create Account'}
            </button>
          )}

          <button
            type="button"
            onClick={onReturnHome}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs text-[#AAA6A0] hover:text-[#F7F3EA]"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Back to Homepage</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen">
        {/* Minimal Top Header */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-[#D4AF70]/15 bg-[#08090D]/95 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-[#D4AF70]/25 text-[#F7F3EA]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-base sm:text-lg font-display font-semibold text-[#F7F3EA] whitespace-nowrap">
              {activeTab === 'assistant' && 'KALAM AI Voice Assistant'}
              {activeTab === 'services' && 'Government Service Finder'}
              {activeTab === 'history' && 'Conversation History'}
              {activeTab === 'languages' && 'Language Selection'}
              {activeTab === 'settings' && 'Profile & Settings'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('languages')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171821] border border-[#D4AF70]/25 text-xs text-[#F5D78E] hover:border-[#D4AF70]/60 whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-[#D4AF70]" />
              <span>{langConfig.nativeName}</span>
            </button>

            <label className="hidden sm:inline-flex items-center gap-2 text-xs text-[#AAA6A0] cursor-pointer px-2.5 py-1.5 rounded-lg bg-[#101117] border border-[#D4AF70]/15">
              <input
                type="checkbox"
                checked={enableLiveSearch}
                onChange={(e) => setEnableLiveSearch(e.target.checked)}
                className="accent-[#D4AF70]"
              />
              <span>Live Official Search</span>
            </label>
          </div>
        </header>

        {/* VIEW 1: VOICE-FIRST ASSISTANT */}
        {activeTab === 'assistant' && (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Scrollable Conversation Transcript */}
            <div
              ref={transcriptScrollRef}
              className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6"
            >
              {loadingMessages ? (
                <div className="flex items-center justify-center py-20 gap-3 text-sm text-[#D4AF70]">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Loading conversation...</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="max-w-2xl mx-auto py-8 sm:py-12 text-center space-y-8">
                  <div className="space-y-3">
                    <p className="text-xs tracking-[0.18em] uppercase text-[#D4AF70]">
                      Active Language: {langConfig.nativeName} ({langConfig.englishName})
                    </p>
                    <h2
                      className="font-display font-semibold text-[#F7F3EA]"
                      style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)' }}
                      dir={langConfig.rtl ? 'rtl' : 'ltr'}
                    >
                      {langConfig.greeting}
                    </h2>
                    <p className="text-sm text-[#AAA6A0] max-w-lg mx-auto">
                      Tap the central microphone to speak, attach an official notice or civic photo, or choose a starter question below.
                    </p>
                  </div>

                  <div className="grid gap-3 text-left">
                    {langConfig.starterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        dir={langConfig.rtl ? 'rtl' : 'ltr'}
                        className="p-4 rounded-xl bg-[#171821] border border-[#D4AF70]/20 hover:border-[#D4AF70]/60 hover:bg-[#20212B] text-sm text-[#F7F3EA] transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="max-w-3xl mx-auto space-y-6">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      {msg.role === 'user' ? (
                        <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl bg-[#20212B] border border-[#D4AF70]/30 px-5 py-3.5 space-y-1.5">
                          <div className="flex items-center gap-2 text-[11px] text-[#D4AF70]">
                            <span>You</span>
                            <span aria-hidden="true">·</span>
                            <span>{msg.language}</span>
                          </div>
                          {msg.attachmentName && (
                            <p className="text-xs text-[#F5D78E] font-mono-tabular">
                              Attached: {msg.attachmentName}
                            </p>
                          )}
                          <p
                            dir={getLanguageConfig(msg.language).rtl ? 'rtl' : 'ltr'}
                            className="text-sm text-[#F7F3EA] leading-relaxed whitespace-pre-wrap"
                          >
                            {msg.text}
                          </p>
                        </div>
                      ) : (
                        <article className="w-full rounded-2xl bg-[#171821] border border-[#D4AF70]/20 p-5 sm:p-6 space-y-4">
                          <div className="flex items-center justify-between gap-2 text-xs text-[#AAA6A0]">
                            <span className="font-semibold text-[#D4AF70]">KALAM AI</span>
                            <span>{msg.language} · Independent Guidance</span>
                          </div>

                          <MarkdownMessage
                            content={msg.text}
                            rtl={getLanguageConfig(msg.language).rtl}
                          />

                          {msg.draftLetter && <DraftLetterCard initialDraft={msg.draftLetter} />}

                          {msg.sources && msg.sources.length > 0 && (
                            <OfficialSourcesList sources={msg.sources} />
                          )}

                          <AudioPlaybackControls
                            text={msg.text}
                            language={msg.language}
                            speechRate={speechRate}
                            getIdToken={getIdToken}
                          />
                        </article>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {voiceState === 'PROCESSING' && (
                <div className="max-w-3xl mx-auto p-5 rounded-2xl bg-[#171821] border border-[#D4AF70]/25 flex items-center gap-3 text-sm text-[#F5D78E]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#D4AF70]" />
                  <span>Understanding your request and searching verified official portals...</span>
                </div>
              )}

              {errorBanner && (
                <div
                  role="alert"
                  className="max-w-3xl mx-auto p-4 rounded-xl bg-[#171821] border border-amber-400/40 flex items-start justify-between gap-3 text-xs sm:text-sm text-amber-100"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <span>{errorBanner}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {voiceState === 'ERROR' && (
                      <button
                        type="button"
                        onClick={() => {
                          setErrorBanner(null);
                          setVoiceState('IDLE');
                        }}
                        className="inline-flex items-center gap-1 text-xs text-[#F5D78E] hover:underline"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Reset</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setErrorBanner(null)}
                      aria-label="Dismiss notice"
                      className="text-[#AAA6A0] hover:text-[#F7F3EA]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Central Voice-First Input & Microphone Control Dock */}
            <div className="border-t border-[#D4AF70]/20 bg-[#101117]/95 px-4 sm:px-6 py-4 shrink-0">
              <div className="max-w-3xl mx-auto space-y-3">
                {/* Attachment Preview Bar */}
                {attachment && (
                  <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#171821] border border-[#D4AF70]/30">
                    <div className="flex items-center gap-3 min-w-0">
                      {attachment.previewUrl ? (
                        <img
                          src={attachment.previewUrl}
                          alt="Uploaded preview"
                          className="w-11 h-11 rounded-lg object-cover border border-[#D4AF70]/25"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-[#20212B] flex items-center justify-center text-xs text-[#D4AF70]">
                          PDF
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#F7F3EA] truncate">{attachment.name}</p>
                        <p className="text-[11px] text-[#AAA6A0] font-mono-tabular">
                          {formatFileSize(attachment.size)} · Ready to analyze
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      aria-label="Remove attachment"
                      className="p-1.5 rounded-lg text-[#AAA6A0] hover:text-[#F7F3EA]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Live Listening Banner */}
                {voiceState === 'LISTENING' && (
                  <div className="p-3 rounded-xl bg-[#171821] border border-[#D4AF70]/45 flex items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-semibold text-[#F5D78E]">
                        Listening in {selectedLanguage}... Speak naturally, then tap Stop to send.
                      </p>
                      <p className="text-xs text-[#AAA6A0] truncate">
                        {interimTranscript || langConfig.micPromptLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={stopVoiceRecordingAndSubmit}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D4AF70] text-[#08090D] text-xs font-semibold shrink-0"
                    >
                      <Square className="w-3.5 h-3.5" />
                      <span>Stop & Send</span>
                    </button>
                  </div>
                )}

                {/* Main Controls Row: Attachment + Central Microphone + Text Input + Send */}
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    onChange={handleFileChange}
                    className="hidden"
                    aria-label="Attach image or PDF document"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={voiceState === 'PROCESSING'}
                    aria-label="Attach document or image"
                    title="Attach notice, screenshot, or civic photo (PNG, JPG, WebP, PDF up to 5 MB)"
                    className="p-3 rounded-xl bg-[#171821] border border-[#D4AF70]/25 text-[#D4AF70] hover:border-[#D4AF70] hover:text-[#F5D78E] transition-colors disabled:opacity-50 shrink-0"
                  >
                    <ImagePlus className="w-5 h-5" />
                  </button>

                  {/* Central Interactive Microphone Orb */}
                  <div className="relative shrink-0">
                    {voiceState === 'LISTENING' && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full border-2 border-[#F5D78E] animate-mic-ripple pointer-events-none"
                      />
                    )}
                    <button
                      type="button"
                      onClick={handleMicToggle}
                      disabled={voiceState === 'PROCESSING'}
                      data-testid="mic-button"
                      data-voice-state={voiceState}
                      aria-label={
                        voiceState === 'LISTENING'
                          ? 'Stop recording and send voice question'
                          : `Start speaking in ${selectedLanguage}`
                      }
                      className={`relative w-12 h-12 rounded-full flex items-center justify-center transition-colors shadow-lg ${
                        voiceState === 'LISTENING'
                          ? 'bg-[#F5D78E] text-[#08090D]'
                          : voiceState === 'PROCESSING'
                            ? 'bg-[#20212B] text-[#AAA6A0] border border-[#D4AF70]/20'
                            : 'bg-[#D4AF70] text-[#08090D] hover:bg-[#F5D78E]'
                      }`}
                    >
                      {voiceState === 'LISTENING' ? (
                        <MicOff className="w-5 h-5" />
                      ) : voiceState === 'PROCESSING' ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Mic className="w-5 h-5" />
                      )}
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendMessage();
                    }}
                    className="flex-1 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      dir={langConfig.rtl ? 'rtl' : 'ltr'}
                      placeholder={`Ask in ${langConfig.nativeName}...`}
                      aria-label="Ask KALAM AI a question"
                      disabled={voiceState === 'PROCESSING'}
                      className="flex-1 px-4 py-3 rounded-xl bg-[#171821] border border-[#D4AF70]/25 text-sm text-[#F7F3EA] placeholder:text-[#AAA6A0]/60 focus:border-[#D4AF70] focus:outline-none disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={voiceState === 'PROCESSING' || (!inputText.trim() && !attachment)}
                      aria-label="Send message"
                      className="p-3 rounded-xl bg-[#D4AF70] text-[#08090D] hover:bg-[#F5D78E] transition-colors disabled:opacity-40 shrink-0"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#AAA6A0]">
                  <span>
                    State: <span className="text-[#D4AF70] font-mono-tabular">{voiceState}</span>
                  </span>
                  <span>Independent citizen assistant · Never share passwords or OTPs</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: FIND GOVERNMENT SERVICES */}
        {activeTab === 'services' && (
          <div className="flex-1 overflow-y-auto">
            <ServiceFinderView
              language={selectedLanguage}
              getIdToken={getIdToken}
              onAskInAssistant={(prompt) => {
                setActiveTab('assistant');
                void sendMessage(prompt);
              }}
            />
          </div>
        )}

        {/* VIEW 3: CONVERSATION HISTORY */}
        {activeTab === 'history' && (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-8">
            <div className="max-w-4xl mx-auto space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-display font-semibold text-[#F7F3EA]">
                    Conversation History
                  </h2>
                  <p className="text-sm text-[#AAA6A0]">
                    {isAuthenticatedVerified
                      ? 'Private conversations saved securely to your account.'
                      : 'Guest mode stores conversations only for your current browser session.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleStartNewConversation}
                  className="px-4 py-2 rounded-xl bg-[#D4AF70] text-[#08090D] text-xs font-semibold hover:bg-[#F5D78E]"
                >
                  Start New Conversation
                </button>
              </div>

              {conversations.length === 0 ? (
                <div className="p-10 rounded-2xl bg-[#171821] border border-[#D4AF70]/20 text-center space-y-3">
                  <p className="text-sm text-[#F7F3EA]">No conversations yet.</p>
                  <p className="text-xs text-[#AAA6A0]">
                    Ask a question in the Voice Assistant to start your first citizen guidance session.
                  </p>
                </div>
              ) : (
                <div className="grid gap-3">
                  {conversations.map((conv) => (
                    <div
                      key={conv.id}
                      className="p-5 rounded-2xl bg-[#171821] border border-[#D4AF70]/20 hover:border-[#D4AF70]/50 transition-colors flex items-center justify-between gap-4"
                    >
                      <button
                        type="button"
                        onClick={() => void handleSelectConversation(conv)}
                        className="flex-1 text-left space-y-1 min-w-0"
                      >
                        <div className="flex items-center gap-2 text-xs text-[#D4AF70]">
                          <span>{conv.language}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{conv.messageCount} messages</span>
                        </div>
                        <h3 className="text-sm font-semibold text-[#F7F3EA] truncate">{conv.title}</h3>
                        {conv.lastMessagePreview && (
                          <p className="text-xs text-[#AAA6A0] truncate">{conv.lastMessagePreview}</p>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => void handleDeleteConversation(conv.id, e)}
                        aria-label={`Delete ${conv.title}`}
                        className="p-2 rounded-lg text-[#AAA6A0] hover:text-red-300 hover:bg-[#20212B]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 4: LANGUAGE SELECTION */}
        {activeTab === 'languages' && (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-8">
            <div className="max-w-4xl mx-auto space-y-6">
              <div className="space-y-2">
                <h2 className="text-2xl font-display font-semibold text-[#F7F3EA]">
                  Choose Your Language
                </h2>
                <p className="text-sm text-[#AAA6A0]">
                  All 12 languages are fully supported for text understanding, AI responses, and server-side Gemini voice playback. Browser-only offline speech recognition availability varies by device OS.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const isActive = selectedLanguage === lang.id;
                  const browserVoiceMatch = matchBestSpeechVoice(browserVoices, lang.bcp47);
                  const hasSpeechRec = Boolean(getSpeechRecognitionConstructor());

                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => {
                        setSelectedLanguage(lang.id);
                        setActiveTab('assistant');
                      }}
                      aria-pressed={isActive}
                      className={`p-5 rounded-2xl text-left border transition-colors space-y-2 ${
                        isActive
                          ? 'bg-[#20212B] border-[#D4AF70]'
                          : 'bg-[#171821] border-[#D4AF70]/20 hover:border-[#D4AF70]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xl font-semibold text-[#F7F3EA]" dir={lang.rtl ? 'rtl' : 'ltr'}>
                          {lang.nativeName}
                        </span>
                        {isActive && <span className="text-xs font-semibold text-[#F5D78E]">Active</span>}
                      </div>
                      <p className="text-xs text-[#AAA6A0]">
                        {lang.englishName} · {lang.scriptName}
                      </p>
                      <p className="text-[11px] text-[#B89558]">
                        Text & AI Voice: Supported · Input:{' '}
                        {hasSpeechRec ? 'Live Speech / Audio' : 'Audio Recording'}
                        {browserVoiceMatch ? ' · Device Voice Ready' : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 5: PROFILE & SETTINGS */}
        {activeTab === 'settings' && (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-8">
            <div className="max-w-2xl mx-auto space-y-6">
              <h2 className="text-2xl font-display font-semibold text-[#F7F3EA]">
                Profile & Preferences
              </h2>

              <form
                onSubmit={handleSaveSettings}
                className="p-6 rounded-2xl bg-[#171821] border border-[#D4AF70]/20 space-y-5"
              >
                <div className="space-y-1.5">
                  <label htmlFor="pref-name" className="block text-xs font-medium text-[#F7F3EA]">
                    Display Name
                  </label>
                  <input
                    id="pref-name"
                    type="text"
                    value={settingsName}
                    onChange={(e) => setSettingsName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#101117] border border-[#D4AF70]/25 text-sm text-[#F7F3EA]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pref-lang" className="block text-xs font-medium text-[#F7F3EA]">
                    Preferred Assistant Language
                  </label>
                  <select
                    id="pref-lang"
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value as SupportedLanguage)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#101117] border border-[#D4AF70]/25 text-sm text-[#F7F3EA]"
                  >
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.nativeName} ({l.englishName})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pref-rate" className="block text-xs font-medium text-[#F7F3EA]">
                    Voice Playback Speed ({speechRate.toFixed(2)}x)
                  </label>
                  <input
                    id="pref-rate"
                    type="range"
                    min="0.75"
                    max="1.5"
                    step="0.05"
                    value={speechRate}
                    onChange={(e) => setSpeechRate(Number(e.target.value))}
                    className="w-full accent-[#D4AF70]"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-xs text-[#AAA6A0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoPlayVoice}
                    onChange={(e) => setAutoPlayVoice(e.target.checked)}
                    className="accent-[#D4AF70]"
                  />
                  <span>Remember voice preference (you can always control playback per message)</span>
                </label>

                {settingsSavedMsg && (
                  <p className="text-xs text-[#F5D78E]">{settingsSavedMsg}</p>
                )}

                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#D4AF70] text-[#08090D] text-sm font-semibold hover:bg-[#F5D78E]"
                >
                  Save Preferences
                </button>
              </form>

              <div className="p-6 rounded-2xl bg-[#171821] border border-[#D4AF70]/20 space-y-3 text-xs text-[#AAA6A0] leading-relaxed">
                <h3 className="text-sm font-semibold text-[#F7F3EA]">Data Handling & Privacy</h3>
                <p>
                  Your conversation history is isolated to your verified account via Firestore security rules. Uploaded notices or images are sent securely to the server for immediate analysis and are not stored in permanent cloud buckets.
                </p>
                <p>
                  KALAM AI is an independent citizen assistance tool and is not an official government portal.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
