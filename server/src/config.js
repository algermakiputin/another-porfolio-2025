/**
 * Environment configuration for the Worker. Every secret arrives via the
 * `env` bindings (wrangler vars/secrets, `.dev.vars` locally) and is NEVER
 * sent to the browser. See wrangler.toml + .dev.vars.example.
 */

function required(env, name) {
  const value = String(env[name] ?? '').trim();
  if (!value) throw new Error(`[config] Missing required var ${name}. See server/.dev.vars.example.`);
  return value;
}

function optional(env, name, fallback = '') {
  const value = String(env[name] ?? '').trim();
  return value === '' ? fallback : value;
}

function int(env, name, fallback) {
  const raw = String(env[name] ?? '').trim();
  if (raw === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`[config] ${name} must be a non-negative integer.`);
  }
  return parsed;
}

function bool(env, name, fallback) {
  const raw = String(env[name] ?? '').trim().toLowerCase();
  if (raw === '') return fallback;
  return raw === '1' || raw === 'true' || raw === 'yes';
}

function loadConfig(env) {
  const provider = optional(env, 'CHECKOUT_PROVIDER', 'paymongo').toLowerCase();
  if (!['paymongo', 'xendit', 'fake'].includes(provider)) {
    throw new Error('[config] CHECKOUT_PROVIDER must be paymongo, xendit, or fake.');
  }
  const testMode = bool(env, 'CHECKOUT_TEST_MODE', true);

  // The fake provider simulates a hosted checkout page. It is sandbox-only:
  // refuse to boot with it in production mode so a test checkout can never
  // be mistaken for (or wired as) a real payment.
  if (provider === 'fake' && !testMode) {
    throw new Error('[config] CHECKOUT_PROVIDER=fake requires CHECKOUT_TEST_MODE=true.');
  }

  const emailDriver = optional(env, 'EMAIL_DRIVER', 'console').toLowerCase();
  if (!['console', 'brevo', 'resend'].includes(emailDriver)) {
    throw new Error('[config] EMAIL_DRIVER must be console, brevo, or resend.');
  }

  return {
    siteBaseUrl: optional(env, 'SITE_BASE_URL', 'https://algermakiputin.com'),
    provider,
    testMode,
    paymongoSecretKey: optional(env, 'PAYMONGO_SECRET_KEY', ''),
    paymongoWebhookSecret: optional(env, 'PAYMONGO_WEBHOOK_SECRET', ''),
    xenditSecretKey: optional(env, 'XENDIT_SECRET_KEY', ''),
    xenditCallbackToken: optional(env, 'XENDIT_CALLBACK_TOKEN', ''),
    signingSecret: required(env, 'SIGNING_SECRET'),
    adminToken: required(env, 'ADMIN_TOKEN'),
    emailDriver,
    emailFrom: optional(env, 'EMAIL_FROM', ''),
    brevoApiKey: optional(env, 'BREVO_API_KEY', ''),
    resendApiKey: optional(env, 'RESEND_API_KEY', ''),
    downloadTtlHours: int(env, 'DOWNLOAD_LINK_TTL_HOURS', 72),
    downloadMaxUses: int(env, 'DOWNLOAD_MAX_USES', 10),
    rateLimitSessionPerHour: int(env, 'RATE_LIMIT_SESSION_PER_HOUR', 10),
    rateLimitRecoverPerHour: int(env, 'RATE_LIMIT_RECOVER_PER_HOUR', 5),
  };
}

/** Fail closed at boot when the configured provider has no credentials. */
function assertProviderReady(config) {
  if (config.provider === 'paymongo' && !config.paymongoSecretKey) {
    throw new Error('[config] CHECKOUT_PROVIDER=paymongo needs PAYMONGO_SECRET_KEY.');
  }
  if (config.provider === 'xendit' && !config.xenditSecretKey) {
    throw new Error('[config] CHECKOUT_PROVIDER=xendit needs XENDIT_SECRET_KEY.');
  }
}

export { loadConfig, assertProviderReady };
