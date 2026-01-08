import { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../api';

type Language = 'uk' | 'en';

interface VoiceChatProps {
  userLang: Language;
}

interface ChatMessage {
  id: string;
  sender: 'me' | 'partner';
  originalText: string;
  translatedText: string;
  audioUrl?: string;
  timestamp: Date;
}

// Check if browser supports Speech Recognition
const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

export function VoiceChat({ userLang }: VoiceChatProps) {
  const [roomId, setRoomId] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [partnerConnected, setPartnerConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentTranscript, setCurrentTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [autoPlay, setAutoPlay] = useState(true);

  const wsRef = useRef<WebSocket | null>(null);
  const recognitionRef = useRef<any>(null);
  const audioQueueRef = useRef<string[]>([]);
  const isPlayingRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initialize Speech Recognition
  useEffect(() => {
    if (!SpeechRecognition) {
      setError('Your browser does not support speech recognition. Please use Chrome or Edge.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = userLang === 'uk' ? 'uk-UA' : 'en-US';

    recognition.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((result: any) => result[0].transcript)
        .join('');
      setCurrentTranscript(transcript);

      // Check if this is a final result
      if (event.results[event.results.length - 1].isFinal) {
        handleSendVoiceMessage(transcript);
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      if (event.error === 'no-speech') {
        setError('No speech detected. Try again.');
      } else if (event.error === 'not-allowed') {
        setError('Microphone access denied. Please allow microphone access.');
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [userLang]);

  // Update recognition language when userLang changes
  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = userLang === 'uk' ? 'uk-UA' : 'en-US';
    }
  }, [userLang]);

  // Play audio queue
  const playNextAudio = useCallback(() => {
    if (audioQueueRef.current.length === 0 || !autoPlay) {
      isPlayingRef.current = false;
      return;
    }

    isPlayingRef.current = true;
    const audioUrl = audioQueueRef.current.shift()!;
    const audio = new Audio(audioUrl);

    audio.onended = () => {
      playNextAudio();
    };

    audio.onerror = () => {
      console.error('Audio playback error');
      playNextAudio();
    };

    audio.play().catch(() => {
      playNextAudio();
    });
  }, [autoPlay]);

  const queueAudio = useCallback((audioUrl: string) => {
    audioQueueRef.current.push(audioUrl);
    if (!isPlayingRef.current && autoPlay) {
      playNextAudio();
    }
  }, [autoPlay, playNextAudio]);

  // Handle sending voice message
  const handleSendVoiceMessage = useCallback(async (text: string) => {
    if (!text.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setCurrentTranscript('');
      return;
    }

    setIsProcessing(true);
    setCurrentTranscript('');

    try {
      wsRef.current.send(JSON.stringify({
        type: 'voice_message',
        text: text.trim(),
        lang: userLang,
      }));
    } catch (err) {
      console.error('Failed to send message:', err);
      setError('Failed to send message');
    }

    setIsProcessing(false);
  }, [userLang]);

  // Connect to room
  const connectToRoom = useCallback(() => {
    if (!roomId.trim()) {
      setError('Please enter a room ID');
      return;
    }

    setIsConnecting(true);
    setError(null);

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/api/chat/voice/${roomId}/${userLang}`;

    console.log('Connecting to Voice WebSocket:', wsUrl);

    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      setIsConnected(true);
      setIsConnecting(false);
      setMessages([]);
    };

    ws.onmessage = async (event) => {
      const data = JSON.parse(event.data);

      if (data.type === 'voice_message') {
        const newMessage: ChatMessage = {
          id: `${Date.now()}-${Math.random()}`,
          sender: data.sender === userLang ? 'me' : 'partner',
          originalText: data.original_text,
          translatedText: data.translated_text,
          audioUrl: data.audio_url,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, newMessage]);

        // Auto-play partner's messages
        if (data.sender !== userLang && data.audio_url) {
          queueAudio(data.audio_url);
        }
      } else if (data.type === 'user_joined') {
        setPartnerConnected(true);
      } else if (data.type === 'user_left') {
        setPartnerConnected(false);
      }
    };

    ws.onclose = (event) => {
      setIsConnected(false);
      setIsConnecting(false);
      setPartnerConnected(false);
      setIsListening(false);

      if (event.code === 4001) {
        setError(`This language (${userLang === 'uk' ? 'Ukrainian' : 'English'}) is already taken in this room.`);
      }
    };

    ws.onerror = () => {
      setError('Connection error. Make sure the backend is running.');
      setIsConnecting(false);
    };

    wsRef.current = ws;
  }, [roomId, userLang, queueAudio]);

  const disconnect = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.abort();
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
    setPartnerConnected(false);
    setIsListening(false);
  }, []);

  const toggleListening = useCallback(() => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setCurrentTranscript('');
      setError(null);
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (err) {
        console.error('Failed to start recognition:', err);
      }
    }
  }, [isListening]);

  const generateRoomId = () => {
    const id = Math.random().toString(36).substring(2, 8).toUpperCase();
    setRoomId(id);
  };

  const playMessageAudio = (audioUrl: string) => {
    const audio = new Audio(audioUrl);
    audio.play();
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  if (!SpeechRecognition) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
        <svg className="w-16 h-16 mx-auto text-red-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">Browser Not Supported</h3>
        <p className="text-gray-500">
          Your browser does not support speech recognition. Please use Google Chrome or Microsoft Edge.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden h-[600px] flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
          </svg>
          <span className="font-medium text-gray-900">Voice Chat</span>
          {isConnected && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">
              {userLang === 'uk' ? 'Ukrainian' : 'English'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isConnected && (
            <>
              <label className="flex items-center gap-1 text-xs text-gray-500">
                <input
                  type="checkbox"
                  checked={autoPlay}
                  onChange={(e) => setAutoPlay(e.target.checked)}
                  className="rounded"
                />
                Auto-play
              </label>
              <button
                onClick={disconnect}
                className="text-sm text-red-600 hover:text-red-800"
              >
                Disconnect
              </button>
            </>
          )}
        </div>
      </div>

      {!isConnected ? (
        /* Join Room Panel */
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-sm w-full space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 bg-indigo-100 rounded-full flex items-center justify-center">
                <svg className="w-8 h-8 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Voice Chat Room</h3>
              <p className="text-sm text-gray-500">
                Speak in {userLang === 'uk' ? 'Ukrainian' : 'English'} and your partner will hear the translation in their language.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Room ID</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                    placeholder="Enter room ID"
                    className="flex-1 px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 uppercase"
                    maxLength={10}
                  />
                  <button
                    onClick={generateRoomId}
                    className="px-3 py-2 border border-gray-200 rounded-lg hover:bg-gray-50"
                    title="Generate random ID"
                  >
                    <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <button
                onClick={connectToRoom}
                disabled={isConnecting || !roomId.trim()}
                className="w-full py-3 bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-medium rounded-lg hover:from-indigo-600 hover:to-purple-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {isConnecting ? 'Connecting...' : 'Join Voice Room'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Partner Status */}
          <div className={`px-4 py-2 text-sm ${partnerConnected ? 'bg-green-50 text-green-700' : 'bg-yellow-50 text-yellow-700'}`}>
            {partnerConnected ? (
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500"></span>
                Partner ({userLang === 'uk' ? 'English' : 'Ukrainian'} speaker) connected
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse"></span>
                Waiting for partner...
                <span className="ml-auto font-medium">Room: {roomId}</span>
              </span>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center text-gray-400 py-8">
                <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
                <p className="text-sm">Press the microphone button to start speaking</p>
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'me' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                    msg.sender === 'me'
                      ? 'bg-indigo-500 text-white'
                      : 'bg-gray-100 text-gray-900'
                  }`}
                >
                  <p className="text-sm font-medium">{msg.originalText}</p>

                  {msg.sender === 'partner' && msg.translatedText && (
                    <p className={`text-xs mt-1 pt-1 border-t ${
                      msg.sender === 'me' ? 'border-indigo-400 text-indigo-200' : 'border-gray-200 text-gray-500'
                    }`}>
                      {msg.translatedText}
                    </p>
                  )}

                  <div className="flex items-center justify-between mt-2">
                    <span className={`text-xs ${msg.sender === 'me' ? 'text-indigo-200' : 'text-gray-400'}`}>
                      {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {msg.audioUrl && (
                      <button
                        onClick={() => playMessageAudio(msg.audioUrl!)}
                        className={`p-1 rounded-full ${
                          msg.sender === 'me' ? 'hover:bg-indigo-400' : 'hover:bg-gray-200'
                        }`}
                      >
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Current transcript */}
          {currentTranscript && (
            <div className="px-4 py-2 bg-indigo-50 border-t border-indigo-100">
              <p className="text-sm text-indigo-700">
                <span className="font-medium">Hearing:</span> {currentTranscript}
              </p>
            </div>
          )}

          {/* Voice Input Controls */}
          <div className="p-4 border-t border-gray-100">
            {error && (
              <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex items-center justify-center gap-4">
              <button
                onClick={toggleListening}
                disabled={!partnerConnected || isProcessing}
                className={`relative w-16 h-16 rounded-full transition-all ${
                  isListening
                    ? 'bg-red-500 hover:bg-red-600 animate-pulse'
                    : 'bg-indigo-500 hover:bg-indigo-600'
                } text-white disabled:opacity-50 disabled:cursor-not-allowed shadow-lg`}
              >
                {isProcessing ? (
                  <svg className="w-8 h-8 mx-auto animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                ) : (
                  <svg className="w-8 h-8 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                )}
                {isListening && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-400 rounded-full animate-ping" />
                )}
              </button>
            </div>

            <p className="text-center text-sm text-gray-500 mt-3">
              {isListening
                ? 'Listening... Speak now'
                : partnerConnected
                ? 'Tap to speak'
                : 'Waiting for partner to join...'}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
