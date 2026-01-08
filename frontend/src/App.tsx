import { useState, useEffect, useRef } from 'react';
import { api, Language, UsageResponse, VoiceInfo, VoiceSettings } from './api';
import { LiveChat } from './components/LiveChat';

type Tab = 'tts' | 'chat';

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('tts');
  const [chatLang, setChatLang] = useState<Language>('uk');
  const [text, setText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [sourceLang, setSourceLang] = useState<Language>('uk');
  const [targetLang, setTargetLang] = useState<Language>('en');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Voice settings
  const [voices, setVoices] = useState<Record<string, VoiceInfo[]>>({});
  const [selectedVoice, setSelectedVoice] = useState<string>('');
  const [rate, setRate] = useState(0);
  const [pitch, setPitch] = useState(0);
  const [volume, setVolume] = useState(0);
  const [showAllVoices, setShowAllVoices] = useState(false);
  const [previewingVoice, setPreviewingVoice] = useState<string | null>(null);

  useEffect(() => {
    loadUsage();
    loadVoices();
  }, []);

  useEffect(() => {
    if (voices[targetLang]?.length > 0 && !selectedVoice) {
      setSelectedVoice(voices[targetLang][0].id);
    }
  }, [targetLang, voices]);

  const loadUsage = async () => {
    try {
      const data = await api.getUsage();
      setUsage(data);
    } catch (err) {
      console.error('Failed to load usage:', err);
    }
  };

  const loadVoices = async () => {
    try {
      const data = await api.getVoices();
      setVoices(data.voices);
      if (data.voices[targetLang]?.length > 0) {
        setSelectedVoice(data.defaults[targetLang] || data.voices[targetLang][0].id);
      }
    } catch (err) {
      console.error('Failed to load voices:', err);
    }
  };

  const getVoiceSettings = (): VoiceSettings => ({
    voice: selectedVoice || undefined,
    rate,
    pitch,
    volume,
  });

  const swapLanguages = () => {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    setText(translatedText);
    setTranslatedText(text);
    // Reset voice selection for new target language
    if (voices[sourceLang]?.length > 0) {
      setSelectedVoice(voices[sourceLang][0].id);
    }
  };

  const handleTranslate = async () => {
    if (!text.trim()) return;
    setIsLoading(true);
    setError(null);
    setAudioUrl(null);

    try {
      const result = await api.translate(text, sourceLang, targetLang);
      setTranslatedText(result.translated_text);
      await loadUsage();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Translation failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateVoice = async () => {
    if (!text.trim()) return;
    setIsLoading(true);
    setError(null);
    setAudioUrl(null);

    try {
      const result = await api.translateAndSpeak(text, sourceLang, targetLang, getVoiceSettings());
      setTranslatedText(result.translated_text);
      setAudioUrl(api.getAudioUrl(result.audio_url));
      await loadUsage();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Generation failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickPreview = async () => {
    if (!text.trim()) return;
    setPreviewingVoice('preview');
    try {
      const result = await api.textToSpeech(text.slice(0, 200), sourceLang, {
        voice: voices[sourceLang]?.[0]?.id,
        rate, pitch, volume,
      });
      const audio = new Audio(api.getAudioUrl(result.audio_url));
      audio.play();
      audio.onended = () => setPreviewingVoice(null);
    } catch (err) {
      console.error('Preview failed:', err);
      setPreviewingVoice(null);
    }
  };

  const handleVoicePreview = async (voiceId: string) => {
    setPreviewingVoice(voiceId);
    try {
      const previewText = targetLang === 'uk'
        ? 'Привіт! Це приклад мого голосу.'
        : 'Hello! This is a sample of my voice.';
      const result = await api.textToSpeech(previewText, targetLang, {
        voice: voiceId, rate: 0, pitch: 0, volume: 0,
      });
      const audio = new Audio(api.getAudioUrl(result.audio_url));
      audio.play();
      audio.onended = () => setPreviewingVoice(null);
    } catch (err) {
      console.error('Voice preview failed:', err);
      setPreviewingVoice(null);
    }
  };

  const currentVoices = voices[targetLang] || [];
  const displayedVoices = showAllVoices ? currentVoices : currentVoices.slice(0, 3);
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-white border-r border-gray-200 p-4 hidden lg:block">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-indigo-600">TranslateTTS</h1>
          <p className="text-sm text-gray-500">UA ↔ EN Translator</p>
        </div>

        {/* Navigation */}
        <nav className="mb-8">
          <div className="text-xs font-medium text-gray-500 uppercase mb-3">Navigation</div>
          <div className="space-y-1">
            <button
              onClick={() => setActiveTab('tts')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                activeTab === 'tts'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
              <span className="font-medium">Text to Speech</span>
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                activeTab === 'chat'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <span className="font-medium">Live Chat</span>
            </button>
          </div>
        </nav>

        {/* Usage Stats - only show if limits are set */}
        {usage && (usage.translations_limit > 0 || usage.tts_limit > 0) && (
          <div className="space-y-3 mb-8">
            <div className="text-xs font-medium text-gray-500 uppercase">Usage Today</div>
            <div className="space-y-2">
              {usage.translations_limit > 0 && (
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span>Translations</span>
                    <span className="font-medium">{usage.translations_used}/{usage.translations_limit}</span>
                  </div>
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full transition-all"
                      style={{ width: `${(usage.translations_used / usage.translations_limit) * 100}%` }}
                    />
                  </div>
                </div>
              )}
              {usage.tts_limit > 0 && (
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span>TTS</span>
                    <span className="font-medium">{usage.tts_used}/{usage.tts_limit}</span>
                  </div>
                  <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-500 rounded-full transition-all"
                      style={{ width: `${(usage.tts_used / usage.tts_limit) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
            <p className="text-xs text-gray-400">Resets in {usage.resets_in_hours}h</p>
          </div>
        )}

        {/* Voice Settings - only show for TTS tab */}
        {activeTab === 'tts' && (
          <div className="space-y-4">
            <div className="text-xs font-medium text-gray-500 uppercase">Voice Settings</div>

            <div>
              <label className="text-sm text-gray-600 mb-1 block">Speed: {rate > 0 ? `+${rate}` : rate}%</label>
              <input
                type="range"
                min="-50"
                max="100"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
            </div>

            <div>
              <label className="text-sm text-gray-600 mb-1 block">Pitch: {pitch > 0 ? `+${pitch}` : pitch}Hz</label>
              <input
                type="range"
                min="-50"
                max="50"
                value={pitch}
                onChange={(e) => setPitch(Number(e.target.value))}
                className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
            </div>

            <div>
              <label className="text-sm text-gray-600 mb-1 block">Volume: {volume > 0 ? `+${volume}` : volume}%</label>
              <input
                type="range"
                min="-50"
                max="50"
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
            </div>

            <button
              onClick={() => { setRate(0); setPitch(0); setVolume(0); }}
              className="text-xs text-indigo-600 hover:text-indigo-800"
            >
              Reset to defaults
            </button>
          </div>
        )}

        {/* Chat Settings - only show for Chat tab */}
        {activeTab === 'chat' && (
          <div className="space-y-4">
            <div className="text-xs font-medium text-gray-500 uppercase">Chat Settings</div>
            <div>
              <label className="text-sm text-gray-600 mb-2 block">Your Language</label>
              <select
                value={chatLang}
                onChange={(e) => setChatLang(e.target.value as Language)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="uk">Ukrainian</option>
                <option value="en">English</option>
              </select>
              <p className="text-xs text-gray-400 mt-2">
                Messages you send will be in this language.
              </p>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <main className="lg:ml-64 min-h-screen">
        <div className="max-w-5xl mx-auto py-8">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              {activeTab === 'tts'
                ? 'Free AI Voice Generator: Text to Lifelike Speech'
                : 'Live Chat: Real-Time Translation'}
            </h1>
            <p className="text-gray-600">
              {activeTab === 'tts'
                ? 'Instantly convert your text into natural-sounding speech using advanced AI. Create professional voiceovers for any project.'
                : 'Chat with someone who speaks a different language. Messages are translated in real-time.'}
            </p>
          </div>

          {/* Mobile Tab Switcher */}
          <div className="lg:hidden flex gap-2 mb-6">
            <button
              onClick={() => setActiveTab('tts')}
              className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
                activeTab === 'tts'
                  ? 'bg-indigo-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Text to Speech
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
                activeTab === 'chat'
                  ? 'bg-indigo-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Live Chat
            </button>
          </div>

          {/* Live Chat Tab */}
          {activeTab === 'chat' && (
            <div className="max-w-2xl mx-auto">
              {/* Mobile Language Selector */}
              <div className="lg:hidden mb-4 p-4 bg-white rounded-xl shadow-sm border border-gray-200">
                <label className="text-sm text-gray-600 mb-2 block">Your Language</label>
                <select
                  value={chatLang}
                  onChange={(e) => setChatLang(e.target.value as Language)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="uk">Ukrainian</option>
                  <option value="en">English</option>
                </select>
              </div>
              <LiveChat userLang={chatLang} />
            </div>
          )}

          {/* TTS Tab */}
          {activeTab === 'tts' && (
          <div className="grid lg:grid-cols-3 gap-4">
            {/* Left Column - Script & Voices */}
            <div className="lg:col-span-2 space-y-4">
              {/* Script Input */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                  <div className="flex items-center gap-2">
                    <svg className="w-5 h-5 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span className="font-medium text-gray-900">Script</span>
                    <span className="text-red-500">*</span>
                  </div>

                  {/* Language Selector */}
                  <div className="flex items-center gap-2">
                    <select
                      value={sourceLang}
                      onChange={(e) => setSourceLang(e.target.value as Language)}
                      className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="uk">Ukrainian</option>
                      <option value="en">English</option>
                    </select>
                    <button
                      onClick={swapLanguages}
                      className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                      title="Swap languages"
                    >
                      <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                      </svg>
                    </button>
                    <select
                      value={targetLang}
                      onChange={(e) => setTargetLang(e.target.value as Language)}
                      className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="en">English</option>
                      <option value="uk">Ukrainian</option>
                    </select>
                  </div>
                </div>

                <div className="p-4">
                  <p className="text-sm text-gray-500 mb-3">
                    Enter the text you want to convert to speech. Works with any content - scripts, articles, stories, or messages.
                  </p>
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Welcome to our podcast! Today we're exploring the fascinating world of artificial intelligence and how it's transforming the way we create content..."
                    className="w-full h-32 p-3 border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-gray-700"
                  />
                  <div className="flex justify-end gap-4 mt-2 text-sm text-gray-400">
                    <span>{text.length} / 5000</span>
                    <span>{wordCount} words</span>
                  </div>
                </div>
              </div>

              {/* Voice Selection */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
                  <svg className="w-5 h-5 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                  <span className="font-medium text-gray-900">Voice</span>
                </div>

                <div className="p-4">
                  <p className="text-sm text-gray-500 mb-4">
                    Choose from our collection of natural-sounding AI voices to find the perfect match for your content.
                  </p>

                  <div className="grid sm:grid-cols-2 gap-3">
                    {displayedVoices.map((voice) => (
                      <button
                        key={voice.id}
                        onClick={() => setSelectedVoice(voice.id)}
                        className={`relative p-4 rounded-xl border-2 text-left transition-all ${
                          selectedVoice === voice.id
                            ? 'border-indigo-500 bg-indigo-50'
                            : 'border-gray-200 hover:border-gray-300 bg-white'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <h3 className="font-semibold text-gray-900">{voice.name}</h3>
                            <div className="flex gap-2 mt-1">
                              <span className={`text-xs px-2 py-0.5 rounded-full ${
                                voice.gender === 'Female'
                                  ? 'bg-pink-100 text-pink-700'
                                  : 'bg-blue-100 text-blue-700'
                              }`}>
                                {voice.gender}
                              </span>
                              <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                                {targetLang === 'uk' ? 'Ukrainian' : 'English'}
                              </span>
                            </div>
                          </div>
                          {selectedVoice === voice.id && (
                            <svg className="w-5 h-5 text-indigo-500" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                          )}
                        </div>

                        <p className="text-sm text-gray-500 mb-3">
                          {voice.gender === 'Female'
                            ? 'A natural and expressive female voice, perfect for narration and presentations.'
                            : 'A clear and professional male voice, ideal for podcasts and audiobooks.'}
                        </p>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleVoicePreview(voice.id);
                          }}
                          disabled={previewingVoice === voice.id}
                          className="flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
                        >
                          {previewingVoice === voice.id ? (
                            <>
                              <svg className="w-4 h-4 animate-pulse" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                              </svg>
                              Playing...
                            </>
                          ) : (
                            <>
                              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                              </svg>
                              Preview
                            </>
                          )}
                        </button>
                      </button>
                    ))}

                    {/* View All Voices */}
                    {currentVoices.length > 3 && (
                      <button
                        onClick={() => setShowAllVoices(!showAllVoices)}
                        className="p-4 rounded-xl border-2 border-dashed border-gray-200 hover:border-gray-300 flex flex-col items-center justify-center gap-2 text-gray-500 hover:text-gray-700 transition-colors"
                      >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        <span className="text-sm font-medium">
                          {showAllVoices ? 'Show Less' : 'View All Voices'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-center gap-4 p-4 bg-white rounded-xl shadow-sm border border-gray-200">
                <button
                  onClick={handleQuickPreview}
                  disabled={!text.trim() || isLoading || previewingVoice === 'preview'}
                  className="flex items-center gap-2 px-6 py-3 border border-gray-200 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  </svg>
                  Quick Preview
                  <span className="text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-500">FREE</span>
                </button>

                <button
                  onClick={handleGenerateVoice}
                  disabled={!text.trim() || isLoading}
                  className="flex items-center gap-2 px-8 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-medium rounded-lg hover:from-indigo-600 hover:to-purple-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-500/25"
                >
                  {isLoading ? (
                    <>
                      <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Processing...
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                      Generate Voice
                    </>
                  )}
                </button>
              </div>

              {/* Error */}
              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                  {error}
                </div>
              )}
            </div>

            {/* Right Column - Generated Audio */}
            <div className="space-y-4">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden sticky top-4">
                <div className="px-4 py-3 border-b border-gray-100">
                  <h2 className="font-medium text-gray-900">Generated Audio</h2>
                </div>

                <div className="p-4">
                  {audioUrl ? (
                    <div className="space-y-4">
                      <div className="p-3 bg-indigo-50 rounded-lg">
                        <span className="text-xs font-medium text-indigo-600 bg-indigo-100 px-2 py-1 rounded">
                          Generated Audio
                        </span>
                      </div>

                      <audio
                        ref={audioRef}
                        src={audioUrl}
                        controls
                        autoPlay
                        className="w-full"
                      />

                      {translatedText && (
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <p className="text-xs font-medium text-gray-500 mb-1">Translation:</p>
                          <p className="text-sm text-gray-700">{translatedText}</p>
                        </div>
                      )}

                      <a
                        href={audioUrl}
                        download="translated_audio.mp3"
                        className="flex items-center justify-center gap-2 w-full py-2 border border-gray-200 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors text-sm"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        Download MP3
                      </a>
                    </div>
                  ) : (
                    <div className="text-center py-12 text-gray-400">
                      <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                      </svg>
                      <p className="text-sm">Your generated audio will appear here</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Mobile Voice Settings */}
              <div className="lg:hidden bg-white rounded-xl shadow-sm border border-gray-200 p-4">
                <h3 className="font-medium text-gray-900 mb-4">Voice Settings</h3>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm text-gray-600 mb-1 block">Speed: {rate}%</label>
                    <input
                      type="range"
                      min="-50"
                      max="100"
                      value={rate}
                      onChange={(e) => setRate(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-gray-600 mb-1 block">Pitch: {pitch}Hz</label>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      value={pitch}
                      onChange={(e) => setPitch(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-gray-600 mb-1 block">Volume: {volume}%</label>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      value={volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
