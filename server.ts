import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { attachOptionalAuth } from './server/authMiddleware.ts';
import {
  GeminiServiceError,
  generateCitizenGuidance,
  searchOfficialServices,
  synthesizeCitizenSpeech,
  transcribeCitizenAudio,
} from './server/geminiClient.ts';
import {
  SlidingWindowRateLimiter,
  validateChatPayload,
  validateServiceSearchPayload,
  validateTranscribePayload,
  validateTtsPayload,
} from './server/validation.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Rate limiters: higher limit for authenticated users, tighter for guest IP sessions
const authLimiter = new SlidingWindowRateLimiter(45, 60_000);
const guestLimiter = new SlidingWindowRateLimiter(20, 60_000);

function getClientKey(req: Request): { key: string; isGuest: boolean } {
  if (req.authUser?.uid) {
    return { key: `uid:${req.authUser.uid}`, isGuest: false };
  }
  const forwarded = req.headers['x-forwarded-for'];
  const ip = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : req.ip || 'unknown';
  return { key: `ip:${ip}`, isGuest: true };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasGeminiKey = Boolean(
      process.env.GEMINI_API_KEY &&
      process.env.GEMINI_API_KEY.trim() !== '' &&
      process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
    );
    res.json({
      ok: true,
      geminiConfigured: hasGeminiKey,
    });
  });

  app.post('/api/assistant/chat', attachOptionalAuth, async (req: Request, res: Response) => {
    const client = getClientKey(req);
    const rate = (client.isGuest ? guestLimiter : authLimiter).check(client.key);
    if (!rate.allowed) {
      res.status(429).json({
        error: 'Too many requests in a short time. Please wait a few seconds and try again.',
        retryAfterMs: rate.retryAfterMs,
      });
      return;
    }

    const validation = validateChatPayload(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    try {
      const result = await generateCitizenGuidance(validation.data);
      res.json({
        text: result.text,
        sources: result.sources,
        searchUsed: result.searchUsed,
        language: validation.data.language,
      });
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      res.status(500).json({ error: 'Unable to complete your request right now.' });
    }
  });

  app.post('/api/assistant/tts', attachOptionalAuth, async (req: Request, res: Response) => {
    const client = getClientKey(req);
    const rate = (client.isGuest ? guestLimiter : authLimiter).check(client.key);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Voice playback rate limit reached briefly. Please retry.' });
      return;
    }

    const validation = validateTtsPayload(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    try {
      const result = await synthesizeCitizenSpeech({
        text: validation.text,
        language: validation.language,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      res.status(500).json({ error: 'Voice synthesis failed.' });
    }
  });

  app.post('/api/assistant/transcribe', attachOptionalAuth, async (req: Request, res: Response) => {
    const client = getClientKey(req);
    const rate = (client.isGuest ? guestLimiter : authLimiter).check(client.key);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many transcription requests. Please wait a moment.' });
      return;
    }

    const validation = validateTranscribePayload(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    try {
      const result = await transcribeCitizenAudio({
        mimeType: validation.mimeType,
        dataBase64: validation.dataBase64,
        language: validation.language,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      res.status(500).json({ error: 'Audio transcription failed.' });
    }
  });

  app.post('/api/services/search', attachOptionalAuth, async (req: Request, res: Response) => {
    const client = getClientKey(req);
    const rate = (client.isGuest ? guestLimiter : authLimiter).check(client.key);
    if (!rate.allowed) {
      res.status(429).json({ error: 'Too many search requests. Please wait a moment.' });
      return;
    }

    const validation = validateServiceSearchPayload(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    try {
      const result = await searchOfficialServices({
        query: validation.query,
        category: validation.category,
        state: validation.state,
        language: validation.language,
      });
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      res.status(500).json({ error: 'Service search failed.' });
    }
  });

  // Ensure unknown /api/* routes return JSON 404 rather than HTML fallback
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KALAM AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KALAM AI server:', err);
  process.exit(1);
});
