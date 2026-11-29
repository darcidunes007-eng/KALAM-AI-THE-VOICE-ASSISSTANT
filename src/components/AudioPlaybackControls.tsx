import { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { getLanguageConfig, matchBestSpeechVoice, type SupportedLanguage } from '../utils/languages';

interface AudioPlaybackControlsProps {
  text: string;
  language: SupportedLanguage;
  speechRate: number;
  getIdToken: () => Promise<string | null>;
}

type PlaybackState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#*_`>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2400);
}

export function AudioPlaybackControls({
  text,
  language,
  speechRate,
  getIdToken,
}: AudioPlaybackControlsProps) {
  const [state, setState] = useState<PlaybackState>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cachedAudioUrlRef = useRef<string | null>(null);
  const usingBrowserTtsRef = useRef(false);

  const cleanupAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    if (usingBrowserTtsRef.current && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      usingBrowserTtsRef.current = false;
    }
  };

  useEffect(() => {
    return () => {
      cleanupAudio();
      if (cachedAudioUrlRef.current) {
        URL.revokeObjectURL(cachedAudioUrlRef.current);
        cachedAudioUrlRef.current = null;
      }
    };
  }, []);

  const playBrowserSpeechFallback = (spokenText: string): boolean => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return false;
    }
    const langCfg = getLanguageConfig(language);
    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = matchBestSpeechVoice(voices, langCfg.bcp47);

    // Do not pretend a language is supported by browser TTS if no voice matches
    if (!matchedVoice) {
      return false;
    }

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(spokenText);
    utter.voice = matchedVoice;
    utter.lang = langCfg.bcp47;
    utter.rate = speechRate;
    utter.onend = () => {
      usingBrowserTtsRef.current = false;
      setState('idle');
    };
    utter.onerror = () => {
      usingBrowserTtsRef.current = false;
      setState('error');
      setStatusMessage(`Browser voice playback failed for ${language}.`);
    };

    usingBrowserTtsRef.current = true;
    window.speechSynthesis.speak(utter);
    setState('playing');
    setStatusMessage(`Playing with device ${language} voice`);
    return true;
  };

  const startPlayback = async () => {
    const cleanText = stripMarkdownForSpeech(text);
    if (!cleanText) return;

    cleanupAudio();
    setStatusMessage(null);

    if (cachedAudioUrlRef.current) {
      const audio = new Audio(cachedAudioUrlRef.current);
      audio.playbackRate = speechRate;
      audioRef.current = audio;
      audio.onended = () => setState('idle');
      audio.onerror = () => setState('error');
      await audio.play();
      setState('playing');
      return;
    }

    setState('loading');
    try {
      const token = await getIdToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/assistant/tts', {
        method: 'POST',
        headers,
        body: JSON.stringify({ text: cleanText, language }),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        // Attempt honest browser voice fallback ONLY if matching language voice exists
        if (playBrowserSpeechFallback(cleanText)) {
          return;
        }
        setState('error');
        setStatusMessage(
          errBody.error ||
            `Voice synthesis for ${language} is currently unavailable on this server and no local ${language} browser voice is installed.`,
        );
        return;
      }

      const data = (await res.json()) as { audioBase64: string; mimeType: string };
      const binary = atob(data.audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      cachedAudioUrlRef.current = url;

      const audio = new Audio(url);
      audio.playbackRate = speechRate;
      audioRef.current = audio;
      audio.onended = () => setState('idle');
      audio.onerror = () => {
        setState('error');
        setStatusMessage('Audio playback failed in this browser.');
      };
      await audio.play();
      setState('playing');
    } catch {
      if (playBrowserSpeechFallback(cleanText)) {
        return;
      }
      setState('error');
      setStatusMessage(`Could not play ${language} voice response.`);
    }
  };

  const handlePause = () => {
    if (usingBrowserTtsRef.current && 'speechSynthesis' in window) {
      window.speechSynthesis.pause();
      setState('paused');
      return;
    }
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setState('paused');
    }
  };

  const handleResume = () => {
    if (usingBrowserTtsRef.current && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
      setState('playing');
      return;
    }
    if (audioRef.current && audioRef.current.paused) {
      void audioRef.current.play();
      setState('playing');
    }
  };

  const handleStop = () => {
    cleanupAudio();
    setState('idle');
  };

  const handleReplay = () => {
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      void audioRef.current.play();
      setState('playing');
      return;
    }
    void startPlayback();
  };

  return (
    <div className="pt-3 border-t border-[#D4AF70]/15 flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 text-xs text-[#AAA6A0] mr-1">
        <Volume2 className="w-3.5 h-3.5 text-[#D4AF70]" />
        <span>Listen ({language})</span>
      </span>

      {(state === 'idle' || state === 'error') && (
        <button
          type="button"
          onClick={() => void startPlayback()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#20212B] border border-[#D4AF70]/25 text-xs font-medium text-[#F7F3EA] hover:border-[#D4AF70] transition-colors"
        >
          <Play className="w-3.5 h-3.5 text-[#D4AF70]" />
          <span>Play</span>
        </button>
      )}

      {state === 'loading' && (
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#20212B] text-xs text-[#D4AF70]">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>Preparing voice...</span>
        </span>
      )}

      {state === 'playing' && (
        <>
          <button
            type="button"
            onClick={handlePause}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#20212B] border border-[#D4AF70]/35 text-xs font-medium text-[#F5D78E] hover:border-[#D4AF70]"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pause</span>
          </button>
          <button
            type="button"
            onClick={handleStop}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#20212B] border border-[#D4AF70]/25 text-xs text-[#AAA6A0] hover:text-[#F7F3EA]"
          >
            <Square className="w-3.5 h-3.5" />
            <span>Stop</span>
          </button>
        </>
      )}

      {state === 'paused' && (
        <>
          <button
            type="button"
            onClick={handleResume}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF70] text-[#08090D] text-xs font-semibold hover:bg-[#F5D78E]"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Resume</span>
          </button>
          <button
            type="button"
            onClick={handleStop}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#20212B] border border-[#D4AF70]/25 text-xs text-[#AAA6A0] hover:text-[#F7F3EA]"
          >
            <Square className="w-3.5 h-3.5" />
            <span>Stop</span>
          </button>
        </>
      )}

      {cachedAudioUrlRef.current && state !== 'loading' && (
        <button
          type="button"
          onClick={handleReplay}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-[#AAA6A0] hover:text-[#F7F3EA]"
          aria-label="Replay spoken response"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Replay</span>
        </button>
      )}

      {statusMessage && (
        <span className="text-[11px] text-[#AAA6A0] ml-1">{statusMessage}</span>
      )}
    </div>
  );
}
