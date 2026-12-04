/**
 * Persistent order records + idempotency keys + processed webhook events,
 * backed by the D1 database bound as `DB`. Schema: server/schema.sql.
 *
 * Only the narrow D1 surface used here is required
 * (`prepare → bind → first/run/all`), which keeps the hermetic test fake
 * honest: it implements the same surface against in-memory tables.
 */

const ORDER_COLUMNS =
  'id, token, product_id, email, amount, currency, status, provider, ' +
  'provider_ref, test_mode, created_at, updated_at, paid_at, last_event_id, email_error';

const SQL = {
  GET_ORDER: `SELECT ${ORDER_COLUMNS} FROM orders WHERE id = ?`,
  BY_PROVIDER_REF: `SELECT ${ORDER_COLUMNS} FROM orders WHERE provider = ? AND provider_ref = ?`,
  PAID_BY_EMAIL: `SELECT ${ORDER_COLUMNS} FROM orders WHERE email = ? AND status = 'paid'`,
  LIST_ORDERS: `SELECT ${ORDER_COLUMNS} FROM orders ORDER BY created_at`,
  INSERT_ORDER:
    'INSERT INTO orders (id, token, product_id, email, amount, currency, status, provider, ' +
    'provider_ref, test_mode, created_at, updated_at, paid_at, last_event_id, email_error) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  HAS_EVENT: 'SELECT 1 AS found FROM webhook_events WHERE id = ?',
  RECORD_EVENT: 'INSERT OR REPLACE INTO webhook_events (id, record, processed_at) VALUES (?, ?, ?)',
  GET_IDEMPOTENT: 'SELECT value FROM idempotency WHERE key = ?',
  PUT_IDEMPOTENT: 'INSERT OR REPLACE INTO idempotency (key, value, stored_at) VALUES (?, ?, ?)',
  LOG_DOWNLOAD: 'INSERT INTO downloads (entry, at) VALUES (?, ?)',
  READ_DOWNLOADS: 'SELECT entry FROM downloads ORDER BY rowid DESC LIMIT ?',
};

/** Patch keys the router may update → their columns. */
const PATCH_COLUMNS = {
  status: 'status',
  provider: 'provider',
  providerRef: 'provider_ref',
  paidAt: 'paid_at',
  lastEventId: 'last_event_id',
  emailError: 'email_error',
};

function rowToOrder(row) {
  if (!row) return null;
  return {
    id: row.id,
    token: row.token,
    productId: row.product_id,
    email: row.email,
    amount: row.amount,
    currency: row.currency,
    status: row.status,
    provider: row.provider,
    providerRef: row.provider_ref,
    testMode: row.test_mode === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    paidAt: row.paid_at,
    lastEventId: row.last_event_id,
    emailError: row.email_error,
  };
}

class Store {
  constructor(db) {
    this.db = db;
  }

  // ── Orders ────────────────────────────────────────────────
  async createOrder(order) {
    await this.db
      .prepare(SQL.INSERT_ORDER)
      .bind(
        order.id,
        order.token,
        order.productId,
        order.email,
        order.amount,
        order.currency,
        order.status,
        order.provider,
        order.providerRef,
        order.testMode ? 1 : 0,
        order.createdAt,
        order.updatedAt,
        order.paidAt || null,
        order.lastEventId || null,
        order.emailError || null
      )
      .run();
    return order;
  }

  async getOrder(id) {
    return rowToOrder(await this.db.prepare(SQL.GET_ORDER).bind(id).first());
  }

  async updateOrder(id, patch) {
    const sets = [];
    const params = [];
    for (const [key, column] of Object.entries(PATCH_COLUMNS)) {
      if (patch[key] !== undefined) {
        sets.push(`${column} = ?`);
        params.push(patch[key]);
      }
    }
    sets.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(id);
    await this.db.prepare(`UPDATE orders SET ${sets.join(', ')} WHERE id = ?`).bind(...params).run();
    return this.getOrder(id);
  }

  async findByProviderRef(provider, providerRef) {
    return rowToOrder(await this.db.prepare(SQL.BY_PROVIDER_REF).bind(provider, providerRef).first());
  }

  async findPaidByEmail(email) {
    const needle = email.trim().toLowerCase();
    const res = await this.db.prepare(SQL.PAID_BY_EMAIL).bind(needle).all();
    return (res.results || []).map(rowToOrder);
  }

  async listOrders() {
    const res = await this.db.prepare(SQL.LIST_ORDERS).all();
    return (res.results || []).map(rowToOrder);
  }

  // ── Webhook dedupe (duplicate delivery protection) ────────
  /** Returns true when this event id was already processed. */
  async hasEvent(eventId) {
    return Boolean(await this.db.prepare(SQL.HAS_EVENT).bind(eventId).first());
  }

  async recordEvent(eventId, record) {
    const row = JSON.stringify({ ...record, processedAt: new Date().toISOString() });
    await this.db.prepare(SQL.RECORD_EVENT).bind(eventId, row, new Date().toISOString()).run();
  }

  // ── Create-session idempotency ────────────────────────────
  async getIdempotent(key) {
    const row = await this.db.prepare(SQL.GET_IDEMPOTENT).bind(key).first();
    if (!row) return null;
    try {
      return JSON.parse(row.value);
    } catch {
      return null;
    }
  }

  async putIdempotent(key, value) {
    const row = JSON.stringify({ ...value, storedAt: new Date().toISOString() });
    await this.db.prepare(SQL.PUT_IDEMPOTENT).bind(key, row, new Date().toISOString()).run();
  }

  // ── Download log (append-only) ────────────────────────────
  async logDownload(entry) {
    const row = JSON.stringify({ ...entry, at: new Date().toISOString() });
    await this.db.prepare(SQL.LOG_DOWNLOAD).bind(row, new Date().toISOString()).run();
  }

  async readDownloadLog(limit = 500) {
    const res = await this.db.prepare(SQL.READ_DOWNLOADS).bind(limit).all();
    return (res.results || [])
      .map((r) => {
        try {
          return JSON.parse(r.entry);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  }
}

export { Store, SQL };
