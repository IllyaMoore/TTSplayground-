import { useState, useEffect, useRef, useCallback } from 'react';

type Language = 'uk' | 'en';

interface ChatMessage {
  id: string;
  sender: Language;
  original: string;
  translated: string | null;
  timestamp: Date;
}

interface LiveChatProps {
  userLang: Language;
}

export function LiveChat({ userLang }: LiveChatProps) {
  const [roomId, setRoomId] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [partnerConnected, setPartnerConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const connectToRoom = useCallback(() => {
    if (!roomId.trim()) {
      setError('Please enter a room ID');
      return;
    }

    setIsConnecting(true);
    setError(null);

    // Use the same host as the page, proxy will forward to backend
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/api/chat/ws/${roomId}/${userLang}`;

    console.log('Connecting to WebSocket:', wsUrl);

    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      setIsConnected(true);
      setIsConnecting(false);
      setMessages([]);
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.type === 'message') {
        const newMessage: ChatMessage = {
          id: `${Date.now()}-${Math.random()}`,
          sender: data.sender,
          original: data.original,
          translated: data.translated,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, newMessage]);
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

      if (event.code === 4001) {
        setError(`This language (${userLang === 'uk' ? 'Ukrainian' : 'English'}) is already taken in this room. Try a different room or language.`);
      }
    };

    ws.onerror = (event) => {
      console.error('WebSocket error:', event);
      setError('Connection error. Please make sure the backend server is running.');
      setIsConnecting(false);
    };

    wsRef.current = ws;
  }, [roomId, userLang]);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
    setPartnerConnected(false);
  }, []);

  const sendMessage = useCallback(() => {
    if (!inputText.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }

    wsRef.current.send(
      JSON.stringify({
        type: 'message',
        content: inputText.trim(),
      })
    );

    setInputText('');
  }, [inputText]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const generateRoomId = () => {
    const id = Math.random().toString(36).substring(2, 8).toUpperCase();
    setRoomId(id);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden h-[600px] flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <span className="font-medium text-gray-900">Live Chat</span>
          {isConnected && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">
              Connected as {userLang === 'uk' ? 'Ukrainian' : 'English'}
            </span>
          )}
        </div>
        {isConnected && (
          <button
            onClick={disconnect}
            className="text-sm text-red-600 hover:text-red-800"
          >
            Disconnect
          </button>
        )}
      </div>

      {!isConnected ? (
        /* Join Room Panel */
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-sm w-full space-y-6">
            <div className="text-center">
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Join a Chat Room</h3>
              <p className="text-sm text-gray-500">
                Share the room ID with someone who speaks {userLang === 'uk' ? 'English' : 'Ukrainian'} to start a translated conversation.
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
                    className="px-3 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-sm"
                    title="Generate random ID"
                  >
                    <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="bg-indigo-50 rounded-lg p-3">
                <p className="text-sm text-indigo-700">
                  You will join as: <strong>{userLang === 'uk' ? 'Ukrainian' : 'English'} speaker</strong>
                </p>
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
                {isConnecting ? 'Connecting...' : 'Join Room'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Chat Interface */
        <>
          {/* Partner Status */}
          <div className={`px-4 py-2 text-sm ${partnerConnected ? 'bg-green-50 text-green-700' : 'bg-yellow-50 text-yellow-700'}`}>
            {partnerConnected ? (
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500"></span>
                Partner ({userLang === 'uk' ? 'English' : 'Ukrainian'} speaker) is connected
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse"></span>
                Waiting for {userLang === 'uk' ? 'English' : 'Ukrainian'} speaker to join...
                <span className="ml-auto font-medium">Room: {roomId}</span>
              </span>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center text-gray-400 py-8">
                <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <p className="text-sm">No messages yet. Start the conversation!</p>
              </div>
            )}

            {messages.map((msg) => {
              const isOwnMessage = msg.sender === userLang;
              return (
                <div
                  key={msg.id}
                  className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-2 ${
                      isOwnMessage
                        ? 'bg-indigo-500 text-white'
                        : 'bg-gray-100 text-gray-900'
                    }`}
                  >
                    {/* Show original for own messages, translated for partner's */}
                    <p className="text-sm">{msg.original}</p>

                    {/* Show translation for partner's messages */}
                    {!isOwnMessage && msg.translated && (
                      <p className="text-xs mt-1 pt-1 border-t border-gray-200 text-gray-500">
                        Translation: {msg.translated}
                      </p>
                    )}

                    <p className={`text-xs mt-1 ${isOwnMessage ? 'text-indigo-200' : 'text-gray-400'}`}>
                      {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-4 border-t border-gray-100">
            <div className="flex gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={`Type in ${userLang === 'uk' ? 'Ukrainian' : 'English'}...`}
                className="flex-1 px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                onClick={sendMessage}
                disabled={!inputText.trim() || !partnerConnected}
                className="px-4 py-2 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
            {!partnerConnected && (
              <p className="text-xs text-gray-400 mt-2">
                Waiting for partner to send messages...
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
