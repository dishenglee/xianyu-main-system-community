ALTER TABLE peer_monitor_targets ADD COLUMN account_enforcement_status TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE peer_monitor_targets ADD COLUMN account_status_observed_at REAL;
ALTER TABLE peer_monitor_targets ADD COLUMN account_status_response TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS peer_monitor_enforcement_episodes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    target_id INTEGER NOT NULL REFERENCES peer_monitor_targets(id) ON DELETE CASCADE,
    first_detected_at REAL NOT NULL,
    last_observed_at REAL NOT NULL,
    recovered_at REAL,
    raw_response TEXT NOT NULL DEFAULT ''
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_peer_monitor_enforcement_open
ON peer_monitor_enforcement_episodes(target_id) WHERE recovered_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_peer_monitor_enforcement_history
ON peer_monitor_enforcement_episodes(target_id, first_detected_at DESC);
