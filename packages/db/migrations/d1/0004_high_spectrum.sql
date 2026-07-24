CREATE TABLE `p_causal_link` (
	`id` text PRIMARY KEY NOT NULL,
	`from_event_id` text NOT NULL,
	`to_event_id` text NOT NULL,
	`weight` real NOT NULL,
	`sort_order` integer NOT NULL,
	`sources` text,
	FOREIGN KEY (`from_event_id`) REFERENCES `p_event`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_event_id`) REFERENCES `p_event`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ix_p_causal_link_from` ON `p_causal_link` (`from_event_id`);--> statement-breakpoint
CREATE INDEX `ix_p_causal_link_to` ON `p_causal_link` (`to_event_id`);--> statement-breakpoint
CREATE TABLE `p_event` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`confidence` integer NOT NULL,
	`epistemic_label` text NOT NULL,
	`sources` text,
	`occurred_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `p_event_slug_unique` ON `p_event` (`slug`);--> statement-breakpoint
CREATE INDEX `ix_p_event_occurred` ON `p_event` (`occurred_at`);--> statement-breakpoint
CREATE TABLE `v_event_branch` (
	`focal_event_id` text NOT NULL,
	`event_id` text NOT NULL,
	`direction` text NOT NULL,
	`depth` integer NOT NULL,
	`parent_event_id` text NOT NULL,
	`weight` real NOT NULL,
	`sort_order` integer NOT NULL,
	FOREIGN KEY (`focal_event_id`) REFERENCES `p_event`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`event_id`) REFERENCES `p_event`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`parent_event_id`) REFERENCES `p_event`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ix_v_event_branch_focal` ON `v_event_branch` (`focal_event_id`,`direction`,`depth`);