CREATE TABLE `class_announcements` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`classId` bigint unsigned NOT NULL,
	`content` text NOT NULL,
	`createdBy` bigint unsigned,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `class_announcements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `class_announcements` ADD CONSTRAINT `class_announcements_classId_training_classes_id_fk` FOREIGN KEY (`classId`) REFERENCES `training_classes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `class_announcements` ADD CONSTRAINT `class_announcements_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `class_announcements_class_created` ON `class_announcements` (`classId`,`createdAt`);