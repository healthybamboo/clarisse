PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_v_event_branch` (
	`focal_event_id` text NOT NULL,
	`event_id` text NOT NULL,
	`direction` text NOT NULL,
	`depth` integer NOT NULL,
	`parent_event_id` text NOT NULL,
	`weight` real NOT NULL,
	`sort_order` integer NOT NULL,
	PRIMARY KEY(`focal_event_id`, `event_id`, `direction`),
	FOREIGN KEY (`focal_event_id`) REFERENCES `p_event`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`event_id`) REFERENCES `p_event`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`parent_event_id`) REFERENCES `p_event`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_v_event_branch`("focal_event_id", "event_id", "direction", "depth", "parent_event_id", "weight", "sort_order") SELECT "focal_event_id", "event_id", "direction", "depth", "parent_event_id", "weight", "sort_order" FROM `v_event_branch`;--> statement-breakpoint
DROP TABLE `v_event_branch`;--> statement-breakpoint
ALTER TABLE `__new_v_event_branch` RENAME TO `v_event_branch`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `ix_v_event_branch_focal` ON `v_event_branch` (`focal_event_id`,`direction`,`depth`);