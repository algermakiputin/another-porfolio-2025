import { loadConfig, assertProviderReady } from './config.js';
import { Store } from './store.js';
import { getProvider } from './providers.js';
import { getStorage } from './storage.js';
import { getMailer } from './email.js';
import { createApp } from './router.js';

/**
 * Cloudflare Worker entry. All trusted commerce state lives in D1 (orders,
 * webhook events, idempotency, download log) and R2 (private product files);
 * the Worker itself is stateless apart from the per-isolate rate limiter.
 *
 * No card data ever touches this Worker (hosted checkout only) and nothing
 * card-related is stored. All secrets stay in env bindings.
 */
export default {
  async fetch(request, env) {
    const config = loadConfig(env);
    assertProviderReady(config);
    const app = createApp({
      config,
      store: new Store(env.DB),
      provider: getProvider(config),
      storage: getStorage(env.FILES),
      mailer: getMailer(config),
    });
    return app.handle(request);
  },
};
