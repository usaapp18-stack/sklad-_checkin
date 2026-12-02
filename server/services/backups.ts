import fs from 'fs';
import path from 'path';
import { db } from '../db/index';

export interface BackupEntry {
  filename: string;
  engine: 'sqlite' | 'postgres';
  sizeBytes: number;
  createdAt: string;
  comment: string;
  createdBy?: string | null;
}

const BACKUPS_DIR = path.resolve(process.cwd(), 'backups');
const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+\.(sqlite|json)$/;

function ensureBackupsDir(): void {
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
}

export function resolveSafeBackupPath(filename: string): string {
  const base = path.basename(String(filename || '').trim());
  if (!SAFE_FILENAME_RE.test(base) || base.endsWith('.meta.json')) {
    throw new Error('Некорректное имя файла резервной копии');
  }
  ensureBackupsDir();
  const resolved = path.resolve(BACKUPS_DIR, base);
  if (!resolved.startsWith(BACKUPS_DIR + path.sep)) {
    throw new Error('Недопустимый путь к файлу резервной копии');
  }
  return resolved;
}

function getMetaPath(backupPath: string): string {
  return `${backupPath}.meta.json`;
}

function writeBackupMeta(backupPath: string, meta: Omit<BackupEntry, 'filename' | 'sizeBytes'>): void {
  try {
    fs.writeFileSync(getMetaPath(backupPath), JSON.stringify(meta, null, 2), 'utf8');
  } catch {}
}

function readBackupMeta(backupPath: string): Partial<BackupEntry> {
  const metaPath = getMetaPath(backupPath);
  if (!fs.existsSync(metaPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } catch {
    return {};
  }
}

export async function createManualBackup(params: {
  comment?: string;
  adminUserId?: string | null;
  prefix?: string;
}): Promise<BackupEntry> {
  ensureBackupsDir();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const cleanPrefix = (params.prefix || 'skladin').replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanComment = (params.comment || '').trim().slice(0, 240);

  if (!db.isUsingPostgres()) {
    db.checkpointSqlite('TRUNCATE');
    const sourceSqlite = process.env.SQLITE_PATH
      ? path.resolve(process.env.SQLITE_PATH)
      : path.resolve(process.cwd(), 'data', 'pvz_relational.sqlite');
    if (!fs.existsSync(sourceSqlite)) {
      throw new Error('Файл базы данных SQLite не найден');
    }
    const filename = `${cleanPrefix}_${stamp}.sqlite`;
    const destPath = resolveSafeBackupPath(filename);
    fs.copyFileSync(sourceSqlite, destPath);
    const createdAt = new Date().toISOString();
    writeBackupMeta(destPath, {
      engine: 'sqlite',
      createdAt,
      comment: cleanComment,
      createdBy: params.adminUserId || null,
    });
    const stat = fs.statSync(destPath);
    return {
      filename,
      engine: 'sqlite',
      sizeBytes: stat.size,
      createdAt,
      comment: cleanComment,
      createdBy: params.adminUserId || null,
    };
  }

  // PostgreSQL logical JSON snapshot across public tables
  const tablesRes = await db.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename ASC"
  );
  const snapshot: Record<string, any[]> = {};
  for (const row of tablesRes.rows) {
    if (!/^[a-zA-Z0-9_]+$/.test(row.tablename)) continue;
    const dataRes = await db.query(`SELECT * FROM "${row.tablename}"`);
    snapshot[row.tablename] = dataRes.rows;
  }

  const filename = `${cleanPrefix}_${stamp}.json`;
  const destPath = resolveSafeBackupPath(filename);
  const createdAt = new Date().toISOString();
  fs.writeFileSync(
    destPath,
    JSON.stringify(
      {
        engine: 'postgres',
        createdAt,
        comment: cleanComment,
        tables: snapshot,
      },
      null,
      2
    ),
    'utf8'
  );
  writeBackupMeta(destPath, {
    engine: 'postgres',
    createdAt,
    comment: cleanComment,
    createdBy: params.adminUserId || null,
  });
  const stat = fs.statSync(destPath);
  return {
    filename,
    engine: 'postgres',
    sizeBytes: stat.size,
    createdAt,
    comment: cleanComment,
    createdBy: params.adminUserId || null,
  };
}

export function listBackups(): BackupEntry[] {
  ensureBackupsDir();
  const entries = fs.readdirSync(BACKUPS_DIR);
  const items: BackupEntry[] = [];

  for (const name of entries) {
    if (!SAFE_FILENAME_RE.test(name) || name.endsWith('.meta.json')) continue;
    try {
      const fullPath = resolveSafeBackupPath(name);
      const stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;
      const meta = readBackupMeta(fullPath);
      const engine: 'sqlite' | 'postgres' =
        meta.engine === 'postgres' || name.endsWith('.json') ? 'postgres' : 'sqlite';
      items.push({
        filename: name,
        engine,
        sizeBytes: stat.size,
        createdAt: meta.createdAt || stat.mtime.toISOString(),
        comment: meta.comment || '',
        createdBy: meta.createdBy || null,
      });
    } catch {
      // skip invalid entries
    }
  }

  items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return items;
}

export async function restoreFromBackup(
  filename: string,
  adminUserId?: string | null
): Promise<{ safetyBackup: BackupEntry; restoredFilename: string }> {
  const backupPath = resolveSafeBackupPath(filename);
  if (!fs.existsSync(backupPath)) {
    throw new Error('Файл резервной копии не найден');
  }

  // Always capture a pre-restore safety snapshot before overwriting data
  const safetyBackup = await createManualBackup({
    comment: `Страховочная копия перед восстановлением ${filename}`,
    adminUserId,
    prefix: 'pre_restore',
  });

  if (filename.endsWith('.sqlite')) {
    if (db.isUsingPostgres()) {
      throw new Error('Невозможно восстановить SQLite-снимок в активную базу PostgreSQL');
    }
    await db.restoreSqliteFile(backupPath);
    return { safetyBackup, restoredFilename: filename };
  }

  // JSON snapshot restore (PostgreSQL or legacy scripts/backup.ts JSON)
  const raw = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  const tables: Record<string, any[]> = raw?.tables || raw;
  if (!tables || typeof tables !== 'object') {
    throw new Error('Некорректная структура JSON резервной копии');
  }

  const orderedTables = Object.keys(tables).filter(
    t => /^[a-zA-Z0-9_]+$/.test(t) && t !== 'schema_migrations'
  );

  await db.transaction(async client => {
    if (db.isUsingPostgres()) {
      await client.query("SET LOCAL session_replication_role = 'replica'");
      for (const tbl of orderedTables) {
        await client.query(`DELETE FROM "${tbl}"`);
      }
      for (const tbl of orderedTables) {
        const rows = Array.isArray(tables[tbl]) ? tables[tbl] : [];
        for (const row of rows) {
          const cols = Object.keys(row).filter(c => /^[a-zA-Z0-9_]+$/.test(c));
          if (cols.length === 0) continue;
          const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(', ');
          await client.query(
            `INSERT INTO "${tbl}" (${cols.map(c => `"${c}"`).join(', ')}) VALUES (${placeholders})`,
            cols.map(c => row[c])
          );
        }
      }
    } else {
      await client.query('PRAGMA foreign_keys = OFF');
      for (const tbl of orderedTables) {
        await client.query(`DELETE FROM "${tbl}"`);
      }
      for (const tbl of orderedTables) {
        const rows = Array.isArray(tables[tbl]) ? tables[tbl] : [];
        for (const row of rows) {
          const cols = Object.keys(row).filter(c => /^[a-zA-Z0-9_]+$/.test(c));
          if (cols.length === 0) continue;
          const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(', ');
          await client.query(
            `INSERT OR IGNORE INTO "${tbl}" (${cols.map(c => `"${c}"`).join(', ')}) VALUES (${placeholders})`,
            cols.map(c => row[c])
          );
        }
      }
      await client.query('PRAGMA foreign_keys = ON');
    }
  });

  return { safetyBackup, restoredFilename: filename };
}

export function deleteBackupFile(filename: string): void {
  const backupPath = resolveSafeBackupPath(filename);
  if (!fs.existsSync(backupPath)) {
    throw new Error('Файл резервной копии не найден');
  }
  fs.unlinkSync(backupPath);
  const metaPath = getMetaPath(backupPath);
  if (fs.existsSync(metaPath)) {
    try {
      fs.unlinkSync(metaPath);
    } catch {}
  }
}
