CREATE TABLE `material_progress` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`userId` bigint unsigned NOT NULL,
	`materialId` bigint unsigned NOT NULL,
	`page` int NOT NULL DEFAULT 1,
	`totalPages` int NOT NULL DEFAULT 0,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `material_progress_id` PRIMARY KEY(`id`),
	CONSTRAINT `material_progress_user_material_unique` UNIQUE(`userId`,`materialId`)
);
--> statement-breakpoint
ALTER TABLE `material_progress` ADD CONSTRAINT `material_progress_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `material_progress` ADD CONSTRAINT `material_progress_materialId_materials_id_fk` FOREIGN KEY (`materialId`) REFERENCES `materials`(`id`) ON DELETE cascade ON UPDATE no action;