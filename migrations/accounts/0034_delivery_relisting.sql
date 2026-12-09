ALTER TABLE delivery_rules
ADD COLUMN auto_relist_enabled INTEGER NOT NULL DEFAULT 0;

ALTER TABLE delivery_rules
ADD COLUMN auto_relist_quantity INTEGER NOT NULL DEFAULT 0;

ALTER TABLE delivery_rules
ADD COLUMN auto_relist_last_attempt_at INTEGER NOT NULL DEFAULT 0;

ALTER TABLE delivery_rules
ADD COLUMN auto_relist_last_error TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS delivery_rule_item_aliases (
    rule_id INTEGER NOT NULL REFERENCES delivery_rules(id) ON DELETE CASCADE,
    item_id TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (rule_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_delivery_rule_item_aliases_item
ON delivery_rule_item_aliases (item_id, rule_id);
