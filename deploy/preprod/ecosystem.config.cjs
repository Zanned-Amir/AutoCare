// PM2 apps of the AutoCare pre-prod: the Spring API and the Python AI service.
// Copied into every release (/opt/autocare/releases/<sha>/) and started from /opt/autocare/current,
// so `pm2 reload` after the symlink switch runs the new code.
// Settings come from /opt/autocare/shared/.env (one file for the whole stack).
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.env.AUTOCARE_ROOT || '/opt/autocare';
const CURRENT = path.join(ROOT, 'current');
// Private Java 25 installed by setup-server.sh, so the server's default `java` is left alone.
const JAVA = fs.existsSync(path.join(ROOT, 'java', 'bin', 'java')) ? path.join(ROOT, 'java', 'bin', 'java') : 'java';

/** Minimal .env reader: KEY=value lines, optional quotes, # comments. */
function readEnv(file) {
  const env = {};
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const at = line.indexOf('=');
    const key = line.slice(0, at).trim();
    let value = line.slice(at + 1).trim();
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    env[key] = value;
  }
  return env;
}

const env = readEnv(path.join(ROOT, 'shared', '.env'));
const port = (key, fallback) => env[key] || fallback;
const appDomain = env.APP_DOMAIN || 'autocare.meninx.tech';

module.exports = {
  apps: [
    {
      name: 'autocare-api',
      cwd: path.join(CURRENT, 'api'),
      script: JAVA,
      args: [...(env.API_JAVA_OPTS || '-Xms256m -Xmx768m').split(/\s+/), '-jar', 'app.jar'],
      interpreter: 'none',
      autorestart: true,
      max_restarts: 10,
      min_uptime: '60s',
      restart_delay: 5000,
      kill_timeout: 20000,
      // Restart instead of eating the server's memory (heap is capped by API_JAVA_OPTS).
      max_memory_restart: env.API_MAX_MEMORY || '1200M',
      merge_logs: true,
      time: true,
      env: {
        ...env,
        SPRING_PROFILES_ACTIVE: 'prod',
        SERVER_ADDRESS: '127.0.0.1',
        SERVER_PORT: port('API_PORT', '18080'),
        POSTGRES_HOST: '127.0.0.1',
        POSTGRES_PORT: port('POSTGRES_PORT', '55432'),
        REDIS_HOST: '127.0.0.1',
        REDIS_PORT: port('REDIS_PORT', '56379'),
        S3_ENDPOINT: `http://127.0.0.1:${port('MINIO_PORT', '59000')}`,
        S3_PUBLIC_ENDPOINT: `https://${env.S3_DOMAIN || 's3.' + appDomain}`,
        SMTP_HOST: env.SMTP_HOST || '127.0.0.1',
        SMTP_PORT: env.SMTP_PORT || port('MAILPIT_SMTP_PORT', '51025'),
        KAFKA_BOOTSTRAP_SERVERS: `127.0.0.1:${port('KAFKA_PORT', '59094')}`,
        ASSISTANT_ENABLED: 'true',
        ASSISTANT_URL: `http://127.0.0.1:${port('AI_PORT', '18000')}`,
        WEB_BASE_URL: `https://${appDomain}`,
        CORS_ALLOWED_ORIGINS: `https://${appDomain}`,
        OAUTH_REDIRECT_BASE_URL: `https://${appDomain}/api`,
        COOKIE_SECURE: 'true',
      },
    },
    {
      name: 'autocare-ai',
      cwd: path.join(CURRENT, 'ai-service'),
      script: path.join(CURRENT, 'ai-service', '.venv', 'bin', 'uvicorn'),
      args: ['app.main:app', '--host', '127.0.0.1', '--port', port('AI_PORT', '18000')],
      interpreter: 'none',
      autorestart: true,
      max_restarts: 10,
      min_uptime: '30s',
      max_memory_restart: env.AI_MAX_MEMORY || '400M',
      restart_delay: 5000,
      merge_logs: true,
      time: true,
      env: {
        PYTHONUNBUFFERED: '1',
        KAFKA_BOOTSTRAP: `127.0.0.1:${port('KAFKA_PORT', '59094')}`,
        INTERNAL_TOKEN: env.ASSISTANT_INTERNAL_TOKEN,
        LLM_PROVIDER: env.LLM_PROVIDER || 'mock',
        LLM_BASE_URL: env.LLM_BASE_URL || '',
        LLM_API_KEY: env.LLM_API_KEY || '',
        LLM_MODEL: env.LLM_MODEL || '',
      },
    },
  ],
};
