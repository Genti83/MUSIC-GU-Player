declare namespace NodeJS {
  interface ProcessEnv {
    [key: string]: string | undefined;
    GEMINI_API_KEY: string;
    GROQ_API_KEY?: string;
    LASTFM_API_KEY?: string;
    DISCOGS_API_TOKEN?: string;
  }
}

declare const process: {
  env: NodeJS.ProcessEnv;
};
