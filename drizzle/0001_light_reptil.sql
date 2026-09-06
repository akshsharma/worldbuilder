CREATE TABLE "srd_creatures" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"source" text NOT NULL,
	"page" integer,
	"srd_version" text NOT NULL,
	"size" text NOT NULL,
	"creature_type" text NOT NULL,
	"type_tags" jsonb DEFAULT '[]'::jsonb,
	"alignment" text,
	"challenge_rating" text,
	"xp" integer DEFAULT 0 NOT NULL,
	"environment" jsonb DEFAULT '[]'::jsonb,
	"resist" jsonb DEFAULT '[]'::jsonb,
	"immune" jsonb DEFAULT '[]'::jsonb,
	"vulnerable" jsonb DEFAULT '[]'::jsonb,
	"condition_immune" jsonb DEFAULT '[]'::jsonb,
	"bonus_actions" jsonb DEFAULT '[]'::jsonb,
	"reactions" jsonb DEFAULT '[]'::jsonb,
	"ac_note" text,
	"is_named_creature" boolean DEFAULT false,
	"stat_block_id" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "srd_creatures" ADD CONSTRAINT "srd_creatures_stat_block_id_stat_blocks_id_fk" FOREIGN KEY ("stat_block_id") REFERENCES "public"."stat_blocks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_srd_creatures_name_source" ON "srd_creatures" USING btree ("name","source");--> statement-breakpoint
CREATE INDEX "idx_srd_creatures_cr" ON "srd_creatures" USING btree ("challenge_rating");--> statement-breakpoint
CREATE INDEX "idx_srd_creatures_type" ON "srd_creatures" USING btree ("creature_type");