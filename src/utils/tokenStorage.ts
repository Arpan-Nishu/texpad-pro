/**
 * Secure Token Storage in Browser IndexedDB with Web Crypto API AES-GCM Encryption
 * 
 * Securely encrypts and stores sensitive OAuth access tokens (e.g. GitHub OAuth tokens)
 * in the browser's IndexedDB using native Web Crypto API (AES-GCM 256-bit).
 */

const DB_NAME = 'TeXPadSecureDB';
const DB_VERSION = 1;
const KEY_STORE_NAME = 'keys';
const TOKEN_STORE_NAME = 'tokens';
const GITHUB_TOKEN_ID = 'github_token';
const MASTER_KEY_ID = 'master_key';

let dbInstance: IDBDatabase | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbInstance) return Promise.resolve(dbInstance);

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      if (!db.objectStoreNames.contains(KEY_STORE_NAME)) {
        db.createObjectStore(KEY_STORE_NAME, { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains(TOKEN_STORE_NAME)) {
        db.createObjectStore(TOKEN_STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = (event) => {
      dbInstance = (event.target as IDBOpenDBRequest).result;
      resolve(dbInstance);
    };

    request.onerror = (event) => {
      reject((event.target as IDBOpenDBRequest).error || new Error('Failed to open IndexedDB'));
    };
  });
}

/**
 * Gets or creates the master AES-GCM 256-bit CryptoKey stored natively in IndexedDB
 */
async function getOrCreateMasterKey(): Promise<CryptoKey> {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(KEY_STORE_NAME, 'readonly');
    const store = tx.objectStore(KEY_STORE_NAME);
    const request = store.get(MASTER_KEY_ID);

    request.onsuccess = async () => {
      if (request.result && request.result.key) {
        resolve(request.result.key as CryptoKey);
      } else {
        try {
          // Generate new 256-bit AES-GCM key
          const newKey = await crypto.subtle.generateKey(
            {
              name: 'AES-GCM',
              length: 256,
            },
            true, // extractable
            ['encrypt', 'decrypt']
          );

          // Save to IndexedDB
          const writeTx = db.transaction(KEY_STORE_NAME, 'readwrite');
          const writeStore = writeTx.objectStore(KEY_STORE_NAME);
          writeStore.put({ id: MASTER_KEY_ID, key: newKey, createdAt: Date.now() });

          writeTx.oncomplete = () => resolve(newKey);
          writeTx.onerror = (e) => reject((e.target as IDBRequest).error || new Error('Failed to store master key'));
        } catch (err) {
          reject(err);
        }
      }
    };

    request.onerror = (e) => reject((e.target as IDBRequest).error || new Error('Failed to read key store'));
  });
}

/**
 * Encrypts an access token using Web Crypto API AES-GCM and stores it in browser IndexedDB
 */
export async function storeEncryptedToken(token: string): Promise<void> {
  if (!token) {
    await clearEncryptedToken();
    return;
  }

  try {
    const masterKey = await getOrCreateMasterKey();
    const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV for AES-GCM
    const encodedToken = new TextEncoder().encode(token);

    const ciphertext = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      masterKey,
      encodedToken
    );

    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(TOKEN_STORE_NAME, 'readwrite');
      const store = tx.objectStore(TOKEN_STORE_NAME);

      store.put({
        id: GITHUB_TOKEN_ID,
        iv: Array.from(iv),
        ciphertext: Array.from(new Uint8Array(ciphertext)),
        updatedAt: Date.now(),
      });

      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject((e.target as IDBRequest).error || new Error('Failed to save encrypted token'));
    });
  } catch (err) {
    console.error('Failed to encrypt and store token in IndexedDB:', err);
    throw err;
  }
}

/**
 * Retrieves and decrypts the stored access token from browser IndexedDB
 */
export async function getEncryptedToken(): Promise<string | null> {
  try {
    const db = await openDB();

    const record = await new Promise<any>((resolve, reject) => {
      const tx = db.transaction(TOKEN_STORE_NAME, 'readonly');
      const store = tx.objectStore(TOKEN_STORE_NAME);
      const request = store.get(GITHUB_TOKEN_ID);

      request.onsuccess = () => resolve(request.result);
      request.onerror = (e) => reject((e.target as IDBRequest).error || new Error('Failed to read token record'));
    });

    if (!record || !record.ciphertext || !record.iv) {
      return null;
    }

    const masterKey = await getOrCreateMasterKey();
    const iv = new Uint8Array(record.iv);
    const ciphertext = new Uint8Array(record.ciphertext);

    const decryptedBuffer = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      masterKey,
      ciphertext
    );

    return new TextDecoder().decode(decryptedBuffer);
  } catch (err) {
    console.error('Failed to retrieve or decrypt token from IndexedDB:', err);
    return null;
  }
}

/**
 * Removes the stored encrypted token from IndexedDB
 */
export async function clearEncryptedToken(): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(TOKEN_STORE_NAME, 'readwrite');
      const store = tx.objectStore(TOKEN_STORE_NAME);
      store.delete(GITHUB_TOKEN_ID);

      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject((e.target as IDBRequest).error || new Error('Failed to clear encrypted token'));
    });
  } catch (err) {
    console.error('Failed to clear encrypted token from IndexedDB:', err);
  }
}
