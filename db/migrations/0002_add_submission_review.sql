ALTER TABLE `case_submissions` MODIFY COLUMN `status` enum('draft','submitted','reviewed','returned') NOT NULL DEFAULT 'draft';--> statement-breakpoint
ALTER TABLE `case_submissions` ADD `reviewComment` text;--> statement-breakpoint
ALTER TABLE `case_submissions` ADD `reviewedAt` timestamp;--> statement-breakpoint
ALTER TABLE `case_submissions` ADD `reviewedBy` bigint unsigned;--> statement-breakpoint
ALTER TABLE `case_submissions` ADD CONSTRAINT `case_submissions_reviewedBy_users_id_fk` FOREIGN KEY (`reviewedBy`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;