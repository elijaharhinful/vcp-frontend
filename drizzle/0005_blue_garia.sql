ALTER TYPE "public"."audit_action" ADD VALUE 'MEMBERSHIP_CHANGED';--> statement-breakpoint
CREATE TABLE "org_memberships" (
	"user_id" text NOT NULL,
	"org_id" text NOT NULL,
	"is_manager" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "org_memberships_user_id_org_id_pk" PRIMARY KEY("user_id","org_id")
);
--> statement-breakpoint
ALTER TABLE "org_memberships" ADD CONSTRAINT "org_memberships_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_memberships" ADD CONSTRAINT "org_memberships_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Everyone starts as a member of the office they already have.
INSERT INTO "org_memberships" ("user_id", "org_id") SELECT "id", "org_id" FROM "user" WHERE "org_id" IS NOT NULL ON CONFLICT DO NOTHING;
