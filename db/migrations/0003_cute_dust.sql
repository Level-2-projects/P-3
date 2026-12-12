CREATE TABLE "offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"center_id" uuid NOT NULL,
	"status" varchar(50) NOT NULL,
	"qtyrequested_offered" integer NOT NULL,
	"distance_km" numeric(8, 2),
	"eta_minutes" integer,
	"eta_is_estimate" boolean,
	"hold_until" timestamp with time zone,
	"fulfillment_deadline" timestamp with time zone,
	"responded_by" uuid
);
--> statement-breakpoint
CREATE TABLE "request_targets" (
	"request_id" uuid NOT NULL,
	"center_id" uuid NOT NULL,
	"round_no" integer NOT NULL,
	"notified_at" timestamp with time zone NOT NULL,
	"responded_at" timestamp with time zone,
	CONSTRAINT "request_targets_request_id_center_id_pk" PRIMARY KEY("request_id","center_id")
);
--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_request_id_blood_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."blood_requests"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_center_id_blood_centers_id_fk" FOREIGN KEY ("center_id") REFERENCES "public"."blood_centers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_responded_by_users_id_fk" FOREIGN KEY ("responded_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "request_targets" ADD CONSTRAINT "request_targets_request_id_blood_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."blood_requests"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "request_targets" ADD CONSTRAINT "request_targets_center_id_blood_centers_id_fk" FOREIGN KEY ("center_id") REFERENCES "public"."blood_centers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "offers_request_idx" ON "offers" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "offers_center_idx" ON "offers" USING btree ("center_id");--> statement-breakpoint
CREATE INDEX "request_targets_center_idx" ON "request_targets" USING btree ("center_id");