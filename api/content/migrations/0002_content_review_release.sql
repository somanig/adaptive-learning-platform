-- Add-only invariant: one immutable reviewer decision per content item.
-- This migration is intentionally not executed by the task.
CREATE UNIQUE INDEX IF NOT EXISTS item_reviews_one_decision_per_item
  ON item_reviews(item_id);
