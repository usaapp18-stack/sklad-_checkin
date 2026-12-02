import { Request } from 'express';
import { db } from '../db/index';
import { v4 as uuidv4 } from 'uuid';

export type AuditCategory =
  | 'Пользователь'
  | 'Оплата/Заказ'
  | 'Тарифы'
  | 'Промокоды'
  | 'Поддержка'
  | 'Подписки'
  | 'Система';

const SENSITIVE_KEY_PARTS = [
  'password',
  'passwordhash',
  'password_hash',
  'passwordplain',
  'password_plain',
  'temppassword',
  'temp_password',
  'token',
  'secret',
  'apikey',
  'api_key',
  'authorization',
  'cookie',
];

export function maskSensitiveData(value: unknown, depth = 0): any {
  if (depth > 6 || value == null) return value;
  if (Array.isArray(value)) {
    return value.map(item => maskSensitiveData(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      const normalizedKey = k.toLowerCase();
      if (SENSITIVE_KEY_PARTS.some(part => normalizedKey.includes(part))) {
        out[k] = '••••••••';
      } else {
        out[k] = maskSensitiveData(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export async function logAudit(
  req: Request | null,
  userId: string | null,
  action: string,
  entity: string,
  entityId: string | null,
  details?: Record<string, any>,
  organizationId?: string | null
): Promise<void> {
  try {
    const id = `aud-${uuidv4()}`;
    const ip = req ? (req.ip || req.socket.remoteAddress || null) : null;
    const userAgent = req ? (req.headers['user-agent'] || null) : null;
    const maskedDetails = details ? maskSensitiveData(details) : null;
    const detailsStr = maskedDetails ? JSON.stringify(maskedDetails) : null;
    const resolvedOrgId = organizationId ?? req?.user?.organizationId ?? null;

    await db.query(
      `INSERT INTO audit_logs (id, organization_id, user_id, action, entity, entity_id, ip, user_agent, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, resolvedOrgId, userId, action, entity, entityId, ip, userAgent, detailsStr]
    );
  } catch (err) {
    console.error('[AuditLog] Error recording audit log:', err);
  }
}

export async function logAdminAudit(params: {
  req: Request | null;
  adminUserId: string | null;
  category: AuditCategory;
  action: string;
  entity: string;
  entityId?: string | null;
  organizationId?: string | null;
  oldValue?: Record<string, any> | null;
  newValue?: Record<string, any> | null;
  details?: Record<string, any> | null;
}): Promise<void> {
  try {
    const id = `aud-${uuidv4()}`;
    const ip = params.req ? (params.req.ip || params.req.socket.remoteAddress || null) : null;
    const userAgent = params.req ? (params.req.headers['user-agent'] || null) : null;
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
        detailsStr,
      ]
    );
  } catch (err) {
    console.error('[AdminAuditLog] Error recording admin audit log:', err);
  }
}
