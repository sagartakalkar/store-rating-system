import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = path.resolve(process.cwd(), 'meridian_ratings.db');
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL CHECK(length(name) BETWEEN 20 AND 60),
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT,
      address TEXT NOT NULL CHECK(length(address) <= 400),
      role TEXT NOT NULL CHECK(role IN ('admin', 'user', 'store_owner')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS stores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL CHECK(length(name) BETWEEN 20 AND 60),
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      address TEXT NOT NULL CHECK(length(address) <= 400),
      owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, store_id)
    );

    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    CREATE INDEX IF NOT EXISTS idx_users_name ON users(name);
    CREATE INDEX IF NOT EXISTS idx_stores_name ON stores(name);
    CREATE INDEX IF NOT EXISTS idx_stores_owner_id ON stores(owner_id);
    CREATE INDEX IF NOT EXISTS idx_ratings_store_id ON ratings(store_id);
    CREATE INDEX IF NOT EXISTS idx_ratings_user_id ON ratings(user_id);
  `);

  seedInitialDirectory(db);
  dbInstance = db;
  return db;
}

function seedInitialDirectory(db: DatabaseSync) {
  const storeCountRow = db.prepare('SELECT COUNT(*) as cnt FROM stores').get() as { cnt: number };
  if (storeCountRow.cnt > 0) {
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const insertUser = db.prepare(`
      INSERT INTO users (name, email, password_hash, address, role)
      VALUES (?, ?, NULL, ?, ?)
    `);

    // Showcase Store Owners (password_hash = NULL; non-login directory profiles until admin creates/assigns credentials)
    const owner1 = insertUser.run(
      'Eleanor Margaret Vance',
      'eleanor.vance@northgatebooks.example',
      '412 Cedar Avenue, Suite 200, Portland, OR 97205',
      'store_owner',
    ).lastInsertRowid as number;

    const owner2 = insertUser.run(
      'Marcus Benjamin Sterling',
      'marcus.sterling@copperkettle.example',
      '88 Market Street, Floor 1, Seattle, WA 98101',
      'store_owner',
    ).lastInsertRowid as number;

    const owner3 = insertUser.run(
      'Priya Anjali Deshmukh',
      'priya.deshmukh@verdantbotanicals.example',
      '215 Elmwood Boulevard, Austin, TX 78701',
      'store_owner',
    ).lastInsertRowid as number;

    // Showcase Normal Users (ratings contributors)
    const user1 = insertUser.run(
      'Alexander Jonathan Hayes',
      'alex.hayes@community.example',
      '742 Evergreen Terrace, Apt 4B, Portland, OR 97209',
      'user',
    ).lastInsertRowid as number;

    const user2 = insertUser.run(
      'Sophia Gabrielle Bennett',
      'sophia.bennett@community.example',
      '1905 Pinehurst Lane, Bellevue, WA 98004',
      'user',
    ).lastInsertRowid as number;

    const user3 = insertUser.run(
      'Christopher Daniel Morales',
      'chris.morales@community.example',
      '304 Congress Avenue, Unit 12, Austin, TX 78702',
      'user',
    ).lastInsertRowid as number;

    const insertStore = db.prepare(`
      INSERT INTO stores (name, email, address, owner_id)
      VALUES (?, ?, ?, ?)
    `);

    const store1 = insertStore.run(
      'Northgate Independent Booksellers',
      'contact@northgatebooks.example',
      '412 Cedar Avenue, Portland, OR 97205',
      owner1,
    ).lastInsertRowid as number;

    const store2 = insertStore.run(
      'Copper Kettle Coffee Roastery',
      'hello@copperkettle.example',
      '88 Market Street, Seattle, WA 98101',
      owner2,
    ).lastInsertRowid as number;

    const store3 = insertStore.run(
      'Verdant Botanicals & Home Apothecary',
      'care@verdantbotanicals.example',
      '215 Elmwood Boulevard, Austin, TX 78701',
      owner3,
    ).lastInsertRowid as number;

    const store4 = insertStore.run(
      'Harborview Artisanal Hardware Supply',
      'desk@harborviewhardware.example',
      '640 Dockside Parkway, Tacoma, WA 98402',
      owner2,
    ).lastInsertRowid as number;

    const store5 = insertStore.run(
      'Crestline Acoustic Instruments',
      'studio@crestlineacoustic.example',
      '1280 Broadway Plaza, Denver, CO 80203',
      owner1,
    ).lastInsertRowid as number;

    const store6 = insertStore.run(
      'Sunridge Organic Provisioners',
      'orders@sunridgeprovisions.example',
      '95 Valencia Way, San Francisco, CA 94110',
      owner3,
    ).lastInsertRowid as number;

    const insertRating = db.prepare(`
      INSERT INTO ratings (user_id, store_id, rating)
      VALUES (?, ?, ?)
    `);

    insertRating.run(user1, store1, 5);
    insertRating.run(user2, store1, 4);
    insertRating.run(user3, store1, 5);

    insertRating.run(user1, store2, 4);
    insertRating.run(user2, store2, 5);

    insertRating.run(user2, store3, 5);
    insertRating.run(user3, store3, 4);

    insertRating.run(user1, store4, 3);
    insertRating.run(user3, store4, 4);

    insertRating.run(user1, store5, 5);
    insertRating.run(user2, store5, 5);
    insertRating.run(user3, store5, 4);

    insertRating.run(user2, store6, 4);

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
