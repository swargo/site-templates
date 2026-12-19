CREATE SCHEMA "booking";
--> statement-breakpoint
CREATE TYPE "booking"."booking_status" AS ENUM('confirmed', 'cancelled');--> statement-breakpoint
CREATE TABLE "booking"."settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"time_zone" text DEFAULT 'America/Denver' NOT NULL,
	"slot_interval" integer DEFAULT 30 NOT NULL,
	"booking_window_days" integer DEFAULT 60 NOT NULL,
	"min_notice_hours" integer DEFAULT 12 NOT NULL,
	"flexible" boolean DEFAULT false NOT NULL,
	"flexible_gap_minutes" integer DEFAULT 30 NOT NULL,
	"cancel_cutoff_hours" integer DEFAULT 24 NOT NULL,
	"notify_email" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "settings_single_row" CHECK ("booking"."settings"."id" = 1),
	CONSTRAINT "settings_numbers" CHECK ("booking"."settings"."slot_interval" > 0 and "booking"."settings"."booking_window_days" > 0 and "booking"."settings"."min_notice_hours" >= 0 and "booking"."settings"."flexible_gap_minutes" >= 0 and "booking"."settings"."cancel_cutoff_hours" >= 0)
);
--> statement-breakpoint
CREATE TABLE "booking"."bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"staff_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"status" "booking"."booking_status" DEFAULT 'confirmed' NOT NULL,
	"price" integer DEFAULT 0 NOT NULL,
	"customer_name" text NOT NULL,
	"customer_email" text NOT NULL,
	"customer_phone" text,
	"notes" text,
	"source" text DEFAULT 'online' NOT NULL,
	"cancelled_at" timestamp with time zone,
	"cancelled_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_range_check" CHECK ("booking"."bookings"."starts_at" < "booking"."bookings"."ends_at")
);
--> statement-breakpoint
CREATE TABLE "booking"."services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"duration_minutes" integer NOT NULL,
	"price" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "services_duration_check" CHECK ("booking"."services"."duration_minutes" > 0),
	CONSTRAINT "services_price_check" CHECK ("booking"."services"."price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "booking"."staff" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"bio" text DEFAULT '' NOT NULL,
	"photo_media_id" uuid,
	"email" text,
	"user_id" text,
	"active" boolean DEFAULT true NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "booking"."staff_hours" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"staff_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"start_minute" integer NOT NULL,
	"end_minute" integer NOT NULL,
	CONSTRAINT "staff_hours_weekday_check" CHECK ("booking"."staff_hours"."weekday" between 0 and 6),
	CONSTRAINT "staff_hours_range_check" CHECK ("booking"."staff_hours"."start_minute" >= 0 and "booking"."staff_hours"."start_minute" < "booking"."staff_hours"."end_minute" and "booking"."staff_hours"."end_minute" <= 1440)
);
--> statement-breakpoint
CREATE TABLE "booking"."staff_services" (
	"staff_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	CONSTRAINT "staff_services_staff_id_service_id_pk" PRIMARY KEY("staff_id","service_id")
);
--> statement-breakpoint
CREATE TABLE "booking"."time_off" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"staff_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "time_off_range_check" CHECK ("booking"."time_off"."starts_at" < "booking"."time_off"."ends_at")
);
--> statement-breakpoint
ALTER TABLE "booking"."bookings" ADD CONSTRAINT "bookings_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "booking"."staff"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."bookings" ADD CONSTRAINT "bookings_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "booking"."services"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."staff" ADD CONSTRAINT "staff_photo_media_id_media_id_fk" FOREIGN KEY ("photo_media_id") REFERENCES "public"."media"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."staff" ADD CONSTRAINT "staff_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."staff_hours" ADD CONSTRAINT "staff_hours_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "booking"."staff"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."staff_services" ADD CONSTRAINT "staff_services_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "booking"."staff"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."staff_services" ADD CONSTRAINT "staff_services_service_id_services_id_fk" FOREIGN KEY ("service_id") REFERENCES "booking"."services"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking"."time_off" ADD CONSTRAINT "time_off_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "booking"."staff"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bookings_starts_idx" ON "booking"."bookings" USING btree ("starts_at");--> statement-breakpoint
CREATE INDEX "bookings_staff_starts_idx" ON "booking"."bookings" USING btree ("staff_id","starts_at");--> statement-breakpoint
CREATE INDEX "bookings_service_starts_idx" ON "booking"."bookings" USING btree ("service_id","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_user_unique" ON "booking"."staff" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "staff_hours_staff_idx" ON "booking"."staff_hours" USING btree ("staff_id");--> statement-breakpoint
CREATE INDEX "staff_services_service_idx" ON "booking"."staff_services" USING btree ("service_id");--> statement-breakpoint
CREATE INDEX "time_off_staff_idx" ON "booking"."time_off" USING btree ("staff_id","ends_at");--> statement-breakpoint
-- Written by hand (Drizzle can't express it): one staff member's confirmed bookings never
-- overlap. Postgres checks it on every insert and update, so two people booking the same
-- time at once can't both succeed; the second gets error 23P01.
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
ALTER TABLE "booking"."bookings" ADD CONSTRAINT "bookings_no_overlap" EXCLUDE USING gist ("staff_id" WITH =, tstzrange("starts_at", "ends_at") WITH &&) WHERE ("status" = 'confirmed');
