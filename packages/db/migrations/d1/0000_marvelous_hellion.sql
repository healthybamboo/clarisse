CREATE TABLE `p_article` (
	`id` text PRIMARY KEY NOT NULL,
	`topic_id` text NOT NULL,
	`media_outlet_id` text NOT NULL,
	`category_id` text NOT NULL,
	`title` text NOT NULL,
	`body_html` text NOT NULL,
	`source_url` text NOT NULL,
	`stance_label` text NOT NULL,
	`stance_summary` text NOT NULL,
	`published_at` text,
	FOREIGN KEY (`topic_id`) REFERENCES `p_topic`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`media_outlet_id`) REFERENCES `p_media_outlet`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`) REFERENCES `p_category`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ix_p_article_topic` ON `p_article` (`topic_id`);--> statement-breakpoint
CREATE TABLE `p_category` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`color_token` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `p_category_slug_unique` ON `p_category` (`slug`);--> statement-breakpoint
CREATE TABLE `p_causal_edge` (
	`id` text PRIMARY KEY NOT NULL,
	`causal_map_id` text NOT NULL,
	`from_node_id` text NOT NULL,
	`to_node_id` text NOT NULL,
	`weight` real NOT NULL,
	FOREIGN KEY (`causal_map_id`) REFERENCES `p_causal_map`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`from_node_id`) REFERENCES `p_causal_node`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_node_id`) REFERENCES `p_causal_node`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ix_p_causal_edge_map` ON `p_causal_edge` (`causal_map_id`);--> statement-breakpoint
CREATE TABLE `p_causal_map` (
	`id` text PRIMARY KEY NOT NULL,
	`topic_id` text NOT NULL,
	`focal_node_id` text NOT NULL,
	FOREIGN KEY (`topic_id`) REFERENCES `p_topic`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `p_causal_map_topic_id_unique` ON `p_causal_map` (`topic_id`);--> statement-breakpoint
CREATE TABLE `p_causal_node` (
	`id` text PRIMARY KEY NOT NULL,
	`causal_map_id` text NOT NULL,
	`position` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`confidence` integer NOT NULL,
	`epistemic_label` text NOT NULL,
	`parent_id` text,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`causal_map_id`) REFERENCES `p_causal_map`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`parent_id`) REFERENCES `p_causal_node`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ix_p_causal_node_map` ON `p_causal_node` (`causal_map_id`);--> statement-breakpoint
CREATE TABLE `p_media_outlet` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `p_media_outlet_slug_unique` ON `p_media_outlet` (`slug`);--> statement-breakpoint
CREATE TABLE `p_opinion_map` (
	`id` text PRIMARY KEY NOT NULL,
	`topic_id` text NOT NULL,
	`region_id` text NOT NULL,
	`question` text NOT NULL,
	`left_pole` text NOT NULL,
	`right_pole` text NOT NULL,
	FOREIGN KEY (`topic_id`) REFERENCES `p_topic`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ix_p_opinion_map_topic` ON `p_opinion_map` (`topic_id`);--> statement-breakpoint
CREATE TABLE `p_stance` (
	`id` text PRIMARY KEY NOT NULL,
	`opinion_map_id` text NOT NULL,
	`media_outlet_id` text NOT NULL,
	`position_value` real NOT NULL,
	`bucket` text NOT NULL,
	`one_line` text NOT NULL,
	`article_id` text,
	`source_url` text NOT NULL,
	FOREIGN KEY (`opinion_map_id`) REFERENCES `p_opinion_map`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`media_outlet_id`) REFERENCES `p_media_outlet`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ix_p_stance_opinion_map` ON `p_stance` (`opinion_map_id`);--> statement-breakpoint
CREATE TABLE `p_topic` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`category_id` text NOT NULL,
	`title` text NOT NULL,
	`lead` text NOT NULL,
	`published_at` text,
	FOREIGN KEY (`category_id`) REFERENCES `p_category`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `p_topic_slug_unique` ON `p_topic` (`slug`);--> statement-breakpoint
CREATE INDEX `ix_p_topic_category` ON `p_topic` (`category_id`);