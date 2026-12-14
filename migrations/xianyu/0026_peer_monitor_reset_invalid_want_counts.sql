UPDATE peer_monitor_item_snapshots
SET want_count = NULL
WHERE want_count IS NOT NULL;
