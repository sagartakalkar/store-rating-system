import express from 'express';
import dotenv from 'dotenv';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { getDb } from './src/server/db.ts';
import {
  hashPassword,
  verifyPassword,
  verifyConstantTimeString,
  signAuthToken,
  requireAuth,
  requireRole,
  type AuthRequest,
} from './src/server/auth.ts';
import {
  validateName,
  validateEmail,
  validateAddress,
  validatePassword,
  validateRating,
  isValidRole,
  type UserRole,
} from './src/shared/validation.ts';

dotenv.config();

const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

function getSortDirection(raw: unknown): 'ASC' | 'DESC' {
  return raw === 'desc' ? 'DESC' : 'ASC';
}

function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, '\\$&');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // Initialize database schema and showcase data
  const db = getDb();

  // ---------------------------------------------------------------------------
  // Authentication Routes
  // ---------------------------------------------------------------------------

  app.get('/api/auth/bootstrap-status', (_req, res) => {
    try {
      const envAdminConfigured = Boolean(process.env['ADMIN_BOOTSTRAP_PASSWORD']?.trim());
      const adminRow = db
        .prepare(
          `SELECT COUNT(*) as cnt FROM users WHERE role = 'admin' AND password_hash IS NOT NULL`,
        )
        .get() as { cnt: number };

      res.json({
        needsAdminSetup: !envAdminConfigured && adminRow.cnt === 0,
        envAdminConfigured,
      });
    } catch (error) {
      console.error('Failed to check bootstrap status:', error);
      res.status(500).json({ error: 'Unable to check system setup status.' });
    }
  });

  app.post('/api/auth/bootstrap-admin', (req, res) => {
    try {
      const envAdminPassword = process.env['ADMIN_BOOTSTRAP_PASSWORD']?.trim();
      if (envAdminPassword) {
        res.status(403).json({ error: 'Admin setup is managed by server environment configuration.' });
        return;
      }

      const { name, email, address, password } = req.body ?? {};
      const nameErr = validateName(name);
      const emailErr = validateEmail(email);
      const addressErr = validateAddress(address);
      const passwordErr = validatePassword(password);

      if (nameErr || emailErr || addressErr || passwordErr) {
        res.status(400).json({
          error: nameErr || emailErr || addressErr || passwordErr,
          fieldErrors: {
            name: nameErr,
            email: emailErr,
            address: addressErr,
            password: passwordErr,
          },
        });
        return;
      }

      const cleanName = (name as string).trim();
      const cleanEmail = (email as string).trim().toLowerCase();
      const cleanAddress = (address as string).trim();
      const passwordHash = hashPassword(password as string);

      db.exec('BEGIN IMMEDIATE');
      try {
        const adminCheck = db
          .prepare(
            `SELECT COUNT(*) as cnt FROM users WHERE role = 'admin' AND password_hash IS NOT NULL`,
          )
          .get() as { cnt: number };

        if (adminCheck.cnt > 0) {
          db.exec('ROLLBACK');
          res.status(403).json({ error: 'System Administrator has already been configured.' });
          return;
        }

        const existingEmail = db
          .prepare(`SELECT id FROM users WHERE email = ?`)
          .get(cleanEmail) as { id: number } | undefined;

        if (existingEmail) {
          db.exec('ROLLBACK');
          res.status(409).json({ error: 'An account with this email already exists.' });
          return;
        }

        const result = db
          .prepare(
            `INSERT INTO users (name, email, password_hash, address, role)
             VALUES (?, ?, ?, ?, 'admin')`,
          )
          .run(cleanName, cleanEmail, passwordHash, cleanAddress);

        const userId = Number(result.lastInsertRowid);
        const createdUser = db
          .prepare(
            `SELECT id, name, email, address, role, created_at as createdAt FROM users WHERE id = ?`,
          )
          .get(userId) as {
          id: number;
          name: string;
          email: string;
          address: string;
          role: UserRole;
          createdAt: string;
        };

        db.exec('COMMIT');
        const token = signAuthToken(createdUser.id, createdUser.role);
        res.status(201).json({ token, user: createdUser });
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    } catch (error) {
      console.error('Admin bootstrap failed:', error);
      res.status(500).json({ error: 'Failed to complete administrator setup.' });
    }
  });

  app.post('/api/auth/register', (req, res) => {
    try {
      const { name, email, address, password } = req.body ?? {};
      const nameErr = validateName(name);
      const emailErr = validateEmail(email);
      const addressErr = validateAddress(address);
      const passwordErr = validatePassword(password);

      if (nameErr || emailErr || addressErr || passwordErr) {
        res.status(400).json({
          error: nameErr || emailErr || addressErr || passwordErr,
          fieldErrors: {
            name: nameErr,
            email: emailErr,
            address: addressErr,
            password: passwordErr,
          },
        });
        return;
      }

      const cleanName = (name as string).trim();
      const cleanEmail = (email as string).trim().toLowerCase();
      const cleanAddress = (address as string).trim();
      const passwordHash = hashPassword(password as string);

      const existing = db
        .prepare(`SELECT id FROM users WHERE email = ?`)
        .get(cleanEmail) as { id: number } | undefined;

      if (existing) {
        res.status(409).json({ error: 'An account with this email address already exists.' });
        return;
      }

      const result = db
        .prepare(
          `INSERT INTO users (name, email, password_hash, address, role)
           VALUES (?, ?, ?, ?, 'user')`,
        )
        .run(cleanName, cleanEmail, passwordHash, cleanAddress);

      const userId = Number(result.lastInsertRowid);
      const user = db
        .prepare(
          `SELECT id, name, email, address, role, created_at as createdAt FROM users WHERE id = ?`,
        )
        .get(userId) as {
        id: number;
        name: string;
        email: string;
        address: string;
        role: UserRole;
        createdAt: string;
      };

      const token = signAuthToken(user.id, user.role);
      res.status(201).json({ token, user });
    } catch (error) {
      console.error('Registration failed:', error);
      res.status(500).json({ error: 'Unable to register account. Please try again.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      const emailErr = validateEmail(email);
      if (emailErr || typeof password !== 'string' || password.length === 0) {
        res.status(400).json({ error: 'Valid email and password are required.' });
        return;
      }

      const cleanEmail = (email as string).trim().toLowerCase();
      const envAdminPassword = process.env['ADMIN_BOOTSTRAP_PASSWORD']?.trim();

      let userRow = db
        .prepare(
          `SELECT id, name, email, password_hash as passwordHash, address, role, created_at as createdAt
           FROM users WHERE email = ?`,
        )
        .get(cleanEmail) as
        | {
            id: number;
            name: string;
            email: string;
            passwordHash: string | null;
            address: string;
            role: UserRole;
            createdAt: string;
          }
        | undefined;

      // If ADMIN_BOOTSTRAP_PASSWORD is configured in environment and no admin row exists yet
      if (
        envAdminPassword &&
        !userRow &&
        cleanEmail === 'admin@meridianratings.com' &&
        verifyConstantTimeString(password, envAdminPassword)
      ) {
        const result = db
          .prepare(
            `INSERT INTO users (name, email, password_hash, address, role)
             VALUES (?, ?, ?, ?, 'admin')`,
          )
          .run(
            'Platform System Administrator',
            cleanEmail,
            hashPassword(envAdminPassword),
            '100 Meridian Plaza, Suite 400',
          );
        const newId = Number(result.lastInsertRowid);
        userRow = db
          .prepare(
            `SELECT id, name, email, password_hash as passwordHash, address, role, created_at as createdAt
             FROM users WHERE id = ?`,
          )
          .get(newId) as typeof userRow;
      }

      if (!userRow) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const isEnvAdminOverride =
        userRow.role === 'admin' &&
        Boolean(envAdminPassword) &&
        verifyConstantTimeString(password, envAdminPassword!);

      const isValidHash = verifyPassword(password, userRow.passwordHash);

      if (!isEnvAdminOverride && !isValidHash) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signAuthToken(userRow.id, userRow.role);
      res.json({
        token,
        user: {
          id: userRow.id,
          name: userRow.name,
          email: userRow.email,
          address: userRow.address,
          role: userRow.role,
          createdAt: userRow.createdAt,
        },
      });
    } catch (error) {
      console.error('Login failed:', error);
      res.status(500).json({ error: 'Unable to sign in. Please try again.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.authUser });
  });

  app.patch('/api/auth/password', requireAuth, (req: AuthRequest, res) => {
    try {
      const { currentPassword, newPassword } = req.body ?? {};
      if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
        res.status(400).json({ error: 'Current password is required.' });
        return;
      }

      const passwordErr = validatePassword(newPassword);
      if (passwordErr) {
        res.status(400).json({ error: passwordErr });
        return;
      }

      const userRow = db
        .prepare(`SELECT id, password_hash as passwordHash FROM users WHERE id = ?`)
        .get(req.authUser!.id) as { id: number; passwordHash: string | null } | undefined;

      if (!userRow || !verifyPassword(currentPassword, userRow.passwordHash)) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }

      const newHash = hashPassword(newPassword as string);
      db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
        newHash,
        req.authUser!.id,
      );

      res.json({ message: 'Password updated successfully.' });
    } catch (error) {
      console.error('Password update failed:', error);
      res.status(500).json({ error: 'Failed to update password.' });
    }
  });

  // ---------------------------------------------------------------------------
  // System Administrator Routes
  // ---------------------------------------------------------------------------

  app.get('/api/admin/stats', requireAuth, requireRole('admin'), (_req, res) => {
    try {
      const usersCount = (db.prepare(`SELECT COUNT(*) as cnt FROM users`).get() as { cnt: number }).cnt;
      const storesCount = (db.prepare(`SELECT COUNT(*) as cnt FROM stores`).get() as { cnt: number }).cnt;
      const ratingsRow = db
        .prepare(`SELECT COUNT(*) as cnt, ROUND(AVG(rating), 2) as avgRating FROM ratings`)
        .get() as { cnt: number; avgRating: number | null };

      res.json({
        totalUsers: usersCount,
        totalStores: storesCount,
        totalRatings: ratingsRow.cnt,
        averagePlatformRating: ratingsRow.avgRating,
      });
    } catch (error) {
      console.error('Failed to load admin stats:', error);
      res.status(500).json({ error: 'Failed to load dashboard statistics.' });
    }
  });

  app.get('/api/admin/users', requireAuth, requireRole('admin'), (req, res) => {
    try {
      const nameFilter = typeof req.query['name'] === 'string' ? req.query['name'].trim() : '';
      const emailFilter = typeof req.query['email'] === 'string' ? req.query['email'].trim() : '';
      const addressFilter = typeof req.query['address'] === 'string' ? req.query['address'].trim() : '';
      const roleFilter = typeof req.query['role'] === 'string' ? req.query['role'].trim() : '';
      const sortBy = typeof req.query['sortBy'] === 'string' ? req.query['sortBy'] : 'name';
      const sortDir = getSortDirection(req.query['sortDir']);

      const SORT_COLUMNS: Record<string, string> = {
        name: 'u.name COLLATE NOCASE',
        email: 'u.email COLLATE NOCASE',
        address: 'u.address COLLATE NOCASE',
        role: 'u.role',
        rating: 'storeRating',
        createdAt: 'u.created_at',
      };
      const orderColumn = SORT_COLUMNS[sortBy] ?? 'u.name COLLATE NOCASE';

      const conditions: string[] = [];
      const params: (string | number)[] = [];

      if (nameFilter) {
        conditions.push(`u.name LIKE ? ESCAPE '\\'`);
        params.push(`%${escapeLike(nameFilter)}%`);
      }
      if (emailFilter) {
        conditions.push(`u.email LIKE ? ESCAPE '\\'`);
        params.push(`%${escapeLike(emailFilter)}%`);
      }
      if (addressFilter) {
        conditions.push(`u.address LIKE ? ESCAPE '\\'`);
        params.push(`%${escapeLike(addressFilter)}%`);
      }
      if (roleFilter && isValidRole(roleFilter)) {
        conditions.push(`u.role = ?`);
        params.push(roleFilter);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const sql = `
        SELECT
          u.id,
          u.name,
          u.email,
          u.address,
          u.role,
          u.created_at as createdAt,
          CASE WHEN u.password_hash IS NOT NULL THEN 1 ELSE 0 END as hasLogin,
          CASE
            WHEN u.role = 'store_owner' THEN ROUND(AVG(r.rating), 2)
            ELSE NULL
          END as storeRating,
          CASE
            WHEN u.role = 'store_owner' THEN COUNT(r.id)
            ELSE 0
          END as storeRatingCount,
          COUNT(DISTINCT s.id) as storeCount
        FROM users u
        LEFT JOIN stores s ON s.owner_id = u.id
        LEFT JOIN ratings r ON r.store_id = s.id
        ${whereClause}
        GROUP BY u.id
        ORDER BY ${orderColumn} ${sortDir}, u.id ASC
      `;

      const rows = db.prepare(sql).all(...params);
      res.json({ users: rows });
    } catch (error) {
      console.error('Failed to list users:', error);
      res.status(500).json({ error: 'Failed to load users list.' });
    }
  });

  app.get('/api/admin/users/:id', requireAuth, requireRole('admin'), (req, res) => {
    try {
      const userId = Number(req.params['id']);
      if (!Number.isInteger(userId) || userId <= 0) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }

      const user = db
        .prepare(
          `SELECT id, name, email, address, role, created_at as createdAt,
                  CASE WHEN password_hash IS NOT NULL THEN 1 ELSE 0 END as hasLogin
           FROM users WHERE id = ?`,
        )
        .get(userId) as
        | {
            id: number;
            name: string;
            email: string;
            address: string;
            role: UserRole;
            createdAt: string;
            hasLogin: number;
          }
        | undefined;

      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      let ownedStores: unknown[] = [];
      let storeRating: number | null = null;
      let totalStoreRatings = 0;

      if (user.role === 'store_owner') {
        ownedStores = db
          .prepare(
            `SELECT
              s.id,
              s.name,
              s.email,
              s.address,
              ROUND(AVG(r.rating), 2) as averageRating,
              COUNT(r.id) as ratingCount
            FROM stores s
            LEFT JOIN ratings r ON r.store_id = s.id
            WHERE s.owner_id = ?
            GROUP BY s.id
            ORDER BY s.name COLLATE NOCASE ASC`,
          )
          .all(userId);

        const agg = db
          .prepare(
            `SELECT ROUND(AVG(r.rating), 2) as avgRating, COUNT(r.id) as cnt
             FROM stores s
             LEFT JOIN ratings r ON r.store_id = s.id
             WHERE s.owner_id = ?`,
          )
          .get(userId) as { avgRating: number | null; cnt: number };

        storeRating = agg.avgRating;
        totalStoreRatings = agg.cnt;
      }

      res.json({
        user: {
          ...user,
          storeRating,
          totalStoreRatings,
          stores: ownedStores,
        },
      });
    } catch (error) {
      console.error('Failed to load user details:', error);
      res.status(500).json({ error: 'Failed to load user details.' });
    }
  });

  app.post('/api/admin/users', requireAuth, requireRole('admin'), (req, res) => {
    try {
      const { name, email, address, password, role } = req.body ?? {};
      const nameErr = validateName(name);
      const emailErr = validateEmail(email);
      const addressErr = validateAddress(address);
      const passwordErr = validatePassword(password);
      const targetRole: unknown = role ?? 'user';

      if (nameErr || emailErr || addressErr || passwordErr) {
        res.status(400).json({
          error: nameErr || emailErr || addressErr || passwordErr,
          fieldErrors: {
            name: nameErr,
            email: emailErr,
            address: addressErr,
            password: passwordErr,
          },
        });
        return;
      }

      if (!isValidRole(targetRole)) {
        res.status(400).json({ error: 'Invalid role selected.' });
        return;
      }

      const cleanName = (name as string).trim();
      const cleanEmail = (email as string).trim().toLowerCase();
      const cleanAddress = (address as string).trim();
      const passwordHash = hashPassword(password as string);

      const existing = db
        .prepare(`SELECT id FROM users WHERE email = ?`)
        .get(cleanEmail) as { id: number } | undefined;

      if (existing) {
        res.status(409).json({ error: 'A user with this email already exists.' });
        return;
      }

      const result = db
        .prepare(
          `INSERT INTO users (name, email, password_hash, address, role)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run(cleanName, cleanEmail, passwordHash, cleanAddress, targetRole);

      const newUser = db
        .prepare(
          `SELECT id, name, email, address, role, created_at as createdAt FROM users WHERE id = ?`,
        )
        .get(Number(result.lastInsertRowid));

      res.status(201).json({ user: newUser });
    } catch (error) {
      console.error('Admin add user failed:', error);
      res.status(500).json({ error: 'Failed to create user.' });
    }
  });

  app.get('/api/admin/stores', requireAuth, requireRole('admin'), (req, res) => {
    try {
      const nameFilter = typeof req.query['name'] === 'string' ? req.query['name'].trim() : '';
      const emailFilter = typeof req.query['email'] === 'string' ? req.query['email'].trim() : '';
      const addressFilter = typeof req.query['address'] === 'string' ? req.query['address'].trim() : '';
      const minRatingRaw = req.query['minRating'];
      const minRating =
        typeof minRatingRaw === 'string' && minRatingRaw.trim() !== ''
          ? Number(minRatingRaw)
          : null;

      const sortBy = typeof req.query['sortBy'] === 'string' ? req.query['sortBy'] : 'name';
      const sortDir = getSortDirection(req.query['sortDir']);

      const SORT_COLUMNS: Record<string, string> = {
        name: 's.name COLLATE NOCASE',
        email: 's.email COLLATE NOCASE',
        address: 's.address COLLATE NOCASE',
        rating: 'COALESCE(AVG(r.rating), 0)',
        ratingCount: 'COUNT(r.id)',
        createdAt: 's.created_at',
      };
      const orderColumn = SORT_COLUMNS[sortBy] ?? 's.name COLLATE NOCASE';

      const conditions: string[] = [];
      const params: (string | number)[] = [];

      if (nameFilter) {
        conditions.push(`s.name LIKE ? ESCAPE '\\'`);
        params.push(`%${escapeLike(nameFilter)}%`);
      }
      if (emailFilter) {
        conditions.push(`s.email LIKE ? ESCAPE '\\'`);
        params.push(`%${escapeLike(emailFilter)}%`);
      }
      if (addressFilter) {
        conditions.push(`s.address LIKE ? ESCAPE '\\'`);
        params.push(`%${escapeLike(addressFilter)}%`);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      let havingClause = '';
      if (minRating !== null && Number.isFinite(minRating) && minRating >= 1 && minRating <= 5) {
        havingClause = `HAVING COALESCE(AVG(r.rating), 0) >= ?`;
        params.push(minRating);
      }

      const sql = `
        SELECT
          s.id,
          s.name,
          s.email,
          s.address,
          s.owner_id as ownerId,
          u.name as ownerName,
          u.email as ownerEmail,
          ROUND(AVG(r.rating), 2) as rating,
          COUNT(r.id) as ratingCount,
          s.created_at as createdAt
        FROM stores s
        LEFT JOIN users u ON u.id = s.owner_id
        LEFT JOIN ratings r ON r.store_id = s.id
        ${whereClause}
        GROUP BY s.id
        ${havingClause}
        ORDER BY ${orderColumn} ${sortDir}, s.id ASC
      `;

      const stores = db.prepare(sql).all(...params);
      res.json({ stores });
    } catch (error) {
      console.error('Failed to list stores:', error);
      res.status(500).json({ error: 'Failed to load stores.' });
    }
  });

  app.post('/api/admin/stores', requireAuth, requireRole('admin'), (req, res) => {
    try {
      const { name, email, address, ownerId, createOwner } = req.body ?? {};
      const nameErr = validateName(name);
      const emailErr = validateEmail(email);
      const addressErr = validateAddress(address);

      if (nameErr || emailErr || addressErr) {
        res.status(400).json({
          error: nameErr || emailErr || addressErr,
          fieldErrors: { name: nameErr, email: emailErr, address: addressErr },
        });
        return;
      }

      const cleanName = (name as string).trim();
      const cleanEmail = (email as string).trim().toLowerCase();
      const cleanAddress = (address as string).trim();

      if (createOwner && typeof createOwner === 'object') {
        const oNameErr = validateName(createOwner.name);
        const oEmailErr = validateEmail(createOwner.email);
        const oAddressErr = validateAddress(createOwner.address);
        const oPassErr = validatePassword(createOwner.password);
        if (oNameErr || oEmailErr || oAddressErr || oPassErr) {
          res.status(400).json({
            error: `Store Owner validation failed: ${oNameErr || oEmailErr || oAddressErr || oPassErr}`,
          });
          return;
        }
      }

      db.exec('BEGIN IMMEDIATE');
      try {
        const existingStore = db
          .prepare(`SELECT id FROM stores WHERE email = ?`)
          .get(cleanEmail) as { id: number } | undefined;

        if (existingStore) {
          db.exec('ROLLBACK');
          res.status(409).json({ error: 'A store with this email address already exists.' });
          return;
        }

        let resolvedOwnerId: number | null = null;

        if (createOwner && typeof createOwner === 'object') {
          const ownerEmail = (createOwner.email as string).trim().toLowerCase();
          const existingOwnerEmail = db
            .prepare(`SELECT id FROM users WHERE email = ?`)
            .get(ownerEmail) as { id: number } | undefined;
          if (existingOwnerEmail) {
            db.exec('ROLLBACK');
            res.status(409).json({ error: 'A user with the Store Owner email already exists.' });
            return;
          }

          const ownerInsert = db
            .prepare(
              `INSERT INTO users (name, email, password_hash, address, role)
               VALUES (?, ?, ?, ?, 'store_owner')`,
            )
            .run(
              (createOwner.name as string).trim(),
              ownerEmail,
              hashPassword(createOwner.password as string),
              (createOwner.address as string).trim(),
            );
          resolvedOwnerId = Number(ownerInsert.lastInsertRowid);
        } else if (ownerId !== undefined && ownerId !== null && ownerId !== '') {
          const numericOwnerId = Number(ownerId);
          if (!Number.isInteger(numericOwnerId) || numericOwnerId <= 0) {
            db.exec('ROLLBACK');
            res.status(400).json({ error: 'Invalid store owner selected.' });
            return;
          }
          const ownerRow = db
            .prepare(`SELECT id, role FROM users WHERE id = ?`)
            .get(numericOwnerId) as { id: number; role: UserRole } | undefined;
          if (!ownerRow || ownerRow.role !== 'store_owner') {
            db.exec('ROLLBACK');
            res.status(400).json({ error: 'Selected user is not a Store Owner.' });
            return;
          }
          resolvedOwnerId = ownerRow.id;
        }

        const insertResult = db
          .prepare(
            `INSERT INTO stores (name, email, address, owner_id)
             VALUES (?, ?, ?, ?)`,
          )
          .run(cleanName, cleanEmail, cleanAddress, resolvedOwnerId);

        const createdStore = db
          .prepare(
            `SELECT
              s.id, s.name, s.email, s.address, s.owner_id as ownerId,
              u.name as ownerName, NULL as rating, 0 as ratingCount, s.created_at as createdAt
             FROM stores s
             LEFT JOIN users u ON u.id = s.owner_id
             WHERE s.id = ?`,
          )
          .get(Number(insertResult.lastInsertRowid));

        db.exec('COMMIT');
        res.status(201).json({ store: createdStore });
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    } catch (error) {
      console.error('Failed to add store:', error);
      res.status(500).json({ error: 'Failed to create store.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Normal User Store Directory & Rating Routes
  // ---------------------------------------------------------------------------

  app.get('/api/stores', requireAuth, (req: AuthRequest, res) => {
    try {
      const search = typeof req.query['search'] === 'string' ? req.query['search'].trim() : '';
      const nameFilter = typeof req.query['name'] === 'string' ? req.query['name'].trim() : '';
      const addressFilter = typeof req.query['address'] === 'string' ? req.query['address'].trim() : '';
      const sortBy = typeof req.query['sortBy'] === 'string' ? req.query['sortBy'] : 'name';
      const sortDir = getSortDirection(req.query['sortDir']);

      const SORT_COLUMNS: Record<string, string> = {
        name: 's.name COLLATE NOCASE',
        address: 's.address COLLATE NOCASE',
        overallRating: 'COALESCE(AVG(r_all.rating), 0)',
        userRating: 'COALESCE(r_me.rating, 0)',
      };
      const orderColumn = SORT_COLUMNS[sortBy] ?? 's.name COLLATE NOCASE';

      const conditions: string[] = [];
      const params: (string | number)[] = [req.authUser!.id];

      if (search) {
        conditions.push(`(s.name LIKE ? ESCAPE '\\' OR s.address LIKE ? ESCAPE '\\')`);
        const likeTerm = `%${escapeLike(search)}%`;
        params.push(likeTerm, likeTerm);
      }
      if (nameFilter) {
        conditions.push(`s.name LIKE ? ESCAPE '\\'`);
        params.push(`%${escapeLike(nameFilter)}%`);
      }
      if (addressFilter) {
        conditions.push(`s.address LIKE ? ESCAPE '\\'`);
        params.push(`%${escapeLike(addressFilter)}%`);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const sql = `
        SELECT
          s.id,
          s.name,
          s.address,
          ROUND(AVG(r_all.rating), 2) as overallRating,
          COUNT(r_all.id) as ratingCount,
          r_me.rating as userRating,
          r_me.updated_at as userRatedAt
        FROM stores s
        LEFT JOIN ratings r_all ON r_all.store_id = s.id
        LEFT JOIN ratings r_me ON r_me.store_id = s.id AND r_me.user_id = ?
        ${whereClause}
        GROUP BY s.id
        ORDER BY ${orderColumn} ${sortDir}, s.id ASC
      `;

      const stores = db.prepare(sql).all(...params);
      res.json({ stores });
    } catch (error) {
      console.error('Failed to load stores directory:', error);
      res.status(500).json({ error: 'Failed to load stores.' });
    }
  });

  const submitOrUpdateRating = (req: AuthRequest, res: express.Response) => {
    try {
      const storeId = Number(req.params['storeId']);
      if (!Number.isInteger(storeId) || storeId <= 0) {
        res.status(400).json({ error: 'Invalid store ID.' });
        return;
      }

      const rawRating = req.body?.rating;
      const ratingErr = validateRating(rawRating);
      if (ratingErr) {
        res.status(400).json({ error: ratingErr });
        return;
      }

      const storeExists = db
        .prepare(`SELECT id FROM stores WHERE id = ?`)
        .get(storeId) as { id: number } | undefined;

      if (!storeExists) {
        res.status(404).json({ error: 'Store not found.' });
        return;
      }

      db.prepare(
        `INSERT INTO ratings (user_id, store_id, rating)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id, store_id) DO UPDATE SET
           rating = excluded.rating,
           updated_at = datetime('now')`,
      ).run(req.authUser!.id, storeId, rawRating);

      const updated = db
        .prepare(
          `SELECT
            s.id,
            ROUND(AVG(r_all.rating), 2) as overallRating,
            COUNT(r_all.id) as ratingCount,
            r_me.rating as userRating,
            r_me.updated_at as userRatedAt
          FROM stores s
          LEFT JOIN ratings r_all ON r_all.store_id = s.id
          LEFT JOIN ratings r_me ON r_me.store_id = s.id AND r_me.user_id = ?
          WHERE s.id = ?
          GROUP BY s.id`,
        )
        .get(req.authUser!.id, storeId);

      res.json({ store: updated });
    } catch (error) {
      console.error('Failed to submit rating:', error);
      res.status(500).json({ error: 'Failed to submit rating.' });
    }
  };

  app.post('/api/stores/:storeId/rating', requireAuth, requireRole('user'), submitOrUpdateRating);
  app.put('/api/stores/:storeId/rating', requireAuth, requireRole('user'), submitOrUpdateRating);

  // ---------------------------------------------------------------------------
  // Store Owner Dashboard Routes
  // ---------------------------------------------------------------------------

  app.get('/api/owner/dashboard', requireAuth, requireRole('store_owner'), (req: AuthRequest, res) => {
    try {
      const search = typeof req.query['search'] === 'string' ? req.query['search'].trim() : '';
      const sortBy = typeof req.query['sortBy'] === 'string' ? req.query['sortBy'] : 'updatedAt';
      const sortDir = getSortDirection(req.query['sortDir']);

      const SORT_COLUMNS: Record<string, string> = {
        name: 'u.name COLLATE NOCASE',
        email: 'u.email COLLATE NOCASE',
        address: 'u.address COLLATE NOCASE',
        storeName: 's.name COLLATE NOCASE',
        rating: 'r.rating',
        updatedAt: 'r.updated_at',
      };
      const orderColumn = SORT_COLUMNS[sortBy] ?? 'r.updated_at';

      const stores = db
        .prepare(
          `SELECT
            s.id,
            s.name,
            s.email,
            s.address,
            ROUND(AVG(r.rating), 2) as averageRating,
            COUNT(r.id) as ratingCount
          FROM stores s
          LEFT JOIN ratings r ON r.store_id = s.id
          WHERE s.owner_id = ?
          GROUP BY s.id
          ORDER BY s.name COLLATE NOCASE ASC`,
        )
        .all(req.authUser!.id);

      const summary = db
        .prepare(
          `SELECT
            ROUND(AVG(r.rating), 2) as averageRating,
            COUNT(r.id) as totalRatings
          FROM stores s
          JOIN ratings r ON r.store_id = s.id
          WHERE s.owner_id = ?`,
        )
        .get(req.authUser!.id) as { averageRating: number | null; totalRatings: number };

      const distRows = db
        .prepare(
          `SELECT r.rating as score, COUNT(*) as count
           FROM stores s
           JOIN ratings r ON r.store_id = s.id
           WHERE s.owner_id = ?
           GROUP BY r.rating`,
        )
        .all(req.authUser!.id) as { score: number; count: number }[];

      const distribution: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      for (const row of distRows) {
        if (row.score >= 1 && row.score <= 5) {
          distribution[row.score] = row.count;
        }
      }

      const params: (string | number)[] = [req.authUser!.id];
      let searchClause = '';
      if (search) {
        searchClause = `AND (u.name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR u.address LIKE ? ESCAPE '\\' OR s.name LIKE ? ESCAPE '\\')`;
        const term = `%${escapeLike(search)}%`;
        params.push(term, term, term, term);
      }

      const raters = db
        .prepare(
          `SELECT
            r.id as ratingId,
            u.id as userId,
            u.name as userName,
            u.email as userEmail,
            u.address as userAddress,
            s.id as storeId,
            s.name as storeName,
            r.rating,
            r.created_at as createdAt,
            r.updated_at as updatedAt
          FROM ratings r
          JOIN stores s ON s.id = r.store_id
          JOIN users u ON u.id = r.user_id
          WHERE s.owner_id = ?
          ${searchClause}
          ORDER BY ${orderColumn} ${sortDir}, r.id DESC`,
        )
        .all(...params);

      res.json({
        stores,
        averageRating: summary.averageRating,
        totalRatings: summary.totalRatings,
        distribution,
        raters,
      });
    } catch (error) {
      console.error('Failed to load store owner dashboard:', error);
      res.status(500).json({ error: 'Failed to load store dashboard.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Frontend Serving (Vite Dev Middleware vs Production Static Dist)
  // ---------------------------------------------------------------------------

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
