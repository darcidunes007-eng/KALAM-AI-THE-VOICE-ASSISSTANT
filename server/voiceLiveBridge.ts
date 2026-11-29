import type { Server as HttpServer, IncomingMessage } from 'node:http';
import {
  Behavior,
  FunctionResponseScheduling,
  InteractionStatus,
  Modality,
  ThinkingLevel,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';
import { WebSocketServer, type WebSocket } from 'ws';
import { getGeminiClient } from './geminiClient';
import { orchestrateCitizenVoiceTurn } from './agents/orchestrator';
import { SUPPORTED_LANGUAGE_SET } from './validation';

const MAX_AUDIO_CHUNK_BYTES = 128_000;

export function attachVoiceLiveBridge(httpServer: HttpServer): void {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req: IncomingMessage, socket, head) => {
    const reqUrl = req.url || '';
    if (!reqUrl.startsWith('/api/voice/live')) {
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', async (clientWs: WebSocket, req: IncomingMessage) => {
    const ai = getGeminiClient();
    if (!ai) {
      clientWs.send(
        JSON.stringify({
          type: 'error',
          code: 'MISSING_KEY',
          message: 'GEMINI_API_KEY is not configured on the server.',
        }),
      );
      clientWs.close(1011, 'AI credentials not configured');
      return;
    }

    const urlObj = new URL(req.url || '/api/voice/live', 'http://localhost');
    const rawLang = urlObj.searchParams.get('language') || 'English';
    const language = SUPPORTED_LANGUAGE_SET.has(rawLang) ? rawLang : 'English';
    const mode = urlObj.searchParams.get('mode') === 'transcribe' ? 'transcribe' : 'live';

    let closed = false;
    let liveSession: Awaited<ReturnType<typeof ai.live.connect>> | null = null;

    const sendSafe = (payload: Record<string, unknown>) => {
      if (closed || clientWs.readyState !== clientWs.OPEN) return;
      clientWs.send(JSON.stringify(payload));
    };

    try {
      if (mode === 'transcribe') {
        liveSession = await ai.live.connect({
          model: 'gemini-3.5-transcribe-live',
          config: {
            responseModalities: [Modality.TEXT],
            inputAudioTranscription: {
              languageCodes: [],
            },
          },
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.interimInputTranscription?.text) {
                sendSafe({ type: 'interimTranscript', text: content.interimInputTranscription.text });
              }
              if (content?.inputTranscription?.text) {
                sendSafe({ type: 'inputTranscript', text: content.inputTranscription.text });
              }
            },
            onerror: (err) => {
              sendSafe({
                type: 'error',
                code: 'LIVE_TRANSCRIBE_ERROR',
                message: err instanceof Error ? err.message : 'Live transcription connection error.',
              });
            },
            onclose: () => {
              sendSafe({ type: 'sessionClosed' });
            },
          },
        });
      } else {
        const researchDeclaration: FunctionDeclaration = {
          name: 'orchestrateCitizenAgents',
          description:
            'Consults KALAM AI specialist government, scholarship, civic grievance, and official portal verification agents for accurate Indian citizen guidance.',
          behavior: Behavior.NON_BLOCKING,
          parameters: {
            type: Type.OBJECT,
            properties: {
              query: {
                type: Type.STRING,
                description: 'The citizen question or follow-up details to research.',
              },
            },
            required: ['query'],
          },
        };

        liveSession = await ai.live.connect({
          model: 'gemini-3.8-live-extended-thinking',
          config: {
            responseModalities: [Modality.AUDIO],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
            },
            tools: [{ functionDeclarations: [researchDeclaration] }],
            systemInstruction: `You are KALAM AI, an intelligent, calm, multilingual citizen voice assistant for India.
Speak naturally and concisely in ${language}.
Use orchestrateCitizenAgents when the user asks about Indian government schemes, scholarships, certificates, civic complaints, or official portals so you return verified .gov.in/.nic.in links and accurate procedures.
Never ask for passwords, OTPs, PINs, or full Aadhaar numbers. Never claim an application or complaint was submitted automatically.`,
          },
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;

              if (content?.inputTranscription?.text) {
                sendSafe({ type: 'inputTranscript', text: content.inputTranscription.text });
              }
              if (content?.outputTranscription?.text) {
                sendSafe({ type: 'outputTranscript', text: content.outputTranscription.text });
              }

              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  sendSafe({ type: 'audio', audio: part.inlineData.data });
                }
              }

              if (content?.interrupted) {
                sendSafe({ type: 'interrupted' });
              }

              if (content?.interactionStatus === InteractionStatus.IN_PROGRESS) {
                sendSafe({ type: 'status', state: 'PROCESSING' });
              } else if (content?.interactionStatus === InteractionStatus.IDLE) {
                sendSafe({ type: 'turnIdle' });
              }

              for (const call of message.toolCall?.functionCalls ?? []) {
                if (call.name === 'orchestrateCitizenAgents') {
                  const args = (call.args || {}) as { query?: string };
                  const queryText = typeof args.query === 'string' ? args.query.trim() : '';
                  if (!queryText) continue;

                  sendSafe({
                    type: 'status',
                    state: 'RESEARCHING',
                    message: 'Finding the right information...',
                  });

                  void orchestrateCitizenVoiceTurn(
                    {
                      message: queryText,
                      language,
                      enableSearch: true,
                      history: [],
                    },
                    (progress) => sendSafe(progress as unknown as Record<string, unknown>),
                  )
                    .then((res) => {
                      sendSafe({
                        type: 'orchestrationMeta',
                        sources: res.sources,
                        executedAgents: res.executedAgents,
                        markdownText: res.text,
                      });
                      liveSession?.sendToolResponse({
                        functionResponses: [
                          {
                            id: call.id,
                            name: call.name,
                            response: {
                              spokenGuidance: res.spokenSummary,
                              officialLinksCount: res.sources.length,
                              officialDomains: res.sources.map((s) => s.url).slice(0, 5),
                            },
                            scheduling: FunctionResponseScheduling.WHEN_IDLE,
                          },
                        ],
                      });
                    })
                    .catch((err) => {
                      liveSession?.sendToolResponse({
                        functionResponses: [
                          {
                            id: call.id,
                            name: call.name,
                            response: {
                              error: err instanceof Error ? err.message : 'Research failed temporarily.',
                            },
                            scheduling: FunctionResponseScheduling.WHEN_IDLE,
                          },
                        ],
                      });
                    });
                }
              }
            },
            onerror: (err) => {
              sendSafe({
                type: 'error',
                code: 'LIVE_SESSION_ERROR',
                message: err instanceof Error ? err.message : 'Gemini Live session encountered an error.',
              });
            },
            onclose: () => {
              sendSafe({ type: 'sessionClosed' });
            },
          },
        });
      }

      sendSafe({ type: 'ready', mode, language });
    } catch (err) {
      sendSafe({
        type: 'error',
        code: 'LIVE_CONNECT_FAILED',
        message: err instanceof Error ? err.message : 'Could not establish real-time Gemini Live voice connection.',
      });
      clientWs.close(1011, 'Live session unavailable');
      return;
    }

    clientWs.on('message', (raw) => {
      if (closed || !liveSession) return;
      try {
        const parsed = JSON.parse(raw.toString()) as { audio?: string; text?: string };
        if (typeof parsed.audio === 'string' && parsed.audio.length > 0 && parsed.audio.length <= MAX_AUDIO_CHUNK_BYTES) {
          liveSession.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (typeof parsed.text === 'string' && parsed.text.trim()) {
          liveSession.sendRealtimeInput({
            text: parsed.text.trim().slice(0, 2000),
          });
        }
      } catch {
        // Ignore malformed WS message frame
      }
    });

    clientWs.on('close', () => {
      closed = true;
      try {
        liveSession?.close();
      } catch {
        // ignore close error
      }
      liveSession = null;
    });
  });
}
