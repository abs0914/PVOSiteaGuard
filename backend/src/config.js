const path = require('path');
require('dotenv').config();

function required(name, fallback) {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === null || v === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return v;
}

const isProd = process.env.NODE_ENV === 'production';

const config = {
  env: process.env.NODE_ENV || 'development',
  isProd,
  port: parseInt(process.env.PORT || '4000', 10),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || 'http://localhost:4000').replace(/\/$/, ''),

  databasePath: path.resolve(
    process.cwd(),
    process.env.DATABASE_PATH || './data/siteguard.db'
  ),

  jwt: {
    secret: isProd
      ? required('JWT_SECRET')
      : process.env.JWT_SECRET || 'dev-only-insecure-jwt-secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '12h',
  },

  // 32-byte hex key for AES-256-GCM at-rest encryption of camera credentials
  encryptionKey: isProd
    ? required('ENCRYPTION_KEY')
    : process.env.ENCRYPTION_KEY ||
      '0000000000000000000000000000000000000000000000000000000000000000',

  mediamtx: {
    apiUrl: (process.env.MEDIAMTX_API_URL || 'http://127.0.0.1:9997').replace(/\/$/, ''),
    webrtcPublicPath: process.env.MEDIAMTX_WEBRTC_PUBLIC_PATH || '/webrtc',
    hlsPublicPath: process.env.MEDIAMTX_HLS_PUBLIC_PATH || '/hls',
    authSharedSecret: process.env.MEDIAMTX_AUTH_SHARED_SECRET || 'dev-shared-secret',
  },

  streamTokenTtlSeconds: parseInt(process.env.STREAM_TOKEN_TTL_SECONDS || '3600', 10),
  healthCheckIntervalSeconds: parseInt(process.env.HEALTH_CHECK_INTERVAL_SECONDS || '30', 10),

  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  seed: {
    adminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@philvirtualoffice.com',
    adminPassword: process.env.SEED_ADMIN_PASSWORD || 'ChangeMeNow!123',
    adminName: process.env.SEED_ADMIN_NAME || 'PVO Administrator',
  },
};

if (!/^[0-9a-fA-F]{64}$/.test(config.encryptionKey)) {
  throw new Error('ENCRYPTION_KEY must be exactly 64 hex characters (32 bytes)');
}

module.exports = config;
