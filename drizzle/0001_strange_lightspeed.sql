PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_custom_field_definitions` (
	`id` text PRIMARY KEY NOT NULL,
	`institute_id` text,
	`label` text NOT NULL,
	`type` text NOT NULL,
	`options` text DEFAULT '[]',
	`required` integer DEFAULT false,
	`order` integer DEFAULT 0,
	`created_at` integer,
	FOREIGN KEY (`institute_id`) REFERENCES `institutes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_custom_field_definitions`("id", "institute_id", "label", "type", "options", "required", "order", "created_at") SELECT "id", "institute_id", "label", "type", "options", "required", "order", "created_at" FROM `custom_field_definitions`;--> statement-breakpoint
DROP TABLE `custom_field_definitions`;--> statement-breakpoint
ALTER TABLE `__new_custom_field_definitions` RENAME TO `custom_field_definitions`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
ALTER TABLE `admins` ADD `is_active` integer DEFAULT true;--> statement-breakpoint
ALTER TABLE `institutes` ADD `is_active` integer DEFAULT true;--> statement-breakpoint
ALTER TABLE `institutes` ADD `stream_access` text DEFAULT '[]';