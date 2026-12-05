import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play,
  Pause,
  Square,
  Volume2,
  VolumeX,
  FastForward,
  Rewind,
  X,
  ChevronDown,
  Check,
  RotateCcw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { cleanLatexForSpeech } from '../utils/speechUtils';

interface ReadAloudOverlayProps {
  isOpen?: boolean;
  onClose: () => void;
  rawText?: string;
  selectedText?: string;
  textToRead?: string;
  sourceType?: 'selection' | 'document';
}

const STORAGE_KEYS = {
  VOICE: 'texpad_tts_voice_v1',
  RATE: 'texpad_tts_rate_v1',
  PITCH: 'texpad_tts_pitch_v1',
  VOLUME: 'texpad_tts_volume_v1',
};

export const ReadAloudOverlay: React.FC<ReadAloudOverlayProps> = ({
  isOpen = true,
  onClose,
  rawText = '',
  selectedText,
  textToRead,
  sourceType,
}) => {
  // TTS Settings with LocalStorage persistence
  const [rate, setRate] = useState<number>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.RATE);
    return saved ? parseFloat(saved) || 1.0 : 1.0;
  });

  const [pitch, setPitch] = useState<number>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.PITCH);
    return saved ? parseFloat(saved) || 1.0 : 1.0;
  });

  const [volume, setVolume] = useState<number>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.VOLUME);
    return saved ? parseFloat(saved) || 1.0 : 1.0;
  });

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEYS.VOICE) || '';
  });

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [charIndex, setCharIndex] = useState<number>(0);
  const [currentWord, setCurrentWord] = useState<string>('');
  const [showSettingsTab, setShowSettingsTab] = useState<'voice' | 'audio' | 'none'>('none');
  const [voiceSearch, setVoiceSearch] = useState<string>('');
  const [isVoiceDropdownOpen, setIsVoiceDropdownOpen] = useState<boolean>(false);

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const cleanedTextRef = useRef<string>('');
  const keepAliveIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const effectiveText = textToRead || (selectedText && selectedText.trim() ? selectedText : rawText);
  const isSelectionMode = sourceType === 'selection' || Boolean(selectedText && selectedText.trim().length > 0);

  // Clean the text for natural reading
  const cleanedText = useMemo(() => {
    return cleanLatexForSpeech(effectiveText, isSelectionMode);
  }, [effectiveText, isSelectionMode]);

  useEffect(() => {
    cleanedTextRef.current = cleanedText;
  }, [cleanedText]);

  // Load and categorize browser voices
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;

    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length === 0) return;

      setVoices(available);

      // Select default voice if not yet chosen or if previously selected voice isn't present
      const savedURI = localStorage.getItem(STORAGE_KEYS.VOICE);
      const matched = available.find((v) => v.voiceURI === savedURI);
      if (matched) {
        setSelectedVoiceURI(matched.voiceURI);
      } else if (!selectedVoiceURI || !available.some((v) => v.voiceURI === selectedVoiceURI)) {
        // Prefer natural / English voices
        const preferred =
          available.find((v) => v.lang.startsWith('en') && (v.name.includes('Natural') || v.default)) ||
          available.find((v) => v.lang.startsWith('en')) ||
          available[0];
        if (preferred) {
          setSelectedVoiceURI(preferred.voiceURI);
        }
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (keepAliveIntervalRef.current) {
        clearInterval(keepAliveIntervalRef.current);
      }
    };
  }, []);

  // When overlay opens or selected text changes, start speaking
  useEffect(() => {
    if (!isOpen) {
      stopSpeech();
      return;
    }

    startSpeaking(0);

    return () => {
      stopSpeech();
    };
  }, [isOpen, selectedText, textToRead]);

  // Start speech at given character offset
  const startSpeaking = (startOffset = 0) => {
    if (!('speechSynthesis' in window)) return;

    window.speechSynthesis.cancel();
    if (keepAliveIntervalRef.current) {
      clearInterval(keepAliveIntervalRef.current);
    }

    const textToSpeak = cleanedTextRef.current;
    if (!textToSpeak || !textToSpeak.trim()) {
      setIsPlaying(false);
      setIsPaused(false);
      return;
    }

    const slicedText = startOffset > 0 ? textToSpeak.slice(startOffset) : textToSpeak;
    const utterance = new SpeechSynthesisUtterance(slicedText);

    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;

    if (selectedVoiceURI) {
      const voiceObj = voices.find((v) => v.voiceURI === selectedVoiceURI);
      if (voiceObj) utterance.voice = voiceObj;
    }

    // Word boundary tracking for synchronized visual karaoke-style highlighting
    utterance.onboundary = (e) => {
      if (e.name === 'word') {
        const absoluteIdx = startOffset + e.charIndex;
        setCharIndex(absoluteIdx);

        // Find current word
        const remaining = textToSpeak.slice(absoluteIdx);
        const match = remaining.match(/^(\S+)/);
        if (match) {
          setCurrentWord(match[1]);
        }
      }
    };

    utterance.onend = () => {
      setIsPlaying(false);
      setIsPaused(false);
      setCharIndex(textToSpeak.length);
      setCurrentWord('');
      if (keepAliveIntervalRef.current) {
        clearInterval(keepAliveIntervalRef.current);
      }
    };

    utterance.onerror = (e) => {
      if (e.error !== 'interrupted' && e.error !== 'canceled') {
        console.warn('SpeechSynthesis error:', e);
      }
      setIsPlaying(false);
      setIsPaused(false);
      if (keepAliveIntervalRef.current) {
        clearInterval(keepAliveIntervalRef.current);
      }
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
    setIsPlaying(true);
    setIsPaused(false);
    setCharIndex(startOffset);

    // Keepalive heartbeat for Chrome's 15s pause bug
    keepAliveIntervalRef.current = setInterval(() => {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }
    }, 10000);
  };

  const handleTogglePlay = () => {
    if (!('speechSynthesis' in window)) return;

    if (isPlaying) {
      if (isPaused) {
        window.speechSynthesis.resume();
        setIsPaused(false);
      } else {
        window.speechSynthesis.pause();
        setIsPaused(true);
      }
    } else {
      startSpeaking(charIndex >= cleanedText.length ? 0 : charIndex);
    }
  };

  const stopSpeech = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (keepAliveIntervalRef.current) {
      clearInterval(keepAliveIntervalRef.current);
    }
    setIsPlaying(false);
    setIsPaused(false);
    setCharIndex(0);
    setCurrentWord('');
  };

  // Change speed (rate)
  const handleChangeRate = (newRate: number) => {
    const clamped = Math.max(0.5, Math.min(2.0, Math.round(newRate * 20) / 20));
    setRate(clamped);
    localStorage.setItem(STORAGE_KEYS.RATE, clamped.toString());

    if (isPlaying) {
      // Seamlessly restart with new rate from current offset
      startSpeaking(charIndex);
    }
  };

  // Change pitch
  const handleChangePitch = (newPitch: number) => {
    const clamped = Math.max(0.5, Math.min(2.0, Math.round(newPitch * 20) / 20));
    setPitch(clamped);
    localStorage.setItem(STORAGE_KEYS.PITCH, clamped.toString());

    if (isPlaying) {
      // Seamlessly restart with new pitch from current offset
      startSpeaking(charIndex);
    }
  };

  // Change voice
  const handleChangeVoice = (voiceURI: string) => {
    setSelectedVoiceURI(voiceURI);
    localStorage.setItem(STORAGE_KEYS.VOICE, voiceURI);
    setIsVoiceDropdownOpen(false);

    if (isPlaying) {
      startSpeaking(charIndex);
    }
  };

  // Skip back / forward by ~30 characters
  const handleSkip = (deltaChars: number) => {
    const newIdx = Math.max(0, Math.min(cleanedText.length, charIndex + deltaChars));
    setCharIndex(newIdx);
    if (isPlaying) {
      startSpeaking(newIdx);
    }
  };

  // Calculate snippet around current index
  const textSnippet = useMemo(() => {
    if (!cleanedText) return { before: '', word: '', after: '' };
    const before = cleanedText.slice(Math.max(0, charIndex - 40), charIndex);
    const word = currentWord || '';
    const after = cleanedText.slice(charIndex + word.length, Math.min(cleanedText.length, charIndex + word.length + 60));
    return { before, word, after };
  }, [cleanedText, charIndex, currentWord]);

  // Filtered voice list for dropdown
  const filteredVoices = useMemo(() => {
    if (!voiceSearch.trim()) return voices;
    const q = voiceSearch.toLowerCase();
    return voices.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.lang.toLowerCase().includes(q)
    );
  }, [voices, voiceSearch]);

  const activeVoiceObj = voices.find((v) => v.voiceURI === selectedVoiceURI);

  const wordCount = useMemo(() => {
    return cleanedText.split(/\s+/).filter(Boolean).length;
  }, [cleanedText]);

  if (!isOpen) return null;

  const totalLength = cleanedText.length || 1;
  const progressPercent = Math.min(100, Math.round((charIndex / totalLength) * 100));

  return (
    <div className="fixed bottom-4 right-4 z-50 w-[420px] max-w-[95vw] rounded-2xl bg-slate-900/95 border border-indigo-500/40 shadow-2xl backdrop-blur-md overflow-hidden text-slate-100 animate-in fade-in slide-in-from-bottom-3 duration-200">
      {/* Top Progress Bar */}
      <div className="w-full bg-slate-800 h-1 relative overflow-hidden">
        <div
          className="bg-gradient-to-r from-indigo-500 to-sky-400 h-full transition-all duration-150"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="p-3.5 space-y-3">
        {/* Header Section */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div
              className={`p-2 rounded-xl transition ${
                isPlaying && !isPaused
                  ? 'bg-indigo-600/30 text-indigo-400 border border-indigo-500/40 shadow-sm'
                  : 'bg-slate-800 text-slate-400 border border-slate-700/60'
              }`}
            >
              <Volume2 className={`w-4 h-4 ${isPlaying && !isPaused ? 'animate-pulse' : ''}`} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white tracking-tight">Text-to-Speech</span>
                <span
                  className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider border ${
                    isSelectionMode
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                      : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                  }`}
                >
                  {isSelectionMode ? 'Selection' : 'Full Document'}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                <span>{wordCount} words</span>
                <span>•</span>
                <span>{isPlaying ? (isPaused ? 'Paused' : 'Reading aloud...') : 'Ready'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowSettingsTab(showSettingsTab === 'audio' ? 'none' : 'audio')}
              className={`p-1.5 rounded-lg border transition ${
                showSettingsTab === 'audio'
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300 border-slate-700/60'
              }`}
              title="Voice, Speed & Pitch Controls"
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                stopSpeech();
                onClose();
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Close Text-to-Speech"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Dynamic Spoken Text Karaoke Highlight Card */}
        <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-xs leading-relaxed min-h-[58px] flex items-center select-none overflow-hidden">
          {cleanedText ? (
            <p className="text-slate-400 font-serif line-clamp-3">
              <span className="opacity-60">{textSnippet.before}</span>
              {textSnippet.word && (
                <mark className="bg-indigo-600/90 text-white font-sans font-bold px-1.5 py-0.5 rounded mx-0.5 shadow-sm inline-block animate-pulse">
                  {textSnippet.word}
                </mark>
              )}
              <span>{textSnippet.after}</span>
            </p>
          ) : (
            <p className="text-slate-500 italic text-center w-full">
              No readable text selected. Highlight code or text in the editor to read aloud.
            </p>
          )}
        </div>

        {/* Primary Playback Controls Row */}
        <div className="flex items-center justify-between pt-0.5">
          {/* Quick Speed Pills */}
          <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800">
            {[0.75, 1.0, 1.25, 1.5, 2.0].map((r) => (
              <button
                key={r}
                onClick={() => handleChangeRate(r)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition ${
                  rate === r
                    ? 'bg-indigo-600 text-white font-bold shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title={`Set speed to ${r}x`}
              >
                {r}x
              </button>
            ))}
          </div>

          {/* Playback Action Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handleSkip(-30)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
              title="Rewind ~5 seconds"
            >
              <Rewind className="w-3.5 h-3.5 fill-current" />
            </button>

            <button
              onClick={stopSpeech}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
              title="Stop Speech"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>

            <button
              onClick={handleTogglePlay}
              className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition active:scale-95 flex items-center justify-center font-bold"
              title={isPlaying && !isPaused ? 'Pause Speech' : 'Play / Resume'}
            >
              {isPlaying && !isPaused ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              onClick={() => handleSkip(30)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
              title="Fast Forward ~5 seconds"
            >
              <FastForward className="w-3.5 h-3.5 fill-current" />
            </button>
          </div>
        </div>

        {/* Voice Selector Bar */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsVoiceDropdownOpen(!isVoiceDropdownOpen)}
            className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-950/70 hover:bg-slate-950 border border-slate-800 text-[11px] text-slate-200 transition"
          >
            <div className="flex items-center gap-2 truncate">
              <span className="text-indigo-400 font-semibold shrink-0">Voice:</span>
              <span className="truncate text-slate-300">
                {activeVoiceObj ? `${activeVoiceObj.name} (${activeVoiceObj.lang})` : 'System Default Voice'}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
          </button>

          {isVoiceDropdownOpen && (
            <div className="absolute bottom-full mb-1.5 left-0 right-0 max-h-56 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-2 z-50 text-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <input
                type="text"
                autoFocus
                placeholder="Search voices by name or language..."
                value={voiceSearch}
                onChange={(e) => setVoiceSearch(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-indigo-500 mb-2"
              />
              <div className="flex-1 overflow-y-auto space-y-1">
                {filteredVoices.length === 0 ? (
                  <div className="text-center py-4 text-slate-500 text-[11px]">No matching voices found.</div>
                ) : (
                  filteredVoices.map((v) => {
                    const isSelected = selectedVoiceURI === v.voiceURI;
                    return (
                      <button
                        key={v.voiceURI}
                        onClick={() => handleChangeVoice(v.voiceURI)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between text-[11px] transition ${
                          isSelected
                            ? 'bg-indigo-600 text-white font-semibold'
                            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <div className="truncate mr-2">
                          <span className="font-medium">{v.name}</span>
                          <span className={`ml-1.5 text-[9px] ${isSelected ? 'text-indigo-200' : 'text-slate-500'}`}>
                            {v.lang}
                          </span>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-white shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Detailed Speed & Pitch Sliders Drawer */}
        {showSettingsTab === 'audio' && (
          <div className="pt-2 border-t border-slate-800/80 space-y-3 animate-in fade-in duration-150">
            {/* Speed (Rate) Control Slider */}
            <div>
              <div className="flex items-center justify-between text-[10px] mb-1">
                <span className="text-slate-400 font-semibold uppercase tracking-wider">
                  Reading Speed
                </span>
                <span className="font-mono text-indigo-400 font-bold">{rate.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.05"
                value={rate}
                onChange={(e) => handleChangeRate(parseFloat(e.target.value))}
                className="w-full accent-indigo-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-slate-500 font-mono mt-0.5">
                <span>0.5x (Slow)</span>
                <span>1.0x (Normal)</span>
                <span>2.0x (Fast)</span>
              </div>
            </div>

            {/* Pitch Control Slider */}
            <div>
              <div className="flex items-center justify-between text-[10px] mb-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400 font-semibold uppercase tracking-wider">
                    Voice Pitch
                  </span>
                  <button
                    onClick={() => handleChangePitch(1.0)}
                    className="text-[9px] text-slate-500 hover:text-indigo-300 flex items-center gap-0.5"
                    title="Reset pitch to normal (1.0)"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Reset</span>
                  </button>
                </div>
                <span className="font-mono text-purple-400 font-bold">
                  {pitch.toFixed(2)} {pitch < 0.9 ? '(Deep)' : pitch > 1.1 ? '(High)' : '(Natural)'}
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.05"
                value={pitch}
                onChange={(e) => handleChangePitch(parseFloat(e.target.value))}
                className="w-full accent-purple-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[9px] text-slate-500 font-mono mt-0.5">
                <span>0.5 (Deep)</span>
                <span>1.0 (Natural)</span>
                <span>2.0 (Sharp)</span>
              </div>
            </div>

            {/* Volume Slider */}
            <div>
              <div className="flex items-center justify-between text-[10px] mb-1">
                <span className="text-slate-400 font-semibold uppercase tracking-wider">Volume</span>
                <span className="font-mono text-emerald-400 font-bold">{Math.round(volume * 100)}%</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const newVol = volume > 0 ? 0 : 1;
                    setVolume(newVol);
                    localStorage.setItem(STORAGE_KEYS.VOLUME, newVol.toString());
                    if (utteranceRef.current) utteranceRef.current.volume = newVol;
                  }}
                  className="p-1 rounded text-slate-400 hover:text-white"
                >
                  {volume === 0 ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-slate-300" />}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setVolume(val);
                    localStorage.setItem(STORAGE_KEYS.VOLUME, val.toString());
                    if (utteranceRef.current) utteranceRef.current.volume = val;
                  }}
                  className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
