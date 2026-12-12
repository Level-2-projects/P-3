CREATE TYPE "public"."unit_evaluation_outcome" AS ENUM('pass', 'fail', 'discard');--> statement-breakpoint
CREATE TABLE "unit_evaluations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"evaluated_by" uuid NOT NULL,
	"outcome" "unit_evaluation_outcome" NOT NULL,
	"reason_code" varchar(100) NOT NULL,
	"note" text,
	"evaluated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "unit_evaluations" ADD CONSTRAINT "unit_evaluations_unit_id_blood_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."blood_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_evaluations" ADD CONSTRAINT "unit_evaluations_evaluated_by_users_id_fk" FOREIGN KEY ("evaluated_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "unit_evaluations_unit_evaluated_idx" ON "unit_evaluations" USING btree ("unit_id","evaluated_at");