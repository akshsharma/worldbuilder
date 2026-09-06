CREATE TABLE "buildings" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"town_id" integer,
	"name" text NOT NULL,
	"building_type" text,
	"description" text
);
--> statement-breakpoint
CREATE TABLE "calendars" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"name" text NOT NULL,
	"days_per_week" integer DEFAULT 7,
	"week_day_names" jsonb DEFAULT '[]'::jsonb,
	"months" jsonb NOT NULL,
	"current_year" integer DEFAULT 1,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "deities" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"name" text NOT NULL,
	"titles" jsonb DEFAULT '[]'::jsonb,
	"alignment" text,
	"domains" jsonb DEFAULT '[]'::jsonb,
	"symbol" text,
	"tenets" text,
	"description" text,
	"user_edited_fields" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "encounter_creatures" (
	"id" serial PRIMARY KEY NOT NULL,
	"encounter_id" integer NOT NULL,
	"stat_block_id" integer,
	"name" text NOT NULL,
	"quantity" integer DEFAULT 1,
	"role" text,
	"challenge_rating" numeric,
	CONSTRAINT "encounter_creatures_role_check" CHECK ("encounter_creatures"."role" IN ('boss','minion','hazard','ally'))
);
--> statement-breakpoint
CREATE TABLE "encounters" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"name" text NOT NULL,
	"town_id" integer,
	"faction_id" integer,
	"npc_id" integer,
	"party_level" integer NOT NULL,
	"party_size" integer NOT NULL,
	"difficulty" text,
	"xp_budget" integer,
	"xp_actual" integer,
	"location_description" text,
	"narrative_hook" text,
	"user_edited_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "encounters_difficulty_check" CHECK ("encounters"."difficulty" IN ('easy','medium','hard','deadly'))
);
--> statement-breakpoint
CREATE TABLE "eras" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"name" text NOT NULL,
	"start_year" integer,
	"end_year" integer,
	"order_index" integer NOT NULL,
	"description" text
);
--> statement-breakpoint
CREATE TABLE "factions" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"name" text NOT NULL,
	"faction_type" text,
	"alignment" text,
	"goals" text,
	"methods" text,
	"patron_deity_id" integer,
	"headquarters_town_id" integer,
	"description" text,
	"user_edited_fields" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generation_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" integer NOT NULL,
	"prompt_context" jsonb,
	"model_used" text,
	"generated_at" timestamp with time zone DEFAULT now(),
	"user_edited" boolean DEFAULT false
);
--> statement-breakpoint
CREATE TABLE "historical_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"era_id" integer,
	"year" integer,
	"name" text NOT NULL,
	"description" text,
	"deity_id" integer,
	"kingdom_id" integer,
	"faction_id" integer,
	"tags" jsonb DEFAULT '[]'::jsonb,
	"user_edited_fields" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "holy_days" (
	"id" serial PRIMARY KEY NOT NULL,
	"calendar_id" integer NOT NULL,
	"deity_id" integer,
	"name" text NOT NULL,
	"month_index" integer NOT NULL,
	"day" integer NOT NULL,
	"description" text
);
--> statement-breakpoint
CREATE TABLE "kingdom_faction_relations" (
	"kingdom_id" integer NOT NULL,
	"faction_id" integer NOT NULL,
	"stance" text NOT NULL,
	"notes" text,
	CONSTRAINT "kingdom_faction_relations_kingdom_id_faction_id_pk" PRIMARY KEY("kingdom_id","faction_id"),
	CONSTRAINT "kingdom_faction_relations_stance_check" CHECK ("kingdom_faction_relations"."stance" IN ('allied','opposed','neutral','outlawed','infiltrating','vassal'))
);
--> statement-breakpoint
CREATE TABLE "kingdoms" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"name" text NOT NULL,
	"government_type" text,
	"alignment" text,
	"patron_deity_id" integer,
	"founding_year" integer,
	"capital_town_id" integer,
	"description" text,
	"user_edited_fields" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "map_areas" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"parent_area_id" integer,
	"scale" text NOT NULL,
	"name" text NOT NULL,
	"kingdom_id" integer,
	"description" text,
	CONSTRAINT "map_areas_scale_check" CHECK ("map_areas"."scale" IN ('continent','region'))
);
--> statement-breakpoint
CREATE TABLE "maps" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"scale" text NOT NULL,
	"map_area_id" integer,
	"town_id" integer,
	"building_id" integer,
	"seed" integer,
	"generation_params" jsonb DEFAULT '{}'::jsonb,
	"map_data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "maps_scale_check" CHECK ("maps"."scale" IN ('world','continent','region','town','building'))
);
--> statement-breakpoint
CREATE TABLE "npc_relationships" (
	"npc_id" integer NOT NULL,
	"related_npc_id" integer NOT NULL,
	"relationship_type" text,
	"notes" text,
	CONSTRAINT "npc_relationships_npc_id_related_npc_id_pk" PRIMARY KEY("npc_id","related_npc_id")
);
--> statement-breakpoint
CREATE TABLE "npcs" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"name" text NOT NULL,
	"race" text,
	"npc_class" text,
	"level" integer,
	"alignment" text,
	"role" text,
	"town_id" integer,
	"faction_id" integer,
	"stat_block_id" integer,
	"personality_traits" text,
	"ideals" text,
	"bonds" text,
	"flaws" text,
	"appearance" text,
	"voice_notes" text,
	"secret" text,
	"description" text,
	"user_edited_fields" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stat_blocks" (
	"id" serial PRIMARY KEY NOT NULL,
	"challenge_rating" numeric,
	"armor_class" integer,
	"hit_points" integer,
	"hit_dice" text,
	"speed" jsonb,
	"ability_scores" jsonb NOT NULL,
	"saving_throws" jsonb DEFAULT '{}'::jsonb,
	"skills" jsonb DEFAULT '{}'::jsonb,
	"senses" text,
	"languages" text,
	"traits" jsonb DEFAULT '[]'::jsonb,
	"actions" jsonb DEFAULT '[]'::jsonb,
	"legendary_actions" jsonb DEFAULT '[]'::jsonb
);
--> statement-breakpoint
CREATE TABLE "town_faction_presence" (
	"town_id" integer NOT NULL,
	"faction_id" integer NOT NULL,
	"presence_level" text NOT NULL,
	"notes" text,
	CONSTRAINT "town_faction_presence_town_id_faction_id_pk" PRIMARY KEY("town_id","faction_id"),
	CONSTRAINT "town_faction_presence_level_check" CHECK ("town_faction_presence"."presence_level" IN ('dominant','notable','minor','secret'))
);
--> statement-breakpoint
CREATE TABLE "towns" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"kingdom_id" integer,
	"name" text NOT NULL,
	"size" text,
	"population" integer,
	"government" text,
	"notable_locations" jsonb DEFAULT '[]'::jsonb,
	"description" text,
	"user_edited_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "towns_size_check" CHECK ("towns"."size" IN ('thorp','hamlet','village','town','city','metropolis'))
);
--> statement-breakpoint
CREATE TABLE "worlds" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"genre_tags" jsonb DEFAULT '[]'::jsonb,
	"tone_notes" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "buildings" ADD CONSTRAINT "buildings_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "buildings" ADD CONSTRAINT "buildings_town_id_towns_id_fk" FOREIGN KEY ("town_id") REFERENCES "public"."towns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendars" ADD CONSTRAINT "calendars_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deities" ADD CONSTRAINT "deities_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encounter_creatures" ADD CONSTRAINT "encounter_creatures_encounter_id_encounters_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "public"."encounters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encounter_creatures" ADD CONSTRAINT "encounter_creatures_stat_block_id_stat_blocks_id_fk" FOREIGN KEY ("stat_block_id") REFERENCES "public"."stat_blocks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_town_id_towns_id_fk" FOREIGN KEY ("town_id") REFERENCES "public"."towns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_faction_id_factions_id_fk" FOREIGN KEY ("faction_id") REFERENCES "public"."factions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_npc_id_npcs_id_fk" FOREIGN KEY ("npc_id") REFERENCES "public"."npcs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eras" ADD CONSTRAINT "eras_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "factions" ADD CONSTRAINT "factions_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "factions" ADD CONSTRAINT "factions_patron_deity_id_deities_id_fk" FOREIGN KEY ("patron_deity_id") REFERENCES "public"."deities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "factions" ADD CONSTRAINT "factions_headquarters_town_id_towns_id_fk" FOREIGN KEY ("headquarters_town_id") REFERENCES "public"."towns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historical_events" ADD CONSTRAINT "historical_events_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historical_events" ADD CONSTRAINT "historical_events_era_id_eras_id_fk" FOREIGN KEY ("era_id") REFERENCES "public"."eras"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historical_events" ADD CONSTRAINT "historical_events_deity_id_deities_id_fk" FOREIGN KEY ("deity_id") REFERENCES "public"."deities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historical_events" ADD CONSTRAINT "historical_events_kingdom_id_kingdoms_id_fk" FOREIGN KEY ("kingdom_id") REFERENCES "public"."kingdoms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historical_events" ADD CONSTRAINT "historical_events_faction_id_factions_id_fk" FOREIGN KEY ("faction_id") REFERENCES "public"."factions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "holy_days" ADD CONSTRAINT "holy_days_calendar_id_calendars_id_fk" FOREIGN KEY ("calendar_id") REFERENCES "public"."calendars"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "holy_days" ADD CONSTRAINT "holy_days_deity_id_deities_id_fk" FOREIGN KEY ("deity_id") REFERENCES "public"."deities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kingdom_faction_relations" ADD CONSTRAINT "kingdom_faction_relations_kingdom_id_kingdoms_id_fk" FOREIGN KEY ("kingdom_id") REFERENCES "public"."kingdoms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kingdom_faction_relations" ADD CONSTRAINT "kingdom_faction_relations_faction_id_factions_id_fk" FOREIGN KEY ("faction_id") REFERENCES "public"."factions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kingdoms" ADD CONSTRAINT "kingdoms_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kingdoms" ADD CONSTRAINT "kingdoms_patron_deity_id_deities_id_fk" FOREIGN KEY ("patron_deity_id") REFERENCES "public"."deities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kingdoms" ADD CONSTRAINT "kingdoms_capital_town_id_towns_id_fk" FOREIGN KEY ("capital_town_id") REFERENCES "public"."towns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "map_areas" ADD CONSTRAINT "map_areas_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "map_areas" ADD CONSTRAINT "map_areas_parent_area_id_map_areas_id_fk" FOREIGN KEY ("parent_area_id") REFERENCES "public"."map_areas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "map_areas" ADD CONSTRAINT "map_areas_kingdom_id_kingdoms_id_fk" FOREIGN KEY ("kingdom_id") REFERENCES "public"."kingdoms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maps" ADD CONSTRAINT "maps_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maps" ADD CONSTRAINT "maps_map_area_id_map_areas_id_fk" FOREIGN KEY ("map_area_id") REFERENCES "public"."map_areas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maps" ADD CONSTRAINT "maps_town_id_towns_id_fk" FOREIGN KEY ("town_id") REFERENCES "public"."towns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maps" ADD CONSTRAINT "maps_building_id_buildings_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."buildings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "npc_relationships" ADD CONSTRAINT "npc_relationships_npc_id_npcs_id_fk" FOREIGN KEY ("npc_id") REFERENCES "public"."npcs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "npc_relationships" ADD CONSTRAINT "npc_relationships_related_npc_id_npcs_id_fk" FOREIGN KEY ("related_npc_id") REFERENCES "public"."npcs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "npcs" ADD CONSTRAINT "npcs_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "npcs" ADD CONSTRAINT "npcs_town_id_towns_id_fk" FOREIGN KEY ("town_id") REFERENCES "public"."towns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "npcs" ADD CONSTRAINT "npcs_faction_id_factions_id_fk" FOREIGN KEY ("faction_id") REFERENCES "public"."factions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "npcs" ADD CONSTRAINT "npcs_stat_block_id_stat_blocks_id_fk" FOREIGN KEY ("stat_block_id") REFERENCES "public"."stat_blocks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "town_faction_presence" ADD CONSTRAINT "town_faction_presence_town_id_towns_id_fk" FOREIGN KEY ("town_id") REFERENCES "public"."towns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "town_faction_presence" ADD CONSTRAINT "town_faction_presence_faction_id_factions_id_fk" FOREIGN KEY ("faction_id") REFERENCES "public"."factions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "towns" ADD CONSTRAINT "towns_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "towns" ADD CONSTRAINT "towns_kingdom_id_kingdoms_id_fk" FOREIGN KEY ("kingdom_id") REFERENCES "public"."kingdoms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_encounters_town" ON "encounters" USING btree ("town_id");--> statement-breakpoint
CREATE INDEX "idx_events_year" ON "historical_events" USING btree ("year");--> statement-breakpoint
CREATE INDEX "idx_map_areas_parent" ON "map_areas" USING btree ("parent_area_id");--> statement-breakpoint
CREATE INDEX "idx_maps_world" ON "maps" USING btree ("world_id");--> statement-breakpoint
CREATE INDEX "idx_maps_scale" ON "maps" USING btree ("scale");--> statement-breakpoint
CREATE INDEX "idx_npcs_town" ON "npcs" USING btree ("town_id");--> statement-breakpoint
CREATE INDEX "idx_npcs_faction" ON "npcs" USING btree ("faction_id");--> statement-breakpoint
CREATE INDEX "idx_towns_kingdom" ON "towns" USING btree ("kingdom_id");