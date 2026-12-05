ALTER TYPE "public"."admin_task_kind" ADD VALUE 'duty_exempt_with_duties';--> statement-breakpoint
ALTER TABLE "household_member" ADD COLUMN "duty_exempt" boolean DEFAULT false NOT NULL;