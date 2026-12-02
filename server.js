// server.ts
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import path3 from "path";
import fs3 from "fs";
import dotenv from "dotenv";

// server/db/index.ts
import fs from "fs";
import path from "path";
import pg from "pg";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { DatabaseSync } from "node:sqlite";

// src/config/tariffs.ts
var TARIFF_PLANS = [
  {
    id: "start",
    name: "\u0421\u0442\u0430\u0440\u0442",
    subtitle: "\u0414\u043B\u044F \u043E\u0434\u043D\u043E\u0433\u043E \u0441\u043A\u043B\u0430\u0434\u0430 \u0438\u043B\u0438 \u041F\u0412\u0417 \u0441 \u043F\u043E\u043B\u043D\u044B\u043C \u0441\u043C\u0435\u043D\u043D\u044B\u043C \u0441\u043E\u0441\u0442\u0430\u0432\u043E\u043C",
    scaleNote: "\u0411\u044B\u0441\u0442\u0440\u044B\u0439 \u0437\u0430\u043F\u0443\u0441\u043A \u043F\u0435\u0440\u0432\u043E\u0439 \u0442\u043E\u0447\u043A\u0438 \u0438 \u043E\u0442\u043A\u0430\u0437 \u043E\u0442 Excel",
    maxLocations: 1,
    maxStaff: 6,
    monthlyPriceRub: 1900
  },
  {
    id: "business",
    name: "\u0411\u0438\u0437\u043D\u0435\u0441",
    subtitle: "\u0414\u043B\u044F \u0441\u0435\u0442\u0438 \u0434\u043E 5 \u0442\u043E\u0447\u0435\u043A \u0438\u043B\u0438 \u043A\u0440\u0443\u043F\u043D\u043E\u0433\u043E \u0441\u043A\u043B\u0430\u0434\u0430 \u0441 \u043A\u043E\u043C\u0430\u043D\u0434\u043E\u0439 \u0434\u043E 30 \u0447\u0435\u043B\u043E\u0432\u0435\u043A",
    scaleNote: "\u041E\u043F\u0442\u0438\u043C\u0430\u043B\u044C\u043D\u044B\u0439 \u0431\u0430\u043B\u0430\u043D\u0441 \u043C\u0430\u0441\u0448\u0442\u0430\u0431\u0430 \u0438 \u0446\u0435\u043D\u044B \u0437\u0430 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0430",
    maxLocations: 5,
    maxStaff: 30,
    monthlyPriceRub: 3900,
    recommended: true
  },
  {
    id: "maximum",
    name: "\u041C\u0430\u043A\u0441\u0438\u043C\u0443\u043C",
    subtitle: "\u0414\u043B\u044F \u043A\u0440\u0443\u043F\u043D\u043E\u0439 \u0441\u0435\u0442\u0438 \u0441\u043A\u043B\u0430\u0434\u043E\u0432, \u0444\u0443\u043B\u0444\u0438\u043B\u043C\u0435\u043D\u0442\u0430 \u0438 \u0434\u0430\u0440\u043A\u0441\u0442\u043E\u0440\u043E\u0432",
    scaleNote: "\u041C\u0438\u043D\u0438\u043C\u0430\u043B\u044C\u043D\u0430\u044F \u0441\u0442\u043E\u0438\u043C\u043E\u0441\u0442\u044C \u043D\u0430 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0430 \u043F\u0440\u0438 \u0440\u043E\u0441\u0442\u0435 \u0441\u0435\u0442\u0438",
    maxLocations: 30,
    maxStaff: 150,
    monthlyPriceRub: 4900
  }
];
var BILLING_PERIODS = [
  { months: 1, label: "1 \u043C\u0435\u0441\u044F\u0446", shortLabel: "1 \u043C\u0435\u0441", discountPercent: 0 },
  { months: 3, label: "3 \u043C\u0435\u0441\u044F\u0446\u0430", shortLabel: "3 \u043C\u0435\u0441", discountPercent: 5 },
  { months: 6, label: "6 \u043C\u0435\u0441\u044F\u0446\u0435\u0432", shortLabel: "6 \u043C\u0435\u0441", discountPercent: 10 },
  { months: 12, label: "12 \u043C\u0435\u0441\u044F\u0446\u0435\u0432", shortLabel: "12 \u043C\u0435\u0441", discountPercent: 15 }
];
var TARIFF_BY_ID = {
  start: TARIFF_PLANS[0],
  business: TARIFF_PLANS[1],
  maximum: TARIFF_PLANS[2]
};
var PERIOD_BY_MONTHS = {
  1: BILLING_PERIODS[0],
  3: BILLING_PERIODS[1],
  6: BILLING_PERIODS[2],
  12: BILLING_PERIODS[3]
};
function isValidTariffId(val) {
  return val === "start" || val === "business" || val === "maximum";
}
function normalizeBillingPeriod(val) {
  const n = Number(val);
  if (n === 1 || n === 3 || n === 6 || n === 12) return n;
  return 3;
}

// server/db/orgSettings.ts
var DEFAULT_LEGACY_ORG_ID = "org-default";
async function getOrgSetting(organizationId, key, fallback) {
  try {
    const res = await db.query(
      "SELECT value FROM org_settings WHERE organization_id = $1 AND key = $2",
      [organizationId, key]
    );
    if (res.rows.length > 0 && res.rows[0].value) {
      return JSON.parse(res.rows[0].value);
    }
    if (organizationId === DEFAULT_LEGACY_ORG_ID) {
      const legacyRes = await db.query(
        "SELECT value FROM settings WHERE key = $1",
        [key]
      );
      if (legacyRes.rows.length > 0 && legacyRes.rows[0].value) {
        return JSON.parse(legacyRes.rows[0].value);
      }
    }
  } catch (err) {
    console.warn(`[OrgSettings] Failed reading (${organizationId}, ${key}):`, err);
  }
  return fallback;
}
async function setOrgSetting(organizationId, key, value) {
  const serialized = typeof value === "string" ? value : JSON.stringify(value);
  await db.query(
    `INSERT INTO org_settings (organization_id, key, value, updated_at)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
     ON CONFLICT (organization_id, key) DO UPDATE SET
       value = EXCLUDED.value,
       updated_at = CURRENT_TIMESTAMP`,
    [organizationId, key, serialized]
  );
}

// server/db/index.ts
var DatabaseService = class {
  constructor() {
    this.pgPool = null;
    this.sqliteDb = null;
    this.isPostgres = false;
    this.initialized = false;
  }
  async init() {
    if (this.initialized) return;
    const isProd = process.env.NODE_ENV === "production";
    const explicitDriver = process.env.DB_DRIVER?.toLowerCase();
    const dbUrl = process.env.DATABASE_URL;
    const mustUsePostgres = explicitDriver === "postgres" || isProd && explicitDriver !== "sqlite";
    if (mustUsePostgres || dbUrl && (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://"))) {
      if (!dbUrl) {
        console.error("[DB] APPLICATION STARTUP FAILED: PostgreSQL is required (DB_DRIVER=postgres or production), but DATABASE_URL is not set.");
        console.error("[DB] HINT: If you are deploying on Beget or hosting without PostgreSQL, set DB_DRIVER=sqlite in your .env file or environment variables.");
        process.exit(1);
      }
      try {
        console.log("[DB] Connecting to PostgreSQL database...");
        const isLocalPg = dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1") || dbUrl.includes("::1");
        const forceSsl = process.env.DB_SSL === "true" || dbUrl.includes("sslmode=require");
        const disableSsl = process.env.DB_SSL === "false" || dbUrl.includes("sslmode=disable");
        const useSsl = forceSsl || isProd && !isLocalPg && !disableSsl;
        this.pgPool = new pg.Pool({
          connectionString: dbUrl,
          max: 20,
          idleTimeoutMillis: 3e4,
          connectionTimeoutMillis: 5e3,
          ssl: useSsl ? { rejectUnauthorized: false } : void 0
        });
        const client = await this.pgPool.connect();
        client.release();
        this.isPostgres = true;
        this.initialized = true;
        console.log("[DB] Connected to PostgreSQL successfully.");
        await this.runPgMigrations();
        await this.seedTariffs();
        await this.seedInitialData();
        await this.runSaasMigrationBackfill();
        return;
      } catch (err) {
        console.error("[DB] APPLICATION STARTUP FAILED: PostgreSQL connection unavailable:", err.message);
        if (mustUsePostgres) {
          console.error("[DB] Fatal: Silent fallback to SQLite is prohibited in production or when DB_DRIVER=postgres.");
          process.exit(1);
        }
        console.warn("[DB] Development mode fallback: Starting local SQLite database...");
      }
    }
    if (isProd && explicitDriver !== "sqlite") {
      console.error("[DB] APPLICATION STARTUP FAILED: SQLite is not allowed in production without explicit DB_DRIVER=sqlite.");
      process.exit(1);
    }
    console.log("[DB] Initializing local relational database (SQLite 3.51 engine)...");
    const dataDir = path.resolve(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = process.env.SQLITE_PATH ? path.resolve(process.env.SQLITE_PATH) : path.join(dataDir, "pvz_relational.sqlite");
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.openSqliteWithRecovery(dbPath);
    this.isPostgres = false;
    this.initialized = true;
    await this.runSqliteMigrations();
    await this.seedTariffs();
    await this.seedInitialData();
    await this.runSaasMigrationBackfill();
    this.checkpointSqlite("TRUNCATE");
    console.log("[DB] Relational SQLite database initialized at:", dbPath);
  }
  configureSqlitePragmas(conn) {
    conn.exec("PRAGMA busy_timeout = 5000;");
    conn.exec("PRAGMA foreign_keys = ON;");
    conn.exec("PRAGMA journal_mode = WAL;");
    conn.exec("PRAGMA synchronous = NORMAL;");
  }
  openSqliteWithRecovery(dbPath) {
    let conn = new DatabaseSync(dbPath);
    try {
      this.configureSqlitePragmas(conn);
      const check = conn.prepare("PRAGMA quick_check;").get();
      if (check?.quick_check !== "ok") {
        throw new Error(`SQLite quick_check failed: ${check?.quick_check || "unknown"}`);
      }
      const integrity = conn.prepare("PRAGMA integrity_check(1);").get();
      if (integrity?.integrity_check !== "ok") {
        throw new Error(`SQLite integrity_check failed: ${integrity?.integrity_check || "unknown"}`);
      }
      this.sqliteDb = conn;
      return;
    } catch (err) {
      console.warn("[DB] SQLite integrity warning on startup, attempting automatic repair:", err.message);
      try {
        conn.close();
      } catch {
      }
    }
    const backupDir = path.resolve(process.cwd(), "backups");
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }
    const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
    for (const suffix of ["", "-wal", "-shm"]) {
      const src = `${dbPath}${suffix}`;
      if (fs.existsSync(src)) {
        try {
          fs.copyFileSync(src, path.join(backupDir, `corrupt_${stamp}.sqlite${suffix}`));
        } catch {
        }
      }
    }
    const tempPath = `${dbPath}.repaired.${process.pid}`;
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    let salvagedTables = [];
    try {
      const reader = new DatabaseSync(dbPath);
      const tables = reader.prepare("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND sql IS NOT NULL").all();
      for (const tbl of tables) {
        try {
          const rows = reader.prepare(`SELECT * FROM "${tbl.name}"`).all();
          salvagedTables.push({ name: tbl.name, sql: tbl.sql, rows });
        } catch (tErr) {
          console.warn(`[DB] Skipping unreadable table during recovery (${tbl.name}):`, tErr.message);
        }
      }
      reader.close();
    } catch (readErr) {
      console.warn("[DB] Unable to read existing tables during SQLite recovery, rebuilding fresh DB:", readErr.message);
    }
    const fresh = new DatabaseSync(tempPath);
    fresh.exec("PRAGMA busy_timeout = 5000;");
    fresh.exec("PRAGMA foreign_keys = OFF;");
    for (const tbl of salvagedTables) {
      try {
        fresh.exec(tbl.sql);
        if (tbl.rows.length > 0) {
          const cols = Object.keys(tbl.rows[0]);
          const placeholders = cols.map(() => "?").join(", ");
          const insert = fresh.prepare(`INSERT OR IGNORE INTO "${tbl.name}" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${placeholders})`);
          fresh.exec("BEGIN");
          for (const row of tbl.rows) {
            insert.run(...cols.map((c) => row[c]));
          }
          fresh.exec("COMMIT");
        }
      } catch (copyErr) {
        try {
          fresh.exec("ROLLBACK");
        } catch {
        }
        console.warn(`[DB] Partial recovery warning for ${tbl.name}:`, copyErr.message);
      }
    }
    fresh.exec("PRAGMA wal_checkpoint(TRUNCATE);");
    fresh.close();
    for (const suffix of ["-wal", "-shm"]) {
      const stale = `${dbPath}${suffix}`;
      if (fs.existsSync(stale)) {
        try {
          fs.unlinkSync(stale);
        } catch {
        }
      }
    }
    fs.renameSync(tempPath, dbPath);
    conn = new DatabaseSync(dbPath);
    this.configureSqlitePragmas(conn);
    this.sqliteDb = conn;
    console.log(`[DB] SQLite database repaired automatically (${salvagedTables.length} tables salvaged).`);
  }
  checkpointSqlite(mode = "PASSIVE") {
    if (!this.sqliteDb || this.isPostgres) return;
    try {
      this.sqliteDb.exec(`PRAGMA wal_checkpoint(${mode});`);
    } catch (err) {
      console.warn("[DB] SQLite WAL checkpoint notice:", err.message);
    }
  }
  // Versioned PostgreSQL migrations (Requirement 2 & 40)
  async runPgMigrations() {
    if (!this.pgPool) return;
    await this.pgPool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        version VARCHAR(50) UNIQUE NOT NULL,
        applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    const migrationsDir = path.resolve(process.cwd(), "migrations");
    if (!fs.existsSync(migrationsDir)) return;
    const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files) {
      const version = file.replace(/\.sql$/, "");
      const checkRes = await this.pgPool.query("SELECT 1 FROM schema_migrations WHERE version = $1", [version]);
      if (checkRes.rows.length === 0) {
        console.log(`[DB Migration] Applying PostgreSQL migration: ${file}...`);
        const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
        const client = await this.pgPool.connect();
        try {
          await client.query("BEGIN");
          await client.query(sql);
          await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [version]);
          await client.query("COMMIT");
          console.log(`[DB Migration] Migration ${file} successfully applied.`);
        } catch (mErr) {
          await client.query("ROLLBACK");
          console.error(`[DB Migration] Failed applying migration ${file}:`, mErr);
          throw mErr;
        } finally {
          client.release();
        }
      }
    }
    try {
      await this.pgPool.query("ALTER TABLE users ADD COLUMN is_senior BOOLEAN DEFAULT FALSE;");
    } catch {
    }
    try {
      await this.pgPool.query("ALTER TABLE users ADD COLUMN password_plain TEXT;");
    } catch {
    }
    try {
      await this.pgPool.query(`
        CREATE TABLE IF NOT EXISTS push_subscriptions (
          id VARCHAR(64) PRIMARY KEY,
          user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          endpoint TEXT UNIQUE NOT NULL,
          keys_p256dh TEXT NOT NULL,
          keys_auth TEXT NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);
      await this.pgPool.query(`
        CREATE TABLE IF NOT EXISTS scheduled_notifications (
          id VARCHAR(64) PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          text TEXT NOT NULL,
          schedule_type VARCHAR(20) NOT NULL,
          time_of_day VARCHAR(5) NOT NULL,
          target_role VARCHAR(50) NOT NULL,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS shift_swaps (
          id VARCHAR(64) PRIMARY KEY,
          date VARCHAR(10) NOT NULL,
          shift_type VARCHAR(30) NOT NULL DEFAULT 'standard',
          location VARCHAR(30) NOT NULL,
          requester_id VARCHAR(64) NOT NULL,
          requester_name VARCHAR(100) NOT NULL,
          candidate_id VARCHAR(64),
          candidate_name VARCHAR(100),
          reason TEXT,
          status VARCHAR(30) NOT NULL DEFAULT 'open',
          resolved_at TIMESTAMP WITH TIME ZONE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);
    } catch (dbErr) {
      console.error("[DB] Error creating Postgres push/schedule tables:", dbErr);
    }
    const pgWarehouseCols = [
      "ALTER TABLE checkins ADD COLUMN IF NOT EXISTS check_out_at TEXT;",
      "ALTER TABLE checkins ADD COLUMN IF NOT EXISTS worked_hours REAL;",
      "ALTER TABLE checkins ADD COLUMN IF NOT EXISTS break_minutes INTEGER DEFAULT 60;",
      "ALTER TABLE checkins ADD COLUMN IF NOT EXISTS qr_verified BOOLEAN DEFAULT FALSE;",
      "ALTER TABLE checkins ADD COLUMN IF NOT EXISTS geo_verified BOOLEAN DEFAULT FALSE;",
      "ALTER TABLE checkins ADD COLUMN IF NOT EXISTS zone TEXT;",
      "ALTER TABLE checkins ADD COLUMN IF NOT EXISTS notes TEXT;",
      "ALTER TABLE locations ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;",
      "ALTER TABLE locations ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;",
      "ALTER TABLE locations ADD COLUMN IF NOT EXISTS radius_meters INTEGER DEFAULT 300;",
      "ALTER TABLE locations ADD COLUMN IF NOT EXISTS qr_secret TEXT;",
      "ALTER TABLE locations ADD COLUMN IF NOT EXISTS zones TEXT;",
      "ALTER TABLE users ADD COLUMN IF NOT EXISTS position TEXT;",
      "ALTER TABLE users ADD COLUMN IF NOT EXISTS pay_type VARCHAR(20) DEFAULT 'hourly';",
      "ALTER TABLE users ADD COLUMN IF NOT EXISTS hourly_rate REAL DEFAULT 350;",
      "ALTER TABLE users ADD COLUMN IF NOT EXISTS shift_rate REAL DEFAULT 3500;",
      "ALTER TABLE users ADD COLUMN IF NOT EXISTS night_rate REAL DEFAULT 0;",
      "ALTER TABLE notifications ADD COLUMN IF NOT EXISTS to_all BOOLEAN DEFAULT FALSE;",
      "ALTER TABLE notifications ADD COLUMN IF NOT EXISTS location TEXT;",
      "ALTER TABLE notifications ALTER COLUMN user_id DROP NOT NULL;",
      "ALTER TABLE notifications ALTER COLUMN location TYPE TEXT;",
      "ALTER TABLE locations ALTER COLUMN code TYPE VARCHAR(50);",
      "ALTER TABLE checkins ALTER COLUMN location_code TYPE VARCHAR(50);"
    ];
    for (const sql of pgWarehouseCols) {
      try {
        await this.pgPool.query(sql);
      } catch {
      }
    }
    try {
      await this.pgPool.query(`
        DELETE FROM checkins a
        USING checkins b
        WHERE a.user_id = b.user_id
          AND a.date = b.date
          AND (
            a.checked_in_at < b.checked_in_at
            OR (a.checked_in_at = b.checked_in_at AND a.ctid < b.ctid)
          );
      `);
      await this.pgPool.query(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_checkins_user_date_unique ON checkins(user_id, date);"
      );
    } catch (uqErr) {
      console.warn("[DB] Notice ensuring Postgres checkins uniqueness:", uqErr);
    }
  }
  // Relational SQLite migrations matching PostgreSQL structure
  async runSqliteMigrations() {
    if (!this.sqliteDb) return;
    this.sqliteDb.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        version TEXT UNIQUE NOT NULL,
        applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS locations (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        address TEXT,
        active INTEGER DEFAULT 1,
        is_archived INTEGER DEFAULT 0,
        archived_at DATETIME,
        contact_phone TEXT,
        notes TEXT,
        assigned_staff_ids TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        login TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'employee',
        status TEXT NOT NULL DEFAULT 'active',
        is_part_time INTEGER DEFAULT 0,
        is_senior INTEGER DEFAULT 0,
        telegram_username TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS user_locations (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
        PRIMARY KEY (user_id, location_id)
      );

      CREATE TABLE IF NOT EXISTS checkins (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        location_code TEXT NOT NULL,
        shift_type TEXT NOT NULL DEFAULT 'standard',
        date TEXT NOT NULL,
        checked_in_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        notes TEXT,
        edit_count INTEGER DEFAULT 0,
        base_rate REAL,
        UNIQUE(user_id, date)
      );

      CREATE TABLE IF NOT EXISTS sales (
        id TEXT PRIMARY KEY,
        checkin_id TEXT UNIQUE NOT NULL REFERENCES checkins(id) ON DELETE RESTRICT,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        date TEXT NOT NULL,
        photo_cash REAL DEFAULT 0.00,
        photo_card REAL DEFAULT 0.00,
        print_cash REAL DEFAULT 0.00,
        print_card REAL DEFAULT 0.00,
        lamination_cash REAL DEFAULT 0.00,
        lamination_card REAL DEFAULT 0.00,
        total REAL NOT NULL DEFAULT 0.00,
        bonus REAL NOT NULL DEFAULT 0.00,
        submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        from_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        message TEXT NOT NULL,
        is_read INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
        to_all INTEGER DEFAULT 0,
        title TEXT NOT NULL,
        text TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'system',
        location TEXT,
        source TEXT,
        is_read INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS applications (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        telegram_username TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        note TEXT,
        assigned_login TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS bot_logs (
        id TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        initiated_by TEXT NOT NULL,
        status TEXT NOT NULL,
        details TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        action TEXT NOT NULL,
        entity TEXT NOT NULL,
        entity_id TEXT,
        ip TEXT,
        user_agent TEXT,
        details TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT UNIQUE NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        expires_at DATETIME NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS push_subscriptions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        endpoint TEXT UNIQUE NOT NULL,
        keys_p256dh TEXT NOT NULL,
        keys_auth TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS scheduled_notifications (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        text TEXT NOT NULL,
        schedule_type TEXT NOT NULL,
        time_of_day TEXT NOT NULL,
        target_role TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS checkin_cancellations (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL,
        date VARCHAR(10) NOT NULL,
        cancelled_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS shift_swaps (
        id TEXT PRIMARY KEY,
        date TEXT NOT NULL,
        shift_type TEXT NOT NULL DEFAULT 'standard',
        location TEXT NOT NULL,
        requester_id TEXT NOT NULL,
        requester_name TEXT NOT NULL,
        candidate_id TEXT,
        candidate_name TEXT,
        reason TEXT,
        status TEXT NOT NULL DEFAULT 'open',
        resolved_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_users_login ON users(login);
      CREATE INDEX IF NOT EXISTS idx_checkins_date ON checkins(date);
      CREATE INDEX IF NOT EXISTS idx_checkins_user ON checkins(user_id);
      CREATE INDEX IF NOT EXISTS idx_cancellations_user_date ON checkin_cancellations(user_id, date);
      CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(date);
      CREATE INDEX IF NOT EXISTS idx_sessions_hash ON sessions(token_hash);
      CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
    `);
    const checkinColumns = [
      "ALTER TABLE checkins ADD COLUMN check_out_at TEXT;",
      "ALTER TABLE checkins ADD COLUMN worked_hours REAL;",
      "ALTER TABLE checkins ADD COLUMN break_minutes INTEGER DEFAULT 60;",
      "ALTER TABLE checkins ADD COLUMN qr_verified INTEGER DEFAULT 0;",
      "ALTER TABLE checkins ADD COLUMN geo_verified INTEGER DEFAULT 0;",
      "ALTER TABLE checkins ADD COLUMN zone TEXT;",
      "ALTER TABLE checkins ADD COLUMN notes TEXT;"
    ];
    for (const sql of checkinColumns) {
      try {
        this.sqliteDb.exec(sql);
      } catch {
      }
    }
    const locationColumns = [
      "ALTER TABLE locations ADD COLUMN latitude REAL;",
      "ALTER TABLE locations ADD COLUMN longitude REAL;",
      "ALTER TABLE locations ADD COLUMN radius_meters INTEGER DEFAULT 300;",
      "ALTER TABLE locations ADD COLUMN qr_secret TEXT;",
      "ALTER TABLE locations ADD COLUMN zones TEXT;"
    ];
    for (const sql of locationColumns) {
      try {
        this.sqliteDb.exec(sql);
      } catch {
      }
    }
    const userColumns = [
      "ALTER TABLE users ADD COLUMN position TEXT;",
      'ALTER TABLE users ADD COLUMN pay_type TEXT DEFAULT "hourly";',
      "ALTER TABLE users ADD COLUMN hourly_rate REAL DEFAULT 350;",
      "ALTER TABLE users ADD COLUMN shift_rate REAL DEFAULT 3500;",
      "ALTER TABLE users ADD COLUMN night_rate REAL DEFAULT 0;"
    ];
    for (const sql of userColumns) {
      try {
        this.sqliteDb.exec(sql);
      } catch {
      }
    }
    try {
      this.sqliteDb.exec("ALTER TABLE users ADD COLUMN is_senior INTEGER DEFAULT 0;");
    } catch {
    }
    try {
      this.sqliteDb.exec("ALTER TABLE users ADD COLUMN password_plain TEXT;");
    } catch {
    }
    try {
      this.sqliteDb.exec("ALTER TABLE checkins ADD COLUMN edit_count INTEGER DEFAULT 0;");
    } catch {
    }
    try {
      this.sqliteDb.exec("ALTER TABLE checkins ADD COLUMN base_rate REAL;");
    } catch {
    }
    try {
      this.sqliteDb.exec(`
        DELETE FROM sales
        WHERE checkin_id IN (
          SELECT c1.id FROM checkins c1
          JOIN checkins c2
            ON c1.user_id = c2.user_id
           AND c1.date = c2.date
           AND (
             COALESCE(c1.checked_in_at, '') < COALESCE(c2.checked_in_at, '')
             OR (COALESCE(c1.checked_in_at, '') = COALESCE(c2.checked_in_at, '') AND c1.rowid < c2.rowid)
           )
        );
        DELETE FROM checkins
        WHERE id IN (
          SELECT c1.id FROM checkins c1
          JOIN checkins c2
            ON c1.user_id = c2.user_id
           AND c1.date = c2.date
           AND (
             COALESCE(c1.checked_in_at, '') < COALESCE(c2.checked_in_at, '')
             OR (COALESCE(c1.checked_in_at, '') = COALESCE(c2.checked_in_at, '') AND c1.rowid < c2.rowid)
           )
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_checkins_user_date_unique ON checkins(user_id, date);
      `);
    } catch (uqErr) {
      console.warn("[DB] Notice ensuring SQLite checkins uniqueness:", uqErr);
    }
    try {
      const existingCols = /* @__PURE__ */ new Set();
      const rows = this.sqliteDb.prepare("PRAGMA table_info(locations)").all();
      rows.forEach((r) => existingCols.add(r.name));
      const locColsToAdd = [
        { name: "address", type: "TEXT" },
        { name: "active", type: "INTEGER DEFAULT 1" },
        { name: "is_archived", type: "INTEGER DEFAULT 0" },
        { name: "archived_at", type: "TEXT" },
        { name: "contact_phone", type: "TEXT" },
        { name: "notes", type: "TEXT" },
        { name: "assigned_staff_ids", type: "TEXT" },
        { name: "created_at", type: "TEXT" },
        { name: "updated_at", type: "TEXT" }
      ];
      for (const col of locColsToAdd) {
        if (!existingCols.has(col.name)) {
          this.sqliteDb.exec(`ALTER TABLE locations ADD COLUMN ${col.name} ${col.type};`);
        }
      }
    } catch (colErr) {
      console.warn("[DB] Notice ensuring locations columns:", colErr);
    }
    this.sqliteDb.exec(`
      CREATE TABLE IF NOT EXISTS organizations (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        slug TEXT UNIQUE,
        inn TEXT,
        timezone TEXT NOT NULL DEFAULT 'Europe/Moscow',
        owner_user_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS organization_members (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        org_role TEXT NOT NULL DEFAULT 'employee',
        status TEXT NOT NULL DEFAULT 'active',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (organization_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS tariffs (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        max_locations INTEGER NOT NULL,
        max_staff INTEGER NOT NULL,
        monthly_price_rub INTEGER NOT NULL,
        features_config TEXT,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS subscriptions (
        id TEXT PRIMARY KEY,
        organization_id TEXT UNIQUE NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        tariff_id TEXT NOT NULL REFERENCES tariffs(id),
        status TEXT NOT NULL DEFAULT 'trial',
        billing_period_months INTEGER NOT NULL DEFAULT 1,
        trial_started_at TEXT,
        trial_ends_at TEXT,
        current_period_start TEXT,
        current_period_end TEXT,
        trial_day4_notified_at TEXT,
        expired_notified_at TEXT,
        selected_tariff_id TEXT,
        selected_period_months INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS subscription_history (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
        previous_status TEXT,
        new_status TEXT NOT NULL,
        tariff_id TEXT NOT NULL,
        billing_period_months INTEGER NOT NULL DEFAULT 1,
        reason TEXT NOT NULL,
        actor_user_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        tariff_id TEXT NOT NULL REFERENCES tariffs(id),
        period_months INTEGER NOT NULL DEFAULT 1,
        discount_percent INTEGER NOT NULL DEFAULT 0,
        amount_rub REAL NOT NULL,
        payment_method TEXT NOT NULL,
        provider TEXT NOT NULL,
        provider_payment_id TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        confirmation_url TEXT,
        invoice_number TEXT,
        company_requisites TEXT,
        metadata TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        paid_at TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS payment_events (
        id TEXT PRIMARY KEY,
        provider TEXT NOT NULL,
        external_event_id TEXT UNIQUE NOT NULL,
        payment_id TEXT REFERENCES payments(id) ON DELETE SET NULL,
        event_type TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        signature_valid INTEGER NOT NULL DEFAULT 0,
        processed_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS org_settings (
        organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (organization_id, key)
      );

      CREATE TABLE IF NOT EXISTS contact_leads (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        contact TEXT NOT NULL,
        topic TEXT NOT NULL,
        message TEXT NOT NULL,
        consent_accepted INTEGER NOT NULL DEFAULT 1,
        ip TEXT,
        status TEXT NOT NULL DEFAULT 'new',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
    const saasAlterCols = [
      "ALTER TABLE users ADD COLUMN email TEXT;",
      "ALTER TABLE users ADD COLUMN phone TEXT;",
      "ALTER TABLE users ADD COLUMN active_organization_id TEXT;",
      "ALTER TABLE users ADD COLUMN consent_privacy_at TEXT;",
      "ALTER TABLE users ADD COLUMN consent_terms_at TEXT;",
      "ALTER TABLE locations ADD COLUMN organization_id TEXT;",
      "ALTER TABLE checkins ADD COLUMN organization_id TEXT;",
      "ALTER TABLE checkin_cancellations ADD COLUMN organization_id TEXT;",
      "ALTER TABLE sales ADD COLUMN organization_id TEXT;",
      "ALTER TABLE messages ADD COLUMN organization_id TEXT;",
      "ALTER TABLE notifications ADD COLUMN organization_id TEXT;",
      "ALTER TABLE applications ADD COLUMN organization_id TEXT;",
      "ALTER TABLE bot_logs ADD COLUMN organization_id TEXT;",
      "ALTER TABLE audit_logs ADD COLUMN organization_id TEXT;",
      "ALTER TABLE shift_swaps ADD COLUMN organization_id TEXT;",
      "ALTER TABLE scheduled_notifications ADD COLUMN organization_id TEXT;",
      "ALTER TABLE push_subscriptions ADD COLUMN organization_id TEXT;",
      "ALTER TABLE users ADD COLUMN platform_role TEXT;",
      "ALTER TABLE payments ADD COLUMN promo_code TEXT;",
      "ALTER TABLE payments ADD COLUMN promo_discount_rub REAL DEFAULT 0;",
      "ALTER TABLE audit_logs ADD COLUMN category TEXT;",
      "ALTER TABLE audit_logs ADD COLUMN old_value TEXT;",
      "ALTER TABLE audit_logs ADD COLUMN new_value TEXT;",
      "ALTER TABLE audit_logs ADD COLUMN admin_user_id TEXT;"
    ];
    for (const sql of saasAlterCols) {
      try {
        this.sqliteDb.exec(sql);
      } catch {
      }
    }
    this.sqliteDb.exec(`
      CREATE TABLE IF NOT EXISTS pricing_history (
        id TEXT PRIMARY KEY,
        admin_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        tariff_id TEXT,
        change_type TEXT NOT NULL,
        old_value TEXT,
        new_value TEXT,
        note TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS promo_codes (
        id TEXT PRIMARY KEY,
        code TEXT UNIQUE NOT NULL,
        discount_percent INTEGER NOT NULL,
        expires_at TEXT,
        max_uses INTEGER,
        used_count INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS support_tickets (
        id TEXT PRIMARY KEY,
        organization_id TEXT REFERENCES organizations(id) ON DELETE SET NULL,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        contact_lead_id TEXT,
        requester_name TEXT NOT NULL,
        requester_contact TEXT NOT NULL,
        topic TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'app',
        status TEXT NOT NULL DEFAULT 'new',
        unread_for_admin INTEGER NOT NULL DEFAULT 1,
        unread_for_client INTEGER NOT NULL DEFAULT 0,
        assigned_admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        last_message_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS support_messages (
        id TEXT PRIMARY KEY,
        ticket_id TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
        author_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        author_type TEXT NOT NULL DEFAULT 'client',
        author_name TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
    this.sqliteDb.exec(`
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
      CREATE INDEX IF NOT EXISTS idx_users_active_org ON users(active_organization_id);
      CREATE INDEX IF NOT EXISTS idx_users_platform_role ON users(platform_role);
      CREATE INDEX IF NOT EXISTS idx_org_members_org ON organization_members(organization_id);
      CREATE INDEX IF NOT EXISTS idx_org_members_user ON organization_members(user_id);
      CREATE INDEX IF NOT EXISTS idx_locations_org ON locations(organization_id);
      CREATE INDEX IF NOT EXISTS idx_checkins_org_date ON checkins(organization_id, date);
      CREATE INDEX IF NOT EXISTS idx_sales_org_date ON sales(organization_id, date);
      CREATE INDEX IF NOT EXISTS idx_notifications_org ON notifications(organization_id);
      CREATE INDEX IF NOT EXISTS idx_shift_swaps_org_date ON shift_swaps(organization_id, date);
      CREATE INDEX IF NOT EXISTS idx_payments_org ON payments(organization_id);
      CREATE INDEX IF NOT EXISTS idx_promo_codes_code ON promo_codes(code);
      CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);
      CREATE INDEX IF NOT EXISTS idx_support_tickets_org ON support_tickets(organization_id);
      CREATE INDEX IF NOT EXISTS idx_support_tickets_lead ON support_tickets(contact_lead_id);
      CREATE INDEX IF NOT EXISTS idx_support_messages_ticket ON support_messages(ticket_id);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_category ON audit_logs(category);
      CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
    `);
  }
  async seedTariffs() {
    for (const plan of TARIFF_PLANS) {
      await this.query(
        `INSERT INTO tariffs (id, name, max_locations, max_staff, monthly_price_rub, features_config, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, TRUE)
         ON CONFLICT (id) DO NOTHING`,
        [
          plan.id,
          plan.name,
          plan.maxLocations,
          plan.maxStaff,
          plan.monthlyPriceRub,
          JSON.stringify({ subtitle: plan.subtitle, scaleNote: plan.scaleNote })
        ]
      );
    }
    await this.query(
      `INSERT INTO settings (key, value)
       VALUES ('platform_period_discounts', $1)
       ON CONFLICT (key) DO NOTHING`,
      [JSON.stringify({ 1: 0, 3: 5, 6: 10, 12: 15 })]
    );
  }
  // Seed default data if tables are empty
  async seedInitialData() {
    const adminRows = await this.query("SELECT id FROM users WHERE role = $1", ["manager"]);
    if (adminRows.rows.length === 0) {
      console.log("[DB] Seeding default manager with secure bcrypt password hash...");
      const adminId = "usr-admin-manager";
      const initialPassword = process.env.INITIAL_ADMIN_PASSWORD || "7222";
      const salt = bcrypt.genSaltSync(10);
      const passwordHash = bcrypt.hashSync(initialPassword, salt);
      await this.query(
        `INSERT INTO users (id, login, password_hash, name, role, status, is_part_time, telegram_username)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [adminId, "+79266137222", passwordHash, "\u041D\u0430\u0447\u0430\u043B\u044C\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430 (Admin)", "manager", "active", false, "David_Sha"]
      );
    } else {
      await this.query("UPDATE users SET name = '\u041D\u0430\u0447\u0430\u043B\u044C\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430 (Admin)' WHERE role = 'manager' AND name LIKE '%\u0420\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u041F\u0412\u0417%'");
    }
    const platformEmail = (process.env.PLATFORM_ADMIN_EMAIL || "").trim().toLowerCase();
    const platformPass = (process.env.PLATFORM_ADMIN_PASSWORD || "").trim();
    if (platformEmail) {
      const existingPlatform = await this.query(
        "SELECT id FROM users WHERE LOWER(COALESCE(email, '')) = LOWER($1) OR LOWER(login) = LOWER($1) LIMIT 1",
        [platformEmail]
      );
      if (existingPlatform.rows.length > 0) {
        await this.query(
          "UPDATE users SET platform_role = 'super_admin', updated_at = CURRENT_TIMESTAMP WHERE id = $1",
          [existingPlatform.rows[0].id]
        );
      } else if (platformPass.length >= 6) {
        const salt = bcrypt.genSaltSync(10);
        const passwordHash = bcrypt.hashSync(platformPass, salt);
        await this.query(
          `INSERT INTO users (id, login, email, password_hash, name, role, platform_role, status, is_part_time)
           VALUES ($1, $2, $2, $3, '\u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446 \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B SKLADIN', 'manager', 'super_admin', 'active', FALSE)`,
          [`adm-${uuidv4()}`, platformEmail, passwordHash]
        );
      }
    }
  }
  // Non-destructive backfill linking existing legacy single-tenant records to org-default
  async runSaasMigrationBackfill() {
    try {
      const legacyAdminRes = await this.query(
        "SELECT id FROM users WHERE id = 'usr-admin-manager'"
      );
      const unScopedLocs = await this.query(
        "SELECT COUNT(*) as count FROM locations WHERE organization_id IS NULL"
      );
      const hasLegacyData = legacyAdminRes.rows.length > 0 || Number(unScopedLocs.rows[0]?.count || 0) > 0;
      if (!hasLegacyData) {
        return;
      }
      const existingOrg = await this.query(
        "SELECT id FROM organizations WHERE id = $1",
        [DEFAULT_LEGACY_ORG_ID]
      );
      if (existingOrg.rows.length === 0) {
        await this.query(
          `INSERT INTO organizations (id, name, slug, timezone, owner_user_id)
           VALUES ($1, $2, $3, 'Europe/Moscow', $4)`,
          [DEFAULT_LEGACY_ORG_ID, "SKLADIN \u041E\u0441\u043D\u043E\u0432\u043D\u0430\u044F \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044F", "default", legacyAdminRes.rows[0]?.id || null]
        );
      }
      if (legacyAdminRes.rows.length > 0) {
        await this.query(
          `UPDATE users
           SET active_organization_id = COALESCE(active_organization_id, $1)
           WHERE id = 'usr-admin-manager'`,
          [DEFAULT_LEGACY_ORG_ID]
        );
        await this.query(
          `INSERT INTO organization_members (id, organization_id, user_id, org_role, status)
           VALUES ($1, $2, $3, 'owner', 'active')
           ON CONFLICT (organization_id, user_id) DO NOTHING`,
          [`mem-${uuidv4()}`, DEFAULT_LEGACY_ORG_ID, "usr-admin-manager"]
        );
      }
      const legacyEmployees = await this.query(
        "SELECT id, status FROM users WHERE role = 'employee' AND active_organization_id IS NULL"
      );
      for (const emp of legacyEmployees.rows) {
        await this.query(
          "UPDATE users SET active_organization_id = $1 WHERE id = $2",
          [DEFAULT_LEGACY_ORG_ID, emp.id]
        );
        await this.query(
          `INSERT INTO organization_members (id, organization_id, user_id, org_role, status)
           VALUES ($1, $2, $3, 'employee', $4)
           ON CONFLICT (organization_id, user_id) DO NOTHING`,
          [`mem-${uuidv4()}`, DEFAULT_LEGACY_ORG_ID, emp.id, emp.status === "active" ? "active" : "archived"]
        );
      }
      const orgScopedTables = [
        "locations",
        "checkins",
        "checkin_cancellations",
        "sales",
        "messages",
        "notifications",
        "applications",
        "bot_logs",
        "audit_logs",
        "shift_swaps",
        "scheduled_notifications",
        "push_subscriptions"
      ];
      for (const tbl of orgScopedTables) {
        await this.query(
          `UPDATE ${tbl} SET organization_id = $1 WHERE organization_id IS NULL`,
          [DEFAULT_LEGACY_ORG_ID]
        );
      }
      const legacySettings = await this.query(
        "SELECT key, value FROM settings"
      );
      for (const row of legacySettings.rows) {
        await this.query(
          `INSERT INTO org_settings (organization_id, key, value)
           VALUES ($1, $2, $3)
           ON CONFLICT (organization_id, key) DO NOTHING`,
          [DEFAULT_LEGACY_ORG_ID, row.key, row.value]
        );
      }
      const subRes = await this.query(
        "SELECT id FROM subscriptions WHERE organization_id = $1",
        [DEFAULT_LEGACY_ORG_ID]
      );
      if (subRes.rows.length === 0) {
        const now = /* @__PURE__ */ new Date();
        const yearLater = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1e3);
        const subId = `sub-${uuidv4()}`;
        await this.query(
          `INSERT INTO subscriptions (
             id, organization_id, tariff_id, status, billing_period_months,
             current_period_start, current_period_end, selected_tariff_id, selected_period_months
           ) VALUES ($1, $2, 'maximum', 'active', 12, $3, $4, 'maximum', 12)`,
          [subId, DEFAULT_LEGACY_ORG_ID, now.toISOString(), yearLater.toISOString()]
        );
        await this.query(
          `INSERT INTO subscription_history (
             id, organization_id, subscription_id, previous_status, new_status,
             tariff_id, billing_period_months, reason
           ) VALUES ($1, $2, $3, NULL, 'active', 'maximum', 12, 'LEGACY_ORG_MIGRATION')`,
          [`subh-${uuidv4()}`, DEFAULT_LEGACY_ORG_ID, subId]
        );
      }
      const unlinkedLeads = await this.query(
        `SELECT cl.id, cl.name, cl.contact, cl.topic, cl.message, cl.status, cl.created_at
         FROM contact_leads cl
         LEFT JOIN support_tickets st ON st.contact_lead_id = cl.id
         WHERE st.id IS NULL`
      );
      for (const lead of unlinkedLeads.rows) {
        const ticketId = `tkt-${uuidv4()}`;
        const mappedStatus = lead.status === "closed" ? "closed" : "new";
        await this.query(
          `INSERT INTO support_tickets (
             id, contact_lead_id, requester_name, requester_contact, topic, source, status,
             unread_for_admin, unread_for_client, last_message_at, created_at, updated_at
           ) VALUES ($1, $2, $3, $4, $5, 'contacts', $6, $7, FALSE, $8, $8, $8)`,
          [
            ticketId,
            lead.id,
            lead.name,
            lead.contact,
            lead.topic,
            mappedStatus,
            mappedStatus === "new",
            lead.created_at || (/* @__PURE__ */ new Date()).toISOString()
          ]
        );
        await this.query(
          `INSERT INTO support_messages (id, ticket_id, author_user_id, author_type, author_name, body, created_at)
           VALUES ($1, $2, NULL, 'client', $3, $4, $5)`,
          [`tmsg-${uuidv4()}`, ticketId, lead.name, lead.message, lead.created_at || (/* @__PURE__ */ new Date()).toISOString()]
        );
      }
    } catch (err) {
      console.warn("[DB] SaaS migration backfill warning:", err);
    }
  }
  async query(sql, params = []) {
    if (!this.initialized) {
      await this.init();
    }
    if (this.isPostgres && this.pgPool) {
      const res = await this.pgPool.query(sql, params);
      return { rows: res.rows };
    }
    if (this.sqliteDb) {
      let sqliteSql = sql;
      const expandedParams = [];
      if (params.length > 0) {
        sqliteSql = sql.replace(/\$(\d+)/g, (match, num) => {
          const idx = parseInt(num, 10);
          if (idx >= 1 && idx <= params.length) {
            const val = params[idx - 1];
            expandedParams.push(typeof val === "boolean" ? val ? 1 : 0 : val);
            return "?";
          }
          return match;
        });
      }
      const trimmed = sqliteSql.trim().toUpperCase();
      const isSelect = trimmed.startsWith("SELECT") || trimmed.startsWith("PRAGMA");
      if (isSelect) {
        const stmt = this.sqliteDb.prepare(sqliteSql);
        const rows = stmt.all(...expandedParams);
        return { rows };
      } else {
        const stmt = this.sqliteDb.prepare(sqliteSql);
        stmt.run(...expandedParams);
        return { rows: [] };
      }
    }
    throw new Error("[DB] No database engine available");
  }
  async transaction(callback) {
    if (!this.initialized) {
      await this.init();
    }
    if (this.isPostgres && this.pgPool) {
      const client = await this.pgPool.connect();
      try {
        await client.query("BEGIN");
        const res = await callback({
          query: async (sql, params = []) => {
            const result = await client.query(sql, params);
            return { rows: result.rows };
          }
        });
        await client.query("COMMIT");
        return res;
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    }
    if (this.sqliteDb) {
      this.sqliteDb.exec("BEGIN IMMEDIATE");
      try {
        const res = await callback({
          query: async (sql, params = []) => {
            return this.query(sql, params);
          }
        });
        this.sqliteDb.exec("COMMIT");
        return res;
      } catch (err) {
        this.sqliteDb.exec("ROLLBACK");
        throw err;
      }
    }
    throw new Error("[DB] No database engine available for transaction");
  }
  isUsingPostgres() {
    return this.isPostgres;
  }
  async close() {
    if (this.pgPool) {
      try {
        await this.pgPool.end();
      } catch {
      }
      this.pgPool = null;
    }
    if (this.sqliteDb) {
      try {
        this.sqliteDb.exec("PRAGMA wal_checkpoint(TRUNCATE);");
      } catch {
      }
      try {
        this.sqliteDb.close();
      } catch {
      }
      this.sqliteDb = null;
    }
    this.initialized = false;
  }
  async restoreSqliteFile(backupFilePath) {
    if (this.isPostgres) {
      throw new Error("SQLite file restore is only supported when running on SQLite");
    }
    const dataDir = path.resolve(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const targetPath = path.join(dataDir, "pvz_relational.sqlite");
    const probe = new DatabaseSync(backupFilePath);
    try {
      const check = probe.prepare("PRAGMA integrity_check(1);").get();
      if (check?.integrity_check !== "ok") {
        throw new Error("\u0424\u0430\u0439\u043B \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u043E\u0439 \u043A\u043E\u043F\u0438\u0438 \u043F\u043E\u0432\u0440\u0435\u0436\u0434\u0451\u043D \u0438 \u043D\u0435 \u043F\u0440\u043E\u0448\u0451\u043B \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0443 \u0446\u0435\u043B\u043E\u0441\u0442\u043D\u043E\u0441\u0442\u0438 SQLite");
      }
    } finally {
      try {
        probe.close();
      } catch {
      }
    }
    await this.close();
    for (const suffix of ["-wal", "-shm"]) {
      const stale = `${targetPath}${suffix}`;
      if (fs.existsSync(stale)) {
        try {
          fs.unlinkSync(stale);
        } catch {
        }
      }
    }
    fs.copyFileSync(backupFilePath, targetPath);
    await this.init();
  }
};
var db = new DatabaseService();

// server/middleware/auth.ts
import crypto from "crypto";

// server/services/subscription.ts
import { v4 as uuidv42 } from "uuid";

// server/services/pricing.ts
async function getPeriodDiscounts() {
  const defaults = { 1: 0, 3: 5, 6: 10, 12: 15 };
  try {
    const res = await db.query(
      "SELECT value FROM settings WHERE key = 'platform_period_discounts' LIMIT 1"
    );
    if (res.rows.length > 0 && res.rows[0].value) {
      const parsed = JSON.parse(res.rows[0].value);
      return {
        1: clampDiscount(parsed?.["1"] ?? parsed?.[1], 0),
        3: clampDiscount(parsed?.["3"] ?? parsed?.[3], 5),
        6: clampDiscount(parsed?.["6"] ?? parsed?.[6], 10),
        12: clampDiscount(parsed?.["12"] ?? parsed?.[12], 15)
      };
    }
  } catch {
  }
  return defaults;
}
function clampDiscount(val, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0 || num > 90) return fallback;
  return Math.round(num);
}
async function getLivePricingConfig() {
  const discounts = await getPeriodDiscounts();
  const periods = BILLING_PERIODS.map((p) => ({
    ...p,
    discountPercent: discounts[p.months] ?? p.discountPercent
  }));
  const plansMap = {
    start: { ...TARIFF_BY_ID.start },
    business: { ...TARIFF_BY_ID.business },
    maximum: { ...TARIFF_BY_ID.maximum }
  };
  try {
    const res = await db.query("SELECT id, name, max_locations, max_staff, monthly_price_rub, features_config FROM tariffs");
    for (const row of res.rows) {
      if (!isValidTariffId(row.id)) continue;
      let extra = {};
      if (row.features_config) {
        try {
          extra = JSON.parse(row.features_config);
        } catch {
        }
      }
      const base = TARIFF_BY_ID[row.id];
      plansMap[row.id] = {
        ...base,
        name: row.name || base.name,
        maxLocations: Math.max(1, Number(row.max_locations) || base.maxLocations),
        maxStaff: Math.max(1, Number(row.max_staff) || base.maxStaff),
        monthlyPriceRub: Math.max(1, Number(row.monthly_price_rub) || base.monthlyPriceRub),
        subtitle: extra.subtitle || base.subtitle,
        scaleNote: extra.scaleNote || base.scaleNote
      };
    }
  } catch (err) {
    console.warn("[PricingService] Falling back to static tariffs:", err.message);
  }
  const plans = [plansMap.start, plansMap.business, plansMap.maximum];
  return { plans, planById: plansMap, periods, discounts };
}
async function calculateLiveTariffPrice(tariffId, months, promoDiscountPercent = 0) {
  const cfg = await getLivePricingConfig();
  const plan = cfg.planById[tariffId] || cfg.planById.business || TARIFF_PLANS[1];
  const cleanMonths = normalizeBillingPeriod(months);
  const periodDiscount = cfg.discounts[cleanMonths] ?? 0;
  const baseTotalRub = plan.monthlyPriceRub * cleanMonths;
  const priceAfterPeriod = Math.round(baseTotalRub * (100 - periodDiscount) / 100 * 100) / 100;
  const safePromo = Math.max(0, Math.min(99, Math.round(promoDiscountPercent || 0)));
  const finalAfterPromoRub = safePromo > 0 ? Math.max(1, Math.round(priceAfterPeriod * (100 - safePromo) / 100 * 100) / 100) : priceAfterPeriod;
  const promoDiscountRub = Math.max(0, Math.round((priceAfterPeriod - finalAfterPromoRub) * 100) / 100);
  const savingsRub = Math.round((baseTotalRub - priceAfterPeriod) * 100) / 100;
  const effectiveMonthlyRub = Math.round(priceAfterPeriod / cleanMonths * 100) / 100;
  return {
    tariffId: plan.id,
    months: cleanMonths,
    monthlyPriceRub: plan.monthlyPriceRub,
    baseTotalRub,
    discountPercent: periodDiscount,
    finalPriceRub: priceAfterPeriod,
    effectiveMonthlyRub,
    savingsRub,
    promoDiscountPercent: safePromo,
    promoDiscountRub,
    finalAfterPromoRub
  };
}
async function validatePromoCode(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) {
    return { valid: false, code: "", discountPercent: 0, reason: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434" };
  }
  const res = await db.query(
    `SELECT id, code, discount_percent, expires_at, max_uses, used_count, is_active
     FROM promo_codes
     WHERE UPPER(code) = UPPER($1)
     LIMIT 1`,
    [code]
  );
  if (res.rows.length === 0) {
    return { valid: false, code, discountPercent: 0, reason: "\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" };
  }
  const promo = res.rows[0];
  if (!promo.is_active) {
    return { valid: false, code: promo.code, discountPercent: 0, reason: "\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434 \u043E\u0442\u043A\u043B\u044E\u0447\u0451\u043D" };
  }
  if (promo.expires_at && new Date(promo.expires_at) <= /* @__PURE__ */ new Date()) {
    return { valid: false, code: promo.code, discountPercent: 0, reason: "\u0421\u0440\u043E\u043A \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u044F \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430 \u0438\u0441\u0442\u0451\u043A" };
  }
  if (promo.max_uses != null && Number(promo.used_count) >= Number(promo.max_uses)) {
    return { valid: false, code: promo.code, discountPercent: 0, reason: "\u041B\u0438\u043C\u0438\u0442 \u0430\u043A\u0442\u0438\u0432\u0430\u0446\u0438\u0439 \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430 \u0438\u0441\u0447\u0435\u0440\u043F\u0430\u043D" };
  }
  return {
    valid: true,
    code: promo.code,
    discountPercent: Number(promo.discount_percent),
    promoId: promo.id
  };
}

// server/services/subscription.ts
function addDaysIso(from, days) {
  const d = new Date(from.getTime() + days * 24 * 60 * 60 * 1e3);
  return d.toISOString();
}
function addMonthsIso(from, months) {
  const d = new Date(from.getTime());
  d.setMonth(d.getMonth() + months);
  return d.toISOString();
}
function formatDateRu(iso) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("ru-RU", {
      timeZone: "Europe/Moscow",
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}
async function getOrganizationById(organizationId) {
  const res = await db.query(
    "SELECT id, name, slug, inn, timezone, owner_user_id, created_at FROM organizations WHERE id = $1",
    [organizationId]
  );
  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  return {
    id: row.id,
    name: row.name,
    slug: row.slug || void 0,
    inn: row.inn || void 0,
    timezone: row.timezone || "Europe/Moscow",
    ownerUserId: row.owner_user_id || void 0,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : void 0
  };
}
async function getOrganizationSubscription(organizationId) {
  const res = await db.query(
    `SELECT id, organization_id, tariff_id, status, billing_period_months,
            trial_started_at, trial_ends_at, current_period_start, current_period_end,
            trial_day4_notified_at, expired_notified_at, selected_tariff_id, selected_period_months
     FROM subscriptions
     WHERE organization_id = $1`,
    [organizationId]
  );
  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  const now = /* @__PURE__ */ new Date();
  let status = row.status;
  if (status === "trial" && row.trial_ends_at && new Date(row.trial_ends_at) <= now) {
    status = "expired_readonly";
    const nowIso = now.toISOString();
    await db.query(
      `UPDATE subscriptions
       SET status = 'expired_readonly', expired_notified_at = COALESCE(expired_notified_at, $1), updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND status = 'trial'`,
      [nowIso, row.id]
    );
    await db.query(
      `INSERT INTO subscription_history (id, organization_id, subscription_id, previous_status, new_status, tariff_id, billing_period_months, reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [`subh-${uuidv42()}`, organizationId, row.id, "trial", "expired_readonly", row.tariff_id, Number(row.billing_period_months || 1), "TRIAL_EXPIRED"]
    );
    if (!row.expired_notified_at) {
      await notifyOrgManagers(
        organizationId,
        "\u041F\u0440\u043E\u0431\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434 \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D",
        "7-\u0434\u043D\u0435\u0432\u043D\u044B\u0439 \u043F\u0440\u043E\u0431\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434 \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D. \u041A\u0430\u0431\u0438\u043D\u0435\u0442 \u043F\u0435\u0440\u0435\u0432\u0435\u0434\u0451\u043D \u0432 \u0440\u0435\u0436\u0438\u043C \u0447\u0442\u0435\u043D\u0438\u044F, \u0432\u0430\u0448\u0438 \u0434\u0430\u043D\u043D\u044B\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u044B. \u041E\u0444\u043E\u0440\u043C\u0438\u0442\u0435 \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0443, \u0447\u0442\u043E\u0431\u044B \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0438\u0442\u044C \u0432\u043D\u043E\u0441\u0438\u0442\u044C \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F."
      );
    }
  } else if (status === "active" && row.current_period_end && new Date(row.current_period_end) <= now) {
    status = "expired_readonly";
    const nowIso = now.toISOString();
    await db.query(
      `UPDATE subscriptions
       SET status = 'expired_readonly', expired_notified_at = COALESCE(expired_notified_at, $1), updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND status = 'active'`,
      [nowIso, row.id]
    );
    await db.query(
      `INSERT INTO subscription_history (id, organization_id, subscription_id, previous_status, new_status, tariff_id, billing_period_months, reason)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [`subh-${uuidv42()}`, organizationId, row.id, "active", "expired_readonly", row.tariff_id, Number(row.billing_period_months || 1), "PERIOD_EXPIRED"]
    );
    if (!row.expired_notified_at) {
      await notifyOrgManagers(
        organizationId,
        "\u0421\u0440\u043E\u043A \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u044F \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0438 \u0438\u0441\u0442\u0451\u043A",
        "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434 \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0438 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0441\u044F. \u0414\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440 \u0438 \u0432\u044B\u0433\u0440\u0443\u0437\u043A\u0430 \u0434\u0430\u043D\u043D\u044B\u0445; \u0434\u043B\u044F \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0435\u043D\u0438\u044F \u0440\u0430\u0431\u043E\u0442\u044B \u043F\u0440\u043E\u0434\u043B\u0438\u0442\u0435 \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0443."
      );
    }
  }
  const tariffId = isValidTariffId(row.tariff_id) ? row.tariff_id : "business";
  const livePricing = await getLivePricingConfig();
  const tariffCfg = livePricing.planById[tariffId] || TARIFF_BY_ID[tariffId];
  const endAnchor = status === "trial" ? row.trial_ends_at : row.current_period_end;
  let daysRemaining;
  let hoursRemaining;
  if (endAnchor) {
    const diffMs = Math.max(0, new Date(endAnchor).getTime() - now.getTime());
    hoursRemaining = Math.ceil(diffMs / (60 * 60 * 1e3));
    daysRemaining = Math.ceil(diffMs / (24 * 60 * 60 * 1e3));
  }
  let showTrialDay4Warning = false;
  if (status === "trial" && row.trial_started_at) {
    const elapsedMs = now.getTime() - new Date(row.trial_started_at).getTime();
    if (elapsedMs >= 3 * 24 * 60 * 60 * 1e3) {
      showTrialDay4Warning = true;
    }
  }
  return {
    id: row.id,
    organizationId: row.organization_id,
    tariffId,
    tariffName: tariffCfg.name,
    status,
    billingPeriodMonths: normalizeBillingPeriod(row.billing_period_months),
    maxLocations: tariffCfg.maxLocations,
    maxStaff: tariffCfg.maxStaff,
    trialStartedAt: row.trial_started_at ? new Date(row.trial_started_at).toISOString() : void 0,
    trialEndsAt: row.trial_ends_at ? new Date(row.trial_ends_at).toISOString() : void 0,
    currentPeriodStart: row.current_period_start ? new Date(row.current_period_start).toISOString() : void 0,
    currentPeriodEnd: row.current_period_end ? new Date(row.current_period_end).toISOString() : void 0,
    daysRemaining,
    hoursRemaining,
    showTrialDay4Warning,
    isReadOnly: status === "expired_readonly",
    selectedTariffId: isValidTariffId(row.selected_tariff_id) ? row.selected_tariff_id : void 0,
    selectedPeriodMonths: row.selected_period_months ? normalizeBillingPeriod(row.selected_period_months) : void 0
  };
}
async function getOrganizationUsage(organizationId) {
  const locRes = await db.query(
    "SELECT COUNT(*) as count FROM locations WHERE organization_id = $1 AND (is_archived IS NULL OR is_archived = FALSE)",
    [organizationId]
  );
  const staffRes = await db.query(
    "SELECT COUNT(*) as count FROM users WHERE active_organization_id = $1 AND role = 'employee' AND status NOT IN ('archived', 'deleted')",
    [organizationId]
  );
  return {
    locationsCount: Number(locRes.rows[0]?.count || 0),
    staffCount: Number(staffRes.rows[0]?.count || 0)
  };
}
async function checkLocationQuota(organizationId) {
  const [sub, usage, livePricing] = await Promise.all([
    getOrganizationSubscription(organizationId),
    getOrganizationUsage(organizationId),
    getLivePricingConfig()
  ]);
  const tariffId = sub?.tariffId || "start";
  const tariff = livePricing.planById[tariffId] || TARIFF_BY_ID[tariffId];
  const max = sub?.maxLocations ?? tariff.maxLocations;
  const current = usage.locationsCount;
  const allowed = current < max;
  return {
    allowed,
    current,
    max,
    tariffId,
    tariffName: tariff.name,
    message: allowed ? void 0 : `\u0414\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442 \u043B\u0438\u043C\u0438\u0442 \u0432\u0430\u0448\u0435\u0433\u043E \u0442\u0430\u0440\u0438\u0444\u0430 \xAB${tariff.name}\xBB: ${current} \u0438\u0437 ${max} \u041F\u0412\u0417/\u0441\u043A\u043B\u0430\u0434\u043E\u0432. \u041F\u0435\u0440\u0435\u0439\u0434\u0438\u0442\u0435 \u043D\u0430 \u0431\u043E\u043B\u0435\u0435 \u0432\u044B\u0441\u043E\u043A\u0438\u0439 \u0442\u0430\u0440\u0438\u0444 \u0438\u043B\u0438 \u0430\u0440\u0445\u0438\u0432\u0438\u0440\u0443\u0439\u0442\u0435 \u043D\u0435\u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0435\u043C\u044B\u0439 \u043E\u0431\u044A\u0435\u043A\u0442.`
  };
}
async function checkStaffQuota(organizationId) {
  const [sub, usage, livePricing] = await Promise.all([
    getOrganizationSubscription(organizationId),
    getOrganizationUsage(organizationId),
    getLivePricingConfig()
  ]);
  const tariffId = sub?.tariffId || "start";
  const tariff = livePricing.planById[tariffId] || TARIFF_BY_ID[tariffId];
  const max = sub?.maxStaff ?? tariff.maxStaff;
  const current = usage.staffCount;
  const allowed = current < max;
  return {
    allowed,
    current,
    max,
    tariffId,
    tariffName: tariff.name,
    message: allowed ? void 0 : `\u0414\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442 \u043B\u0438\u043C\u0438\u0442 \u0432\u0430\u0448\u0435\u0433\u043E \u0442\u0430\u0440\u0438\u0444\u0430 \xAB${tariff.name}\xBB: ${current} \u0438\u0437 ${max} \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432. \u041F\u0435\u0440\u0435\u0439\u0434\u0438\u0442\u0435 \u043D\u0430 \u0431\u043E\u043B\u0435\u0435 \u0432\u044B\u0441\u043E\u043A\u0438\u0439 \u0442\u0430\u0440\u0438\u0444 \u0438\u043B\u0438 \u0430\u0440\u0445\u0438\u0432\u0438\u0440\u0443\u0439\u0442\u0435 \u043D\u0435\u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432.`
  };
}
async function validateTariffDowngrade(organizationId, targetTariffId) {
  const [livePricing, usage] = await Promise.all([
    getLivePricingConfig(),
    getOrganizationUsage(organizationId)
  ]);
  const target = livePricing.planById[targetTariffId] || TARIFF_BY_ID[targetTariffId];
  if (usage.locationsCount > target.maxLocations) {
    return {
      allowed: false,
      reason: `\u041D\u0430 \u0442\u0430\u0440\u0438\u0444\u0435 \xAB${target.name}\xBB \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E \u0434\u043E ${target.maxLocations} \u041F\u0412\u0417/\u0441\u043A\u043B\u0430\u0434\u043E\u0432, \u043D\u043E \u0441\u0435\u0439\u0447\u0430\u0441 \u0430\u043A\u0442\u0438\u0432\u043D\u043E ${usage.locationsCount}. \u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u0430\u0440\u0445\u0438\u0432\u0438\u0440\u0443\u0439\u0442\u0435 \u043B\u0438\u0448\u043D\u0438\u0435 \u043E\u0431\u044A\u0435\u043A\u0442\u044B.`
    };
  }
  if (usage.staffCount > target.maxStaff) {
    return {
      allowed: false,
      reason: `\u041D\u0430 \u0442\u0430\u0440\u0438\u0444\u0435 \xAB${target.name}\xBB \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E \u0434\u043E ${target.maxStaff} \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432, \u043D\u043E \u0441\u0435\u0439\u0447\u0430\u0441 \u0430\u043A\u0442\u0438\u0432\u043D\u043E ${usage.staffCount}. \u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u0430\u0440\u0445\u0438\u0432\u0438\u0440\u0443\u0439\u0442\u0435 \u043B\u0438\u0448\u043D\u0438\u0445 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432.`
    };
  }
  return { allowed: true };
}
async function createOrganizationWithTrial(params) {
  const orgId = `org-${uuidv42()}`;
  const cleanName = params.name.trim().slice(0, 120);
  const cleanInn = params.inn ? params.inn.trim().slice(0, 20) : null;
  const timezone = params.timezone?.trim() || "Europe/Moscow";
  const selectedTariff = isValidTariffId(params.selectedTariffId) ? params.selectedTariffId : "business";
  const selectedPeriod = normalizeBillingPeriod(params.selectedPeriodMonths || 1);
  const now = /* @__PURE__ */ new Date();
  const trialStartIso = now.toISOString();
  const trialEndIso = addDaysIso(now, 7);
  const subId = `sub-${uuidv42()}`;
  const trialTariffId = "maximum";
  await db.transaction(async (client) => {
    await client.query(
      `INSERT INTO organizations (id, name, inn, timezone, owner_user_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [orgId, cleanName, cleanInn, timezone, params.ownerUserId]
    );
    await client.query(
      `INSERT INTO organization_members (id, organization_id, user_id, org_role, status)
       VALUES ($1, $2, $3, 'owner', 'active')`,
      [`mem-${uuidv42()}`, orgId, params.ownerUserId]
    );
    await client.query(
      `UPDATE users SET active_organization_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [orgId, params.ownerUserId]
    );
    await client.query(
      `INSERT INTO subscriptions (
         id, organization_id, tariff_id, status, billing_period_months,
         trial_started_at, trial_ends_at, selected_tariff_id, selected_period_months
       ) VALUES ($1, $2, $3, 'trial', $4, $5, $6, $7, $8)`,
      [subId, orgId, trialTariffId, selectedPeriod, trialStartIso, trialEndIso, selectedTariff, selectedPeriod]
    );
    await client.query(
      `INSERT INTO subscription_history (
         id, organization_id, subscription_id, previous_status, new_status,
         tariff_id, billing_period_months, reason, actor_user_id
       ) VALUES ($1, $2, $3, NULL, 'trial', $4, $5, 'TRIAL_STARTED', $6)`,
      [`subh-${uuidv42()}`, orgId, subId, trialTariffId, selectedPeriod, params.ownerUserId]
    );
    await client.query(
      `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
       VALUES ($1, $2, $3, $4, $5, 'system', 'system')`,
      [
        `notif-${uuidv42()}`,
        orgId,
        params.ownerUserId,
        "\u0414\u043E\u0431\u0440\u043E \u043F\u043E\u0436\u0430\u043B\u043E\u0432\u0430\u0442\u044C \u0432 SKLADIN!",
        `\u041F\u0440\u043E\u0431\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434 7 \u0434\u043D\u0435\u0439 \u0430\u043A\u0442\u0438\u0432\u0438\u0440\u043E\u0432\u0430\u043D \u0434\u043E ${formatDateRu(trialEndIso)}. \u041D\u0430\u0447\u043D\u0438\u0442\u0435 \u0441 \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u0438\u044F \u043F\u0435\u0440\u0432\u043E\u0433\u043E \u0441\u043A\u043B\u0430\u0434\u0430 \u0438 \u043A\u043E\u043C\u0430\u043D\u0434\u044B.`
      ]
    );
  });
  const [organization, subscription] = await Promise.all([
    getOrganizationById(orgId),
    getOrganizationSubscription(orgId)
  ]);
  return {
    organization,
    subscription
  };
}
async function activatePaidSubscription(params) {
  const existing = await db.query(
    "SELECT id, status, current_period_end FROM subscriptions WHERE organization_id = $1",
    [params.organizationId]
  );
  const now = /* @__PURE__ */ new Date();
  const baseDate = existing.rows[0]?.status === "active" && existing.rows[0]?.current_period_end && new Date(existing.rows[0].current_period_end) > now ? new Date(existing.rows[0].current_period_end) : now;
  const periodStartIso = now.toISOString();
  const periodEndIso = addMonthsIso(baseDate, params.periodMonths);
  if (existing.rows.length === 0) {
    const subId = `sub-${uuidv42()}`;
    await db.query(
      `INSERT INTO subscriptions (
         id, organization_id, tariff_id, status, billing_period_months,
         current_period_start, current_period_end, selected_tariff_id, selected_period_months
       ) VALUES ($1, $2, $3, 'active', $4, $5, $6, $3, $4)`,
      [subId, params.organizationId, params.tariffId, params.periodMonths, periodStartIso, periodEndIso]
    );
    await db.query(
      `INSERT INTO subscription_history (
         id, organization_id, subscription_id, previous_status, new_status,
         tariff_id, billing_period_months, reason, actor_user_id
       ) VALUES ($1, $2, $3, NULL, 'active', $4, $5, $6, $7)`,
      [`subh-${uuidv42()}`, params.organizationId, subId, params.tariffId, params.periodMonths, params.reason || "PAYMENT_CONFIRMED", params.actorUserId || null]
    );
  } else {
    const sub = existing.rows[0];
    await db.query(
      `UPDATE subscriptions
       SET tariff_id = $1,
           status = 'active',
           billing_period_months = $2,
           current_period_start = $3,
           current_period_end = $4,
           selected_tariff_id = $1,
           selected_period_months = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5`,
      [params.tariffId, params.periodMonths, periodStartIso, periodEndIso, sub.id]
    );
    await db.query(
      `INSERT INTO subscription_history (
         id, organization_id, subscription_id, previous_status, new_status,
         tariff_id, billing_period_months, reason, actor_user_id
       ) VALUES ($1, $2, $3, $4, 'active', $5, $6, $7, $8)`,
      [`subh-${uuidv42()}`, params.organizationId, sub.id, sub.status, params.tariffId, params.periodMonths, params.reason || "PAYMENT_CONFIRMED", params.actorUserId || null]
    );
  }
  const livePricing = await getLivePricingConfig();
  const tariffName = (livePricing.planById[params.tariffId] || TARIFF_BY_ID[params.tariffId]).name;
  await notifyOrgManagers(
    params.organizationId,
    `\u041F\u043E\u0434\u043F\u0438\u0441\u043A\u0430 \xAB${tariffName}\xBB \u0430\u043A\u0442\u0438\u0432\u043D\u0430`,
    `\u041E\u043F\u043B\u0430\u0442\u0430 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0430. \u0422\u0430\u0440\u0438\u0444 \xAB${tariffName}\xBB \u0430\u043A\u0442\u0438\u0432\u0435\u043D \u0434\u043E ${formatDateRu(periodEndIso)}.`
  );
  return getOrganizationSubscription(params.organizationId);
}
function computeManualEndDate(durationKey, baseDate) {
  switch (durationKey) {
    case "24h":
      return { endIso: addDaysIso(baseDate, 1), periodMonths: 1, label: "24 \u0447\u0430\u0441\u0430" };
    case "7d":
      return { endIso: addDaysIso(baseDate, 7), periodMonths: 1, label: "7 \u0434\u043D\u0435\u0439" };
    case "1m":
      return { endIso: addMonthsIso(baseDate, 1), periodMonths: 1, label: "1 \u043C\u0435\u0441\u044F\u0446" };
    case "3m":
      return { endIso: addMonthsIso(baseDate, 3), periodMonths: 3, label: "3 \u043C\u0435\u0441\u044F\u0446\u0430" };
    case "6m":
      return { endIso: addMonthsIso(baseDate, 6), periodMonths: 6, label: "6 \u043C\u0435\u0441\u044F\u0446\u0435\u0432" };
    case "12m":
      return { endIso: addMonthsIso(baseDate, 12), periodMonths: 12, label: "12 \u043C\u0435\u0441\u044F\u0446\u0435\u0432" };
    case "lifetime":
      return { endIso: "2099-12-31T23:59:59.000Z", periodMonths: 12, label: "\u0411\u0435\u0441\u0441\u0440\u043E\u0447\u043D\u043E" };
  }
}
async function grantManualSubscription(params) {
  const previous = await getOrganizationSubscription(params.organizationId);
  const existing = await db.query(
    "SELECT id, status, current_period_end FROM subscriptions WHERE organization_id = $1",
    [params.organizationId]
  );
  const now = /* @__PURE__ */ new Date();
  const baseDate = existing.rows[0]?.status === "active" && existing.rows[0]?.current_period_end && new Date(existing.rows[0].current_period_end) > now && params.durationKey !== "lifetime" ? new Date(existing.rows[0].current_period_end) : now;
  const { endIso, periodMonths, label } = computeManualEndDate(params.durationKey, baseDate);
  const periodStartIso = now.toISOString();
  const reasonStr = params.reason || `ADMIN_MANUAL_GRANT_${params.durationKey.toUpperCase()}`;
  if (existing.rows.length === 0) {
    const subId = `sub-${uuidv42()}`;
    await db.query(
      `INSERT INTO subscriptions (
         id, organization_id, tariff_id, status, billing_period_months,
         current_period_start, current_period_end, selected_tariff_id, selected_period_months
       ) VALUES ($1, $2, $3, 'active', $4, $5, $6, $3, $4)`,
      [subId, params.organizationId, params.tariffId, periodMonths, periodStartIso, endIso]
    );
    await db.query(
      `INSERT INTO subscription_history (
         id, organization_id, subscription_id, previous_status, new_status,
         tariff_id, billing_period_months, reason, actor_user_id
       ) VALUES ($1, $2, $3, NULL, 'active', $4, $5, $6, $7)`,
      [`subh-${uuidv42()}`, params.organizationId, subId, params.tariffId, periodMonths, reasonStr, params.actorUserId]
    );
  } else {
    const sub = existing.rows[0];
    await db.query(
      `UPDATE subscriptions
       SET tariff_id = $1,
           status = 'active',
           billing_period_months = $2,
           current_period_start = $3,
           current_period_end = $4,
           selected_tariff_id = $1,
           selected_period_months = $2,
           expired_notified_at = NULL,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5`,
      [params.tariffId, periodMonths, periodStartIso, endIso, sub.id]
    );
    await db.query(
      `INSERT INTO subscription_history (
         id, organization_id, subscription_id, previous_status, new_status,
         tariff_id, billing_period_months, reason, actor_user_id
       ) VALUES ($1, $2, $3, $4, 'active', $5, $6, $7, $8)`,
      [`subh-${uuidv42()}`, params.organizationId, sub.id, sub.status, params.tariffId, periodMonths, reasonStr, params.actorUserId]
    );
  }
  const livePricing = await getLivePricingConfig();
  const tariffName = (livePricing.planById[params.tariffId] || TARIFF_BY_ID[params.tariffId]).name;
  const endNotice = params.durationKey === "lifetime" ? "\u0431\u0435\u0441\u0441\u0440\u043E\u0447\u043D\u043E" : `\u0434\u043E ${formatDateRu(endIso)}`;
  await notifyOrgManagers(
    params.organizationId,
    `\u041F\u043E\u0434\u043F\u0438\u0441\u043A\u0430 \xAB${tariffName}\xBB \u0430\u043A\u0442\u0438\u0432\u0438\u0440\u043E\u0432\u0430\u043D\u0430`,
    `\u0410\u0434\u043C\u0438\u043D\u0438\u0441\u0442\u0440\u0430\u0442\u043E\u0440 \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B \u0432\u044B\u0434\u0430\u043B \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0443 \xAB${tariffName}\xBB (${label}, ${endNotice}).`
  );
  const current = await getOrganizationSubscription(params.organizationId);
  return { previous, current };
}
async function revokeSubscription(params) {
  const previous = await getOrganizationSubscription(params.organizationId);
  const existing = await db.query(
    "SELECT id, status, tariff_id, billing_period_months FROM subscriptions WHERE organization_id = $1",
    [params.organizationId]
  );
  if (existing.rows.length === 0) {
    return { previous, current: null };
  }
  const sub = existing.rows[0];
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  await db.query(
    `UPDATE subscriptions
     SET status = 'expired_readonly',
         current_period_end = $1,
         trial_ends_at = CASE WHEN status = 'trial' THEN $1 ELSE trial_ends_at END,
         expired_notified_at = $1,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $2`,
    [nowIso, sub.id]
  );
  await db.query(
    `INSERT INTO subscription_history (
       id, organization_id, subscription_id, previous_status, new_status,
       tariff_id, billing_period_months, reason, actor_user_id
     ) VALUES ($1, $2, $3, $4, 'expired_readonly', $5, $6, $7, $8)`,
    [
      `subh-${uuidv42()}`,
      params.organizationId,
      sub.id,
      sub.status,
      sub.tariff_id,
      Number(sub.billing_period_months || 1),
      params.reason || "ADMIN_MANUAL_REVOKE",
      params.actorUserId
    ]
  );
  await notifyOrgManagers(
    params.organizationId,
    "\u041F\u043E\u0434\u043F\u0438\u0441\u043A\u0430 \u043F\u0440\u0438\u043E\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0430",
    "\u0414\u0435\u0439\u0441\u0442\u0432\u0438\u0435 \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0438 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E \u0430\u0434\u043C\u0438\u043D\u0438\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u043E\u043C. \u041A\u0430\u0431\u0438\u043D\u0435\u0442 \u043F\u0435\u0440\u0435\u0432\u0435\u0434\u0451\u043D \u0432 \u0440\u0435\u0436\u0438\u043C \u0447\u0442\u0435\u043D\u0438\u044F; \u0432\u0430\u0448\u0438 \u0434\u0430\u043D\u043D\u044B\u0435 \u0438 \u044D\u043A\u0441\u043F\u043E\u0440\u0442 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u044B."
  );
  const current = await getOrganizationSubscription(params.organizationId);
  return { previous, current };
}
async function runTrialLifecycleChecks() {
  try {
    const subs = await db.query(
      `SELECT id, organization_id, status, trial_started_at, trial_ends_at, current_period_end, trial_day4_notified_at
       FROM subscriptions
       WHERE status IN ('trial', 'active')`
    );
    const now = /* @__PURE__ */ new Date();
    for (const row of subs.rows) {
      if (row.status === "trial" && row.trial_ends_at && new Date(row.trial_ends_at) <= now || row.status === "active" && row.current_period_end && new Date(row.current_period_end) <= now) {
        await getOrganizationSubscription(row.organization_id);
        continue;
      }
      if (row.status === "trial" && !row.trial_day4_notified_at && row.trial_started_at && now.getTime() - new Date(row.trial_started_at).getTime() >= 3 * 24 * 60 * 60 * 1e3) {
        const nowIso = now.toISOString();
        await db.query(
          "UPDATE subscriptions SET trial_day4_notified_at = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND trial_day4_notified_at IS NULL",
          [nowIso, row.id]
        );
        await notifyOrgManagers(
          row.organization_id,
          "\u041F\u0440\u043E\u0431\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434 \u043F\u043E\u0434\u0445\u043E\u0434\u0438\u0442 \u043A \u043A\u043E\u043D\u0446\u0443",
          `\u0414\u043E \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0438\u044F \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u043E\u0433\u043E 7-\u0434\u043D\u0435\u0432\u043D\u043E\u0433\u043E \u043F\u0435\u0440\u0438\u043E\u0434\u0430 \u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C \u043C\u0435\u043D\u0435\u0435 4 \u0434\u043D\u0435\u0439 (\u0434\u043E ${formatDateRu(row.trial_ends_at)}). \u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0442\u0430\u0440\u0438\u0444, \u0447\u0442\u043E\u0431\u044B \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043D\u0435\u043F\u0440\u0435\u0440\u044B\u0432\u043D\u044B\u0439 \u0434\u043E\u0441\u0442\u0443\u043F.`
        );
      }
    }
  } catch (err) {
    console.warn("[Subscription Lifecycle] Check warning:", err);
  }
}
async function notifyOrgManagers(organizationId, title, text) {
  try {
    const mgrs = await db.query(
      "SELECT id FROM users WHERE active_organization_id = $1 AND role = 'manager' AND status = 'active'",
      [organizationId]
    );
    for (const m of mgrs.rows) {
      await db.query(
        `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
         VALUES ($1, $2, $3, $4, $5, 'system', 'system')`,
        [`notif-${uuidv42()}`, organizationId, m.id, title, text]
      );
    }
  } catch (err) {
    console.warn("[Subscription Notify] Error:", err);
  }
}

// server/middleware/auth.ts
var ALL_PLATFORM_ROLES = [
  "super_admin",
  "admin",
  "manager",
  "support",
  "content_manager",
  "pricing_manager"
];
function isValidPlatformRole(val) {
  return typeof val === "string" && ALL_PLATFORM_ROLES.includes(val);
}
function hashSessionToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
function isSecureRequest(req) {
  if (!req) return false;
  const proto = String(req.headers?.["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  return Boolean(req.secure) || proto === "https";
}
function setCsrfCookie(res, req) {
  const token = crypto.randomBytes(32).toString("hex");
  const isHttps = isSecureRequest(req);
  res.cookie("pvz_csrf", token, {
    httpOnly: false,
    secure: isHttps,
    sameSite: isHttps ? "none" : "lax",
    maxAge: 30 * 24 * 60 * 60 * 1e3,
    ...isHttps ? { partitioned: true } : {}
  });
  return token;
}
var authenticate = async (req, _res, next) => {
  try {
    const token = req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.slice(7).trim() : req.cookies?.pvz_session;
    if (!token) {
      req.user = void 0;
      return next();
    }
    req.sessionToken = token;
    const tokenHash = hashSessionToken(token);
    const sessionRes = await db.query(
      `SELECT s.user_id, s.expires_at, u.login, u.email, u.phone, u.name, u.role, u.platform_role, u.status,
              u.active_organization_id, u.is_part_time, u.is_senior, u.telegram_username,
              u.position, u.pay_type, u.hourly_rate, u.shift_rate, u.night_rate
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1`,
      [tokenHash]
    );
    if (sessionRes.rows.length === 0) {
      req.user = void 0;
      return next();
    }
    const session = sessionRes.rows[0];
    if (new Date(session.expires_at) < /* @__PURE__ */ new Date()) {
      await db.query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash]);
      req.user = void 0;
      return next();
    }
    if (session.status === "blocked" || session.status === "archived") {
      req.user = void 0;
      return next();
    }
    let organizationId = session.active_organization_id || null;
    let orgRole = null;
    if (organizationId) {
      const memRes = await db.query(
        "SELECT org_role, status FROM organization_members WHERE organization_id = $1 AND user_id = $2",
        [organizationId, session.user_id]
      );
      if (memRes.rows.length > 0 && memRes.rows[0].status === "active") {
        orgRole = memRes.rows[0].org_role || session.role;
      } else {
        orgRole = session.role;
      }
    } else {
      const fallbackMem = await db.query(
        "SELECT organization_id, org_role FROM organization_members WHERE user_id = $1 AND status = 'active' LIMIT 1",
        [session.user_id]
      );
      if (fallbackMem.rows.length > 0) {
        organizationId = fallbackMem.rows[0].organization_id;
        orgRole = fallbackMem.rows[0].org_role || session.role;
      }
    }
    const [organization, subscription] = organizationId ? await Promise.all([
      getOrganizationById(organizationId),
      getOrganizationSubscription(organizationId)
    ]) : [null, null];
    const locRes = organizationId ? await db.query(
      `SELECT l.code FROM locations l
           JOIN user_locations ul ON ul.location_id = l.id
           WHERE ul.user_id = $1 AND l.organization_id = $2`,
      [session.user_id, organizationId]
    ) : { rows: [] };
    req.user = {
      id: session.user_id,
      login: session.login,
      email: session.email || void 0,
      phone: session.phone || void 0,
      name: session.name,
      role: session.role,
      platformRole: isValidPlatformRole(session.platform_role) ? session.platform_role : null,
      status: session.status,
      organizationId,
      orgRole,
      organization,
      subscription,
      isPartTime: Boolean(session.is_part_time),
      isSenior: Boolean(session.is_senior),
      telegramUsername: session.telegram_username,
      position: session.position || "\u0420\u0430\u0431\u043E\u0442\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430",
      payType: session.pay_type === "shift" ? "shift" : "hourly",
      hourlyRate: session.hourly_rate != null ? Number(session.hourly_rate) : 350,
      shiftRate: session.shift_rate != null ? Number(session.shift_rate) : 3500,
      nightRate: session.night_rate != null ? Number(session.night_rate) : 0,
      locations: locRes.rows.map((r) => r.code)
    };
    next();
  } catch (err) {
    console.error("[Auth Middleware] Authentication error:", err);
    req.user = void 0;
    next();
  }
};
var requireAuth = (req, res, next) => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "\u0422\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u0430\u0432\u0442\u043E\u0440\u0438\u0437\u0430\u0446\u0438\u044F \u0432 \u0441\u0438\u0441\u0442\u0435\u043C\u0435" }
    });
    return;
  }
  next();
};
var requireManager = (req, res, next) => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "\u0422\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u0430\u0432\u0442\u043E\u0440\u0438\u0437\u0430\u0446\u0438\u044F \u0432 \u0441\u0438\u0441\u0442\u0435\u043C\u0435" }
    });
    return;
  }
  if (req.user.role !== "manager") {
    res.status(403).json({
      success: false,
      error: { code: "FORBIDDEN", message: "\u0414\u043E\u0441\u0442\u0443\u043F \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D \u0442\u043E\u043B\u044C\u043A\u043E \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044E" }
    });
    return;
  }
  next();
};
var requirePlatformRole = (allowedRoles = ALL_PLATFORM_ROLES) => {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: { code: "UNAUTHORIZED", message: "\u0422\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u0430\u0432\u0442\u043E\u0440\u0438\u0437\u0430\u0446\u0438\u044F \u0432 \u043F\u0430\u043D\u0435\u043B\u0438 \u0443\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u044F" }
      });
      return;
    }
    if (!req.user.platformRole || !allowedRoles.includes(req.user.platformRole)) {
      res.status(403).json({
        success: false,
        error: { code: "PLATFORM_FORBIDDEN", message: "\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043E\u0447\u043D\u043E \u043F\u0440\u0430\u0432 \u0430\u0434\u043C\u0438\u043D\u0438\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u0430 \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B" }
      });
      return;
    }
    next();
  };
};
var requireOrganization = (req, res, next) => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "\u0422\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u0430\u0432\u0442\u043E\u0440\u0438\u0437\u0430\u0446\u0438\u044F \u0432 \u0441\u0438\u0441\u0442\u0435\u043C\u0435" }
    });
    return;
  }
  if (!req.user.organizationId) {
    res.status(409).json({
      success: false,
      error: {
        code: "ORGANIZATION_REQUIRED",
        message: "\u0414\u043B\u044F \u043D\u0430\u0447\u0430\u043B\u0430 \u0440\u0430\u0431\u043E\u0442\u044B \u0441\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044E \u0432 \u0440\u0430\u0431\u043E\u0447\u0435\u043C \u043A\u0430\u0431\u0438\u043D\u0435\u0442\u0435"
      }
    });
    return;
  }
  next();
};
var requireActiveWriteAccess = (req, res, next) => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: { code: "UNAUTHORIZED", message: "\u0422\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u0430\u0432\u0442\u043E\u0440\u0438\u0437\u0430\u0446\u0438\u044F \u0432 \u0441\u0438\u0441\u0442\u0435\u043C\u0435" }
    });
    return;
  }
  if (!req.user.organizationId) {
    res.status(409).json({
      success: false,
      error: {
        code: "ORGANIZATION_REQUIRED",
        message: "\u0414\u043B\u044F \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u0439 \u0441\u043D\u0430\u0447\u0430\u043B\u0430 \u0441\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044E"
      }
    });
    return;
  }
  if (req.user.subscription?.status === "expired_readonly" || req.user.subscription?.isReadOnly) {
    res.status(403).json({
      success: false,
      error: {
        code: "SUBSCRIPTION_EXPIRED_READONLY",
        message: "\u0421\u0440\u043E\u043A \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u044F \u043F\u0440\u043E\u0431\u043D\u043E\u0433\u043E \u043F\u0435\u0440\u0438\u043E\u0434\u0430 \u0438\u043B\u0438 \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0438 \u0438\u0441\u0442\u0451\u043A. \u0412\u043A\u043B\u044E\u0447\u0451\u043D \u0440\u0435\u0436\u0438\u043C \u0442\u043E\u043B\u044C\u043A\u043E \u0434\u043B\u044F \u0447\u0442\u0435\u043D\u0438\u044F. \u041E\u0444\u043E\u0440\u043C\u0438\u0442\u0435 \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0443, \u0447\u0442\u043E\u0431\u044B \u0432\u043D\u043E\u0441\u0438\u0442\u044C \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F."
      }
    });
    return;
  }
  next();
};
var ipRateLimits = /* @__PURE__ */ new Map();
var loginRateLimiter = (req, res, next) => {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const windowMs = 15 * 60 * 1e3;
  const maxAttempts = 15;
  const current = ipRateLimits.get(ip);
  if (!current || now > current.resetAt) {
    ipRateLimits.set(ip, { count: 1, resetAt: now + windowMs });
    return next();
  }
  if (current.count >= maxAttempts) {
    const retryAfterSec = Math.ceil((current.resetAt - now) / 1e3);
    res.setHeader("Retry-After", retryAfterSec);
    res.status(429).json({
      success: false,
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u043D\u043E\u0433\u043E \u043F\u043E\u043F\u044B\u0442\u043E\u043A \u0432\u0445\u043E\u0434\u0430. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0447\u0435\u0440\u0435\u0437 ${Math.ceil(retryAfterSec / 60)} \u043C\u0438\u043D.`
      }
    });
    return;
  }
  current.count++;
  next();
};
var appRateLimits = /* @__PURE__ */ new Map();
var applicationRateLimiter = (req, res, next) => {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const windowMs = 10 * 60 * 1e3;
  const maxAttempts = 5;
  const current = appRateLimits.get(ip);
  if (!current || now > current.resetAt) {
    appRateLimits.set(ip, { count: 1, resetAt: now + windowMs });
    return next();
  }
  if (current.count >= maxAttempts) {
    const retryAfterSec = Math.ceil((current.resetAt - now) / 1e3);
    res.setHeader("Retry-After", retryAfterSec);
    res.status(429).json({
      success: false,
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u043D\u043E\u0433\u043E \u0437\u0430\u044F\u0432\u043E\u043A. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0447\u0435\u0440\u0435\u0437 ${Math.ceil(retryAfterSec / 60)} \u043C\u0438\u043D.`
      }
    });
    return;
  }
  current.count++;
  next();
};
var publicContactLimits = /* @__PURE__ */ new Map();
var publicContactRateLimiter = (req, res, next) => {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const windowMs = 15 * 60 * 1e3;
  const maxAttempts = 6;
  const current = publicContactLimits.get(ip);
  if (!current || now > current.resetAt) {
    publicContactLimits.set(ip, { count: 1, resetAt: now + windowMs });
    return next();
  }
  if (current.count >= maxAttempts) {
    const retryAfterSec = Math.ceil((current.resetAt - now) / 1e3);
    res.setHeader("Retry-After", retryAfterSec);
    res.status(429).json({
      success: false,
      error: {
        code: "RATE_LIMIT_EXCEEDED",
        message: `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u043D\u043E\u0433\u043E \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u0439. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0447\u0435\u0440\u0435\u0437 ${Math.ceil(retryAfterSec / 60)} \u043C\u0438\u043D.`
      }
    });
    return;
  }
  current.count++;
  next();
};
var csrfProtection = (req, res, next) => {
  const safeMethods = ["GET", "HEAD", "OPTIONS"];
  if (safeMethods.includes(req.method)) {
    return next();
  }
  const originalUrl = req.originalUrl || req.url;
  if (originalUrl.startsWith("/api/v1/auth/login") || originalUrl.startsWith("/api/auth/login") || originalUrl.startsWith("/api/v1/auth/register-manager") || originalUrl.startsWith("/api/auth/register-manager") || originalUrl === "/api/v1/applications" || originalUrl === "/api/applications" || originalUrl.startsWith("/api/v1/public/contact") || originalUrl.startsWith("/api/public/contact") || originalUrl.startsWith("/api/v1/billing/webhooks/") || originalUrl.startsWith("/api/billing/webhooks/") || originalUrl.startsWith("/api/v1/auth/csrf-token") || originalUrl.startsWith("/api/auth/csrf-token") || originalUrl.startsWith("/api/admin/bootstrap-claim") || originalUrl.startsWith("/api/v1/admin/bootstrap-claim")) {
    return next();
  }
  if (req.headers.authorization?.startsWith("Bearer ")) {
    return next();
  }
  const cookieToken = req.cookies?.pvz_csrf;
  const headerToken = req.headers["x-csrf-token"];
  if (cookieToken && headerToken && cookieToken === headerToken) {
    return next();
  }
  if (req.user) {
    if (headerToken && cookieToken && headerToken !== cookieToken) {
      res.status(403).json({
        success: false,
        error: {
          code: "CSRF_INVALID",
          message: "\u041E\u0448\u0438\u0431\u043A\u0430 CSRF-\u0432\u0430\u043B\u0438\u0434\u0430\u0446\u0438\u0438 \u0437\u0430\u043F\u0440\u043E\u0441\u0430"
        }
      });
      return;
    }
    return next();
  }
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    res.status(403).json({
      success: false,
      error: {
        code: "CSRF_INVALID",
        message: "\u041E\u0448\u0438\u0431\u043A\u0430 CSRF-\u0432\u0430\u043B\u0438\u0434\u0430\u0446\u0438\u0438 \u0437\u0430\u043F\u0440\u043E\u0441\u0430"
      }
    });
    return;
  }
  next();
};

// server/routes/auth.ts
import { Router } from "express";
import bcrypt2 from "bcryptjs";
import { v4 as uuidv44 } from "uuid";
import { z } from "zod";

// server/services/audit.ts
import { v4 as uuidv43 } from "uuid";
var SENSITIVE_KEY_PARTS = [
  "password",
  "passwordhash",
  "password_hash",
  "passwordplain",
  "password_plain",
  "temppassword",
  "temp_password",
  "token",
  "secret",
  "apikey",
  "api_key",
  "authorization",
  "cookie"
];
function maskSensitiveData(value, depth = 0) {
  if (depth > 6 || value == null) return value;
  if (Array.isArray(value)) {
    return value.map((item) => maskSensitiveData(item, depth + 1));
  }
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const normalizedKey = k.toLowerCase();
      if (SENSITIVE_KEY_PARTS.some((part) => normalizedKey.includes(part))) {
        out[k] = "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022";
      } else {
        out[k] = maskSensitiveData(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}
async function logAudit(req, userId, action, entity, entityId, details, organizationId) {
  try {
    const id = `aud-${uuidv43()}`;
    const ip = req ? req.ip || req.socket.remoteAddress || null : null;
    const userAgent = req ? req.headers["user-agent"] || null : null;
    const maskedDetails = details ? maskSensitiveData(details) : null;
    const detailsStr = maskedDetails ? JSON.stringify(maskedDetails) : null;
    const resolvedOrgId = organizationId ?? req?.user?.organizationId ?? null;
    await db.query(
      `INSERT INTO audit_logs (id, organization_id, user_id, action, entity, entity_id, ip, user_agent, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, resolvedOrgId, userId, action, entity, entityId, ip, userAgent, detailsStr]
    );
  } catch (err) {
    console.error("[AuditLog] Error recording audit log:", err);
  }
}
async function logAdminAudit(params) {
  try {
    const id = `aud-${uuidv43()}`;
    const ip = params.req ? params.req.ip || params.req.socket.remoteAddress || null : null;
    const userAgent = params.req ? params.req.headers["user-agent"] || null : null;
    const oldStr = params.oldValue ? JSON.stringify(maskSensitiveData(params.oldValue)) : null;
    const newStr = params.newValue ? JSON.stringify(maskSensitiveData(params.newValue)) : null;
    const detailsStr = params.details ? JSON.stringify(maskSensitiveData(params.details)) : null;
    await db.query(
      `INSERT INTO audit_logs (
         id, organization_id, user_id, admin_user_id, category, action, entity, entity_id,
         ip, user_agent, old_value, new_value, details
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        id,
        params.organizationId ?? null,
        params.adminUserId,
        params.adminUserId,
        params.category,
        params.action,
        params.entity,
        params.entityId ?? null,
        ip,
        userAgent,
        oldStr,
        newStr,
        detailsStr
      ]
    );
  } catch (err) {
    console.error("[AdminAuditLog] Error recording admin audit log:", err);
  }
}

// server/routes/auth.ts
var authRouter = Router();
var loginSchema = z.object({
  login: z.string().min(1, "\u041B\u043E\u0433\u0438\u043D \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u043F\u0443\u0441\u0442\u044B\u043C"),
  password: z.string().min(1, "\u041F\u0430\u0440\u043E\u043B\u044C \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u043F\u0443\u0441\u0442\u044B\u043C")
});
var registerManagerSchema = z.object({
  fullName: z.string().trim().min(2, "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0424\u0418\u041E (\u043C\u0438\u043D\u0438\u043C\u0443\u043C 2 \u0441\u0438\u043C\u0432\u043E\u043B\u0430)").max(150),
  email: z.string().trim().email("\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 Email").max(180),
  phone: z.string().trim().min(10, "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u043D\u043E\u043C\u0435\u0440 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430").max(30),
  password: z.string().min(6, "\u041F\u0430\u0440\u043E\u043B\u044C \u0434\u043E\u043B\u0436\u0435\u043D \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u043D\u0435 \u043C\u0435\u043D\u0435\u0435 6 \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432").max(128),
  acceptPrivacy: z.literal(true, {
    message: "\u041D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E \u0441\u043E\u0433\u043B\u0430\u0441\u0438\u0435 \u043D\u0430 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0443 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0445 \u0434\u0430\u043D\u043D\u044B\u0445"
  }),
  acceptTerms: z.literal(true, {
    message: "\u041D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E \u043F\u0440\u0438\u043D\u044F\u0442\u044C \u0443\u0441\u043B\u043E\u0432\u0438\u044F \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C\u0441\u043A\u043E\u0433\u043E \u0441\u043E\u0433\u043B\u0430\u0448\u0435\u043D\u0438\u044F"
  })
});
function normalizePhone(input) {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 11 && (digits.startsWith("7") || digits.startsWith("8"))) {
    return "+7" + digits.slice(1);
  }
  if (digits.length === 10) {
    return "+7" + digits;
  }
  return input.trim();
}
authRouter.get("/csrf-token", (req, res) => {
  const csrfToken = setCsrfCookie(res, req);
  res.json({ success: true, csrfToken });
});
authRouter.post("/register-manager", loginRateLimiter, async (req, res) => {
  try {
    const parse = registerManagerSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0437\u0430\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0435 \u043F\u043E\u043B\u0435\u0439" }
      });
      return;
    }
    const { fullName, email, phone, password } = parse.data;
    const cleanEmail = email.trim().toLowerCase();
    const normalizedPhone = normalizePhone(phone);
    if (normalizedPhone.replace(/\D/g, "").length < 11) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u043D\u043E\u043C\u0435\u0440 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430 \u0432 \u0444\u043E\u0440\u043C\u0430\u0442\u0435 +7..." }
      });
      return;
    }
    const dupRes = await db.query(
      `SELECT id FROM users
       WHERE LOWER(email) = LOWER($1)
          OR phone = $2
          OR LOWER(login) = LOWER($1)
          OR login = $2`,
      [cleanEmail, normalizedPhone]
    );
    if (dupRes.rows.length > 0) {
      res.status(409).json({
        success: false,
        error: {
          code: "ACCOUNT_EXISTS",
          message: "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C \u0441 \u0442\u0430\u043A\u0438\u043C Email \u0438\u043B\u0438 \u043D\u043E\u043C\u0435\u0440\u043E\u043C \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430 \u0443\u0436\u0435 \u0437\u0430\u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0438\u0440\u043E\u0432\u0430\u043D. \u0412\u044B\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u0432\u0445\u043E\u0434."
        }
      });
      return;
    }
    const userId = `mgr-${uuidv44()}`;
    const salt = bcrypt2.genSaltSync(10);
    const passwordHash = bcrypt2.hashSync(password, salt);
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    await db.query(
      `INSERT INTO users (
         id, login, password_hash, name, email, phone, role, status,
         active_organization_id, is_part_time, is_senior, position,
         consent_privacy_at, consent_terms_at
       ) VALUES ($1, $2, $3, $4, $5, $6, 'manager', 'active', NULL, FALSE, FALSE, '\u041D\u0430\u0447\u0430\u043B\u044C\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430', $7, $7)`,
      [userId, normalizedPhone, passwordHash, fullName.trim(), cleanEmail, normalizedPhone, nowIso]
    );
    const sessionToken = uuidv44();
    const tokenHash = hashSessionToken(sessionToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1e3).toISOString();
    await db.query(
      "INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)",
      [`sess-${uuidv44()}`, userId, tokenHash, expiresAt]
    );
    const isHttps = isSecureRequest(req);
    res.cookie("pvz_session", sessionToken, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? "none" : "lax",
      maxAge: 30 * 24 * 60 * 60 * 1e3,
      ...isHttps ? { partitioned: true } : {}
    });
    const csrfToken = setCsrfCookie(res, req);
    await logAudit(req, userId, "REGISTER_MANAGER", "user", userId, { email: cleanEmail, phone: normalizedPhone }, null);
    res.status(201).json({
      success: true,
      token: sessionToken,
      csrfToken,
      user: {
        id: userId,
        login: normalizedPhone,
        email: cleanEmail,
        phone: normalizedPhone,
        name: fullName.trim(),
        role: "manager",
        platform_role: null,
        status: "active",
        organization_id: null,
        org_role: null,
        organization: null,
        subscription: null,
        is_part_time: false,
        is_senior: false,
        position: "\u041D\u0430\u0447\u0430\u043B\u044C\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430",
        pay_type: "hourly",
        hourly_rate: 350,
        shift_rate: 3500,
        night_rate: 0,
        locations: []
      }
    });
  } catch (err) {
    console.error("[Auth] Register manager error:", err);
    res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "\u0412\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u044F\u044F \u043E\u0448\u0438\u0431\u043A\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0430 \u043F\u0440\u0438 \u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0430\u0446\u0438\u0438" }
    });
  }
});
authRouter.post("/login", loginRateLimiter, async (req, res) => {
  try {
    const parseResult = loginSchema.safeParse(req.body);
    if (!parseResult.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parseResult.error.issues?.[0]?.message || "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435" }
      });
      return;
    }
    const { login, password } = parseResult.data;
    const cleanLogin = login.trim();
    const normalizedPhone = normalizePhone(cleanLogin);
    const userRes = await db.query(
      `SELECT id, login, email, phone, password_hash, name, role, platform_role, status, active_organization_id,
              is_part_time, is_senior, telegram_username, position, pay_type, hourly_rate, shift_rate, night_rate
       FROM users
       WHERE LOWER(login) = LOWER($1)
          OR login = $2
          OR LOWER(COALESCE(email, '')) = LOWER($1)
          OR COALESCE(phone, '') = $2`,
      [cleanLogin, normalizedPhone]
    );
    if (userRes.rows.length === 0) {
      res.status(401).json({
        success: false,
        error: { code: "INVALID_CREDENTIALS", message: "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u043B\u043E\u0433\u0438\u043D \u0438\u043B\u0438 \u043F\u0430\u0440\u043E\u043B\u044C" }
      });
      return;
    }
    const user = userRes.rows[0];
    const isPasswordValid = await bcrypt2.compare(password, user.password_hash);
    if (!isPasswordValid) {
      res.status(401).json({
        success: false,
        error: { code: "INVALID_CREDENTIALS", message: "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u043B\u043E\u0433\u0438\u043D \u0438\u043B\u0438 \u043F\u0430\u0440\u043E\u043B\u044C" }
      });
      return;
    }
    if (user.status === "blocked" || user.status === "archived") {
      res.status(403).json({
        success: false,
        error: { code: "ACCOUNT_BLOCKED", message: "\u0423\u0447\u0435\u0442\u043D\u0430\u044F \u0437\u0430\u043F\u0438\u0441\u044C \u0437\u0430\u0431\u043B\u043E\u043A\u0438\u0440\u043E\u0432\u0430\u043D\u0430 \u0438\u043B\u0438 \u0430\u0440\u0445\u0438\u0432\u0438\u0440\u043E\u0432\u0430\u043D\u0430" }
      });
      return;
    }
    let organizationId = user.active_organization_id || null;
    let orgRole = null;
    if (organizationId) {
      const mem = await db.query(
        "SELECT org_role FROM organization_members WHERE organization_id = $1 AND user_id = $2",
        [organizationId, user.id]
      );
      orgRole = mem.rows[0]?.org_role || user.role;
    } else {
      const mem = await db.query(
        "SELECT organization_id, org_role FROM organization_members WHERE user_id = $1 AND status = 'active' LIMIT 1",
        [user.id]
      );
      if (mem.rows.length > 0) {
        organizationId = mem.rows[0].organization_id;
        orgRole = mem.rows[0].org_role;
      }
    }
    const [organization, subscription] = organizationId ? await Promise.all([
      getOrganizationById(organizationId),
      getOrganizationSubscription(organizationId)
    ]) : [null, null];
    const sessionToken = uuidv44();
    const tokenHash = hashSessionToken(sessionToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1e3).toISOString();
    await db.query(
      "INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)",
      [`sess-${uuidv44()}`, user.id, tokenHash, expiresAt]
    );
    const locRes = organizationId ? await db.query(
      `SELECT l.code FROM locations l
           JOIN user_locations ul ON ul.location_id = l.id
           WHERE ul.user_id = $1 AND l.organization_id = $2`,
      [user.id, organizationId]
    ) : { rows: [] };
    const locations = locRes.rows.map((r) => r.code);
    const isHttps = isSecureRequest(req);
    res.cookie("pvz_session", sessionToken, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? "none" : "lax",
      maxAge: 30 * 24 * 60 * 60 * 1e3,
      ...isHttps ? { partitioned: true } : {}
    });
    const csrfToken = setCsrfCookie(res, req);
    await logAudit(req, user.id, "LOGIN", "user", user.id, { role: user.role, login: user.login }, organizationId);
    res.json({
      success: true,
      token: sessionToken,
      csrfToken,
      user: {
        id: user.id,
        login: user.login,
        email: user.email || void 0,
        phone: user.phone || void 0,
        name: user.name,
        role: user.role,
        platform_role: user.platform_role || null,
        status: user.status,
        organization_id: organizationId,
        org_role: orgRole,
        organization,
        subscription,
        is_part_time: Boolean(user.is_part_time),
        is_senior: Boolean(user.is_senior),
        telegram_username: user.telegram_username,
        position: user.position || "\u0420\u0430\u0431\u043E\u0442\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430",
        pay_type: user.pay_type || "hourly",
        hourly_rate: user.hourly_rate != null ? Number(user.hourly_rate) : 350,
        shift_rate: user.shift_rate != null ? Number(user.shift_rate) : 3500,
        night_rate: user.night_rate != null ? Number(user.night_rate) : 0,
        locations
      }
    });
  } catch (err) {
    console.error("[Auth] Login error:", err);
    res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "\u0412\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u044F\u044F \u043E\u0448\u0438\u0431\u043A\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0430 \u043F\u0440\u0438 \u0432\u0445\u043E\u0434\u0435" }
    });
  }
});
authRouter.post("/logout", requireAuth, async (req, res) => {
  try {
    let token = req.cookies?.pvz_session;
    if (!token && req.headers.authorization?.startsWith("Bearer ")) {
      token = req.headers.authorization.split(" ")[1];
    }
    if (token) {
      const tokenHash = hashSessionToken(token);
      await db.query("DELETE FROM sessions WHERE token_hash = $1", [tokenHash]);
    }
    const isHttps = isSecureRequest(req);
    const clearOpts = {
      path: "/",
      secure: isHttps,
      sameSite: isHttps ? "none" : "lax"
    };
    res.clearCookie("pvz_session", clearOpts);
    res.clearCookie("pvz_csrf", clearOpts);
    if (req.user) {
      await logAudit(req, req.user.id, "LOGOUT", "user", req.user.id);
    }
    res.json({ success: true, message: "\u0423\u0441\u043F\u0435\u0448\u043D\u044B\u0439 \u0432\u044B\u0445\u043E\u0434 \u0438\u0437 \u0441\u0438\u0441\u0442\u0435\u043C\u044B" });
  } catch (err) {
    console.error("[Auth] Logout error:", err);
    res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u0432\u044B\u0445\u043E\u0434\u0435 \u0438\u0437 \u0441\u0438\u0441\u0442\u0435\u043C\u044B" }
    });
  }
});
authRouter.get("/me", requireAuth, (req, res) => {
  const csrfToken = req.cookies?.pvz_csrf || setCsrfCookie(res, req);
  res.json({
    success: true,
    csrfToken,
    user: {
      id: req.user.id,
      login: req.user.login,
      email: req.user.email,
      phone: req.user.phone,
      name: req.user.name,
      role: req.user.role,
      platform_role: req.user.platformRole || null,
      status: req.user.status,
      organization_id: req.user.organizationId,
      org_role: req.user.orgRole,
      organization: req.user.organization || null,
      subscription: req.user.subscription || null,
      is_part_time: req.user.isPartTime,
      is_senior: req.user.isSenior,
      telegram_username: req.user.telegramUsername,
      position: req.user.position || "\u0420\u0430\u0431\u043E\u0442\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430",
      pay_type: req.user.payType || "hourly",
      hourly_rate: req.user.hourlyRate ?? 350,
      shift_rate: req.user.shiftRate ?? 3500,
      night_rate: req.user.nightRate ?? 0,
      locations: req.user.locations
    }
  });
});

// server/routes/organization.ts
import { Router as Router2 } from "express";
import { z as z2 } from "zod";
var organizationRouter = Router2();
var createOrgSchema = z2.object({
  name: z2.string().trim().min(2, "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438").max(120),
  inn: z2.string().trim().max(20).optional(),
  timezone: z2.string().trim().max(64).optional(),
  selectedPlan: z2.string().optional(),
  selectedPeriod: z2.union([z2.number(), z2.string()]).optional()
});
var updateOrgSchema = z2.object({
  name: z2.string().trim().min(2, "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438").max(120).optional(),
  inn: z2.string().trim().max(20).optional(),
  timezone: z2.string().trim().max(64).optional()
});
organizationRouter.get("/", requireAuth, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    if (!orgId) {
      res.json({
        success: true,
        organization: null,
        subscription: null,
        usage: { locationsCount: 0, staffCount: 0 }
      });
      return;
    }
    const [organization, subscription, usage] = await Promise.all([
      getOrganizationById(orgId),
      getOrganizationSubscription(orgId),
      getOrganizationUsage(orgId)
    ]);
    res.json({ success: true, organization, subscription, usage });
  } catch (err) {
    console.error("[Organization] Get error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0434\u0430\u043D\u043D\u044B\u0445 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438" } });
  }
});
organizationRouter.post("/", requireManager, async (req, res) => {
  try {
    if (req.user.organizationId) {
      res.status(409).json({
        success: false,
        error: { code: "ORGANIZATION_EXISTS", message: "\u041E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044F \u0443\u0436\u0435 \u0441\u043E\u0437\u0434\u0430\u043D\u0430 \u0434\u043B\u044F \u0432\u0430\u0448\u0435\u0439 \u0443\u0447\u0451\u0442\u043D\u043E\u0439 \u0437\u0430\u043F\u0438\u0441\u0438" }
      });
      return;
    }
    const parse = createOrgSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438" }
      });
      return;
    }
    const { name, inn, timezone, selectedPlan, selectedPeriod } = parse.data;
    const { organization, subscription } = await createOrganizationWithTrial({
      ownerUserId: req.user.id,
      name,
      inn,
      timezone,
      selectedTariffId: isValidTariffId(selectedPlan) ? selectedPlan : void 0,
      selectedPeriodMonths: normalizeBillingPeriod(selectedPeriod || 1)
    });
    await logAudit(
      req,
      req.user.id,
      "CREATE_ORGANIZATION",
      "organization",
      organization.id,
      { name: organization.name, trialEndsAt: subscription.trialEndsAt },
      organization.id
    );
    res.status(201).json({
      success: true,
      organization,
      subscription,
      usage: { locationsCount: 0, staffCount: 0 }
    });
  } catch (err) {
    console.error("[Organization] Create error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u044F \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438" } });
  }
});
organizationRouter.patch("/", requireManager, requireOrganization, async (req, res) => {
  try {
    const parse = updateOrgSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435" }
      });
      return;
    }
    const orgId = req.user.organizationId;
    const { name, inn, timezone } = parse.data;
    const updates = ["updated_at = CURRENT_TIMESTAMP"];
    const params = [];
    if (name !== void 0) {
      params.push(name);
      updates.push(`name = $${params.length}`);
    }
    if (inn !== void 0) {
      params.push(inn || null);
      updates.push(`inn = $${params.length}`);
    }
    if (timezone !== void 0) {
      params.push(timezone || "Europe/Moscow");
      updates.push(`timezone = $${params.length}`);
    }
    params.push(orgId);
    await db.query(`UPDATE organizations SET ${updates.join(", ")} WHERE id = $${params.length}`, params);
    const organization = await getOrganizationById(orgId);
    await logAudit(req, req.user.id, "UPDATE_ORGANIZATION", "organization", orgId, { name, inn, timezone });
    res.json({ success: true, organization });
  } catch (err) {
    console.error("[Organization] Update error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438" } });
  }
});
organizationRouter.get("/usage", requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const [usage, subscription] = await Promise.all([
      getOrganizationUsage(orgId),
      getOrganizationSubscription(orgId)
    ]);
    res.json({
      success: true,
      usage: {
        ...usage,
        maxLocations: subscription?.maxLocations ?? 1,
        maxStaff: subscription?.maxStaff ?? 2,
        tariffId: subscription?.tariffId ?? "start",
        tariffName: subscription?.tariffName ?? "\u0421\u0442\u0430\u0440\u0442"
      }
    });
  } catch (err) {
    console.error("[Organization] Usage error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0438 \u043B\u0438\u043C\u0438\u0442\u043E\u0432" } });
  }
});

// server/routes/billing.ts
import { Router as Router3 } from "express";
import { z as z3 } from "zod";

// server/services/payments.ts
import crypto2 from "crypto";
import { v4 as uuidv45 } from "uuid";
function getPaymentProvidersStatus() {
  const yookassaConfigured = Boolean(process.env.YOOKASSA_SHOP_ID && process.env.YOOKASSA_SECRET_KEY);
  return [
    {
      method: "card",
      label: "\u0411\u0430\u043D\u043A\u043E\u0432\u0441\u043A\u0430\u044F \u043A\u0430\u0440\u0442\u0430 (\u041C\u0418\u0420 / Visa / Mastercard)",
      configured: yookassaConfigured,
      provider: "yookassa",
      reason: yookassaConfigured ? void 0 : "\u041F\u043B\u0430\u0442\u0451\u0436\u043D\u044B\u0439 \u0448\u043B\u044E\u0437 \u042EKassa \u043D\u0435 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0451\u043D: \u0437\u0430\u0434\u0430\u0439\u0442\u0435 YOOKASSA_SHOP_ID \u0438 YOOKASSA_SECRET_KEY \u0432 \u043A\u043E\u043D\u0444\u0438\u0433\u0443\u0440\u0430\u0446\u0438\u0438 \u0441\u0435\u0440\u0432\u0435\u0440\u0430."
    },
    {
      method: "sbp",
      label: "\u0421\u0411\u041F (\u0421\u0438\u0441\u0442\u0435\u043C\u0430 \u0431\u044B\u0441\u0442\u0440\u044B\u0445 \u043F\u043B\u0430\u0442\u0435\u0436\u0435\u0439)",
      configured: yookassaConfigured,
      provider: "yookassa",
      reason: yookassaConfigured ? void 0 : "\u041E\u043F\u043B\u0430\u0442\u0430 \u0447\u0435\u0440\u0435\u0437 \u0421\u0411\u041F \u043D\u0435 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0430: \u0442\u0440\u0435\u0431\u0443\u044E\u0442\u0441\u044F \u0443\u0447\u0451\u0442\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u0448\u043B\u044E\u0437\u0430 \u042EKassa \u0438\u043B\u0438 \u0421\u0411\u041F."
    },
    {
      method: "invoice",
      label: "\u0411\u0435\u0437\u043D\u0430\u043B\u0438\u0447\u043D\u044B\u0439 \u0441\u0447\u0451\u0442 \u0434\u043B\u044F \u044E\u0440\u043B\u0438\u0446 \u0438 \u0418\u041F",
      configured: true,
      provider: "manual_invoice"
    },
    {
      method: "yandex_split",
      label: "\u041E\u043F\u043B\u0430\u0442\u0430 \u0447\u0430\u0441\u0442\u044F\u043C\u0438 (\u042F\u043D\u0434\u0435\u043A\u0441 \u0421\u043F\u043B\u0438\u0442)",
      configured: false,
      provider: "yandex_split",
      reason: "\u041C\u043E\u0434\u0443\u043B\u044C \u042F\u043D\u0434\u0435\u043A\u0441 \u0421\u043F\u043B\u0438\u0442 \u043D\u0435 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0451\u043D: \u0442\u0440\u0435\u0431\u0443\u044E\u0442\u0441\u044F \u043A\u043B\u044E\u0447 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0430 \u0438 \u0434\u043E\u0433\u043E\u0432\u043E\u0440 \u042F\u043D\u0434\u0435\u043A\u0441 \u041F\u044D\u0439."
    }
  ];
}
async function createCheckout(input) {
  const downgradeCheck = await validateTariffDowngrade(input.organizationId, input.tariffId);
  if (!downgradeCheck.allowed) {
    return {
      ok: false,
      code: "DOWNGRADE_BLOCKED",
      message: downgradeCheck.reason
    };
  }
  let appliedPromoCode = null;
  let appliedPromoId = null;
  let promoDiscountPercent = 0;
  if (input.promoCode && input.promoCode.trim().length > 0) {
    const promoRes = await validatePromoCode(input.promoCode);
    if (!promoRes.valid) {
      return {
        ok: false,
        code: "INVALID_PROMO",
        message: promoRes.reason || "\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434 \u043D\u0435\u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u0435\u043D"
      };
    }
    appliedPromoCode = promoRes.code;
    appliedPromoId = promoRes.promoId || null;
    promoDiscountPercent = promoRes.discountPercent;
  }
  const [calc, livePricing] = await Promise.all([
    calculateLiveTariffPrice(input.tariffId, input.periodMonths, promoDiscountPercent),
    getLivePricingConfig()
  ]);
  const tariff = livePricing.planById[input.tariffId] || TARIFF_BY_ID[input.tariffId];
  const payableAmountRub = calc.finalAfterPromoRub;
  if (input.paymentMethod === "yandex_split") {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message: "\u041E\u043F\u043B\u0430\u0442\u0430 \u0447\u0435\u0440\u0435\u0437 \u042F\u043D\u0434\u0435\u043A\u0441 \u0421\u043F\u043B\u0438\u0442 \u043D\u0435 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0430 (\u043E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u044E\u0442 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u043C\u0435\u0440\u0447\u0430\u043D\u0442\u0430 \u042F\u043D\u0434\u0435\u043A\u0441 \u041F\u044D\u0439). \u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0434\u0440\u0443\u0433\u043E\u0439 \u0441\u043F\u043E\u0441\u043E\u0431 \u043E\u043F\u043B\u0430\u0442\u044B."
    };
  }
  if (input.paymentMethod === "invoice") {
    const paymentId2 = `pay-${uuidv45()}`;
    const todayCompact = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10).replace(/-/g, "");
    const invoiceNumber = `\u0421\u0427-${todayCompact}-${paymentId2.slice(-4).toUpperCase()}`;
    const reqPayload = {
      companyName: input.companyRequisites?.companyName?.trim() || input.organizationName,
      inn: input.companyRequisites?.inn?.trim() || "",
      kpp: input.companyRequisites?.kpp?.trim() || "",
      address: input.companyRequisites?.address?.trim() || ""
    };
    await db.transaction(async (client) => {
      if (appliedPromoId) {
        await client.query(
          `UPDATE promo_codes
           SET used_count = used_count + 1, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 AND is_active = TRUE AND (max_uses IS NULL OR used_count < max_uses)`,
          [appliedPromoId]
        );
      }
      await client.query(
        `INSERT INTO payments (
           id, organization_id, user_id, tariff_id, period_months, discount_percent,
           amount_rub, promo_code, promo_discount_rub, payment_method, provider, status, invoice_number, company_requisites, metadata
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'invoice', 'manual_invoice', 'pending', $10, $11, $12)`,
        [
          paymentId2,
          input.organizationId,
          input.userId,
          calc.tariffId,
          calc.months,
          calc.discountPercent,
          payableAmountRub,
          appliedPromoCode,
          calc.promoDiscountRub,
          invoiceNumber,
          JSON.stringify(reqPayload),
          JSON.stringify({
            tariffName: tariff.name,
            promoCode: appliedPromoCode,
            promoDiscountPercent,
            note: "Awaiting bank settlement confirmation"
          })
        ]
      );
    });
    return {
      ok: true,
      payment: {
        id: paymentId2,
        tariffId: calc.tariffId,
        periodMonths: calc.months,
        discountPercent: calc.discountPercent,
        amountRub: payableAmountRub,
        promoCode: appliedPromoCode || void 0,
        promoDiscountRub: calc.promoDiscountRub || void 0,
        paymentMethod: "invoice",
        provider: "manual_invoice",
        status: "pending",
        invoiceNumber,
        companyRequisites: reqPayload,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    };
  }
  const shopId = process.env.YOOKASSA_SHOP_ID?.trim();
  const secretKey = process.env.YOOKASSA_SECRET_KEY?.trim();
  if (!shopId || !secretKey) {
    return {
      ok: false,
      code: "PROVIDER_NOT_CONFIGURED",
      message: input.paymentMethod === "sbp" ? "\u041E\u043F\u043B\u0430\u0442\u0430 \u0447\u0435\u0440\u0435\u0437 \u0421\u0411\u041F \u0432\u0440\u0435\u043C\u0435\u043D\u043D\u043E \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0430: \u043D\u0435 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043D\u044B \u0440\u0435\u043A\u0432\u0438\u0437\u0438\u0442\u044B \u043F\u043B\u0430\u0442\u0451\u0436\u043D\u043E\u0433\u043E \u043F\u0440\u043E\u0432\u0430\u0439\u0434\u0435\u0440\u0430 (\u042EKassa / \u0421\u0411\u041F). \u0412\u044B \u043C\u043E\u0436\u0435\u0442\u0435 \u0441\u0444\u043E\u0440\u043C\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0441\u0447\u0451\u0442 \u043D\u0430 \u043E\u043F\u043B\u0430\u0442\u0443." : "\u041E\u043D\u043B\u0430\u0439\u043D-\u043E\u043F\u043B\u0430\u0442\u0430 \u043A\u0430\u0440\u0442\u043E\u0439 \u043D\u0435 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0430: \u043D\u0435 \u0437\u0430\u0434\u0430\u043D\u044B \u043A\u043B\u044E\u0447\u0438 \u043F\u043B\u0430\u0442\u0451\u0436\u043D\u043E\u0433\u043E \u043F\u0440\u043E\u0432\u0430\u0439\u0434\u0435\u0440\u0430 \u042EKassa \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0435. \u0412\u044B \u043C\u043E\u0436\u0435\u0442\u0435 \u0441\u0444\u043E\u0440\u043C\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0441\u0447\u0451\u0442 \u043D\u0430 \u043E\u043F\u043B\u0430\u0442\u0443."
    };
  }
  const paymentId = `pay-${uuidv45()}`;
  const idempotenceKey = uuidv45();
  const authHeader = "Basic " + Buffer.from(`${shopId}:${secretKey}`).toString("base64");
  const amountFormatted = payableAmountRub.toFixed(2);
  const returnUrl = input.returnUrl || "http://localhost:3000/app?billing=return";
  const payload = {
    amount: {
      value: amountFormatted,
      currency: "RUB"
    },
    capture: true,
    confirmation: {
      type: "redirect",
      return_url: returnUrl
    },
    description: `SKLADIN: \u0442\u0430\u0440\u0438\u0444 \xAB${tariff.name}\xBB \u043D\u0430 ${calc.months} \u043C\u0435\u0441. (${input.organizationName})`,
    metadata: {
      internal_payment_id: paymentId,
      organization_id: input.organizationId,
      tariff_id: calc.tariffId,
      period_months: String(calc.months),
      promo_code: appliedPromoCode || ""
    }
  };
  if (input.paymentMethod === "sbp") {
    payload.payment_method_data = { type: "sbp" };
  } else if (input.paymentMethod === "card") {
    payload.payment_method_data = { type: "bank_card" };
  }
  try {
    const response = await fetch("https://api.yookassa.ru/v3/payments", {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Idempotence-Key": idempotenceKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok || !data?.id) {
      console.error("[Payments] YooKassa API error:", response.status, data);
      return {
        ok: false,
        code: "PROVIDER_ERROR",
        message: data?.description || "\u041F\u043B\u0430\u0442\u0451\u0436\u043D\u044B\u0439 \u0448\u043B\u044E\u0437 \u043E\u0442\u043A\u043B\u043E\u043D\u0438\u043B \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u0435 \u043F\u043B\u0430\u0442\u0435\u0436\u0430. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u043F\u043E\u0437\u0436\u0435."
      };
    }
    const confirmationUrl = data.confirmation?.confirmation_url || void 0;
    const providerPaymentId = String(data.id);
    await db.transaction(async (client) => {
      if (appliedPromoId) {
        await client.query(
          `UPDATE promo_codes
           SET used_count = used_count + 1, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1 AND is_active = TRUE AND (max_uses IS NULL OR used_count < max_uses)`,
          [appliedPromoId]
        );
      }
      await client.query(
        `INSERT INTO payments (
           id, organization_id, user_id, tariff_id, period_months, discount_percent,
           amount_rub, promo_code, promo_discount_rub, payment_method, provider, provider_payment_id, status, confirmation_url, metadata
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'yookassa', $11, 'pending', $12, $13)`,
        [
          paymentId,
          input.organizationId,
          input.userId,
          calc.tariffId,
          calc.months,
          calc.discountPercent,
          payableAmountRub,
          appliedPromoCode,
          calc.promoDiscountRub,
          input.paymentMethod,
          providerPaymentId,
          confirmationUrl || null,
          JSON.stringify({ idempotenceKey, promoCode: appliedPromoCode })
        ]
      );
    });
    return {
      ok: true,
      payment: {
        id: paymentId,
        tariffId: calc.tariffId,
        periodMonths: calc.months,
        discountPercent: calc.discountPercent,
        amountRub: payableAmountRub,
        paymentMethod: input.paymentMethod,
        provider: "yookassa",
        status: "pending",
        confirmationUrl,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    };
  } catch (err) {
    console.error("[Payments] YooKassa network failure:", err);
    return {
      ok: false,
      code: "PROVIDER_ERROR",
      message: "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u0432\u044F\u0437\u0430\u0442\u044C\u0441\u044F \u0441 \u043F\u043B\u0430\u0442\u0451\u0436\u043D\u044B\u043C \u0448\u043B\u044E\u0437\u043E\u043C. \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u043F\u043E\u043F\u044B\u0442\u043A\u0443 \u043F\u043E\u0437\u0436\u0435."
    };
  }
}
async function listOrganizationPayments(organizationId) {
  const res = await db.query(
    `SELECT id, tariff_id, period_months, discount_percent, amount_rub, payment_method, provider,
            status, invoice_number, confirmation_url, created_at, paid_at
     FROM payments
     WHERE organization_id = $1
     ORDER BY created_at DESC
     LIMIT 30`,
    [organizationId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    tariffId: r.tariff_id || "business",
    periodMonths: Number(r.period_months) || 1,
    discountPercent: Number(r.discount_percent || 0),
    amountRub: Number(r.amount_rub || 0),
    paymentMethod: r.payment_method || "card",
    provider: r.provider,
    status: r.status || "pending",
    invoiceNumber: r.invoice_number || void 0,
    confirmationUrl: r.confirmation_url || void 0,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : (/* @__PURE__ */ new Date()).toISOString(),
    paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : void 0
  }));
}
async function processYooKassaWebhook(params) {
  const shopId = process.env.YOOKASSA_SHOP_ID?.trim();
  const secretKey = process.env.YOOKASSA_SECRET_KEY?.trim();
  const configuredWebhookSecret = process.env.YOOKASSA_WEBHOOK_SECRET?.trim();
  if (!shopId || !secretKey) {
    return { ok: false, status: 503, message: "YooKassa credentials are not configured" };
  }
  if (configuredWebhookSecret && params.webhookHeaderToken) {
    const a = Buffer.from(configuredWebhookSecret);
    const b = Buffer.from(params.webhookHeaderToken);
    if (a.length !== b.length || !crypto2.timingSafeEqual(a, b)) {
      return { ok: false, status: 403, message: "Invalid webhook secret" };
    }
  }
  const eventType = String(params.rawBody?.event || "");
  const providerPaymentId = String(params.rawBody?.object?.id || "");
  if (!eventType || !providerPaymentId) {
    return { ok: false, status: 400, message: "Invalid webhook payload" };
  }
  const externalEventId = `yk:${eventType}:${providerPaymentId}`;
  const dupRes = await db.query("SELECT id FROM payment_events WHERE external_event_id = $1", [externalEventId]);
  if (dupRes.rows.length > 0) {
    return { ok: true, status: 200, message: "Duplicate event ignored" };
  }
  const authHeader = "Basic " + Buffer.from(`${shopId}:${secretKey}`).toString("base64");
  let verifiedPayment = null;
  let signatureValid = false;
  try {
    const verifyRes = await fetch(`https://api.yookassa.ru/v3/payments/${encodeURIComponent(providerPaymentId)}`, {
      method: "GET",
      headers: { Authorization: authHeader }
    });
    if (verifyRes.ok) {
      verifiedPayment = await verifyRes.json();
      signatureValid = Boolean(verifiedPayment?.id === providerPaymentId);
    }
  } catch (err) {
    console.error("[Webhook YooKassa] Verification fetch error:", err);
  }
  const payRes = await db.query(
    "SELECT id, organization_id, user_id, tariff_id, period_months, amount_rub, status FROM payments WHERE provider_payment_id = $1",
    [providerPaymentId]
  );
  const localPayment = payRes.rows[0];
  await db.query(
    `INSERT INTO payment_events (id, provider, external_event_id, payment_id, event_type, payload_json, signature_valid)
     VALUES ($1, 'yookassa', $2, $3, $4, $5, $6)`,
    [
      `pevt-${uuidv45()}`,
      externalEventId,
      localPayment?.id || null,
      eventType,
      JSON.stringify(params.rawBody || {}),
      signatureValid
    ]
  );
  if (!signatureValid || !localPayment) {
    return { ok: false, status: 400, message: "Payment verification failed or unknown payment" };
  }
  const remoteStatus = String(verifiedPayment.status || "");
  const remoteAmount = Number(verifiedPayment.amount?.value || 0);
  const expectedAmount = Number(localPayment.amount_rub || 0);
  if (remoteStatus === "succeeded" && Math.abs(remoteAmount - expectedAmount) < 0.01) {
    if (localPayment.status !== "succeeded") {
      const paidAt = (/* @__PURE__ */ new Date()).toISOString();
      await db.query(
        `UPDATE payments SET status = 'succeeded', paid_at = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [paidAt, localPayment.id]
      );
      await activatePaidSubscription({
        organizationId: localPayment.organization_id,
        tariffId: localPayment.tariff_id || "business",
        periodMonths: Number(localPayment.period_months) || 1,
        actorUserId: localPayment.user_id || null,
        reason: `YOOKASSA_PAYMENT_${localPayment.id}`
      });
    }
  } else if (remoteStatus === "canceled") {
    await db.query(
      `UPDATE payments SET status = 'canceled', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND status = 'pending'`,
      [localPayment.id]
    );
  }
  return { ok: true, status: 200, message: "Webhook processed" };
}

// server/routes/billing.ts
var billingRouter = Router3();
billingRouter.get("/plans", async (_req, res) => {
  try {
    const livePricing = await getLivePricingConfig();
    res.json({
      success: true,
      plans: livePricing.plans,
      periods: livePricing.periods,
      discounts: livePricing.discounts,
      providers: getPaymentProvidersStatus()
    });
  } catch (err) {
    console.error("[Billing] Plans fetch error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0442\u0430\u0440\u0438\u0444\u043E\u0432" } });
  }
});
billingRouter.post("/validate-promo", requireAuth, async (req, res) => {
  try {
    const { code, tariffId, periodMonths } = req.body || {};
    const promo = await validatePromoCode(code);
    if (!promo.valid) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_PROMO", message: promo.reason || "\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434 \u043D\u0435\u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u0435\u043D" }
      });
      return;
    }
    const cleanTariff = isValidTariffId(tariffId) ? tariffId : "business";
    const cleanPeriod = normalizeBillingPeriod(periodMonths || 3);
    const calc = await calculateLiveTariffPrice(cleanTariff, cleanPeriod, promo.discountPercent);
    res.json({
      success: true,
      promo: {
        code: promo.code,
        discountPercent: promo.discountPercent
      },
      calculation: calc
    });
  } catch (err) {
    console.error("[Billing] Validate promo error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438 \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430" } });
  }
});
billingRouter.get("/subscription", requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const [subscription, usage, payments] = await Promise.all([
      getOrganizationSubscription(orgId),
      getOrganizationUsage(orgId),
      listOrganizationPayments(orgId)
    ]);
    res.json({
      success: true,
      subscription,
      usage,
      payments,
      providers: getPaymentProvidersStatus()
    });
  } catch (err) {
    console.error("[Billing] Subscription fetch error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0434\u0430\u043D\u043D\u044B\u0445 \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0438" } });
  }
});
billingRouter.post("/select-hint", requireManager, requireOrganization, async (req, res) => {
  try {
    const { tariffId, periodMonths } = req.body || {};
    if (!isValidTariffId(tariffId)) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u0442\u0430\u0440\u0438\u0444" } });
      return;
    }
    const cleanPeriod = normalizeBillingPeriod(periodMonths);
    const orgId = req.user.organizationId;
    await db.query(
      `UPDATE subscriptions
       SET selected_tariff_id = $1, selected_period_months = $2, updated_at = CURRENT_TIMESTAMP
       WHERE organization_id = $3`,
      [tariffId, cleanPeriod, orgId]
    );
    const subscription = await getOrganizationSubscription(orgId);
    res.json({ success: true, subscription });
  } catch (err) {
    console.error("[Billing] Select hint error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u0432\u044B\u0431\u043E\u0440\u0430 \u0442\u0430\u0440\u0438\u0444\u0430" } });
  }
});
var checkoutSchema = z3.object({
  tariffId: z3.enum(["start", "business", "maximum"]),
  periodMonths: z3.union([z3.literal(1), z3.literal(3), z3.literal(6), z3.literal(12)]),
  paymentMethod: z3.enum(["card", "sbp", "invoice", "yandex_split"]),
  promoCode: z3.string().max(64).optional(),
  returnUrl: z3.string().optional(),
  companyRequisites: z3.object({
    companyName: z3.string().max(180).optional(),
    inn: z3.string().max(20).optional(),
    kpp: z3.string().max(20).optional(),
    address: z3.string().max(300).optional()
  }).optional()
});
billingRouter.post("/checkout", requireManager, requireOrganization, async (req, res) => {
  try {
    const parse = checkoutSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0435 \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440\u044B \u043E\u043F\u043B\u0430\u0442\u044B" }
      });
      return;
    }
    const orgId = req.user.organizationId;
    const orgName = req.user.organization?.name || "\u041E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044F SKLADIN";
    const { tariffId, periodMonths, paymentMethod, promoCode, returnUrl, companyRequisites } = parse.data;
    const result = await createCheckout({
      organizationId: orgId,
      organizationName: orgName,
      userId: req.user.id,
      userEmail: req.user.email,
      tariffId,
      periodMonths,
      paymentMethod,
      promoCode,
      returnUrl,
      companyRequisites
    });
    if (!result.ok) {
      const status = result.code === "DOWNGRADE_BLOCKED" || result.code === "INVALID_PROMO" ? 400 : result.code === "PROVIDER_NOT_CONFIGURED" ? 503 : 502;
      res.status(status).json({
        success: false,
        error: { code: result.code, message: result.message || "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0441\u043E\u0437\u0434\u0430\u0442\u044C \u043F\u043B\u0430\u0442\u0451\u0436" }
      });
      return;
    }
    await logAudit(req, req.user.id, "CREATE_CHECKOUT", "payment", result.payment.id, {
      tariffId,
      periodMonths,
      paymentMethod,
      promoCode: promoCode || null,
      amountRub: result.payment.amountRub
    });
    res.status(201).json({ success: true, payment: result.payment });
  } catch (err) {
    console.error("[Billing] Checkout error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0438\u043D\u0438\u0446\u0438\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u0438 \u043E\u043F\u043B\u0430\u0442\u044B" } });
  }
});
billingRouter.post("/webhooks/yookassa", async (req, res) => {
  try {
    const token = req.headers["x-yookassa-webhook-token"] || req.query.token || void 0;
    const outcome = await processYooKassaWebhook({
      rawBody: req.body,
      webhookHeaderToken: token
    });
    res.status(outcome.status).json({ success: outcome.ok, message: outcome.message });
  } catch (err) {
    console.error("[Billing] Webhook error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Webhook processing error" } });
  }
});

// server/routes/public.ts
import { Router as Router4 } from "express";
import { v4 as uuidv47 } from "uuid";
import { z as z4 } from "zod";

// server/services/telegram.ts
var SHIFT_LABELS = {
  day12: "\u0414\u0435\u043D\u044C 12\u0447 (08:00\u201320:00)",
  night12: "\u041D\u043E\u0447\u044C 12\u0447 (20:00\u201308:00)",
  standard8: "\u0421\u043C\u0435\u043D\u0430 8\u0447",
  part6: "\u041F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u043A\u0430 6\u0447",
  part4: "\u041F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u043A\u0430 4\u0447",
  daily24: "\u0421\u0443\u0442\u043A\u0438 24\u0447",
  standard: "\u0414\u043D\u0435\u0432\u043D\u0430\u044F \u0441\u043C\u0435\u043D\u0430",
  "400+": "\u0420\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u043D\u0430\u044F",
  "500+": "\u041F\u043E\u043B\u043D\u0430\u044F",
  "8h": "8 \u0447\u0430\u0441\u043E\u0432",
  "6h": "6 \u0447\u0430\u0441\u043E\u0432",
  "4h": "4 \u0447\u0430\u0441\u0430",
  shift8h: "8 \u0447\u0430\u0441\u043E\u0432",
  shift4h: "4 \u0447\u0430\u0441\u0430"
};
function escapeMarkdown(text) {
  return text.replace(/([_*[\]()~`>#+\-=|{}.!\\])/g, "\\$1");
}
var DEFAULT_TELEGRAM_TEMPLATES = {
  checkin: {
    id: "checkin",
    name: "\u041E\u0442\u043C\u0435\u0442\u043A\u0430 Check-in",
    description: "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435 \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044E \u043E \u043D\u0430\u0447\u0430\u043B\u0435 \u0441\u043C\u0435\u043D\u044B \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u043C",
    variables: ["{employeeName}", "{location}", "{shiftType}", "{date}"],
    template: "\u{1F514} *\u041D\u043E\u0432\u0430\u044F \u043E\u0442\u043C\u0435\u0442\u043A\u0430 Check-in!*\n\n\u{1F464} *\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A:* {employeeName}\n\u{1F4CD} *\u0421\u043A\u043B\u0430\u0434:* {location}\n\u{1F552} *\u0421\u043C\u0435\u043D\u0430:* {shiftType}\n\u{1F4C5} *\u0414\u0430\u0442\u0430:* {date}"
  },
  daily_report: {
    id: "daily_report",
    name: "\u0415\u0436\u0435\u0434\u043D\u0435\u0432\u043D\u044B\u0439 \u0441\u0432\u043E\u0434\u043D\u044B\u0439 \u043E\u0442\u0447\u0435\u0442 (21:15)",
    description: "\u0412\u0435\u0447\u0435\u0440\u043D\u044F\u044F \u0441\u0432\u043E\u0434\u043A\u0430 \u043F\u043E \u043F\u0440\u043E\u0434\u0430\u0436\u0430\u043C, \u0432\u044B\u0440\u0443\u0447\u043A\u0435 \u0438 \u043F\u0440\u0435\u043C\u0438\u044F\u043C",
    variables: ["{date}", "{staffList}", "{totalRevenue}", "{totalBonus}", "{totalCash}", "{totalCard}"],
    template: "\u{1F4B0} *\u041E\u0442\u0447\u0451\u0442 \u043F\u043E \u043F\u0440\u043E\u0434\u0430\u0436\u0430\u043C \u043D\u0430 {date}*\n\n{staffList}\n\n\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\n\u{1F4B5} \u0418\u0442\u043E\u0433 \u0434\u043D\u044F: *{totalRevenue} \u20BD*\n\u{1F381} \u041F\u0440\u0435\u043C\u0438\u044F: *{totalBonus} \u20BD*\n\u{1F4B5} \u041D\u0430\u043B\u0438\u0447\u043D\u044B\u0435: *{totalCash} \u20BD*\n\u{1F4B3} \u0411\u0435\u0437\u043D\u0430\u043B\u0438\u0447\u043D\u044B\u0435: *{totalCard} \u20BD*"
  },
  swap_status: {
    id: "swap_status",
    name: "\u0420\u0435\u0448\u0435\u043D\u0438\u0435 \u043F\u043E \u0437\u0430\u043C\u0435\u043D\u0435 \u0441\u043C\u0435\u043D\u044B",
    description: "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435 \u043F\u0440\u0438 \u0441\u043E\u0433\u043B\u0430\u0441\u043E\u0432\u0430\u043D\u0438\u0438 \u0438\u043B\u0438 \u043E\u0442\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u0438 \u0437\u0430\u044F\u0432\u043A\u0438 \u0431\u0438\u0440\u0436\u0438",
    variables: ["{status}", "{date}", "{location}", "{requesterName}", "{candidateName}"],
    template: "\u{1F4CB} *\u0420\u0435\u0448\u0435\u043D\u0438\u0435 \u043F\u043E \u0437\u0430\u043C\u0435\u043D\u0435 \u0441\u043C\u0435\u043D\u044B: {status}*\n\u{1F4C5} \u0414\u0430\u0442\u0430: *{date}* ({location})\n\u{1F464} \u041F\u0435\u0440\u0435\u0434\u0430\u043B: *{requesterName}*\n\u{1F464} \u041F\u0440\u0438\u043D\u044F\u043B: *{candidateName}*"
  },
  thank_you: {
    id: "thank_you",
    name: "\u0411\u043B\u0430\u0433\u043E\u0434\u0430\u0440\u043D\u043E\u0441\u0442\u044C \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0443",
    description: "\u041E\u0442\u043F\u0440\u0430\u0432\u043A\u0430 \u0431\u043B\u0430\u0433\u043E\u0434\u0430\u0440\u043D\u043E\u0441\u0442\u0438 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0443 \u0441\u043C\u0435\u043D\u044B \u043E\u0442 \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044F",
    variables: ["{location}"],
    template: "\u2764\uFE0F *\u0411\u043B\u0430\u0433\u043E\u0434\u0430\u0440\u043D\u043E\u0441\u0442\u044C \u043E\u0442 \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044F*\n\u0420\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u0432\u044B\u0440\u0430\u0436\u0430\u0435\u0442 \u043E\u0433\u0440\u043E\u043C\u043D\u0443\u044E \u0431\u043B\u0430\u0433\u043E\u0434\u0430\u0440\u043D\u043E\u0441\u0442\u044C \u0437\u0430 \u043E\u0442\u043B\u0438\u0447\u043D\u0443\u044E \u0440\u0430\u0431\u043E\u0442\u0443 \u043D\u0430 \u0441\u043A\u043B\u0430\u0434\u0435 {location}! \u0422\u0430\u043A \u0434\u0435\u0440\u0436\u0430\u0442\u044C!"
  }
};
var TelegramService = class {
  constructor() {
    this.knownUserChats = /* @__PURE__ */ new Map();
  }
  async getSettingsForOrg(organizationId) {
    const stored = await getOrgSetting(organizationId, "telegram_settings", null);
    if (stored && (stored.botToken || stored.managerChatId)) {
      return stored;
    }
    if (organizationId === DEFAULT_LEGACY_ORG_ID) {
      return {
        botToken: process.env.TELEGRAM_BOT_TOKEN || "",
        managerChatId: process.env.MANAGER_TELEGRAM_ID || "",
        botUsername: "",
        updatedAt: void 0
      };
    }
    return {
      botToken: "",
      managerChatId: "",
      botUsername: "",
      updatedAt: void 0
    };
  }
  async setSettingsForOrg(organizationId, settings) {
    await setOrgSetting(organizationId, "telegram_settings", {
      botToken: settings.botToken,
      managerChatId: settings.managerChatId,
      botUsername: settings.botUsername || "",
      updatedAt: settings.updatedAt || (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  async clearSettingsForOrg(organizationId) {
    await setOrgSetting(organizationId, "telegram_settings", {
      botToken: "",
      managerChatId: "",
      botUsername: "",
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  async isConfiguredForOrg(organizationId) {
    const s = await this.getSettingsForOrg(organizationId);
    return Boolean(s.botToken && s.managerChatId);
  }
  // Legacy env-level helpers (used only by global leads / fallback)
  isConfigured() {
    return Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.MANAGER_TELEGRAM_ID);
  }
  getManagerChatId() {
    return process.env.MANAGER_TELEGRAM_ID || "";
  }
  async sendMessageWithToken(text, token, targetChatId) {
    if (!token || !targetChatId) {
      return { success: true, simulated: true };
    }
    try {
      let response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: targetChatId,
          text,
          parse_mode: "Markdown"
        })
      });
      let resData = await response.json();
      if (!response.ok || !resData.ok) {
        response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: targetChatId,
            text
          })
        });
        resData = await response.json();
      }
      if (!response.ok || !resData.ok) {
        return { success: false, error: resData.description || "\u041E\u0448\u0438\u0431\u043A\u0430 Telegram API" };
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  async sendMessage(text, chatId) {
    const token = process.env.TELEGRAM_BOT_TOKEN || "";
    const targetChatId = chatId || process.env.MANAGER_TELEGRAM_ID || "";
    return this.sendMessageWithToken(text, token, targetChatId);
  }
  async sendMessageForOrg(organizationId, text, chatId) {
    const cfg = await this.getSettingsForOrg(organizationId);
    const targetChat = chatId || cfg.managerChatId;
    return this.sendMessageWithToken(text, cfg.botToken, targetChat);
  }
  async generateDailySalesReportTextForOrg(organizationId, targetDate) {
    const now = /* @__PURE__ */ new Date();
    const formatter = new Intl.DateTimeFormat("ru-RU", {
      timeZone: "Europe/Moscow",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    });
    const parts = formatter.formatToParts(now);
    const day = parts.find((p) => p.type === "day")?.value || "01";
    const month = parts.find((p) => p.type === "month")?.value || "01";
    const year = parts.find((p) => p.type === "year")?.value || "2026";
    const dateFormatted = `${year}-${month}-${day}`;
    const displayDate = `${day}.${month}.${year}`;
    const dateToQuery = targetDate || dateFormatted;
    const staffRes = await db.query(
      "SELECT id, name FROM users WHERE active_organization_id = $1 AND role = 'employee' AND status = 'active' ORDER BY name ASC",
      [organizationId]
    );
    const checkinsRes = await db.query(
      "SELECT user_id, location_code, shift_type FROM checkins WHERE organization_id = $1 AND date = $2",
      [organizationId, dateToQuery]
    );
    const salesRes = await db.query(
      "SELECT user_id, total, photo_cash, photo_card, print_cash, print_card, lamination_cash, lamination_card, bonus FROM sales WHERE organization_id = $1 AND date = $2",
      [organizationId, dateToQuery]
    );
    const checkinMap = new Map(checkinsRes.rows.map((c) => [c.user_id, c]));
    const salesMap = new Map(salesRes.rows.map((s) => [s.user_id, s]));
    let totalRevenue = 0;
    let totalCash = 0;
    let totalCard = 0;
    let totalBonus = 0;
    const lines = [`\u{1F4B0} *\u041E\u0442\u0447\u0451\u0442 \u043F\u043E \u043F\u0440\u043E\u0434\u0430\u0436\u0430\u043C \u043D\u0430 ${displayDate}*
`];
    if (staffRes.rows.length === 0) {
      lines.push("_(\u0410\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432 \u0432 \u0441\u0438\u0441\u0442\u0435\u043C\u0435 \u043D\u0435\u0442)_");
    } else {
      for (const emp of staffRes.rows) {
        const safeName = escapeMarkdown(emp.name);
        const checkin = checkinMap.get(emp.id);
        if (!checkin) {
          lines.push(`\u{1F534} ${safeName} \u2014 \u043D\u0435\u0442 check-in`);
        } else {
          const shiftLabel = SHIFT_LABELS[checkin.shift_type] || checkin.shift_type;
          const sale = salesMap.get(emp.id);
          if (sale) {
            const empTotal = Number(sale.total || 0);
            const empCash = Number(sale.photo_cash || 0) + Number(sale.print_cash || 0) + Number(sale.lamination_cash || 0);
            const empCard = Number(sale.photo_card || 0) + Number(sale.print_card || 0) + Number(sale.lamination_card || 0);
            const empBonus = Number(sale.bonus || 0);
            totalRevenue += empTotal;
            totalCash += empCash;
            totalCard += empCard;
            totalBonus += empBonus;
            lines.push(
              `\u{1F7E2} ${safeName} (${shiftLabel}, ${checkin.location_code}): *${empTotal.toLocaleString("ru-RU")} \u20BD* (\u043D\u0430\u043B: ${empCash.toLocaleString("ru-RU")} / \u0431/\u043D\u0430\u043B: ${empCard.toLocaleString("ru-RU")})`
            );
          } else {
            lines.push(`\u{1F7E1} ${safeName} (${shiftLabel}, ${checkin.location_code}) \u2014 \u043D\u0435\u0442 \u043F\u0440\u043E\u0434\u0430\u0436`);
          }
        }
      }
    }
    lines.push("\n\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500");
    lines.push(`\u{1F4B5} \u0418\u0442\u043E\u0433 \u0434\u043D\u044F: *${totalRevenue.toLocaleString("ru-RU")} \u20BD*`);
    lines.push(`\u{1F381} \u041F\u0440\u0435\u043C\u0438\u044F: *${totalBonus.toLocaleString("ru-RU")} \u20BD*`);
    lines.push(`\u{1F4B5} \u041D\u0430\u043B\u0438\u0447\u043D\u044B\u0435: *${totalCash.toLocaleString("ru-RU")} \u20BD*`);
    lines.push(`\u{1F4B3} \u0411\u0435\u0437\u043D\u0430\u043B\u0438\u0447\u043D\u044B\u0435: *${totalCard.toLocaleString("ru-RU")} \u20BD*`);
    return lines.join("\n");
  }
  async sendDailySalesReportForOrg(organizationId, targetDate) {
    const text = await this.generateDailySalesReportTextForOrg(organizationId, targetDate);
    const sendResult = await this.sendMessageForOrg(organizationId, text);
    return {
      success: sendResult.success,
      simulated: sendResult.simulated,
      text,
      error: sendResult.error
    };
  }
  async sendDailySalesReport(targetDate, organizationId = "org-default") {
    return this.sendDailySalesReportForOrg(organizationId, targetDate);
  }
  async getTemplatesForOrg(organizationId) {
    const stored = await getOrgSetting(
      organizationId,
      "telegram_templates",
      null
    );
    return stored ? { ...DEFAULT_TELEGRAM_TEMPLATES, ...stored } : { ...DEFAULT_TELEGRAM_TEMPLATES };
  }
  async setTemplatesForOrg(organizationId, templates) {
    const current = await this.getTemplatesForOrg(organizationId);
    for (const [key, tpl] of Object.entries(templates)) {
      if (current[key]) {
        current[key] = { ...current[key], ...tpl };
      }
    }
    await setOrgSetting(organizationId, "telegram_templates", current);
  }
  async syncUpdatesWithToken(token) {
    if (!token) return;
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates?timeout=1`);
      const data = await res.json();
      if (data.ok && Array.isArray(data.result)) {
        for (const update of data.result) {
          const msg = update.message || update.edited_message || update.channel_post;
          if (!msg) continue;
          const chatId = msg.chat?.id;
          if (!chatId) continue;
          if (msg.from?.username) {
            const clean = msg.from.username.trim().replace(/^@/, "").toLowerCase();
            this.knownUserChats.set(clean, String(chatId));
          }
          if (msg.chat?.username) {
            const clean = msg.chat.username.trim().replace(/^@/, "").toLowerCase();
            this.knownUserChats.set(clean, String(chatId));
          }
        }
      }
    } catch {
    }
  }
  async resolveChatIdForUsername(usernameOrId, token) {
    const trimmed = (usernameOrId || "").trim();
    if (!trimmed) return "";
    if (/^-?\d+$/.test(trimmed)) return trimmed;
    const clean = trimmed.replace(/^@/, "").toLowerCase();
    if (this.knownUserChats.has(clean)) {
      return this.knownUserChats.get(clean);
    }
    await this.syncUpdatesWithToken(token);
    if (this.knownUserChats.has(clean)) {
      return this.knownUserChats.get(clean);
    }
    return `@${clean}`;
  }
  async sendBroadcastToStaffForOrg(organizationId, text, targetRole = "all") {
    const cfg = await this.getSettingsForOrg(organizationId);
    if (!cfg.botToken) {
      return { success: true, deliveredCount: 0, staffCount: 0 };
    }
    await this.syncUpdatesWithToken(cfg.botToken);
    let query = `SELECT id, name, telegram_username FROM users WHERE active_organization_id = $1 AND role = 'employee' AND status = 'active' AND telegram_username IS NOT NULL AND TRIM(telegram_username) != ''`;
    if (targetRole === "standard") {
      query += " AND is_part_time = FALSE";
    } else if (targetRole === "part_time") {
      query += " AND is_part_time = TRUE";
    }
    let staffMembers = [];
    try {
      const res = await db.query(query, [organizationId]);
      staffMembers = res.rows;
    } catch {
    }
    let deliveredCount = 0;
    const sentChatIds = /* @__PURE__ */ new Set();
    for (const emp of staffMembers) {
      const target = await this.resolveChatIdForUsername(emp.telegram_username, cfg.botToken);
      if (!target || sentChatIds.has(target)) continue;
      sentChatIds.add(target);
      const sendRes = await this.sendMessageWithToken(text, cfg.botToken, target);
      if (sendRes.success) {
        deliveredCount++;
      }
    }
    if (cfg.managerChatId && !sentChatIds.has(cfg.managerChatId)) {
      await this.sendMessageWithToken(text, cfg.botToken, cfg.managerChatId);
    }
    return {
      success: true,
      deliveredCount,
      staffCount: staffMembers.length
    };
  }
};
var telegramService = new TelegramService();

// server/services/support.ts
import { v4 as uuidv46 } from "uuid";
async function syncContactLeadsToSupportTickets() {
  try {
    const unlinked = await db.query(
      `SELECT cl.id, cl.name, cl.contact, cl.topic, cl.message, cl.status, cl.created_at
       FROM contact_leads cl
       LEFT JOIN support_tickets st ON st.contact_lead_id = cl.id
       WHERE st.id IS NULL`
    );
    for (const lead of unlinked.rows) {
      const ticketId = `tkt-${uuidv46()}`;
      const mappedStatus = lead.status === "closed" ? "closed" : "new";
      const ts = lead.created_at || (/* @__PURE__ */ new Date()).toISOString();
      await db.query(
        `INSERT INTO support_tickets (
           id, contact_lead_id, requester_name, requester_contact, topic, source, status,
           unread_for_admin, unread_for_client, last_message_at, created_at, updated_at
         ) VALUES ($1, $2, $3, $4, $5, 'contacts', $6, $7, FALSE, $8, $8, $8)`,
        [ticketId, lead.id, lead.name, lead.contact, lead.topic, mappedStatus, mappedStatus === "new", ts]
      );
      await db.query(
        `INSERT INTO support_messages (id, ticket_id, author_user_id, author_type, author_name, body, created_at)
         VALUES ($1, $2, NULL, 'client', $3, $4, $5)`,
        [`tmsg-${uuidv46()}`, ticketId, lead.name, lead.message, ts]
      );
    }
  } catch (err) {
    console.warn("[SupportSync] Error syncing contact leads:", err.message);
  }
}
async function createTicketFromContactLead(params) {
  const ticketId = `tkt-${uuidv46()}`;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  await db.transaction(async (client) => {
    await client.query(
      `INSERT INTO support_tickets (
         id, contact_lead_id, requester_name, requester_contact, topic, source, status,
         unread_for_admin, unread_for_client, last_message_at, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, 'contacts', 'new', TRUE, FALSE, $6, $6, $6)`,
      [ticketId, params.leadId, params.name, params.contact, params.topic, nowIso]
    );
    await client.query(
      `INSERT INTO support_messages (id, ticket_id, author_user_id, author_type, author_name, body, created_at)
       VALUES ($1, $2, NULL, 'client', $3, $4, $5)`,
      [`tmsg-${uuidv46()}`, ticketId, params.name, params.message, nowIso]
    );
  });
  return ticketId;
}
async function createAppSupportTicket(params) {
  const ticketId = `tkt-${uuidv46()}`;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  await db.transaction(async (client) => {
    await client.query(
      `INSERT INTO support_tickets (
         id, organization_id, user_id, requester_name, requester_contact, topic, source, status,
         unread_for_admin, unread_for_client, last_message_at, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, 'app', 'new', TRUE, FALSE, $7, $7, $7)`,
      [
        ticketId,
        params.organizationId,
        params.userId,
        params.requesterName,
        params.requesterContact,
        params.topic,
        nowIso
      ]
    );
    await client.query(
      `INSERT INTO support_messages (id, ticket_id, author_user_id, author_type, author_name, body, created_at)
       VALUES ($1, $2, $3, 'client', $4, $5, $6)`,
      [`tmsg-${uuidv46()}`, ticketId, params.userId, params.requesterName, params.message, nowIso]
    );
  });
  const ticket = await getSupportTicketById(ticketId);
  return ticket;
}
async function getSupportTicketById(ticketId) {
  const res = await db.query(
    `SELECT st.*, o.name AS organization_name
     FROM support_tickets st
     LEFT JOIN organizations o ON o.id = st.organization_id
     WHERE st.id = $1`,
    [ticketId]
  );
  if (res.rows.length === 0) return null;
  const r = res.rows[0];
  const msgsRes = await db.query(
    `SELECT id, ticket_id, author_user_id, author_type, author_name, body, created_at
     FROM support_messages
     WHERE ticket_id = $1
     ORDER BY created_at ASC`,
    [ticketId]
  );
  const messages = msgsRes.rows.map((m) => ({
    id: m.id,
    ticketId: m.ticket_id,
    authorUserId: m.author_user_id || null,
    authorType: m.author_type === "admin" ? "admin" : "client",
    authorName: m.author_name,
    body: m.body,
    createdAt: new Date(m.created_at).toISOString()
  }));
  return {
    id: r.id,
    organizationId: r.organization_id || null,
    organizationName: r.organization_name || null,
    userId: r.user_id || null,
    contactLeadId: r.contact_lead_id || null,
    requesterName: r.requester_name,
    requesterContact: r.requester_contact,
    topic: r.topic,
    source: r.source === "contacts" ? "contacts" : "app",
    status: ["new", "in_progress", "answered", "closed"].includes(r.status) ? r.status : "new",
    unreadForAdmin: Boolean(r.unread_for_admin),
    unreadForClient: Boolean(r.unread_for_client),
    assignedAdminId: r.assigned_admin_id || null,
    lastMessageAt: new Date(r.last_message_at || r.created_at).toISOString(),
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at || r.created_at).toISOString(),
    messagesCount: messages.length,
    lastMessagePreview: messages.length > 0 ? messages[messages.length - 1].body.slice(0, 140) : "",
    messages
  };
}

// server/routes/public.ts
var publicRouter = Router4();
var contactSchema = z4.object({
  name: z4.string().trim().min(2, "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0432\u0430\u0448\u0435 \u0438\u043C\u044F").max(150),
  contact: z4.string().trim().min(3, "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0442\u0435\u043B\u0435\u0444\u043E\u043D, Email \u0438\u043B\u0438 Telegram").max(150),
  topic: z4.string().trim().min(2, "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0442\u0435\u043C\u0443 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u044F").max(120),
  message: z4.string().trim().min(5, "\u041D\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 (\u043C\u0438\u043D\u0438\u043C\u0443\u043C 5 \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432)").max(2e3),
  acceptPrivacy: z4.literal(true, {
    message: "\u041D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E \u0441\u043E\u0433\u043B\u0430\u0441\u0438\u0435 \u043D\u0430 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0443 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0445 \u0434\u0430\u043D\u043D\u044B\u0445"
  }),
  website: z4.string().optional()
  // Honeypot field
});
publicRouter.get("/config", (_req, res) => {
  const contactEmail = process.env.VITE_CONTACT_EMAIL || "";
  const contactPhone = process.env.VITE_CONTACT_PHONE || "";
  const contactTelegram = process.env.VITE_CONTACT_TELEGRAM || "";
  const legalEntityName = process.env.VITE_COMPANY_NAME || "SKLADIN";
  const yandexMetrikaId = process.env.VITE_YANDEX_METRIKA_ID || "";
  res.json({
    success: true,
    config: {
      brandName: "SKLADIN",
      contactEmail,
      contactPhone,
      contactTelegram,
      legalEntityName,
      yandexMetrikaId,
      hasRealContacts: Boolean(contactEmail || contactPhone || contactTelegram)
    }
  });
});
publicRouter.get("/pricing", async (_req, res) => {
  try {
    const livePricing = await getLivePricingConfig();
    res.json({
      success: true,
      plans: livePricing.plans,
      periods: livePricing.periods,
      discounts: livePricing.discounts
    });
  } catch (err) {
    console.error("[Public Pricing] Fetch error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0442\u0430\u0440\u0438\u0444\u043E\u0432" } });
  }
});
publicRouter.post("/contact", publicContactRateLimiter, async (req, res) => {
  try {
    const parse = contactSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0437\u0430\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0435 \u0444\u043E\u0440\u043C\u044B" }
      });
      return;
    }
    if (parse.data.website && parse.data.website.trim().length > 0) {
      res.status(200).json({ success: true, message: "\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u043F\u0440\u0438\u043D\u044F\u0442\u043E" });
      return;
    }
    const id = `lead-${uuidv47()}`;
    const ip = req.ip || req.socket.remoteAddress || null;
    const { name, contact, topic, message } = parse.data;
    await db.query(
      `INSERT INTO contact_leads (id, name, contact, topic, message, consent_accepted, ip, status)
       VALUES ($1, $2, $3, $4, $5, TRUE, $6, 'new')`,
      [id, name, contact, topic, message, ip]
    );
    await createTicketFromContactLead({
      leadId: id,
      name,
      contact,
      topic,
      message
    });
    if (telegramService.isConfigured()) {
      telegramService.sendMessage(
        `\u{1F4E9} *\u041D\u043E\u0432\u043E\u0435 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u0435 \u0441 \u0441\u0430\u0439\u0442\u0430 SKLADIN*

\u{1F464} \u0418\u043C\u044F: *${escapeMarkdown(name)}*
\u{1F4DE} \u041A\u043E\u043D\u0442\u0430\u043A\u0442: *${escapeMarkdown(contact)}*
\u{1F3F7} \u0422\u0435\u043C\u0430: *${escapeMarkdown(topic)}*
\u{1F4AC} \u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435:
${escapeMarkdown(message)}`
      ).catch(() => {
      });
    }
    res.status(201).json({
      success: true,
      leadId: id,
      message: "\u041E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u0435 \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u043E. \u041C\u044B \u043E\u0442\u0432\u0435\u0442\u0438\u043C \u043F\u043E \u0443\u043A\u0430\u0437\u0430\u043D\u043D\u043E\u043C\u0443 \u043A\u043E\u043D\u0442\u0430\u043A\u0442\u0443 \u0432 \u0440\u0430\u0431\u043E\u0447\u0435\u0435 \u0432\u0440\u0435\u043C\u044F."
    });
  } catch (err) {
    console.error("[Public Contact] Submit error:", err);
    res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u044F" }
    });
  }
});

// server/routes/staff.ts
import { Router as Router5 } from "express";
import bcrypt3 from "bcryptjs";
import { v4 as uuidv48 } from "uuid";
import { z as z5 } from "zod";
var staffRouter = Router5();
var DEFAULT_POSITIONS = [
  "\u041D\u0430\u0447\u0430\u043B\u044C\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430",
  "\u041A\u043B\u0430\u0434\u043E\u0432\u0449\u0438\u043A",
  "\u0421\u0431\u043E\u0440\u0449\u0438\u043A",
  "\u0423\u043F\u0430\u043A\u043E\u0432\u0449\u0438\u043A",
  "\u0421\u0431\u043E\u0440\u0449\u0438\u043A/\u0443\u043F\u0430\u043A\u043E\u0432\u0449\u0438\u043A",
  "\u0413\u0440\u0443\u0437\u0447\u0438\u043A",
  "\u041F\u0440\u0438\u0435\u043C\u0449\u0438\u043A",
  "\u041E\u0445\u0440\u0430\u043D\u043D\u0438\u043A",
  "\u0410\u0434\u043C\u0438\u043D\u0438\u0441\u0442\u0440\u0430\u0442\u043E\u0440",
  "\u0420\u0430\u0437\u043D\u043E\u0440\u0430\u0431\u043E\u0447\u0438\u0439",
  "\u0420\u0430\u0431\u043E\u0442\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430"
];
async function getWarehousePositions(organizationId) {
  const custom = await getOrgSetting(organizationId, "warehouse_positions", []);
  return Array.from(/* @__PURE__ */ new Set([...DEFAULT_POSITIONS, ...Array.isArray(custom) ? custom : []]));
}
staffRouter.get("/positions", requireAuth, requireOrganization, async (req, res) => {
  try {
    const positions = await getWarehousePositions(req.user.organizationId);
    res.json({ success: true, positions });
  } catch (err) {
    console.error("[Staff] Get positions error:", err);
    res.json({ success: true, positions: DEFAULT_POSITIONS });
  }
});
staffRouter.post("/positions", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { name } = req.body;
    const cleanName = typeof name === "string" ? name.trim() : "";
    if (!cleanName) {
      res.status(400).json({ success: false, error: { message: "\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0434\u043E\u043B\u0436\u043D\u043E\u0441\u0442\u0438 \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E" } });
      return;
    }
    const currentPositions = await getWarehousePositions(orgId);
    if (!currentPositions.includes(cleanName)) {
      currentPositions.push(cleanName);
      await setOrgSetting(orgId, "warehouse_positions", currentPositions);
    }
    res.json({ success: true, positions: currentPositions });
  } catch (err) {
    console.error("[Staff] Add position error:", err);
    res.status(500).json({ success: false, error: { message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u0434\u043E\u043B\u0436\u043D\u043E\u0441\u0442\u0438" } });
  }
});
staffRouter.get("/", requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const isManager = req.user?.role === "manager";
    const usersQuery = isManager ? `SELECT id, login, password_plain, name, role, status, is_part_time, is_senior, telegram_username, position, pay_type, hourly_rate, shift_rate, night_rate, created_at, updated_at
         FROM users
         WHERE active_organization_id = $1 AND role = 'employee'
         ORDER BY name ASC` : `SELECT id, name, role, status, is_part_time, is_senior, telegram_username, position, pay_type, hourly_rate, shift_rate, night_rate
         FROM users
         WHERE active_organization_id = $1 AND role = 'employee' AND status = 'active'
         ORDER BY name ASC`;
    const usersRes = await db.query(usersQuery, [orgId]);
    const userLocsRes = await db.query(
      `SELECT ul.user_id, l.code
       FROM user_locations ul
       JOIN locations l ON l.id = ul.location_id
       WHERE l.organization_id = $1`,
      [orgId]
    );
    const locMap = /* @__PURE__ */ new Map();
    for (const row of userLocsRes.rows) {
      if (!locMap.has(row.user_id)) {
        locMap.set(row.user_id, []);
      }
      locMap.get(row.user_id).push(row.code);
    }
    const staffList = usersRes.rows.map((u) => ({
      id: u.id,
      name: u.name,
      login: isManager ? u.login : void 0,
      password: isManager ? u.password_plain || void 0 : void 0,
      role: u.role,
      status: u.status,
      isPartTime: Boolean(u.is_part_time),
      isSenior: Boolean(u.is_senior),
      hasAccess: u.status === "active",
      telegramUsername: u.telegram_username,
      position: u.position || "\u0420\u0430\u0431\u043E\u0442\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430",
      payType: u.pay_type || "hourly",
      hourlyRate: u.hourly_rate != null ? Number(u.hourly_rate) : 350,
      shiftRate: u.shift_rate != null ? Number(u.shift_rate) : 3500,
      nightRate: u.night_rate != null ? Number(u.night_rate) : 0,
      locations: locMap.get(u.id) || [],
      registeredAt: u.created_at
    }));
    res.json({ success: true, staff: staffList });
  } catch (err) {
    console.error("[Staff] Get staff error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432" } });
  }
});
var staffCreateSchema = z5.object({
  name: z5.string().min(1, "\u0418\u043C\u044F \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E"),
  login: z5.string().min(1, "\u041B\u043E\u0433\u0438\u043D \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u0435\u043D"),
  password: z5.string().min(1, "\u041F\u0430\u0440\u043E\u043B\u044C \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u0435\u043D"),
  locations: z5.array(z5.string()).min(1, "\u041D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E \u0432\u044B\u0431\u0440\u0430\u0442\u044C \u0445\u043E\u0442\u044F \u0431\u044B \u043E\u0434\u043D\u043E \u043C\u0435\u0441\u0442\u043E \u0440\u0430\u0431\u043E\u0442\u044B"),
  isPartTime: z5.boolean().default(false),
  isSenior: z5.boolean().default(false),
  telegramUsername: z5.string().optional(),
  position: z5.string().optional(),
  payType: z5.enum(["hourly", "shift"]).default("hourly"),
  hourlyRate: z5.number().default(350),
  shiftRate: z5.number().default(3500),
  nightRate: z5.number().default(0)
});
staffRouter.post("/", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const quota = await checkStaffQuota(orgId);
    if (!quota.allowed) {
      res.status(403).json({
        success: false,
        error: {
          code: "QUOTA_EXCEEDED",
          message: quota.message || "\u0414\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442 \u043B\u0438\u043C\u0438\u0442 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432 \u043F\u043E \u0432\u0430\u0448\u0435\u043C\u0443 \u0442\u0430\u0440\u0438\u0444\u0443"
        }
      });
      return;
    }
    const parse = staffCreateSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435" }
      });
      return;
    }
    const { name, login, password, locations, isPartTime, isSenior, telegramUsername, position, payType, hourlyRate, shiftRate, nightRate } = parse.data;
    const cleanLogin = login.trim();
    if (!locations || locations.length === 0) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "\u041D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E \u0443\u043A\u0430\u0437\u0430\u0442\u044C \u0445\u043E\u0442\u044F \u0431\u044B \u043E\u0434\u043D\u0443 \u043B\u043E\u043A\u0430\u0446\u0438\u044E" }
      });
      return;
    }
    const existing = await db.query("SELECT id FROM users WHERE LOWER(login) = LOWER($1)", [cleanLogin]);
    if (existing.rows.length > 0) {
      res.status(409).json({
        success: false,
        error: { code: "LOGIN_EXISTS", message: "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A \u0441 \u0442\u0430\u043A\u0438\u043C \u043B\u043E\u0433\u0438\u043D\u043E\u043C \u0443\u0436\u0435 \u0437\u0430\u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0438\u0440\u043E\u0432\u0430\u043D" }
      });
      return;
    }
    const userId = `emp-${uuidv48()}`;
    const salt = bcrypt3.genSaltSync(10);
    const cleanPassword = password.trim();
    const passwordHash = bcrypt3.hashSync(cleanPassword, salt);
    const pos = position?.trim() || "\u0420\u0430\u0431\u043E\u0442\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430";
    const pType = payType || "hourly";
    const hRate = hourlyRate != null ? Number(hourlyRate) : 350;
    const sRate = shiftRate != null ? Number(shiftRate) : 3500;
    const nRate = nightRate != null ? Number(nightRate) : 0;
    await db.transaction(async (client) => {
      await client.query(
        `INSERT INTO users (
           id, login, password_hash, password_plain, name, role, status, active_organization_id,
           is_part_time, is_senior, telegram_username, position, pay_type, hourly_rate, shift_rate, night_rate
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [userId, cleanLogin, passwordHash, cleanPassword, name.trim(), "employee", "active", orgId, isPartTime, isSenior, telegramUsername?.trim() || null, pos, pType, hRate, sRate, nRate]
      );
      await client.query(
        `INSERT INTO organization_members (id, organization_id, user_id, org_role, status)
         VALUES ($1, $2, $3, 'employee', 'active')`,
        [`mem-${uuidv48()}`, orgId, userId]
      );
      for (const locCode of locations) {
        const locRes = await client.query(
          "SELECT id FROM locations WHERE organization_id = $1 AND code = $2",
          [orgId, locCode]
        );
        let locId = locRes.rows[0]?.id;
        if (!locId) {
          locId = `loc-${uuidv48()}`;
          await client.query(
            "INSERT INTO locations (id, organization_id, code, name) VALUES ($1, $2, $3, $4)",
            [locId, orgId, locCode, `\u0421\u043A\u043B\u0430\u0434 ${locCode}`]
          );
        }
        await client.query("INSERT INTO user_locations (user_id, location_id) VALUES ($1, $2)", [userId, locId]);
      }
      await client.query(
        `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          `notif-${uuidv48()}`,
          orgId,
          userId,
          "\u0414\u043E\u0431\u0440\u043E \u043F\u043E\u0436\u0430\u043B\u043E\u0432\u0430\u0442\u044C \u0432 \u043A\u043E\u043C\u0430\u043D\u0434\u0443!",
          `\u0412\u0430\u0448\u0430 \u0443\u0447\u0435\u0442\u043D\u0430\u044F \u0437\u0430\u043F\u0438\u0441\u044C \u0430\u043A\u0442\u0438\u0432\u0438\u0440\u043E\u0432\u0430\u043D\u0430. \u041B\u043E\u0433\u0438\u043D: "${cleanLogin}". \u0414\u043E\u043B\u0436\u043D\u043E\u0441\u0442\u044C: ${pos}. \u0414\u043E\u0441\u0442\u0443\u043F\u043D\u044B\u0435 \u0441\u043A\u043B\u0430\u0434\u044B: ${locations.join(", ")}.`,
          "system",
          "manager"
        ]
      );
    });
    await logAudit(req, req.user.id, "CREATE_STAFF", "user", userId, { name, login: cleanLogin, locations, isSenior, position: pos, payType: pType });
    res.status(201).json({
      success: true,
      staff: {
        id: userId,
        name: name.trim(),
        login: cleanLogin,
        password: cleanPassword,
        role: "employee",
        status: "active",
        isPartTime,
        isSenior,
        hasAccess: true,
        position: pos,
        payType: pType,
        hourlyRate: hRate,
        shiftRate: sRate,
        nightRate: nRate,
        locations
      }
    });
  } catch (err) {
    console.error("[Staff] Create staff error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u0438 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0430" } });
  }
});
var staffUpdateSchema = z5.object({
  name: z5.string().optional(),
  login: z5.string().optional(),
  password: z5.string().optional(),
  locations: z5.array(z5.string()).optional(),
  isPartTime: z5.boolean().optional(),
  isSenior: z5.boolean().optional(),
  status: z5.enum(["active", "blocked", "archived", "deactivated"]).optional(),
  telegramUsername: z5.string().optional(),
  position: z5.string().optional(),
  payType: z5.enum(["hourly", "shift"]).optional(),
  hourlyRate: z5.number().optional(),
  shiftRate: z5.number().optional(),
  nightRate: z5.number().optional()
});
staffRouter.patch("/:id", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;
    const parse = staffUpdateSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435" }
      });
      return;
    }
    const { name, login, password, locations, isPartTime, isSenior, status, telegramUsername, position, payType, hourlyRate, shiftRate, nightRate } = parse.data;
    if (locations && locations.length === 0) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "\u041D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E \u0443\u043A\u0430\u0437\u0430\u0442\u044C \u0445\u043E\u0442\u044F \u0431\u044B \u043E\u0434\u043D\u0443 \u043B\u043E\u043A\u0430\u0446\u0438\u044E" }
      });
      return;
    }
    const userRes = await db.query(
      "SELECT id, status FROM users WHERE id = $1 AND active_organization_id = $2",
      [id, orgId]
    );
    if (userRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" } });
      return;
    }
    if (userRes.rows[0].status === "archived" && status === "active") {
      const quota = await checkStaffQuota(orgId);
      if (!quota.allowed) {
        res.status(403).json({
          success: false,
          error: {
            code: "QUOTA_EXCEEDED",
            message: quota.message || "\u0414\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442 \u043B\u0438\u043C\u0438\u0442 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432 \u043F\u043E \u0432\u0430\u0448\u0435\u043C\u0443 \u0442\u0430\u0440\u0438\u0444\u0443"
          }
        });
        return;
      }
    }
    if (login) {
      const conflictRes = await db.query("SELECT id FROM users WHERE LOWER(login) = LOWER($1) AND id != $2", [
        login.trim(),
        id
      ]);
      if (conflictRes.rows.length > 0) {
        res.status(409).json({ success: false, error: { code: "LOGIN_EXISTS", message: "\u0422\u0430\u043A\u043E\u0439 \u043B\u043E\u0433\u0438\u043D \u0443\u0436\u0435 \u0437\u0430\u043D\u044F\u0442" } });
        return;
      }
    }
    await db.transaction(async (client) => {
      const updates = ["updated_at = CURRENT_TIMESTAMP"];
      const params = [];
      if (name) {
        params.push(name.trim());
        updates.push(`name = $${params.length}`);
      }
      if (login) {
        params.push(login.trim());
        updates.push(`login = $${params.length}`);
      }
      if (password && password.trim().length > 0) {
        const cleanPassword = password.trim();
        const salt = bcrypt3.genSaltSync(10);
        const hash = bcrypt3.hashSync(cleanPassword, salt);
        params.push(hash);
        updates.push(`password_hash = $${params.length}`);
        params.push(cleanPassword);
        updates.push(`password_plain = $${params.length}`);
      }
      if (isPartTime !== void 0) {
        params.push(isPartTime);
        updates.push(`is_part_time = $${params.length}`);
      }
      if (isSenior !== void 0) {
        params.push(isSenior);
        updates.push(`is_senior = $${params.length}`);
      }
      if (status) {
        const canonicalStatus = status === "deactivated" ? "blocked" : status;
        params.push(canonicalStatus);
        updates.push(`status = $${params.length}`);
        await client.query(
          "UPDATE organization_members SET status = $1 WHERE organization_id = $2 AND user_id = $3",
          [canonicalStatus, orgId, id]
        );
        if (canonicalStatus === "blocked" || canonicalStatus === "archived") {
          await client.query("DELETE FROM sessions WHERE user_id = $1", [id]);
        }
      }
      if (telegramUsername !== void 0) {
        params.push(telegramUsername.trim() || null);
        updates.push(`telegram_username = $${params.length}`);
      }
      if (position !== void 0) {
        params.push(position.trim() || "\u0420\u0430\u0431\u043E\u0442\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430");
        updates.push(`position = $${params.length}`);
      }
      if (payType !== void 0) {
        params.push(payType);
        updates.push(`pay_type = $${params.length}`);
      }
      if (hourlyRate !== void 0) {
        params.push(Number(hourlyRate));
        updates.push(`hourly_rate = $${params.length}`);
      }
      if (shiftRate !== void 0) {
        params.push(Number(shiftRate));
        updates.push(`shift_rate = $${params.length}`);
      }
      if (nightRate !== void 0) {
        params.push(Number(nightRate));
        updates.push(`night_rate = $${params.length}`);
      }
      params.push(id, orgId);
      await client.query(
        `UPDATE users SET ${updates.join(", ")} WHERE id = $${params.length - 1} AND active_organization_id = $${params.length}`,
        params
      );
      if (locations) {
        await client.query("DELETE FROM user_locations WHERE user_id = $1", [id]);
        for (const locCode of locations) {
          const locRes = await client.query(
            "SELECT id FROM locations WHERE organization_id = $1 AND code = $2",
            [orgId, locCode]
          );
          let locId = locRes.rows[0]?.id;
          if (!locId) {
            locId = `loc-${uuidv48()}`;
            await client.query(
              "INSERT INTO locations (id, organization_id, code, name) VALUES ($1, $2, $3, $4)",
              [locId, orgId, locCode, `\u0421\u043A\u043B\u0430\u0434 ${locCode}`]
            );
          }
          await client.query("INSERT INTO user_locations (user_id, location_id) VALUES ($1, $2)", [id, locId]);
        }
      }
    });
    await logAudit(req, req.user.id, "UPDATE_STAFF", "user", id, { name, login, status, locations });
    res.json({ success: true });
  } catch (err) {
    console.error("[Staff] Update staff error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0438 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0430" } });
  }
});
staffRouter.delete("/:id", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;
    const isHardDelete = req.query.hard === "true";
    const userRes = await db.query(
      "SELECT id, name FROM users WHERE id = $1 AND active_organization_id = $2",
      [id, orgId]
    );
    if (userRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" } });
      return;
    }
    if (isHardDelete) {
      const { confirmation } = req.body || {};
      if (confirmation !== "DELETE USER") {
        res.status(400).json({
          success: false,
          error: {
            code: "CONFIRMATION_REQUIRED",
            message: '\u0414\u043B\u044F \u0431\u0435\u0437\u0432\u043E\u0437\u0432\u0440\u0430\u0442\u043D\u043E\u0433\u043E \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u044F\u0432\u043D\u043E\u0435 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u0435: confirmation="DELETE USER"'
          }
        });
        return;
      }
      await db.transaction(async (client) => {
        await client.query("DELETE FROM sessions WHERE user_id = $1", [id]);
        await client.query("DELETE FROM user_locations WHERE user_id = $1", [id]);
        await client.query("DELETE FROM messages WHERE from_user_id = $1 AND organization_id = $2", [id, orgId]);
        await client.query("DELETE FROM notifications WHERE user_id = $1 AND organization_id = $2", [id, orgId]);
        await client.query("DELETE FROM sales WHERE user_id = $1 AND organization_id = $2", [id, orgId]);
        await client.query("DELETE FROM checkins WHERE user_id = $1 AND organization_id = $2", [id, orgId]);
        await client.query("DELETE FROM organization_members WHERE user_id = $1 AND organization_id = $2", [id, orgId]);
        await client.query("DELETE FROM users WHERE id = $1 AND active_organization_id = $2", [id, orgId]);
      });
      await logAudit(req, req.user.id, "HARD_DELETE_STAFF", "user", id, { name: userRes.rows[0].name });
    } else {
      await db.query("UPDATE users SET status = 'archived', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND active_organization_id = $2", [id, orgId]);
      await db.query("UPDATE organization_members SET status = 'archived' WHERE user_id = $1 AND organization_id = $2", [id, orgId]);
      await db.query("DELETE FROM sessions WHERE user_id = $1", [id]);
      await logAudit(req, req.user.id, "ARCHIVE_STAFF", "user", id, { name: userRes.rows[0].name });
    }
    res.json({ success: true });
  } catch (err) {
    console.error("[Staff] Delete staff error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u0438 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0430" } });
  }
});

// server/routes/checkins.ts
import { Router as Router6 } from "express";
import { v4 as uuidv49 } from "uuid";
import { z as z6 } from "zod";
var checkinsRouter = Router6();
checkinsRouter.post(["/alerts", "/checkin-alerts"], requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const today = getTodayMoscowDate();
    const locRes = await db.query(
      "SELECT code, name FROM locations WHERE organization_id = $1 AND active = TRUE AND is_archived = FALSE",
      [orgId]
    );
    const activeLocs = locRes.rows;
    const checkinsRes = await db.query(
      "SELECT DISTINCT location_code FROM checkins WHERE organization_id = $1 AND date = $2",
      [orgId, today]
    );
    const checkedLocations = new Set(checkinsRes.rows.map((c) => c.location_code));
    const missing = activeLocs.filter((loc) => !checkedLocations.has(loc.code)).map((loc) => loc.code);
    res.json({
      success: true,
      missing,
      checkedCount: checkedLocations.size,
      totalCount: activeLocs.length
    });
  } catch (err) {
    console.error("[Checkins Alert Error]:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438 \u043E\u0442\u043A\u0440\u044B\u0442\u0438\u0439 \u0441\u043C\u0435\u043D" } });
  }
});
var dateRegex = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
function isValidCalendarDate(dateStr) {
  if (!dateRegex.test(dateStr)) return false;
  const d = /* @__PURE__ */ new Date(dateStr + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dateStr;
}
function getTodayMoscowDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(/* @__PURE__ */ new Date());
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}
var checkinSchema = z6.object({
  employeeId: z6.string().optional(),
  location: z6.string().min(1, "\u041B\u043E\u043A\u0430\u0446\u0438\u044F \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u0430"),
  shiftType: z6.string().min(1, "\u0422\u0438\u043F \u0441\u043C\u0435\u043D\u044B \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u0435\u043D"),
  date: z6.string().refine((val) => !val || isValidCalendarDate(val), { message: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u0430\u044F \u0434\u0430\u0442\u0430 (\u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u0413\u0413\u0413\u0413-\u041C\u041C-\u0414\u0414)" }).optional(),
  qrVerified: z6.boolean().optional(),
  geoVerified: z6.boolean().optional(),
  zone: z6.string().optional(),
  notes: z6.string().optional()
});
var CHECKIN_SHIFT_LABELS = {
  day12: "\u0414\u043D\u0435\u0432\u043D\u0430\u044F \u0441\u043C\u0435\u043D\u0430 (12\u0447)",
  night12: "\u041D\u043E\u0447\u043D\u0430\u044F \u0441\u043C\u0435\u043D\u0430 (12\u0447)",
  standard8: "\u0421\u0442\u0430\u043D\u0434\u0430\u0440\u0442\u043D\u0430\u044F (8\u0447)",
  part4: "\u041F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u043A\u0430 (4\u0447)",
  part6: "\u041F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u043A\u0430 (6\u0447)",
  daily24: "\u0421\u0443\u0442\u043E\u0447\u043D\u0430\u044F (24\u0447)",
  standard: "\u0414\u043D\u0435\u0432\u043D\u0430\u044F \u0441\u043C\u0435\u043D\u0430 (12\u0447)",
  "400+": "\u0414\u043D\u0435\u0432\u043D\u0430\u044F (\u0443\u0441\u0438\u043B\u0435\u043D\u043D\u0430\u044F)",
  "500+": "\u0421\u043C\u0435\u043D\u0430 (\u043F\u0438\u043A\u043E\u0432\u0430\u044F)",
  "8h": "8 \u0447\u0430\u0441\u043E\u0432",
  "4h": "4 \u0447\u0430\u0441\u0430"
};
function getDefaultHoursForShift(shiftType) {
  if (shiftType === "standard8" || shiftType === "8h") return 8;
  if (shiftType === "part4" || shiftType === "4h") return 4;
  if (shiftType === "part6") return 6;
  if (shiftType === "daily24") return 22;
  return 11;
}
async function getActiveShiftRate(userId, shiftType, organizationId, client) {
  try {
    const userRes = await client.query(
      "SELECT is_part_time, is_senior, pay_type, hourly_rate, shift_rate FROM users WHERE id = $1",
      [userId]
    );
    if (userRes.rows.length === 0) return 3500;
    const user = userRes.rows[0];
    const isPartTime = Boolean(user.is_part_time || user.is_part_time === 1 || user.is_part_time === "1" || user.is_part_time === true);
    if (user.pay_type === "shift" && Number(user.shift_rate) > 0) {
      return Number(user.shift_rate);
    }
    if (user.pay_type === "hourly" && Number(user.hourly_rate) > 0) {
      return Math.round(getDefaultHoursForShift(shiftType) * Number(user.hourly_rate));
    }
    let ratesRes = await client.query(
      "SELECT value FROM org_settings WHERE organization_id = $1 AND key = 'rates'",
      [organizationId]
    );
    if (ratesRes.rows.length === 0 && organizationId === DEFAULT_LEGACY_ORG_ID) {
      ratesRes = await client.query("SELECT value FROM settings WHERE key = 'rates'");
    }
    let rates = {
      day12: 3500,
      night12: 4e3,
      standard8: 2800,
      part6: 2100,
      part4: 1400,
      daily24: 7e3,
      standard: 3500,
      "400+": 3800,
      "500+": 4200,
      "8h": 2800,
      "4h": 1400,
      partTimeShiftRate: 2100
    };
    if (ratesRes.rows.length > 0) {
      try {
        rates = { ...rates, ...JSON.parse(ratesRes.rows[0].value) };
      } catch {
      }
    }
    const shiftTypes = rates.shiftTypes || [];
    const foundType = shiftTypes.find((t) => t.code === shiftType);
    let baseRate = 3500;
    if (foundType) {
      baseRate = Number(foundType.baseRate);
    } else {
      baseRate = Number(rates[shiftType]) || 3500;
    }
    if (isPartTime && (shiftType === "standard" || shiftType === "day12")) {
      baseRate = Number(rates.partTimeShiftRate) || baseRate;
    }
    return baseRate;
  } catch (err) {
    console.error("[Rates History Helper] Error getting active rate:", err);
    return 3500;
  }
}
checkinsRouter.get("/", requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { date } = req.query;
    const isManager = req.user.role === "manager";
    let query = `
      SELECT 
        c.id,
        c.user_id,
        u.name as employee_name,
        c.location_code as location,
        c.shift_type,
        c.date,
        c.checked_in_at,
        c.check_out_at,
        c.worked_hours,
        c.break_minutes,
        c.qr_verified,
        c.geo_verified,
        c.zone,
        c.notes,
        c.edit_count,
        c.base_rate,
        (SELECT COUNT(*) FROM checkin_cancellations cc WHERE cc.user_id = c.user_id AND cc.date = c.date) as cancel_count,
        s.id as sales_id,
        s.photo_cash,
        s.photo_card,
        s.print_cash,
        s.print_card,
        s.lamination_cash,
        s.lamination_card,
        s.total as sales_total,
        s.bonus as sales_bonus,
        s.submitted_at as sales_submitted_at
      FROM checkins c
      JOIN users u ON u.id = c.user_id
      LEFT JOIN sales s ON s.checkin_id = c.id
    `;
    const params = [orgId];
    const whereClauses = ["c.organization_id = $1"];
    if (!isManager) {
      params.push(req.user.id);
      whereClauses.push(`c.user_id = $${params.length}`);
    }
    if (date && typeof date === "string") {
      if (!isValidCalendarDate(date)) {
        res.status(400).json({ success: false, error: { code: "INVALID_DATE", message: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u0444\u043E\u0440\u043C\u0430\u0442 \u0434\u0430\u0442\u044B" } });
        return;
      }
      params.push(date);
      whereClauses.push(`c.date = $${params.length}`);
    }
    query += " WHERE " + whereClauses.join(" AND ") + " ORDER BY c.date DESC, c.checked_in_at DESC";
    const result = await db.query(query, params);
    const records = result.rows.map((r) => ({
      id: r.id,
      employeeId: r.user_id,
      employeeName: r.employee_name,
      location: r.location,
      shiftType: r.shift_type,
      date: r.date,
      checkedInAt: r.checked_in_at,
      checkOutAt: r.check_out_at || void 0,
      workedHours: r.worked_hours !== null && r.worked_hours !== void 0 ? Number(r.worked_hours) : void 0,
      breakMinutes: r.break_minutes !== null && r.break_minutes !== void 0 ? Number(r.break_minutes) : void 0,
      qrVerified: Boolean(r.qr_verified === true || r.qr_verified === 1 || r.qr_verified === "1"),
      geoVerified: Boolean(r.geo_verified === true || r.geo_verified === 1 || r.geo_verified === "1"),
      zone: r.zone || void 0,
      notes: r.notes || void 0,
      editCount: Number(r.edit_count || 0),
      cancelCount: Number(r.cancel_count || 0),
      baseRate: r.base_rate !== null && r.base_rate !== void 0 ? Number(r.base_rate) : void 0,
      sales: r.sales_id ? {
        cash: Number(r.photo_cash || 0) + Number(r.print_cash || 0) + Number(r.lamination_cash || 0),
        card: Number(r.photo_card || 0) + Number(r.print_card || 0) + Number(r.lamination_card || 0),
        photo: { cash: Number(r.photo_cash || 0), card: Number(r.photo_card || 0) },
        print: { cash: Number(r.print_cash || 0), card: Number(r.print_card || 0) },
        lamination: { cash: Number(r.lamination_cash || 0), card: Number(r.lamination_card || 0) },
        total: Number(r.sales_total || 0),
        bonus: Number(r.sales_bonus || 0)
      } : null,
      salesSubmittedAt: r.sales_submitted_at
    }));
    let cancelledDates = [];
    if (!isManager) {
      const cancelRes = await db.query(
        "SELECT date FROM checkin_cancellations WHERE user_id = $1 AND organization_id = $2",
        [req.user.id, orgId]
      );
      cancelledDates = cancelRes.rows.map((row) => row.date);
    }
    res.json({ success: true, records, cancelledDates });
  } catch (err) {
    console.error("[Checkins] Get checkins error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0437\u0430\u043F\u0438\u0441\u0435\u0439 \u0441\u043C\u0435\u043D" } });
  }
});
checkinsRouter.post("/", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const parse = checkinSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435" }
      });
      return;
    }
    const { location, shiftType, date, qrVerified, geoVerified, zone, notes } = parse.data;
    const today = getTodayMoscowDate();
    const isManager = req.user.role === "manager";
    const targetUserId = isManager && parse.data.employeeId ? parse.data.employeeId : req.user.id;
    let targetDate = today;
    if (date) {
      if (!isManager && date !== today) {
        res.status(403).json({
          success: false,
          error: { code: "FORBIDDEN_DATE", message: "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0438 \u043C\u043E\u0433\u0443\u0442 \u043E\u0442\u043C\u0435\u0447\u0430\u0442\u044C \u044F\u0432\u043A\u0443 \u0442\u043E\u043B\u044C\u043A\u043E \u0437\u0430 \u0442\u0435\u043A\u0443\u0449\u0438\u0439 \u0434\u0435\u043D\u044C" }
        });
        return;
      }
      targetDate = date;
    }
    const userRes = await db.query(
      "SELECT id, name, status, role FROM users WHERE id = $1 AND active_organization_id = $2",
      [targetUserId, orgId]
    );
    if (userRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "USER_NOT_FOUND", message: "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u0432 \u0442\u0435\u043A\u0443\u0449\u0435\u0439 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438" } });
      return;
    }
    const targetUser = userRes.rows[0];
    if (targetUser.status === "blocked" || targetUser.status === "archived") {
      res.status(403).json({
        success: false,
        error: { code: "USER_INACTIVE", message: "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A \u0437\u0430\u0431\u043B\u043E\u043A\u0438\u0440\u043E\u0432\u0430\u043D \u0438\u043B\u0438 \u0430\u0440\u0445\u0438\u0432\u0438\u0440\u043E\u0432\u0430\u043D" }
      });
      return;
    }
    if (!isManager) {
      const locCheck = await db.query(
        `SELECT l.id FROM locations l
         JOIN user_locations ul ON ul.location_id = l.id
         WHERE ul.user_id = $1 AND l.organization_id = $2 AND l.code = $3`,
        [targetUserId, orgId, location]
      );
      if (locCheck.rows.length === 0) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN_LOCATION",
            message: `\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A \u043D\u0435 \u0438\u043C\u0435\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u043A \u043B\u043E\u043A\u0430\u0446\u0438\u0438 \xAB${location}\xBB. \u041E\u0431\u0440\u0430\u0442\u0438\u0442\u0435\u0441\u044C \u043A \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044E.`
          }
        });
        return;
      }
    } else {
      const locRes = await db.query(
        "SELECT id FROM locations WHERE organization_id = $1 AND code = $2",
        [orgId, location]
      );
      let locId = locRes.rows[0]?.id;
      if (!locId) {
        locId = `loc-${uuidv49()}`;
        await db.query(
          "INSERT INTO locations (id, organization_id, code, name) VALUES ($1, $2, $3, $4)",
          [locId, orgId, location, `\u0421\u043A\u043B\u0430\u0434 ${location}`]
        );
      }
      await db.query(
        "INSERT INTO user_locations (user_id, location_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [targetUserId, locId]
      );
    }
    let cleanShiftType = shiftType;
    if (shiftType === "rate400") cleanShiftType = "400+";
    else if (shiftType === "rate500") cleanShiftType = "500+";
    else if (shiftType === "shift8h") cleanShiftType = "8h";
    else if (shiftType === "shift4h") cleanShiftType = "4h";
    let checkinId = `rec-${uuidv49()}`;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const effectiveCheckinTime = isManager && targetDate !== today ? `${targetDate}T06:00:00.000Z` : nowIso;
    let finalEditCount = 0;
    let persistedQrVerified = Boolean(qrVerified);
    let persistedGeoVerified = Boolean(geoVerified);
    await db.transaction(async (client) => {
      let baseRate = null;
      try {
        baseRate = await getActiveShiftRate(targetUserId, cleanShiftType, orgId, client);
      } catch (rateErr) {
        console.error("Error fetching active shift rate inside transaction:", rateErr);
      }
      const existing = await client.query(
        "SELECT id, edit_count, check_out_at, zone, qr_verified, geo_verified, notes FROM checkins WHERE user_id = $1 AND date = $2 ORDER BY checked_in_at DESC",
        [targetUserId, targetDate]
      );
      if (existing.rows.length > 0) {
        const primary = existing.rows[0];
        if (existing.rows.length > 1) {
          for (let i = 1; i < existing.rows.length; i++) {
            await client.query("DELETE FROM sales WHERE checkin_id = $1", [existing.rows[i].id]);
            await client.query("DELETE FROM checkins WHERE id = $1", [existing.rows[i].id]);
          }
        }
        checkinId = primary.id;
        const currentEditCount = Number(primary.edit_count || 0);
        if (!isManager && primary.check_out_at) {
          const closedErr = new Error("SHIFT_ALREADY_CLOSED");
          closedErr.code = "SHIFT_ALREADY_CLOSED";
          throw closedErr;
        }
        if (!isManager && currentEditCount >= 1) {
          const limitErr = new Error("EDIT_LIMIT_EXCEEDED");
          limitErr.code = "EDIT_LIMIT_EXCEEDED";
          throw limitErr;
        }
        finalEditCount = isManager ? currentEditCount : currentEditCount + 1;
        const nextZone = zone !== void 0 ? zone : primary.zone || null;
        const nextQr = Boolean(primary.qr_verified) || Boolean(qrVerified);
        const nextGeo = Boolean(primary.geo_verified) || Boolean(geoVerified);
        persistedQrVerified = nextQr;
        persistedGeoVerified = nextGeo;
        const nextNotes = notes !== void 0 ? notes : primary.notes || null;
        await client.query(
          `UPDATE checkins
           SET organization_id = $1,
               location_code = $2,
               shift_type = $3,
               edit_count = $4,
               base_rate = $5,
               zone = $6,
               qr_verified = $7,
               geo_verified = $8,
               notes = $9,
               checked_in_at = $10
           WHERE id = $11`,
          [orgId, location, cleanShiftType, finalEditCount, baseRate, nextZone, nextQr, nextGeo, nextNotes, effectiveCheckinTime, checkinId]
        );
      } else {
        finalEditCount = 0;
        try {
          await client.query(
            `INSERT INTO checkins (id, organization_id, user_id, location_code, shift_type, date, checked_in_at, edit_count, base_rate, zone, qr_verified, geo_verified, notes)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
            [
              checkinId,
              orgId,
              targetUserId,
              location,
              cleanShiftType,
              targetDate,
              effectiveCheckinTime,
              0,
              baseRate,
              zone || null,
              Boolean(qrVerified),
              Boolean(geoVerified),
              notes || null
            ]
          );
        } catch (insertErr) {
          const isUniqueViolation = insertErr?.code === "23505" || String(insertErr?.message || "").toLowerCase().includes("unique");
          if (!isUniqueViolation) throw insertErr;
          const raced = await client.query(
            "SELECT id, edit_count, check_out_at FROM checkins WHERE user_id = $1 AND date = $2",
            [targetUserId, targetDate]
          );
          if (raced.rows.length === 0) throw insertErr;
          const racedRow = raced.rows[0];
          checkinId = racedRow.id;
          const currentEditCount = Number(racedRow.edit_count || 0);
          if (!isManager && racedRow.check_out_at) {
            const closedErr = new Error("SHIFT_ALREADY_CLOSED");
            closedErr.code = "SHIFT_ALREADY_CLOSED";
            throw closedErr;
          }
          if (!isManager && currentEditCount >= 1) {
            const limitErr = new Error("EDIT_LIMIT_EXCEEDED");
            limitErr.code = "EDIT_LIMIT_EXCEEDED";
            throw limitErr;
          }
          finalEditCount = isManager ? currentEditCount : currentEditCount + 1;
          await client.query(
            `UPDATE checkins
             SET organization_id = $1, location_code = $2, shift_type = $3, edit_count = $4, base_rate = $5,
                 zone = $6, qr_verified = $7, geo_verified = $8, notes = $9, checked_in_at = $10
             WHERE id = $11`,
            [orgId, location, cleanShiftType, finalEditCount, baseRate, zone || null, Boolean(qrVerified), Boolean(geoVerified), notes || null, effectiveCheckinTime, checkinId]
          );
        }
      }
    });
    const shiftLabel = CHECKIN_SHIFT_LABELS[cleanShiftType] || cleanShiftType;
    if (orgId === DEFAULT_LEGACY_ORG_ID) {
      telegramService.sendMessage(
        `\u{1F7E2} *Check-in \u0437\u0430\u0444\u0438\u043A\u0441\u0438\u0440\u043E\u0432\u0430\u043D!*
\u{1F464} \u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A: *${targetUser.name}*
\u{1F4CD} \u0421\u043A\u043B\u0430\u0434: *${location}*${zone ? ` (${zone})` : ""}
\u23F1 \u0421\u043C\u0435\u043D\u0430: *${shiftLabel}*
\u{1F4C5} \u0414\u0430\u0442\u0430: *${targetDate}*
\u23F0 \u0412\u0440\u0435\u043C\u044F: *${(/* @__PURE__ */ new Date()).toLocaleTimeString("ru-RU", { timeZone: "Europe/Moscow" })} (\u041C\u0421\u041A)*`
      ).catch(() => {
      });
    }
    await logAudit(req, req.user.id, "CHECKIN", "checkin", checkinId, {
      userId: targetUserId,
      location,
      shiftType: cleanShiftType,
      zone: zone || null,
      date: targetDate
    });
    res.json({
      success: true,
      checkin: {
        id: checkinId,
        employeeId: targetUserId,
        employeeName: targetUser.name,
        location,
        shiftType: cleanShiftType,
        date: targetDate,
        checkedInAt: effectiveCheckinTime,
        editCount: finalEditCount,
        zone: zone || void 0,
        qrVerified: persistedQrVerified,
        geoVerified: persistedGeoVerified,
        sales: null
      }
    });
  } catch (err) {
    if (err?.code === "SHIFT_ALREADY_CLOSED" || err?.message === "SHIFT_ALREADY_CLOSED") {
      res.status(403).json({
        success: false,
        error: {
          code: "SHIFT_ALREADY_CLOSED",
          message: "\u0421\u043C\u0435\u043D\u0430 \u0437\u0430 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u0443\u044E \u0434\u0430\u0442\u0443 \u0443\u0436\u0435 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0430 (Check-out). \u0414\u043B\u044F \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0439 \u043E\u0431\u0440\u0430\u0442\u0438\u0442\u0435\u0441\u044C \u043A \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044E."
        }
      });
      return;
    }
    if (err?.code === "EDIT_LIMIT_EXCEEDED" || err?.message === "EDIT_LIMIT_EXCEEDED") {
      res.status(403).json({
        success: false,
        error: {
          code: "EDIT_LIMIT_EXCEEDED",
          message: "\u0420\u0430\u0431\u043E\u0442\u043D\u0438\u043A \u043C\u043E\u0436\u0435\u0442 \u0438\u0437\u043C\u0435\u043D\u044F\u0442\u044C \u0441\u0432\u043E\u044E \u043E\u0442\u043C\u0435\u0447\u0435\u043D\u043D\u0443\u044E \u0441\u043C\u0435\u043D\u0443 \u0442\u043E\u043B\u044C\u043A\u043E \u043E\u0434\u0438\u043D \u0440\u0430\u0437. \u0412 \u0441\u043B\u0443\u0447\u0430\u0435 \u043D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E\u0441\u0442\u0438 \u043E\u0431\u0440\u0430\u0442\u0438\u0442\u0435\u0441\u044C \u043A \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044E, \u0447\u0442\u043E\u0431\u044B \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u0441\u0430\u043C \u0432\u043D\u0451\u0441 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0435."
        }
      });
      return;
    }
    console.error("[Checkins] Post checkin error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0438 Check-in" } });
  }
});
checkinsRouter.patch("/:id", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;
    const isManager = req.user.role === "manager";
    if (!isManager) {
      res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "\u0422\u043E\u043B\u044C\u043A\u043E \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u043C\u043E\u0436\u0435\u0442 \u0438\u0437\u043C\u0435\u043D\u044F\u0442\u044C \u0441\u043C\u0435\u043D\u044B" } });
      return;
    }
    const { shiftType, location, date, zone } = req.body;
    if (date && !isValidCalendarDate(date)) {
      res.status(400).json({ success: false, error: { code: "INVALID_DATE", message: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u0444\u043E\u0440\u043C\u0430\u0442 \u0434\u0430\u0442\u044B" } });
      return;
    }
    let found = true;
    await db.transaction(async (client) => {
      const curRes = await client.query(
        "SELECT id, user_id, date, shift_type FROM checkins WHERE id = $1 AND organization_id = $2",
        [id, orgId]
      );
      if (curRes.rows.length === 0) {
        found = false;
        return;
      }
      const cur = curRes.rows[0];
      const updates = [];
      const params = [];
      if (shiftType) {
        let cleanShiftType = shiftType;
        if (shiftType === "rate400") cleanShiftType = "400+";
        else if (shiftType === "rate500") cleanShiftType = "500+";
        else if (shiftType === "shift8h") cleanShiftType = "8h";
        else if (shiftType === "shift4h") cleanShiftType = "4h";
        params.push(cleanShiftType);
        updates.push(`shift_type = $${params.length}`);
        const newRate = await getActiveShiftRate(cur.user_id, cleanShiftType, orgId, client);
        params.push(newRate);
        updates.push(`base_rate = $${params.length}`);
      }
      if (location) {
        params.push(location);
        updates.push(`location_code = $${params.length}`);
      }
      if (zone !== void 0) {
        params.push(zone || null);
        updates.push(`zone = $${params.length}`);
      }
      if (date) {
        if (date !== cur.date) {
          const conflictRes = await client.query(
            "SELECT id FROM checkins WHERE user_id = $1 AND date = $2 AND id <> $3",
            [cur.user_id, date, id]
          );
          for (const c of conflictRes.rows) {
            await client.query("DELETE FROM sales WHERE checkin_id = $1", [c.id]);
            await client.query("DELETE FROM checkins WHERE id = $1", [c.id]);
          }
        }
        params.push(date);
        updates.push(`date = $${params.length}`);
      }
      if (updates.length > 0) {
        params.push(id, orgId);
        await client.query(
          `UPDATE checkins SET ${updates.join(", ")} WHERE id = $${params.length - 1} AND organization_id = $${params.length}`,
          params
        );
      }
    });
    if (!found) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0417\u0430\u043F\u0438\u0441\u044C Check-in \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430" } });
      return;
    }
    res.json({ success: true });
  } catch (err) {
    console.error("[Checkins] Patch checkin error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u0441\u043C\u0435\u043D\u044B" } });
  }
});
checkinsRouter.delete("/:id", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;
    const isManager = req.user.role === "manager";
    const today = getTodayMoscowDate();
    const checkinRes = await db.query(
      "SELECT id, user_id, date, edit_count, check_out_at FROM checkins WHERE id = $1 AND organization_id = $2",
      [id, orgId]
    );
    if (checkinRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0417\u0430\u043F\u0438\u0441\u044C Check-in \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430" } });
      return;
    }
    const checkin = checkinRes.rows[0];
    if (!isManager) {
      if (checkin.user_id !== req.user.id) {
        res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "\u041D\u0435\u043B\u044C\u0437\u044F \u043E\u0442\u043C\u0435\u043D\u0438\u0442\u044C \u0447\u0443\u0436\u0443\u044E \u0441\u043C\u0435\u043D\u0443" } });
        return;
      }
      if (checkin.date !== today) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN_PAST_DATE",
            message: "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A \u043C\u043E\u0436\u0435\u0442 \u043E\u0442\u043C\u0435\u043D\u0438\u0442\u044C check-in \u0442\u043E\u043B\u044C\u043A\u043E \u0437\u0430 \u0441\u0435\u0433\u043E\u0434\u043D\u044F\u0448\u043D\u0438\u0439 \u0434\u0435\u043D\u044C"
          }
        });
        return;
      }
      if (checkin.check_out_at) {
        res.status(403).json({
          success: false,
          error: {
            code: "SHIFT_ALREADY_CLOSED",
            message: "\u041D\u0435\u043B\u044C\u0437\u044F \u043E\u0442\u043C\u0435\u043D\u0438\u0442\u044C \u0443\u0436\u0435 \u0437\u0430\u0432\u0435\u0440\u0448\u0451\u043D\u043D\u0443\u044E \u0441\u043C\u0435\u043D\u0443 (Check-out). \u041E\u0431\u0440\u0430\u0442\u0438\u0442\u0435\u0441\u044C \u043A \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044E."
          }
        });
        return;
      }
      if (Number(checkin.edit_count || 0) >= 1) {
        res.status(403).json({
          success: false,
          error: {
            code: "EDIT_LIMIT_EXCEEDED",
            message: "\u0420\u0430\u0431\u043E\u0442\u043D\u0438\u043A \u043C\u043E\u0436\u0435\u0442 \u0438\u0437\u043C\u0435\u043D\u044F\u0442\u044C \u0438\u043B\u0438 \u043E\u0442\u043C\u0435\u043D\u044F\u0442\u044C \u0441\u043C\u0435\u043D\u0443 \u0442\u043E\u043B\u044C\u043A\u043E \u043E\u0434\u0438\u043D \u0440\u0430\u0437. \u0414\u043B\u044F \u0434\u0430\u043B\u044C\u043D\u0435\u0439\u0448\u0438\u0445 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0439 \u043E\u0431\u0440\u0430\u0442\u0438\u0442\u0435\u0441\u044C \u043A \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044E."
          }
        });
        return;
      }
      const cancelCheck = await db.query(
        "SELECT COUNT(*) as count FROM checkin_cancellations WHERE user_id = $1 AND date = $2",
        [req.user.id, checkin.date]
      );
      if (Number(cancelCheck.rows[0]?.count || 0) >= 1) {
        res.status(403).json({
          success: false,
          error: {
            code: "CANCEL_LIMIT_EXCEEDED",
            message: "\u0420\u0430\u0431\u043E\u0442\u043D\u0438\u043A \u043C\u043E\u0436\u0435\u0442 \u043E\u0442\u043C\u0435\u043D\u0438\u0442\u044C Check-in \u0442\u043E\u043B\u044C\u043A\u043E \u043E\u0434\u0438\u043D \u0440\u0430\u0437. \u0412 \u0441\u043B\u0443\u0447\u0430\u0435 \u043D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E\u0441\u0442\u0438 \u043E\u0431\u0440\u0430\u0442\u0438\u0442\u0435\u0441\u044C \u043A \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044E, \u0447\u0442\u043E\u0431\u044B \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u0441\u0430\u043C \u0432\u043D\u0451\u0441 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0435."
          }
        });
        return;
      }
    }
    await db.transaction(async (client) => {
      if (!isManager) {
        await client.query(
          "INSERT INTO checkin_cancellations (id, organization_id, user_id, date) VALUES ($1, $2, $3, $4)",
          [`canc-${uuidv49()}`, orgId, req.user.id, checkin.date]
        );
      } else {
        await client.query(
          "DELETE FROM checkin_cancellations WHERE user_id = $1 AND date = $2",
          [checkin.user_id, checkin.date]
        );
      }
      await client.query("DELETE FROM sales WHERE checkin_id = $1", [id]);
      await client.query("DELETE FROM checkins WHERE id = $1 AND organization_id = $2", [id, orgId]);
    });
    await logAudit(req, req.user.id, "CANCEL_CHECKIN", "checkin", id);
    res.json({ success: true });
  } catch (err) {
    console.error("[Checkins] Delete checkin error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043C\u0435\u043D\u044B Check-in" } });
  }
});
checkinsRouter.post("/checkout", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const isManager = req.user.role === "manager";
    const { checkinId, checkOutAt, breakMinutes, workedHours, notes } = req.body;
    let targetCheckin = null;
    if (checkinId) {
      const qRes = await db.query("SELECT * FROM checkins WHERE id = $1 AND organization_id = $2", [checkinId, orgId]);
      if (qRes.rows.length > 0) targetCheckin = qRes.rows[0];
    } else {
      const today = getTodayMoscowDate();
      const userId = req.user.id;
      const qRes = await db.query(
        "SELECT * FROM checkins WHERE user_id = $1 AND date = $2 AND organization_id = $3",
        [userId, today, orgId]
      );
      if (qRes.rows.length > 0) targetCheckin = qRes.rows[0];
    }
    if (!targetCheckin) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0410\u043A\u0442\u0438\u0432\u043D\u0430\u044F \u0441\u043C\u0435\u043D\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430" } });
      return;
    }
    if (!isManager && targetCheckin.user_id !== req.user.id) {
      res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "\u041D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u043A \u044D\u0442\u043E\u0439 \u0441\u043C\u0435\u043D\u0435" } });
      return;
    }
    const finalCheckOut = checkOutAt || (/* @__PURE__ */ new Date()).toISOString();
    const finalBreak = typeof breakMinutes === "number" ? breakMinutes : 60;
    const finalHours = typeof workedHours === "number" ? workedHours : null;
    const nextNotes = notes !== void 0 ? notes || null : targetCheckin.notes || null;
    await db.query(
      `UPDATE checkins
       SET check_out_at = $1, break_minutes = $2, worked_hours = $3, notes = $4
       WHERE id = $5 AND organization_id = $6`,
      [finalCheckOut, finalBreak, finalHours, nextNotes, targetCheckin.id, orgId]
    );
    if (orgId === DEFAULT_LEGACY_ORG_ID) {
      try {
        const uRes = await db.query("SELECT name FROM users WHERE id = $1", [targetCheckin.user_id]);
        const empName = uRes.rows[0]?.name || "\u0420\u0430\u0431\u043E\u0442\u043D\u0438\u043A";
        telegramService.sendMessage(
          `\u{1F534} *\u0421\u043C\u0435\u043D\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0430 (Check-out)*
\u{1F464} \u0420\u0430\u0431\u043E\u0442\u043D\u0438\u043A: *${empName}*
\u{1F4CD} \u0421\u043A\u043B\u0430\u0434: *${targetCheckin.location_code}*
\u23F1 \u041E\u0442\u0440\u0430\u0431\u043E\u0442\u0430\u043D\u043E: *${finalHours !== null ? finalHours + " \u0447" : "\u0437\u0430\u0444\u0438\u043A\u0441\u0438\u0440\u043E\u0432\u0430\u043D\u043E"}*
\u23F0 \u0412\u0440\u0435\u043C\u044F: *${(/* @__PURE__ */ new Date()).toLocaleTimeString("ru-RU", { timeZone: "Europe/Moscow" })} (\u041C\u0421\u041A)*`
        ).catch(() => {
        });
      } catch {
      }
    }
    res.json({ success: true, checkinId: targetCheckin.id, checkOutAt: finalCheckOut, workedHours: finalHours });
  } catch (err) {
    console.error("[Checkins] Checkout error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0438\u044F \u0441\u043C\u0435\u043D\u044B" } });
  }
});

// server/routes/sales.ts
import { Router as Router7 } from "express";
import { v4 as uuidv410 } from "uuid";
import { z as z7 } from "zod";
var salesRouter = Router7();
var dateRegex2 = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
function isValidCalendarDate2(dateStr) {
  if (!dateRegex2.test(dateStr)) return false;
  const d = /* @__PURE__ */ new Date(dateStr + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dateStr;
}
function getTodayMoscowDate2() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(/* @__PURE__ */ new Date());
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}
var salesCategorySchema = z7.object({
  cash: z7.number().min(0).default(0),
  card: z7.number().min(0).default(0)
});
var submitSalesSchema = z7.object({
  employeeId: z7.string().optional(),
  date: z7.string().refine((val) => !val || isValidCalendarDate2(val), { message: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u0430\u044F \u0434\u0430\u0442\u0430 (\u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u0413\u0413\u0413\u0413-\u041C\u041C-\u0414\u0414)" }).optional(),
  sales: z7.object({
    cash: z7.number().min(0).optional(),
    card: z7.number().min(0).optional(),
    total: z7.number().min(0).optional(),
    photo: salesCategorySchema.optional(),
    print: salesCategorySchema.optional(),
    lamination: salesCategorySchema.optional()
  })
});
salesRouter.post("/", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const parse = submitSalesSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u0432\u044B\u0440\u0443\u0447\u043A\u0438" }
      });
      return;
    }
    const { sales, date } = parse.data;
    const isManager = req.user.role === "manager";
    const today = getTodayMoscowDate2();
    const targetUserId = isManager && parse.data.employeeId ? parse.data.employeeId : req.user.id;
    if (!isManager && req.user.isPartTime) {
      res.status(403).json({
        success: false,
        error: {
          code: "PART_TIME_SALES_PROHIBITED",
          message: "\u041F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u0447\u0438\u043A\u0430\u043C \u0437\u0430\u043F\u0440\u0435\u0449\u0435\u043D\u043E \u0432\u043D\u043E\u0441\u0438\u0442\u044C \u0434\u0430\u043D\u043D\u044B\u0435 \u043E \u043F\u0440\u043E\u0434\u0430\u0436\u0430\u0445"
        }
      });
      return;
    }
    let targetDate = today;
    if (date) {
      if (!isManager && date !== today) {
        res.status(403).json({
          success: false,
          error: { code: "FORBIDDEN_DATE", message: "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0438 \u043C\u043E\u0433\u0443\u0442 \u0432\u043D\u043E\u0441\u0438\u0442\u044C \u0432\u044B\u0440\u0443\u0447\u043A\u0443 \u0442\u043E\u043B\u044C\u043A\u043E \u0437\u0430 \u0442\u0435\u043A\u0443\u0449\u0443\u044E \u0441\u043C\u0435\u043D\u0443" }
        });
        return;
      }
      targetDate = date;
    }
    const checkinRes = await db.query(
      "SELECT id FROM checkins WHERE user_id = $1 AND date = $2 AND organization_id = $3",
      [targetUserId, targetDate, orgId]
    );
    if (checkinRes.rows.length === 0) {
      res.status(400).json({
        success: false,
        error: {
          code: "CHECKIN_REQUIRED",
          message: "\u0412\u0432\u043E\u0434 \u0432\u044B\u0440\u0443\u0447\u043A\u0438 \u043D\u0435\u0432\u043E\u0437\u043C\u043E\u0436\u0435\u043D \u0431\u0435\u0437 \u043F\u0440\u0435\u0434\u0432\u0430\u0440\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0439 \u043E\u0442\u043C\u0435\u0442\u043A\u0438 Check-in \u0437\u0430 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u0443\u044E \u0434\u0430\u0442\u0443!"
        }
      });
      return;
    }
    const checkinId = checkinRes.rows[0].id;
    const photoCash = sales.photo?.cash || 0;
    const photoCard = sales.photo?.card || 0;
    const printCash = sales.print?.cash || 0;
    const printCard = sales.print?.card || 0;
    const lamCash = sales.lamination?.cash || 0;
    const lamCard = sales.lamination?.card || 0;
    const totalCash = sales.cash !== void 0 ? sales.cash : photoCash + printCash + lamCash;
    const totalCard = sales.card !== void 0 ? sales.card : photoCard + printCard + lamCard;
    const totalSales = sales.total !== void 0 && sales.total > 0 && sales.cash === void 0 && sales.card === void 0 ? sales.total : totalCash + totalCard;
    const bonus = Math.round(totalSales * 0.05);
    let saleId = `sale-${uuidv410()}`;
    await db.transaction(async (client) => {
      const existing = await client.query("SELECT id FROM sales WHERE checkin_id = $1", [checkinId]);
      if (existing.rows.length > 0) {
        saleId = existing.rows[0].id;
        await client.query(
          `UPDATE sales
           SET organization_id = $1, photo_cash = $2, photo_card = $3, print_cash = $4, print_card = $5,
               lamination_cash = $6, lamination_card = $7, total = $8, bonus = $9,
               submitted_at = CURRENT_TIMESTAMP
           WHERE id = $10`,
          [orgId, totalCash, totalCard, 0, 0, 0, 0, totalSales, bonus, saleId]
        );
      } else {
        await client.query(
          `INSERT INTO sales (id, organization_id, checkin_id, user_id, date, photo_cash, photo_card, print_cash, print_card, lamination_cash, lamination_card, total, bonus)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [saleId, orgId, checkinId, targetUserId, targetDate, totalCash, totalCard, 0, 0, 0, 0, totalSales, bonus]
        );
      }
    });
    await logAudit(req, req.user.id, "SUBMIT_SALES", "sales", saleId, {
      checkinId,
      userId: targetUserId,
      total: totalSales,
      bonus,
      date: targetDate
    });
    res.json({
      success: true,
      sales: {
        id: saleId,
        checkinId,
        total: totalSales,
        bonus,
        submittedAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    });
  } catch (err) {
    console.error("[Sales] Submit sales error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0438 \u0432\u044B\u0440\u0443\u0447\u043A\u0438" } });
  }
});

// server/routes/messages.ts
import { Router as Router8 } from "express";
import { v4 as uuidv411 } from "uuid";
import { z as z8 } from "zod";
var messagesRouter = Router8();
messagesRouter.get("/", requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const isManager = req.user.role === "manager";
    const query = isManager ? `SELECT m.id, m.from_user_id, u.name as from_user_name, m.message, m.is_read, m.created_at
         FROM messages m
         JOIN users u ON u.id = m.from_user_id
         WHERE m.organization_id = $1
         ORDER BY m.created_at DESC` : `SELECT m.id, m.from_user_id, u.name as from_user_name, m.message, m.is_read, m.created_at
         FROM messages m
         JOIN users u ON u.id = m.from_user_id
         WHERE m.organization_id = $1 AND m.from_user_id = $2
         ORDER BY m.created_at DESC`;
    const params = isManager ? [orgId] : [orgId, req.user.id];
    const result = await db.query(query, params);
    const messages = result.rows.map((r) => ({
      id: r.id,
      fromEmployeeId: r.from_user_id,
      fromEmployeeName: r.from_user_name,
      message: r.message,
      read: Boolean(r.is_read),
      timestamp: r.created_at
    }));
    res.json({ success: true, messages });
  } catch (err) {
    console.error("[Messages] Get messages error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0439" } });
  }
});
var createMessageSchema = z8.object({
  message: z8.string().min(1, "\u0422\u0435\u043A\u0441\u0442 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u043F\u0443\u0441\u0442\u044B\u043C")
});
messagesRouter.post("/", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const parse = createMessageSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435" }
      });
      return;
    }
    const fromUserId = req.user.id;
    const msgId = `msg-${uuidv411()}`;
    await db.query(
      "INSERT INTO messages (id, organization_id, from_user_id, message) VALUES ($1, $2, $3, $4)",
      [msgId, orgId, fromUserId, parse.data.message.trim()]
    );
    await logAudit(req, req.user.id, "SEND_MESSAGE", "message", msgId);
    res.status(201).json({
      success: true,
      message: {
        id: msgId,
        fromEmployeeId: fromUserId,
        fromEmployeeName: req.user.name,
        message: parse.data.message.trim(),
        read: false,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      }
    });
  } catch (err) {
    console.error("[Messages] Post message error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F" } });
  }
});
messagesRouter.patch("/:id/read", requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;
    const isManager = req.user.role === "manager";
    const checkRes = await db.query(
      "SELECT id, from_user_id FROM messages WHERE id = $1 AND organization_id = $2",
      [id, orgId]
    );
    if (checkRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E" } });
      return;
    }
    const msg = checkRes.rows[0];
    if (!isManager && msg.from_user_id !== req.user.id) {
      res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "\u0414\u043E\u0441\u0442\u0443\u043F \u0437\u0430\u043F\u0440\u0435\u0449\u0451\u043D. \u0412\u044B \u043D\u0435 \u043C\u043E\u0436\u0435\u0442\u0435 \u043C\u0435\u043D\u044F\u0442\u044C \u0441\u0442\u0430\u0442\u0443\u0441 \u0447\u0443\u0436\u043E\u0433\u043E \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F" }
      });
      return;
    }
    await db.query("UPDATE messages SET is_read = TRUE WHERE id = $1 AND organization_id = $2", [id, orgId]);
    res.json({ success: true });
  } catch (err) {
    console.error("[Messages] Mark read error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u0441\u0442\u0430\u0442\u0443\u0441\u0430" } });
  }
});
messagesRouter.post("/read-all", requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const isManager = req.user.role === "manager";
    if (isManager) {
      await db.query("UPDATE messages SET is_read = TRUE WHERE organization_id = $1", [orgId]);
    } else {
      await db.query("UPDATE messages SET is_read = TRUE WHERE organization_id = $1 AND from_user_id = $2", [
        orgId,
        req.user.id
      ]);
    }
    res.json({ success: true });
  } catch (err) {
    console.error("[Messages] Read all error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u0441\u0442\u0430\u0442\u0443\u0441\u0430" } });
  }
});
messagesRouter.post("/:id/reply", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    if (req.user.role !== "manager") {
      res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "\u0422\u043E\u043B\u044C\u043A\u043E \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u043C\u043E\u0436\u0435\u0442 \u043E\u0442\u0432\u0435\u0447\u0430\u0442\u044C \u043D\u0430 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F" } });
      return;
    }
    const { id } = req.params;
    const { replyText } = req.body;
    if (!replyText || typeof replyText !== "string" || !replyText.trim()) {
      res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0442\u0435\u043A\u0441\u0442 \u043E\u0442\u0432\u0435\u0442\u0430" } });
      return;
    }
    const msgRes = await db.query(
      "SELECT id, from_user_id, message FROM messages WHERE id = $1 AND organization_id = $2",
      [id, orgId]
    );
    if (msgRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E" } });
      return;
    }
    const origMsg = msgRes.rows[0];
    const notifId = `notif-${uuidv411()}`;
    await db.query(
      `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [notifId, orgId, origMsg.from_user_id, "\u041E\u0442\u0432\u0435\u0442 \u043E\u0442 \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044F", replyText.trim(), "system", "manager"]
    );
    await db.query("UPDATE messages SET is_read = TRUE WHERE id = $1 AND organization_id = $2", [id, orgId]);
    await logAudit(req, req.user.id, "REPLY_MESSAGE", "message", id, { targetUserId: origMsg.from_user_id });
    res.json({ success: true, notificationId: notifId });
  } catch (err) {
    console.error("[Messages] Reply error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438 \u043E\u0442\u0432\u0435\u0442\u0430" } });
  }
});

// server/routes/notifications.ts
import { Router as Router9 } from "express";
import { v4 as uuidv412 } from "uuid";
var notificationsRouter = Router9();
notificationsRouter.get("/", requireAuth, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    if (!orgId) {
      res.json({ success: true, notifications: [] });
      return;
    }
    const isManager = req.user.role === "manager";
    const query = isManager ? `SELECT id, user_id, to_all, title, text, type, is_read, source, created_at
         FROM notifications
         WHERE organization_id = $1
         ORDER BY created_at DESC LIMIT 100` : `SELECT id, user_id, to_all, title, text, type, is_read, source, created_at
         FROM notifications
         WHERE organization_id = $1 AND (user_id = $2 OR to_all = TRUE)
         ORDER BY created_at DESC LIMIT 100`;
    const params = isManager ? [orgId] : [orgId, req.user.id];
    const result = await db.query(query, params);
    const notifications = result.rows.map((r) => ({
      id: r.id,
      toEmployeeId: r.to_all ? "all" : r.user_id,
      title: r.title,
      text: r.text,
      type: r.type,
      read: Boolean(r.is_read),
      source: r.source,
      timestamp: r.created_at
    }));
    res.json({ success: true, notifications });
  } catch (err) {
    console.error("[Notifications] Get notifications error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0443\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0439" } });
  }
});
notificationsRouter.patch("/:id/read", requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;
    const isManager = req.user.role === "manager";
    const notifRes = await db.query(
      "SELECT id, user_id, to_all FROM notifications WHERE id = $1 AND organization_id = $2",
      [id, orgId]
    );
    if (notifRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E" } });
      return;
    }
    const notif = notifRes.rows[0];
    if (!isManager && notif.user_id !== req.user.id && !notif.to_all) {
      res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "\u0414\u043E\u0441\u0442\u0443\u043F \u0437\u0430\u043F\u0440\u0435\u0449\u0451\u043D. \u0412\u044B \u043D\u0435 \u043C\u043E\u0436\u0435\u0442\u0435 \u043C\u0435\u043D\u044F\u0442\u044C \u0447\u0443\u0436\u0438\u0435 \u0443\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u044F" }
      });
      return;
    }
    await db.query("UPDATE notifications SET is_read = TRUE WHERE id = $1 AND organization_id = $2", [id, orgId]);
    res.json({ success: true });
  } catch (err) {
    console.error("[Notifications] Mark read error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u0441\u0442\u0430\u0442\u0443\u0441\u0430" } });
  }
});
notificationsRouter.post("/read-all", requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    if (req.user.role === "manager") {
      await db.query("UPDATE notifications SET is_read = TRUE WHERE organization_id = $1", [orgId]);
    } else {
      await db.query(
        "UPDATE notifications SET is_read = TRUE WHERE organization_id = $1 AND (user_id = $2 OR to_all = TRUE)",
        [orgId, req.user.id]
      );
    }
    res.json({ success: true });
  } catch (err) {
    console.error("[Notifications] Read all error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u0441\u0442\u0430\u0442\u0443\u0441\u0430" } });
  }
});
notificationsRouter.delete("/:id", requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;
    const isManager = req.user.role === "manager";
    const notifRes = await db.query(
      "SELECT id, user_id FROM notifications WHERE id = $1 AND organization_id = $2",
      [id, orgId]
    );
    if (notifRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E" } });
      return;
    }
    const notif = notifRes.rows[0];
    if (!isManager && notif.user_id !== req.user.id) {
      res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "\u0414\u043E\u0441\u0442\u0443\u043F \u0437\u0430\u043F\u0440\u0435\u0449\u0451\u043D. \u0412\u044B \u043D\u0435 \u043C\u043E\u0436\u0435\u0442\u0435 \u0443\u0434\u0430\u043B\u044F\u0442\u044C \u0447\u0443\u0436\u0438\u0435 \u0443\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u044F" }
      });
      return;
    }
    await db.query("DELETE FROM notifications WHERE id = $1 AND organization_id = $2", [id, orgId]);
    res.json({ success: true });
  } catch (err) {
    console.error("[Notifications] Delete notification error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u0443\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u044F" } });
  }
});
notificationsRouter.post("/thank-you", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { location } = req.body;
    if (!location || typeof location !== "string" || !location.trim()) {
      res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "\u041D\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u043B\u043E\u043A\u0430\u0446\u0438\u044F" } });
      return;
    }
    const emps = await db.query(
      `SELECT u.id, u.name
       FROM users u
       JOIN user_locations ul ON ul.user_id = u.id
       JOIN locations l ON l.id = ul.location_id
       WHERE l.organization_id = $1 AND l.code = $2 AND u.active_organization_id = $1 AND u.role = 'employee' AND u.status = 'active'`,
      [orgId, location]
    );
    for (const emp of emps.rows) {
      await db.query(
        `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          `notif-${uuidv412()}`,
          orgId,
          emp.id,
          "\u0411\u043B\u0430\u0433\u043E\u0434\u0430\u0440\u043D\u043E\u0441\u0442\u044C \u043E\u0442 \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044F \u2764\uFE0F",
          `\u0420\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u0432\u044B\u0440\u0430\u0436\u0430\u0435\u0442 \u043E\u0433\u0440\u043E\u043C\u043D\u0443\u044E \u0431\u043B\u0430\u0433\u043E\u0434\u0430\u0440\u043D\u043E\u0441\u0442\u044C \u0437\u0430 \u043E\u0442\u043B\u0438\u0447\u043D\u0443\u044E \u0440\u0430\u0431\u043E\u0442\u0443 \u043D\u0430 \u0441\u043A\u043B\u0430\u0434\u0435 ${location}! \u0422\u0430\u043A \u0434\u0435\u0440\u0436\u0430\u0442\u044C!`,
          "bonus",
          "manager"
        ]
      );
    }
    await logAudit(req, req.user.id, "SEND_THANK_YOU", "notification", null, { location, count: emps.rows.length });
    res.json({ success: true, count: emps.rows.length });
  } catch (err) {
    console.error("[Notifications] Thank you error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438 \u0431\u043B\u0430\u0433\u043E\u0434\u0430\u0440\u043D\u043E\u0441\u0442\u0438" } });
  }
});
notificationsRouter.get("/schedules", requireManager, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const result = await db.query(
      "SELECT id, title, text, schedule_type, time_of_day, target_role, is_active FROM scheduled_notifications WHERE organization_id = $1 ORDER BY created_at DESC",
      [orgId]
    );
    const schedules = result.rows.map((r) => ({
      id: r.id,
      title: r.title,
      text: r.text,
      scheduleType: r.schedule_type,
      timeOfDay: r.time_of_day,
      targetRole: r.target_role,
      isActive: Boolean(r.is_active)
    }));
    res.json({ success: true, schedules });
  } catch (err) {
    console.error("[Notifications] Get schedules error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0440\u0430\u0441\u043F\u0438\u0441\u0430\u043D\u0438\u0439" } });
  }
});
notificationsRouter.post("/schedules", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { title, text, scheduleType, timeOfDay, targetRole } = req.body;
    if (!title || !text || !scheduleType || !timeOfDay || !targetRole) {
      res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "\u0417\u0430\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u0432\u0441\u0435 \u043F\u043E\u043B\u044F" } });
      return;
    }
    const id = `sched-${uuidv412()}`;
    await db.query(
      `INSERT INTO scheduled_notifications (id, organization_id, title, text, schedule_type, time_of_day, target_role, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)`,
      [id, orgId, title, text, scheduleType, timeOfDay, targetRole]
    );
    await logAudit(req, req.user.id, "CREATE_SCHEDULED_NOTIFICATION", "notification", id, { title, scheduleType, timeOfDay });
    res.json({ success: true, schedule: { id, title, text, scheduleType, timeOfDay, targetRole, isActive: true } });
  } catch (err) {
    console.error("[Notifications] Create schedule error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u044F \u0440\u0430\u0441\u043F\u0438\u0441\u0430\u043D\u0438\u044F" } });
  }
});
notificationsRouter.delete("/schedules/:id", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;
    await db.query("DELETE FROM scheduled_notifications WHERE id = $1 AND organization_id = $2", [id, orgId]);
    await logAudit(req, req.user.id, "DELETE_SCHEDULED_NOTIFICATION", "notification", id);
    res.json({ success: true });
  } catch (err) {
    console.error("[Notifications] Delete schedule error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u0440\u0430\u0441\u043F\u0438\u0441\u0430\u043D\u0438\u044F" } });
  }
});
notificationsRouter.patch("/schedules/:id/toggle", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;
    const { isActive } = req.body;
    await db.query("UPDATE scheduled_notifications SET is_active = $1 WHERE id = $2 AND organization_id = $3", [
      Boolean(isActive),
      id,
      orgId
    ]);
    await logAudit(req, req.user.id, "TOGGLE_SCHEDULED_NOTIFICATION", "notification", id, { isActive });
    res.json({ success: true });
  } catch (err) {
    console.error("[Notifications] Toggle schedule error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \u0441\u0442\u0430\u0442\u0443\u0441\u0430" } });
  }
});
notificationsRouter.post("/schedules/:id/test", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;
    const ruleRes = await db.query(
      "SELECT id, title, text, schedule_type, time_of_day, target_role FROM scheduled_notifications WHERE id = $1 AND organization_id = $2",
      [id, orgId]
    );
    if (ruleRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u041F\u0440\u0430\u0432\u0438\u043B\u043E \u0440\u0430\u0441\u0441\u044B\u043B\u043A\u0438 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E" } });
      return;
    }
    const rule = ruleRes.rows[0];
    const targetLabel = rule.target_role === "all" ? "\u0412\u0441\u0435 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0438" : rule.target_role === "standard" ? "\u0428\u0442\u0430\u0442\u043D\u044B\u0439 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B" : "\u041F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u0447\u0438\u043A\u0438";
    const tgMessage = `*${rule.title}*

${rule.text}

\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
\u041F\u043E\u043B\u0443\u0447\u0430\u0442\u0435\u043B\u0438: ${targetLabel}
\u0412\u0440\u0435\u043C\u044F: ${rule.time_of_day} \u041C\u0421\u041A`;
    const sendRes = await telegramService.sendBroadcastToStaffForOrg(orgId, tgMessage, rule.target_role);
    await logAudit(req, req.user.id, "TEST_SCHEDULED_NOTIFICATION", "notification", id, {
      title: rule.title,
      success: sendRes.success,
      deliveredCount: sendRes.deliveredCount
    });
    if (sendRes.success) {
      const extra = sendRes.deliveredCount > 0 ? ` (${sendRes.deliveredCount} \u0441\u043E\u0442\u0440\u0443\u0434\u043D. \u0441 Telegram)` : "";
      res.json({
        success: true,
        message: `\u0420\u0430\u0441\u0441\u044B\u043B\u043A\u0430 \u0443\u0441\u043F\u0435\u0448\u043D\u043E \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0430 \u0432 Telegram${extra}`,
        deliveredCount: sendRes.deliveredCount
      });
    } else {
      res.status(400).json({ success: false, error: { code: "TELEGRAM_ERROR", message: sendRes.error || "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438 \u0432 Telegram" } });
    }
  } catch (err) {
    console.error("[Notifications] Test schedule error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438 \u0442\u0435\u0441\u0442\u043E\u0432\u043E\u0433\u043E \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F" } });
  }
});

// server/routes/applications.ts
import { Router as Router10 } from "express";
import bcrypt4 from "bcryptjs";
import { v4 as uuidv413 } from "uuid";
import { z as z9 } from "zod";
var applicationsRouter = Router10();
applicationsRouter.get("/", requireManager, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const result = await db.query(
      "SELECT id, name, telegram_username, status, note, assigned_login, created_at, updated_at FROM applications WHERE organization_id = $1 ORDER BY created_at DESC",
      [orgId]
    );
    const applications = result.rows.map((r) => ({
      id: r.id,
      name: r.name,
      telegramUsername: r.telegram_username,
      status: r.status,
      note: r.note,
      generatedLogin: r.assigned_login,
      submittedAt: r.created_at ? new Date(r.created_at).toISOString() : (/* @__PURE__ */ new Date()).toISOString(),
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : (/* @__PURE__ */ new Date()).toISOString(),
      decidedAt: r.updated_at ? new Date(r.updated_at).toISOString() : void 0
    }));
    res.json({ success: true, applications });
  } catch (err) {
    console.error("[Applications] Get applications error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0437\u0430\u044F\u0432\u043E\u043A" } });
  }
});
var submitAppSchema = z9.object({
  name: z9.string().min(1, "\u0418\u043C\u044F \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E"),
  telegramUsername: z9.string().optional(),
  organizationId: z9.string().optional()
});
applicationsRouter.post("/", applicationRateLimiter, async (req, res) => {
  try {
    const parse = submitAppSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435" }
      });
      return;
    }
    const { name, telegramUsername, organizationId } = parse.data;
    const appId = `app-${uuidv413()}`;
    let resolvedOrgId = req.user?.organizationId || null;
    if (!resolvedOrgId && organizationId?.trim()) {
      const orgCheck = await db.query(
        "SELECT id FROM organizations WHERE id = $1 OR slug = $1",
        [organizationId.trim()]
      );
      if (orgCheck.rows.length > 0) {
        resolvedOrgId = orgCheck.rows[0].id;
      }
    }
    if (!resolvedOrgId) {
      const defaultOrgCheck = await db.query(
        "SELECT id FROM organizations WHERE id = $1",
        [DEFAULT_LEGACY_ORG_ID]
      );
      resolvedOrgId = defaultOrgCheck.rows[0]?.id || null;
    }
    await db.query(
      "INSERT INTO applications (id, organization_id, name, telegram_username, status) VALUES ($1, $2, $3, $4, $5)",
      [appId, resolvedOrgId, name.trim(), telegramUsername?.trim() || null, "pending"]
    );
    res.status(201).json({
      success: true,
      applicationId: appId,
      message: "\u0417\u0430\u044F\u0432\u043A\u0430 \u0443\u0441\u043F\u0435\u0448\u043D\u043E \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0430 \u043D\u0430 \u0440\u0430\u0441\u0441\u043C\u043E\u0442\u0440\u0435\u043D\u0438\u0435 \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044E"
    });
  } catch (err) {
    console.error("[Applications] Submit application error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u0438 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0435 \u0437\u0430\u044F\u0432\u043A\u0438" } });
  }
});
var handleAppSchema = z9.object({
  action: z9.enum(["accept", "reject"]),
  note: z9.string().optional(),
  generatedLogin: z9.string().optional(),
  generatedPassword: z9.string().optional(),
  assignedLocations: z9.array(z9.string()).default([]),
  isSenior: z9.boolean().default(false)
});
applicationsRouter.patch("/:id", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;
    const parse = handleAppSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435" }
      });
      return;
    }
    const { action, note, generatedLogin, generatedPassword, assignedLocations, isSenior } = parse.data;
    const appRes = await db.query(
      "SELECT id, name, telegram_username, status FROM applications WHERE id = $1 AND organization_id = $2",
      [id, orgId]
    );
    if (appRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0417\u0430\u044F\u0432\u043A\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430" } });
      return;
    }
    const app2 = appRes.rows[0];
    if (action === "accept") {
      const quota = await checkStaffQuota(orgId);
      if (!quota.allowed) {
        res.status(403).json({
          success: false,
          error: {
            code: "QUOTA_EXCEEDED",
            message: quota.message || "\u0414\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442 \u043B\u0438\u043C\u0438\u0442 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432 \u043F\u043E \u0432\u0430\u0448\u0435\u043C\u0443 \u0442\u0430\u0440\u0438\u0444\u0443"
          }
        });
        return;
      }
      if (!generatedLogin || !generatedPassword) {
        res.status(400).json({
          success: false,
          error: { code: "CREDENTIALS_REQUIRED", message: "\u0414\u043B\u044F \u043E\u0434\u043E\u0431\u0440\u0435\u043D\u0438\u044F \u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u043B\u043E\u0433\u0438\u043D \u0438 \u043F\u0430\u0440\u043E\u043B\u044C" }
        });
        return;
      }
      const cleanLogin = generatedLogin.trim();
      const existingUser = await db.query("SELECT id FROM users WHERE LOWER(login) = LOWER($1)", [cleanLogin]);
      if (existingUser.rows.length > 0) {
        res.status(409).json({
          success: false,
          error: { code: "LOGIN_EXISTS", message: `\u041B\u043E\u0433\u0438\u043D \xAB${cleanLogin}\xBB \u0443\u0436\u0435 \u0437\u0430\u043D\u044F\u0442` }
        });
        return;
      }
      const newUserId = `emp-${uuidv413()}`;
      const salt = bcrypt4.genSaltSync(10);
      const cleanPass = generatedPassword.trim();
      const hash = bcrypt4.hashSync(cleanPass, salt);
      await db.transaction(async (client) => {
        await client.query(
          `INSERT INTO users (id, login, password_hash, password_plain, name, role, status, active_organization_id, is_part_time, is_senior, telegram_username)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [newUserId, cleanLogin, hash, cleanPass, app2.name, "employee", "active", orgId, false, isSenior, app2.telegram_username]
        );
        await client.query(
          `INSERT INTO organization_members (id, organization_id, user_id, org_role, status)
           VALUES ($1, $2, $3, 'employee', 'active')`,
          [`mem-${uuidv413()}`, orgId, newUserId]
        );
        for (const locCode of assignedLocations) {
          const locRes = await client.query(
            "SELECT id FROM locations WHERE organization_id = $1 AND code = $2",
            [orgId, locCode]
          );
          if (locRes.rows.length > 0) {
            await client.query("INSERT INTO user_locations (user_id, location_id) VALUES ($1, $2)", [
              newUserId,
              locRes.rows[0].id
            ]);
          }
        }
        await client.query(
          "UPDATE applications SET status = 'approved', note = $1, assigned_login = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 AND organization_id = $4",
          [note?.trim() || null, cleanLogin, id, orgId]
        );
        await client.query(
          `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            `notif-${uuidv413()}`,
            orgId,
            newUserId,
            "\u0417\u0430\u044F\u0432\u043A\u0430 \u043E\u0434\u043E\u0431\u0440\u0435\u043D\u0430!",
            `\u0412\u0430\u0448\u0430 \u0437\u0430\u044F\u0432\u043A\u0430 \u043D\u0430 \u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0430\u0446\u0438\u044E \u043E\u0434\u043E\u0431\u0440\u0435\u043D\u0430. \u0412\u0430\u0448 \u043B\u043E\u0433\u0438\u043D: "${cleanLogin}".`,
            "system",
            "manager"
          ]
        );
      });
      await logAudit(req, req.user.id, "APPROVE_APPLICATION", "application", id, { newUserId, login: cleanLogin });
    } else {
      await db.query(
        "UPDATE applications SET status = 'rejected', note = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND organization_id = $3",
        [note?.trim() || null, id, orgId]
      );
      await logAudit(req, req.user.id, "REJECT_APPLICATION", "application", id, { note });
    }
    res.json({ success: true });
  } catch (err) {
    console.error("[Applications] Handle application error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0438 \u0437\u0430\u044F\u0432\u043A\u0438" } });
  }
});

// server/routes/rates.ts
import { Router as Router11 } from "express";
var ratesRouter = Router11();
var DEFAULT_RATES = {
  day12: 3500,
  night12: 4e3,
  standard8: 2800,
  part6: 2100,
  part4: 1400,
  daily24: 7e3,
  standard: 3500,
  "400+": 3800,
  "500+": 4200,
  "8h": 2800,
  "4h": 1400,
  partTimeShiftRate: 2100,
  nightBonus: 500,
  seniorBonus: 500,
  partTimeBonus: 0,
  shiftTypes: [
    { code: "day12", name: "\u0414\u043D\u0435\u0432\u043D\u0430\u044F \u0441\u043C\u0435\u043D\u0430 (12\u0447)", baseRate: 3500, isArchived: false },
    { code: "night12", name: "\u041D\u043E\u0447\u043D\u0430\u044F \u0441\u043C\u0435\u043D\u0430 (12\u0447)", baseRate: 4e3, isArchived: false },
    { code: "standard8", name: "\u0421\u0442\u0430\u043D\u0434\u0430\u0440\u0442\u043D\u0430\u044F (8\u0447)", baseRate: 2800, isArchived: false },
    { code: "part6", name: "\u041F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u043A\u0430 (6\u0447)", baseRate: 2100, isArchived: false },
    { code: "part4", name: "\u041F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u043A\u0430 (4\u0447)", baseRate: 1400, isArchived: false },
    { code: "daily24", name: "\u0421\u0443\u0442\u043E\u0447\u043D\u0430\u044F (24\u0447)", baseRate: 7e3, isArchived: false }
  ],
  partTimeShiftTypes: [
    { code: "part4", name: "\u041F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u043A\u0430 (4\u0447)", baseRate: 1400, isArchived: false },
    { code: "part6", name: "\u041F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u043A\u0430 (6\u0447)", baseRate: 2100, isArchived: false },
    { code: "pt_standard", name: "\u0421\u043C\u0435\u043D\u0430 \u043F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u0447\u0438\u043A\u0430 (\u043F\u043E\u043B\u043D\u0430\u044F)", baseRate: 2800, isArchived: false }
  ],
  bonuses: [
    { code: "seniorBonus", name: "\u0414\u043E\u043F\u043B\u0430\u0442\u0430 \u0421\u0442\u0430\u0440\u0448\u0435\u043C\u0443 (\u0421\u0442.\u0421.)", value: 500, isArchived: false, target: "senior" },
    { code: "partTimeBonus", name: "\u0414\u043E\u043F\u043B\u0430\u0442\u0430 \u041F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u0447\u0438\u043A\u0443", value: 0, isArchived: false, target: "part_time" }
  ]
};
ratesRouter.get("/", requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const parsed = await getOrgSetting(orgId, "rates", {});
    res.json({ success: true, rates: { ...DEFAULT_RATES, ...parsed } });
  } catch (err) {
    console.error("[Rates] Get rates error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0441\u0442\u0430\u0432\u043E\u043A" } });
  }
});
ratesRouter.post("/", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    await setOrgSetting(orgId, "rates", req.body);
    res.json({ success: true, rates: req.body });
  } catch (err) {
    console.error("[Rates] Save rates error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u0441\u0442\u0430\u0432\u043E\u043A" } });
  }
});

// server/routes/locations.ts
import { Router as Router12 } from "express";
var locationsRouter = Router12();
function mapRowToLocation(row) {
  let assignedStaff = [];
  if (row.assigned_staff_ids) {
    try {
      assignedStaff = JSON.parse(row.assigned_staff_ids);
    } catch {
      assignedStaff = typeof row.assigned_staff_ids === "string" ? row.assigned_staff_ids.split(",").map((s) => s.trim()).filter(Boolean) : [];
    }
  }
  let zones = ["\u041F\u0440\u0438\u0451\u043C\u043A\u0430", "\u0421\u0431\u043E\u0440\u043A\u0430", "\u0423\u043F\u0430\u043A\u043E\u0432\u043A\u0430", "\u041E\u0442\u0433\u0440\u0443\u0437\u043A\u0430", "\u0417\u043E\u043D\u0430 \u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F"];
  if (row.zones) {
    try {
      zones = JSON.parse(row.zones);
    } catch {
      zones = typeof row.zones === "string" ? row.zones.split(",").map((s) => s.trim()).filter(Boolean) : zones;
    }
  }
  return {
    id: row.id,
    organizationId: row.organization_id || void 0,
    code: row.code,
    name: row.name,
    address: row.address || "",
    active: Boolean(row.active ?? true),
    isArchived: Boolean(row.is_archived ?? false),
    archivedAt: row.archived_at ? new Date(row.archived_at).toISOString() : void 0,
    assignedStaffIds: Array.isArray(assignedStaff) ? assignedStaff : [],
    contactPhone: row.contact_phone || "",
    notes: row.notes || "",
    latitude: row.latitude != null ? Number(row.latitude) : void 0,
    longitude: row.longitude != null ? Number(row.longitude) : void 0,
    radiusMeters: row.radius_meters != null ? Number(row.radius_meters) : 300,
    qrSecret: row.qr_secret || `SKLAD-${row.code || row.id}`,
    zones,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : void 0
  };
}
async function getStoredLocations(organizationId) {
  try {
    const res = await db.query(
      `SELECT id, organization_id, code, name, address, active, is_archived, archived_at, contact_phone, notes,
              assigned_staff_ids, latitude, longitude, radius_meters, qr_secret, zones, created_at, updated_at
       FROM locations
       WHERE organization_id = $1
       ORDER BY created_at ASC, name ASC`,
      [organizationId]
    );
    const list = res.rows.map(mapRowToLocation);
    try {
      await setOrgSetting(organizationId, "locations", list);
    } catch {
    }
    return list;
  } catch (err) {
    console.error("[Locations] Read error from DB:", err);
    return [];
  }
}
async function saveSingleLocationToDb(loc, organizationId) {
  const assignedJson = JSON.stringify(loc.assignedStaffIds || []);
  const zonesJson = JSON.stringify(loc.zones || ["\u041F\u0440\u0438\u0451\u043C\u043A\u0430", "\u0421\u0431\u043E\u0440\u043A\u0430", "\u0423\u043F\u0430\u043A\u043E\u0432\u043A\u0430", "\u041E\u0442\u0433\u0440\u0443\u0437\u043A\u0430", "\u0417\u043E\u043D\u0430 \u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F"]);
  const qrSecret = loc.qrSecret || `SKLAD-${loc.code || loc.id}`;
  await db.query(
    `INSERT INTO locations (
       id, organization_id, code, name, address, active, is_archived, archived_at,
       contact_phone, notes, assigned_staff_ids, latitude, longitude, radius_meters,
       qr_secret, zones, created_at, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, CURRENT_TIMESTAMP)
     ON CONFLICT (id) DO UPDATE SET
       code = EXCLUDED.code,
       name = EXCLUDED.name,
       address = EXCLUDED.address,
       active = EXCLUDED.active,
       is_archived = EXCLUDED.is_archived,
       archived_at = EXCLUDED.archived_at,
       contact_phone = EXCLUDED.contact_phone,
       notes = EXCLUDED.notes,
       assigned_staff_ids = EXCLUDED.assigned_staff_ids,
       latitude = EXCLUDED.latitude,
       longitude = EXCLUDED.longitude,
       radius_meters = EXCLUDED.radius_meters,
       qr_secret = EXCLUDED.qr_secret,
       zones = EXCLUDED.zones,
       updated_at = CURRENT_TIMESTAMP`,
    [
      loc.id,
      organizationId,
      loc.code,
      loc.name,
      loc.address || "",
      Boolean(loc.active),
      Boolean(loc.isArchived),
      loc.archivedAt || null,
      loc.contactPhone || "",
      loc.notes || "",
      assignedJson,
      loc.latitude ?? null,
      loc.longitude ?? null,
      loc.radiusMeters ?? 300,
      qrSecret,
      zonesJson,
      loc.createdAt || (/* @__PURE__ */ new Date()).toISOString()
    ]
  );
}
locationsRouter.get("/", requireAuth, requireOrganization, async (req, res) => {
  try {
    const locations = await getStoredLocations(req.user.organizationId);
    res.json({ success: true, locations });
  } catch (err) {
    console.error("[Locations] Get error:", err);
    res.json({ success: true, locations: [] });
  }
});
locationsRouter.post("/", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const quota = await checkLocationQuota(orgId);
    if (!quota.allowed) {
      res.status(403).json({
        success: false,
        error: {
          code: "QUOTA_EXCEEDED",
          message: quota.message || "\u0414\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442 \u043B\u0438\u043C\u0438\u0442 \u0442\u0430\u0440\u0438\u0444\u0430 \u043F\u043E \u043A\u043E\u043B\u0438\u0447\u0435\u0441\u0442\u0432\u0443 \u0441\u043A\u043B\u0430\u0434\u043E\u0432/\u041F\u0412\u0417"
        }
      });
      return;
    }
    const currentLocs = await getStoredLocations(orgId);
    const { name, code, address, active = true, assignedStaffIds = [], contactPhone = "", notes = "", latitude, longitude, radiusMeters, qrSecret, zones } = req.body;
    const cleanName = typeof name === "string" ? name.trim().slice(0, 30) : "";
    if (!cleanName) {
      res.status(400).json({ success: false, error: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0441\u043A\u043B\u0430\u0434\u0430." });
      return;
    }
    const duplicateName = currentLocs.find((l) => l.name.trim().toLowerCase() === cleanName.toLowerCase());
    if (duplicateName) {
      res.status(400).json({
        success: false,
        error: `\u0421\u043A\u043B\u0430\u0434 \u0441 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435\u043C \xAB${cleanName}\xBB \u0443\u0436\u0435 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u0435\u0442. \u041D\u0430\u0437\u0432\u0430\u043D\u0438\u044F \u0441\u043A\u043B\u0430\u0434\u043E\u0432 \u0434\u043E\u043B\u0436\u043D\u044B \u0431\u044B\u0442\u044C \u0443\u043D\u0438\u043A\u0430\u043B\u044C\u043D\u044B\u043C\u0438.`
      });
      return;
    }
    const finalCode = (typeof code === "string" && code.trim().length > 0 ? code.trim().slice(0, 18) : `\u0421\u041A-${currentLocs.length + 1}`).toUpperCase();
    const newLoc = {
      id: `sklad-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`,
      organizationId: orgId,
      code: finalCode,
      name: cleanName,
      address: address ? String(address).trim() : "",
      active: Boolean(active),
      isArchived: false,
      assignedStaffIds: Array.isArray(assignedStaffIds) ? assignedStaffIds : [],
      contactPhone: contactPhone ? String(contactPhone).trim() : "",
      notes: notes ? String(notes).trim() : "",
      latitude: latitude !== void 0 && latitude !== null && latitude !== "" ? Number(latitude) : void 0,
      longitude: longitude !== void 0 && longitude !== null && longitude !== "" ? Number(longitude) : void 0,
      radiusMeters: radiusMeters ? Number(radiusMeters) : 300,
      qrSecret: qrSecret || `SKLAD-${finalCode}-${orgId.slice(-4)}`,
      zones: Array.isArray(zones) ? zones : ["\u041F\u0440\u0438\u0451\u043C\u043A\u0430", "\u0421\u0431\u043E\u0440\u043A\u0430", "\u0423\u043F\u0430\u043A\u043E\u0432\u043A\u0430", "\u041E\u0442\u0433\u0440\u0443\u0437\u043A\u0430", "\u0417\u043E\u043D\u0430 \u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F"],
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    await saveSingleLocationToDb(newLoc, orgId);
    const updatedList = await getStoredLocations(orgId);
    await logAudit(req, req.user.id, "CREATE_LOCATION", "location", newLoc.id, {
      code: newLoc.code,
      name: newLoc.name
    });
    res.json({ success: true, location: newLoc, locations: updatedList });
  } catch (err) {
    console.error("[Locations] Create error:", err);
    res.status(500).json({ success: false, error: { message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u0441\u043A\u043B\u0430\u0434\u0430" } });
  }
});
locationsRouter.put("/:id", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const locId = req.params.id;
    const currentLocs = await getStoredLocations(orgId);
    const locIdDecoded = decodeURIComponent(locId);
    const idx = currentLocs.findIndex(
      (l) => l.id === locId || l.id === locIdDecoded || l.code === locId || l.code === locIdDecoded || l.code.toUpperCase() === locId.toUpperCase() || l.code.toUpperCase() === locIdDecoded.toUpperCase() || l.id.toLowerCase() === locId.toLowerCase()
    );
    if (idx === -1) {
      res.status(404).json({ success: false, error: "\u0421\u043A\u043B\u0430\u0434 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
      return;
    }
    const target = currentLocs[idx];
    const body = req.body;
    if (target.isArchived && body.isArchived === false) {
      const quota = await checkLocationQuota(orgId);
      if (!quota.allowed) {
        res.status(403).json({
          success: false,
          error: {
            code: "QUOTA_EXCEEDED",
            message: quota.message || "\u0414\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442 \u043B\u0438\u043C\u0438\u0442 \u0442\u0430\u0440\u0438\u0444\u0430 \u043F\u043E \u043A\u043E\u043B\u0438\u0447\u0435\u0441\u0442\u0432\u0443 \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0441\u043A\u043B\u0430\u0434\u043E\u0432/\u041F\u0412\u0417"
          }
        });
        return;
      }
    }
    if (body.name !== void 0) {
      const cleanName = String(body.name).trim().slice(0, 30);
      if (!cleanName) {
        res.status(400).json({ success: false, error: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0441\u043A\u043B\u0430\u0434\u0430." });
        return;
      }
      const duplicateName = currentLocs.find((l, i) => i !== idx && l.name.trim().toLowerCase() === cleanName.toLowerCase());
      if (duplicateName) {
        res.status(400).json({ success: false, error: `\u0421\u043A\u043B\u0430\u0434 \u0441 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435\u043C \xAB${cleanName}\xBB \u0443\u0436\u0435 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u0435\u0442. \u041D\u0430\u0437\u0432\u0430\u043D\u0438\u044F \u0441\u043A\u043B\u0430\u0434\u043E\u0432 \u0434\u043E\u043B\u0436\u043D\u044B \u0431\u044B\u0442\u044C \u0443\u043D\u0438\u043A\u0430\u043B\u044C\u043D\u044B\u043C\u0438.` });
        return;
      }
      target.name = cleanName;
    }
    if (body.code !== void 0) {
      const cleanCode = String(body.code).trim().slice(0, 18).toUpperCase();
      if (cleanCode) {
        target.code = cleanCode;
      }
    }
    if (body.address !== void 0) target.address = String(body.address).trim();
    if (body.active !== void 0) target.active = Boolean(body.active);
    if (body.isArchived !== void 0) {
      target.isArchived = Boolean(body.isArchived);
      if (body.isArchived) {
        target.archivedAt = body.archivedAt || (/* @__PURE__ */ new Date()).toISOString();
        target.active = false;
      } else {
        target.archivedAt = void 0;
        target.active = true;
      }
    }
    if (Array.isArray(body.assignedStaffIds)) target.assignedStaffIds = body.assignedStaffIds;
    if (body.contactPhone !== void 0) target.contactPhone = String(body.contactPhone).trim();
    if (body.notes !== void 0) target.notes = String(body.notes).trim();
    if (body.latitude !== void 0) target.latitude = body.latitude !== null && body.latitude !== "" ? Number(body.latitude) : void 0;
    if (body.longitude !== void 0) target.longitude = body.longitude !== null && body.longitude !== "" ? Number(body.longitude) : void 0;
    if (body.radiusMeters !== void 0) target.radiusMeters = Number(body.radiusMeters);
    if (body.qrSecret !== void 0) target.qrSecret = String(body.qrSecret).trim();
    if (Array.isArray(body.zones)) target.zones = body.zones;
    await saveSingleLocationToDb(target, orgId);
    const updatedList = await getStoredLocations(orgId);
    await logAudit(req, req.user.id, target.isArchived ? "ARCHIVE_LOCATION" : "UPDATE_LOCATION", "location", target.id, {
      code: target.code,
      name: target.name,
      isArchived: target.isArchived
    });
    res.json({ success: true, locations: updatedList });
  } catch (err) {
    console.error("[Locations] Update error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u0441\u043A\u043B\u0430\u0434\u0430" });
  }
});
locationsRouter.delete("/:id", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const locId = req.params.id;
    const currentLocs = await getStoredLocations(orgId);
    const locIdDecoded = decodeURIComponent(locId);
    const targetLoc = currentLocs.find(
      (l) => l.id === locId || l.id === locIdDecoded || l.code === locId || l.code === locIdDecoded || l.code.toUpperCase() === locId.toUpperCase() || l.code.toUpperCase() === locIdDecoded.toUpperCase() || l.id.toLowerCase() === locId.toLowerCase()
    );
    if (!targetLoc) {
      res.status(404).json({ success: false, error: "\u0421\u043A\u043B\u0430\u0434 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
      return;
    }
    await db.query("DELETE FROM locations WHERE organization_id = $1 AND id = $2", [orgId, targetLoc.id]);
    const updatedList = await getStoredLocations(orgId);
    await logAudit(req, req.user.id, "DELETE_LOCATION", "location", targetLoc.id, {
      code: targetLoc.code,
      name: targetLoc.name
    });
    res.json({ success: true, locations: updatedList });
  } catch (err) {
    console.error("[Locations] Delete error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u0441\u043A\u043B\u0430\u0434\u0430" });
  }
});

// server/routes/bot.ts
import { Router as Router13 } from "express";

// server/services/scheduler.ts
import { v4 as uuidv414 } from "uuid";
var SchedulerService = class {
  constructor() {
    this.timer = null;
    this.cleanupTimer = null;
    this.isRunning = false;
    this.startTime = Date.now();
    this.lastHeartbeat = (/* @__PURE__ */ new Date()).toISOString();
    this.executedJobs = /* @__PURE__ */ new Set();
    this.lastTrialCheckAt = 0;
    this.jobs = {
      "20:00": { name: "\u041D\u0430\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u0435 \u043E Check-in", time: "20:00", status: "idle" },
      "20:50": { name: "\u041D\u0430\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u0435 \u043E \u0432\u0432\u043E\u0434\u0435 \u0432\u044B\u0440\u0443\u0447\u043A\u0438", time: "20:50", status: "idle" },
      "21:10": { name: "\u0421\u0440\u043E\u0447\u043D\u043E\u0435 \u043F\u0440\u0435\u0434\u0443\u043F\u0440\u0435\u0436\u0434\u0435\u043D\u0438\u0435 (\u0432\u044B\u0440\u0443\u0447\u043A\u0430)", time: "21:10", status: "idle" },
      "21:15": { name: "\u0415\u0436\u0435\u0434\u043D\u0435\u0432\u043D\u044B\u0439 \u0441\u0432\u043E\u0434\u043D\u044B\u0439 \u043E\u0442\u0447\u0435\u0442 \u0432 Telegram", time: "21:15", status: "idle" }
    };
  }
  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.startTime = Date.now();
    this.lastHeartbeat = (/* @__PURE__ */ new Date()).toISOString();
    console.log("[Scheduler] Authoritative Node.js scheduler started (Timezone: Europe/Moscow).");
    this.timer = setInterval(() => {
      this.lastHeartbeat = (/* @__PURE__ */ new Date()).toISOString();
      this.tick();
    }, 30 * 1e3);
    this.cleanupTimer = setInterval(() => {
      this.cleanupExpiredSessions();
    }, 60 * 60 * 1e3);
    this.cleanupExpiredSessions();
    runTrialLifecycleChecks().catch(() => {
    });
  }
  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.isRunning = false;
    console.log("[Scheduler] Node.js scheduler stopped.");
  }
  async restart(initiatedBy = "\u0420\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C", organizationId) {
    this.stop();
    this.start();
    await this.recordBotLog(
      "restart",
      initiatedBy,
      "success",
      `\u041F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0449\u0438\u043A \u0438 Telegram-\u0441\u0435\u0440\u0432\u0438\u0441 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0443\u0449\u0435\u043D\u044B \u0443\u0441\u043F\u0435\u0448\u043D\u043E (pid=${process.pid}).`,
      organizationId
    );
  }
  getStatus() {
    return {
      scheduler: {
        running: this.isRunning,
        pid: process.pid,
        uptimeSeconds: Math.floor((Date.now() - this.startTime) / 1e3),
        timezone: "Europe/Moscow",
        lastHeartbeat: this.lastHeartbeat,
        jobs: Object.values(this.jobs)
      },
      telegram: {
        configured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
        managerId: telegramService.getManagerChatId()
      }
    };
  }
  async cleanupExpiredSessions() {
    try {
      await db.query("DELETE FROM sessions WHERE expires_at < CURRENT_TIMESTAMP");
      const now = /* @__PURE__ */ new Date();
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Moscow",
        year: "numeric",
        month: "numeric"
      }).formatToParts(now);
      const year = parseInt(parts.find((p) => p.type === "year")?.value || `${now.getFullYear()}`, 10);
      const month = parseInt(parts.find((p) => p.type === "month")?.value || `${now.getMonth() + 1}`, 10);
      let targetYear = year;
      let targetMonth = month - 3;
      if (targetMonth < 1) {
        targetMonth += 12;
        targetYear -= 1;
      }
      const cutoffDate = `${targetYear}-${String(targetMonth).padStart(2, "0")}-01`;
      await db.query("DELETE FROM shift_swaps WHERE date < $1", [cutoffDate]);
      db.checkpointSqlite("PASSIVE");
    } catch (err) {
      console.warn("[Scheduler] Periodic retention cleanup warning:", err);
    }
  }
  async recordBotLog(action, initiatedBy, status, details, organizationId) {
    try {
      const id = `rst-${uuidv414()}`;
      await db.query(
        "INSERT INTO bot_logs (id, organization_id, action, initiated_by, status, details) VALUES ($1, $2, $3, $4, $5, $6)",
        [id, organizationId || null, action, initiatedBy, status, details]
      );
    } catch (err) {
      console.error("[Scheduler] Failed to write bot log:", err);
    }
  }
  getMoscowTime() {
    const now = /* @__PURE__ */ new Date();
    const formatter = new Intl.DateTimeFormat("ru-RU", {
      timeZone: "Europe/Moscow",
      hour: "2-digit",
      minute: "2-digit",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour12: false
    });
    const parts = formatter.formatToParts(now);
    const hour = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10);
    const minute = parseInt(parts.find((p) => p.type === "minute")?.value || "0", 10);
    const day = parts.find((p) => p.type === "day")?.value || "01";
    const month = parts.find((p) => p.type === "month")?.value || "01";
    const year = parts.find((p) => p.type === "year")?.value || "2026";
    return {
      timeStr: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      dateStr: `${year}-${month}-${day}`,
      hour,
      minute
    };
  }
  async tick() {
    const { timeStr, dateStr } = this.getMoscowTime();
    if (Date.now() - this.lastTrialCheckAt >= 5 * 60 * 1e3) {
      this.lastTrialCheckAt = Date.now();
      await runTrialLifecycleChecks();
    }
    if (timeStr === "20:00") {
      const key = `checkin-reminder-${dateStr}`;
      if (!this.executedJobs.has(key)) {
        this.executedJobs.add(key);
        await this.runCheckInReminder(dateStr);
      }
    } else if (timeStr === "20:50") {
      const key = `sales-reminder-normal-${dateStr}`;
      if (!this.executedJobs.has(key)) {
        this.executedJobs.add(key);
        await this.runSalesReminder(dateStr, false);
      }
    } else if (timeStr === "21:10") {
      const key = `sales-reminder-urgent-${dateStr}`;
      if (!this.executedJobs.has(key)) {
        this.executedJobs.add(key);
        await this.runSalesReminder(dateStr, true);
      }
    } else if (timeStr === "21:15") {
      const key = `daily-report-${dateStr}`;
      if (!this.executedJobs.has(key)) {
        this.executedJobs.add(key);
        await this.runDailyReport(dateStr);
      }
    }
    await this.processCustomScheduledNotifications(timeStr, dateStr);
  }
  async getActiveOrgIds() {
    const res = await db.query(
      "SELECT organization_id FROM subscriptions WHERE status IN ('trial', 'active')"
    );
    return res.rows.map((r) => r.organization_id);
  }
  async runCheckInReminder(dateStr) {
    try {
      this.jobs["20:00"].status = "running";
      const orgIds = await this.getActiveOrgIds();
      for (const orgId of orgIds) {
        const staffRes = await db.query(
          "SELECT id FROM users WHERE active_organization_id = $1 AND role = 'employee' AND status = 'active'",
          [orgId]
        );
        const checkinsRes = await db.query(
          "SELECT user_id FROM checkins WHERE organization_id = $1 AND date = $2",
          [orgId, dateStr]
        );
        const checkedIds = new Set(checkinsRes.rows.map((c) => c.user_id));
        const missingStaff = staffRes.rows.filter((s) => !checkedIds.has(s.id));
        for (const emp of missingStaff) {
          await db.query(
            `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
             VALUES ($1, $2, $3, $4, $5, 'system', 'scheduler')`,
            [
              `notif-${uuidv414()}`,
              orgId,
              emp.id,
              "\u041D\u0430\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u0435 \u043E \u0441\u043C\u0435\u043D\u0435",
              "\u041F\u043E\u0436\u0430\u043B\u0443\u0439\u0441\u0442\u0430, \u043D\u0435 \u0437\u0430\u0431\u0443\u0434\u044C\u0442\u0435 \u043E\u0442\u043C\u0435\u0442\u0438\u0442\u044C\u0441\u044F (Check-in) \u0432 \u0441\u0438\u0441\u0442\u0435\u043C\u0435."
            ]
          );
        }
      }
      this.jobs["20:00"].lastRun = (/* @__PURE__ */ new Date()).toISOString();
      this.jobs["20:00"].status = "completed";
    } catch (err) {
      console.error("[Scheduler] Error in 20:00 job:", err);
      this.jobs["20:00"].status = "error";
    }
  }
  async runSalesReminder(dateStr, isUrgent) {
    const jobKey = isUrgent ? "21:10" : "20:50";
    try {
      this.jobs[jobKey].status = "running";
      const orgIds = await this.getActiveOrgIds();
      for (const orgId of orgIds) {
        const pendingRes = await db.query(
          `SELECT c.user_id
           FROM checkins c
           JOIN users u ON u.id = c.user_id
           LEFT JOIN sales s ON s.checkin_id = c.id
           WHERE c.organization_id = $1 AND c.date = $2 AND s.id IS NULL AND u.status = 'active'`,
          [orgId, dateStr]
        );
        for (const row of pendingRes.rows) {
          const title = isUrgent ? "\u26A0\uFE0F \u0421\u0420\u041E\u0427\u041D\u041E: \u0412\u043D\u0435\u0441\u0438\u0442\u0435 \u0432\u044B\u0440\u0443\u0447\u043A\u0443!" : "\u{1F4CA} \u041D\u0430\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u0435 \u043E \u0432\u044B\u0440\u0443\u0447\u043A\u0435";
          const text = isUrgent ? "\u0414\u043E 21:15 \u043D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E \u0437\u0430\u043A\u0440\u044B\u0442\u044C \u0441\u043C\u0435\u043D\u0443 \u0438 \u0432\u043D\u0435\u0441\u0442\u0438 \u0434\u0430\u043D\u043D\u044B\u0435 \u043F\u043E \u043A\u0430\u0441\u0441\u0435!" : "\u0421\u043C\u0435\u043D\u0430 \u043F\u043E\u0434\u0445\u043E\u0434\u0438\u0442 \u043A \u043A\u043E\u043D\u0446\u0443. \u041F\u043E\u0436\u0430\u043B\u0443\u0439\u0441\u0442\u0430, \u0432\u043D\u0435\u0441\u0438\u0442\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u043F\u043E \u0441\u043C\u0435\u043D\u0435.";
          await db.query(
            `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
             VALUES ($1, $2, $3, $4, $5, 'system', 'scheduler')`,
            [`notif-${uuidv414()}`, orgId, row.user_id, title, text]
          );
        }
      }
      this.jobs[jobKey].lastRun = (/* @__PURE__ */ new Date()).toISOString();
      this.jobs[jobKey].status = "completed";
    } catch (err) {
      console.error(`[Scheduler] Error in ${jobKey} job:`, err);
      this.jobs[jobKey].status = "error";
    }
  }
  async runDailyReport(dateStr) {
    try {
      this.jobs["21:15"].status = "running";
      const orgIds = await this.getActiveOrgIds();
      for (const orgId of orgIds) {
        if (!await telegramService.isConfiguredForOrg(orgId)) continue;
        const res = await telegramService.sendDailySalesReportForOrg(orgId, dateStr);
        await this.recordBotLog(
          "daily_report",
          "\u041F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0449\u0438\u043A",
          res.success ? "success" : "error",
          res.success ? `\u0415\u0436\u0435\u0434\u043D\u0435\u0432\u043D\u044B\u0439 \u043E\u0442\u0447\u0435\u0442 \u0437\u0430 ${dateStr} \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D.` : `\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u0447\u0435\u0442\u0430: ${res.error}`,
          orgId
        );
      }
      this.jobs["21:15"].status = "completed";
      this.jobs["21:15"].lastRun = (/* @__PURE__ */ new Date()).toISOString();
    } catch (err) {
      console.error("[Scheduler] Error in 21:15 daily report job:", err);
      this.jobs["21:15"].status = "error";
    }
  }
  async processCustomScheduledNotifications(timeStr, dateStr) {
    try {
      const rules = await db.query(
        `SELECT id, organization_id, title, text, schedule_type, time_of_day, target_role
         FROM scheduled_notifications
         WHERE time_of_day = $1 AND is_active = TRUE AND organization_id IS NOT NULL`,
        [timeStr]
      );
      for (const rule of rules.rows) {
        if (!rule.organization_id) continue;
        const idempotencyKey = `custom-notif-${rule.id}-${dateStr}`;
        if (this.executedJobs.has(idempotencyKey)) continue;
        this.executedJobs.add(idempotencyKey);
        let usersQuery = "SELECT id FROM users WHERE active_organization_id = $1 AND role = 'employee' AND status = 'active'";
        if (rule.target_role === "standard") {
          usersQuery += " AND is_part_time = FALSE";
        } else if (rule.target_role === "part_time") {
          usersQuery += " AND is_part_time = TRUE";
        }
        const employees = await db.query(usersQuery, [rule.organization_id]);
        for (const emp of employees.rows) {
          await db.query(
            `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
             VALUES ($1, $2, $3, $4, $5, 'system', 'scheduler')`,
            [`notif-${uuidv414()}`, rule.organization_id, emp.id, rule.title, rule.text]
          );
        }
        const targetLabel = rule.target_role === "all" ? "\u0412\u0441\u0435 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0438" : rule.target_role === "standard" ? "\u0428\u0442\u0430\u0442\u043D\u044B\u0439 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B" : "\u041F\u043E\u0434\u0440\u0430\u0431\u043E\u0442\u0447\u0438\u043A\u0438";
        const telegramMessage = `*${rule.title}*

${rule.text}

\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
\u041F\u043E\u043B\u0443\u0447\u0430\u0442\u0435\u043B\u0438: ${targetLabel}
\u0412\u0440\u0435\u043C\u044F: ${rule.time_of_day} \u041C\u0421\u041A`;
        const broadcastRes = await telegramService.sendBroadcastToStaffForOrg(
          rule.organization_id,
          telegramMessage,
          rule.target_role
        );
        await this.recordBotLog(
          "scheduled_broadcast",
          "\u041F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0449\u0438\u043A",
          broadcastRes.success ? "success" : "error",
          `\u0420\u0430\u0441\u0441\u044B\u043B\u043A\u0430 "${rule.title}" (${targetLabel}, \u0434\u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u043E: ${broadcastRes.deliveredCount} \u0441\u043E\u0442\u0440\u0443\u0434\u043D.).`,
          rule.organization_id
        );
      }
    } catch (err) {
      console.error("[Scheduler] Error processing custom scheduled notifications:", err);
    }
  }
};
var schedulerService = new SchedulerService();

// server/routes/bot.ts
var botRouter = Router13();
botRouter.get("/status", requireAuth, async (req, res) => {
  const status = schedulerService.getStatus();
  const orgId = req.user?.organizationId;
  const tgConfigured = orgId ? await telegramService.isConfiguredForOrg(orgId) : false;
  res.json({
    success: true,
    status: {
      ...status,
      telegramConfigured: tgConfigured
    }
  });
});
botRouter.get("/logs", requireAuth, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const result = await db.query(
      "SELECT id, action, initiated_by, status, details, created_at FROM bot_logs WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 50",
      [orgId]
    );
    const logs = result.rows.map((r) => ({
      id: r.id,
      timestamp: r.created_at,
      initiatedBy: r.initiated_by,
      status: r.status,
      outputLogs: [
        `[${new Date(r.created_at).toLocaleTimeString("ru-RU", { timeZone: "Europe/Moscow" })}] \u0414\u0435\u0439\u0441\u0442\u0432\u0438\u0435: ${r.action}`,
        `[${new Date(r.created_at).toLocaleTimeString("ru-RU", { timeZone: "Europe/Moscow" })}] \u0418\u043D\u0438\u0446\u0438\u0430\u0442\u043E\u0440: ${r.initiated_by}`,
        `[${new Date(r.created_at).toLocaleTimeString("ru-RU", { timeZone: "Europe/Moscow" })}] \u0421\u0442\u0430\u0442\u0443\u0441: ${r.status}`,
        r.details ? `[${new Date(r.created_at).toLocaleTimeString("ru-RU", { timeZone: "Europe/Moscow" })}] ${r.details}` : ""
      ].filter(Boolean)
    }));
    res.json({ success: true, logs });
  } catch (err) {
    console.error("[Bot] Get logs error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u043B\u043E\u0433\u043E\u0432" } });
  }
});
botRouter.post("/restart", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const initiatedBy = req.user?.name || "\u0420\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C";
    await schedulerService.restart(initiatedBy, req.user.organizationId);
    await logAudit(req, req.user.id, "RESTART_BOT", "bot", null);
    res.json({
      success: true,
      message: "\u0421\u0435\u0440\u0432\u0438\u0441 Telegram \u0438 \u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0449\u0438\u043A \u0443\u0441\u043F\u0435\u0448\u043D\u043E \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0443\u0449\u0435\u043D\u044B",
      status: schedulerService.getStatus()
    });
  } catch (err) {
    console.error("[Bot] Restart error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0443\u0441\u043A\u0430 \u0431\u043E\u0442\u0430" } });
  }
});

// server/routes/telegram.ts
import { Router as Router14 } from "express";
import { z as z10 } from "zod";
var telegramRouter = Router14();
var sendSchema = z10.object({
  message: z10.string().min(1, "\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u043F\u0443\u0441\u0442\u044B\u043C"),
  chatId: z10.string().optional()
});
telegramRouter.post("/send", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const parse = sendSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parse.error.issues?.[0]?.message || "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435" }
      });
      return;
    }
    const { message, chatId } = parse.data;
    const isManager = req.user.role === "manager";
    const settings = await telegramService.getSettingsForOrg(orgId);
    if (isManager && chatId && settings.managerChatId && chatId !== settings.managerChatId) {
      res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN_CHAT_ID",
          message: "\u041E\u0442\u043F\u0440\u0430\u0432\u043A\u0430 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0439 \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0430 \u0442\u043E\u043B\u044C\u043A\u043E \u0432 \u0430\u0432\u0442\u043E\u0440\u0438\u0437\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u0447\u0430\u0442 \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044F"
        }
      });
      return;
    }
    const result = await telegramService.sendMessageForOrg(orgId, message);
    if (!result.success) {
      res.status(502).json({
        success: false,
        error: { code: "TELEGRAM_ERROR", message: result.error || "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438 \u0432 Telegram" }
      });
      return;
    }
    res.json({
      success: true,
      simulated: result.simulated,
      message: result.simulated ? "\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u0430\u043D\u043E (\u0442\u043E\u043A\u0435\u043D Telegram \u043D\u0435 \u0437\u0430\u0434\u0430\u043D, \u0432\u044B\u0432\u043E\u0434 \u043D\u0430\u043F\u0440\u0430\u0432\u043B\u0435\u043D \u0432 \u0436\u0443\u0440\u043D\u0430\u043B)" : "\u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u0443\u0441\u043F\u0435\u0448\u043D\u043E \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u043E \u0432 Telegram"
    });
  } catch (err) {
    console.error("[Telegram] Send error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u0412\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u044F\u044F \u043E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438" } });
  }
});
telegramRouter.post("/notify", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { message } = req.body || {};
    if (!message || typeof message !== "string") {
      res.status(400).json({ success: false, error: { message: "\u0422\u0435\u043A\u0441\u0442 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u0435\u043D" } });
      return;
    }
    const result = await telegramService.sendMessageForOrg(orgId, message);
    res.json({
      success: result.success,
      simulated: result.simulated,
      message: result.simulated ? "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u0430\u043D\u043E (\u0442\u043E\u043A\u0435\u043D Telegram \u043D\u0435 \u0437\u0430\u0434\u0430\u043D)" : "\u0423\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435 \u0443\u0441\u043F\u0435\u0448\u043D\u043E \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u043E \u0432 Telegram"
    });
  } catch (err) {
    console.error("[Telegram] Notify error:", err);
    res.status(500).json({ success: false, error: { message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0434\u043E\u0441\u0442\u0430\u0432\u043A\u0438 \u0443\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u044F" } });
  }
});
telegramRouter.get("/settings", requireManager, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const settings = await telegramService.getSettingsForOrg(orgId);
    const isConfigured = Boolean(settings.botToken && settings.managerChatId);
    res.json({
      success: true,
      settings: {
        isConfigured,
        botToken: settings.botToken,
        managerChatId: settings.managerChatId,
        botUsername: settings.botUsername,
        updatedAt: settings.updatedAt
      }
    });
  } catch (err) {
    console.error("[Telegram] Settings error:", err);
    res.status(500).json({ success: false, error: { message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043A Telegram" } });
  }
});
telegramRouter.post("/settings", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { botToken, managerChatId } = req.body || {};
    const trimmedToken = (botToken || "").trim();
    const trimmedChat = (managerChatId || "").trim();
    if (!trimmedToken || !trimmedChat) {
      res.status(400).json({ success: false, error: { message: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0442\u043E\u043A\u0435\u043D \u0431\u043E\u0442\u0430 \u0438 ID \u0447\u0430\u0442\u0430 \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044F" } });
      return;
    }
    let botUsername = "";
    try {
      const checkRes = await fetch(`https://api.telegram.org/bot${trimmedToken}/getMe`);
      const checkData = await checkRes.json();
      if (!checkData.ok) {
        res.status(400).json({ success: false, error: { message: "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0442\u043E\u043A\u0435\u043D \u0431\u043E\u0442\u0430. Telegram \u043E\u0442\u043A\u043B\u043E\u043D\u0438\u043B \u0430\u0432\u0442\u043E\u0440\u0438\u0437\u0430\u0446\u0438\u044E." } });
        return;
      }
      botUsername = checkData.result?.username || "";
    } catch (e) {
      res.status(400).json({ success: false, error: { message: "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u0442\u043E\u043A\u0435\u043D \u0432 Telegram API: " + e.message } });
      return;
    }
    const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    await telegramService.setSettingsForOrg(orgId, {
      botToken: trimmedToken,
      managerChatId: trimmedChat,
      botUsername,
      updatedAt
    });
    await logAudit(req, req.user.id, "UPDATE_TELEGRAM_SETTINGS", "system", null, { managerChatId: trimmedChat, botUsername });
    res.json({
      success: true,
      settings: {
        isConfigured: true,
        botToken: trimmedToken,
        managerChatId: trimmedChat,
        botUsername,
        updatedAt
      }
    });
  } catch (err) {
    console.error("[Telegram] Save settings error:", err);
    res.status(500).json({ success: false, error: { message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043A" } });
  }
});
telegramRouter.delete("/settings", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    await telegramService.clearSettingsForOrg(orgId);
    await logAudit(req, req.user.id, "DISCONNECT_TELEGRAM", "system", null, {});
    res.json({ success: true });
  } catch (err) {
    console.error("[Telegram] Delete settings error:", err);
    res.status(500).json({ success: false, error: { message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u044F Telegram" } });
  }
});
telegramRouter.post("/test", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { botToken, managerChatId } = req.body || {};
    const settings = await telegramService.getSettingsForOrg(orgId);
    const token = (botToken || settings.botToken || "").trim();
    const chatId = (managerChatId || settings.managerChatId || "").trim();
    if (!token || !chatId) {
      res.status(400).json({ success: false, error: { message: "\u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u0437\u0430\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u0442\u043E\u043A\u0435\u043D \u0431\u043E\u0442\u0430 \u0438 ID \u0447\u0430\u0442\u0430 \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044F" } });
      return;
    }
    const nowStr = new Intl.DateTimeFormat("ru-RU", {
      timeZone: "Europe/Moscow",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(/* @__PURE__ */ new Date());
    const testMsg = `\u{1F4CB} *\u0422\u0435\u0441\u0442\u043E\u0432\u043E\u0435 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u0438\u0437 \u043F\u0430\u043D\u0435\u043B\u0438 \u0443\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u044F SKLADIN*

\u0418\u043D\u0442\u0435\u0433\u0440\u0430\u0446\u0438\u044F \u0441 Telegram \u0443\u0441\u043F\u0435\u0448\u043D\u043E \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0430!
\u23F0 \u0412\u0440\u0435\u043C\u044F \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438: *${nowStr}* (\u041C\u0421\u041A)

\u0421\u044E\u0434\u0430 \u0431\u0443\u0434\u0443\u0442 \u043F\u0440\u0438\u0445\u043E\u0434\u0438\u0442\u044C \u0443\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u044F \u043E \u0432\u044B\u0445\u043E\u0434\u0430\u0445 \u043D\u0430 \u0441\u043C\u0435\u043D\u0443, \u044F\u0432\u043A\u0430\u0445 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432, \u0437\u0430\u044F\u0432\u043A\u0430\u0445 \u0438 \u0431\u0438\u0440\u0436\u0435 \u0441\u043C\u0435\u043D.`;
    const resSend = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: testMsg,
        parse_mode: "Markdown"
      })
    });
    const dataSend = await resSend.json();
    if (dataSend && dataSend.ok) {
      res.json({ success: true, message: "\u0422\u0435\u0441\u0442\u043E\u0432\u043E\u0435 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u0443\u0441\u043F\u0435\u0448\u043D\u043E \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u043E \u0432 Telegram!" });
    } else {
      res.status(400).json({
        success: false,
        error: {
          message: dataSend?.description || "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438. \u0423\u0431\u0435\u0434\u0438\u0442\u0435\u0441\u044C, \u0447\u0442\u043E \u0432\u044B \u043D\u0430\u0436\u0430\u043B\u0438 START \u0432 \u0434\u0438\u0430\u043B\u043E\u0433\u0435 \u0441 \u0431\u043E\u0442\u043E\u043C \u0438 \u0443\u043A\u0430\u0437\u0430\u043B\u0438 \u0432\u0435\u0440\u043D\u044B\u0439 Chat ID."
        }
      });
    }
  } catch (err) {
    console.error("[Telegram] Test error:", err);
    res.status(500).json({ success: false, error: { message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u0435\u0442\u0438 \u043F\u0440\u0438 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0435 \u0442\u0435\u0441\u0442\u043E\u0432\u043E\u0433\u043E \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F" } });
  }
});
telegramRouter.get("/templates", requireManager, requireOrganization, async (req, res) => {
  try {
    const templates = await telegramService.getTemplatesForOrg(req.user.organizationId);
    res.json({ success: true, templates });
  } catch (err) {
    console.error("[Telegram] Get templates error:", err);
    res.status(500).json({ success: false, error: { message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0448\u0430\u0431\u043B\u043E\u043D\u043E\u0432 Telegram" } });
  }
});
telegramRouter.post("/templates", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { templates } = req.body || {};
    if (!templates || typeof templates !== "object") {
      res.status(400).json({ success: false, error: { message: "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0444\u043E\u0440\u043C\u0430\u0442 \u0434\u0430\u043D\u043D\u044B\u0445 \u0448\u0430\u0431\u043B\u043E\u043D\u043E\u0432" } });
      return;
    }
    await telegramService.setTemplatesForOrg(orgId, templates);
    await logAudit(req, req.user.id, "UPDATE_TELEGRAM_TEMPLATES", "system", null, { templateKeys: Object.keys(templates) });
    res.json({ success: true, templates: await telegramService.getTemplatesForOrg(orgId) });
  } catch (err) {
    console.error("[Telegram] Save templates error:", err);
    res.status(500).json({ success: false, error: { message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u0448\u0430\u0431\u043B\u043E\u043D\u043E\u0432" } });
  }
});

// server/routes/audit.ts
import { Router as Router15 } from "express";
var auditRouter = Router15();
auditRouter.get("/", requireManager, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const result = await db.query(
      `SELECT a.id, a.user_id, u.name as user_name, a.action, a.entity, a.entity_id, a.ip, a.details, a.created_at
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       WHERE a.organization_id = $1
       ORDER BY a.created_at DESC LIMIT 100`,
      [orgId]
    );
    const logs = result.rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      userName: r.user_name || "\u0421\u0438\u0441\u0442\u0435\u043C\u0430",
      action: r.action,
      entity: r.entity,
      entityId: r.entity_id,
      ip: r.ip,
      details: r.details ? JSON.parse(r.details) : null,
      timestamp: r.created_at
    }));
    res.json({ success: true, logs });
  } catch (err) {
    console.error("[Audit] Get logs error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0436\u0443\u0440\u043D\u0430\u043B\u0430 \u0430\u0443\u0434\u0438\u0442\u0430" } });
  }
});

// server/routes/health.ts
import { Router as Router16 } from "express";
var healthRouter = Router16();
healthRouter.get("/", async (_req, res) => {
  let dbStatus = "ok";
  try {
    await db.query("SELECT 1");
  } catch (err) {
    dbStatus = "error";
  }
  const schedulerStatus = schedulerService.getStatus();
  const telegramStatus = process.env.TELEGRAM_BOT_TOKEN ? "configured" : "not_configured";
  const isHealthy = dbStatus === "ok";
  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? "ok" : "degraded",
    database: {
      status: dbStatus,
      engine: db.isUsingPostgres() ? "postgresql" : "sqlite3_relational"
    },
    telegram: {
      status: telegramStatus,
      managerId: process.env.MANAGER_TELEGRAM_ID ? "configured" : "default"
    },
    scheduler: {
      running: schedulerStatus.scheduler.running,
      pid: schedulerStatus.scheduler.pid,
      uptimeSeconds: schedulerStatus.scheduler.uptimeSeconds
    },
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
});
healthRouter.get("/db", async (_req, res) => {
  try {
    await db.query("SELECT 1");
    res.json({ status: "ok", engine: db.isUsingPostgres() ? "postgresql" : "sqlite3_relational" });
  } catch (err) {
    res.status(503).json({ status: "error", error: err.message });
  }
});
healthRouter.get("/telegram", (_req, res) => {
  res.json({
    configured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    managerId: process.env.MANAGER_TELEGRAM_ID || "320314713"
  });
});

// server/routes/swaps.ts
import { Router as Router17 } from "express";
import { v4 as uuidv415 } from "uuid";
var swapsRouter = Router17();
function formatDateDDMMYYYY(dateStr) {
  if (!dateStr) return "";
  const clean = dateStr.slice(0, 10);
  const parts = clean.split("-");
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateStr;
}
function getThreeMonthsCutoffDate() {
  const now = /* @__PURE__ */ new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "numeric",
    day: "numeric"
  }).formatToParts(now);
  const year = parseInt(parts.find((p) => p.type === "year")?.value || `${now.getFullYear()}`, 10);
  const month = parseInt(parts.find((p) => p.type === "month")?.value || `${now.getMonth() + 1}`, 10);
  let targetYear = year;
  let targetMonth = month - 3;
  if (targetMonth < 1) {
    targetMonth += 12;
    targetYear -= 1;
  }
  const padMonth = String(targetMonth).padStart(2, "0");
  return `${targetYear}-${padMonth}-01`;
}
function mapRowToSwap(row) {
  return {
    id: row.id,
    date: row.date,
    shiftType: row.shift_type || "day12",
    location: row.location,
    requesterId: row.requester_id,
    requesterName: row.requester_name,
    candidateId: row.candidate_id || void 0,
    candidateName: row.candidate_name || void 0,
    reason: row.reason || "",
    status: row.status || "open",
    resolvedAt: row.resolved_at ? new Date(row.resolved_at).toISOString() : void 0,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : (/* @__PURE__ */ new Date()).toISOString()
  };
}
async function getStoredSwaps(organizationId) {
  const cutoffDate = getThreeMonthsCutoffDate();
  try {
    try {
      await db.query("DELETE FROM shift_swaps WHERE organization_id = $1 AND date < $2", [organizationId, cutoffDate]);
    } catch (pruneErr) {
      console.warn("[Swaps Retention] Prune warning:", pruneErr);
    }
    const res = await db.query(
      `SELECT id, date, shift_type, location, requester_id, requester_name, 
              candidate_id, candidate_name, reason, status, resolved_at, created_at
       FROM shift_swaps
       WHERE organization_id = $1 AND date >= $2
       ORDER BY date DESC, created_at DESC`,
      [organizationId, cutoffDate]
    );
    const swaps = res.rows.map(mapRowToSwap);
    try {
      await setOrgSetting(organizationId, "shift_swaps", swaps);
    } catch {
    }
    return swaps;
  } catch (e) {
    console.error("[Swaps] Read error from database:", e);
    return [];
  }
}
async function saveSingleSwap(swap, organizationId) {
  try {
    await db.query(
      `INSERT INTO shift_swaps (id, organization_id, date, shift_type, location, requester_id, requester_name, candidate_id, candidate_name, reason, status, resolved_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       ON CONFLICT (id) DO UPDATE SET
         date = EXCLUDED.date,
         shift_type = EXCLUDED.shift_type,
         location = EXCLUDED.location,
         requester_id = EXCLUDED.requester_id,
         requester_name = EXCLUDED.requester_name,
         candidate_id = EXCLUDED.candidate_id,
         candidate_name = EXCLUDED.candidate_name,
         reason = EXCLUDED.reason,
         status = EXCLUDED.status,
         resolved_at = EXCLUDED.resolved_at,
         updated_at = CURRENT_TIMESTAMP`,
      [
        swap.id,
        organizationId,
        swap.date,
        swap.shiftType || "day12",
        swap.location,
        swap.requesterId,
        swap.requesterName,
        swap.candidateId || null,
        swap.candidateName || null,
        swap.reason || null,
        swap.status || "open",
        swap.resolvedAt || null,
        swap.createdAt || (/* @__PURE__ */ new Date()).toISOString()
      ]
    );
  } catch (err) {
    console.error("[Swaps DB Save] Error:", err);
  }
}
async function deleteSingleSwap(swapId, organizationId) {
  try {
    await db.query("DELETE FROM shift_swaps WHERE id = $1 AND organization_id = $2", [swapId, organizationId]);
  } catch (err) {
    console.error("[Swaps DB Delete] Error:", err);
  }
}
swapsRouter.get("/", requireAuth, requireOrganization, async (req, res) => {
  try {
    const swaps = await getStoredSwaps(req.user.organizationId);
    res.json({ success: true, swaps });
  } catch (err) {
    console.error("[Swaps] Get error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0431\u0438\u0440\u0436\u0438 \u0441\u043C\u0435\u043D" });
  }
});
swapsRouter.post("/", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { action, swapId, date, shiftType, location, reason } = req.body;
    const user = req.user;
    const swaps = await getStoredSwaps(orgId);
    if (action === "claim" && swapId) {
      const idx = swaps.findIndex((s) => s.id === swapId);
      if (idx === -1) {
        res.status(404).json({ success: false, error: "\u0417\u0430\u044F\u0432\u043A\u0430 \u043D\u0430 \u0441\u043C\u0435\u043D\u0443 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430" });
        return;
      }
      if (swaps[idx].status !== "open") {
        res.status(400).json({ success: false, error: "\u042D\u0442\u0430 \u0441\u043C\u0435\u043D\u0430 \u0443\u0436\u0435 \u0437\u0430\u0431\u0440\u0430\u043D\u0430 \u0434\u0440\u0443\u0433\u0438\u043C \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u043C" });
        return;
      }
      swaps[idx].status = "claimed";
      swaps[idx].candidateId = user.id;
      swaps[idx].candidateName = user.name;
      await saveSingleSwap(swaps[idx], orgId);
      const updatedList2 = await getStoredSwaps(orgId);
      const formattedDate2 = formatDateDDMMYYYY(swaps[idx].date);
      try {
        await db.query(
          `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            `notif-${uuidv415()}`,
            orgId,
            swaps[idx].requesterId,
            "\u{1F64B} \u041E\u0442\u043A\u043B\u0438\u043A \u043D\u0430 \u0432\u0430\u0448\u0443 \u0441\u043C\u0435\u043D\u0443!",
            `${user.name} \u043E\u0442\u043A\u043B\u0438\u043A\u043D\u0443\u043B\u0441\u044F \u043D\u0430 \u0432\u0430\u0448\u0443 \u0441\u043C\u0435\u043D\u0443 ${formattedDate2} (${swaps[idx].location}). \u0417\u0430\u0439\u0434\u0438\u0442\u0435 \u043D\u0430 \u0411\u0438\u0440\u0436\u0443 \u0441\u043C\u0435\u043D, \u0447\u0442\u043E\u0431\u044B \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044C \u0434\u043E\u0433\u043E\u0432\u043E\u0440\u0435\u043D\u043D\u043E\u0441\u0442\u044C.`,
            "system",
            "system"
          ]
        );
      } catch (nErr) {
        console.error("[Swaps] In-app notification error:", nErr);
      }
      if (orgId === DEFAULT_LEGACY_ORG_ID) {
        telegramService.sendMessage(`\u{1F64B} \u041E\u0442\u043A\u043B\u0438\u043A \u043D\u0430 \u0411\u0438\u0440\u0436\u0435 \u0441\u043C\u0435\u043D!

${user.name} \u043E\u0442\u043A\u043B\u0438\u043A\u043D\u0443\u043B\u0441\u044F \u043D\u0430 \u0441\u043C\u0435\u043D\u0443 ${formattedDate2} (${swaps[idx].location}).`).catch(() => {
        });
      }
      res.json({ success: true, swap: swaps[idx], swaps: updatedList2 });
      return;
    }
    if (!date || !location) {
      res.status(400).json({ success: false, error: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0434\u0430\u0442\u0443 \u0438 \u0441\u043A\u043B\u0430\u0434 \u0441\u043C\u0435\u043D\u044B" });
      return;
    }
    const existingActive = swaps.find(
      (s) => s.requesterId === user.id && s.date === date && s.status !== "rejected" && s.status !== "cancelled"
    );
    if (existingActive) {
      const formattedDate2 = formatDateDDMMYYYY(date);
      res.status(400).json({
        success: false,
        error: `\u0423 \u0432\u0430\u0441 \u0443\u0436\u0435 \u0435\u0441\u0442\u044C \u0430\u043A\u0442\u0438\u0432\u043D\u0430\u044F \u0437\u0430\u044F\u0432\u043A\u0430 \u043D\u0430 \u0431\u0438\u0440\u0436\u0435 \u043D\u0430 \u0434\u0430\u0442\u0443 ${formattedDate2}. \u041C\u043E\u0436\u043D\u043E \u0432\u044B\u0441\u0442\u0430\u0432\u043B\u044F\u0442\u044C \u043D\u0435 \u0431\u043E\u043B\u0435\u0435 \u043E\u0434\u043D\u043E\u0439 \u0441\u043C\u0435\u043D\u044B \u043D\u0430 \u043E\u0434\u043D\u0443 \u0434\u0430\u0442\u0443.`
      });
      return;
    }
    const newSwap = {
      id: `swp-${uuidv415()}`,
      date,
      shiftType: shiftType || "day12",
      location,
      requesterId: user.id,
      requesterName: user.name,
      reason: reason ? String(reason).trim() : "",
      status: "open",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    await saveSingleSwap(newSwap, orgId);
    const updatedList = await getStoredSwaps(orgId);
    const formattedDate = formatDateDDMMYYYY(date);
    try {
      await db.query(
        `INSERT INTO notifications (id, organization_id, to_all, title, text, type, source)
         VALUES ($1, $2, TRUE, $3, $4, $5, $6)`,
        [
          `notif-${uuidv415()}`,
          orgId,
          "\u{1F504} \u041D\u043E\u0432\u0430\u044F \u043E\u0442\u043A\u0440\u044B\u0442\u0430\u044F \u0441\u043C\u0435\u043D\u0430 \u043D\u0430 \u0411\u0438\u0440\u0436\u0435!",
          `${user.name} \u0438\u0449\u0435\u0442 \u0437\u0430\u043C\u0435\u043D\u0443 \u043D\u0430 ${formattedDate} (\u0441\u043A\u043B\u0430\u0434 ${location}). \u041A\u0442\u043E \u0433\u043E\u0442\u043E\u0432 \u0432\u044B\u0439\u0442\u0438 \u2014 \u043E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u0411\u0438\u0440\u0436\u0443 \u0441\u043C\u0435\u043D!`,
          "system",
          "system"
        ]
      );
    } catch (nErr) {
      console.error("[Swaps] Broadcast notification error:", nErr);
    }
    if (orgId === DEFAULT_LEGACY_ORG_ID) {
      telegramService.sendMessage(`\u{1F504} *\u041D\u043E\u0432\u0430\u044F \u0441\u043C\u0435\u043D\u0430 \u043D\u0430 \u0411\u0438\u0440\u0436\u0435 \u0441\u043C\u0435\u043D!*

${user.name} \u0438\u0449\u0435\u0442 \u0437\u0430\u043C\u0435\u043D\u0443 \u043D\u0430 ${formattedDate} (${location}).`).catch(() => {
      });
    }
    res.json({ success: true, swap: newSwap, swaps: updatedList });
  } catch (err) {
    console.error("[Swaps] Post error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0438 \u0431\u0438\u0440\u0436\u0438 \u0441\u043C\u0435\u043D" });
  }
});
swapsRouter.patch("/:id", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const swapId = req.params.id;
    const { action } = req.body;
    const user = req.user;
    const isManager = user.role === "manager";
    const swaps = await getStoredSwaps(orgId);
    const idx = swaps.findIndex((s) => s.id === swapId);
    if (idx === -1) {
      res.status(404).json({ success: false, error: "\u0417\u0430\u044F\u0432\u043A\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430" });
      return;
    }
    const swap = swaps[idx];
    const isInitiator = swap.requesterId === user.id;
    if (!isManager && !isInitiator) {
      res.status(403).json({ success: false, error: "\u0422\u043E\u043B\u044C\u043A\u043E \u0430\u0432\u0442\u043E\u0440 \u0437\u0430\u044F\u0432\u043A\u0438 \u0438\u043B\u0438 \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u043C\u043E\u0433\u0443\u0442 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0430\u0442\u044C \u0437\u0430\u043C\u0435\u043D\u0443" });
      return;
    }
    const formattedDate = formatDateDDMMYYYY(swap.date);
    if (action === "approve" || action === "confirm") {
      swap.status = "approved";
      swap.resolvedAt = (/* @__PURE__ */ new Date()).toISOString();
      if (swap.candidateId) {
        try {
          await db.query(
            `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              `notif-${uuidv415()}`,
              orgId,
              swap.candidateId,
              "\u2705 \u0417\u0430\u043C\u0435\u043D\u0430 \u0443\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0430! (\u0414\u043E\u0433\u043E\u0432\u043E\u0440\u0438\u043B\u0438\u0441\u044C)",
              `\u041F\u043E\u0434\u043C\u0435\u043D\u0430 \u043D\u0430 \u0441\u043C\u0435\u043D\u0443 ${formattedDate} (${swap.location}) \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0430. \u0421\u043C\u0435\u043D\u0430 \u0437\u0430\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u0430 \u0437\u0430 \u0432\u0430\u043C\u0438.`,
              "system",
              "system"
            ]
          );
        } catch (nErr) {
          console.error("[Swaps] Candidate notification error:", nErr);
        }
        if (orgId === DEFAULT_LEGACY_ORG_ID) {
          telegramService.sendMessage(`\u2705 *\u0417\u0430\u043C\u0435\u043D\u0430 \u0443\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0430!*

\u0421\u043C\u0435\u043D\u0430 \u043D\u0430 ${formattedDate} (${swap.location}) \u0437\u0430\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u0430 \u0437\u0430 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u043C.`).catch(() => {
          });
        }
      }
    } else if (action === "reject") {
      const previousCandidateId = swap.candidateId;
      swap.candidateId = void 0;
      swap.candidateName = void 0;
      swap.status = "open";
      if (previousCandidateId && orgId === DEFAULT_LEGACY_ORG_ID) {
        telegramService.sendMessage(`\u0417\u0430\u043C\u0435\u043D\u0430 \u043D\u0430 ${formattedDate} (${swap.location}) \u043E\u0442\u043A\u043B\u043E\u043D\u0435\u043D\u0430. \u0421\u043C\u0435\u043D\u0430 \u0441\u043D\u043E\u0432\u0430 \u043E\u0442\u043A\u0440\u044B\u0442\u0430 \u043D\u0430 \u0431\u0438\u0440\u0436\u0435.`).catch(() => {
        });
      }
    }
    await saveSingleSwap(swap, orgId);
    const updatedList = await getStoredSwaps(orgId);
    res.json({ success: true, swap, swaps: updatedList });
  } catch (err) {
    console.error("[Swaps] Patch error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u0437\u0430\u044F\u0432\u043A\u0438" });
  }
});
swapsRouter.put("/:id", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const swapId = req.params.id;
    const { date, shiftType, location, reason, status, candidateId, candidateName, requesterId, requesterName } = req.body;
    const user = req.user;
    const isManager = user.role === "manager";
    const swaps = await getStoredSwaps(orgId);
    const idx = swaps.findIndex((s) => s.id === swapId);
    if (idx === -1) {
      res.status(404).json({ success: false, error: "\u0417\u0430\u044F\u0432\u043A\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430" });
      return;
    }
    if (!isManager && swaps[idx].requesterId !== user.id) {
      res.status(403).json({ success: false, error: "\u0420\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0437\u0430\u044F\u0432\u043A\u0443 \u043C\u043E\u0436\u0435\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u0438\u043B\u0438 \u0435\u0451 \u0441\u043E\u0437\u0434\u0430\u0442\u0435\u043B\u044C" });
      return;
    }
    if (date !== void 0) swaps[idx].date = date;
    if (shiftType !== void 0) swaps[idx].shiftType = shiftType;
    if (location !== void 0) swaps[idx].location = location;
    if (reason !== void 0) swaps[idx].reason = String(reason).trim();
    if (isManager) {
      if (status !== void 0) swaps[idx].status = status;
      if (candidateId !== void 0) swaps[idx].candidateId = candidateId || void 0;
      if (candidateName !== void 0) swaps[idx].candidateName = candidateName || void 0;
      if (requesterId !== void 0) swaps[idx].requesterId = requesterId;
      if (requesterName !== void 0) swaps[idx].requesterName = requesterName;
    } else if (status === "cancelled" || status === "open") {
      swaps[idx].status = status;
    }
    if (req.body.clearCandidate || status === "open" && (isManager || swaps[idx].requesterId === user.id)) {
      swaps[idx].candidateId = void 0;
      swaps[idx].candidateName = void 0;
    }
    await saveSingleSwap(swaps[idx], orgId);
    const updatedList = await getStoredSwaps(orgId);
    res.json({ success: true, swap: swaps[idx], swaps: updatedList });
  } catch (err) {
    console.error("[Swaps] Put error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u044F \u0437\u0430\u044F\u0432\u043A\u0438" });
  }
});
swapsRouter.delete("/:id", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const swapId = req.params.id;
    const user = req.user;
    const isManager = user.role === "manager";
    const swaps = await getStoredSwaps(orgId);
    const target = swaps.find((s) => s.id === swapId);
    if (!target) {
      res.status(404).json({ success: false, error: "\u0417\u0430\u044F\u0432\u043A\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430" });
      return;
    }
    if (!isManager && target.requesterId !== user.id) {
      res.status(403).json({ success: false, error: "\u0412\u044B \u043C\u043E\u0436\u0435\u0442\u0435 \u043E\u0442\u043C\u0435\u043D\u044F\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0441\u0432\u043E\u0438 \u0437\u0430\u044F\u0432\u043A\u0438" });
      return;
    }
    await deleteSingleSwap(swapId, orgId);
    const updatedList = await getStoredSwaps(orgId);
    res.json({ success: true, swaps: updatedList });
  } catch (err) {
    console.error("[Swaps] Delete error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043C\u0435\u043D\u044B \u0437\u0430\u044F\u0432\u043A\u0438" });
  }
});

// server/routes/availability.ts
import { Router as Router18 } from "express";
import { v4 as uuidv416 } from "uuid";
var availabilityRouter = Router18();
async function getStoredAvailability(organizationId) {
  return getOrgSetting(organizationId, "staff_availability", []);
}
async function saveStoredAvailability(organizationId, list) {
  await setOrgSetting(organizationId, "staff_availability", list);
}
availabilityRouter.get("/", requireAuth, requireOrganization, async (req, res) => {
  try {
    const list = await getStoredAvailability(req.user.organizationId);
    res.json({ success: true, availability: list });
  } catch (err) {
    console.error("[Availability] Get error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u043F\u043E\u0436\u0435\u043B\u0430\u043D\u0438\u0439" });
  }
});
availabilityRouter.post("/", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { date, type, comment } = req.body;
    const user = req.user;
    if (!date || !type) {
      res.status(400).json({ success: false, error: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0434\u0430\u0442\u0443 \u0438 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u044E \u043F\u043E\u0436\u0435\u043B\u0430\u043D\u0438\u044F" });
      return;
    }
    let list = await getStoredAvailability(orgId);
    list = list.filter((a) => !(a.employeeId === user.id && a.date === date));
    const newReq = {
      id: `avail-${uuidv416()}`,
      employeeId: user.id,
      employeeName: user.name,
      date,
      type,
      comment: comment ? String(comment).trim() : "",
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      status: "pending"
    };
    list.push(newReq);
    await saveStoredAvailability(orgId, list);
    res.json({ success: true, availability: list, item: newReq });
  } catch (err) {
    console.error("[Availability] Post error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u043F\u043E\u0436\u0435\u043B\u0430\u043D\u0438\u044F" });
  }
});
availabilityRouter.patch("/:id", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const availId = req.params.id;
    const { status } = req.body;
    let list = await getStoredAvailability(orgId);
    list = list.map((a) => a.id === availId ? { ...a, status: status || "approved" } : a);
    await saveStoredAvailability(orgId, list);
    res.json({ success: true, availability: list });
  } catch (err) {
    console.error("[Availability] Patch error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u0441\u0442\u0430\u0442\u0443\u0441\u0430 \u043F\u043E\u0436\u0435\u043B\u0430\u043D\u0438\u044F" });
  }
});
availabilityRouter.delete("/:id", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const availId = req.params.id;
    let list = await getStoredAvailability(orgId);
    const target = list.find((a) => a.id === availId);
    if (target && req.user.role !== "manager" && target.employeeId !== req.user.id) {
      res.status(403).json({ success: false, error: "\u0412\u044B \u043C\u043E\u0436\u0435\u0442\u0435 \u0443\u0434\u0430\u043B\u044F\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0441\u0432\u043E\u0438 \u043F\u043E\u0436\u0435\u043B\u0430\u043D\u0438\u044F" });
      return;
    }
    list = list.filter((a) => a.id !== availId);
    await saveStoredAvailability(orgId, list);
    res.json({ success: true, availability: list });
  } catch (err) {
    console.error("[Availability] Delete error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u043F\u043E\u0436\u0435\u043B\u0430\u043D\u0438\u044F" });
  }
});

// server/routes/schedules.ts
import { Router as Router19 } from "express";
import { v4 as uuidv417 } from "uuid";
var schedulesRouter = Router19();
async function getStoredSchedules(organizationId) {
  return getOrgSetting(organizationId, "planned_schedules", []);
}
async function saveStoredSchedules(organizationId, schedules) {
  await setOrgSetting(organizationId, "planned_schedules", schedules);
}
async function getStoredTemplates(organizationId) {
  return getOrgSetting(organizationId, "schedule_templates", []);
}
async function saveStoredTemplates(organizationId, templates) {
  await setOrgSetting(organizationId, "schedule_templates", templates);
}
schedulesRouter.get("/", requireAuth, requireOrganization, async (req, res) => {
  try {
    const schedules = await getStoredSchedules(req.user.organizationId);
    res.json({ success: true, schedules });
  } catch (err) {
    console.error("[Schedules] Get error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0433\u0440\u0430\u0444\u0438\u043A\u0430 \u0441\u043C\u0435\u043D" });
  }
});
schedulesRouter.get("/templates", requireAuth, requireOrganization, async (req, res) => {
  try {
    const templates = await getStoredTemplates(req.user.organizationId);
    res.json({ success: true, templates });
  } catch (err) {
    console.error("[Schedule Templates] Get error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0448\u0430\u0431\u043B\u043E\u043D\u043E\u0432" });
  }
});
schedulesRouter.post("/templates", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id, name, location, scenarioType, mainStaffIds, partTimeStaffIds, defaultShiftType, notes } = req.body;
    if (!name || !location || !scenarioType) {
      res.status(400).json({ success: false, error: "\u0417\u0430\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0435 \u043F\u043E\u043B\u044F \u0448\u0430\u0431\u043B\u043E\u043D\u0430" });
      return;
    }
    let templates = await getStoredTemplates(orgId);
    const templateId = id || `tpl-${uuidv417()}`;
    const newTemplate = {
      id: templateId,
      name: String(name).trim(),
      location: String(location).trim(),
      scenarioType,
      mainStaffIds: Array.isArray(mainStaffIds) ? mainStaffIds : [],
      partTimeStaffIds: Array.isArray(partTimeStaffIds) ? partTimeStaffIds : [],
      defaultShiftType: defaultShiftType || "day12",
      notes: notes ? String(notes).trim() : "",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    templates = templates.filter((t) => t.id !== templateId);
    templates.push(newTemplate);
    await saveStoredTemplates(orgId, templates);
    res.json({ success: true, templates, template: newTemplate });
  } catch (err) {
    console.error("[Schedule Templates] Save error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u0448\u0430\u0431\u043B\u043E\u043D\u0430" });
  }
});
schedulesRouter.delete("/templates/:id", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const templateId = req.params.id;
    let templates = await getStoredTemplates(orgId);
    templates = templates.filter((t) => t.id !== templateId);
    await saveStoredTemplates(orgId, templates);
    res.json({ success: true, templates });
  } catch (err) {
    console.error("[Schedule Templates] Delete error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u0448\u0430\u0431\u043B\u043E\u043D\u0430" });
  }
});
schedulesRouter.post("/", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { batch, replaceMonth, replaceLocation, date, location, employeeId, employeeName, shiftType, note } = req.body;
    let schedules = await getStoredSchedules(orgId);
    if (Array.isArray(batch)) {
      if (replaceMonth) {
        schedules = schedules.filter((s) => {
          const matchMonth = s.date.startsWith(replaceMonth);
          const matchLoc = replaceLocation ? s.location === replaceLocation : true;
          return !(matchMonth && matchLoc);
        });
      } else {
        for (const item of batch) {
          schedules = schedules.filter((s) => !(s.date === item.date && s.location === item.location && s.employeeId === item.employeeId));
        }
      }
      for (const item of batch) {
        const conflict = schedules.find(
          (s) => s.employeeId === item.employeeId && s.date === item.date && s.location !== item.location
        );
        if (!conflict) {
          schedules.push({
            ...item,
            id: item.id || `sch-${uuidv417()}`,
            createdAt: item.createdAt || (/* @__PURE__ */ new Date()).toISOString()
          });
        }
      }
      await saveStoredSchedules(orgId, schedules);
      res.json({ success: true, schedules });
      return;
    }
    if (!date || !location || !employeeId) {
      res.status(400).json({ success: false, error: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0434\u0430\u0442\u0443, \u0441\u043A\u043B\u0430\u0434 \u0438 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0430" });
      return;
    }
    const conflictShift = schedules.find(
      (s) => s.employeeId === employeeId && s.date === date && s.location !== location
    );
    if (conflictShift) {
      res.status(400).json({
        success: false,
        error: `\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A ${employeeName || "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A"} \u0443\u0436\u0435 \u043D\u0430\u0437\u043D\u0430\u0447\u0435\u043D \u043D\u0430 \u0441\u043C\u0435\u043D\u0443 \u043D\u0430 \u0441\u043A\u043B\u0430\u0434\u0435 "${conflictShift.location}" \u043D\u0430 ${date}. \u041E\u0434\u0438\u043D \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u0440\u0430\u0431\u043E\u0442\u0430\u0442\u044C \u043D\u0430 \u0434\u0432\u0443\u0445 \u0441\u043A\u043B\u0430\u0434\u0430\u0445 \u043E\u0434\u043D\u043E\u0432\u0440\u0435\u043C\u0435\u043D\u043D\u043E.`
      });
      return;
    }
    schedules = schedules.filter((s) => !(s.date === date && s.location === location && s.employeeId === employeeId));
    const newShift = {
      id: `sch-${uuidv417()}`,
      date,
      location,
      employeeId,
      employeeName: employeeName || "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A",
      shiftType: shiftType || "day12",
      note: note ? String(note).trim() : "",
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    schedules.push(newShift);
    await saveStoredSchedules(orgId, schedules);
    res.json({ success: true, schedules, item: newShift });
  } catch (err) {
    console.error("[Schedules] Post error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u043F\u043B\u0430\u043D\u043E\u0432\u043E\u0439 \u0441\u043C\u0435\u043D\u044B" });
  }
});
schedulesRouter.post("/slot", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { date, location, shifts } = req.body;
    if (!date || !location) {
      res.status(400).json({ success: false, error: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0434\u0430\u0442\u0443 \u0438 \u0441\u043A\u043B\u0430\u0434" });
      return;
    }
    const shiftList = Array.isArray(shifts) ? shifts : [];
    let schedules = await getStoredSchedules(orgId);
    for (const sh of shiftList) {
      if (!sh.employeeId) continue;
      const conflict = schedules.find(
        (s) => s.employeeId === sh.employeeId && s.date === date && s.location !== location
      );
      if (conflict) {
        res.status(400).json({
          success: false,
          error: `\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A ${sh.employeeName || "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A"} \u0443\u0436\u0435 \u043D\u0430\u0437\u043D\u0430\u0447\u0435\u043D \u043D\u0430 \u0441\u043C\u0435\u043D\u0443 \u043D\u0430 \u0441\u043A\u043B\u0430\u0434\u0435 "${conflict.location}" \u043D\u0430 ${date}. \u041E\u0434\u0438\u043D \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u0440\u0430\u0431\u043E\u0442\u0430\u0442\u044C \u043D\u0430 \u0434\u0432\u0443\u0445 \u0441\u043A\u043B\u0430\u0434\u0430\u0445 \u043E\u0434\u043D\u043E\u0432\u0440\u0435\u043C\u0435\u043D\u043D\u043E.`
        });
        return;
      }
    }
    schedules = schedules.filter((s) => !(s.date === date && s.location === location));
    for (const sh of shiftList) {
      if (!sh.employeeId) continue;
      schedules.push({
        id: sh.id || `sch-${uuidv417()}`,
        date,
        location,
        employeeId: sh.employeeId,
        employeeName: sh.employeeName || "\u0421\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A",
        shiftType: sh.shiftType || "day12",
        note: sh.note ? String(sh.note).trim() : "",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    await saveStoredSchedules(orgId, schedules);
    res.json({ success: true, schedules });
  } catch (err) {
    console.error("[Schedules] Slot save error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u0441\u043C\u0435\u043D \u0441\u043B\u043E\u0442\u0430" });
  }
});
schedulesRouter.post("/publish", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { month, location, count } = req.body;
    const publishedAt = (/* @__PURE__ */ new Date()).toISOString();
    try {
      await db.query(
        `INSERT INTO notifications (id, organization_id, to_all, title, text, type, location, source)
         VALUES ($1, $2, TRUE, $3, $4, 'status_update', $5, 'manager')`,
        [
          `notif-${uuidv417()}`,
          orgId,
          `\u{1F4C5} \u041E\u043F\u0443\u0431\u043B\u0438\u043A\u043E\u0432\u0430\u043D \u0433\u0440\u0430\u0444\u0438\u043A \u0441\u043C\u0435\u043D ${month ? `\u043D\u0430 ${month}` : ""}`.trim(),
          `\u0420\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044C \u0443\u0442\u0432\u0435\u0440\u0434\u0438\u043B \u0438 \u0440\u0430\u0437\u043E\u0441\u043B\u0430\u043B \u0433\u0440\u0430\u0444\u0438\u043A \u0441\u043C\u0435\u043D${location ? ` \u0434\u043B\u044F \u0441\u043A\u043B\u0430\u0434\u0430 ${location}` : ""}. \u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0441\u0432\u043E\u0438 \u0437\u0430\u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0435 \u0441\u043C\u0435\u043D\u044B \u0432 \u043A\u0430\u043B\u0435\u043D\u0434\u0430\u0440\u0435!`,
          location || null
        ]
      );
    } catch (ne) {
      console.warn("[Schedules] Notification broadcast warning:", ne);
    }
    res.json({ success: true, publishedAt, count });
  } catch (err) {
    console.error("[Schedules] Publish error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0443\u0431\u043B\u0438\u043A\u0430\u0446\u0438\u0438 \u0433\u0440\u0430\u0444\u0438\u043A\u0430" });
  }
});
schedulesRouter.delete("/:id", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const scheduleId = req.params.id;
    let schedules = await getStoredSchedules(orgId);
    schedules = schedules.filter((s) => s.id !== scheduleId);
    await saveStoredSchedules(orgId, schedules);
    res.json({ success: true, schedules });
  } catch (err) {
    console.error("[Schedules] Delete error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u0441\u043C\u0435\u043D\u044B \u0438\u0437 \u0433\u0440\u0430\u0444\u0438\u043A\u0430" });
  }
});

// server/routes/goals.ts
import { Router as Router20 } from "express";
var goalsRouter = Router20();
async function getStoredGoals(organizationId) {
  return getOrgSetting(organizationId, "income_goals", []);
}
async function saveStoredGoals(organizationId, goals) {
  await setOrgSetting(organizationId, "income_goals", goals);
}
goalsRouter.get("/", requireAuth, requireOrganization, async (req, res) => {
  try {
    const allGoals = await getStoredGoals(req.user.organizationId);
    const goals = req.user.role === "manager" ? allGoals : allGoals.filter((g) => g.employeeId === req.user.id);
    res.json({ success: true, goals });
  } catch (err) {
    console.error("[Goals] Get error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0446\u0435\u043B\u0435\u0439 \u0437\u0430\u0440\u0430\u0431\u043E\u0442\u043A\u0430" });
  }
});
goalsRouter.post("/", requireAuth, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { employeeId, month, targetAmount } = req.body;
    const user = req.user;
    const targetEmpId = user.role === "manager" && employeeId ? employeeId : user.id;
    if (!month || typeof targetAmount !== "number") {
      res.status(400).json({ success: false, error: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u043C\u0435\u0441\u044F\u0446 \u0438 \u0444\u0438\u043D\u0430\u043D\u0441\u043E\u0432\u0443\u044E \u0446\u0435\u043B\u044C" });
      return;
    }
    let goals = await getStoredGoals(orgId);
    goals = goals.filter((g) => !(g.employeeId === targetEmpId && g.month === month));
    const newGoal = {
      employeeId: targetEmpId,
      month,
      targetAmount
    };
    goals.push(newGoal);
    await saveStoredGoals(orgId, goals);
    res.json({ success: true, goals, goal: newGoal });
  } catch (err) {
    console.error("[Goals] Post error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u0446\u0435\u043B\u0438" });
  }
});

// server/routes/payback.ts
import { Router as Router21 } from "express";
var paybackRouter = Router21();
var DEFAULT_INCOME_NAMES = [
  "\u0410\u0433\u0435\u043D\u0442\u0441\u043A\u043E\u0435 \u0432\u043E\u0437\u043D\u0430\u0433\u0440\u0430\u0436\u0434\u0435\u043D\u0438\u0435",
  "\u041F\u0440\u043E\u0434\u0430\u0436\u0438 \u0437\u0430 \u0441\u043C\u0435\u043D\u0443 (\u0432\u044B\u0440\u0443\u0447\u043A\u0430)"
];
var DEFAULT_EXPENSE_NAMES = [
  "\u0410\u0440\u0435\u043D\u0434\u0430 \u043F\u043E\u043C\u0435\u0449\u0435\u043D\u0438\u044F",
  "\u0424\u043E\u043D\u0434 \u043E\u043F\u043B\u0430\u0442\u044B \u0442\u0440\u0443\u0434\u0430 (\u0424\u041E\u0422)",
  "\u041A\u043E\u043C\u043C\u0443\u043D\u0430\u043B\u044C\u043D\u044B\u0435 \u0443\u0441\u043B\u0443\u0433\u0438 \u0438 \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442",
  "\u042D\u043A\u0432\u0430\u0439\u0440\u0438\u043D\u0433 \u0438 \u0431\u0430\u043D\u043A\u043E\u0432\u0441\u043A\u043E\u0435 \u043E\u0431\u0441\u043B\u0443\u0436\u0438\u0432\u0430\u043D\u0438\u0435",
  "\u0420\u0430\u0441\u0445\u043E\u0434\u043D\u0438\u043A\u0438 (\u043B\u0435\u043D\u0442\u0430, \u0441\u043A\u043E\u0442\u0447, \u043F\u0430\u043A\u0435\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435)",
  "\u041D\u0430\u043B\u043E\u0433\u0438"
];
async function getStoredRecords(organizationId) {
  return getOrgSetting(organizationId, "payback_records", []);
}
async function saveStoredRecords(organizationId, records) {
  await setOrgSetting(organizationId, "payback_records", records);
}
async function getStoredTemplates2(organizationId) {
  const parsed = await getOrgSetting(organizationId, "payback_article_templates", null);
  if (parsed) {
    const inc = Array.isArray(parsed.incomeArticles) ? parsed.incomeArticles : Array.from(/* @__PURE__ */ new Set([...DEFAULT_INCOME_NAMES, ...parsed.customIncomeArticles || []]));
    const exp = Array.isArray(parsed.expenseArticles) ? parsed.expenseArticles : Array.from(/* @__PURE__ */ new Set([...DEFAULT_EXPENSE_NAMES, ...parsed.customExpenseArticles || []]));
    return {
      incomeArticles: inc,
      expenseArticles: exp,
      customIncomeArticles: parsed.customIncomeArticles || [],
      customExpenseArticles: parsed.customExpenseArticles || []
    };
  }
  return {
    incomeArticles: [...DEFAULT_INCOME_NAMES],
    expenseArticles: [...DEFAULT_EXPENSE_NAMES],
    customIncomeArticles: [],
    customExpenseArticles: []
  };
}
async function saveStoredTemplates2(organizationId, templates) {
  await setOrgSetting(organizationId, "payback_article_templates", templates);
}
paybackRouter.get("/", requireManager, requireOrganization, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const [records, templates] = await Promise.all([
      getStoredRecords(orgId),
      getStoredTemplates2(orgId)
    ]);
    res.json({ success: true, records, templates });
  } catch (err) {
    console.error("[Payback] Get error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0434\u0430\u043D\u043D\u044B\u0445 \u043E\u043A\u0443\u043F\u0430\u0435\u043C\u043E\u0441\u0442\u0438" });
  }
});
paybackRouter.post("/", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { record } = req.body;
    if (!record || !record.pvzCode || !record.month) {
      res.status(400).json({ success: false, error: "\u041D\u0435 \u0443\u043A\u0430\u0437\u0430\u043D \u0441\u043A\u043B\u0430\u0434 \u0438\u043B\u0438 \u043C\u0435\u0441\u044F\u0446" });
      return;
    }
    const targetPvz = String(record.pvzCode).trim();
    const targetMonth = String(record.month).trim();
    const [recordsRaw, templates] = await Promise.all([
      getStoredRecords(orgId),
      getStoredTemplates2(orgId)
    ]);
    const records = recordsRaw.filter((r) => !(r.pvzCode === targetPvz && r.month === targetMonth));
    const newRecord = {
      pvzCode: targetPvz,
      month: targetMonth,
      incomes: Array.isArray(record.incomes) ? record.incomes : [],
      expenses: Array.isArray(record.expenses) ? record.expenses : [],
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    records.push(newRecord);
    const currentIncomeNames = (newRecord.incomes || []).map((i) => i.name.trim()).filter(Boolean);
    const currentExpenseNames = (newRecord.expenses || []).map((e) => e.name.trim()).filter(Boolean);
    if (currentIncomeNames.length > 0) {
      templates.incomeArticles = currentIncomeNames;
    }
    if (currentExpenseNames.length > 0) {
      templates.expenseArticles = currentExpenseNames;
    }
    await Promise.all([
      saveStoredRecords(orgId, records),
      saveStoredTemplates2(orgId, templates)
    ]);
    res.json({ success: true, records, templates });
  } catch (err) {
    console.error("[Payback] Save error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u0434\u0430\u043D\u043D\u044B\u0445 \u043E\u043A\u0443\u043F\u0430\u0435\u043C\u043E\u0441\u0442\u0438" });
  }
});
paybackRouter.post("/article", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { type, action, name, oldName } = req.body;
    if (!type || !action || !name) {
      res.status(400).json({ success: false, error: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0435 \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440\u044B \u0441\u0442\u0430\u0442\u044C\u0438" });
      return;
    }
    const templates = await getStoredTemplates2(orgId);
    let records = await getStoredRecords(orgId);
    const isIncome = type === "income";
    let list = isIncome ? templates.incomeArticles || [] : templates.expenseArticles || [];
    if (action === "add") {
      const cleanName = name.trim();
      if (cleanName && !list.includes(cleanName)) {
        list.push(cleanName);
      }
    } else if (action === "edit" && oldName) {
      const cleanOld = oldName.trim();
      const cleanNew = name.trim();
      const idx = list.indexOf(cleanOld);
      if (idx !== -1) {
        list[idx] = cleanNew;
      } else if (!list.includes(cleanNew)) {
        list.push(cleanNew);
      }
      records = records.map((r) => {
        const arr = isIncome ? r.incomes : r.expenses;
        const updatedArr = (arr || []).map((item) => item.name === cleanOld ? { ...item, name: cleanNew } : item);
        return isIncome ? { ...r, incomes: updatedArr } : { ...r, expenses: updatedArr };
      });
      await saveStoredRecords(orgId, records);
    } else if (action === "delete") {
      const cleanName = name.trim();
      list = list.filter((n) => n !== cleanName);
      records = records.map((r) => {
        const arr = isIncome ? r.incomes : r.expenses;
        const filtered = (arr || []).filter((item) => item.name !== cleanName);
        return isIncome ? { ...r, incomes: filtered } : { ...r, expenses: filtered };
      });
      await saveStoredRecords(orgId, records);
    }
    if (isIncome) {
      templates.incomeArticles = list;
    } else {
      templates.expenseArticles = list;
    }
    await saveStoredTemplates2(orgId, templates);
    res.json({ success: true, templates, records });
  } catch (err) {
    console.error("[Payback] Article action error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \u0441\u0442\u0430\u0442\u044C\u0438" });
  }
});
paybackRouter.delete("/:pvzCode/:month", requireManager, requireActiveWriteAccess, async (req, res) => {
  try {
    const orgId = req.user.organizationId;
    const { pvzCode, month } = req.params;
    let records = await getStoredRecords(orgId);
    records = records.filter((r) => !(r.pvzCode === pvzCode && r.month === month));
    await saveStoredRecords(orgId, records);
    res.json({ success: true, records });
  } catch (err) {
    console.error("[Payback] Delete error:", err);
    res.status(500).json({ success: false, error: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u0434\u0430\u043D\u043D\u044B\u0445 \u043E\u043A\u0443\u043F\u0430\u0435\u043C\u043E\u0441\u0442\u0438" });
  }
});

// server/routes/support.ts
import { Router as Router22 } from "express";
import { v4 as uuidv418 } from "uuid";
import { z as z11 } from "zod";
var supportRouter = Router22();
var createTicketSchema = z11.object({
  topic: z11.string().trim().min(2, "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0442\u0435\u043C\u0443 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u044F").max(160),
  message: z11.string().trim().min(5, "\u041E\u043F\u0438\u0448\u0438\u0442\u0435 \u0432\u043E\u043F\u0440\u043E\u0441 (\u043C\u0438\u043D\u0438\u043C\u0443\u043C 5 \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432)").max(3e3)
});
var replySchema = z11.object({
  body: z11.string().trim().min(1, "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0442\u0435\u043A\u0441\u0442 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F").max(3e3)
});
supportRouter.get("/tickets", requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const orgId = req.user.organizationId;
    const rowsRes = await db.query(
      `SELECT st.*,
              (SELECT body FROM support_messages sm WHERE sm.ticket_id = st.id ORDER BY sm.created_at DESC LIMIT 1) AS last_message_preview,
              (SELECT COUNT(*) FROM support_messages sm WHERE sm.ticket_id = st.id) AS messages_count
       FROM support_tickets st
       WHERE st.user_id = $1 OR ($2 IS NOT NULL AND st.organization_id = $2)
       ORDER BY st.last_message_at DESC
       LIMIT 50`,
      [userId, orgId]
    );
    const tickets = rowsRes.rows.map((r) => ({
      id: r.id,
      organizationId: r.organization_id || null,
      userId: r.user_id || null,
      requesterName: r.requester_name,
      requesterContact: r.requester_contact,
      topic: r.topic,
      source: r.source === "contacts" ? "contacts" : "app",
      status: r.status,
      unreadForAdmin: Boolean(r.unread_for_admin),
      unreadForClient: Boolean(r.unread_for_client),
      lastMessageAt: new Date(r.last_message_at || r.created_at).toISOString(),
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at || r.created_at).toISOString(),
      lastMessagePreview: r.last_message_preview ? String(r.last_message_preview).slice(0, 140) : "",
      messagesCount: Number(r.messages_count || 0)
    }));
    const unreadCount = tickets.filter((t) => t.unreadForClient).length;
    res.json({ success: true, tickets, unreadCount });
  } catch (err) {
    console.error("[Support] Client list error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u0439" } });
  }
});
supportRouter.post("/tickets", requireAuth, async (req, res) => {
  try {
    const parsed = createTicketSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parsed.error.issues?.[0]?.message || "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0437\u0430\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0435 \u043F\u043E\u043B\u0435\u0439" }
      });
      return;
    }
    const contact = req.user.email || req.user.phone || req.user.login;
    const ticket = await createAppSupportTicket({
      userId: req.user.id,
      organizationId: req.user.organizationId,
      requesterName: req.user.name,
      requesterContact: contact,
      topic: parsed.data.topic,
      message: parsed.data.message
    });
    await logAudit(req, req.user.id, "SUPPORT_TICKET_CREATE", "support_ticket", ticket.id, {
      topic: parsed.data.topic
    });
    if (telegramService.isConfigured()) {
      telegramService.sendMessage(
        `\u{1F198} *\u041D\u043E\u0432\u043E\u0435 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u0435 \u0432 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0443 \u0438\u0437 \u041B\u041A*

\u{1F464} \u041A\u043B\u0438\u0435\u043D\u0442: *${escapeMarkdown(req.user.name)}* (${escapeMarkdown(contact)})
\u{1F3E2} \u041E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044F: *${escapeMarkdown(req.user.organization?.name || "\u0411\u0435\u0437 \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0438")}*
\u{1F3F7} \u0422\u0435\u043C\u0430: *${escapeMarkdown(parsed.data.topic)}*
\u{1F4AC} \u0421\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435:
${escapeMarkdown(parsed.data.message)}`
      ).catch(() => {
      });
    }
    res.status(201).json({ success: true, ticket });
  } catch (err) {
    console.error("[Support] Create ticket error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u044F \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u044F" } });
  }
});
supportRouter.get("/tickets/:id", requireAuth, async (req, res) => {
  try {
    const ticket = await getSupportTicketById(req.params.id);
    if (!ticket) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u041E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u0435 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E" } });
      return;
    }
    const ownsUser = ticket.userId === req.user.id;
    const ownsOrg = Boolean(req.user.organizationId && ticket.organizationId === req.user.organizationId);
    if (!ownsUser && !ownsOrg) {
      res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "\u041D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u043A \u044D\u0442\u043E\u043C\u0443 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u044E" } });
      return;
    }
    if (ticket.unreadForClient) {
      await db.query(
        "UPDATE support_tickets SET unread_for_client = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1",
        [ticket.id]
      );
      ticket.unreadForClient = false;
    }
    res.json({ success: true, ticket });
  } catch (err) {
    console.error("[Support] Get ticket error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u044F" } });
  }
});
supportRouter.post("/tickets/:id/messages", requireAuth, async (req, res) => {
  try {
    const parsed = replySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: parsed.error.issues?.[0]?.message || "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435" }
      });
      return;
    }
    const ticket = await getSupportTicketById(req.params.id);
    if (!ticket) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u041E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u0435 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E" } });
      return;
    }
    const ownsUser = ticket.userId === req.user.id;
    const ownsOrg = Boolean(req.user.organizationId && ticket.organizationId === req.user.organizationId);
    if (!ownsUser && !ownsOrg) {
      res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "\u041D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u043A \u044D\u0442\u043E\u043C\u0443 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u044E" } });
      return;
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    await db.transaction(async (client) => {
      await client.query(
        `INSERT INTO support_messages (id, ticket_id, author_user_id, author_type, author_name, body, created_at)
         VALUES ($1, $2, $3, 'client', $4, $5, $6)`,
        [`tmsg-${uuidv418()}`, ticket.id, req.user.id, req.user.name, parsed.data.body, nowIso]
      );
      await client.query(
        `UPDATE support_tickets
         SET status = CASE WHEN status IN ('answered', 'closed') THEN 'new' ELSE status END,
             unread_for_admin = TRUE,
             unread_for_client = FALSE,
             last_message_at = $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [nowIso, ticket.id]
      );
    });
    const updated = await getSupportTicketById(ticket.id);
    res.json({ success: true, ticket: updated });
  } catch (err) {
    console.error("[Support] Client reply error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438 \u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u044F" } });
  }
});

// server/routes/admin.ts
import { Router as Router23 } from "express";
import crypto3 from "crypto";
import bcrypt5 from "bcryptjs";
import { v4 as uuidv419 } from "uuid";
import * as XLSX from "xlsx";

// server/services/backups.ts
import fs2 from "fs";
import path2 from "path";
var BACKUPS_DIR = path2.resolve(process.cwd(), "backups");
var SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+\.(sqlite|json)$/;
function ensureBackupsDir() {
  if (!fs2.existsSync(BACKUPS_DIR)) {
    fs2.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
}
function resolveSafeBackupPath(filename) {
  const base = path2.basename(String(filename || "").trim());
  if (!SAFE_FILENAME_RE.test(base) || base.endsWith(".meta.json")) {
    throw new Error("\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u043E\u0435 \u0438\u043C\u044F \u0444\u0430\u0439\u043B\u0430 \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u043E\u0439 \u043A\u043E\u043F\u0438\u0438");
  }
  ensureBackupsDir();
  const resolved = path2.resolve(BACKUPS_DIR, base);
  if (!resolved.startsWith(BACKUPS_DIR + path2.sep)) {
    throw new Error("\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u043F\u0443\u0442\u044C \u043A \u0444\u0430\u0439\u043B\u0443 \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u043E\u0439 \u043A\u043E\u043F\u0438\u0438");
  }
  return resolved;
}
function getMetaPath(backupPath) {
  return `${backupPath}.meta.json`;
}
function writeBackupMeta(backupPath, meta) {
  try {
    fs2.writeFileSync(getMetaPath(backupPath), JSON.stringify(meta, null, 2), "utf8");
  } catch {
  }
}
function readBackupMeta(backupPath) {
  const metaPath = getMetaPath(backupPath);
  if (!fs2.existsSync(metaPath)) return {};
  try {
    return JSON.parse(fs2.readFileSync(metaPath, "utf8"));
  } catch {
    return {};
  }
}
async function createManualBackup(params) {
  ensureBackupsDir();
  const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
  const cleanPrefix = (params.prefix || "skladin").replace(/[^a-zA-Z0-9_-]/g, "");
  const cleanComment = (params.comment || "").trim().slice(0, 240);
  if (!db.isUsingPostgres()) {
    db.checkpointSqlite("TRUNCATE");
    const sourceSqlite = process.env.SQLITE_PATH ? path2.resolve(process.env.SQLITE_PATH) : path2.resolve(process.cwd(), "data", "pvz_relational.sqlite");
    if (!fs2.existsSync(sourceSqlite)) {
      throw new Error("\u0424\u0430\u0439\u043B \u0431\u0430\u0437\u044B \u0434\u0430\u043D\u043D\u044B\u0445 SQLite \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D");
    }
    const filename2 = `${cleanPrefix}_${stamp}.sqlite`;
    const destPath2 = resolveSafeBackupPath(filename2);
    fs2.copyFileSync(sourceSqlite, destPath2);
    const createdAt2 = (/* @__PURE__ */ new Date()).toISOString();
    writeBackupMeta(destPath2, {
      engine: "sqlite",
      createdAt: createdAt2,
      comment: cleanComment,
      createdBy: params.adminUserId || null
    });
    const stat2 = fs2.statSync(destPath2);
    return {
      filename: filename2,
      engine: "sqlite",
      sizeBytes: stat2.size,
      createdAt: createdAt2,
      comment: cleanComment,
      createdBy: params.adminUserId || null
    };
  }
  const tablesRes = await db.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename ASC"
  );
  const snapshot = {};
  for (const row of tablesRes.rows) {
    if (!/^[a-zA-Z0-9_]+$/.test(row.tablename)) continue;
    const dataRes = await db.query(`SELECT * FROM "${row.tablename}"`);
    snapshot[row.tablename] = dataRes.rows;
  }
  const filename = `${cleanPrefix}_${stamp}.json`;
  const destPath = resolveSafeBackupPath(filename);
  const createdAt = (/* @__PURE__ */ new Date()).toISOString();
  fs2.writeFileSync(
    destPath,
    JSON.stringify(
      {
        engine: "postgres",
        createdAt,
        comment: cleanComment,
        tables: snapshot
      },
      null,
      2
    ),
    "utf8"
  );
  writeBackupMeta(destPath, {
    engine: "postgres",
    createdAt,
    comment: cleanComment,
    createdBy: params.adminUserId || null
  });
  const stat = fs2.statSync(destPath);
  return {
    filename,
    engine: "postgres",
    sizeBytes: stat.size,
    createdAt,
    comment: cleanComment,
    createdBy: params.adminUserId || null
  };
}
function listBackups() {
  ensureBackupsDir();
  const entries = fs2.readdirSync(BACKUPS_DIR);
  const items = [];
  for (const name of entries) {
    if (!SAFE_FILENAME_RE.test(name) || name.endsWith(".meta.json")) continue;
    try {
      const fullPath = resolveSafeBackupPath(name);
      const stat = fs2.statSync(fullPath);
      if (!stat.isFile()) continue;
      const meta = readBackupMeta(fullPath);
      const engine = meta.engine === "postgres" || name.endsWith(".json") ? "postgres" : "sqlite";
      items.push({
        filename: name,
        engine,
        sizeBytes: stat.size,
        createdAt: meta.createdAt || stat.mtime.toISOString(),
        comment: meta.comment || "",
        createdBy: meta.createdBy || null
      });
    } catch {
    }
  }
  items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return items;
}
async function restoreFromBackup(filename, adminUserId) {
  const backupPath = resolveSafeBackupPath(filename);
  if (!fs2.existsSync(backupPath)) {
    throw new Error("\u0424\u0430\u0439\u043B \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u043E\u0439 \u043A\u043E\u043F\u0438\u0438 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D");
  }
  const safetyBackup = await createManualBackup({
    comment: `\u0421\u0442\u0440\u0430\u0445\u043E\u0432\u043E\u0447\u043D\u0430\u044F \u043A\u043E\u043F\u0438\u044F \u043F\u0435\u0440\u0435\u0434 \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435\u043C ${filename}`,
    adminUserId,
    prefix: "pre_restore"
  });
  if (filename.endsWith(".sqlite")) {
    if (db.isUsingPostgres()) {
      throw new Error("\u041D\u0435\u0432\u043E\u0437\u043C\u043E\u0436\u043D\u043E \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C SQLite-\u0441\u043D\u0438\u043C\u043E\u043A \u0432 \u0430\u043A\u0442\u0438\u0432\u043D\u0443\u044E \u0431\u0430\u0437\u0443 PostgreSQL");
    }
    await db.restoreSqliteFile(backupPath);
    return { safetyBackup, restoredFilename: filename };
  }
  const raw = JSON.parse(fs2.readFileSync(backupPath, "utf8"));
  const tables = raw?.tables || raw;
  if (!tables || typeof tables !== "object") {
    throw new Error("\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u0430\u044F \u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0430 JSON \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u043E\u0439 \u043A\u043E\u043F\u0438\u0438");
  }
  const orderedTables = Object.keys(tables).filter(
    (t) => /^[a-zA-Z0-9_]+$/.test(t) && t !== "schema_migrations"
  );
  await db.transaction(async (client) => {
    if (db.isUsingPostgres()) {
      await client.query("SET LOCAL session_replication_role = 'replica'");
      for (const tbl of orderedTables) {
        await client.query(`DELETE FROM "${tbl}"`);
      }
      for (const tbl of orderedTables) {
        const rows = Array.isArray(tables[tbl]) ? tables[tbl] : [];
        for (const row of rows) {
          const cols = Object.keys(row).filter((c) => /^[a-zA-Z0-9_]+$/.test(c));
          if (cols.length === 0) continue;
          const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(", ");
          await client.query(
            `INSERT INTO "${tbl}" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${placeholders})`,
            cols.map((c) => row[c])
          );
        }
      }
    } else {
      await client.query("PRAGMA foreign_keys = OFF");
      for (const tbl of orderedTables) {
        await client.query(`DELETE FROM "${tbl}"`);
      }
      for (const tbl of orderedTables) {
        const rows = Array.isArray(tables[tbl]) ? tables[tbl] : [];
        for (const row of rows) {
          const cols = Object.keys(row).filter((c) => /^[a-zA-Z0-9_]+$/.test(c));
          if (cols.length === 0) continue;
          const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(", ");
          await client.query(
            `INSERT OR IGNORE INTO "${tbl}" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${placeholders})`,
            cols.map((c) => row[c])
          );
        }
      }
      await client.query("PRAGMA foreign_keys = ON");
    }
  });
  return { safetyBackup, restoredFilename: filename };
}
function deleteBackupFile(filename) {
  const backupPath = resolveSafeBackupPath(filename);
  if (!fs2.existsSync(backupPath)) {
    throw new Error("\u0424\u0430\u0439\u043B \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u043E\u0439 \u043A\u043E\u043F\u0438\u0438 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D");
  }
  fs2.unlinkSync(backupPath);
  const metaPath = getMetaPath(backupPath);
  if (fs2.existsSync(metaPath)) {
    try {
      fs2.unlinkSync(metaPath);
    } catch {
    }
  }
}

// server/routes/admin.ts
var adminRouter = Router23();
var VALID_GRANT_DURATIONS = ["24h", "7d", "1m", "3m", "6m", "12m", "lifetime"];
function generateTempPassword(length = 10) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto3.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}
adminRouter.get("/bootstrap-status", async (_req, res) => {
  try {
    const countRes = await db.query(
      "SELECT COUNT(*) AS count FROM users WHERE platform_role = 'super_admin' AND status = 'active'"
    );
    const count = Number(countRes.rows[0]?.count || 0);
    res.json({ success: true, needsBootstrap: count === 0 });
  } catch (err) {
    console.error("[Admin] Bootstrap status error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438 \u0438\u043D\u0438\u0446\u0438\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u0438" } });
  }
});
adminRouter.post("/bootstrap-claim", async (req, res) => {
  try {
    const countRes = await db.query(
      "SELECT COUNT(*) AS count FROM users WHERE platform_role = 'super_admin' AND status = 'active'"
    );
    if (Number(countRes.rows[0]?.count || 0) > 0) {
      res.status(403).json({
        success: false,
        error: { code: "BOOTSTRAP_COMPLETED", message: "\u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446 \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B \u0443\u0436\u0435 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043D. \u0412\u044B\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u0432\u0445\u043E\u0434." }
      });
      return;
    }
    if (req.user) {
      if (req.user.role !== "manager") {
        res.status(403).json({
          success: false,
          error: { code: "FORBIDDEN", message: "\u0422\u043E\u043B\u044C\u043A\u043E \u0430\u043A\u043A\u0430\u0443\u043D\u0442 \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044F \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u043F\u043E\u0432\u044B\u0448\u0435\u043D \u0434\u043E \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430 \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B" }
        });
        return;
      }
      await db.query(
        "UPDATE users SET platform_role = 'super_admin', updated_at = CURRENT_TIMESTAMP WHERE id = $1",
        [req.user.id]
      );
      await logAdminAudit({
        req,
        adminUserId: req.user.id,
        category: "\u0421\u0438\u0441\u0442\u0435\u043C\u0430",
        action: "BOOTSTRAP_SUPER_ADMIN",
        entity: "user",
        entityId: req.user.id,
        oldValue: { platformRole: null },
        newValue: { platformRole: "super_admin" }
      });
      res.json({ success: true, mode: "promoted", platformRole: "super_admin" });
      return;
    }
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (name.length < 2 || !email.includes("@") || password.length < 8) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0438\u043C\u044F, \u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 Email \u0438 \u043F\u0430\u0440\u043E\u043B\u044C \u043D\u0435 \u043C\u0435\u043D\u0435\u0435 8 \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432" }
      });
      return;
    }
    const dup = await db.query(
      "SELECT id FROM users WHERE LOWER(login) = LOWER($1) OR LOWER(COALESCE(email, '')) = LOWER($1) LIMIT 1",
      [email]
    );
    if (dup.rows.length > 0) {
      res.status(409).json({
        success: false,
        error: { code: "ACCOUNT_EXISTS", message: "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C \u0441 \u0442\u0430\u043A\u0438\u043C Email \u0443\u0436\u0435 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u0435\u0442 \u2014 \u0432\u043E\u0439\u0434\u0438\u0442\u0435 \u0438 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0435 \u043F\u0440\u0430\u0432\u0430." }
      });
      return;
    }
    const userId = `adm-${uuidv419()}`;
    const salt = bcrypt5.genSaltSync(10);
    const passwordHash = bcrypt5.hashSync(password, salt);
    await db.query(
      `INSERT INTO users (id, login, email, password_hash, name, role, platform_role, status, is_part_time)
       VALUES ($1, $2, $2, $3, $4, 'manager', 'super_admin', 'active', FALSE)`,
      [userId, email, passwordHash, name]
    );
    const sessionToken = uuidv419();
    const tokenHash = hashSessionToken(sessionToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1e3).toISOString();
    await db.query(
      "INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)",
      [`sess-${uuidv419()}`, userId, tokenHash, expiresAt]
    );
    const isHttps = isSecureRequest(req);
    res.cookie("pvz_session", sessionToken, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? "none" : "lax",
      maxAge: 30 * 24 * 60 * 60 * 1e3,
      ...isHttps ? { partitioned: true } : {}
    });
    const csrfToken = setCsrfCookie(res, req);
    await logAdminAudit({
      req,
      adminUserId: userId,
      category: "\u0421\u0438\u0441\u0442\u0435\u043C\u0430",
      action: "BOOTSTRAP_CREATE_SUPER_ADMIN",
      entity: "user",
      entityId: userId,
      oldValue: null,
      newValue: { email, name, platformRole: "super_admin" }
    });
    res.status(201).json({
      success: true,
      mode: "created",
      token: sessionToken,
      csrfToken,
      platformRole: "super_admin"
    });
  } catch (err) {
    console.error("[Admin] Bootstrap claim error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0438\u043D\u0438\u0446\u0438\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u0438 \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430" } });
  }
});
adminRouter.get("/meta", requirePlatformRole(ALL_PLATFORM_ROLES), async (req, res) => {
  try {
    await syncContactLeadsToSupportTickets();
    const unreadRes = await db.query(
      "SELECT COUNT(*) AS count FROM support_tickets WHERE unread_for_admin = TRUE OR status = 'new'"
    );
    res.json({
      success: true,
      platformRole: req.user.platformRole,
      unreadTickets: Number(unreadRes.rows[0]?.count || 0),
      telegramConfigured: telegramService.isConfigured()
    });
  } catch (err) {
    console.error("[Admin] Meta error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u043C\u0435\u0442\u0430\u0434\u0430\u043D\u043D\u044B\u0445" } });
  }
});
adminRouter.get("/overview", requirePlatformRole(ALL_PLATFORM_ROLES), async (_req, res) => {
  try {
    await syncContactLeadsToSupportTickets();
    const now = /* @__PURE__ */ new Date();
    const sevenDaysLaterIso = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1e3).toISOString();
    const monthStartIso = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const [
      clientsRes,
      orgsRes,
      subsRes,
      revTotalRes,
      revMonthRes,
      pendingOrdersRes,
      ticketsRes,
      expiringRes,
      recentOrdersRes
    ] = await Promise.all([
      db.query(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'manager' AND platform_role IS NULL"
      ),
      db.query("SELECT COUNT(*) AS count FROM organizations"),
      db.query(
        "SELECT status, tariff_id FROM subscriptions"
      ),
      db.query(
        "SELECT COALESCE(SUM(amount_rub), 0) AS total FROM payments WHERE status = 'succeeded'"
      ),
      db.query(
        "SELECT COALESCE(SUM(amount_rub), 0) AS total FROM payments WHERE status = 'succeeded' AND COALESCE(paid_at, created_at) >= $1",
        [monthStartIso]
      ),
      db.query(
        "SELECT COUNT(*) AS count FROM payments WHERE status = 'pending'"
      ),
      db.query(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN unread_for_admin = TRUE OR status = 'new' THEN 1 ELSE 0 END) AS unread,
                SUM(CASE WHEN status IN ('new', 'in_progress') THEN 1 ELSE 0 END) AS open_count
         FROM support_tickets`
      ),
      db.query(
        `SELECT s.id, s.organization_id, o.name AS organization_name, u.name AS owner_name, u.email AS owner_email,
                s.tariff_id, s.status, s.trial_ends_at, s.current_period_end
         FROM subscriptions s
         JOIN organizations o ON o.id = s.organization_id
         LEFT JOIN users u ON u.id = o.owner_user_id
         WHERE (s.status = 'trial' AND s.trial_ends_at IS NOT NULL AND s.trial_ends_at <= $1 AND s.trial_ends_at >= $2)
            OR (s.status = 'active' AND s.current_period_end IS NOT NULL AND s.current_period_end <= $1 AND s.current_period_end >= $2)
         ORDER BY COALESCE(s.trial_ends_at, s.current_period_end) ASC
         LIMIT 25`,
        [sevenDaysLaterIso, now.toISOString()]
      ),
      db.query(
        `SELECT p.id, o.name AS organization_name, p.tariff_id, p.period_months, p.amount_rub,
                p.payment_method, p.status, p.invoice_number, p.created_at
         FROM payments p
         LEFT JOIN organizations o ON o.id = p.organization_id
         ORDER BY p.created_at DESC
         LIMIT 8`
      )
    ]);
    let activePaid = 0;
    let activeTrial = 0;
    let expiredReadonly = 0;
    const tariffDist = { start: 0, business: 0, maximum: 0 };
    for (const s of subsRes.rows) {
      if (s.status === "active") activePaid++;
      else if (s.status === "trial") activeTrial++;
      else if (s.status === "expired_readonly") expiredReadonly++;
      if (isValidTariffId(s.tariff_id) && s.status !== "expired_readonly") {
        tariffDist[s.tariff_id]++;
      }
    }
    res.json({
      success: true,
      kpis: {
        totalClients: Number(clientsRes.rows[0]?.count || 0),
        totalOrganizations: Number(orgsRes.rows[0]?.count || 0),
        activePaidSubscriptions: activePaid,
        activeTrials: activeTrial,
        expiredReadonly,
        totalRevenueRub: Number(revTotalRes.rows[0]?.total || 0),
        monthRevenueRub: Number(revMonthRes.rows[0]?.total || 0),
        pendingOrders: Number(pendingOrdersRes.rows[0]?.count || 0),
        openTickets: Number(ticketsRes.rows[0]?.open_count || 0),
        unreadTickets: Number(ticketsRes.rows[0]?.unread || 0)
      },
      tariffDistribution: [
        { id: "start", name: "\u0421\u0442\u0430\u0440\u0442", count: tariffDist.start, color: "#111111" },
        { id: "business", name: "\u0411\u0438\u0437\u043D\u0435\u0441", count: tariffDist.business, color: "#2f63ff" },
        { id: "maximum", name: "\u041C\u0430\u043A\u0441\u0438\u043C\u0443\u043C", count: tariffDist.maximum, color: "#16a34a" }
      ],
      expiringSoon: expiringRes.rows.map((r) => ({
        subscriptionId: r.id,
        organizationId: r.organization_id,
        organizationName: r.organization_name,
        ownerName: r.owner_name || "\u2014",
        ownerEmail: r.owner_email || "",
        tariffId: r.tariff_id,
        status: r.status,
        endsAt: r.status === "trial" ? r.trial_ends_at : r.current_period_end
      })),
      recentOrders: recentOrdersRes.rows.map((r) => ({
        id: r.id,
        organizationName: r.organization_name || "\u041E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044F",
        tariffId: r.tariff_id,
        periodMonths: Number(r.period_months || 1),
        amountRub: Number(r.amount_rub || 0),
        paymentMethod: r.payment_method,
        status: r.status,
        invoiceNumber: r.invoice_number || null,
        createdAt: new Date(r.created_at).toISOString()
      })),
      telegramStatus: {
        configured: telegramService.isConfigured(),
        hasToken: Boolean(process.env.TELEGRAM_BOT_TOKEN),
        hasChatId: Boolean(process.env.MANAGER_TELEGRAM_ID)
      }
    });
  } catch (err) {
    console.error("[Admin] Overview error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u043E\u0431\u0437\u043E\u0440\u0430" } });
  }
});
adminRouter.post("/telegram/test", requirePlatformRole(["super_admin", "admin", "manager"]), async (req, res) => {
  try {
    if (!telegramService.isConfigured()) {
      res.status(400).json({
        success: false,
        error: { code: "TELEGRAM_NOT_CONFIGURED", message: "\u0417\u0430\u0434\u0430\u0439\u0442\u0435 TELEGRAM_BOT_TOKEN \u0438 MANAGER_TELEGRAM_ID \u0432 .env \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0435." }
      });
      return;
    }
    const result = await telegramService.sendMessage(
      `\u2705 *SKLADIN Admin: \u0442\u0435\u0441\u0442 \u0441\u0432\u044F\u0437\u0438*
\u0418\u043D\u0438\u0446\u0438\u0430\u0442\u043E\u0440: ${req.user.name}
\u0412\u0440\u0435\u043C\u044F: ${(/* @__PURE__ */ new Date()).toLocaleString("ru-RU", { timeZone: "Europe/Moscow" })} \u041C\u0421\u041A`
    );
    if (!result.success) {
      res.status(502).json({ success: false, error: { code: "TELEGRAM_ERROR", message: result.error || "\u041E\u0448\u0438\u0431\u043A\u0430 Telegram API" } });
      return;
    }
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u0421\u0438\u0441\u0442\u0435\u043C\u0430",
      action: "TELEGRAM_TEST",
      entity: "telegram",
      details: { ok: true }
    });
    res.json({ success: true, message: "\u0422\u0435\u0441\u0442\u043E\u0432\u043E\u0435 \u0443\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u0435 \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u043E \u0432 Telegram" });
  } catch (err) {
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: err.message } });
  }
});
adminRouter.post("/telegram/report", requirePlatformRole(["super_admin", "admin", "manager"]), async (req, res) => {
  try {
    if (!telegramService.isConfigured()) {
      res.status(400).json({
        success: false,
        error: { code: "TELEGRAM_NOT_CONFIGURED", message: "\u0417\u0430\u0434\u0430\u0439\u0442\u0435 TELEGRAM_BOT_TOKEN \u0438 MANAGER_TELEGRAM_ID \u0432 .env \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0435." }
      });
      return;
    }
    const [orgsRes, activeRes, trialRes, revRes, ticketRes] = await Promise.all([
      db.query("SELECT COUNT(*) AS c FROM organizations"),
      db.query("SELECT COUNT(*) AS c FROM subscriptions WHERE status = 'active'"),
      db.query("SELECT COUNT(*) AS c FROM subscriptions WHERE status = 'trial'"),
      db.query("SELECT COALESCE(SUM(amount_rub), 0) AS total FROM payments WHERE status = 'succeeded'"),
      db.query("SELECT COUNT(*) AS c FROM support_tickets WHERE unread_for_admin = TRUE OR status = 'new'")
    ]);
    const msg = [
      `\u{1F4CA} *\u0421\u0432\u043E\u0434\u043A\u0430 \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B SKLADIN*`,
      `\u{1F3E2} \u041E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u0439: *${Number(orgsRes.rows[0]?.c || 0)}*`,
      `\u{1F48E} \u041F\u043B\u0430\u0442\u043D\u044B\u0445 \u043F\u043E\u0434\u043F\u0438\u0441\u043E\u043A: *${Number(activeRes.rows[0]?.c || 0)}*`,
      `\u23F3 \u041D\u0430 \u0442\u0440\u0438\u0430\u043B\u0435: *${Number(trialRes.rows[0]?.c || 0)}*`,
      `\u{1F4B0} \u0412\u044B\u0440\u0443\u0447\u043A\u0430 \u0432\u0441\u0435\u0433\u043E: *${Number(revRes.rows[0]?.total || 0).toLocaleString("ru-RU")} \u20BD*`,
      `\u{1F198} \u041D\u0435\u043F\u0440\u043E\u0447\u0438\u0442\u0430\u043D\u043D\u044B\u0445 \u0442\u0438\u043A\u0435\u0442\u043E\u0432: *${Number(ticketRes.rows[0]?.c || 0)}*`
    ].join("\n");
    const result = await telegramService.sendMessage(msg);
    if (!result.success) {
      res.status(502).json({ success: false, error: { code: "TELEGRAM_ERROR", message: result.error || "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438 \u0432 Telegram" } });
      return;
    }
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u0421\u0438\u0441\u0442\u0435\u043C\u0430",
      action: "TELEGRAM_SUMMARY_REPORT",
      entity: "telegram",
      details: { sent: true }
    });
    res.json({ success: true, message: "\u0421\u0432\u043E\u0434\u043A\u0430 \u043F\u043E \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u0435 \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0430 \u0432 Telegram" });
  } catch (err) {
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: err.message } });
  }
});
adminRouter.get("/users", requirePlatformRole(["super_admin", "admin", "manager", "support"]), async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const statusFilter = String(req.query.status || "all").trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(10, Number(req.query.limit || 50)));
    const offset = (page - 1) * limit;
    const conditions = ["(u.role = 'manager' OR u.platform_role IS NOT NULL)"];
    const params = [];
    let paramIdx = 1;
    if (search) {
      const pattern = `%${search.toLowerCase()}%`;
      conditions.push(
        `(LOWER(u.name) LIKE $${paramIdx} OR LOWER(COALESCE(u.email, '')) LIKE $${paramIdx} OR LOWER(u.login) LIKE $${paramIdx} OR LOWER(COALESCE(u.phone, '')) LIKE $${paramIdx} OR LOWER(COALESCE(o.name, '')) LIKE $${paramIdx})`
      );
      params.push(pattern);
      paramIdx++;
    }
    if (statusFilter === "trial") {
      conditions.push("s.status = 'trial'");
    } else if (statusFilter === "active") {
      conditions.push("s.status = 'active'");
    } else if (statusFilter === "expired_readonly") {
      conditions.push("s.status = 'expired_readonly'");
    } else if (statusFilter === "none") {
      conditions.push("s.id IS NULL");
    } else if (statusFilter === "platform") {
      conditions.push("u.platform_role IS NOT NULL");
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const countRes = await db.query(
      `SELECT COUNT(*) AS count
       FROM users u
       LEFT JOIN organizations o ON o.id = u.active_organization_id
       LEFT JOIN subscriptions s ON s.organization_id = o.id
       ${whereSql}`,
      params
    );
    const total = Number(countRes.rows[0]?.count || 0);
    const rowsRes = await db.query(
      `SELECT u.id, u.login, u.email, u.phone, u.name, u.role, u.platform_role, u.status,
              u.active_organization_id, o.name AS organization_name, o.inn AS organization_inn,
              s.id AS sub_id, s.tariff_id AS sub_tariff_id, s.status AS sub_status,
              s.billing_period_months AS sub_period_months, s.trial_ends_at, s.current_period_end,
              u.created_at
       FROM users u
       LEFT JOIN organizations o ON o.id = u.active_organization_id
       LEFT JOIN subscriptions s ON s.organization_id = o.id
       ${whereSql}
       ORDER BY u.created_at DESC
       LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
      [...params, limit, offset]
    );
    res.json({
      success: true,
      users: rowsRes.rows.map((r) => ({
        id: r.id,
        login: r.login,
        email: r.email || null,
        phone: r.phone || null,
        name: r.name,
        role: r.role,
        platformRole: r.platform_role || null,
        status: r.status,
        organizationId: r.active_organization_id || null,
        organizationName: r.organization_name || null,
        organizationInn: r.organization_inn || null,
        subscription: r.sub_id ? {
          id: r.sub_id,
          tariffId: r.sub_tariff_id,
          status: r.sub_status,
          periodMonths: Number(r.sub_period_months || 1),
          endsAt: r.sub_status === "trial" ? r.trial_ends_at : r.current_period_end
        } : null,
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : (/* @__PURE__ */ new Date()).toISOString()
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (err) {
    console.error("[Admin] List users error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0441\u043F\u0438\u0441\u043A\u0430 \u043A\u043B\u0438\u0435\u043D\u0442\u043E\u0432" } });
  }
});
adminRouter.get("/users/:id", requirePlatformRole(["super_admin", "admin", "manager", "support"]), async (req, res) => {
  try {
    const userRes = await db.query(
      `SELECT id, login, email, phone, name, role, platform_role, status, active_organization_id, created_at
       FROM users WHERE id = $1`,
      [req.params.id]
    );
    if (userRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" } });
      return;
    }
    const u = userRes.rows[0];
    let organization = null;
    let subscription = null;
    let usage = null;
    let history = [];
    let payments = [];
    if (u.active_organization_id) {
      const [orgRes, subInfo, orgUsage, histRes, payRes] = await Promise.all([
        db.query("SELECT id, name, inn, timezone, created_at FROM organizations WHERE id = $1", [u.active_organization_id]),
        getOrganizationSubscription(u.active_organization_id),
        getOrganizationUsage(u.active_organization_id),
        db.query(
          "SELECT id, previous_status, new_status, tariff_id, billing_period_months, reason, created_at FROM subscription_history WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 20",
          [u.active_organization_id]
        ),
        db.query(
          "SELECT id, tariff_id, period_months, amount_rub, payment_method, status, invoice_number, promo_code, created_at, paid_at FROM payments WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 20",
          [u.active_organization_id]
        )
      ]);
      organization = orgRes.rows[0] || null;
      subscription = subInfo;
      usage = orgUsage;
      history = histRes.rows;
      payments = payRes.rows;
    }
    res.json({
      success: true,
      user: {
        id: u.id,
        login: u.login,
        email: u.email || null,
        phone: u.phone || null,
        name: u.name,
        role: u.role,
        platformRole: u.platform_role || null,
        status: u.status,
        organizationId: u.active_organization_id || null,
        createdAt: new Date(u.created_at).toISOString()
      },
      organization,
      subscription,
      usage,
      subscriptionHistory: history,
      payments
    });
  } catch (err) {
    console.error("[Admin] User detail error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438 \u043A\u043B\u0438\u0435\u043D\u0442\u0430" } });
  }
});
adminRouter.post("/users", requirePlatformRole(["super_admin", "admin", "manager"]), async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const phone = req.body?.phone ? normalizePhone(String(req.body.phone)) : "";
    const password = String(req.body?.password || "").trim() || generateTempPassword(10);
    const organizationName = String(req.body?.organizationName || "").trim() || `\u041E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044F ${name}`;
    const inn = req.body?.inn ? String(req.body.inn).trim().slice(0, 20) : void 0;
    const tariffId = isValidTariffId(req.body?.tariffId) ? req.body.tariffId : "business";
    const initialPlanDuration = String(req.body?.durationKey || "trial");
    if (name.length < 2 || !email && !phone) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0424\u0418\u041E \u043A\u043B\u0438\u0435\u043D\u0442\u0430 \u0438 Email \u0438\u043B\u0438 \u0442\u0435\u043B\u0435\u0444\u043E\u043D" }
      });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "\u041F\u0430\u0440\u043E\u043B\u044C \u0434\u043E\u043B\u0436\u0435\u043D \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u043C\u0438\u043D\u0438\u043C\u0443\u043C 6 \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432" }
      });
      return;
    }
    const loginValue = phone || email;
    const dupRes = await db.query(
      `SELECT id FROM users
       WHERE LOWER(login) = LOWER($1)
          OR ($2 <> '' AND LOWER(COALESCE(email, '')) = LOWER($2))
          OR ($3 <> '' AND COALESCE(phone, '') = $3)
       LIMIT 1`,
      [loginValue, email, phone]
    );
    if (dupRes.rows.length > 0) {
      res.status(409).json({
        success: false,
        error: { code: "ACCOUNT_EXISTS", message: "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C \u0441 \u0442\u0430\u043A\u0438\u043C Email, \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u043E\u043C \u0438\u043B\u0438 \u043B\u043E\u0433\u0438\u043D\u043E\u043C \u0443\u0436\u0435 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u0435\u0442" }
      });
      return;
    }
    const userId = `mgr-${uuidv419()}`;
    const salt = bcrypt5.genSaltSync(10);
    const passwordHash = bcrypt5.hashSync(password, salt);
    await db.query(
      `INSERT INTO users (id, login, email, phone, password_hash, name, role, status, is_part_time, position)
       VALUES ($1, $2, $3, $4, $5, $6, 'manager', 'active', FALSE, '\u041D\u0430\u0447\u0430\u043B\u044C\u043D\u0438\u043A \u0441\u043A\u043B\u0430\u0434\u0430')`,
      [userId, loginValue, email || null, phone || null, passwordHash, name]
    );
    const { organization } = await createOrganizationWithTrial({
      ownerUserId: userId,
      name: organizationName,
      inn,
      selectedTariffId: tariffId,
      selectedPeriodMonths: 3
    });
    if (initialPlanDuration === "none") {
      await revokeSubscription({ organizationId: organization.id, actorUserId: req.user.id, reason: "ADMIN_CREATE_NO_SUB" });
    } else if (VALID_GRANT_DURATIONS.includes(initialPlanDuration)) {
      await grantManualSubscription({
        organizationId: organization.id,
        tariffId,
        durationKey: initialPlanDuration,
        actorUserId: req.user.id,
        reason: "ADMIN_USER_CREATE_GRANT"
      });
    }
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C",
      action: "ADMIN_CREATE_CLIENT",
      entity: "user",
      entityId: userId,
      organizationId: organization.id,
      oldValue: null,
      newValue: {
        name,
        email: email || null,
        phone: phone || null,
        organizationName,
        tariffId,
        initialPlanDuration,
        passwordHash: "seeded"
      }
    });
    res.status(201).json({
      success: true,
      userId,
      organizationId: organization.id,
      temporaryPassword: password
    });
  } catch (err) {
    console.error("[Admin] Create user error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u044F \u043A\u043B\u0438\u0435\u043D\u0442\u0430" } });
  }
});
adminRouter.patch("/users/:id", requirePlatformRole(["super_admin", "admin", "manager"]), async (req, res) => {
  try {
    const existingRes = await db.query(
      "SELECT id, name, email, phone, status, platform_role, active_organization_id FROM users WHERE id = $1",
      [req.params.id]
    );
    if (existingRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" } });
      return;
    }
    const prev = existingRes.rows[0];
    const nextName = req.body?.name !== void 0 ? String(req.body.name).trim() : prev.name;
    const nextEmail = req.body?.email !== void 0 ? String(req.body.email).trim().toLowerCase() || null : prev.email || null;
    const nextPhone = req.body?.phone !== void 0 ? String(req.body.phone).trim() ? normalizePhone(String(req.body.phone)) : null : prev.phone || null;
    const nextStatus = ["active", "blocked", "archived"].includes(String(req.body?.status)) ? String(req.body.status) : prev.status;
    let nextPlatformRole = prev.platform_role || null;
    if (req.body?.platformRole !== void 0) {
      const requestedRole = req.body.platformRole === null || req.body.platformRole === "" ? null : String(req.body.platformRole);
      if (requestedRole !== nextPlatformRole) {
        if (req.user.platformRole !== "super_admin") {
          res.status(403).json({
            success: false,
            error: { code: "FORBIDDEN", message: "\u041D\u0430\u0437\u043D\u0430\u0447\u0430\u0442\u044C \u0438\u043B\u0438 \u0438\u0437\u043C\u0435\u043D\u044F\u0442\u044C \u0440\u043E\u043B\u044C \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B \u043C\u043E\u0436\u0435\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446 (super_admin)" }
          });
          return;
        }
        if (requestedRole !== null && !isValidPlatformRole(requestedRole)) {
          res.status(400).json({
            success: false,
            error: { code: "VALIDATION_ERROR", message: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u0430\u044F \u0440\u043E\u043B\u044C \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B" }
          });
          return;
        }
        if (prev.platform_role === "super_admin" && requestedRole !== "super_admin") {
          const saCount = await db.query(
            "SELECT COUNT(*) AS c FROM users WHERE platform_role = 'super_admin' AND status = 'active'"
          );
          if (Number(saCount.rows[0]?.c || 0) <= 1) {
            res.status(400).json({
              success: false,
              error: { code: "LAST_SUPER_ADMIN", message: "\u041D\u0435\u043B\u044C\u0437\u044F \u0441\u043D\u044F\u0442\u044C \u0440\u043E\u043B\u044C \u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0435\u0433\u043E \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430 \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B (super_admin)" }
            });
            return;
          }
        }
        nextPlatformRole = requestedRole;
      }
    }
    await db.query(
      `UPDATE users
       SET name = $1, email = $2, phone = $3, status = $4, platform_role = $5, updated_at = CURRENT_TIMESTAMP
       WHERE id = $6`,
      [nextName, nextEmail, nextPhone, nextStatus, nextPlatformRole, prev.id]
    );
    if (nextStatus !== "active") {
      await db.query("DELETE FROM sessions WHERE user_id = $1", [prev.id]);
    }
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C",
      action: "ADMIN_UPDATE_USER",
      entity: "user",
      entityId: prev.id,
      organizationId: prev.active_organization_id || null,
      oldValue: {
        name: prev.name,
        email: prev.email || null,
        phone: prev.phone || null,
        status: prev.status,
        platformRole: prev.platform_role || null
      },
      newValue: {
        name: nextName,
        email: nextEmail,
        phone: nextPhone,
        status: nextStatus,
        platformRole: nextPlatformRole
      }
    });
    res.json({ success: true });
  } catch (err) {
    console.error("[Admin] Update user error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u043F\u0440\u043E\u0444\u0438\u043B\u044F" } });
  }
});
adminRouter.post("/users/:id/reset-password", requirePlatformRole(["super_admin", "admin", "manager"]), async (req, res) => {
  try {
    const userRes = await db.query(
      "SELECT id, name, email, active_organization_id, platform_role FROM users WHERE id = $1",
      [req.params.id]
    );
    if (userRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" } });
      return;
    }
    const target = userRes.rows[0];
    if (target.platform_role === "super_admin" && req.user.platformRole !== "super_admin") {
      res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043E\u0447\u043D\u043E \u043F\u0440\u0430\u0432" } });
      return;
    }
    const customPassword = req.body?.newPassword ? String(req.body.newPassword).trim() : "";
    if (customPassword && customPassword.length < 6) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "\u041F\u0430\u0440\u043E\u043B\u044C \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u043D\u0435 \u043A\u043E\u0440\u043E\u0447\u0435 6 \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432" } });
      return;
    }
    const tempPassword = customPassword || generateTempPassword(10);
    const salt = bcrypt5.genSaltSync(10);
    const passwordHash = bcrypt5.hashSync(tempPassword, salt);
    await db.query(
      "UPDATE users SET password_hash = $1, password_plain = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
      [passwordHash, target.id]
    );
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C",
      action: "ADMIN_RESET_TEMP_PASSWORD",
      entity: "user",
      entityId: target.id,
      organizationId: target.active_organization_id || null,
      oldValue: { passwordHash: "previous" },
      newValue: { passwordHash: "rotated" }
    });
    res.json({
      success: true,
      temporaryPassword: tempPassword,
      userName: target.name,
      email: target.email || null
    });
  } catch (err) {
    console.error("[Admin] Reset password error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u0431\u0440\u043E\u0441\u0430 \u043F\u0430\u0440\u043E\u043B\u044F" } });
  }
});
adminRouter.post("/subscriptions/grant", requirePlatformRole(["super_admin", "admin", "manager"]), async (req, res) => {
  try {
    const emailOrLogin = String(req.body?.emailOrLogin || "").trim();
    const userIdParam = String(req.body?.userId || "").trim();
    const orgIdParam = String(req.body?.organizationId || "").trim();
    const tariffId = isValidTariffId(req.body?.tariffId) ? req.body.tariffId : "business";
    const durationKey = String(req.body?.durationKey || "1m");
    if (!VALID_GRANT_DURATIONS.includes(durationKey)) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u0441\u0440\u043E\u043A \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0438" } });
      return;
    }
    let targetOrgId = orgIdParam;
    let targetUserId = userIdParam;
    let targetEmail = "";
    let targetUserName = "";
    if (!targetOrgId) {
      let userRow;
      if (targetUserId) {
        const r = await db.query(
          "SELECT id, name, email, active_organization_id FROM users WHERE id = $1 LIMIT 1",
          [targetUserId]
        );
        userRow = r.rows[0];
      } else if (emailOrLogin) {
        const normalized = normalizePhone(emailOrLogin);
        const r = await db.query(
          `SELECT id, name, email, active_organization_id FROM users
           WHERE LOWER(COALESCE(email, '')) = LOWER($1)
              OR LOWER(login) = LOWER($1)
              OR COALESCE(phone, '') = $2
           LIMIT 1`,
          [emailOrLogin, normalized]
        );
        userRow = r.rows[0];
      }
      if (!userRow) {
        res.status(404).json({
          success: false,
          error: { code: "USER_NOT_FOUND", message: "\u041A\u043B\u0438\u0435\u043D\u0442 \u0441 \u0442\u0430\u043A\u0438\u043C Email \u0438\u043B\u0438 \u043B\u043E\u0433\u0438\u043D\u043E\u043C \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" }
        });
        return;
      }
      targetUserId = userRow.id;
      targetEmail = userRow.email || "";
      targetUserName = userRow.name;
      targetOrgId = userRow.active_organization_id || "";
      if (!targetOrgId) {
        const created = await createOrganizationWithTrial({
          ownerUserId: userRow.id,
          name: `\u041E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044F ${userRow.name}`,
          selectedTariffId: tariffId,
          selectedPeriodMonths: 1
        });
        targetOrgId = created.organization.id;
      }
    }
    const { previous, current } = await grantManualSubscription({
      organizationId: targetOrgId,
      tariffId,
      durationKey,
      actorUserId: req.user.id
    });
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u041F\u043E\u0434\u043F\u0438\u0441\u043A\u0438",
      action: "ADMIN_GRANT_SUBSCRIPTION",
      entity: "subscription",
      entityId: current.id,
      organizationId: targetOrgId,
      oldValue: previous ? {
        status: previous.status,
        tariffId: previous.tariffId,
        endsAt: previous.status === "trial" ? previous.trialEndsAt : previous.currentPeriodEnd
      } : null,
      newValue: {
        status: current.status,
        tariffId: current.tariffId,
        durationKey,
        endsAt: current.currentPeriodEnd
      },
      details: { targetUserId, targetEmail, targetUserName }
    });
    res.json({ success: true, subscription: current });
  } catch (err) {
    console.error("[Admin] Grant subscription error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0432\u044B\u0434\u0430\u0447\u0438 \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0438" } });
  }
});
adminRouter.post("/subscriptions/revoke", requirePlatformRole(["super_admin", "admin", "manager"]), async (req, res) => {
  try {
    const organizationId = String(req.body?.organizationId || "").trim();
    if (!organizationId) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 organizationId" } });
      return;
    }
    const { previous, current } = await revokeSubscription({
      organizationId,
      actorUserId: req.user.id
    });
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u041F\u043E\u0434\u043F\u0438\u0441\u043A\u0438",
      action: "ADMIN_REVOKE_SUBSCRIPTION",
      entity: "subscription",
      entityId: current?.id || previous?.id || null,
      organizationId,
      oldValue: previous ? { status: previous.status, tariffId: previous.tariffId, endsAt: previous.currentPeriodEnd || previous.trialEndsAt } : null,
      newValue: current ? { status: current.status, tariffId: current.tariffId } : null
    });
    res.json({ success: true, subscription: current });
  } catch (err) {
    console.error("[Admin] Revoke subscription error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u0437\u044B\u0432\u0430 \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0438" } });
  }
});
adminRouter.get("/orders", requirePlatformRole(["super_admin", "admin", "manager", "pricing_manager"]), async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const statusFilter = String(req.query.status || "all").trim();
    const methodFilter = String(req.query.method || "all").trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(10, Number(req.query.limit || 50)));
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];
    let paramIdx = 1;
    if (search) {
      const pattern = `%${search.toLowerCase()}%`;
      conditions.push(
        `(LOWER(p.id) LIKE $${paramIdx} OR LOWER(COALESCE(p.invoice_number, '')) LIKE $${paramIdx} OR LOWER(COALESCE(o.name, '')) LIKE $${paramIdx} OR LOWER(COALESCE(u.email, '')) LIKE $${paramIdx} OR LOWER(COALESCE(u.name, '')) LIKE $${paramIdx})`
      );
      params.push(pattern);
      paramIdx++;
    }
    if (statusFilter !== "all") {
      conditions.push(`p.status = $${paramIdx}`);
      params.push(statusFilter);
      paramIdx++;
    }
    if (methodFilter !== "all") {
      conditions.push(`p.payment_method = $${paramIdx}`);
      params.push(methodFilter);
      paramIdx++;
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const [countRes, statsRes, rowsRes] = await Promise.all([
      db.query(
        `SELECT COUNT(*) AS count
         FROM payments p
         LEFT JOIN organizations o ON o.id = p.organization_id
         LEFT JOIN users u ON u.id = p.user_id
         ${whereSql}`,
        params
      ),
      db.query(
        `SELECT COUNT(*) AS total_orders,
                SUM(CASE WHEN status = 'succeeded' THEN 1 ELSE 0 END) AS succeeded_orders,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_orders,
                COALESCE(SUM(CASE WHEN status = 'succeeded' THEN amount_rub ELSE 0 END), 0) AS total_revenue,
                COALESCE(SUM(CASE WHEN status = 'pending' THEN amount_rub ELSE 0 END), 0) AS pending_revenue
         FROM payments`
      ),
      db.query(
        `SELECT p.*, o.name AS organization_name, u.name AS user_name, u.email AS user_email
         FROM payments p
         LEFT JOIN organizations o ON o.id = p.organization_id
         LEFT JOIN users u ON u.id = p.user_id
         ${whereSql}
         ORDER BY p.created_at DESC
         LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset]
      )
    ]);
    const total = Number(countRes.rows[0]?.count || 0);
    const st = statsRes.rows[0];
    const totalAll = Number(st?.total_orders || 0);
    const succeededAll = Number(st?.succeeded_orders || 0);
    res.json({
      success: true,
      stats: {
        totalOrders: totalAll,
        succeededOrders: succeededAll,
        pendingOrders: Number(st?.pending_orders || 0),
        conversionPercent: totalAll > 0 ? Math.round(succeededAll / totalAll * 100) : 0,
        totalRevenueRub: Number(st?.total_revenue || 0),
        pendingRevenueRub: Number(st?.pending_revenue || 0)
      },
      orders: rowsRes.rows.map((r) => {
        let reqs = null;
        if (r.company_requisites) {
          try {
            reqs = JSON.parse(r.company_requisites);
          } catch {
          }
        }
        return {
          id: r.id,
          organizationId: r.organization_id,
          organizationName: r.organization_name || "\u041E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044F",
          userId: r.user_id || null,
          userName: r.user_name || "\u2014",
          userEmail: r.user_email || "",
          tariffId: r.tariff_id,
          periodMonths: Number(r.period_months || 1),
          discountPercent: Number(r.discount_percent || 0),
          amountRub: Number(r.amount_rub || 0),
          promoCode: r.promo_code || null,
          promoDiscountRub: Number(r.promo_discount_rub || 0),
          paymentMethod: r.payment_method,
          provider: r.provider,
          status: r.status,
          invoiceNumber: r.invoice_number || null,
          companyRequisites: reqs,
          createdAt: new Date(r.created_at).toISOString(),
          paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : null
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (err) {
    console.error("[Admin] List orders error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0437\u0430\u043A\u0430\u0437\u043E\u0432 \u0438 \u0441\u0447\u0435\u0442\u043E\u0432" } });
  }
});
adminRouter.post("/orders/:id/confirm", requirePlatformRole(["super_admin", "admin", "manager"]), async (req, res) => {
  try {
    const payRes = await db.query(
      "SELECT id, organization_id, tariff_id, period_months, amount_rub, status, invoice_number FROM payments WHERE id = $1",
      [req.params.id]
    );
    if (payRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0417\u0430\u043A\u0430\u0437 \u0438\u043B\u0438 \u0441\u0447\u0451\u0442 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" } });
      return;
    }
    const order = payRes.rows[0];
    if (order.status === "succeeded") {
      res.status(400).json({ success: false, error: { code: "ALREADY_PAID", message: "\u042D\u0442\u043E\u0442 \u043F\u043B\u0430\u0442\u0451\u0436 \u0443\u0436\u0435 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043D" } });
      return;
    }
    const paidAt = (/* @__PURE__ */ new Date()).toISOString();
    await db.query(
      "UPDATE payments SET status = 'succeeded', paid_at = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
      [paidAt, order.id]
    );
    const sub = await activatePaidSubscription({
      organizationId: order.organization_id,
      tariffId: isValidTariffId(order.tariff_id) ? order.tariff_id : "business",
      periodMonths: normalizeBillingPeriod(order.period_months),
      actorUserId: req.user.id,
      reason: `ADMIN_CONFIRMED_${order.invoice_number || order.id}`
    });
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u041E\u043F\u043B\u0430\u0442\u0430/\u0417\u0430\u043A\u0430\u0437",
      action: "ADMIN_CONFIRM_ORDER",
      entity: "payment",
      entityId: order.id,
      organizationId: order.organization_id,
      oldValue: { status: order.status },
      newValue: { status: "succeeded", paidAt, subscriptionStatus: sub?.status, subscriptionEndsAt: sub?.currentPeriodEnd }
    });
    res.json({ success: true, subscription: sub });
  } catch (err) {
    console.error("[Admin] Confirm order error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u044F \u043E\u043F\u043B\u0430\u0442\u044B" } });
  }
});
adminRouter.post("/orders/:id/cancel", requirePlatformRole(["super_admin", "admin", "manager"]), async (req, res) => {
  try {
    const payRes = await db.query(
      "SELECT id, organization_id, status FROM payments WHERE id = $1",
      [req.params.id]
    );
    if (payRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0417\u0430\u043A\u0430\u0437 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" } });
      return;
    }
    const order = payRes.rows[0];
    if (order.status === "succeeded") {
      res.status(400).json({ success: false, error: { code: "CANNOT_CANCEL_PAID", message: "\u041D\u0435\u043B\u044C\u0437\u044F \u043E\u0442\u043C\u0435\u043D\u0438\u0442\u044C \u0443\u0436\u0435 \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u043D\u044B\u0439 \u0437\u0430\u043A\u0430\u0437" } });
      return;
    }
    await db.query(
      "UPDATE payments SET status = 'canceled', updated_at = CURRENT_TIMESTAMP WHERE id = $1",
      [order.id]
    );
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u041E\u043F\u043B\u0430\u0442\u0430/\u0417\u0430\u043A\u0430\u0437",
      action: "ADMIN_CANCEL_ORDER",
      entity: "payment",
      entityId: order.id,
      organizationId: order.organization_id,
      oldValue: { status: order.status },
      newValue: { status: "canceled" }
    });
    res.json({ success: true });
  } catch (err) {
    console.error("[Admin] Cancel order error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043C\u0435\u043D\u044B \u0437\u0430\u043A\u0430\u0437\u0430" } });
  }
});
adminRouter.get("/orders/export.xlsx", requirePlatformRole(["super_admin", "admin", "manager", "pricing_manager"]), async (_req, res) => {
  try {
    const rowsRes = await db.query(
      `SELECT p.id, p.invoice_number, o.name AS organization_name, u.name AS user_name, u.email AS user_email,
              p.tariff_id, p.period_months, p.discount_percent, p.promo_code, p.promo_discount_rub,
              p.amount_rub, p.payment_method, p.provider, p.status, p.created_at, p.paid_at
       FROM payments p
       LEFT JOIN organizations o ON o.id = p.organization_id
       LEFT JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC
       LIMIT 5000`
    );
    const sheetRows = rowsRes.rows.map((r) => ({
      "ID \u043F\u043B\u0430\u0442\u0435\u0436\u0430": r.id,
      "\u041D\u043E\u043C\u0435\u0440 \u0441\u0447\u0451\u0442\u0430": r.invoice_number || "",
      \u041E\u0440\u0433\u0430\u043D\u0438\u0437\u0430\u0446\u0438\u044F: r.organization_name || "",
      \u041A\u043B\u0438\u0435\u043D\u0442: r.user_name || "",
      Email: r.user_email || "",
      \u0422\u0430\u0440\u0438\u0444: r.tariff_id,
      "\u041F\u0435\u0440\u0438\u043E\u0434 (\u043C\u0435\u0441.)": Number(r.period_months || 1),
      "\u0421\u043A\u0438\u0434\u043A\u0430 \u043F\u0435\u0440\u0438\u043E\u0434\u0430 (%)": Number(r.discount_percent || 0),
      \u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434: r.promo_code || "",
      "\u0421\u043A\u0438\u0434\u043A\u0430 \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430 (\u20BD)": Number(r.promo_discount_rub || 0),
      "\u0421\u0443\u043C\u043C\u0430 (\u20BD)": Number(r.amount_rub || 0),
      \u0421\u043F\u043E\u0441\u043E\u0431: r.payment_method,
      \u041F\u0440\u043E\u0432\u0430\u0439\u0434\u0435\u0440: r.provider,
      \u0421\u0442\u0430\u0442\u0443\u0441: r.status,
      \u0421\u043E\u0437\u0434\u0430\u043D: r.created_at ? new Date(r.created_at).toLocaleString("ru-RU") : "",
      \u041E\u043F\u043B\u0430\u0447\u0435\u043D: r.paid_at ? new Date(r.paid_at).toLocaleString("ru-RU") : ""
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sheetRows.length > 0 ? sheetRows : [{ \u0421\u0442\u0430\u0442\u0443\u0441: "\u041D\u0435\u0442 \u0434\u0430\u043D\u043D\u044B\u0445" }]);
    XLSX.utils.book_append_sheet(wb, ws, "\u0417\u0430\u043A\u0430\u0437\u044B \u0438 \u0441\u0447\u0435\u0442\u0430");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="SKLADIN_Orders_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.xlsx"`);
    res.send(buf);
  } catch (err) {
    console.error("[Admin] Orders export error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u044D\u043A\u0441\u043F\u043E\u0440\u0442\u0430 \u0437\u0430\u043A\u0430\u0437\u043E\u0432" } });
  }
});
adminRouter.get("/support/tickets", requirePlatformRole(["super_admin", "admin", "manager", "support", "content_manager"]), async (req, res) => {
  try {
    await syncContactLeadsToSupportTickets();
    const statusFilter = String(req.query.status || "all").trim();
    const search = String(req.query.search || "").trim();
    const conditions = [];
    const params = [];
    let paramIdx = 1;
    if (statusFilter !== "all") {
      conditions.push(`st.status = $${paramIdx}`);
      params.push(statusFilter);
      paramIdx++;
    }
    if (search) {
      const pattern = `%${search.toLowerCase()}%`;
      conditions.push(
        `(LOWER(st.requester_name) LIKE $${paramIdx} OR LOWER(st.requester_contact) LIKE $${paramIdx} OR LOWER(st.topic) LIKE $${paramIdx} OR LOWER(COALESCE(o.name, '')) LIKE $${paramIdx})`
      );
      params.push(pattern);
      paramIdx++;
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const rowsRes = await db.query(
      `SELECT st.*, o.name AS organization_name,
              (SELECT body FROM support_messages sm WHERE sm.ticket_id = st.id ORDER BY sm.created_at DESC LIMIT 1) AS last_message_preview,
              (SELECT COUNT(*) FROM support_messages sm WHERE sm.ticket_id = st.id) AS messages_count
       FROM support_tickets st
       LEFT JOIN organizations o ON o.id = st.organization_id
       ${whereSql}
       ORDER BY st.last_message_at DESC
       LIMIT 200`,
      params
    );
    res.json({
      success: true,
      tickets: rowsRes.rows.map((r) => ({
        id: r.id,
        organizationId: r.organization_id || null,
        organizationName: r.organization_name || null,
        userId: r.user_id || null,
        contactLeadId: r.contact_lead_id || null,
        requesterName: r.requester_name,
        requesterContact: r.requester_contact,
        topic: r.topic,
        source: r.source === "contacts" ? "contacts" : "app",
        status: r.status,
        unreadForAdmin: Boolean(r.unread_for_admin),
        unreadForClient: Boolean(r.unread_for_client),
        lastMessageAt: new Date(r.last_message_at || r.created_at).toISOString(),
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at || r.created_at).toISOString(),
        lastMessagePreview: r.last_message_preview ? String(r.last_message_preview).slice(0, 140) : "",
        messagesCount: Number(r.messages_count || 0)
      }))
    });
  } catch (err) {
    console.error("[Admin] Support tickets list error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0442\u0438\u043A\u0435\u0442\u043E\u0432" } });
  }
});
adminRouter.get("/support/tickets/:id", requirePlatformRole(["super_admin", "admin", "manager", "support", "content_manager"]), async (req, res) => {
  try {
    const ticket = await getSupportTicketById(req.params.id);
    if (!ticket) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0422\u0438\u043A\u0435\u0442 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" } });
      return;
    }
    if (ticket.unreadForAdmin) {
      await db.query(
        "UPDATE support_tickets SET unread_for_admin = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1",
        [ticket.id]
      );
      ticket.unreadForAdmin = false;
    }
    res.json({ success: true, ticket });
  } catch (err) {
    console.error("[Admin] Support ticket detail error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u043F\u0435\u0440\u0435\u043F\u0438\u0441\u043A\u0438" } });
  }
});
adminRouter.post("/support/tickets/:id/reply", requirePlatformRole(["super_admin", "admin", "manager", "support", "content_manager"]), async (req, res) => {
  try {
    const body = String(req.body?.body || "").trim();
    if (!body) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0442\u0435\u043A\u0441\u0442 \u043E\u0442\u0432\u0435\u0442\u0430" } });
      return;
    }
    const ticket = await getSupportTicketById(req.params.id);
    if (!ticket) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0422\u0438\u043A\u0435\u0442 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" } });
      return;
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    await db.transaction(async (client) => {
      await client.query(
        `INSERT INTO support_messages (id, ticket_id, author_user_id, author_type, author_name, body, created_at)
         VALUES ($1, $2, $3, 'admin', $4, $5, $6)`,
        [`tmsg-${uuidv419()}`, ticket.id, req.user.id, req.user.name, body, nowIso]
      );
      await client.query(
        `UPDATE support_tickets
         SET status = 'answered',
             unread_for_admin = FALSE,
             unread_for_client = TRUE,
             assigned_admin_id = $1,
             last_message_at = $2,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [req.user.id, nowIso, ticket.id]
      );
      if (ticket.userId && ticket.organizationId) {
        await client.query(
          `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
           VALUES ($1, $2, $3, $4, $5, 'system', 'support')`,
          [
            `notif-${uuidv419()}`,
            ticket.organizationId,
            ticket.userId,
            `\u041E\u0442\u0432\u0435\u0442 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0438 \u043F\u043E \u0442\u0435\u043C\u0435 \xAB${ticket.topic.slice(0, 60)}\xBB`,
            body.slice(0, 220)
          ]
        );
      }
    });
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u041F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0430",
      action: "ADMIN_SUPPORT_REPLY",
      entity: "support_ticket",
      entityId: ticket.id,
      organizationId: ticket.organizationId || null,
      oldValue: { status: ticket.status },
      newValue: { status: "answered", replyPreview: body.slice(0, 120) }
    });
    const updated = await getSupportTicketById(ticket.id);
    res.json({ success: true, ticket: updated });
  } catch (err) {
    console.error("[Admin] Support reply error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0442\u043F\u0440\u0430\u0432\u043A\u0438 \u043E\u0442\u0432\u0435\u0442\u0430" } });
  }
});
adminRouter.patch("/support/tickets/:id/status", requirePlatformRole(["super_admin", "admin", "manager", "support", "content_manager"]), async (req, res) => {
  try {
    const nextStatus = String(req.body?.status || "").trim();
    if (!["new", "in_progress", "answered", "closed"].includes(nextStatus)) {
      res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441 \u0442\u0438\u043A\u0435\u0442\u0430" } });
      return;
    }
    const ticket = await getSupportTicketById(req.params.id);
    if (!ticket) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u0422\u0438\u043A\u0435\u0442 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" } });
      return;
    }
    await db.query(
      `UPDATE support_tickets
       SET status = $1, unread_for_admin = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3`,
      [nextStatus, nextStatus === "new", ticket.id]
    );
    if (ticket.contactLeadId) {
      await db.query("UPDATE contact_leads SET status = $1 WHERE id = $2", [nextStatus, ticket.contactLeadId]);
    }
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u041F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0430",
      action: "ADMIN_SUPPORT_STATUS",
      entity: "support_ticket",
      entityId: ticket.id,
      organizationId: ticket.organizationId || null,
      oldValue: { status: ticket.status },
      newValue: { status: nextStatus }
    });
    const updated = await getSupportTicketById(ticket.id);
    res.json({ success: true, ticket: updated });
  } catch (err) {
    console.error("[Admin] Support status error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u0441\u0442\u0430\u0442\u0443\u0441\u0430" } });
  }
});
adminRouter.get("/pricing", requirePlatformRole(ALL_PLATFORM_ROLES), async (_req, res) => {
  try {
    const [livePricing, histRes] = await Promise.all([
      getLivePricingConfig(),
      db.query(
        `SELECT ph.*, u.name AS admin_name
         FROM pricing_history ph
         LEFT JOIN users u ON u.id = ph.admin_user_id
         ORDER BY ph.created_at DESC
         LIMIT 50`
      )
    ]);
    res.json({
      success: true,
      plans: livePricing.plans,
      periods: livePricing.periods,
      discounts: livePricing.discounts,
      history: histRes.rows.map((h) => ({
        id: h.id,
        adminName: h.admin_name || "\u0410\u0434\u043C\u0438\u043D\u0438\u0441\u0442\u0440\u0430\u0442\u043E\u0440",
        tariffId: h.tariff_id || null,
        changeType: h.change_type,
        oldValue: h.old_value ? JSON.parse(h.old_value) : null,
        newValue: h.new_value ? JSON.parse(h.new_value) : null,
        note: h.note || "",
        createdAt: new Date(h.created_at).toISOString()
      }))
    });
  } catch (err) {
    console.error("[Admin] Get pricing error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0442\u0430\u0440\u0438\u0444\u043D\u044B\u0445 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043A" } });
  }
});
adminRouter.put("/pricing", requirePlatformRole(["super_admin", "admin", "pricing_manager"]), async (req, res) => {
  try {
    const before = await getLivePricingConfig();
    const plansInput = Array.isArray(req.body?.plans) ? req.body.plans : [];
    const discountsInput = req.body?.discounts || {};
    const note = String(req.body?.note || "").trim().slice(0, 200);
    const nextDiscounts = {
      1: Math.max(0, Math.min(90, Math.round(Number(discountsInput?.[1] ?? discountsInput?.["1"] ?? before.discounts[1] ?? 0)))),
      3: Math.max(0, Math.min(90, Math.round(Number(discountsInput?.[3] ?? discountsInput?.["3"] ?? before.discounts[3] ?? 5)))),
      6: Math.max(0, Math.min(90, Math.round(Number(discountsInput?.[6] ?? discountsInput?.["6"] ?? before.discounts[6] ?? 10)))),
      12: Math.max(0, Math.min(90, Math.round(Number(discountsInput?.[12] ?? discountsInput?.["12"] ?? before.discounts[12] ?? 15))))
    };
    await db.transaction(async (client) => {
      for (const p of plansInput) {
        if (!isValidTariffId(p?.id)) continue;
        const tid = p.id;
        const base = before.planById[tid] || TARIFF_BY_ID[tid];
        const monthlyPriceRub = Math.max(100, Math.round(Number(p.monthlyPriceRub ?? base.monthlyPriceRub)));
        const maxLocations = Math.max(1, Math.min(1e3, Math.round(Number(p.maxLocations ?? base.maxLocations))));
        const maxStaff = Math.max(1, Math.min(1e4, Math.round(Number(p.maxStaff ?? base.maxStaff))));
        const name = String(p.name || base.name).trim().slice(0, 80);
        const subtitle = String(p.subtitle || base.subtitle).trim().slice(0, 220);
        const scaleNote = String(p.scaleNote || base.scaleNote).trim().slice(0, 220);
        await client.query(
          `UPDATE tariffs
           SET name = $1, max_locations = $2, max_staff = $3, monthly_price_rub = $4, features_config = $5
           WHERE id = $6`,
          [name, maxLocations, maxStaff, monthlyPriceRub, JSON.stringify({ subtitle, scaleNote }), tid]
        );
      }
      await client.query(
        `INSERT INTO settings (key, value, updated_at)
         VALUES ('platform_period_discounts', $1, CURRENT_TIMESTAMP)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP`,
        [JSON.stringify(nextDiscounts)]
      );
      await client.query(
        `INSERT INTO pricing_history (id, admin_user_id, tariff_id, change_type, old_value, new_value, note)
         VALUES ($1, $2, NULL, 'BULK_UPDATE', $3, $4, $5)`,
        [
          `prh-${uuidv419()}`,
          req.user.id,
          JSON.stringify({ plans: before.plans.map((x) => ({ id: x.id, price: x.monthlyPriceRub, loc: x.maxLocations, staff: x.maxStaff })), discounts: before.discounts }),
          JSON.stringify({
            plans: plansInput.filter((x) => isValidTariffId(x?.id)).map((x) => ({
              id: x.id,
              price: Number(x.monthlyPriceRub),
              loc: Number(x.maxLocations),
              staff: Number(x.maxStaff)
            })),
            discounts: nextDiscounts
          }),
          note || "\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435 \u0442\u0430\u0440\u0438\u0444\u043D\u043E\u0439 \u0441\u0435\u0442\u043A\u0438 \u0432 \u043F\u0430\u043D\u0435\u043B\u0438 \u0430\u0434\u043C\u0438\u043D\u0438\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u0430"
        ]
      );
    });
    const after = await getLivePricingConfig();
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u0422\u0430\u0440\u0438\u0444\u044B",
      action: "ADMIN_UPDATE_PRICING",
      entity: "tariffs",
      oldValue: {
        plans: before.plans.map((p) => ({ id: p.id, monthlyPriceRub: p.monthlyPriceRub, maxLocations: p.maxLocations, maxStaff: p.maxStaff })),
        discounts: before.discounts
      },
      newValue: {
        plans: after.plans.map((p) => ({ id: p.id, monthlyPriceRub: p.monthlyPriceRub, maxLocations: p.maxLocations, maxStaff: p.maxStaff })),
        discounts: after.discounts
      }
    });
    res.json({ success: true, plans: after.plans, periods: after.periods, discounts: after.discounts });
  } catch (err) {
    console.error("[Admin] Update pricing error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u0442\u0430\u0440\u0438\u0444\u043E\u0432" } });
  }
});
adminRouter.get("/pricing/export.xlsx", requirePlatformRole(["super_admin", "admin", "pricing_manager"]), async (_req, res) => {
  try {
    const live = await getLivePricingConfig();
    const wb = XLSX.utils.book_new();
    const tariffRows = live.plans.map((p) => ({
      id: p.id,
      name: p.name,
      monthlyPriceRub: p.monthlyPriceRub,
      maxLocations: p.maxLocations,
      maxStaff: p.maxStaff,
      subtitle: p.subtitle,
      scaleNote: p.scaleNote
    }));
    const discountRows = live.periods.map((d) => ({
      months: d.months,
      label: d.label,
      discountPercent: d.discountPercent
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tariffRows), "\u0422\u0430\u0440\u0438\u0444\u044B");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(discountRows), "\u0421\u043A\u0438\u0434\u043A\u0438");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="SKLADIN_Pricing_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.xlsx"`);
    res.send(buf);
  } catch (err) {
    console.error("[Admin] Pricing export error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u044D\u043A\u0441\u043F\u043E\u0440\u0442\u0430 \u043F\u0440\u0430\u0439\u0441\u0430" } });
  }
});
adminRouter.post("/pricing/import", requirePlatformRole(["super_admin", "admin", "pricing_manager"]), async (req, res) => {
  try {
    const before = await getLivePricingConfig();
    const rows = Array.isArray(req.body?.plans) ? req.body.plans : [];
    const discounts = req.body?.discounts || before.discounts;
    const validPlans = rows.filter((r) => isValidTariffId(r?.id));
    if (validPlans.length === 0) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "\u0412 \u0444\u0430\u0439\u043B\u0435 \u0438\u043C\u043F\u043E\u0440\u0442\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u044B \u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0435 \u0441\u0442\u0440\u043E\u043A\u0438 \u0442\u0430\u0440\u0438\u0444\u043E\u0432 (start / business / maximum)" }
      });
      return;
    }
    await db.transaction(async (client) => {
      for (const r of validPlans) {
        const base = before.planById[r.id];
        const price = Math.max(100, Math.round(Number(r.monthlyPriceRub ?? base.monthlyPriceRub)));
        const locs = Math.max(1, Math.min(1e3, Math.round(Number(r.maxLocations ?? base.maxLocations))));
        const staff = Math.max(1, Math.min(1e4, Math.round(Number(r.maxStaff ?? base.maxStaff))));
        const name = String(r.name || base.name).trim().slice(0, 80);
        const subtitle = String(r.subtitle || base.subtitle).trim().slice(0, 220);
        const scaleNote = String(r.scaleNote || base.scaleNote).trim().slice(0, 220);
        await client.query(
          `UPDATE tariffs SET name = $1, max_locations = $2, max_staff = $3, monthly_price_rub = $4, features_config = $5 WHERE id = $6`,
          [name, locs, staff, price, JSON.stringify({ subtitle, scaleNote }), r.id]
        );
      }
      if (discounts) {
        const nextDisc = {
          1: Math.max(0, Math.min(90, Math.round(Number(discounts[1] ?? discounts["1"] ?? before.discounts[1])))),
          3: Math.max(0, Math.min(90, Math.round(Number(discounts[3] ?? discounts["3"] ?? before.discounts[3])))),
          6: Math.max(0, Math.min(90, Math.round(Number(discounts[6] ?? discounts["6"] ?? before.discounts[6])))),
          12: Math.max(0, Math.min(90, Math.round(Number(discounts[12] ?? discounts["12"] ?? before.discounts[12]))))
        };
        await client.query(
          `INSERT INTO settings (key, value, updated_at)
           VALUES ('platform_period_discounts', $1, CURRENT_TIMESTAMP)
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP`,
          [JSON.stringify(nextDisc)]
        );
      }
      await client.query(
        `INSERT INTO pricing_history (id, admin_user_id, tariff_id, change_type, old_value, new_value, note)
         VALUES ($1, $2, NULL, 'XLSX_IMPORT', $3, $4, '\u0418\u043C\u043F\u043E\u0440\u0442 \u043F\u0440\u0430\u0439\u0441\u0430 \u0438\u0437 Excel (.xlsx)')`,
        [`prh-${uuidv419()}`, req.user.id, JSON.stringify(before.plans), JSON.stringify(validPlans)]
      );
    });
    const after = await getLivePricingConfig();
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u0422\u0430\u0440\u0438\u0444\u044B",
      action: "ADMIN_IMPORT_PRICING_XLSX",
      entity: "tariffs",
      oldValue: { plans: before.plans.map((p) => ({ id: p.id, price: p.monthlyPriceRub, loc: p.maxLocations, staff: p.maxStaff })) },
      newValue: { plans: after.plans.map((p) => ({ id: p.id, price: p.monthlyPriceRub, loc: p.maxLocations, staff: p.maxStaff })) }
    });
    res.json({ success: true, plans: after.plans, periods: after.periods, discounts: after.discounts });
  } catch (err) {
    console.error("[Admin] Pricing import error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0438\u043C\u043F\u043E\u0440\u0442\u0430 \u043F\u0440\u0430\u0439\u0441\u0430" } });
  }
});
adminRouter.get("/promos", requirePlatformRole(["super_admin", "admin", "pricing_manager", "content_manager"]), async (_req, res) => {
  try {
    const rowsRes = await db.query(
      `SELECT p.*, u.name AS created_by_name
       FROM promo_codes p
       LEFT JOIN users u ON u.id = p.created_by
       ORDER BY p.created_at DESC`
    );
    res.json({
      success: true,
      promos: rowsRes.rows.map((r) => ({
        id: r.id,
        code: r.code,
        discountPercent: Number(r.discount_percent),
        expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
        maxUses: r.max_uses != null ? Number(r.max_uses) : null,
        usedCount: Number(r.used_count || 0),
        isActive: Boolean(r.is_active),
        createdByName: r.created_by_name || null,
        createdAt: new Date(r.created_at).toISOString()
      }))
    });
  } catch (err) {
    console.error("[Admin] List promos error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u043E\u0432" } });
  }
});
adminRouter.post("/promos", requirePlatformRole(["super_admin", "admin", "pricing_manager", "content_manager"]), async (req, res) => {
  try {
    const code = String(req.body?.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const discountPercent = Math.round(Number(req.body?.discountPercent));
    const expiresAtRaw = req.body?.expiresAt ? String(req.body.expiresAt).trim() : null;
    const maxUsesRaw = req.body?.maxUses !== void 0 && req.body?.maxUses !== null && req.body?.maxUses !== "" ? Math.round(Number(req.body.maxUses)) : null;
    if (code.length < 3 || code.length > 32) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "\u041A\u043E\u0434 \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430 \u0434\u043E\u043B\u0436\u0435\u043D \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C 3\u201332 \u0441\u0438\u043C\u0432\u043E\u043B\u0430 (\u043B\u0430\u0442\u0438\u043D\u0438\u0446\u0430, \u0446\u0438\u0444\u0440\u044B, - \u0438\u043B\u0438 _)" }
      });
      return;
    }
    if (!Number.isFinite(discountPercent) || discountPercent < 1 || discountPercent > 99) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "\u0421\u043A\u0438\u0434\u043A\u0430 \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430 \u0434\u043E\u043B\u0436\u043D\u0430 \u0431\u044B\u0442\u044C \u043E\u0442 1% \u0434\u043E 99%" }
      });
      return;
    }
    if (maxUsesRaw !== null && (!Number.isFinite(maxUsesRaw) || maxUsesRaw < 1)) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "\u041B\u0438\u043C\u0438\u0442 \u0430\u043A\u0442\u0438\u0432\u0430\u0446\u0438\u0439 \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u043F\u043E\u043B\u043E\u0436\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u043C \u0447\u0438\u0441\u043B\u043E\u043C" }
      });
      return;
    }
    const dup = await db.query("SELECT id FROM promo_codes WHERE UPPER(code) = UPPER($1)", [code]);
    if (dup.rows.length > 0) {
      res.status(409).json({ success: false, error: { code: "PROMO_EXISTS", message: `\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434 ${code} \u0443\u0436\u0435 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u0435\u0442` } });
      return;
    }
    const id = `prm-${uuidv419()}`;
    const expiresAt = expiresAtRaw ? new Date(expiresAtRaw).toISOString() : null;
    await db.query(
      `INSERT INTO promo_codes (id, code, discount_percent, expires_at, max_uses, used_count, is_active, created_by)
       VALUES ($1, $2, $3, $4, $5, 0, TRUE, $6)`,
      [id, code, discountPercent, expiresAt, maxUsesRaw, req.user.id]
    );
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u044B",
      action: "ADMIN_CREATE_PROMO",
      entity: "promo_code",
      entityId: id,
      oldValue: null,
      newValue: { code, discountPercent, expiresAt, maxUses: maxUsesRaw, isActive: true }
    });
    res.status(201).json({ success: true, id, code });
  } catch (err) {
    console.error("[Admin] Create promo error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u044F \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430" } });
  }
});
adminRouter.patch("/promos/:id", requirePlatformRole(["super_admin", "admin", "pricing_manager", "content_manager"]), async (req, res) => {
  try {
    const existing = await db.query("SELECT * FROM promo_codes WHERE id = $1", [req.params.id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" } });
      return;
    }
    const prev = existing.rows[0];
    const nextActive = req.body?.isActive !== void 0 ? Boolean(req.body.isActive) : Boolean(prev.is_active);
    const nextDiscount = req.body?.discountPercent !== void 0 ? Math.max(1, Math.min(99, Math.round(Number(req.body.discountPercent)))) : Number(prev.discount_percent);
    await db.query(
      "UPDATE promo_codes SET is_active = $1, discount_percent = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3",
      [nextActive, nextDiscount, prev.id]
    );
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u044B",
      action: "ADMIN_UPDATE_PROMO",
      entity: "promo_code",
      entityId: prev.id,
      oldValue: { code: prev.code, isActive: Boolean(prev.is_active), discountPercent: Number(prev.discount_percent) },
      newValue: { code: prev.code, isActive: nextActive, discountPercent: nextDiscount }
    });
    res.json({ success: true });
  } catch (err) {
    console.error("[Admin] Update promo error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430" } });
  }
});
adminRouter.delete("/promos/:id", requirePlatformRole(["super_admin", "admin", "pricing_manager"]), async (req, res) => {
  try {
    const existing = await db.query("SELECT * FROM promo_codes WHERE id = $1", [req.params.id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D" } });
      return;
    }
    const prev = existing.rows[0];
    await db.query("DELETE FROM promo_codes WHERE id = $1", [prev.id]);
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u044B",
      action: "ADMIN_DELETE_PROMO",
      entity: "promo_code",
      entityId: prev.id,
      oldValue: { code: prev.code, discountPercent: Number(prev.discount_percent), usedCount: Number(prev.used_count) },
      newValue: null
    });
    res.json({ success: true });
  } catch (err) {
    console.error("[Admin] Delete promo error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430" } });
  }
});
adminRouter.post("/promos/test", requirePlatformRole(["super_admin", "admin", "pricing_manager", "content_manager"]), async (req, res) => {
  try {
    const promo = await validatePromoCode(req.body?.code);
    const tariffId = isValidTariffId(req.body?.tariffId) ? req.body.tariffId : "business";
    const months = normalizeBillingPeriod(req.body?.periodMonths || 3);
    const calc = await calculateLiveTariffPrice(tariffId, months, promo.valid ? promo.discountPercent : 0);
    res.json({
      success: true,
      promo,
      calculation: calc
    });
  } catch (err) {
    console.error("[Admin] Test promo error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438 \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430" } });
  }
});
adminRouter.get("/audit", requirePlatformRole(["super_admin", "admin"]), async (req, res) => {
  try {
    const category = String(req.query.category || "all").trim();
    const search = String(req.query.search || "").trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(10, Number(req.query.limit || 50)));
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];
    let paramIdx = 1;
    if (category !== "all") {
      conditions.push(`a.category = $${paramIdx}`);
      params.push(category);
      paramIdx++;
    }
    if (search) {
      const pattern = `%${search.toLowerCase()}%`;
      conditions.push(
        `(LOWER(a.action) LIKE $${paramIdx} OR LOWER(a.entity) LIKE $${paramIdx} OR LOWER(COALESCE(a.entity_id, '')) LIKE $${paramIdx} OR LOWER(COALESCE(u.name, '')) LIKE $${paramIdx} OR LOWER(COALESCE(u.email, '')) LIKE $${paramIdx})`
      );
      params.push(pattern);
      paramIdx++;
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const [countRes, rowsRes] = await Promise.all([
      db.query(
        `SELECT COUNT(*) AS count FROM audit_logs a LEFT JOIN users u ON u.id = COALESCE(a.admin_user_id, a.user_id) ${whereSql}`,
        params
      ),
      db.query(
        `SELECT a.*, u.name AS actor_name, u.email AS actor_email, u.platform_role AS actor_platform_role
         FROM audit_logs a
         LEFT JOIN users u ON u.id = COALESCE(a.admin_user_id, a.user_id)
         ${whereSql}
         ORDER BY a.created_at DESC
         LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset]
      )
    ]);
    const total = Number(countRes.rows[0]?.count || 0);
    res.json({
      success: true,
      logs: rowsRes.rows.map((r) => {
        const parseJsonSafe = (raw) => {
          if (!raw) return null;
          try {
            return JSON.parse(raw);
          } catch {
            return raw;
          }
        };
        return {
          id: r.id,
          category: r.category || "\u0421\u0438\u0441\u0442\u0435\u043C\u0430",
          action: r.action,
          entity: r.entity,
          entityId: r.entity_id || null,
          organizationId: r.organization_id || null,
          actorUserId: r.admin_user_id || r.user_id || null,
          actorName: r.actor_name || "\u0421\u0438\u0441\u0442\u0435\u043C\u0430",
          actorEmail: r.actor_email || null,
          actorPlatformRole: r.actor_platform_role || null,
          ip: r.ip || null,
          oldValue: parseJsonSafe(r.old_value),
          newValue: parseJsonSafe(r.new_value),
          details: parseJsonSafe(r.details),
          createdAt: new Date(r.created_at).toISOString()
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (err) {
    console.error("[Admin] Audit list error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0436\u0443\u0440\u043D\u0430\u043B\u0430 \u0430\u0443\u0434\u0438\u0442\u0430" } });
  }
});
adminRouter.get("/audit/export.csv", requirePlatformRole(["super_admin", "admin"]), async (req, res) => {
  try {
    const category = String(req.query.category || "all").trim();
    const params = [];
    const whereSql = category !== "all" ? "WHERE a.category = $1" : "";
    if (category !== "all") params.push(category);
    const rowsRes = await db.query(
      `SELECT a.created_at, a.category, a.action, a.entity, a.entity_id, u.name AS actor_name, u.email AS actor_email, a.ip, a.old_value, a.new_value, a.details
       FROM audit_logs a
       LEFT JOIN users u ON u.id = COALESCE(a.admin_user_id, a.user_id)
       ${whereSql}
       ORDER BY a.created_at DESC
       LIMIT 5000`,
      params
    );
    const escapeCsv = (val) => {
      const s = String(val ?? "").replace(/"/g, '""');
      return `"${s}"`;
    };
    const header = ["\u0414\u0430\u0442\u0430/\u0412\u0440\u0435\u043C\u044F", "\u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u044F", "\u0414\u0435\u0439\u0441\u0442\u0432\u0438\u0435", "\u0421\u0443\u0449\u043D\u043E\u0441\u0442\u044C", "ID \u043E\u0431\u044A\u0435\u043A\u0442\u0430", "\u0410\u0434\u043C\u0438\u043D\u0438\u0441\u0442\u0440\u0430\u0442\u043E\u0440", "Email", "IP", "\u0411\u044B\u043B\u043E", "\u0421\u0442\u0430\u043B\u043E", "\u0414\u0435\u0442\u0430\u043B\u0438"].map(escapeCsv).join(";");
    const lines = rowsRes.rows.map(
      (r) => [
        r.created_at ? new Date(r.created_at).toISOString() : "",
        r.category || "\u0421\u0438\u0441\u0442\u0435\u043C\u0430",
        r.action,
        r.entity,
        r.entity_id || "",
        r.actor_name || "\u0421\u0438\u0441\u0442\u0435\u043C\u0430",
        r.actor_email || "",
        r.ip || "",
        r.old_value || "",
        r.new_value || "",
        r.details || ""
      ].map(escapeCsv).join(";")
    );
    const csvContent = "\uFEFF" + [header, ...lines].join("\r\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="SKLADIN_Audit_${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv"`);
    res.send(csvContent);
  } catch (err) {
    console.error("[Admin] Audit CSV export error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u044D\u043A\u0441\u043F\u043E\u0440\u0442\u0430 \u0430\u0443\u0434\u0438\u0442\u0430" } });
  }
});
adminRouter.get("/backups", requirePlatformRole(["super_admin", "admin"]), (_req, res) => {
  try {
    const backups = listBackups();
    res.json({
      success: true,
      engine: db.isUsingPostgres() ? "postgres" : "sqlite",
      backups
    });
  } catch (err) {
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: err.message } });
  }
});
adminRouter.post("/backups", requirePlatformRole(["super_admin", "admin"]), async (req, res) => {
  try {
    const comment = String(req.body?.comment || "").trim();
    const entry = await createManualBackup({ comment, adminUserId: req.user.id });
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u0421\u0438\u0441\u0442\u0435\u043C\u0430",
      action: "ADMIN_CREATE_BACKUP",
      entity: "backup",
      entityId: entry.filename,
      oldValue: null,
      newValue: { filename: entry.filename, engine: entry.engine, sizeBytes: entry.sizeBytes, comment: entry.comment }
    });
    res.status(201).json({ success: true, backup: entry });
  } catch (err) {
    console.error("[Admin] Create backup error:", err);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: err.message || "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u044F \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u043E\u0439 \u043A\u043E\u043F\u0438\u0438" } });
  }
});
adminRouter.post("/backups/:filename/restore", requirePlatformRole(["super_admin"]), async (req, res) => {
  try {
    const filename = req.params.filename;
    const result = await restoreFromBackup(filename, req.user.id);
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u0421\u0438\u0441\u0442\u0435\u043C\u0430",
      action: "ADMIN_RESTORE_BACKUP",
      entity: "backup",
      entityId: filename,
      oldValue: { safetyBackup: result.safetyBackup.filename },
      newValue: { restoredFrom: filename }
    });
    res.json({
      success: true,
      restoredFilename: result.restoredFilename,
      safetyBackup: result.safetyBackup,
      message: `\u0411\u0430\u0437\u0430 \u0434\u0430\u043D\u043D\u044B\u0445 \u0443\u0441\u043F\u0435\u0448\u043D\u043E \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0430 \u0438\u0437 ${filename}. \u041F\u0435\u0440\u0435\u0434 \u043E\u0442\u043A\u0430\u0442\u043E\u043C \u0441\u043E\u0437\u0434\u0430\u043D\u0430 \u0441\u0442\u0440\u0430\u0445\u043E\u0432\u043E\u0447\u043D\u0430\u044F \u043A\u043E\u043F\u0438\u044F ${result.safetyBackup.filename}.`
    });
  } catch (err) {
    console.error("[Admin] Restore backup error:", err);
    res.status(400).json({ success: false, error: { code: "RESTORE_ERROR", message: err.message || "\u041E\u0448\u0438\u0431\u043A\u0430 \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F \u0411\u0414" } });
  }
});
adminRouter.delete("/backups/:filename", requirePlatformRole(["super_admin"]), async (req, res) => {
  try {
    const filename = req.params.filename;
    deleteBackupFile(filename);
    await logAdminAudit({
      req,
      adminUserId: req.user.id,
      category: "\u0421\u0438\u0441\u0442\u0435\u043C\u0430",
      action: "ADMIN_DELETE_BACKUP",
      entity: "backup",
      entityId: filename,
      oldValue: { filename },
      newValue: null
    });
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ success: false, error: { code: "DELETE_ERROR", message: err.message || "\u041E\u0448\u0438\u0431\u043A\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u043E\u0439 \u043A\u043E\u043F\u0438\u0438" } });
  }
});

// src/config/site.ts
var env = typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : {};
var PUBLIC_SITE_CONFIG = {
  brandName: "SKLADIN",
  contactEmail: env.VITE_CONTACT_EMAIL || "",
  contactPhone: env.VITE_CONTACT_PHONE || "",
  contactTelegram: env.VITE_CONTACT_TELEGRAM || "",
  legalEntityName: env.VITE_COMPANY_NAME || "SKLADIN",
  yandexMetrikaId: env.VITE_YANDEX_METRIKA_ID || "",
  hasRealContacts: Boolean(env.VITE_CONTACT_EMAIL || env.VITE_CONTACT_PHONE || env.VITE_CONTACT_TELEGRAM)
};
var SEO_META_BY_PATH = {
  "/": {
    path: "/",
    title: "SKLADIN \u2014 \u041F\u043E\u0440\u044F\u0434\u043E\u043A \u0432 \u0441\u043C\u0435\u043D\u0430\u0445 \u0438 \u0437\u0430\u0440\u043F\u043B\u0430\u0442\u0435 \u0441\u043A\u043B\u0430\u0434\u0430 \u0431\u0435\u0437 Excel \u0438 \u0447\u0430\u0442\u043E\u0432",
    description: "\u041E\u0431\u043B\u0430\u0447\u043D\u044B\u0439 \u0441\u0435\u0440\u0432\u0438\u0441 \u0434\u043B\u044F \u0441\u043A\u043B\u0430\u0434\u043E\u0432, \u0444\u0443\u043B\u0444\u0438\u043B\u043C\u0435\u043D\u0442\u0430 \u0438 \u041F\u0412\u0417 \u0432 \u0420\u043E\u0441\u0441\u0438\u0438 \u0438 \u0421\u041D\u0413: \u0433\u0440\u0430\u0444\u0438\u043A\u0438 \u0441\u043C\u0435\u043D, \u043A\u043E\u043D\u0442\u0440\u043E\u043B\u044C \u0432\u044B\u0445\u043E\u0434\u0430 \u043F\u043E QR \u0438 GPS, \u0442\u0430\u0431\u0435\u043B\u044C \u0438 \u0440\u0430\u0441\u0447\u0451\u0442 \u0424\u041E\u0422 \u0432 \u043E\u0434\u043D\u043E\u043C \u043A\u0430\u0431\u0438\u043D\u0435\u0442\u0435."
  },
  "/features": {
    path: "/features",
    title: "\u0412\u043E\u0437\u043C\u043E\u0436\u043D\u043E\u0441\u0442\u0438 SKLADIN \u2014 Check-in, QR-\u043F\u0440\u043E\u0445\u043E\u0434\u043D\u0430\u044F, \u0433\u0440\u0430\u0444\u0438\u043A\u0438, \u0424\u041E\u0422 \u0438 \u0442\u0430\u0431\u0435\u043B\u044C",
    description: "\u041F\u043E\u0434\u0440\u043E\u0431\u043D\u044B\u0439 \u043E\u0431\u0437\u043E\u0440 \u043C\u043E\u0434\u0443\u043B\u0435\u0439 SKLADIN: \u043A\u043E\u043D\u0442\u0440\u043E\u043B\u044C \u0432\u044B\u0445\u043E\u0434\u0430 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432, QR-\u043F\u0440\u043E\u0445\u043E\u0434\u043D\u0430\u044F \u0438 GPS-\u0433\u0435\u043E\u0437\u043E\u043D\u044B, \u043F\u043B\u0430\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 \u0433\u0440\u0430\u0444\u0438\u043A\u043E\u0432, \u0431\u0438\u0440\u0436\u0430 \u0441\u043C\u0435\u043D, \u0440\u0430\u0441\u0447\u0451\u0442 \u0437\u0430\u0440\u043F\u043B\u0430\u0442\u044B \u0438 \u043E\u0442\u0447\u0451\u0442\u043D\u043E\u0441\u0442\u044C."
  },
  "/pricing": {
    path: "/pricing",
    title: "\u0422\u0430\u0440\u0438\u0444\u044B SKLADIN \u2014 \u043E\u0442 1 900 \u20BD/\u043C\u0435\u0441, \u0441\u043A\u0438\u0434\u043A\u0438 \u0434\u043E 15% \u0438 7 \u0434\u043D\u0435\u0439 \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u043E",
    description: "\u0422\u0430\u0440\u0438\u0444\u044B \u0421\u0442\u0430\u0440\u0442, \u0411\u0438\u0437\u043D\u0435\u0441 \u0438 \u041C\u0430\u043A\u0441\u0438\u043C\u0443\u043C \u0434\u043B\u044F \u0443\u0447\u0451\u0442\u0430 \u0441\u043C\u0435\u043D \u043D\u0430 \u0441\u043A\u043B\u0430\u0434\u0430\u0445 \u0438 \u041F\u0412\u0417. \u0414\u0438\u043D\u0430\u043C\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0440\u0430\u0441\u0447\u0451\u0442 \u0441\u0442\u043E\u0438\u043C\u043E\u0441\u0442\u0438 \u0437\u0430 1, 3, 6 \u0438 12 \u043C\u0435\u0441\u044F\u0446\u0435\u0432 \u0438 \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u044B\u0439 \u043F\u0440\u043E\u0431\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434 7 \u0434\u043D\u0435\u0439."
  },
  "/about": {
    path: "/about",
    title: "\u041E \u043A\u043E\u043C\u043F\u0430\u043D\u0438\u0438 SKLADIN \u2014 \u0441\u0435\u0440\u0432\u0438\u0441 \u0443\u0447\u0451\u0442\u0430 \u0441\u043C\u0435\u043D \u0438 \u0424\u041E\u0422 \u0434\u043B\u044F \u0441\u043A\u043B\u0430\u0434\u043E\u0432 \u0432 \u0420\u043E\u0441\u0441\u0438\u0438 \u0438 \u0421\u041D\u0413",
    description: "\u041A\u0442\u043E \u0441\u043E\u0437\u0434\u0430\u0451\u0442 SKLADIN, \u043A\u0430\u043A \u0443\u0441\u0442\u0440\u043E\u0435\u043D\u044B \u0437\u0430\u043F\u0443\u0441\u043A \u0437\u0430 10 \u043C\u0438\u043D\u0443\u0442 \u0438 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0430 \u043A\u043E\u043C\u0430\u043D\u0434 \u0432 \u0420\u043E\u0441\u0441\u0438\u0438 \u0438 \u0421\u041D\u0413, \u0430 \u0442\u0430\u043A\u0436\u0435 \u0440\u0435\u043A\u0432\u0438\u0437\u0438\u0442\u044B \u0438 \u0433\u0430\u0440\u0430\u043D\u0442\u0438\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u043D\u043E\u0441\u0442\u0438 \u0434\u0430\u043D\u043D\u044B\u0445."
  },
  "/contacts": {
    path: "/contacts",
    title: "\u041A\u043E\u043D\u0442\u0430\u043A\u0442\u044B SKLADIN \u2014 \u043E\u0431\u0440\u0430\u0442\u043D\u0430\u044F \u0441\u0432\u044F\u0437\u044C \u0438 \u043A\u043E\u043D\u0441\u0443\u043B\u044C\u0442\u0430\u0446\u0438\u044F \u043F\u043E \u0432\u043D\u0435\u0434\u0440\u0435\u043D\u0438\u044E",
    description: "\u0421\u0432\u044F\u0436\u0438\u0442\u0435\u0441\u044C \u0441 \u043A\u043E\u043C\u0430\u043D\u0434\u043E\u0439 SKLADIN \u0434\u043B\u044F \u043A\u043E\u043D\u0441\u0443\u043B\u044C\u0442\u0430\u0446\u0438\u0438 \u043F\u043E \u0437\u0430\u043F\u0443\u0441\u043A\u0443 \u0443\u0447\u0451\u0442\u0430 \u0441\u043C\u0435\u043D \u0438 \u0437\u0430\u0440\u043F\u043B\u0430\u0442\u044B \u043D\u0430 \u0432\u0430\u0448\u0435\u043C \u0441\u043A\u043B\u0430\u0434\u0435 \u0438\u043B\u0438 \u0441\u0435\u0442\u0438 \u041F\u0412\u0417."
  },
  "/faq": {
    path: "/faq",
    title: "\u0427\u0430\u0441\u0442\u044B\u0435 \u0432\u043E\u043F\u0440\u043E\u0441\u044B (FAQ) \u2014 SKLADIN",
    description: "\u041E\u0442\u0432\u0435\u0442\u044B \u043D\u0430 \u0432\u043E\u043F\u0440\u043E\u0441\u044B \u043E \u0440\u0430\u0431\u043E\u0442\u0435 SKLADIN: \u0443\u0447\u0451\u0442 \u043D\u0435\u0441\u043A\u043E\u043B\u044C\u043A\u0438\u0445 \u0441\u043A\u043B\u0430\u0434\u043E\u0432, Check-in/Check-out, \u0440\u0430\u0441\u0447\u0451\u0442 \u0437\u0430\u0440\u043F\u043B\u0430\u0442\u044B, \u0434\u0435\u043C\u043E-\u0440\u0435\u0436\u0438\u043C, 7-\u0434\u043D\u0435\u0432\u043D\u044B\u0439 \u0442\u0440\u0438\u0430\u043B, \u0441\u043E\u0445\u0440\u0430\u043D\u043D\u043E\u0441\u0442\u044C \u0434\u0430\u043D\u043D\u044B\u0445 \u0438 \u043E\u043F\u043B\u0430\u0442\u0430."
  },
  "/privacy": {
    path: "/privacy",
    title: "\u041F\u043E\u043B\u0438\u0442\u0438\u043A\u0430 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0438 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0445 \u0434\u0430\u043D\u043D\u044B\u0445 \u2014 SKLADIN",
    description: "\u0423\u0441\u043B\u043E\u0432\u0438\u044F \u0441\u0431\u043E\u0440\u0430, \u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F, \u0437\u0430\u0449\u0438\u0442\u044B \u0438 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0438 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0445 \u0434\u0430\u043D\u043D\u044B\u0445 \u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u0435\u0439 \u0441\u0435\u0440\u0432\u0438\u0441\u0430 SKLADIN."
  },
  "/terms": {
    path: "/terms",
    title: "\u0423\u0441\u043B\u043E\u0432\u0438\u044F \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u044F \u0441\u0435\u0440\u0432\u0438\u0441\u0430 \u2014 SKLADIN",
    description: "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C\u0441\u043A\u043E\u0435 \u0441\u043E\u0433\u043B\u0430\u0448\u0435\u043D\u0438\u0435, \u043F\u0440\u0430\u0432\u0438\u043B\u0430 \u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u0438\u044F \u0434\u043E\u0441\u0442\u0443\u043F\u0430, \u043F\u0440\u043E\u0431\u043D\u043E\u0433\u043E \u043F\u0435\u0440\u0438\u043E\u0434\u0430 \u0438 \u043F\u043E\u0434\u043F\u0438\u0441\u043E\u043A \u0441\u0435\u0440\u0432\u0438\u0441\u0430 SKLADIN."
  },
  "/login": {
    path: "/login",
    title: "\u0412\u0445\u043E\u0434 \u0432 \u043B\u0438\u0447\u043D\u044B\u0439 \u043A\u0430\u0431\u0438\u043D\u0435\u0442 \u2014 SKLADIN",
    description: "\u0410\u0432\u0442\u043E\u0440\u0438\u0437\u0430\u0446\u0438\u044F \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u0435\u0439 \u0438 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u043E\u0432 \u0441\u043A\u043B\u0430\u0434\u0430 \u0432 \u0440\u0430\u0431\u043E\u0447\u0435\u043C \u043A\u0430\u0431\u0438\u043D\u0435\u0442\u0435 SKLADIN."
  },
  "/register": {
    path: "/register",
    title: "\u0420\u0435\u0433\u0438\u0441\u0442\u0440\u0430\u0446\u0438\u044F \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044F \u0438 7 \u0434\u043D\u0435\u0439 \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u043E \u2014 SKLADIN",
    description: "\u0421\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u0443\u0447\u0451\u0442\u043D\u0443\u044E \u0437\u0430\u043F\u0438\u0441\u044C \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044F \u0432 SKLADIN \u0438 \u043F\u043E\u043B\u0443\u0447\u0438\u0442\u0435 7 \u0434\u043D\u0435\u0439 \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u043E\u0433\u043E \u043F\u0440\u043E\u0431\u043D\u043E\u0433\u043E \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u043A \u0441\u0438\u0441\u0442\u0435\u043C\u0435 \u0443\u0447\u0451\u0442\u0430 \u0441\u043C\u0435\u043D \u0438 \u0437\u0430\u0440\u043F\u043B\u0430\u0442\u044B."
  },
  "/demo": {
    path: "/demo",
    title: "\u0414\u0435\u043C\u043E\u043D\u0441\u0442\u0440\u0430\u0446\u0438\u044F \u0438\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441\u0430 SKLADIN \u2014 \u043E\u0437\u043D\u0430\u043A\u043E\u043C\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u0440\u0435\u0436\u0438\u043C",
    description: "\u0418\u0437\u0443\u0447\u0438\u0442\u0435 \u0440\u0435\u0430\u043B\u044C\u043D\u044B\u0439 \u0438\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441 \u043A\u0430\u0431\u0438\u043D\u0435\u0442\u0430 \u0440\u0443\u043A\u043E\u0432\u043E\u0434\u0438\u0442\u0435\u043B\u044F \u0438 \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0430 SKLADIN \u0432 \u0438\u0437\u043E\u043B\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u043E\u043C \u0440\u0435\u0436\u0438\u043C\u0435 \u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u0430 \u0431\u0435\u0437 \u0440\u0435\u0433\u0438\u0441\u0442\u0440\u0430\u0446\u0438\u0438."
  },
  "/app": {
    path: "/app",
    title: "\u0420\u0430\u0431\u043E\u0447\u0438\u0439 \u043A\u0430\u0431\u0438\u043D\u0435\u0442 \u2014 SKLADIN",
    description: "\u041B\u0438\u0447\u043D\u044B\u0439 \u043A\u0430\u0431\u0438\u043D\u0435\u0442 \u0443\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u044F \u0441\u043C\u0435\u043D\u0430\u043C\u0438, \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A\u0430\u043C\u0438, \u0441\u043A\u043B\u0430\u0434\u0430\u043C\u0438 \u0438 \u0437\u0430\u0440\u043F\u043B\u0430\u0442\u043E\u0439 SKLADIN."
  },
  "/admin": {
    path: "/admin",
    title: "\u0423\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0435 \u0441\u0438\u0441\u0442\u0435\u043C\u043E\u0439 \u2014 SKLADIN",
    description: "\u041F\u0430\u043D\u0435\u043B\u044C \u0430\u0434\u043C\u0438\u043D\u0438\u0441\u0442\u0440\u0430\u0442\u043E\u0440\u0430 \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B SKLADIN."
  }
};

// server.ts
dotenv.config();
var app = express();
var port = Number(process.env.PORT) || 3e3;
var isDev = process.env.NODE_ENV !== "production";
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "geolocation=(self), camera=(self), microphone=()");
  const allowIframe = isDev || process.env.ALLOW_IFRAME === "true";
  res.setHeader(
    "Content-Security-Policy",
    `default-src 'self' https: data: blob: 'unsafe-inline' 'unsafe-eval'; frame-ancestors ${allowIframe ? "*" : "'self'"};`
  );
  if (!isDev) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());
var allowedCorsOrigins = new Set(
  [
    process.env.APP_URL,
    ...(process.env.CORS_ORIGINS || "").split(",")
  ].map((v) => (v || "").trim().replace(/\/+$/, "")).filter((v) => v.startsWith("http://") || v.startsWith("https://"))
);
app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    if (!origin || isDev) {
      return callback(null, { origin: true, credentials: true });
    }
    const cleanOrigin = origin.replace(/\/+$/, "");
    const forwardedHost = req.headers["x-forwarded-host"]?.split(",")[0]?.trim();
    const requestHost = forwardedHost || req.headers.host;
    let sameHost = false;
    try {
      const parsed = new URL(cleanOrigin);
      sameHost = Boolean(requestHost && parsed.host === requestHost);
    } catch {
      sameHost = false;
    }
    if (sameHost || allowedCorsOrigins.has(cleanOrigin)) {
      return callback(null, { origin: true, credentials: true });
    }
    return callback(null, { origin: false });
  })
);
app.use(authenticate);
app.use("/api", csrfProtection);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/organization", organizationRouter);
app.use("/api/v1/billing", billingRouter);
app.use("/api/v1/public", publicRouter);
app.use("/api/v1/staff", staffRouter);
app.use("/api/v1/checkins", checkinsRouter);
app.use(["/api/v1/checkin-alerts", "/api/checkin-alerts"], checkinsRouter);
app.use("/api/v1/sales", salesRouter);
app.use("/api/v1/messages", messagesRouter);
app.use("/api/v1/notifications", notificationsRouter);
app.use("/api/v1/applications", applicationsRouter);
app.use("/api/v1/rates", ratesRouter);
app.use("/api/v1/locations", locationsRouter);
app.use("/api/v1/swaps", swapsRouter);
app.use("/api/v1/availability", availabilityRouter);
app.use("/api/v1/schedules", schedulesRouter);
app.use(["/api/v1/income-goals", "/api/v1/goals"], goalsRouter);
app.use("/api/v1/payback", paybackRouter);
app.use("/api/v1/bot", botRouter);
app.use("/api/v1/telegram", telegramRouter);
app.use("/api/v1/audit-logs", auditRouter);
app.use("/api/v1/support", supportRouter);
app.use("/api/v1/admin", adminRouter);
app.use("/api/v1/health", healthRouter);
app.get(["/api/pricing", "/api/v1/pricing"], async (_req, res) => {
  try {
    const live = await getLivePricingConfig();
    res.json({ success: true, plans: live.plans, periods: live.periods, discounts: live.discounts });
  } catch {
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0442\u0430\u0440\u0438\u0444\u043E\u0432" } });
  }
});
app.use("/api/auth", authRouter);
app.use("/api/organization", organizationRouter);
app.use("/api/billing", billingRouter);
app.use("/api/public", publicRouter);
app.use("/api/staff", staffRouter);
app.use("/api/checkins", checkinsRouter);
app.use("/api/sales", salesRouter);
app.use("/api/messages", messagesRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/applications", applicationsRouter);
app.use("/api/rates", ratesRouter);
app.use("/api/locations", locationsRouter);
app.use("/api/swaps", swapsRouter);
app.use("/api/availability", availabilityRouter);
app.use("/api/schedules", schedulesRouter);
app.use("/api/payback", paybackRouter);
app.use("/api/bot", botRouter);
app.use("/api/telegram", telegramRouter);
app.use("/api/audit-logs", auditRouter);
app.use("/api/support", supportRouter);
app.use("/api/admin", adminRouter);
app.use("/api/health", healthRouter);
app.use("/health", healthRouter);
function getBaseUrl(req) {
  const proto = req.headers["x-forwarded-proto"]?.split(",")[0]?.trim() || req.protocol || "http";
  const forwardedHost = req.headers["x-forwarded-host"]?.split(",")[0]?.trim();
  const host = forwardedHost || req.get("host") || `localhost:${port}`;
  return `${proto}://${host}`;
}
function escapeHtmlAttr(str) {
  return str.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function injectRouteSeoAndAnalytics(html, req) {
  const cleanPath = (req.path || "/").replace(/\/+$/, "") || "/";
  const metaKey = cleanPath.startsWith("/admin") ? "/admin" : cleanPath.startsWith("/app") ? "/app" : cleanPath;
  const meta = SEO_META_BY_PATH[metaKey] || SEO_META_BY_PATH["/"];
  const baseUrl = getBaseUrl(req);
  const canonicalUrl = `${baseUrl}${cleanPath === "/" ? "" : cleanPath}`;
  const isNoIndex = cleanPath.startsWith("/app") || cleanPath.startsWith("/admin") || cleanPath === "/login";
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeCanonical = escapeHtmlAttr(canonicalUrl);
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`).replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDesc}" />`).replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${safeTitle}" />`).replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${safeDesc}" />`);
  const extraHeadTags = [
    `<link rel="canonical" href="${safeCanonical}" />`,
    `<meta property="og:url" content="${safeCanonical}" />`,
    `<meta name="robots" content="${isNoIndex ? "noindex, nofollow" : "index, follow"}" />`
  ];
  if (cleanPath === "/") {
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "SKLADIN",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "ru",
      url: baseUrl,
      description: meta.description,
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "RUB",
        lowPrice: "1900",
        highPrice: "4900",
        offerCount: "3"
      }
    };
    extraHeadTags.push(`<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`);
  }
  const metrikaRaw = (process.env.VITE_YANDEX_METRIKA_ID || "").trim();
  if (/^\d{4,14}$/.test(metrikaRaw)) {
    extraHeadTags.push(
      `<script type="text/javascript">(function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})(window,document,"script","https://mc.yandex.ru/metrika/tag.js","ym");ym(${metrikaRaw},"init",{clickmap:true,trackLinks:true,accurateTrackBounce:true});</script>`
    );
  }
  out = out.replace("</head>", `    ${extraHeadTags.join("\n    ")}
  </head>`);
  return out;
}
app.get("/robots.txt", (req, res) => {
  const baseUrl = getBaseUrl(req);
  res.type("text/plain; charset=utf-8").send(
    [
      "User-agent: *",
      "Allow: /",
      "Allow: /features",
      "Allow: /pricing",
      "Allow: /about",
      "Allow: /contacts",
      "Allow: /faq",
      "Allow: /demo",
      "Allow: /privacy",
      "Allow: /terms",
      "Allow: /register",
      "Disallow: /app",
      "Disallow: /app/",
      "Disallow: /admin",
      "Disallow: /admin/",
      "Disallow: /api/",
      "",
      `Sitemap: ${baseUrl}/sitemap.xml`
    ].join("\n")
  );
});
app.get("/sitemap.xml", (req, res) => {
  const baseUrl = getBaseUrl(req);
  const nowDate = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const publicPaths = [
    { path: "/", priority: "1.0", freq: "weekly" },
    { path: "/features", priority: "0.9", freq: "weekly" },
    { path: "/pricing", priority: "0.9", freq: "weekly" },
    { path: "/demo", priority: "0.8", freq: "weekly" },
    { path: "/register", priority: "0.8", freq: "monthly" },
    { path: "/about", priority: "0.7", freq: "monthly" },
    { path: "/faq", priority: "0.7", freq: "monthly" },
    { path: "/contacts", priority: "0.7", freq: "monthly" },
    { path: "/privacy", priority: "0.3", freq: "yearly" },
    { path: "/terms", priority: "0.3", freq: "yearly" }
  ];
  const urls = publicPaths.map(
    (item) => `  <url>
    <loc>${baseUrl}${item.path === "/" ? "" : item.path}</loc>
    <lastmod>${nowDate}</lastmod>
    <changefreq>${item.freq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`
  ).join("\n");
  res.type("application/xml; charset=utf-8").send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`);
});
async function bootstrap() {
  try {
    await db.init();
    if (isDev) {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa"
      });
      app.use(vite.middlewares);
      app.use("*", async (req, res, next) => {
        if (req.originalUrl.startsWith("/api")) {
          return next();
        }
        try {
          const indexHtmlPath = path3.resolve(process.cwd(), "index.html");
          if (!fs3.existsSync(indexHtmlPath)) {
            return next();
          }
          let template = fs3.readFileSync(indexHtmlPath, "utf-8");
          template = await vite.transformIndexHtml(req.originalUrl, template);
          template = injectRouteSeoAndAnalytics(template, req);
          res.status(200).set({ "Content-Type": "text/html" }).end(template);
        } catch (e) {
          next(e);
        }
      });
    } else {
      const distDir = path3.resolve(process.cwd(), "dist");
      app.use(express.static(distDir, { index: false }));
      app.get("*", (req, res, next) => {
        if (req.originalUrl.startsWith("/api")) {
          return next();
        }
        const indexPath = path3.join(distDir, "index.html");
        if (!fs3.existsSync(indexPath)) {
          return res.status(404).send("App bundle not found");
        }
        const rawHtml = fs3.readFileSync(indexPath, "utf-8");
        const seoHtml = injectRouteSeoAndAnalytics(rawHtml, req);
        res.status(200).set({ "Content-Type": "text/html" }).send(seoHtml);
      });
    }
    app.use((err, _req, res, _next) => {
      console.error("[Global Error Handler]:", err);
      const status = err.status || 500;
      const message = isDev ? err.message || "Internal Server Error" : "\u0412\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u044F\u044F \u043E\u0448\u0438\u0431\u043A\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0430";
      res.status(status).json({
        success: false,
        error: {
          code: err.code || "INTERNAL_ERROR",
          message
        }
      });
    });
    const server = app.listen(port, "0.0.0.0", () => {
      console.log(`[Server] SKLADIN Full-Stack server running on http://0.0.0.0:${port}`);
      schedulerService.start();
    });
    server.on("error", async (err) => {
      console.error("[Server] HTTP server error:", err?.message || err);
      schedulerService.stop();
      await db.close();
      process.exit(1);
    });
    let shuttingDown = false;
    const shutdown = async () => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log("[Server] Gracefully shutting down...");
      schedulerService.stop();
      server.close(async () => {
        await db.close();
        console.log("[Server] HTTP server and database closed.");
        process.exit(0);
      });
      setTimeout(async () => {
        await db.close();
        process.exit(0);
      }, 3e3).unref();
    };
    process.on("SIGTERM", shutdown);
    process.on("SIGINT", shutdown);
  } catch (err) {
    console.error("[Bootstrap Error]:", err);
    process.exit(1);
  }
}
bootstrap();
