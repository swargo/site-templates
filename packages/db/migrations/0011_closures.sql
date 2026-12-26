CREATE TABLE "booking"."closures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "closures_range_check" CHECK ("booking"."closures"."starts_at" < "booking"."closures"."ends_at")
);
--> statement-breakpoint
CREATE INDEX "closures_ends_idx" ON "booking"."closures" USING btree ("ends_at");