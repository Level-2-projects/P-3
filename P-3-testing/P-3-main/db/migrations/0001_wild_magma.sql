CREATE TYPE "public"."policy_version_status" AS ENUM('draft', 'pending', 'active', 'archived');--> statement-breakpoint
CREATE TYPE "public"."assessment_decision" AS ENUM('accepted', 'deferred');--> statement-breakpoint
CREATE TYPE "public"."consent_type" AS ENUM('donation', 'testing_notification');--> statement-breakpoint
CREATE TYPE "public"."donor_fitness" AS ENUM('fit', 'deferred_temp', 'deferred_perm');--> statement-breakpoint
CREATE TYPE "public"."donor_visit_status" AS ENUM('registered', 'consented', 'screening', 'deferred', 'accepted', 'collected', 'closed', 'abandoned');--> statement-breakpoint
CREATE TYPE "public"."glucose_context" AS ENUM('fasting', 'random');--> statement-breakpoint
CREATE TYPE "public"."abo_group" AS ENUM('A', 'B', 'AB', 'O');--> statement-breakpoint
CREATE TYPE "public"."rh_type" AS ENUM('positive', 'negative');--> statement-breakpoint
CREATE TYPE "public"."unit_status" AS ENUM('quarantined', 'released', 'blocked', 'discarded', 'reserved', 'issued', 'in_transit', 'received', 'returned', 'expired', 'recalled');--> statement-breakpoint
CREATE TABLE "policy_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version_no" integer NOT NULL,
	"status" "policy_version_status" DEFAULT 'draft' NOT NULL,
	"created_by" uuid NOT NULL,
	"approved_by" uuid,
	"clinical_signoff_name" varchar(255),
	"clinical_signoff_ref" text,
	"effective_from" timestamp with time zone,
	"change_reason" text,
	CONSTRAINT "policy_versions_different_approver_check" CHECK ("policy_versions"."approved_by" is null or "policy_versions"."approved_by" <> "policy_versions"."created_by")
);
--> statement-breakpoint
CREATE TABLE "policy_parameters" (
	"policy_version_id" uuid NOT NULL,
	"code" varchar(150) NOT NULL,
	"class" varchar(100) NOT NULL,
	"applies_to" varchar(100) NOT NULL,
	"value" jsonb NOT NULL,
	"unit" varchar(50) NOT NULL,
	"min_hard" jsonb,
	"max_hard" jsonb,
	"tighten" varchar(50),
	"source_document" text,
	"source_ref" text,
	"verification_status" varchar(50) NOT NULL,
	CONSTRAINT "policy_parameters_pk" PRIMARY KEY("policy_version_id","code","applies_to")
);
--> statement-breakpoint
CREATE TABLE "donors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"center_id" uuid NOT NULL,
	"donor_card_no" varchar(100),
	"full_name_enc" text NOT NULL,
	"national_id_enc" text NOT NULL,
	"national_id_idx" varchar(128) NOT NULL,
	"phone_enc" text,
	"birth_date" date,
	"sex" varchar(20),
	"address_governorate" varchar(100)
);
--> statement-breakpoint
CREATE TABLE "donor_registry" (
	"registry_no" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"id_idx" varchar(128) NOT NULL,
	"full_name_enc" text,
	"fitness" "donor_fitness" NOT NULL,
	"deferred_until" timestamp with time zone,
	"last_donation_at" timestamp with time zone,
	"last_center_id" uuid
);
--> statement-breakpoint
CREATE TABLE "visits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"donor_id" uuid NOT NULL,
	"center_id" uuid NOT NULL,
	"visit_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" "donor_visit_status" DEFAULT 'registered' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "consents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visit_id" uuid NOT NULL,
	"type" "consent_type" NOT NULL,
	"form_version" varchar(50) NOT NULL,
	"signed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"recorded_by" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visit_id" uuid NOT NULL,
	"questionnaire_version" varchar(50) NOT NULL,
	"answers" jsonb NOT NULL,
	"systolic" numeric(5, 1),
	"diastolic" numeric(5, 1),
	"pulse" numeric(5, 1),
	"temperature_c" numeric(4, 2),
	"weight_kg" numeric(5, 2),
	"hb_g_dl" numeric(4, 2),
	"glucose_mg_dl" numeric(6, 2),
	"glucose_context" "glucose_context",
	"rule_results" jsonb NOT NULL,
	"policy_version_id" uuid NOT NULL,
	"decision" "assessment_decision",
	"decided_by" uuid,
	"medical_reason_code" varchar(100),
	"deferred_until" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "donations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visit_id" uuid NOT NULL,
	"collected_at" timestamp with time zone NOT NULL,
	"collected_by" uuid NOT NULL,
	"responsible_physician_id" uuid NOT NULL,
	"bag_type" varchar(100),
	"anticoagulant_solution" varchar(100),
	"lot_no" varchar(100)
);
--> statement-breakpoint
CREATE TABLE "blood_units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"donation_id" uuid NOT NULL,
	"unit_number" varchar(100) NOT NULL,
	"label_code" varchar(100),
	"component_type" varchar(100),
	"abo" "abo_group",
	"rh" "rh_type",
	"status" "unit_status" DEFAULT 'quarantined' NOT NULL,
	"expiry_at" timestamp with time zone NOT NULL,
	"center_id" uuid NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"expiry_exception" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "unit_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"unit_id" uuid NOT NULL,
	"event_type" varchar(100) NOT NULL,
	"from_status" "unit_status",
	"to_status" "unit_status",
	"actor_id" uuid,
	"event_at" timestamp with time zone NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"late_entry" boolean DEFAULT false NOT NULL,
	"reason_code" varchar(100),
	"meta" jsonb
);
--> statement-breakpoint
CREATE TABLE "unit_status_transitions" (
	"from_status" "unit_status" NOT NULL,
	"to_status" "unit_status" NOT NULL,
	"allowed_roles" "user_role"[] NOT NULL,
	CONSTRAINT "unit_status_transitions_pk" PRIMARY KEY("from_status","to_status")
);
--> statement-breakpoint
ALTER TABLE "policy_versions" ADD CONSTRAINT "policy_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_versions" ADD CONSTRAINT "policy_versions_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_parameters" ADD CONSTRAINT "policy_parameters_policy_version_id_policy_versions_id_fk" FOREIGN KEY ("policy_version_id") REFERENCES "public"."policy_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donors" ADD CONSTRAINT "donors_center_id_blood_centers_id_fk" FOREIGN KEY ("center_id") REFERENCES "public"."blood_centers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donor_registry" ADD CONSTRAINT "donor_registry_last_center_id_blood_centers_id_fk" FOREIGN KEY ("last_center_id") REFERENCES "public"."blood_centers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visits" ADD CONSTRAINT "visits_donor_id_donors_id_fk" FOREIGN KEY ("donor_id") REFERENCES "public"."donors"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visits" ADD CONSTRAINT "visits_center_id_blood_centers_id_fk" FOREIGN KEY ("center_id") REFERENCES "public"."blood_centers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consents" ADD CONSTRAINT "consents_visit_id_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visits"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consents" ADD CONSTRAINT "consents_recorded_by_users_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_visit_id_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visits"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_policy_version_id_policy_versions_id_fk" FOREIGN KEY ("policy_version_id") REFERENCES "public"."policy_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_visit_id_visits_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visits"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_collected_by_users_id_fk" FOREIGN KEY ("collected_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "donations" ADD CONSTRAINT "donations_responsible_physician_id_users_id_fk" FOREIGN KEY ("responsible_physician_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blood_units" ADD CONSTRAINT "blood_units_donation_id_donations_id_fk" FOREIGN KEY ("donation_id") REFERENCES "public"."donations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blood_units" ADD CONSTRAINT "blood_units_center_id_blood_centers_id_fk" FOREIGN KEY ("center_id") REFERENCES "public"."blood_centers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_events" ADD CONSTRAINT "unit_events_unit_id_blood_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."blood_units"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_events" ADD CONSTRAINT "unit_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "policy_versions_version_no_unique" ON "policy_versions" USING btree ("version_no","id");--> statement-breakpoint
CREATE INDEX "policy_parameters_version_idx" ON "policy_parameters" USING btree ("policy_version_id");--> statement-breakpoint
CREATE UNIQUE INDEX "donors_center_national_id_idx_unique" ON "donors" USING btree ("center_id","national_id_idx");--> statement-breakpoint
CREATE UNIQUE INDEX "donor_registry_id_idx_unique" ON "donor_registry" USING btree ("id_idx");--> statement-breakpoint
CREATE INDEX "visits_donor_idx" ON "visits" USING btree ("donor_id");--> statement-breakpoint
CREATE INDEX "visits_center_idx" ON "visits" USING btree ("center_id");--> statement-breakpoint
CREATE UNIQUE INDEX "consents_visit_type_unique_idx" ON "consents" USING btree ("visit_id","type");--> statement-breakpoint
CREATE UNIQUE INDEX "assessments_visit_unique_idx" ON "assessments" USING btree ("visit_id");--> statement-breakpoint
CREATE UNIQUE INDEX "donations_visit_unique_idx" ON "donations" USING btree ("visit_id");--> statement-breakpoint
CREATE UNIQUE INDEX "blood_units_unit_number_unique_idx" ON "blood_units" USING btree ("unit_number");--> statement-breakpoint
CREATE INDEX "blood_units_donation_idx" ON "blood_units" USING btree ("donation_id");--> statement-breakpoint
CREATE INDEX "blood_units_center_idx" ON "blood_units" USING btree ("center_id");--> statement-breakpoint
CREATE INDEX "unit_events_unit_idx" ON "unit_events" USING btree ("unit_id");--> statement-breakpoint
CREATE INDEX "unit_events_event_at_idx" ON "unit_events" USING btree ("event_at");