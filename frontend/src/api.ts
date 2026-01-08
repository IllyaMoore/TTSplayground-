import axios from 'axios';

const API_BASE = '/api';

export interface VoiceSettings {
  voice?: string;
  rate: number;
  pitch: number;
  volume: number;
}

export interface VoiceInfo {
  id: string;
  name: string;
  gender: string;
}

export interface VoicesResponse {
  voices: Record<string, VoiceInfo[]>;
  defaults: Record<string, string>;
}

export interface TranslateResponse {
  original_text: string;
  translated_text: string;
  source_lang: string;
  target_lang: string;
}

export interface TranslateAndSpeakResponse extends TranslateResponse {
  audio_url: string;
  voice: string;
  settings: VoiceSettings;
}

export interface TTSResponse {
  audio_url: string;
  text: string;
  lang: string;
  voice: string;
  settings: VoiceSettings;
}

export interface UsageResponse {
  translations_used: number;
  translations_limit: number;
  tts_used: number;
  tts_limit: number;
  resets_in_hours: number;
}

export type Language = 'uk' | 'en';

export const api = {
  async translate(
    text: string,
    sourceLang: Language,
    targetLang: Language
  ): Promise<TranslateResponse> {
    const response = await axios.post(`${API_BASE}/translate/`, {
      text,
      source_lang: sourceLang,
      target_lang: targetLang,
    });
    return response.data;
  },

  async translateAndSpeak(
    text: string,
    sourceLang: Language,
    targetLang: Language,
    voiceSettings?: VoiceSettings
  ): Promise<TranslateAndSpeakResponse> {
    const response = await axios.post(`${API_BASE}/translate/speak`, {
      text,
      source_lang: sourceLang,
      target_lang: targetLang,
      voice: voiceSettings?.voice,
      rate: voiceSettings?.rate ?? 0,
      pitch: voiceSettings?.pitch ?? 0,
      volume: voiceSettings?.volume ?? 0,
    });
    return response.data;
  },

  async textToSpeech(
    text: string,
    lang: Language,
    voiceSettings?: VoiceSettings
  ): Promise<TTSResponse> {
    const response = await axios.post(`${API_BASE}/tts`, {
      text,
      lang,
      voice: voiceSettings?.voice,
      rate: voiceSettings?.rate ?? 0,
      pitch: voiceSettings?.pitch ?? 0,
      volume: voiceSettings?.volume ?? 0,
    });
    return response.data;
  },

  async getVoices(): Promise<VoicesResponse> {
    const response = await axios.get(`${API_BASE}/voices`);
    return response.data;
  },

  async getUsage(): Promise<UsageResponse> {
    const response = await axios.get(`${API_BASE}/usage/`);
    return response.data;
  },

  getAudioUrl(path: string): string {
    return path.startsWith('/') ? path : `/${path}`;
  },
};
