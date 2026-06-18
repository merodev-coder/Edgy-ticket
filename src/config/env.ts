import { config } from 'dotenv';
config();

interface EnvConfig {
  DISCORD_TOKEN: string;
  MONGO_URI: string;
  CLIENT_ID: string;
}

function parseEnv(): EnvConfig {
  const required = ['DISCORD_TOKEN', 'MONGO_URI', 'CLIENT_ID'] as const;
  const missing = required.filter((key) => !process.env[key]?.trim());

  if (missing.length > 0) {
    // Crash hard and early — don't limp along with half a config
    throw new Error(`Missing required env vars: ${missing.join(', ')}`);
  }

  return {
    DISCORD_TOKEN: process.env.DISCORD_TOKEN!.trim(),
    MONGO_URI: process.env.MONGO_URI!.trim(),
    CLIENT_ID: process.env.CLIENT_ID!.trim(),
  };
}

// Parse once at import time — if this blows up, nothing else should run
export const env = parseEnv();
