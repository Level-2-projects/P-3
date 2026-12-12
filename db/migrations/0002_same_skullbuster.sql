CREATE TYPE "public"."lab_result_status" AS ENUM('negative', 'reactive', 'invalid', 'inconclusive', 'determined');--> statement-breakpoint
CREATE TYPE "public"."release_decision" AS ENUM('release', 'block', 'discard', 'retest_authorized');--> statement-breakpoint
CREATE TYPE "public"."paper_authorization" AS ENUM('pending', 'verified');--> statement-breakpoint
CREATE TABLE "lab_result_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"result_id" uuid NOT NULL,
	"reviewer_id" uuid NOT NULL,
	"decision" varchar(50) NOT NULL,
	"reviewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"note" text
);
--> statement-breakpoint
CREATE TABLE "lab_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"result_status" "lab_result_status" NOT NULL,
	"value" jsonb,
	"performed_by" uuid NOT NULL,
	"performed_at" timestamp with time zone NOT NULL,
	"supersedes_id" uuid,
	"retest_round" integer DEFAULT 0 NOT NULL,
	"reason" text
);
--> statement-breakpoint
CREATE TABLE "lab_samples" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"sample_type" varchar(100) NOT NULL,
	"collected_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone,
	"received_by" uuid
);
--> statement-breakpoint
CREATE TABLE "lab_test_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"test_code" varchar(100) NOT NULL,
	"status" varchar(50) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "release_decisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"decision" "release_decision" NOT NULL,
	"decided_by" uuid NOT NULL,
	"reason_code" varchar(100),
	"policy_version_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "result_approvals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"approved_by" uuid NOT NULL,
	"approved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"results_hash" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reservation_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"unit_id" uuid NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"released_at" timestamp with time zone,
	"release_reason" varchar(100)
);
--> statement-breakpoint
CREATE TABLE "storage_temperature_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"center_id" uuid NOT NULL,
	"device_label" varchar(100) NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"value_c" numeric(5, 2) NOT NULL,
	"recorded_by" uuid NOT NULL,
	"deviation" boolean DEFAULT false NOT NULL,
	"action_taken" text
);
--> statement-breakpoint
CREATE TABLE "blood_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"requested_by" uuid NOT NULL,
	"patient_id" uuid NOT NULL,
	"component_type" varchar(100) NOT NULL,
	"abo" "abo_group",
	"rh" "rh_type",
	"qtyrequested_requested" integer NOT NULL,
	"priority" varchar(50) NOT NULL,
	"required_by" timestamp with time zone NOT NULL,
	"status" varchar(50) NOT NULL,
	"qtyrequested_approved" integer,
	"qtyrequested_received" integer,
	"patient_hb_g_dl" numeric(4, 2),
	"indication" text,
	"paper_authorization" "paper_authorization" DEFAULT 'pending' NOT NULL,
	"cancelled_at" timestamp with time zone,
	"parent_request_id" uuid
);
--> statement-breakpoint
CREATE TABLE "patients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"patient_ref" varchar(100) NOT NULL,
	"full_name_enc" text NOT NULL,
	"national_id_enc" text NOT NULL,
	"national_id_idx" varchar(128) NOT NULL,
	"address_enc" text
);
--> statement-breakpoint
ALTER TABLE "lab_result_reviews" ADD CONSTRAINT "lab_result_reviews_result_id_lab_results_id_fk" FOREIGN KEY ("result_id") REFERENCES "public"."lab_results"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_result_reviews" ADD CONSTRAINT "lab_result_reviews_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_order_id_lab_test_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."lab_test_orders"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_performed_by_users_id_fk" FOREIGN KEY ("performed_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_supersedes_id_lab_results_id_fk" FOREIGN KEY ("supersedes_id") REFERENCES "public"."lab_results"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_samples" ADD CONSTRAINT "lab_samples_unit_id_blood_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."blood_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_samples" ADD CONSTRAINT "lab_samples_received_by_users_id_fk" FOREIGN KEY ("received_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_test_orders" ADD CONSTRAINT "lab_test_orders_unit_id_blood_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."blood_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release_decisions" ADD CONSTRAINT "release_decisions_unit_id_blood_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."blood_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release_decisions" ADD CONSTRAINT "release_decisions_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release_decisions" ADD CONSTRAINT "release_decisions_policy_version_id_policy_versions_id_fk" FOREIGN KEY ("policy_version_id") REFERENCES "public"."policy_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_approvals" ADD CONSTRAINT "result_approvals_unit_id_blood_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."blood_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_approvals" ADD CONSTRAINT "result_approvals_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservation_items" ADD CONSTRAINT "reservation_items_unit_id_blood_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."blood_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_temperature_logs" ADD CONSTRAINT "storage_temperature_logs_center_id_blood_centers_id_fk" FOREIGN KEY ("center_id") REFERENCES "public"."blood_centers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_temperature_logs" ADD CONSTRAINT "storage_temperature_logs_recorded_by_users_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blood_requests" ADD CONSTRAINT "blood_requests_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blood_requests" ADD CONSTRAINT "blood_requests_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blood_requests" ADD CONSTRAINT "blood_requests_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blood_requests" ADD CONSTRAINT "blood_requests_parent_request_id_blood_requests_id_fk" FOREIGN KEY ("parent_request_id") REFERENCES "public"."blood_requests"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patients" ADD CONSTRAINT "patients_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lab_result_reviews_result_idx" ON "lab_result_reviews" USING btree ("result_id");--> statement-breakpoint
CREATE INDEX "lab_results_order_idx" ON "lab_results" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "lab_results_supersedes_idx" ON "lab_results" USING btree ("supersedes_id");--> statement-breakpoint
CREATE INDEX "lab_samples_unit_idx" ON "lab_samples" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "lab_test_orders_unit_idx" ON "lab_test_orders" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "release_decisions_unit_idx" ON "release_decisions" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "result_approvals_unit_idx" ON "result_approvals" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "reservation_items_active_unit_idx" ON "reservation_items" USING btree ("unit_id") WHERE "reservation_items"."active" = true;--> statement-breakpoint
CREATE INDEX "reservation_items_offer_idx" ON "reservation_items" USING btree ("offer_id");--> statement-breakpoint
CREATE INDEX "storage_temperature_logs_center_recorded_at_idx" ON "storage_temperature_logs" USING btree ("center_id","recorded_at");--> statement-breakpoint
CREATE INDEX "blood_requests_institution_idx" ON "blood_requests" USING btree ("institution_id");--> statement-breakpoint
CREATE INDEX "blood_requests_patient_idx" ON "blood_requests" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "blood_requests_requested_by_idx" ON "blood_requests" USING btree ("requested_by");--> statement-breakpoint
CREATE INDEX "patients_institution_idx" ON "patients" USING btree ("institution_id");--> statement-breakpoint
CREATE INDEX "patients_patient_ref_idx" ON "patients" USING btree ("patient_ref");