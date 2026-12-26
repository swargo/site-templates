-- Rewritten by hand (generated, it would fail on existing bookings): add the column, give
-- existing bookings their staff member's current cut-off, then require it.
ALTER TABLE "booking"."bookings" ADD COLUMN "cancel_cutoff_hours" integer;--> statement-breakpoint
UPDATE "booking"."bookings" b SET "cancel_cutoff_hours" = s."cancel_cutoff_hours" FROM "booking"."staff" s WHERE s."id" = b."staff_id";--> statement-breakpoint
ALTER TABLE "booking"."bookings" ALTER COLUMN "cancel_cutoff_hours" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "booking"."bookings" ADD CONSTRAINT "bookings_cutoff_check" CHECK ("booking"."bookings"."cancel_cutoff_hours" >= 0);
