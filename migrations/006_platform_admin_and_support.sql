-- Migration 006: Platform Super-Admin RBAC, Dynamic Pricing, Promo Codes, Support Tickets & Extended Audit Logs

ALTER TABLE users ADD COLUMN IF NOT EXISTS platform_role VARCHAR(32);

CREATE TABLE IF NOT EXISTS pricing_history (
    id VARCHAR(64) PRIMARY KEY,
    admin_user_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
    tariff_id VARCHAR(32),
    change_type VARCHAR(40) NOT NULL,
    old_value TEXT,
    new_value TEXT,
    note TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS promo_codes (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(64) UNIQUE NOT NULL,
    discount_percent INTEGER NOT NULL CHECK (discount_percent >= 1 AND discount_percent <= 99),
    expires_at TIMESTAMP WITH TIME ZONE,
    max_uses INTEGER,
    used_count INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE payments ADD COLUMN IF NOT EXISTS promo_code VARCHAR(64);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS promo_discount_rub NUMERIC(12,2) DEFAULT 0;

CREATE TABLE IF NOT EXISTS support_tickets (
    id VARCHAR(64) PRIMARY KEY,
    organization_id VARCHAR(64) REFERENCES organizations(id) ON DELETE SET NULL,
    user_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
    contact_lead_id VARCHAR(64),
    requester_name VARCHAR(150) NOT NULL,
    requester_contact VARCHAR(180) NOT NULL,
    topic VARCHAR(180) NOT NULL,
    source VARCHAR(32) NOT NULL DEFAULT 'app',
    status VARCHAR(32) NOT NULL DEFAULT 'new',
    unread_for_admin BOOLEAN NOT NULL DEFAULT TRUE,
    unread_for_client BOOLEAN NOT NULL DEFAULT FALSE,
    assigned_admin_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
    last_message_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS support_messages (
    id VARCHAR(64) PRIMARY KEY,
    ticket_id VARCHAR(64) NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    author_user_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
    author_type VARCHAR(20) NOT NULL DEFAULT 'client',
    author_name VARCHAR(150) NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS category VARCHAR(40);
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS old_value TEXT;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS new_value TEXT;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS admin_user_id VARCHAR(64);

CREATE INDEX IF NOT EXISTS idx_users_platform_role ON users(platform_role);
CREATE INDEX IF NOT EXISTS idx_promo_codes_code ON promo_codes(code);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_support_tickets_org ON support_tickets(organization_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_lead ON support_tickets(contact_lead_id);
CREATE INDEX IF NOT EXISTS idx_support_messages_ticket ON support_messages(ticket_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_category ON audit_logs(category);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
