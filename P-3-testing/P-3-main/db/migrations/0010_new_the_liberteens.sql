CREATE TYPE "public"."kb_article_status" AS ENUM('draft', 'pending', 'published', 'rejected');--> statement-breakpoint
CREATE TABLE "patient_samples" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"tube_type" varchar(50) NOT NULL,
	"received_by" uuid NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"label_verified" boolean NOT NULL,
	"status" varchar(30) NOT NULL,
	"typed_abo" "abo_group",
	"typed_rh" "rh_type",
	"typed_by" uuid,
	"reviewed_by" uuid,
	"typing_reviewed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "crossmatch_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reservation_item_id" uuid NOT NULL,
	"patient_sample_id" uuid NOT NULL,
	"method" varchar(100) NOT NULL,
	"result" varchar(30) NOT NULL,
	"performed_by" uuid NOT NULL,
	"performed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"review_decision" varchar(30),
	"review_note" text
);
--> statement-breakpoint
CREATE TABLE "transfers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"from_center_id" uuid NOT NULL,
	"to_institution_id" uuid NOT NULL,
	"status" varchar(30) NOT NULL,
	"dispatched_at" timestamp with time zone,
	"received_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "transfer_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transfer_id" uuid NOT NULL,
	"unit_id" uuid NOT NULL,
	"dispatched_condition" varchar(50),
	"received_condition" varchar(50),
	"received_at" timestamp with time zone,
	"discrepancy_reason" varchar(500)
);
--> statement-breakpoint
CREATE TABLE "handovers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"handed_over_at" timestamp with time zone DEFAULT now() NOT NULL,
	"handed_over_by" uuid NOT NULL,
	"receiver_type" varchar(30) NOT NULL,
	"receiver_name_enc" varchar(1000),
	"id_checked" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "form_issuances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"form_type" varchar(50) NOT NULL,
	"form_no" varchar(100) NOT NULL,
	"entity_type" varchar(50) NOT NULL,
	"entity_id" uuid NOT NULL,
	"generated_by" uuid NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"content_hash" varchar(64) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kb_articles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"keywords" text[] DEFAULT '{}' NOT NULL,
	"source_ref" text NOT NULL,
	"status" "kb_article_status" DEFAULT 'draft' NOT NULL,
	"author_id" uuid NOT NULL,
	"reviewer_id" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"submitted_at" timestamp with time zone,
	"reviewed_at" timestamp with time zone,
	"review_notes" text,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "patient_samples" ADD CONSTRAINT "patient_samples_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_samples" ADD CONSTRAINT "patient_samples_received_by_users_id_fk" FOREIGN KEY ("received_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_samples" ADD CONSTRAINT "patient_samples_typed_by_users_id_fk" FOREIGN KEY ("typed_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_samples" ADD CONSTRAINT "patient_samples_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crossmatch_records" ADD CONSTRAINT "crossmatch_records_reservation_item_id_reservation_items_id_fk" FOREIGN KEY ("reservation_item_id") REFERENCES "public"."reservation_items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crossmatch_records" ADD CONSTRAINT "crossmatch_records_patient_sample_id_patient_samples_id_fk" FOREIGN KEY ("patient_sample_id") REFERENCES "public"."patient_samples"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crossmatch_records" ADD CONSTRAINT "crossmatch_records_performed_by_users_id_fk" FOREIGN KEY ("performed_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crossmatch_records" ADD CONSTRAINT "crossmatch_records_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_from_center_id_blood_centers_id_fk" FOREIGN KEY ("from_center_id") REFERENCES "public"."blood_centers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_to_institution_id_institutions_id_fk" FOREIGN KEY ("to_institution_id") REFERENCES "public"."institutions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_items" ADD CONSTRAINT "transfer_items_transfer_id_transfers_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."transfers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_items" ADD CONSTRAINT "transfer_items_unit_id_blood_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."blood_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_offer_id_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_handed_over_by_users_id_fk" FOREIGN KEY ("handed_over_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "form_issuances" ADD CONSTRAINT "form_issuances_generated_by_users_id_fk" FOREIGN KEY ("generated_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kb_articles" ADD CONSTRAINT "kb_articles_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kb_articles" ADD CONSTRAINT "kb_articles_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "patient_samples_offer_idx" ON "patient_samples" USING btree ("offer_id");--> statement-breakpoint
CREATE INDEX "crossmatch_records_reservation_idx" ON "crossmatch_records" USING btree ("reservation_item_id");--> statement-breakpoint
CREATE INDEX "crossmatch_records_sample_idx" ON "crossmatch_records" USING btree ("patient_sample_id");--> statement-breakpoint
CREATE INDEX "transfers_offer_idx" ON "transfers" USING btree ("offer_id");--> statement-breakpoint
CREATE INDEX "transfer_items_transfer_idx" ON "transfer_items" USING btree ("transfer_id");--> statement-breakpoint
CREATE INDEX "transfer_items_unit_idx" ON "transfer_items" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "form_issuances_entity_idx" ON "form_issuances" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "kb_articles_status_created_at_idx" ON "kb_articles" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "kb_articles_author_id_idx" ON "kb_articles" USING btree ("author_id");--> statement-breakpoint
INSERT INTO public.unit_status_transitions (from_status, to_status, allowed_roles)
VALUES
  ('reserved', 'released', ARRAY['blood_bank_manager', 'treating_doctor', 'lab_tech', 'system_admin']::public.user_role[]),
  ('reserved', 'issued', ARRAY['blood_bank_manager']::public.user_role[]),
  ('issued', 'in_transit', ARRAY['blood_bank_manager']::public.user_role[]),
  ('issued', 'returned', ARRAY['blood_bank_manager', 'treating_doctor']::public.user_role[]),
  ('in_transit', 'received', ARRAY['treating_doctor']::public.user_role[]),
  ('in_transit', 'returned', ARRAY['treating_doctor', 'blood_bank_manager']::public.user_role[]),
  ('released', 'recalled', ARRAY['blood_bank_manager', 'center_physician']::public.user_role[]),
  ('reserved', 'recalled', ARRAY['blood_bank_manager', 'center_physician']::public.user_role[])
ON CONFLICT (from_status, to_status) DO NOTHING;