CREATE TABLE `articles` (
	`id` varchar(36) NOT NULL,
	`topic_id` varchar(36) NOT NULL,
	`media_outlet_id` varchar(36) NOT NULL,
	`category_id` varchar(36) NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`source_url` varchar(2048) NOT NULL,
	`stance_label` varchar(8) NOT NULL,
	`stance_summary` text NOT NULL,
	`published_at` varchar(32),
	`publish_status` varchar(16) NOT NULL,
	`editor_note` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `articles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` varchar(36) NOT NULL,
	`slug` varchar(191) NOT NULL,
	`name` text NOT NULL,
	`color_token` varchar(64) NOT NULL,
	`publish_status` varchar(16) NOT NULL,
	CONSTRAINT `categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `categories_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `causal_edges` (
	`id` varchar(36) NOT NULL,
	`causal_map_id` varchar(36) NOT NULL,
	`from_node_id` varchar(36) NOT NULL,
	`to_node_id` varchar(36) NOT NULL,
	`weight` double NOT NULL,
	CONSTRAINT `causal_edges_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `causal_maps` (
	`id` varchar(36) NOT NULL,
	`topic_id` varchar(36) NOT NULL,
	`focal_node_id` varchar(36) NOT NULL,
	CONSTRAINT `causal_maps_id` PRIMARY KEY(`id`),
	CONSTRAINT `causal_maps_topic_id_unique` UNIQUE(`topic_id`)
);
--> statement-breakpoint
CREATE TABLE `causal_nodes` (
	`id` varchar(36) NOT NULL,
	`causal_map_id` varchar(36) NOT NULL,
	`position` varchar(16) NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`confidence` int NOT NULL,
	`epistemic_label` varchar(16) NOT NULL,
	`parent_id` varchar(36),
	`sort_order` int NOT NULL,
	CONSTRAINT `causal_nodes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `issues` (
	`id` varchar(36) NOT NULL,
	`slug` varchar(191) NOT NULL,
	`category_id` varchar(36) NOT NULL,
	`title` text NOT NULL,
	`lead` text NOT NULL,
	`publish_status` varchar(16) NOT NULL,
	`published_at` varchar(32),
	`editor_note` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `issues_id` PRIMARY KEY(`id`),
	CONSTRAINT `issues_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `opinion_maps` (
	`id` varchar(36) NOT NULL,
	`topic_id` varchar(36) NOT NULL,
	`region_id` varchar(36) NOT NULL,
	`question` text NOT NULL,
	`left_pole` text NOT NULL,
	`right_pole` text NOT NULL,
	`publish_status` varchar(16) NOT NULL,
	`editor_note` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `opinion_maps_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `outlets` (
	`id` varchar(36) NOT NULL,
	`slug` varchar(191) NOT NULL,
	`name` text NOT NULL,
	`type` varchar(24) NOT NULL,
	`publish_status` varchar(16) NOT NULL,
	CONSTRAINT `outlets_id` PRIMARY KEY(`id`),
	CONSTRAINT `outlets_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `regions` (
	`id` varchar(36) NOT NULL,
	`code` varchar(8) NOT NULL,
	`name` text NOT NULL,
	CONSTRAINT `regions_id` PRIMARY KEY(`id`),
	CONSTRAINT `regions_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `stances` (
	`id` varchar(36) NOT NULL,
	`opinion_map_id` varchar(36) NOT NULL,
	`media_outlet_id` varchar(36) NOT NULL,
	`position_value` double NOT NULL,
	`bucket` varchar(8) NOT NULL,
	`one_line` text NOT NULL,
	`article_id` varchar(36),
	`source_url` varchar(2048) NOT NULL,
	CONSTRAINT `stances_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `articles` ADD CONSTRAINT `articles_topic_id_issues_id_fk` FOREIGN KEY (`topic_id`) REFERENCES `issues`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `articles` ADD CONSTRAINT `articles_media_outlet_id_outlets_id_fk` FOREIGN KEY (`media_outlet_id`) REFERENCES `outlets`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `articles` ADD CONSTRAINT `articles_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `causal_edges` ADD CONSTRAINT `causal_edges_causal_map_id_causal_maps_id_fk` FOREIGN KEY (`causal_map_id`) REFERENCES `causal_maps`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `causal_edges` ADD CONSTRAINT `causal_edges_from_node_id_causal_nodes_id_fk` FOREIGN KEY (`from_node_id`) REFERENCES `causal_nodes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `causal_edges` ADD CONSTRAINT `causal_edges_to_node_id_causal_nodes_id_fk` FOREIGN KEY (`to_node_id`) REFERENCES `causal_nodes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `causal_maps` ADD CONSTRAINT `causal_maps_topic_id_issues_id_fk` FOREIGN KEY (`topic_id`) REFERENCES `issues`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `causal_nodes` ADD CONSTRAINT `causal_nodes_causal_map_id_causal_maps_id_fk` FOREIGN KEY (`causal_map_id`) REFERENCES `causal_maps`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `causal_nodes` ADD CONSTRAINT `causal_nodes_parent_id_causal_nodes_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `causal_nodes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `issues` ADD CONSTRAINT `issues_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `opinion_maps` ADD CONSTRAINT `opinion_maps_topic_id_issues_id_fk` FOREIGN KEY (`topic_id`) REFERENCES `issues`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `opinion_maps` ADD CONSTRAINT `opinion_maps_region_id_regions_id_fk` FOREIGN KEY (`region_id`) REFERENCES `regions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stances` ADD CONSTRAINT `stances_opinion_map_id_opinion_maps_id_fk` FOREIGN KEY (`opinion_map_id`) REFERENCES `opinion_maps`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stances` ADD CONSTRAINT `stances_media_outlet_id_outlets_id_fk` FOREIGN KEY (`media_outlet_id`) REFERENCES `outlets`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `stances` ADD CONSTRAINT `stances_article_id_articles_id_fk` FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `ix_articles_topic` ON `articles` (`topic_id`);--> statement-breakpoint
CREATE INDEX `ix_causal_edges_map` ON `causal_edges` (`causal_map_id`);--> statement-breakpoint
CREATE INDEX `ix_causal_nodes_map` ON `causal_nodes` (`causal_map_id`);--> statement-breakpoint
CREATE INDEX `ix_issues_category` ON `issues` (`category_id`);--> statement-breakpoint
CREATE INDEX `ix_opinion_maps_topic` ON `opinion_maps` (`topic_id`);--> statement-breakpoint
CREATE INDEX `ix_stances_opinion_map` ON `stances` (`opinion_map_id`);