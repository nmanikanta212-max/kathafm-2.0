import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function requireAi(res: Response): GoogleGenAI | null {
  if (!ai) {
    res.status(503).json({
      error:
        'AI features require GEMINI_API_KEY to be configured in Settings > Secrets.',
    });
    return null;
  }
  return ai;
}

function getGeminiErrorMessage(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : 'Unexpected server error';
  if (/API_KEY_INVALID|PERMISSION_DENIED|403/i.test(msg)) {
    return {
      status: 403,
      message: 'Please check your API key in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return {
      status: 429,
      message: 'Quota exceeded. Please check your key in Settings > Secrets or retry shortly.',
    };
  }
  return { status: 500, message: msg };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'KathaFM',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Spoiler-safe AI Recap endpoint
  app.post('/api/recap', async (req: Request, res: Response) => {
    const client = requireAi(res);
    if (!client) return;

    const { showTitle, episodeNumber, episodeTitle, language, scriptLines } = req.body ?? {};
    if (!showTitle || !Array.isArray(scriptLines)) {
      res.status(400).json({ error: 'Missing showTitle or scriptLines.' });
      return;
    }

    const transcript = scriptLines
      .slice(0, 24)
      .map((l: { speaker?: string; text?: string }) => `${l.speaker ?? 'Narrator'}: ${l.text ?? ''}`)
      .join('\n');

    const langHint =
      language === 'te'
        ? 'Respond in crisp, natural Telugu mixed with light familiar terms only where helpful.'
        : 'Respond in crisp, vivid English.';

    try {
      const interaction = await client.interactions.create({
        model: 'gemini-helium',
        system_instruction: `You are KathaFM's spoiler-safe recap editor. Summarize ONLY what happened up to Episode ${Number(episodeNumber) || 1}. Never invent or spoil future episodes. Keep it to 3 tight punchy sentences plus one open cliffhanger question. ${langHint}`,
        input: `Show: ${String(showTitle)}\nEpisode ${Number(episodeNumber) || 1}: ${String(episodeTitle ?? '')}\n\nTranscript:\n${transcript}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const recap = interaction.output_text?.trim();
      if (!recap) {
        res.status(502).json({ error: 'No recap returned by the model.' });
        return;
      }
      res.json({ recap });
    } catch (err) {
      const mapped = getGeminiErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Characterbot in-character conversation endpoint
  app.post('/api/character-chat', async (req: Request, res: Response) => {
    const client = requireAi(res);
    if (!client) return;

    const { showTitle, characterName, characterRole, language, episodeContext, history, message } =
      req.body ?? {};

    if (!characterName || !message || typeof message !== 'string') {
      res.status(400).json({ error: 'Missing characterName or message.' });
      return;
    }

    const langHint =
      language === 'te'
        ? 'Reply in expressive natural Telugu matching the dramatic tone of the series.'
        : 'Reply in expressive, dramatic English.';

    const prior = Array.isArray(history)
      ? history
          .slice(-8)
          .map((h: { role?: string; text?: string }) =>
            `${h.role === 'user' ? 'Listener' : characterName}: ${String(h.text ?? '').slice(0, 500)}`
          )
          .join('\n')
      : '';

    try {
      const interaction = await client.interactions.create({
        model: 'gemini-helium',
        system_instruction: `You are ${String(characterName)}, ${String(characterRole ?? 'lead character')} from the audio drama "${String(showTitle ?? 'KathaFM Series')}". Stay strictly in character, keep answers to 2–4 evocative sentences, avoid spoilers beyond the current episode context, and end with a line that draws the listener deeper into the mystery. ${langHint}`,
        input: `Episode context: ${String(episodeContext ?? '').slice(0, 800)}\n\n${prior ? `Recent chat:\n${prior}\n\n` : ''}Listener asks: ${message.slice(0, 600)}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'No reply returned by the model.' });
        return;
      }
      res.json({ reply });
    } catch (err) {
      const mapped = getGeminiErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Creator Studio script generator endpoint
  app.post('/api/studio/generate', async (req: Request, res: Response) => {
    const client = requireAi(res);
    if (!client) return;

    const { title, genre, language, premise, cliffhanger } = req.body ?? {};
    if (!title || !premise) {
      res.status(400).json({ error: 'Please provide both a series title and episode premise.' });
      return;
    }

    const langHint =
      language === 'te'
        ? 'Write dialogue text in natural spoken Telugu script (with clear dramatic phrasing).'
        : 'Write dialogue text in sharp, cinematic English suitable for voice acting.';

    try {
      const interaction = await client.interactions.create({
        model: 'gemini-helium',
        system_instruction: `You are KathaFM's audio drama showrunner. Generate a tight 7-line serialized episode script that builds tension into a sharp cliffhanger. ${langHint} Use speaker names like Narrator plus 2 characters, and choose sfx from: none, door, thunder, heartbeat, chime, levelup, rain.`,
        input: `Series: ${String(title)}\nGenre: ${String(genre ?? 'Thriller')}\nPremise: ${String(premise).slice(0, 800)}\nDesired cliffhanger: ${String(cliffhanger ?? 'A shocking reveal right before midnight').slice(0, 300)}`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              episodeTitle: { type: 'string' },
              hookLine: { type: 'string' },
              lines: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    speaker: { type: 'string' },
                    voiceProfile: { type: 'string' },
                    sfx: { type: 'string' },
                    text: { type: 'string' },
                  },
                  required: ['speaker', 'voiceProfile', 'sfx', 'text'],
                },
              },
            },
            required: ['episodeTitle', 'hookLine', 'lines'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'No script returned by the model.' });
        return;
      }
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err) {
      const mapped = getGeminiErrorMessage(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KathaFM server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
