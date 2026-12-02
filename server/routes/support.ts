import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { db } from '../db/index';
import { requireAuth } from '../middleware/auth';
import { createAppSupportTicket, getSupportTicketById } from '../services/support';
import { telegramService, escapeMarkdown } from '../services/telegram';
import { logAudit } from '../services/audit';

export const supportRouter = Router();

const createTicketSchema = z.object({
  topic: z.string().trim().min(2, 'Укажите тему обращения').max(160),
  message: z.string().trim().min(5, 'Опишите вопрос (минимум 5 символов)').max(3000),
});

const replySchema = z.object({
  body: z.string().trim().min(1, 'Введите текст сообщения').max(3000),
});

// GET /api/v1/support/tickets (Client's own / organization tickets)
supportRouter.get('/tickets', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const orgId = req.user!.organizationId;

    const rowsRes = await db.query<{
      id: string;
      organization_id?: string | null;
      user_id?: string | null;
      requester_name: string;
      requester_contact: string;
      topic: string;
      source: string;
      status: string;
      unread_for_admin: boolean | number;
      unread_for_client: boolean | number;
      last_message_at: string;
      created_at: string;
      updated_at: string;
      last_message_preview?: string;
      messages_count?: number | string;
    }>(
      `SELECT st.*,
              (SELECT body FROM support_messages sm WHERE sm.ticket_id = st.id ORDER BY sm.created_at DESC LIMIT 1) AS last_message_preview,
              (SELECT COUNT(*) FROM support_messages sm WHERE sm.ticket_id = st.id) AS messages_count
       FROM support_tickets st
       WHERE st.user_id = $1 OR ($2 IS NOT NULL AND st.organization_id = $2)
       ORDER BY st.last_message_at DESC
       LIMIT 50`,
      [userId, orgId]
    );

    const tickets = rowsRes.rows.map(r => ({
      id: r.id,
      organizationId: r.organization_id || null,
      userId: r.user_id || null,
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
    }));

    const unreadCount = tickets.filter(t => t.unreadForClient).length;
    res.json({ success: true, tickets, unreadCount });
  } catch (err) {
    console.error('[Support] Client list error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка загрузки обращений' } });
  }
});

// POST /api/v1/support/tickets (Client creates a new ticket from /app)
supportRouter.post('/tickets', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = createTicketSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues?.[0]?.message || 'Проверьте заполнение полей' },
      });
      return;
    }

    const contact = req.user!.email || req.user!.phone || req.user!.login;
    const ticket = await createAppSupportTicket({
      userId: req.user!.id,
      organizationId: req.user!.organizationId,
      requesterName: req.user!.name,
      requesterContact: contact,
      topic: parsed.data.topic,
      message: parsed.data.message,
    });

    await logAudit(req, req.user!.id, 'SUPPORT_TICKET_CREATE', 'support_ticket', ticket.id, {
      topic: parsed.data.topic,
    });

    if (telegramService.isConfigured()) {
      telegramService
        .sendMessage(
          `🆘 *Новое обращение в поддержку из ЛК*\n\n` +
            `👤 Клиент: *${escapeMarkdown(req.user!.name)}* (${escapeMarkdown(contact)})\n` +
            `🏢 Организация: *${escapeMarkdown(req.user!.organization?.name || 'Без организации')}*\n` +
            `🏷 Тема: *${escapeMarkdown(parsed.data.topic)}*\n` +
            `💬 Сообщение:\n${escapeMarkdown(parsed.data.message)}`
        )
        .catch(() => {});
    }

    res.status(201).json({ success: true, ticket });
  } catch (err) {
    console.error('[Support] Create ticket error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка создания обращения' } });
  }
});

// GET /api/v1/support/tickets/:id
supportRouter.get('/tickets/:id', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const ticket = await getSupportTicketById(req.params.id);
    if (!ticket) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Обращение не найдено' } });
      return;
    }

    const ownsUser = ticket.userId === req.user!.id;
    const ownsOrg = Boolean(req.user!.organizationId && ticket.organizationId === req.user!.organizationId);
    if (!ownsUser && !ownsOrg) {
      res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Нет доступа к этому обращению' } });
      return;
    }

    if (ticket.unreadForClient) {
      await db.query(
        'UPDATE support_tickets SET unread_for_client = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
        [ticket.id]
      );
      ticket.unreadForClient = false;
    }

    res.json({ success: true, ticket });
  } catch (err) {
    console.error('[Support] Get ticket error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка загрузки обращения' } });
  }
});

// POST /api/v1/support/tickets/:id/messages
supportRouter.post('/tickets/:id/messages', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = replySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: parsed.error.issues?.[0]?.message || 'Введите сообщение' },
      });
      return;
    }

    const ticket = await getSupportTicketById(req.params.id);
    if (!ticket) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Обращение не найдено' } });
      return;
    }

    const ownsUser = ticket.userId === req.user!.id;
    const ownsOrg = Boolean(req.user!.organizationId && ticket.organizationId === req.user!.organizationId);
    if (!ownsUser && !ownsOrg) {
      res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Нет доступа к этому обращению' } });
      return;
    }

    const nowIso = new Date().toISOString();
    await db.transaction(async client => {
      await client.query(
        `INSERT INTO support_messages (id, ticket_id, author_user_id, author_type, author_name, body, created_at)
         VALUES ($1, $2, $3, 'client', $4, $5, $6)`,
        [`tmsg-${uuidv4()}`, ticket.id, req.user!.id, req.user!.name, parsed.data.body, nowIso]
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
    console.error('[Support] Client reply error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Ошибка отправки сообщения' } });
  }
});
