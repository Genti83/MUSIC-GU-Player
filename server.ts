import { GoogleGenAI } from '@google/genai';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { createServer } from 'node:http';

// Lazy initialization of the Gemini client on the server.
// Using the recommended server-side initialization from the gemini-api skill:
let aiClient: GoogleGenAI | null = null;

function getAIClient() {
  if (!aiClient) {
    const apiKey = process.env['GEMINI_API_KEY'] || process.env['API_KEY'];
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

const app = express();
app.use(express.json({ limit: '10mb' })); // support larger audio uploads in base64

// Proxy route for Gemini generateContent
app.post('/api/gemini/generate', async (req, res) => {
  try {
    const { model, contents, config } = req.body;
    
    // Fallback/upgrade model if deprecated or unsupported
    let targetModel = model || 'gemini-3.6-flash';
    if (targetModel.includes('gemini-2.5-flash') || targetModel.includes('gemini-1.5') || targetModel.includes('gemini-2.0-flash')) {
      targetModel = 'gemini-3.6-flash';
    }

    const ai = getAIClient();
    const response = await ai.models.generateContent({
      model: targetModel,
      contents,
      config
    });

    res.json({
      text: response.text
    });
  } catch (error: any) {
    console.error('Error in server Gemini proxy:', error);
    res.status(error.status || 500).json({
      error: {
        message: error.message || 'Internal Server Error'
      }
    });
  }
});

// Serve static files from the browser output directory
import { existsSync } from 'node:fs';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
let browserDist = resolve(__dirname, '../browser');
if (!existsSync(browserDist)) {
  browserDist = resolve(__dirname, 'dist/browser');
}
if (!existsSync(browserDist)) {
  browserDist = resolve(__dirname, 'dist');
}
app.use(express.static(browserDist));

// Angular SSR catch-all must be LAST
import { AngularNodeAppEngine, writeResponseToNodeResponse, isMainModule } from '@angular/ssr/node';
const angularApp = new AngularNodeAppEngine();

app.get('*all', (req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

if (isMainModule(import.meta.url)) {
  const port = process.env['PORT'] || 3000;
  const server = createServer(app);
  server.listen(port, () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}
