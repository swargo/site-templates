ALTER TABLE "user" ADD COLUMN "role" text DEFAULT 'staff' NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "areas" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
-- Everyone who could sign in before roles existed could do everything: they stay admins.
UPDATE "user" SET "role" = 'admin';
