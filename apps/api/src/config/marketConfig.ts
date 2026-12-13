import fs from 'fs';
import path from 'path';
import { MarketConfigSchema, type MarketConfig } from '@dukaanlink/shared';
import { env } from './env.js';

let cachedMarketConfig: MarketConfig | null = null;

export const loadMarketConfig = (): MarketConfig => {
  if (cachedMarketConfig) return cachedMarketConfig;

  const resolvedPath = path.isAbsolute(env.marketConfigPath)
    ? env.marketConfigPath
    : path.resolve(process.cwd(), env.marketConfigPath);

  if (!fs.existsSync(resolvedPath)) {
    throw new Error(
      `External market configuration file not found at ${resolvedPath}. Set MARKET_CONFIG_PATH.`
    );
  }

  const raw = JSON.parse(fs.readFileSync(resolvedPath, 'utf-8'));
  const parsed = MarketConfigSchema.safeParse(raw);

  if (!parsed.success) {
    throw new Error(
      `Invalid external market configuration at ${resolvedPath}: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`
    );
  }

  cachedMarketConfig = parsed.data;
  console.log(`[market] Loaded external market configuration: ${cachedMarketConfig.marketCode}`);
  return cachedMarketConfig;
};

export const getMarketConfig = (): MarketConfig => {
  return loadMarketConfig();
};
