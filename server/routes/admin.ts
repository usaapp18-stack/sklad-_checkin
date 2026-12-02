import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import * as XLSX from 'xlsx';
import { db } from '../db/index';
import {
  ALL_PLATFORM_ROLES,
  hashSessionToken,
  isSecureRequest,
  isValidPlatformRole,
  requirePlatformRole,
  setCsrfCookie,
} from '../middleware/auth';
import { logAdminAudit } from '../services/audit';
import {
  ManualGrantDurationKey,
  activatePaidSubscription,
  createOrganizationWithTrial,
  getOrganizationSubscription,
  getOrganizationUsage,
  grantManualSubscription,
  revokeSubscription,
} from '../services/subscription';
import {
  calculateLiveTariffPrice,
  getLivePricingConfig,
  validatePromoCode,
} from '../services/pricing';
import { telegramService } from '../services/telegram';
import {
  getSupportTicketById,
  syncContactLeadsToSupportTickets,
} from '../services/support';
import {
  createManualBackup,
  deleteBackupFile,
  listBackups,
  restoreFromBackup,
} from '../services/backups';
import {
  BillingPeriodMonths,
  TARIFF_BY_ID,
  TariffId,
  isValidTariffId,
  normalizeBillingPeriod,
} from '../../src/config/tariffs';
import { normalizePhone } from './auth';

export const adminRouter = Router();

const VALID_GRANT_DURATIONS: ManualGrantDurationKey[] = ['24h', '7d', '1m', '3m', '6m', '12m', 'lifetime'];

function generateTempPassword(length = 10): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

// ============================================================================
// First-Run Super Admin Bootstrap (ONLY available when zero super_admin exist)
// ============================================================================
adminRouter.get('/bootstrap-status', async (_req: Request, res: Response): Promise<void> => {
  try {
    const countRes = await db.query<{ count: string | number }>(
      "SELECT COUNT(*) AS count FROM users WHERE platform_role = 'super_admin' AND status = 'active'"
    );
    const count = Number(countRes.rows[0]?.count || 0);
    res.json({ success: true, needsBootstrap: count === 0 });
  } catch (err) {
    console.error('[Admin] Bootstrap status error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка проверки инициализации' } });
  }
});

adminRouter.post('/bootstrap-claim', async (req: Request, res: Response): Promise<void> => {
  try {
    const countRes = await db.query<{ count: string | number }>(
      "SELECT COUNT(*) AS count FROM users WHERE platform_role = 'super_admin' AND status = 'active'"
    );
    if (Number(countRes.rows[0]?.count || 0) > 0) {
      res.status(403).json({
        success: false,
        error: { code: 'BOOTSTRAP_COMPLETED', message: 'Владелец платформы уже настроен. Выполните вход.' },
      });
      return;
    }

    // Option A: Authenticated active manager claims super_admin
    if (req.user) {
      if (req.user.role !== 'manager') {
        res.status(403).json({
          success: false,
          error: { code: 'FORBIDDEN', message: 'Только аккаунт руководителя может быть повышен до владельца платформы' },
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
        category: 'Система',
        action: 'BOOTSTRAP_SUPER_ADMIN',
        entity: 'user',
        entityId: req.user.id,
        oldValue: { platformRole: null },
        newValue: { platformRole: 'super_admin' },
      });
      res.json({ success: true, mode: 'promoted', platformRole: 'super_admin' });
      return;
    }

    // Option B: Create initial super_admin user
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (name.length < 2 || !email.includes('@') || password.length < 8) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Укажите имя, корректный Email и пароль не менее 8 символов' },
      });
      return;
    }

    const dup = await db.query<{ id: string }>(
      "SELECT id FROM users WHERE LOWER(login) = LOWER($1) OR LOWER(COALESCE(email, '')) = LOWER($1) LIMIT 1",
      [email]
    );
    if (dup.rows.length > 0) {
      res.status(409).json({
        success: false,
        error: { code: 'ACCOUNT_EXISTS', message: 'Пользователь с таким Email уже существует — войдите и подтвердите права.' },
      });
      return;
    }

    const userId = `adm-${uuidv4()}`;
    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);

    await db.query(
      `INSERT INTO users (id, login, email, password_hash, name, role, platform_role, status, is_part_time)
       VALUES ($1, $2, $2, $3, $4, 'manager', 'super_admin', 'active', FALSE)`,
      [userId, email, passwordHash, name]
    );

    const sessionToken = uuidv4();
    const tokenHash = hashSessionToken(sessionToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await db.query(
      'INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)',
      [`sess-${uuidv4()}`, userId, tokenHash, expiresAt]
    );

    const isHttps = isSecureRequest(req);
    res.cookie('pvz_session', sessionToken, {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? 'none' : 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      ...(isHttps ? { partitioned: true } : {}),
    } as any);
    const csrfToken = setCsrfCookie(res, req);

    await logAdminAudit({
      req,
      adminUserId: userId,
      category: 'Система',
      action: 'BOOTSTRAP_CREATE_SUPER_ADMIN',
      entity: 'user',
      entityId: userId,
      oldValue: null,
      newValue: { email, name, platformRole: 'super_admin' },
    });

    res.status(201).json({
      success: true,
      mode: 'created',
      token: sessionToken,
      csrfToken,
      platformRole: 'super_admin',
    });
  } catch (err) {
    console.error('[Admin] Bootstrap claim error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка инициализации владельца' } });
  }
});

// ============================================================================
// Topbar Meta & Overview Dashboard
// ============================================================================
adminRouter.get('/meta', requirePlatformRole(ALL_PLATFORM_ROLES), async (req: Request, res: Response): Promise<void> => {
  try {
    await syncContactLeadsToSupportTickets();
    const unreadRes = await db.query<{ count: string | number }>(
      "SELECT COUNT(*) AS count FROM support_tickets WHERE unread_for_admin = TRUE OR status = 'new'"
    );
    res.json({
      success: true,
      platformRole: req.user!.platformRole,
      unreadTickets: Number(unreadRes.rows[0]?.count || 0),
      telegramConfigured: telegramService.isConfigured(),
    });
  } catch (err) {
    console.error('[Admin] Meta error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка загрузки метаданных' } });
  }
});

adminRouter.get('/overview', requirePlatformRole(ALL_PLATFORM_ROLES), async (_req: Request, res: Response): Promise<void> => {
  try {
    await syncContactLeadsToSupportTickets();
    const now = new Date();
    const sevenDaysLaterIso = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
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
      recentOrdersRes,
    ] = await Promise.all([
      db.query<{ count: string | number }>(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'manager' AND platform_role IS NULL"
      ),
      db.query<{ count: string | number }>('SELECT COUNT(*) AS count FROM organizations'),
      db.query<{ status: string; tariff_id: string }>(
        'SELECT status, tariff_id FROM subscriptions'
      ),
      db.query<{ total: string | number }>(
        "SELECT COALESCE(SUM(amount_rub), 0) AS total FROM payments WHERE status = 'succeeded'"
      ),
      db.query<{ total: string | number }>(
        "SELECT COALESCE(SUM(amount_rub), 0) AS total FROM payments WHERE status = 'succeeded' AND COALESCE(paid_at, created_at) >= $1",
        [monthStartIso]
      ),
      db.query<{ count: string | number }>(
        "SELECT COUNT(*) AS count FROM payments WHERE status = 'pending'"
      ),
      db.query<{ total: string | number; unread: string | number; open_count: string | number }>(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN unread_for_admin = TRUE OR status = 'new' THEN 1 ELSE 0 END) AS unread,
                SUM(CASE WHEN status IN ('new', 'in_progress') THEN 1 ELSE 0 END) AS open_count
         FROM support_tickets`
      ),
      db.query<{
        id: string;
        organization_id: string;
        organization_name: string;
        owner_name?: string;
        owner_email?: string;
        tariff_id: string;
        status: string;
        trial_ends_at?: string;
        current_period_end?: string;
      }>(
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
      db.query<{
        id: string;
        organization_name: string;
        tariff_id: string;
        period_months: number;
        amount_rub: number;
        payment_method: string;
        status: string;
        invoice_number?: string;
        created_at: string;
      }>(
        `SELECT p.id, o.name AS organization_name, p.tariff_id, p.period_months, p.amount_rub,
                p.payment_method, p.status, p.invoice_number, p.created_at
         FROM payments p
         LEFT JOIN organizations o ON o.id = p.organization_id
         ORDER BY p.created_at DESC
         LIMIT 8`
      ),
    ]);

    let activePaid = 0;
    let activeTrial = 0;
    let expiredReadonly = 0;
    const tariffDist: Record<TariffId, number> = { start: 0, business: 0, maximum: 0 };

    for (const s of subsRes.rows) {
      if (s.status === 'active') activePaid++;
      else if (s.status === 'trial') activeTrial++;
      else if (s.status === 'expired_readonly') expiredReadonly++;
      if (isValidTariffId(s.tariff_id) && s.status !== 'expired_readonly') {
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
        unreadTickets: Number(ticketsRes.rows[0]?.unread || 0),
      },
      tariffDistribution: [
        { id: 'start', name: 'Старт', count: tariffDist.start, color: '#111111' },
        { id: 'business', name: 'Бизнес', count: tariffDist.business, color: '#2f63ff' },
        { id: 'maximum', name: 'Максимум', count: tariffDist.maximum, color: '#16a34a' },
      ],
      expiringSoon: expiringRes.rows.map(r => ({
        subscriptionId: r.id,
        organizationId: r.organization_id,
        organizationName: r.organization_name,
        ownerName: r.owner_name || '—',
        ownerEmail: r.owner_email || '',
        tariffId: r.tariff_id,
        status: r.status,
        endsAt: r.status === 'trial' ? r.trial_ends_at : r.current_period_end,
      })),
      recentOrders: recentOrdersRes.rows.map(r => ({
        id: r.id,
        organizationName: r.organization_name || 'Организация',
        tariffId: r.tariff_id,
        periodMonths: Number(r.period_months || 1),
        amountRub: Number(r.amount_rub || 0),
        paymentMethod: r.payment_method,
        status: r.status,
        invoiceNumber: r.invoice_number || null,
        createdAt: new Date(r.created_at).toISOString(),
      })),
      telegramStatus: {
        configured: telegramService.isConfigured(),
        hasToken: Boolean(process.env.TELEGRAM_BOT_TOKEN),
        hasChatId: Boolean(process.env.MANAGER_TELEGRAM_ID),
      },
    });
  } catch (err) {
    console.error('[Admin] Overview error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка загрузки обзора' } });
  }
});

adminRouter.post('/telegram/test', requirePlatformRole(['super_admin', 'admin', 'manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    if (!telegramService.isConfigured()) {
      res.status(400).json({
        success: false,
        error: { code: 'TELEGRAM_NOT_CONFIGURED', message: 'Задайте TELEGRAM_BOT_TOKEN и MANAGER_TELEGRAM_ID в .env на сервере.' },
      });
      return;
    }
    const result = await telegramService.sendMessage(
      `✅ *SKLADIN Admin: тест связи*\nИнициатор: ${req.user!.name}\nВремя: ${new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })} МСК`
    );
    if (!result.success) {
      res.status(502).json({ success: false, error: { code: 'TELEGRAM_ERROR', message: result.error || 'Ошибка Telegram API' } });
      return;
    }
    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Система',
      action: 'TELEGRAM_TEST',
      entity: 'telegram',
      details: { ok: true },
    });
    res.json({ success: true, message: 'Тестовое уведомление отправлено в Telegram' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message } });
  }
});

adminRouter.post('/telegram/report', requirePlatformRole(['super_admin', 'admin', 'manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    if (!telegramService.isConfigured()) {
      res.status(400).json({
        success: false,
        error: { code: 'TELEGRAM_NOT_CONFIGURED', message: 'Задайте TELEGRAM_BOT_TOKEN и MANAGER_TELEGRAM_ID в .env на сервере.' },
      });
      return;
    }
    const [orgsRes, activeRes, trialRes, revRes, ticketRes] = await Promise.all([
      db.query<{ c: string | number }>('SELECT COUNT(*) AS c FROM organizations'),
      db.query<{ c: string | number }>("SELECT COUNT(*) AS c FROM subscriptions WHERE status = 'active'"),
      db.query<{ c: string | number }>("SELECT COUNT(*) AS c FROM subscriptions WHERE status = 'trial'"),
      db.query<{ total: string | number }>("SELECT COALESCE(SUM(amount_rub), 0) AS total FROM payments WHERE status = 'succeeded'"),
      db.query<{ c: string | number }>("SELECT COUNT(*) AS c FROM support_tickets WHERE unread_for_admin = TRUE OR status = 'new'"),
    ]);

    const msg = [
      `📊 *Сводка платформы SKLADIN*`,
      `🏢 Организаций: *${Number(orgsRes.rows[0]?.c || 0)}*`,
      `💎 Платных подписок: *${Number(activeRes.rows[0]?.c || 0)}*`,
      `⏳ На триале: *${Number(trialRes.rows[0]?.c || 0)}*`,
      `💰 Выручка всего: *${Number(revRes.rows[0]?.total || 0).toLocaleString('ru-RU')} ₽*`,
      `🆘 Непрочитанных тикетов: *${Number(ticketRes.rows[0]?.c || 0)}*`,
    ].join('\n');

    const result = await telegramService.sendMessage(msg);
    if (!result.success) {
      res.status(502).json({ success: false, error: { code: 'TELEGRAM_ERROR', message: result.error || 'Ошибка отправки в Telegram' } });
      return;
    }
    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Система',
      action: 'TELEGRAM_SUMMARY_REPORT',
      entity: 'telegram',
      details: { sent: true },
    });
    res.json({ success: true, message: 'Сводка по платформе отправлена в Telegram' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message } });
  }
});

// ============================================================================
// Clients, Organizations & Subscriptions
// ============================================================================
adminRouter.get('/users', requirePlatformRole(['super_admin', 'admin', 'manager', 'support']), async (req: Request, res: Response): Promise<void> => {
  try {
    const search = String(req.query.search || '').trim();
    const statusFilter = String(req.query.status || 'all').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(10, Number(req.query.limit || 50)));
    const offset = (page - 1) * limit;

    const conditions: string[] = ["(u.role = 'manager' OR u.platform_role IS NOT NULL)"];
    const params: any[] = [];
    let paramIdx = 1;

    if (search) {
      const pattern = `%${search.toLowerCase()}%`;
      conditions.push(
        `(LOWER(u.name) LIKE $${paramIdx} OR LOWER(COALESCE(u.email, '')) LIKE $${paramIdx} OR LOWER(u.login) LIKE $${paramIdx} OR LOWER(COALESCE(u.phone, '')) LIKE $${paramIdx} OR LOWER(COALESCE(o.name, '')) LIKE $${paramIdx})`
      );
      params.push(pattern);
      paramIdx++;
    }

    if (statusFilter === 'trial') {
      conditions.push("s.status = 'trial'");
    } else if (statusFilter === 'active') {
      conditions.push("s.status = 'active'");
    } else if (statusFilter === 'expired_readonly') {
      conditions.push("s.status = 'expired_readonly'");
    } else if (statusFilter === 'none') {
      conditions.push('s.id IS NULL');
    } else if (statusFilter === 'platform') {
      conditions.push('u.platform_role IS NOT NULL');
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await db.query<{ count: string | number }>(
      `SELECT COUNT(*) AS count
       FROM users u
       LEFT JOIN organizations o ON o.id = u.active_organization_id
       LEFT JOIN subscriptions s ON s.organization_id = o.id
       ${whereSql}`,
      params
    );
    const total = Number(countRes.rows[0]?.count || 0);

    const rowsRes = await db.query<{
      id: string;
      login: string;
      email?: string | null;
      phone?: string | null;
      name: string;
      role: string;
      platform_role?: string | null;
      status: string;
      active_organization_id?: string | null;
      organization_name?: string | null;
      organization_inn?: string | null;
      sub_id?: string | null;
      sub_tariff_id?: string | null;
      sub_status?: string | null;
      sub_period_months?: number | null;
      trial_ends_at?: string | null;
      current_period_end?: string | null;
      created_at: string;
    }>(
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
      users: rowsRes.rows.map(r => ({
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
        subscription: r.sub_id
          ? {
              id: r.sub_id,
              tariffId: r.sub_tariff_id,
              status: r.sub_status,
              periodMonths: Number(r.sub_period_months || 1),
              endsAt: r.sub_status === 'trial' ? r.trial_ends_at : r.current_period_end,
            }
          : null,
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error('[Admin] List users error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка загрузки списка клиентов' } });
  }
});

adminRouter.get('/users/:id', requirePlatformRole(['super_admin', 'admin', 'manager', 'support']), async (req: Request, res: Response): Promise<void> => {
  try {
    const userRes = await db.query<{
      id: string;
      login: string;
      email?: string | null;
      phone?: string | null;
      name: string;
      role: string;
      platform_role?: string | null;
      status: string;
      active_organization_id?: string | null;
      created_at: string;
    }>(
      `SELECT id, login, email, phone, name, role, platform_role, status, active_organization_id, created_at
       FROM users WHERE id = $1`,
      [req.params.id]
    );

    if (userRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Пользователь не найден' } });
      return;
    }

    const u = userRes.rows[0];
    let organization: any = null;
    let subscription: any = null;
    let usage: any = null;
    let history: any[] = [];
    let payments: any[] = [];

    if (u.active_organization_id) {
      const [orgRes, subInfo, orgUsage, histRes, payRes] = await Promise.all([
        db.query('SELECT id, name, inn, timezone, created_at FROM organizations WHERE id = $1', [u.active_organization_id]),
        getOrganizationSubscription(u.active_organization_id),
        getOrganizationUsage(u.active_organization_id),
        db.query(
          'SELECT id, previous_status, new_status, tariff_id, billing_period_months, reason, created_at FROM subscription_history WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 20',
          [u.active_organization_id]
        ),
        db.query(
          'SELECT id, tariff_id, period_months, amount_rub, payment_method, status, invoice_number, promo_code, created_at, paid_at FROM payments WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 20',
          [u.active_organization_id]
        ),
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
        createdAt: new Date(u.created_at).toISOString(),
      },
      organization,
      subscription,
      usage,
      subscriptionHistory: history,
      payments,
    });
  } catch (err) {
    console.error('[Admin] User detail error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка загрузки карточки клиента' } });
  }
});

adminRouter.post('/users', requirePlatformRole(['super_admin', 'admin', 'manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = req.body?.phone ? normalizePhone(String(req.body.phone)) : '';
    const password = String(req.body?.password || '').trim() || generateTempPassword(10);
    const organizationName = String(req.body?.organizationName || '').trim() || `Организация ${name}`;
    const inn = req.body?.inn ? String(req.body.inn).trim().slice(0, 20) : undefined;
    const tariffId: TariffId = isValidTariffId(req.body?.tariffId) ? req.body.tariffId : 'business';
    const initialPlanDuration = String(req.body?.durationKey || 'trial');

    if (name.length < 2 || (!email && !phone)) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Укажите ФИО клиента и Email или телефон' },
      });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Пароль должен содержать минимум 6 символов' },
      });
      return;
    }

    const loginValue = phone || email;
    const dupRes = await db.query<{ id: string }>(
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
        error: { code: 'ACCOUNT_EXISTS', message: 'Пользователь с таким Email, телефоном или логином уже существует' },
      });
      return;
    }

    const userId = `mgr-${uuidv4()}`;
    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);

    await db.query(
      `INSERT INTO users (id, login, email, phone, password_hash, name, role, status, is_part_time, position)
       VALUES ($1, $2, $3, $4, $5, $6, 'manager', 'active', FALSE, 'Начальник склада')`,
      [userId, loginValue, email || null, phone || null, passwordHash, name]
    );

    const { organization } = await createOrganizationWithTrial({
      ownerUserId: userId,
      name: organizationName,
      inn,
      selectedTariffId: tariffId,
      selectedPeriodMonths: 3,
    });

    if (initialPlanDuration === 'none') {
      await revokeSubscription({ organizationId: organization.id, actorUserId: req.user!.id, reason: 'ADMIN_CREATE_NO_SUB' });
    } else if (VALID_GRANT_DURATIONS.includes(initialPlanDuration as ManualGrantDurationKey)) {
      await grantManualSubscription({
        organizationId: organization.id,
        tariffId,
        durationKey: initialPlanDuration as ManualGrantDurationKey,
        actorUserId: req.user!.id,
        reason: 'ADMIN_USER_CREATE_GRANT',
      });
    }

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Пользователь',
      action: 'ADMIN_CREATE_CLIENT',
      entity: 'user',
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
        passwordHash: 'seeded',
      },
    });

    res.status(201).json({
      success: true,
      userId,
      organizationId: organization.id,
      temporaryPassword: password,
    });
  } catch (err) {
    console.error('[Admin] Create user error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка создания клиента' } });
  }
});

adminRouter.patch('/users/:id', requirePlatformRole(['super_admin', 'admin', 'manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const existingRes = await db.query<{
      id: string;
      name: string;
      email?: string | null;
      phone?: string | null;
      status: string;
      platform_role?: string | null;
      active_organization_id?: string | null;
    }>(
      'SELECT id, name, email, phone, status, platform_role, active_organization_id FROM users WHERE id = $1',
      [req.params.id]
    );

    if (existingRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Пользователь не найден' } });
      return;
    }

    const prev = existingRes.rows[0];
    const nextName = req.body?.name !== undefined ? String(req.body.name).trim() : prev.name;
    const nextEmail = req.body?.email !== undefined ? (String(req.body.email).trim().toLowerCase() || null) : prev.email || null;
    const nextPhone = req.body?.phone !== undefined ? (String(req.body.phone).trim() ? normalizePhone(String(req.body.phone)) : null) : prev.phone || null;
    const nextStatus = ['active', 'blocked', 'archived'].includes(String(req.body?.status)) ? String(req.body.status) : prev.status;

    let nextPlatformRole: string | null = prev.platform_role || null;
    if (req.body?.platformRole !== undefined) {
      const requestedRole = req.body.platformRole === null || req.body.platformRole === '' ? null : String(req.body.platformRole);
      if (requestedRole !== nextPlatformRole) {
        if (req.user!.platformRole !== 'super_admin') {
          res.status(403).json({
            success: false,
            error: { code: 'FORBIDDEN', message: 'Назначать или изменять роль платформы может только Владелец (super_admin)' },
          });
          return;
        }
        if (requestedRole !== null && !isValidPlatformRole(requestedRole)) {
          res.status(400).json({
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Некорректная роль платформы' },
          });
          return;
        }
        if (prev.platform_role === 'super_admin' && requestedRole !== 'super_admin') {
          const saCount = await db.query<{ c: string | number }>(
            "SELECT COUNT(*) AS c FROM users WHERE platform_role = 'super_admin' AND status = 'active'"
          );
          if (Number(saCount.rows[0]?.c || 0) <= 1) {
            res.status(400).json({
              success: false,
              error: { code: 'LAST_SUPER_ADMIN', message: 'Нельзя снять роль последнего владельца платформы (super_admin)' },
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

    if (nextStatus !== 'active') {
      await db.query('DELETE FROM sessions WHERE user_id = $1', [prev.id]);
    }

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Пользователь',
      action: 'ADMIN_UPDATE_USER',
      entity: 'user',
      entityId: prev.id,
      organizationId: prev.active_organization_id || null,
      oldValue: {
        name: prev.name,
        email: prev.email || null,
        phone: prev.phone || null,
        status: prev.status,
        platformRole: prev.platform_role || null,
      },
      newValue: {
        name: nextName,
        email: nextEmail,
        phone: nextPhone,
        status: nextStatus,
        platformRole: nextPlatformRole,
      },
    });

    res.json({ success: true });
  } catch (err) {
    console.error('[Admin] Update user error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка обновления профиля' } });
  }
});

adminRouter.post('/users/:id/reset-password', requirePlatformRole(['super_admin', 'admin', 'manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const userRes = await db.query<{ id: string; name: string; email?: string | null; active_organization_id?: string | null; platform_role?: string | null }>(
      'SELECT id, name, email, active_organization_id, platform_role FROM users WHERE id = $1',
      [req.params.id]
    );
    if (userRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Пользователь не найден' } });
      return;
    }
    const target = userRes.rows[0];
    if (target.platform_role === 'super_admin' && req.user!.platformRole !== 'super_admin') {
      res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Недостаточно прав' } });
      return;
    }

    const customPassword = req.body?.newPassword ? String(req.body.newPassword).trim() : '';
    if (customPassword && customPassword.length < 6) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Пароль должен быть не короче 6 символов' } });
      return;
    }
    const tempPassword = customPassword || generateTempPassword(10);
    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(tempPassword, salt);

    await db.query(
      'UPDATE users SET password_hash = $1, password_plain = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [passwordHash, target.id]
    );

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Пользователь',
      action: 'ADMIN_RESET_TEMP_PASSWORD',
      entity: 'user',
      entityId: target.id,
      organizationId: target.active_organization_id || null,
      oldValue: { passwordHash: 'previous' },
      newValue: { passwordHash: 'rotated' },
    });

    res.json({
      success: true,
      temporaryPassword: tempPassword,
      userName: target.name,
      email: target.email || null,
    });
  } catch (err) {
    console.error('[Admin] Reset password error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка сброса пароля' } });
  }
});

// Quick or Card Subscription Grant / Revoke
adminRouter.post('/subscriptions/grant', requirePlatformRole(['super_admin', 'admin', 'manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const emailOrLogin = String(req.body?.emailOrLogin || '').trim();
    const userIdParam = String(req.body?.userId || '').trim();
    const orgIdParam = String(req.body?.organizationId || '').trim();
    const tariffId: TariffId = isValidTariffId(req.body?.tariffId) ? req.body.tariffId : 'business';
    const durationKey = String(req.body?.durationKey || '1m') as ManualGrantDurationKey;

    if (!VALID_GRANT_DURATIONS.includes(durationKey)) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Некорректный срок подписки' } });
      return;
    }

    let targetOrgId = orgIdParam;
    let targetUserId = userIdParam;
    let targetEmail = '';
    let targetUserName = '';

    if (!targetOrgId) {
      let userRow: { id: string; name: string; email?: string | null; active_organization_id?: string | null } | undefined;
      if (targetUserId) {
        const r = await db.query<any>(
          'SELECT id, name, email, active_organization_id FROM users WHERE id = $1 LIMIT 1',
          [targetUserId]
        );
        userRow = r.rows[0];
      } else if (emailOrLogin) {
        const normalized = normalizePhone(emailOrLogin);
        const r = await db.query<any>(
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
          error: { code: 'USER_NOT_FOUND', message: 'Клиент с таким Email или логином не найден' },
        });
        return;
      }

      targetUserId = userRow.id;
      targetEmail = userRow.email || '';
      targetUserName = userRow.name;
      targetOrgId = userRow.active_organization_id || '';

      if (!targetOrgId) {
        const created = await createOrganizationWithTrial({
          ownerUserId: userRow.id,
          name: `Организация ${userRow.name}`,
          selectedTariffId: tariffId,
          selectedPeriodMonths: 1,
        });
        targetOrgId = created.organization.id;
      }
    }

    const { previous, current } = await grantManualSubscription({
      organizationId: targetOrgId,
      tariffId,
      durationKey,
      actorUserId: req.user!.id,
    });

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Подписки',
      action: 'ADMIN_GRANT_SUBSCRIPTION',
      entity: 'subscription',
      entityId: current.id,
      organizationId: targetOrgId,
      oldValue: previous
        ? {
            status: previous.status,
            tariffId: previous.tariffId,
            endsAt: previous.status === 'trial' ? previous.trialEndsAt : previous.currentPeriodEnd,
          }
        : null,
      newValue: {
        status: current.status,
        tariffId: current.tariffId,
        durationKey,
        endsAt: current.currentPeriodEnd,
      },
      details: { targetUserId, targetEmail, targetUserName },
    });

    res.json({ success: true, subscription: current });
  } catch (err) {
    console.error('[Admin] Grant subscription error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка выдачи подписки' } });
  }
});

adminRouter.post('/subscriptions/revoke', requirePlatformRole(['super_admin', 'admin', 'manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const organizationId = String(req.body?.organizationId || '').trim();
    if (!organizationId) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Укажите organizationId' } });
      return;
    }

    const { previous, current } = await revokeSubscription({
      organizationId,
      actorUserId: req.user!.id,
    });

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Подписки',
      action: 'ADMIN_REVOKE_SUBSCRIPTION',
      entity: 'subscription',
      entityId: current?.id || previous?.id || null,
      organizationId,
      oldValue: previous ? { status: previous.status, tariffId: previous.tariffId, endsAt: previous.currentPeriodEnd || previous.trialEndsAt } : null,
      newValue: current ? { status: current.status, tariffId: current.tariffId } : null,
    });

    res.json({ success: true, subscription: current });
  } catch (err) {
    console.error('[Admin] Revoke subscription error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка отзыва подписки' } });
  }
});

// ============================================================================
// Payments & B2B Invoices (Orders)
// ============================================================================
adminRouter.get('/orders', requirePlatformRole(['super_admin', 'admin', 'manager', 'pricing_manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const search = String(req.query.search || '').trim();
    const statusFilter = String(req.query.status || 'all').trim();
    const methodFilter = String(req.query.method || 'all').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(10, Number(req.query.limit || 50)));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: any[] = [];
    let paramIdx = 1;

    if (search) {
      const pattern = `%${search.toLowerCase()}%`;
      conditions.push(
        `(LOWER(p.id) LIKE $${paramIdx} OR LOWER(COALESCE(p.invoice_number, '')) LIKE $${paramIdx} OR LOWER(COALESCE(o.name, '')) LIKE $${paramIdx} OR LOWER(COALESCE(u.email, '')) LIKE $${paramIdx} OR LOWER(COALESCE(u.name, '')) LIKE $${paramIdx})`
      );
      params.push(pattern);
      paramIdx++;
    }

    if (statusFilter !== 'all') {
      conditions.push(`p.status = $${paramIdx}`);
      params.push(statusFilter);
      paramIdx++;
    }
    if (methodFilter !== 'all') {
      conditions.push(`p.payment_method = $${paramIdx}`);
      params.push(methodFilter);
      paramIdx++;
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [countRes, statsRes, rowsRes] = await Promise.all([
      db.query<{ count: string | number }>(
        `SELECT COUNT(*) AS count
         FROM payments p
         LEFT JOIN organizations o ON o.id = p.organization_id
         LEFT JOIN users u ON u.id = p.user_id
         ${whereSql}`,
        params
      ),
      db.query<{
        total_orders: string | number;
        succeeded_orders: string | number;
        pending_orders: string | number;
        total_revenue: string | number;
        pending_revenue: string | number;
      }>(
        `SELECT COUNT(*) AS total_orders,
                SUM(CASE WHEN status = 'succeeded' THEN 1 ELSE 0 END) AS succeeded_orders,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_orders,
                COALESCE(SUM(CASE WHEN status = 'succeeded' THEN amount_rub ELSE 0 END), 0) AS total_revenue,
                COALESCE(SUM(CASE WHEN status = 'pending' THEN amount_rub ELSE 0 END), 0) AS pending_revenue
         FROM payments`
      ),
      db.query<{
        id: string;
        organization_id: string;
        organization_name?: string | null;
        user_id?: string | null;
        user_name?: string | null;
        user_email?: string | null;
        tariff_id: string;
        period_months: number;
        discount_percent: number;
        amount_rub: number;
        promo_code?: string | null;
        promo_discount_rub?: number | null;
        payment_method: string;
        provider: string;
        status: string;
        invoice_number?: string | null;
        company_requisites?: string | null;
        created_at: string;
        paid_at?: string | null;
      }>(
        `SELECT p.*, o.name AS organization_name, u.name AS user_name, u.email AS user_email
         FROM payments p
         LEFT JOIN organizations o ON o.id = p.organization_id
         LEFT JOIN users u ON u.id = p.user_id
         ${whereSql}
         ORDER BY p.created_at DESC
         LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset]
      ),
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
        conversionPercent: totalAll > 0 ? Math.round((succeededAll / totalAll) * 100) : 0,
        totalRevenueRub: Number(st?.total_revenue || 0),
        pendingRevenueRub: Number(st?.pending_revenue || 0),
      },
      orders: rowsRes.rows.map(r => {
        let reqs: Record<string, any> | null = null;
        if (r.company_requisites) {
          try {
            reqs = JSON.parse(r.company_requisites);
          } catch {}
        }
        return {
          id: r.id,
          organizationId: r.organization_id,
          organizationName: r.organization_name || 'Организация',
          userId: r.user_id || null,
          userName: r.user_name || '—',
          userEmail: r.user_email || '',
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
          paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : null,
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error('[Admin] List orders error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка загрузки заказов и счетов' } });
  }
});

adminRouter.post('/orders/:id/confirm', requirePlatformRole(['super_admin', 'admin', 'manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const payRes = await db.query<{
      id: string;
      organization_id: string;
      tariff_id: string;
      period_months: number;
      amount_rub: number;
      status: string;
      invoice_number?: string | null;
    }>(
      'SELECT id, organization_id, tariff_id, period_months, amount_rub, status, invoice_number FROM payments WHERE id = $1',
      [req.params.id]
    );
    if (payRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Заказ или счёт не найден' } });
      return;
    }

    const order = payRes.rows[0];
    if (order.status === 'succeeded') {
      res.status(400).json({ success: false, error: { code: 'ALREADY_PAID', message: 'Этот платёж уже подтверждён' } });
      return;
    }

    const paidAt = new Date().toISOString();
    await db.query(
      "UPDATE payments SET status = 'succeeded', paid_at = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
      [paidAt, order.id]
    );

    const sub = await activatePaidSubscription({
      organizationId: order.organization_id,
      tariffId: isValidTariffId(order.tariff_id) ? order.tariff_id : 'business',
      periodMonths: normalizeBillingPeriod(order.period_months),
      actorUserId: req.user!.id,
      reason: `ADMIN_CONFIRMED_${order.invoice_number || order.id}`,
    });

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Оплата/Заказ',
      action: 'ADMIN_CONFIRM_ORDER',
      entity: 'payment',
      entityId: order.id,
      organizationId: order.organization_id,
      oldValue: { status: order.status },
      newValue: { status: 'succeeded', paidAt, subscriptionStatus: sub?.status, subscriptionEndsAt: sub?.currentPeriodEnd },
    });

    res.json({ success: true, subscription: sub });
  } catch (err) {
    console.error('[Admin] Confirm order error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка подтверждения оплаты' } });
  }
});

adminRouter.post('/orders/:id/cancel', requirePlatformRole(['super_admin', 'admin', 'manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const payRes = await db.query<{ id: string; organization_id: string; status: string }>(
      'SELECT id, organization_id, status FROM payments WHERE id = $1',
      [req.params.id]
    );
    if (payRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Заказ не найден' } });
      return;
    }
    const order = payRes.rows[0];
    if (order.status === 'succeeded') {
      res.status(400).json({ success: false, error: { code: 'CANNOT_CANCEL_PAID', message: 'Нельзя отменить уже оплаченный заказ' } });
      return;
    }

    await db.query(
      "UPDATE payments SET status = 'canceled', updated_at = CURRENT_TIMESTAMP WHERE id = $1",
      [order.id]
    );

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Оплата/Заказ',
      action: 'ADMIN_CANCEL_ORDER',
      entity: 'payment',
      entityId: order.id,
      organizationId: order.organization_id,
      oldValue: { status: order.status },
      newValue: { status: 'canceled' },
    });

    res.json({ success: true });
  } catch (err) {
    console.error('[Admin] Cancel order error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка отмены заказа' } });
  }
});

adminRouter.get('/orders/export.xlsx', requirePlatformRole(['super_admin', 'admin', 'manager', 'pricing_manager']), async (_req: Request, res: Response): Promise<void> => {
  try {
    const rowsRes = await db.query<any>(
      `SELECT p.id, p.invoice_number, o.name AS organization_name, u.name AS user_name, u.email AS user_email,
              p.tariff_id, p.period_months, p.discount_percent, p.promo_code, p.promo_discount_rub,
              p.amount_rub, p.payment_method, p.provider, p.status, p.created_at, p.paid_at
       FROM payments p
       LEFT JOIN organizations o ON o.id = p.organization_id
       LEFT JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC
       LIMIT 5000`
    );

    const sheetRows = rowsRes.rows.map(r => ({
      'ID платежа': r.id,
      'Номер счёта': r.invoice_number || '',
      Организация: r.organization_name || '',
      Клиент: r.user_name || '',
      Email: r.user_email || '',
      Тариф: r.tariff_id,
      'Период (мес.)': Number(r.period_months || 1),
      'Скидка периода (%)': Number(r.discount_percent || 0),
      Промокод: r.promo_code || '',
      'Скидка промокода (₽)': Number(r.promo_discount_rub || 0),
      'Сумма (₽)': Number(r.amount_rub || 0),
      Способ: r.payment_method,
      Провайдер: r.provider,
      Статус: r.status,
      Создан: r.created_at ? new Date(r.created_at).toLocaleString('ru-RU') : '',
      Оплачен: r.paid_at ? new Date(r.paid_at).toLocaleString('ru-RU') : '',
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sheetRows.length > 0 ? sheetRows : [{ Статус: 'Нет данных' }]);
    XLSX.utils.book_append_sheet(wb, ws, 'Заказы и счета');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="SKLADIN_Orders_${new Date().toISOString().slice(0, 10)}.xlsx"`);
    res.send(buf);
  } catch (err) {
    console.error('[Admin] Orders export error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка экспорта заказов' } });
  }
});

// ============================================================================
// Support Ticket Inbox
// ============================================================================
adminRouter.get('/support/tickets', requirePlatformRole(['super_admin', 'admin', 'manager', 'support', 'content_manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    await syncContactLeadsToSupportTickets();
    const statusFilter = String(req.query.status || 'all').trim();
    const search = String(req.query.search || '').trim();

    const conditions: string[] = [];
    const params: any[] = [];
    let paramIdx = 1;

    if (statusFilter !== 'all') {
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

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rowsRes = await db.query<any>(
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
      tickets: rowsRes.rows.map(r => ({
        id: r.id,
        organizationId: r.organization_id || null,
        organizationName: r.organization_name || null,
        userId: r.user_id || null,
        contactLeadId: r.contact_lead_id || null,
        requesterName: r.requester_name,
        requesterContact: r.requester_contact,
        topic: r.topic,
        source: r.source === 'contacts' ? 'contacts' : 'app',
        status: r.status,
        unreadForAdmin: Boolean(r.unread_for_admin),
        unreadForClient: Boolean(r.unread_for_client),
        lastMessageAt: new Date(r.last_message_at || r.created_at).toISOString(),
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at || r.created_at).toISOString(),
        lastMessagePreview: r.last_message_preview ? String(r.last_message_preview).slice(0, 140) : '',
        messagesCount: Number(r.messages_count || 0),
      })),
    });
  } catch (err) {
    console.error('[Admin] Support tickets list error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка загрузки тикетов' } });
  }
});

adminRouter.get('/support/tickets/:id', requirePlatformRole(['super_admin', 'admin', 'manager', 'support', 'content_manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const ticket = await getSupportTicketById(req.params.id);
    if (!ticket) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Тикет не найден' } });
      return;
    }

    if (ticket.unreadForAdmin) {
      await db.query(
        'UPDATE support_tickets SET unread_for_admin = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
        [ticket.id]
      );
      ticket.unreadForAdmin = false;
    }

    res.json({ success: true, ticket });
  } catch (err) {
    console.error('[Admin] Support ticket detail error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка загрузки переписки' } });
  }
});

adminRouter.post('/support/tickets/:id/reply', requirePlatformRole(['super_admin', 'admin', 'manager', 'support', 'content_manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const body = String(req.body?.body || '').trim();
    if (!body) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Введите текст ответа' } });
      return;
    }

    const ticket = await getSupportTicketById(req.params.id);
    if (!ticket) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Тикет не найден' } });
      return;
    }

    const nowIso = new Date().toISOString();
    await db.transaction(async client => {
      await client.query(
        `INSERT INTO support_messages (id, ticket_id, author_user_id, author_type, author_name, body, created_at)
         VALUES ($1, $2, $3, 'admin', $4, $5, $6)`,
        [`tmsg-${uuidv4()}`, ticket.id, req.user!.id, req.user!.name, body, nowIso]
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
        [req.user!.id, nowIso, ticket.id]
      );
      if (ticket.userId && ticket.organizationId) {
        await client.query(
          `INSERT INTO notifications (id, organization_id, user_id, title, text, type, source)
           VALUES ($1, $2, $3, $4, $5, 'system', 'support')`,
          [
            `notif-${uuidv4()}`,
            ticket.organizationId,
            ticket.userId,
            `Ответ поддержки по теме «${ticket.topic.slice(0, 60)}»`,
            body.slice(0, 220),
          ]
        );
      }
    });

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Поддержка',
      action: 'ADMIN_SUPPORT_REPLY',
      entity: 'support_ticket',
      entityId: ticket.id,
      organizationId: ticket.organizationId || null,
      oldValue: { status: ticket.status },
      newValue: { status: 'answered', replyPreview: body.slice(0, 120) },
    });

    const updated = await getSupportTicketById(ticket.id);
    res.json({ success: true, ticket: updated });
  } catch (err) {
    console.error('[Admin] Support reply error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка отправки ответа' } });
  }
});

adminRouter.patch('/support/tickets/:id/status', requirePlatformRole(['super_admin', 'admin', 'manager', 'support', 'content_manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const nextStatus = String(req.body?.status || '').trim();
    if (!['new', 'in_progress', 'answered', 'closed'].includes(nextStatus)) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Некорректный статус тикета' } });
      return;
    }

    const ticket = await getSupportTicketById(req.params.id);
    if (!ticket) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Тикет не найден' } });
      return;
    }

    await db.query(
      `UPDATE support_tickets
       SET status = $1, unread_for_admin = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3`,
      [nextStatus, nextStatus === 'new', ticket.id]
    );
    if (ticket.contactLeadId) {
      await db.query('UPDATE contact_leads SET status = $1 WHERE id = $2', [nextStatus, ticket.contactLeadId]);
    }

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Поддержка',
      action: 'ADMIN_SUPPORT_STATUS',
      entity: 'support_ticket',
      entityId: ticket.id,
      organizationId: ticket.organizationId || null,
      oldValue: { status: ticket.status },
      newValue: { status: nextStatus },
    });

    const updated = await getSupportTicketById(ticket.id);
    res.json({ success: true, ticket: updated });
  } catch (err) {
    console.error('[Admin] Support status error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка обновления статуса' } });
  }
});

// ============================================================================
// Dynamic Tariffs, Limits & Period Discounts
// ============================================================================
adminRouter.get('/pricing', requirePlatformRole(ALL_PLATFORM_ROLES), async (_req: Request, res: Response): Promise<void> => {
  try {
    const [livePricing, histRes] = await Promise.all([
      getLivePricingConfig(),
      db.query<{
        id: string;
        admin_user_id?: string | null;
        admin_name?: string | null;
        tariff_id?: string | null;
        change_type: string;
        old_value?: string | null;
        new_value?: string | null;
        note?: string | null;
        created_at: string;
      }>(
        `SELECT ph.*, u.name AS admin_name
         FROM pricing_history ph
         LEFT JOIN users u ON u.id = ph.admin_user_id
         ORDER BY ph.created_at DESC
         LIMIT 50`
      ),
    ]);

    res.json({
      success: true,
      plans: livePricing.plans,
      periods: livePricing.periods,
      discounts: livePricing.discounts,
      history: histRes.rows.map(h => ({
        id: h.id,
        adminName: h.admin_name || 'Администратор',
        tariffId: h.tariff_id || null,
        changeType: h.change_type,
        oldValue: h.old_value ? JSON.parse(h.old_value) : null,
        newValue: h.new_value ? JSON.parse(h.new_value) : null,
        note: h.note || '',
        createdAt: new Date(h.created_at).toISOString(),
      })),
    });
  } catch (err) {
    console.error('[Admin] Get pricing error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка загрузки тарифных настроек' } });
  }
});

adminRouter.put('/pricing', requirePlatformRole(['super_admin', 'admin', 'pricing_manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const before = await getLivePricingConfig();
    const plansInput = Array.isArray(req.body?.plans) ? req.body.plans : [];
    const discountsInput = req.body?.discounts || {};
    const note = String(req.body?.note || '').trim().slice(0, 200);

    const nextDiscounts: Record<BillingPeriodMonths, number> = {
      1: Math.max(0, Math.min(90, Math.round(Number(discountsInput?.[1] ?? discountsInput?.['1'] ?? before.discounts[1] ?? 0)))),
      3: Math.max(0, Math.min(90, Math.round(Number(discountsInput?.[3] ?? discountsInput?.['3'] ?? before.discounts[3] ?? 5)))),
      6: Math.max(0, Math.min(90, Math.round(Number(discountsInput?.[6] ?? discountsInput?.['6'] ?? before.discounts[6] ?? 10)))),
      12: Math.max(0, Math.min(90, Math.round(Number(discountsInput?.[12] ?? discountsInput?.['12'] ?? before.discounts[12] ?? 15)))),
    };

    await db.transaction(async client => {
      for (const p of plansInput) {
        if (!isValidTariffId(p?.id)) continue;
        const tid = p.id as TariffId;
        const base = before.planById[tid] || TARIFF_BY_ID[tid];
        const monthlyPriceRub = Math.max(100, Math.round(Number(p.monthlyPriceRub ?? base.monthlyPriceRub)));
        const maxLocations = Math.max(1, Math.min(1000, Math.round(Number(p.maxLocations ?? base.maxLocations))));
        const maxStaff = Math.max(1, Math.min(10000, Math.round(Number(p.maxStaff ?? base.maxStaff))));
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
          `prh-${uuidv4()}`,
          req.user!.id,
          JSON.stringify({ plans: before.plans.map(x => ({ id: x.id, price: x.monthlyPriceRub, loc: x.maxLocations, staff: x.maxStaff })), discounts: before.discounts }),
          JSON.stringify({
            plans: plansInput.filter((x: any) => isValidTariffId(x?.id)).map((x: any) => ({
              id: x.id,
              price: Number(x.monthlyPriceRub),
              loc: Number(x.maxLocations),
              staff: Number(x.maxStaff),
            })),
            discounts: nextDiscounts,
          }),
          note || 'Обновление тарифной сетки в панели администратора',
        ]
      );
    });

    const after = await getLivePricingConfig();
    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Тарифы',
      action: 'ADMIN_UPDATE_PRICING',
      entity: 'tariffs',
      oldValue: {
        plans: before.plans.map(p => ({ id: p.id, monthlyPriceRub: p.monthlyPriceRub, maxLocations: p.maxLocations, maxStaff: p.maxStaff })),
        discounts: before.discounts,
      },
      newValue: {
        plans: after.plans.map(p => ({ id: p.id, monthlyPriceRub: p.monthlyPriceRub, maxLocations: p.maxLocations, maxStaff: p.maxStaff })),
        discounts: after.discounts,
      },
    });

    res.json({ success: true, plans: after.plans, periods: after.periods, discounts: after.discounts });
  } catch (err) {
    console.error('[Admin] Update pricing error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка сохранения тарифов' } });
  }
});

adminRouter.get('/pricing/export.xlsx', requirePlatformRole(['super_admin', 'admin', 'pricing_manager']), async (_req: Request, res: Response): Promise<void> => {
  try {
    const live = await getLivePricingConfig();
    const wb = XLSX.utils.book_new();
    const tariffRows = live.plans.map(p => ({
      id: p.id,
      name: p.name,
      monthlyPriceRub: p.monthlyPriceRub,
      maxLocations: p.maxLocations,
      maxStaff: p.maxStaff,
      subtitle: p.subtitle,
      scaleNote: p.scaleNote,
    }));
    const discountRows = live.periods.map(d => ({
      months: d.months,
      label: d.label,
      discountPercent: d.discountPercent,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tariffRows), 'Тарифы');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(discountRows), 'Скидки');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="SKLADIN_Pricing_${new Date().toISOString().slice(0, 10)}.xlsx"`);
    res.send(buf);
  } catch (err) {
    console.error('[Admin] Pricing export error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка экспорта прайса' } });
  }
});

adminRouter.post('/pricing/import', requirePlatformRole(['super_admin', 'admin', 'pricing_manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const before = await getLivePricingConfig();
    const rows = Array.isArray(req.body?.plans) ? req.body.plans : [];
    const discounts = req.body?.discounts || before.discounts;

    const validPlans = rows.filter((r: any) => isValidTariffId(r?.id));
    if (validPlans.length === 0) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'В файле импорта не найдены корректные строки тарифов (start / business / maximum)' },
      });
      return;
    }

    await db.transaction(async client => {
      for (const r of validPlans) {
        const base = before.planById[r.id as TariffId];
        const price = Math.max(100, Math.round(Number(r.monthlyPriceRub ?? base.monthlyPriceRub)));
        const locs = Math.max(1, Math.min(1000, Math.round(Number(r.maxLocations ?? base.maxLocations))));
        const staff = Math.max(1, Math.min(10000, Math.round(Number(r.maxStaff ?? base.maxStaff))));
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
          1: Math.max(0, Math.min(90, Math.round(Number(discounts[1] ?? discounts['1'] ?? before.discounts[1])))),
          3: Math.max(0, Math.min(90, Math.round(Number(discounts[3] ?? discounts['3'] ?? before.discounts[3])))),
          6: Math.max(0, Math.min(90, Math.round(Number(discounts[6] ?? discounts['6'] ?? before.discounts[6])))),
          12: Math.max(0, Math.min(90, Math.round(Number(discounts[12] ?? discounts['12'] ?? before.discounts[12])))),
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
         VALUES ($1, $2, NULL, 'XLSX_IMPORT', $3, $4, 'Импорт прайса из Excel (.xlsx)')`,
        [`prh-${uuidv4()}`, req.user!.id, JSON.stringify(before.plans), JSON.stringify(validPlans)]
      );
    });

    const after = await getLivePricingConfig();
    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Тарифы',
      action: 'ADMIN_IMPORT_PRICING_XLSX',
      entity: 'tariffs',
      oldValue: { plans: before.plans.map(p => ({ id: p.id, price: p.monthlyPriceRub, loc: p.maxLocations, staff: p.maxStaff })) },
      newValue: { plans: after.plans.map(p => ({ id: p.id, price: p.monthlyPriceRub, loc: p.maxLocations, staff: p.maxStaff })) },
    });

    res.json({ success: true, plans: after.plans, periods: after.periods, discounts: after.discounts });
  } catch (err) {
    console.error('[Admin] Pricing import error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка импорта прайса' } });
  }
});

// ============================================================================
// Promo Codes CRUD & Inline Calculator
// ============================================================================
adminRouter.get('/promos', requirePlatformRole(['super_admin', 'admin', 'pricing_manager', 'content_manager']), async (_req: Request, res: Response): Promise<void> => {
  try {
    const rowsRes = await db.query<any>(
      `SELECT p.*, u.name AS created_by_name
       FROM promo_codes p
       LEFT JOIN users u ON u.id = p.created_by
       ORDER BY p.created_at DESC`
    );
    res.json({
      success: true,
      promos: rowsRes.rows.map(r => ({
        id: r.id,
        code: r.code,
        discountPercent: Number(r.discount_percent),
        expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
        maxUses: r.max_uses != null ? Number(r.max_uses) : null,
        usedCount: Number(r.used_count || 0),
        isActive: Boolean(r.is_active),
        createdByName: r.created_by_name || null,
        createdAt: new Date(r.created_at).toISOString(),
      })),
    });
  } catch (err) {
    console.error('[Admin] List promos error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка загрузки промокодов' } });
  }
});

adminRouter.post('/promos', requirePlatformRole(['super_admin', 'admin', 'pricing_manager', 'content_manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const code = String(req.body?.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    const discountPercent = Math.round(Number(req.body?.discountPercent));
    const expiresAtRaw = req.body?.expiresAt ? String(req.body.expiresAt).trim() : null;
    const maxUsesRaw = req.body?.maxUses !== undefined && req.body?.maxUses !== null && req.body?.maxUses !== ''
      ? Math.round(Number(req.body.maxUses))
      : null;

    if (code.length < 3 || code.length > 32) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Код промокода должен содержать 3–32 символа (латиница, цифры, - или _)' },
      });
      return;
    }
    if (!Number.isFinite(discountPercent) || discountPercent < 1 || discountPercent > 99) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Скидка промокода должна быть от 1% до 99%' },
      });
      return;
    }
    if (maxUsesRaw !== null && (!Number.isFinite(maxUsesRaw) || maxUsesRaw < 1)) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Лимит активаций должен быть положительным числом' },
      });
      return;
    }

    const dup = await db.query<{ id: string }>('SELECT id FROM promo_codes WHERE UPPER(code) = UPPER($1)', [code]);
    if (dup.rows.length > 0) {
      res.status(409).json({ success: false, error: { code: 'PROMO_EXISTS', message: `Промокод ${code} уже существует` } });
      return;
    }

    const id = `prm-${uuidv4()}`;
    const expiresAt = expiresAtRaw ? new Date(expiresAtRaw).toISOString() : null;

    await db.query(
      `INSERT INTO promo_codes (id, code, discount_percent, expires_at, max_uses, used_count, is_active, created_by)
       VALUES ($1, $2, $3, $4, $5, 0, TRUE, $6)`,
      [id, code, discountPercent, expiresAt, maxUsesRaw, req.user!.id]
    );

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Промокоды',
      action: 'ADMIN_CREATE_PROMO',
      entity: 'promo_code',
      entityId: id,
      oldValue: null,
      newValue: { code, discountPercent, expiresAt, maxUses: maxUsesRaw, isActive: true },
    });

    res.status(201).json({ success: true, id, code });
  } catch (err) {
    console.error('[Admin] Create promo error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка создания промокода' } });
  }
});

adminRouter.patch('/promos/:id', requirePlatformRole(['super_admin', 'admin', 'pricing_manager', 'content_manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await db.query<any>('SELECT * FROM promo_codes WHERE id = $1', [req.params.id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Промокод не найден' } });
      return;
    }
    const prev = existing.rows[0];
    const nextActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : Boolean(prev.is_active);
    const nextDiscount = req.body?.discountPercent !== undefined
      ? Math.max(1, Math.min(99, Math.round(Number(req.body.discountPercent))))
      : Number(prev.discount_percent);

    await db.query(
      'UPDATE promo_codes SET is_active = $1, discount_percent = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
      [nextActive, nextDiscount, prev.id]
    );

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Промокоды',
      action: 'ADMIN_UPDATE_PROMO',
      entity: 'promo_code',
      entityId: prev.id,
      oldValue: { code: prev.code, isActive: Boolean(prev.is_active), discountPercent: Number(prev.discount_percent) },
      newValue: { code: prev.code, isActive: nextActive, discountPercent: nextDiscount },
    });

    res.json({ success: true });
  } catch (err) {
    console.error('[Admin] Update promo error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка обновления промокода' } });
  }
});

adminRouter.delete('/promos/:id', requirePlatformRole(['super_admin', 'admin', 'pricing_manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const existing = await db.query<any>('SELECT * FROM promo_codes WHERE id = $1', [req.params.id]);
    if (existing.rows.length === 0) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Промокод не найден' } });
      return;
    }
    const prev = existing.rows[0];
    await db.query('DELETE FROM promo_codes WHERE id = $1', [prev.id]);

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Промокоды',
      action: 'ADMIN_DELETE_PROMO',
      entity: 'promo_code',
      entityId: prev.id,
      oldValue: { code: prev.code, discountPercent: Number(prev.discount_percent), usedCount: Number(prev.used_count) },
      newValue: null,
    });

    res.json({ success: true });
  } catch (err) {
    console.error('[Admin] Delete promo error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка удаления промокода' } });
  }
});

adminRouter.post('/promos/test', requirePlatformRole(['super_admin', 'admin', 'pricing_manager', 'content_manager']), async (req: Request, res: Response): Promise<void> => {
  try {
    const promo = await validatePromoCode(req.body?.code);
    const tariffId: TariffId = isValidTariffId(req.body?.tariffId) ? req.body.tariffId : 'business';
    const months: BillingPeriodMonths = normalizeBillingPeriod(req.body?.periodMonths || 3);
    const calc = await calculateLiveTariffPrice(tariffId, months, promo.valid ? promo.discountPercent : 0);

    res.json({
      success: true,
      promo,
      calculation: calc,
    });
  } catch (err) {
    console.error('[Admin] Test promo error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка проверки промокода' } });
  }
});

// ============================================================================
// Audit Logs & CSV Export
// ============================================================================
adminRouter.get('/audit', requirePlatformRole(['super_admin', 'admin']), async (req: Request, res: Response): Promise<void> => {
  try {
    const category = String(req.query.category || 'all').trim();
    const search = String(req.query.search || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(10, Number(req.query.limit || 50)));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: any[] = [];
    let paramIdx = 1;

    if (category !== 'all') {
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

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [countRes, rowsRes] = await Promise.all([
      db.query<{ count: string | number }>(
        `SELECT COUNT(*) AS count FROM audit_logs a LEFT JOIN users u ON u.id = COALESCE(a.admin_user_id, a.user_id) ${whereSql}`,
        params
      ),
      db.query<any>(
        `SELECT a.*, u.name AS actor_name, u.email AS actor_email, u.platform_role AS actor_platform_role
         FROM audit_logs a
         LEFT JOIN users u ON u.id = COALESCE(a.admin_user_id, a.user_id)
         ${whereSql}
         ORDER BY a.created_at DESC
         LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset]
      ),
    ]);

    const total = Number(countRes.rows[0]?.count || 0);
    res.json({
      success: true,
      logs: rowsRes.rows.map(r => {
        const parseJsonSafe = (raw?: string | null) => {
          if (!raw) return null;
          try {
            return JSON.parse(raw);
          } catch {
            return raw;
          }
        };
        return {
          id: r.id,
          category: r.category || 'Система',
          action: r.action,
          entity: r.entity,
          entityId: r.entity_id || null,
          organizationId: r.organization_id || null,
          actorUserId: r.admin_user_id || r.user_id || null,
          actorName: r.actor_name || 'Система',
          actorEmail: r.actor_email || null,
          actorPlatformRole: r.actor_platform_role || null,
          ip: r.ip || null,
          oldValue: parseJsonSafe(r.old_value),
          newValue: parseJsonSafe(r.new_value),
          details: parseJsonSafe(r.details),
          createdAt: new Date(r.created_at).toISOString(),
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    console.error('[Admin] Audit list error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка загрузки журнала аудита' } });
  }
});

adminRouter.get('/audit/export.csv', requirePlatformRole(['super_admin', 'admin']), async (req: Request, res: Response): Promise<void> => {
  try {
    const category = String(req.query.category || 'all').trim();
    const params: any[] = [];
    const whereSql = category !== 'all' ? 'WHERE a.category = $1' : '';
    if (category !== 'all') params.push(category);

    const rowsRes = await db.query<any>(
      `SELECT a.created_at, a.category, a.action, a.entity, a.entity_id, u.name AS actor_name, u.email AS actor_email, a.ip, a.old_value, a.new_value, a.details
       FROM audit_logs a
       LEFT JOIN users u ON u.id = COALESCE(a.admin_user_id, a.user_id)
       ${whereSql}
       ORDER BY a.created_at DESC
       LIMIT 5000`,
      params
    );

    const escapeCsv = (val: unknown) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };

    const header = ['Дата/Время', 'Категория', 'Действие', 'Сущность', 'ID объекта', 'Администратор', 'Email', 'IP', 'Было', 'Стало', 'Детали']
      .map(escapeCsv)
      .join(';');

    const lines = rowsRes.rows.map(r =>
      [
        r.created_at ? new Date(r.created_at).toISOString() : '',
        r.category || 'Система',
        r.action,
        r.entity,
        r.entity_id || '',
        r.actor_name || 'Система',
        r.actor_email || '',
        r.ip || '',
        r.old_value || '',
        r.new_value || '',
        r.details || '',
      ]
        .map(escapeCsv)
        .join(';')
    );

    const csvContent = '\uFEFF' + [header, ...lines].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="SKLADIN_Audit_${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(csvContent);
  } catch (err) {
    console.error('[Admin] Audit CSV export error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка экспорта аудита' } });
  }
});

// ============================================================================
// Database Backups & Restore
// ============================================================================
adminRouter.get('/backups', requirePlatformRole(['super_admin', 'admin']), (_req: Request, res: Response): void => {
  try {
    const backups = listBackups();
    res.json({
      success: true,
      engine: db.isUsingPostgres() ? 'postgres' : 'sqlite',
      backups,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message } });
  }
});

adminRouter.post('/backups', requirePlatformRole(['super_admin', 'admin']), async (req: Request, res: Response): Promise<void> => {
  try {
    const comment = String(req.body?.comment || '').trim();
    const entry = await createManualBackup({ comment, adminUserId: req.user!.id });

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Система',
      action: 'ADMIN_CREATE_BACKUP',
      entity: 'backup',
      entityId: entry.filename,
      oldValue: null,
      newValue: { filename: entry.filename, engine: entry.engine, sizeBytes: entry.sizeBytes, comment: entry.comment },
    });

    res.status(201).json({ success: true, backup: entry });
  } catch (err: any) {
    console.error('[Admin] Create backup error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: err.message || 'Ошибка создания резервной копии' } });
  }
});

adminRouter.post('/backups/:filename/restore', requirePlatformRole(['super_admin']), async (req: Request, res: Response): Promise<void> => {
  try {
    const filename = req.params.filename;
    const result = await restoreFromBackup(filename, req.user!.id);

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Система',
      action: 'ADMIN_RESTORE_BACKUP',
      entity: 'backup',
      entityId: filename,
      oldValue: { safetyBackup: result.safetyBackup.filename },
      newValue: { restoredFrom: filename },
    });

    res.json({
      success: true,
      restoredFilename: result.restoredFilename,
      safetyBackup: result.safetyBackup,
      message: `База данных успешно восстановлена из ${filename}. Перед откатом создана страховочная копия ${result.safetyBackup.filename}.`,
    });
  } catch (err: any) {
    console.error('[Admin] Restore backup error:', err);
    res.status(400).json({ success: false, error: { code: 'RESTORE_ERROR', message: err.message || 'Ошибка восстановления БД' } });
  }
});

adminRouter.delete('/backups/:filename', requirePlatformRole(['super_admin']), async (req: Request, res: Response): Promise<void> => {
  try {
    const filename = req.params.filename;
    deleteBackupFile(filename);

    await logAdminAudit({
      req,
      adminUserId: req.user!.id,
      category: 'Система',
      action: 'ADMIN_DELETE_BACKUP',
      entity: 'backup',
      entityId: filename,
      oldValue: { filename },
      newValue: null,
    });

    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: { code: 'DELETE_ERROR', message: err.message || 'Ошибка удаления резервной копии' } });
  }
});
