/**
 * Private file storage on the R2 bucket bound as `FILES`. Paid product
 * files live ONLY here — never in the static site's public/ directory.
 * Downloads stream through the Worker after order/signature checks.
 *
 * Upload (example):
 *   wrangler r2 object put playbook-files/online-seller/online-seller-playbook-v1.pdf \
 *     --file=./online-seller-playbook-v1.pdf
 */

class StorageError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = 'StorageError';
    this.status = status;
  }
}

function assertSafeKey(key) {
  if (
    typeof key !== 'string' ||
    key === '' ||
    key.includes('\\') ||
    key.startsWith('/') ||
    /(^|\/)\.\.(\/|$)/.test(key) ||
    // eslint-disable-next-line no-control-regex
    /[\u0000-\u001f\u007f]/.test(key)
  ) {
    throw new StorageError('Invalid file key.', 400);
  }
}

function getStorage(bucket) {
  if (!bucket) throw new StorageError('R2 bucket binding FILES is missing.');
  return {
    name: 'r2',
    async resolve(key) {
      assertSafeKey(key);
      const obj = await bucket.get(key);
      if (!obj) return null;
      return {
        kind: 'stream',
        body: obj.body,
        size: obj.size,
        filename: key.split('/').pop(),
      };
    },
  };
}

export { getStorage, StorageError };
