ALTER TYPE "public"."audit_action" ADD VALUE 'PASSWORD_RESET';--> statement-breakpoint
CREATE TABLE "approval_requests" (
	"communication_id" varchar(24) NOT NULL,
	"user_id" text NOT NULL,
	"requested_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approval_requests_communication_id_user_id_pk" PRIMARY KEY("communication_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "notification_items_read" (
	"user_id" text NOT NULL,
	"audit_id" uuid NOT NULL,
	CONSTRAINT "notification_items_read_user_id_audit_id_pk" PRIMARY KEY("user_id","audit_id")
);
--> statement-breakpoint
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_communication_id_communications_id_fk" FOREIGN KEY ("communication_id") REFERENCES "public"."communications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_items_read" ADD CONSTRAINT "notification_items_read_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_items_read" ADD CONSTRAINT "notification_items_read_audit_id_audit_log_entries_id_fk" FOREIGN KEY ("audit_id") REFERENCES "public"."audit_log_entries"("id") ON DELETE cascade ON UPDATE no action;