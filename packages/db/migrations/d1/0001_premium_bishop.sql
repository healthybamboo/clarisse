CREATE TABLE `v_article_related` (
	`id` text PRIMARY KEY NOT NULL,
	`article_id` text NOT NULL,
	`related_outlet_name` text NOT NULL,
	`related_bucket` text NOT NULL,
	`related_one_line` text NOT NULL,
	`related_source_url` text NOT NULL,
	`related_article_id` text,
	FOREIGN KEY (`article_id`) REFERENCES `p_article`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `v_contested_point` (
	`opinion_map_id` text PRIMARY KEY NOT NULL,
	`topic_id` text NOT NULL,
	`question` text NOT NULL,
	`left_ratio` real NOT NULL,
	`neutral_ratio` real NOT NULL,
	`right_ratio` real NOT NULL,
	`analyzed_count` integer NOT NULL,
	FOREIGN KEY (`opinion_map_id`) REFERENCES `p_opinion_map`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `v_opinion_stance` (
	`id` text PRIMARY KEY NOT NULL,
	`opinion_map_id` text NOT NULL,
	`media_outlet_id` text NOT NULL,
	`outlet_name` text NOT NULL,
	`outlet_type` text NOT NULL,
	`position_value` real NOT NULL,
	`bucket` text NOT NULL,
	`one_line` text NOT NULL,
	`source_url` text NOT NULL,
	`article_id` text,
	FOREIGN KEY (`opinion_map_id`) REFERENCES `p_opinion_map`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `v_ranking_entry` (
	`id` text PRIMARY KEY NOT NULL,
	`topic_id` text NOT NULL,
	`rank` integer NOT NULL,
	`title` text NOT NULL,
	`source_name` text,
	FOREIGN KEY (`topic_id`) REFERENCES `p_topic`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `v_topic_card` (
	`topic_id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`category_id` text NOT NULL,
	`category_name` text NOT NULL,
	`category_color_token` text NOT NULL,
	`lead_cause_confidence` integer,
	`lead_future_confidence` integer,
	`is_breaking` integer NOT NULL,
	`published_at` text,
	FOREIGN KEY (`topic_id`) REFERENCES `p_topic`(`id`) ON UPDATE no action ON DELETE no action
);
