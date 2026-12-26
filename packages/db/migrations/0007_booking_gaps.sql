-- Existing bookings had no gap: they're free again when they end.
ALTER TABLE "booking"."bookings" ADD COLUMN "blocked_until" timestamp with time zone;--> statement-breakpoint
UPDATE "booking"."bookings" SET "blocked_until" = "ends_at";--> statement-breakpoint
ALTER TABLE "booking"."bookings" ALTER COLUMN "blocked_until" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "booking"."staff" ADD COLUMN "gap_after_minutes" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "booking"."bookings" ADD CONSTRAINT "bookings_blocked_check" CHECK ("booking"."bookings"."blocked_until" >= "booking"."bookings"."ends_at");--> statement-breakpoint
ALTER TABLE "booking"."staff" ADD CONSTRAINT "staff_gap_check" CHECK ("booking"."staff"."gap_after_minutes" between 0 and 240);--> statement-breakpoint
-- By hand (Drizzle can't express it): the no-overlap rule now covers each booking's gap too.
ALTER TABLE "booking"."bookings" DROP CONSTRAINT "bookings_no_overlap";--> statement-breakpoint
ALTER TABLE "booking"."bookings" ADD CONSTRAINT "bookings_no_overlap" EXCLUDE USING gist ("staff_id" WITH =, tstzrange("starts_at", "blocked_until") WITH &&) WHERE ("status" = 'confirmed');
