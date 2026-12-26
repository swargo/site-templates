ALTER TABLE "booking"."settings" DROP CONSTRAINT "settings_numbers";--> statement-breakpoint
ALTER TABLE "booking"."staff" ADD COLUMN "slot_interval" integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "booking"."staff" ADD COLUMN "booking_window_days" integer DEFAULT 60 NOT NULL;--> statement-breakpoint
ALTER TABLE "booking"."staff" ADD COLUMN "min_notice_hours" integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE "booking"."staff" ADD COLUMN "flexible" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "booking"."staff" ADD COLUMN "flexible_gap_minutes" integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "booking"."staff" ADD COLUMN "cancel_cutoff_hours" integer DEFAULT 24 NOT NULL;--> statement-breakpoint
-- By hand: every staff member starts with the business's current rules (if it has saved any).
UPDATE "booking"."staff" SET "slot_interval" = s."slot_interval", "booking_window_days" = s."booking_window_days", "min_notice_hours" = s."min_notice_hours", "flexible" = s."flexible", "flexible_gap_minutes" = s."flexible_gap_minutes", "cancel_cutoff_hours" = s."cancel_cutoff_hours" FROM "booking"."settings" s WHERE s."id" = 1;--> statement-breakpoint
ALTER TABLE "booking"."settings" DROP COLUMN "slot_interval";--> statement-breakpoint
ALTER TABLE "booking"."settings" DROP COLUMN "booking_window_days";--> statement-breakpoint
ALTER TABLE "booking"."settings" DROP COLUMN "min_notice_hours";--> statement-breakpoint
ALTER TABLE "booking"."settings" DROP COLUMN "flexible";--> statement-breakpoint
ALTER TABLE "booking"."settings" DROP COLUMN "flexible_gap_minutes";--> statement-breakpoint
ALTER TABLE "booking"."settings" DROP COLUMN "cancel_cutoff_hours";--> statement-breakpoint
ALTER TABLE "booking"."staff" ADD CONSTRAINT "staff_rules_check" CHECK ("booking"."staff"."slot_interval" > 0 and "booking"."staff"."booking_window_days" > 0 and "booking"."staff"."min_notice_hours" >= 0 and "booking"."staff"."flexible_gap_minutes" >= 0 and "booking"."staff"."cancel_cutoff_hours" >= 0);