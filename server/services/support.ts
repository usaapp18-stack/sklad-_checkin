import { v4 as uuidv4 } from 'uuid';
import { db } from '../db/index';
import type { SupportMessageItem, SupportTicketItem } from '../../src/types';

export async function syncContactLeadsToSupportTickets(): Promise<void> {
  try {
    const unlinked = await db.query<{
      id: string;
      name: string;
      contact: string;
      topic: string;
      message: string;
      status: string;
      created_at: string;
    }>(
      `SELECT cl.id, cl.name, cl.contact, cl.topic, cl.message, cl.status, cl.created_at
       FROM contact_leads cl
       LEFT JOIN support_tickets st ON st.contact_lead_id = cl.id
       WHERE st.id IS NULL`
    );

    for (const lead of unlinked.rows) {
      const ticketId = `tkt-${uuidv4()}`;
      const mappedStatus = lead.status === 'closed' ? 'closed' : 'new';
      const ts = lead.created_at || new Date().toISOString();
      await db.query(
        `INSERT INTO support_tickets (
           id, contact_lead_id, requester_name, requester_contact, topic, source, status,
           unread_for_admin, unread_for_client, last_message_at, created_at, updated_at
         ) VALUES ($1, $2, $3, $4, $5, 'contacts', $6, $7, FALSE, $8, $8, $8)`,
        [ticketId, lead.id, lead.name, lead.contact, lead.topic, mappedStatus, mappedStatus === 'new', ts]
      );
      await db.query(
        `INSERT INTO support_messages (id, ticket_id, author_user_id, author_type, author_name, body, created_at)
         VALUES ($1, $2, NULL, 'client', $3, $4, $5)`,
        [`tmsg-${uuidv4()}`, ticketId, lead.name, lead.message, ts]
      );
    }
  } catch (err) {
    console.warn('[SupportSync] Error syncing contact leads:', (err as Error).message);
  }
}

export async function createTicketFromContactLead(params: {
  leadId: string;
  name: string;
  contact: string;
  topic: string;
  message: string;
}): Promise<string> {
  const ticketId = `tkt-${uuidv4()}`;
  const nowIso = new Date().toISOString();
  await db.transaction(async client => {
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
      [`tmsg-${uuidv4()}`, ticketId, params.name, params.message, nowIso]
    );
  });
  return ticketId;
}

export async function createAppSupportTicket(params: {
  userId: string;
  organizationId: string | null;
  requesterName: string;
  requesterContact: string;
  topic: string;
  message: string;
}): Promise<SupportTicketItem> {
  const ticketId = `tkt-${uuidv4()}`;
  const nowIso = new Date().toISOString();
  await db.transaction(async client => {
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
        nowIso,
      ]
    );
    await client.query(
      `INSERT INTO support_messages (id, ticket_id, author_user_id, author_type, author_name, body, created_at)
       VALUES ($1, $2, $3, 'client', $4, $5, $6)`,
      [`tmsg-${uuidv4()}`, ticketId, params.userId, params.requesterName, params.message, nowIso]
    );
  });

  const ticket = await getSupportTicketById(ticketId);
  return ticket!;
}

export async function getSupportTicketById(ticketId: string): Promise<SupportTicketItem | null> {
  const res = await db.query<{
    id: string;
    organization_id?: string | null;
    organization_name?: string | null;
    user_id?: string | null;
    contact_lead_id?: string | null;
    requester_name: string;
    requester_contact: string;
    topic: string;
    source: string;
    status: string;
    unread_for_admin: boolean | number;
    unread_for_client: boolean | number;
    assigned_admin_id?: string | null;
    last_message_at: string;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT st.*, o.name AS organization_name
     FROM support_tickets st
     LEFT JOIN organizations o ON o.id = st.organization_id
     WHERE st.id = $1`,
    [ticketId]
  );

  if (res.rows.length === 0) return null;
  const r = res.rows[0];

  const msgsRes = await db.query<{
    id: string;
    ticket_id: string;
    author_user_id?: string | null;
    author_type: string;
    author_name: string;
    body: string;
    created_at: string;
  }>(
    `SELECT id, ticket_id, author_user_id, author_type, author_name, body, created_at
     FROM support_messages
     WHERE ticket_id = $1
     ORDER BY created_at ASC`,
    [ticketId]
  );

  const messages: SupportMessageItem[] = msgsRes.rows.map(m => ({
    id: m.id,
    ticketId: m.ticket_id,
    authorUserId: m.author_user_id || null,
    authorType: m.author_type === 'admin' ? 'admin' : 'client',
    authorName: m.author_name,
    body: m.body,
    createdAt: new Date(m.created_at).toISOString(),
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
    source: r.source === 'contacts' ? 'contacts' : 'app',
    status: (['new', 'in_progress', 'answered', 'closed'].includes(r.status) ? r.status : 'new') as SupportTicketItem['status'],
    unreadForAdmin: Boolean(r.unread_for_admin),
    unreadForClient: Boolean(r.unread_for_client),
    assignedAdminId: r.assigned_admin_id || null,
    lastMessageAt: new Date(r.last_message_at || r.created_at).toISOString(),
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at || r.created_at).toISOString(),
    messagesCount: messages.length,
    lastMessagePreview: messages.length > 0 ? messages[messages.length - 1].body.slice(0, 140) : '',
    messages,
  };
}
