import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// Middleware for parsing JSON with increased payload size for images (up to 20MB)
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Initialize GoogleGenAI SDK
const apiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    hasApiKey: !!apiKey,
    offlineReady: true,
    serverTime: new Date().toISOString(),
  });
});

// 1. AI Error Fixer
app.post('/api/ai/fix-errors', async (req, res) => {
  try {
    const { latex, errors, selection } = req.body;
    if (!latex && !errors) {
      return res.status(400).json({ error: 'LaTeX code or errors required.' });
    }

    if (!apiKey) {
      return res.status(503).json({
        error: 'API key not configured. Offline heuristic fixer will be used.',
        offlineFallback: true,
      });
    }

    const prompt = `You are a world-class LaTeX debugging expert.
Analyze the following LaTeX document and compilation/syntax errors.
Identify exact syntax issues (unclosed environments, missing braces, bad table columns, unescaped characters like %, &, _, #, undefined commands).

Compile / Syntax Diagnostics:
${JSON.stringify(errors || [], null, 2)}

${selection ? `User Selected Snippet to fix:\n"""\n${selection}\n"""\n` : ''}

LaTeX Document:
\`\`\`latex
${latex.slice(0, 15000)}
\`\`\`

Respond in strict JSON with format:
{
  "summary": "Brief 1-2 sentence explanation of the bug and fix",
  "fixedLatex": "Complete corrected LaTeX code (or corrected selection)",
  "changes": [
    {
      "description": "What was fixed",
      "lineHint": 12
    }
  ]
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json(parsed);
  } catch (err: any) {
    console.error('Error in /api/ai/fix-errors:', err);
    res.status(500).json({ error: err.message || 'Failed to fix errors' });
  }
});

// 2. AI LaTeX Generator (Formula, Table, TikZ, Section, Full Document)
app.post('/api/ai/generate', async (req, res) => {
  try {
    const { prompt, type, currentLatex } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required.' });
    }

    if (!apiKey) {
      return res.status(503).json({
        error: 'API key not configured. Using offline generator.',
        offlineFallback: true,
      });
    }

    const systemInstructions: Record<string, string> = {
      formula: 'You are a LaTeX mathematical typesetting engine. Generate standard LaTeX math equations (align, equation, or inline math). Return clean, elegant LaTeX code.',
      table: 'You are a LaTeX table generator. Generate publication-ready booktabs tables (toprule, midrule, bottomrule, clean alignment, caption, and label).',
      tikz: 'You are a TikZ diagram creator. Generate self-contained TikZ picture environments with crisp geometry, modern color schemes, and clean annotations.',
      bibtex: 'You are a BibTeX citation generator. Generate clean BibTeX entries with author, title, journal/booktitle, year, volume, pages, doi.',
      general: 'You are an academic LaTeX assistant. Generate high-quality LaTeX snippets according to academic best practices.',
    };

    const sysInstruction = systemInstructions[type] || systemInstructions.general;

    const fullPrompt = `${sysInstruction}

User Request: "${prompt}"

${currentLatex ? `Context of surrounding document:\n\`\`\`latex\n${currentLatex.slice(0, 3000)}\n\`\`\`` : ''}

Respond in JSON format:
{
  "latex": "Generated LaTeX snippet or code",
  "explanation": "Short helpful note on packages required or how to use it"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: fullPrompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json(parsed);
  } catch (err: any) {
    console.error('Error in /api/ai/generate:', err);
    res.status(500).json({ error: err.message || 'Generation failed' });
  }
});

// 3. AI Academic Polish & Proofreading
app.post('/api/ai/polish', async (req, res) => {
  try {
    const { text, mode } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'Text is required.' });
    }

    if (!apiKey) {
      return res.status(503).json({ error: 'API key not configured' });
    }

    const modePrompts: Record<string, string> = {
      academic: 'Refine the academic tone, eliminate informal language, and improve scholarly rigor while preserving LaTeX commands and citations.',
      concise: 'Make this text significantly more concise, removing fluff and redundancy while keeping all key findings and LaTeX commands intact.',
      grammar: 'Fix all grammar, punctuation, and typographical mistakes while preserving LaTeX syntax.',
      expand: 'Elaborate on the scientific methodology or discussion with academic depth and clear argumentation, keeping LaTeX tags.',
    };

    const instruction = modePrompts[mode] || modePrompts.academic;

    const prompt = `You are a Senior Editor at IEEE / Nature.
${instruction}

Original LaTeX snippet:
"""
${text}
"""

Respond in JSON format:
{
  "improved": "The polished LaTeX text",
  "diffSummary": "Brief bullet points of improvements made"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json(parsed);
  } catch (err: any) {
    console.error('Error in /api/ai/polish:', err);
    res.status(500).json({ error: err.message || 'Polish failed' });
  }
});

// 4. Image / Handwritten Notes to LaTeX
app.post('/api/ai/image-to-latex', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/png', prompt = 'Convert this handwritten math or printed formula/table into standard LaTeX code.' } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'Image data is required.' });
    }

    if (!apiKey) {
      return res.status(503).json({ error: 'API key not configured' });
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');

    const imagePart = {
      inlineData: {
        mimeType,
        data: cleanBase64,
      },
    };

    const textPart = {
      text: `${prompt}\nRespond in JSON format:\n{\n  "latex": "Extracted LaTeX code (e.g. \\begin{equation} ... \\end{equation})",\n  "description": "Brief explanation of the extracted equation or table"\n}`,
    };

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: { parts: [imagePart, textPart] },
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json(parsed);
  } catch (err: any) {
    console.error('Error in /api/ai/image-to-latex:', err);
    res.status(500).json({ error: err.message || 'Image conversion failed' });
  }
});

// 5. Interactive Assistant Chat
app.post('/api/ai/chat', async (req, res) => {
  try {
    const { messages, documentContext, selection } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages array required.' });
    }

    if (!apiKey) {
      return res.status(503).json({ error: 'API key not configured' });
    }

    const systemInstruction = `You are TeXPad AI, an intelligent, helpful LaTeX co-pilot designed for researchers, students, and engineers.
You assist with LaTeX authoring, formatting, equations, TikZ figures, bibliographies, and structure.
When suggesting LaTeX code changes, surround them in \`\`\`latex ... \`\`\` codeblocks with clear instructions on where to place them.
Current Document context:
${documentContext ? `\`\`\`latex\n${documentContext.slice(0, 8000)}\n\`\`\`` : 'No document loaded yet.'}

${selection ? `User Selected Code:\n\`\`\`latex\n${selection}\n\`\`\`` : ''}`;

    const formattedContents = messages.map((m: any) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }],
    }));

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: formattedContents,
      config: {
        systemInstruction,
      },
    });

    res.json({ reply: response.text });
  } catch (err: any) {
    console.error('Error in /api/ai/chat:', err);
    res.status(500).json({ error: err.message || 'Chat error' });
  }
});

// 6. GitHub OAuth Endpoints
app.get('/api/auth/github/status', (req, res) => {
  const hasClientId = !!(process.env.GITHUB_CLIENT_ID || process.env.CLIENT_ID);
  const hasClientSecret = !!(process.env.GITHUB_CLIENT_SECRET || process.env.CLIENT_SECRET);
  const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const redirectUri = `${appUrl}/auth/callback`;

  res.json({
    hasClientId,
    hasClientSecret,
    redirectUri,
    appUrl,
    clientId: (process.env.GITHUB_CLIENT_ID || process.env.CLIENT_ID) || null,
  });
});

app.get('/api/auth/github/url', (req, res) => {
  const clientId = (req.query.clientId as string) || process.env.GITHUB_CLIENT_ID || process.env.CLIENT_ID || '';
  const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const redirectUri = (req.query.redirectUri as string) || `${appUrl}/auth/callback`;
  const state = Math.random().toString(36).substring(2, 15);

  const url = clientId
    ? `https://github.com/login/oauth/authorize?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=repo,user&state=${state}`
    : null;

  res.json({
    configured: !!clientId,
    clientId: clientId || null,
    redirectUri,
    url,
  });
});

app.post('/api/auth/github/exchange', async (req, res) => {
  try {
    const { code, clientId, clientSecret, redirectUri } = req.body;
    const cId = clientId || process.env.GITHUB_CLIENT_ID || process.env.CLIENT_ID;
    const cSecret = clientSecret || process.env.GITHUB_CLIENT_SECRET || process.env.CLIENT_SECRET;

    if (!cId || !cSecret) {
      return res.status(400).json({
        error: 'GitHub Client ID and Client Secret are required. Please configure GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET or provide them in settings.',
      });
    }

    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: cId,
        client_secret: cSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = await tokenRes.json();
    if (tokenData.error) {
      return res.status(400).json({ error: tokenData.error_description || tokenData.error });
    }

    res.json(tokenData);
  } catch (err: any) {
    console.error('Token exchange error:', err);
    res.status(500).json({ error: err.message || 'Token exchange failed' });
  }
});

app.get(['/auth/callback', '/auth/callback/', '/auth/github/callback'], async (req, res) => {
  const code = req.query.code as string;
  const error = req.query.error as string;
  const error_description = req.query.error_description as string;

  if (error || !code) {
    return res.send(`
      <!DOCTYPE html>
      <html>
        <head><title>GitHub Authentication</title></head>
        <body style="font-family: system-ui, sans-serif; background: #090d16; color: #f8fafc; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0;">
          <div style="background: #0f172a; border: 1px solid #dc2626; border-radius: 16px; padding: 24px; max-width: 420px; text-align: center;">
            <h3 style="color: #ef4444; margin: 0 0 8px 0;">Authentication Error</h3>
            <p style="font-size: 13px; color: #94a3b8; margin: 0 0 16px 0;">${error_description || error || 'Authorization was not completed.'}</p>
            <button onclick="window.close()" style="background: #334155; color: white; border: none; padding: 8px 16px; border-radius: 8px; cursor: pointer;">Close Window</button>
          </div>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', error: ${JSON.stringify(error_description || error || 'No authorization code')} }, '*');
              setTimeout(function() { window.close(); }, 1200);
            }
          </script>
        </body>
      </html>
    `);
  }

  try {
    const clientId = process.env.GITHUB_CLIENT_ID || process.env.CLIENT_ID || '';
    const clientSecret = process.env.GITHUB_CLIENT_SECRET || process.env.CLIENT_SECRET || '';

    let token = '';
    let user = null;

    if (clientId && clientSecret) {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
        }),
      });

      const tokenData = await tokenRes.json();
      if (tokenData.access_token) {
        token = tokenData.access_token;
        const userRes = await fetch('https://api.github.com/user', {
          headers: {
            Authorization: `token ${token}`,
            Accept: 'application/vnd.github.v3+json',
            'User-Agent': 'TeXPad-Pro-OAuth',
          },
        });
        if (userRes.ok) {
          user = await userRes.json();
        }
      }
    }

    res.send(`
      <!DOCTYPE html>
      <html>
        <head><title>GitHub Connected</title></head>
        <body style="font-family: system-ui, sans-serif; background: #090d16; color: #f8fafc; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0;">
          <div style="background: #0f172a; border: 1px solid #4f46e5; border-radius: 16px; padding: 24px; max-width: 420px; text-align: center; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5);">
            <div style="width: 48px; height: 48px; background: rgba(99, 102, 241, 0.2); border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 12px auto; color: #818cf8; font-size: 24px;">✓</div>
            <h3 style="color: #ffffff; margin: 0 0 8px 0; font-size: 16px;">GitHub Connected!</h3>
            <p style="font-size: 13px; color: #94a3b8; margin: 0 0 16px 0;">Connecting back to TeXPad Pro...</p>
            <p style="font-size: 11px; color: #64748b;">This window should close automatically.</p>
          </div>
          <script>
            try {
              if (window.opener) {
                window.opener.postMessage({
                  type: 'OAUTH_AUTH_SUCCESS',
                  provider: 'github',
                  code: ${JSON.stringify(code)},
                  token: ${JSON.stringify(token || null)},
                  user: ${JSON.stringify(user || null)}
                }, '*');
                setTimeout(function() { window.close(); }, 600);
              } else {
                window.location.href = '/';
              }
            } catch (e) {
              console.error(e);
            }
          </script>
        </body>
      </html>
    `);
  } catch (err: any) {
    console.error('OAuth callback error:', err);
    res.status(500).send(`
      <!DOCTYPE html>
      <html>
        <body style="font-family: system-ui; background: #090d16; color: white; padding: 32px; text-align: center;">
          <h3 style="color: #ef4444;">GitHub Connection Error</h3>
          <p style="color: #94a3b8;">${err.message || 'Token exchange failed.'}</p>
          <button onclick="window.close()" style="background: #4f46e5; color: white; border: none; padding: 8px 16px; border-radius: 8px; cursor: pointer; margin-top: 12px;">Close</button>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', error: ${JSON.stringify(err.message)} }, '*');
            }
          </script>
        </body>
      </html>
    `);
  }
});

// Vite middleware in development or static serving in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false, // Prevents WebSocket closed error in cloud environment where HMR is disabled
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 TeXPad Pro server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
