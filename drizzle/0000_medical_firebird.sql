CREATE TABLE `admins` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text DEFAULT 'admin' NOT NULL,
	`institute_id` text,
	`created_at` integer,
	FOREIGN KEY (`institute_id`) REFERENCES `institutes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `admins_email_unique` ON `admins` (`email`);--> statement-breakpoint
CREATE TABLE `custom_field_definitions` (
	`id` text PRIMARY KEY NOT NULL,
	`institute_id` text NOT NULL,
	`label` text NOT NULL,
	`type` text NOT NULL,
	`options` text DEFAULT '[]',
	`required` integer DEFAULT false,
	`order` integer DEFAULT 0,
	`created_at` integer,
	FOREIGN KEY (`institute_id`) REFERENCES `institutes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `institutes` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text,
	`phone` text,
	`website` text,
	`address` text,
	`logo_url` text,
	`sig_url` text,
	`receipt_prefix` text DEFAULT 'REC-2026-',
	`starting_number` integer DEFAULT 824,
	`show_qr_code` integer DEFAULT true,
	`auto_email_receipt` integer DEFAULT true,
	`watermark_on_pdf` integer DEFAULT false,
	`email_reminders` integer DEFAULT true,
	`sms_reminders` integer DEFAULT false,
	`dark_mode_for_admins` integer DEFAULT false,
	`accent_theme` text DEFAULT 'bg-gradient-brand',
	`due_date` text,
	`due_date_label` text DEFAULT 'Fee Due Date',
	`created_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `institutes_email_unique` ON `institutes` (`email`);--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`institute_id` text NOT NULL,
	`student_id` text NOT NULL,
	`type` text DEFAULT 'general' NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`channel` text DEFAULT 'in_app' NOT NULL,
	`is_read` integer DEFAULT false,
	`sent_by` text,
	`created_at` integer,
	FOREIGN KEY (`institute_id`) REFERENCES `institutes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `student_custom_fields` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`definition_id` text NOT NULL,
	`field_value` text DEFAULT '',
	`created_at` integer,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`definition_id`) REFERENCES `custom_field_definitions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `students` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text,
	`parent` text,
	`course` text,
	`semester` text,
	`fee_category` text DEFAULT 'Tuition Fee',
	`fee_period` text DEFAULT 'Yearly',
	`total_fee` integer DEFAULT 0,
	`paid` integer DEFAULT 0,
	`status` text DEFAULT 'pending',
	`institute_id` text,
	`created_at` integer,
	FOREIGN KEY (`institute_id`) REFERENCES `institutes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `students_email_unique` ON `students` (`email`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`student_name` text NOT NULL,
	`course` text,
	`category` text NOT NULL,
	`mode` text NOT NULL,
	`original_amount` integer NOT NULL,
	`discount_percent` integer DEFAULT 0,
	`amount` integer NOT NULL,
	`discount` integer DEFAULT 0,
	`status` text DEFAULT 'Completed' NOT NULL,
	`institute_id` text NOT NULL,
	`created_at` integer,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`institute_id`) REFERENCES `institutes`(`id`) ON UPDATE no action ON DELETE no action
);
