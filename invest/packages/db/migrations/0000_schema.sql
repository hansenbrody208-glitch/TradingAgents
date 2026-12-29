CREATE SCHEMA "app";
--> statement-breakpoint
CREATE SCHEMA "market";
--> statement-breakpoint
CREATE SCHEMA "ops";
--> statement-breakpoint
CREATE SCHEMA "private";
--> statement-breakpoint
CREATE TYPE "app"."account_kind" AS ENUM('brokerage', 'roth_ira');--> statement-breakpoint
CREATE TYPE "app"."palette" AS ENUM('standard', 'colorblind');--> statement-breakpoint
CREATE TABLE "app"."accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"name" text NOT NULL,
	"kind" "app"."account_kind" NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_user_id_name_key" UNIQUE("user_id","name"),
	CONSTRAINT "accounts_id_user_id_key" UNIQUE("id","user_id"),
	CONSTRAINT "accounts_name_length" CHECK (char_length("app"."accounts"."name") between 1 and 80)
);
--> statement-breakpoint
ALTER TABLE "app"."accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."allocation_targets" (
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"instrument_id" uuid NOT NULL,
	"percent" numeric NOT NULL,
	CONSTRAINT "allocation_targets_pkey" PRIMARY KEY("user_id","instrument_id"),
	CONSTRAINT "allocation_targets_percent_range" CHECK ("app"."allocation_targets"."percent" > 0 and "app"."allocation_targets"."percent" <= 100)
);
--> statement-breakpoint
ALTER TABLE "app"."allocation_targets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."manual_prices" (
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"instrument_id" uuid NOT NULL,
	"price" numeric NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"as_of" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "manual_prices_pkey" PRIMARY KEY("user_id","instrument_id","as_of"),
	CONSTRAINT "manual_prices_price_range" CHECK ("app"."manual_prices"."price" >= 0 and "app"."manual_prices"."price" < 'Infinity'),
	CONSTRAINT "manual_prices_currency_format" CHECK ("app"."manual_prices"."currency" ~ '^[A-Z]{3}$')
);
--> statement-breakpoint
ALTER TABLE "app"."manual_prices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."position_snapshot_lines" (
	"snapshot_id" uuid NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"instrument_id" uuid NOT NULL,
	"quantity" numeric NOT NULL,
	"average_cost" numeric NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	CONSTRAINT "position_snapshot_lines_pkey" PRIMARY KEY("snapshot_id","instrument_id"),
	CONSTRAINT "position_snapshot_lines_quantity_range" CHECK ("app"."position_snapshot_lines"."quantity" > 0 and "app"."position_snapshot_lines"."quantity" < 'Infinity'),
	CONSTRAINT "position_snapshot_lines_cost_range" CHECK ("app"."position_snapshot_lines"."average_cost" >= 0 and "app"."position_snapshot_lines"."average_cost" < 'Infinity'),
	CONSTRAINT "position_snapshot_lines_currency_format" CHECK ("app"."position_snapshot_lines"."currency" ~ '^[A-Z]{3}$')
);
--> statement-breakpoint
ALTER TABLE "app"."position_snapshot_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."position_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"account_id" uuid NOT NULL,
	"as_of" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "position_snapshots_account_id_as_of_key" UNIQUE("account_id","as_of"),
	CONSTRAINT "position_snapshots_id_user_id_key" UNIQUE("id","user_id")
);
--> statement-breakpoint
ALTER TABLE "app"."position_snapshots" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."user_settings" (
	"user_id" uuid PRIMARY KEY DEFAULT auth.uid() NOT NULL,
	"palette" "app"."palette" DEFAULT 'standard' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app"."user_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."watchlist_items" (
	"watchlist_id" uuid NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"instrument_id" uuid NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "watchlist_items_pkey" PRIMARY KEY("watchlist_id","instrument_id")
);
--> statement-breakpoint
ALTER TABLE "app"."watchlist_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "app"."watchlists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "watchlists_user_id_name_key" UNIQUE("user_id","name"),
	CONSTRAINT "watchlists_id_user_id_key" UNIQUE("id","user_id"),
	CONSTRAINT "watchlists_name_length" CHECK (char_length("app"."watchlists"."name") between 1 and 80)
);
--> statement-breakpoint
ALTER TABLE "app"."watchlists" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "market"."instruments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"symbol" text NOT NULL,
	"name" text,
	"currency" text DEFAULT 'USD' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "instruments_symbol_key" UNIQUE("symbol"),
	CONSTRAINT "instruments_symbol_format" CHECK ("market"."instruments"."symbol" ~ '^[A-Z][A-Z0-9.-]{0,9}$'),
	CONSTRAINT "instruments_currency_format" CHECK ("market"."instruments"."currency" ~ '^[A-Z]{3}$')
);
--> statement-breakpoint
ALTER TABLE "market"."instruments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "private"."allowed_emails" (
	"email" text PRIMARY KEY NOT NULL,
	CONSTRAINT "allowed_emails_lowercase" CHECK ("private"."allowed_emails"."email" = lower("private"."allowed_emails"."email"))
);
--> statement-breakpoint
ALTER TABLE "private"."allowed_emails" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ops"."rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_started_at" timestamp with time zone NOT NULL,
	"hits" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ops"."rate_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app"."accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."allocation_targets" ADD CONSTRAINT "allocation_targets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."allocation_targets" ADD CONSTRAINT "allocation_targets_instrument_id_instruments_id_fk" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."manual_prices" ADD CONSTRAINT "manual_prices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."manual_prices" ADD CONSTRAINT "manual_prices_instrument_id_instruments_id_fk" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."position_snapshot_lines" ADD CONSTRAINT "position_snapshot_lines_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."position_snapshot_lines" ADD CONSTRAINT "position_snapshot_lines_instrument_id_instruments_id_fk" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."position_snapshot_lines" ADD CONSTRAINT "position_snapshot_lines_snapshot_fkey" FOREIGN KEY ("snapshot_id","user_id") REFERENCES "app"."position_snapshots"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."position_snapshots" ADD CONSTRAINT "position_snapshots_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."position_snapshots" ADD CONSTRAINT "position_snapshots_account_fkey" FOREIGN KEY ("account_id","user_id") REFERENCES "app"."accounts"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."user_settings" ADD CONSTRAINT "user_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."watchlist_items" ADD CONSTRAINT "watchlist_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."watchlist_items" ADD CONSTRAINT "watchlist_items_instrument_id_instruments_id_fk" FOREIGN KEY ("instrument_id") REFERENCES "market"."instruments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."watchlist_items" ADD CONSTRAINT "watchlist_items_watchlist_fkey" FOREIGN KEY ("watchlist_id","user_id") REFERENCES "app"."watchlists"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."watchlists" ADD CONSTRAINT "watchlists_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rate_limits_window_started_at_idx" ON "ops"."rate_limits" USING btree ("window_started_at");--> statement-breakpoint
CREATE POLICY "owner only" ON "app"."accounts" AS PERMISSIVE FOR ALL TO "authenticated" USING ("app"."accounts"."user_id" = (select auth.uid())) WITH CHECK ("app"."accounts"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "owner only" ON "app"."allocation_targets" AS PERMISSIVE FOR ALL TO "authenticated" USING ("app"."allocation_targets"."user_id" = (select auth.uid())) WITH CHECK ("app"."allocation_targets"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "owner only" ON "app"."manual_prices" AS PERMISSIVE FOR ALL TO "authenticated" USING ("app"."manual_prices"."user_id" = (select auth.uid())) WITH CHECK ("app"."manual_prices"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "owner only" ON "app"."position_snapshot_lines" AS PERMISSIVE FOR ALL TO "authenticated" USING ("app"."position_snapshot_lines"."user_id" = (select auth.uid())) WITH CHECK ("app"."position_snapshot_lines"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "owner only" ON "app"."position_snapshots" AS PERMISSIVE FOR ALL TO "authenticated" USING ("app"."position_snapshots"."user_id" = (select auth.uid())) WITH CHECK ("app"."position_snapshots"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "owner only" ON "app"."user_settings" AS PERMISSIVE FOR ALL TO "authenticated" USING ("app"."user_settings"."user_id" = (select auth.uid())) WITH CHECK ("app"."user_settings"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "owner only" ON "app"."watchlist_items" AS PERMISSIVE FOR ALL TO "authenticated" USING ("app"."watchlist_items"."user_id" = (select auth.uid())) WITH CHECK ("app"."watchlist_items"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "owner only" ON "app"."watchlists" AS PERMISSIVE FOR ALL TO "authenticated" USING ("app"."watchlists"."user_id" = (select auth.uid())) WITH CHECK ("app"."watchlists"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "signed-in users can read" ON "market"."instruments" AS PERMISSIVE FOR SELECT TO "authenticated" USING (true);