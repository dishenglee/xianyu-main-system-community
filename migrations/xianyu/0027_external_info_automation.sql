CREATE TABLE IF NOT EXISTS external_info_rules (
    uid TEXT NOT NULL,
    item_id TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 0,
    contact_id TEXT NOT NULL DEFAULT '',
    message_text TEXT NOT NULL DEFAULT '',
    updated_at INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (uid, item_id)
);

CREATE TABLE IF NOT EXISTS external_info_contacts (
    uid TEXT NOT NULL,
    item_id TEXT NOT NULL,
    contact_id TEXT NOT NULL,
    contact_type INTEGER NOT NULL,
    contact_value TEXT NOT NULL,
    remark TEXT NOT NULL DEFAULT '',
    version TEXT NOT NULL DEFAULT '',
    audit_status INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (uid, item_id, contact_id)
);

CREATE TABLE IF NOT EXISTS external_info_send_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL,
    item_id TEXT NOT NULL DEFAULT '',
    session_id TEXT NOT NULL,
    peer_uid TEXT NOT NULL DEFAULT '',
    message_id TEXT NOT NULL,
    contact_id TEXT NOT NULL DEFAULT '',
    trigger_reason TEXT NOT NULL,
    status TEXT NOT NULL,
    result_json TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL,
    UNIQUE (uid, session_id, message_id)
);

CREATE INDEX IF NOT EXISTS idx_external_info_log_created
ON external_info_send_log (created_at DESC);
