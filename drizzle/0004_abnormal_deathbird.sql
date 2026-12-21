ALTER TYPE "public"."audit_action" ADD VALUE 'ORG_CREATED';--> statement-breakpoint
ALTER TYPE "public"."audit_action" ADD VALUE 'ORG_UPDATED';--> statement-breakpoint
ALTER TYPE "public"."org_level" ADD VALUE 'REGION' BEFORE 'CONSTITUENCY';--> statement-breakpoint
ALTER TYPE "public"."org_level" ADD VALUE 'ELECTORAL_AREA' BEFORE 'POLLING_STATION';--> statement-breakpoint
ALTER TYPE "public"."org_level" ADD VALUE 'WING';