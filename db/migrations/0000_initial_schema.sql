CREATE TABLE `case_submissions` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`caseId` bigint unsigned NOT NULL,
	`userId` bigint unsigned NOT NULL,
	`status` enum('draft','submitted') NOT NULL DEFAULT 'draft',
	`data` json NOT NULL,
	`progress` int NOT NULL DEFAULT 0,
	`submittedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `case_submissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `case_submission_case_user_unique` UNIQUE(`caseId`,`userId`)
);
--> statement-breakpoint
CREATE TABLE `case_templates` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`caseType` enum('title_evaluation','deep_research','ppt_generation','video_animation','meeting_minutes','official_document','onboarding_plan','recruitment_poster','resume_screening','portfolio_website','visual_explainer','custom_skill_expert') NOT NULL,
	`title` varchar(100) NOT NULL,
	`description` text,
	`workbuddyDownloadUrl` varchar(2048) NOT NULL DEFAULT 'https://www.workbuddy.cn/events/invite?inviteCode=8q42va432qe2461',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `case_templates_id` PRIMARY KEY(`id`),
	CONSTRAINT `case_templates_caseType_unique` UNIQUE(`caseType`)
);
--> statement-breakpoint
CREATE TABLE `class_access` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`classId` bigint unsigned NOT NULL,
	`userId` bigint unsigned NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `class_access_id` PRIMARY KEY(`id`),
	CONSTRAINT `class_access_unique` UNIQUE(`classId`,`userId`)
);
--> statement-breakpoint
CREATE TABLE `drive_files` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`classId` bigint unsigned NOT NULL,
	`folderId` bigint unsigned NOT NULL,
	`uploadedBy` bigint unsigned NOT NULL,
	`fileKey` varchar(512) NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`fileSize` bigint unsigned NOT NULL,
	`mimeType` varchar(150),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `drive_files_id` PRIMARY KEY(`id`),
	CONSTRAINT `drive_files_fileKey_unique` UNIQUE(`fileKey`)
);
--> statement-breakpoint
CREATE TABLE `drive_folder_access` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`folderId` bigint unsigned NOT NULL,
	`userId` bigint unsigned NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `drive_folder_access_id` PRIMARY KEY(`id`),
	CONSTRAINT `drive_folder_access_unique` UNIQUE(`folderId`,`userId`)
);
--> statement-breakpoint
CREATE TABLE `drive_folders` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`classId` bigint unsigned NOT NULL,
	`name` varchar(80) NOT NULL,
	`accessMode` enum('all','selected') NOT NULL DEFAULT 'all',
	`createdBy` bigint unsigned NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `drive_folders_id` PRIMARY KEY(`id`),
	CONSTRAINT `drive_folder_class_name_unique` UNIQUE(`classId`,`name`)
);
--> statement-breakpoint
CREATE TABLE `login_attempts` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`username` varchar(32) NOT NULL,
	`ipHash` varchar(64) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `login_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `login_challenges` (
	`id` varchar(64) NOT NULL,
	`answerHash` varchar(64) NOT NULL,
	`salt` varchar(32) NOT NULL,
	`attempts` int NOT NULL DEFAULT 0,
	`expiresAt` timestamp NOT NULL,
	`consumedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `login_challenges_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `materials` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`classId` bigint unsigned NOT NULL,
	`title` varchar(120) NOT NULL,
	`fileKey` varchar(512) NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`fileSize` bigint unsigned NOT NULL,
	`sortOrder` int NOT NULL DEFAULT 0,
	`uploadedBy` bigint unsigned NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `materials_id` PRIMARY KEY(`id`),
	CONSTRAINT `materials_fileKey_unique` UNIQUE(`fileKey`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(64) NOT NULL,
	`userId` bigint unsigned NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `training_cases` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`classId` bigint unsigned NOT NULL,
	`templateId` bigint unsigned,
	`caseType` enum('title_evaluation','deep_research','ppt_generation','video_animation','meeting_minutes','official_document','onboarding_plan','recruitment_poster','resume_screening','portfolio_website','visual_explainer','custom_skill_expert') NOT NULL,
	`title` varchar(100) NOT NULL,
	`description` text,
	`workbuddyDownloadUrl` varchar(2048) NOT NULL DEFAULT 'https://www.workbuddy.cn/events/invite?inviteCode=8q42va432qe2461',
	`sortOrder` int NOT NULL DEFAULT 0,
	`status` enum('active','archived') NOT NULL DEFAULT 'active',
	`createdBy` bigint unsigned NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `training_cases_id` PRIMARY KEY(`id`),
	CONSTRAINT `training_case_class_title_unique` UNIQUE(`classId`,`title`)
);
--> statement-breakpoint
CREATE TABLE `training_classes` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`category` varchar(50) NOT NULL DEFAULT '内部培训',
	`description` text,
	`accessPasswordHash` varchar(255) NOT NULL,
	`status` enum('active','archived') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `training_classes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`username` varchar(32) NOT NULL,
	`phone` varchar(20),
	`name` varchar(50) NOT NULL,
	`passwordHash` varchar(255) NOT NULL,
	`role` enum('user','admin') NOT NULL DEFAULT 'user',
	`status` enum('active','disabled') NOT NULL DEFAULT 'active',
	`lastLoginAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_username_unique` UNIQUE(`username`),
	CONSTRAINT `users_phone_unique` UNIQUE(`phone`)
);
--> statement-breakpoint
ALTER TABLE `case_submissions` ADD CONSTRAINT `case_submissions_caseId_training_cases_id_fk` FOREIGN KEY (`caseId`) REFERENCES `training_cases`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `case_submissions` ADD CONSTRAINT `case_submissions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `class_access` ADD CONSTRAINT `class_access_classId_training_classes_id_fk` FOREIGN KEY (`classId`) REFERENCES `training_classes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `class_access` ADD CONSTRAINT `class_access_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_files` ADD CONSTRAINT `drive_files_classId_training_classes_id_fk` FOREIGN KEY (`classId`) REFERENCES `training_classes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_files` ADD CONSTRAINT `drive_files_folderId_drive_folders_id_fk` FOREIGN KEY (`folderId`) REFERENCES `drive_folders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_files` ADD CONSTRAINT `drive_files_uploadedBy_users_id_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_folder_access` ADD CONSTRAINT `drive_folder_access_folderId_drive_folders_id_fk` FOREIGN KEY (`folderId`) REFERENCES `drive_folders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_folder_access` ADD CONSTRAINT `drive_folder_access_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_folders` ADD CONSTRAINT `drive_folders_classId_training_classes_id_fk` FOREIGN KEY (`classId`) REFERENCES `training_classes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_folders` ADD CONSTRAINT `drive_folders_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `materials` ADD CONSTRAINT `materials_classId_training_classes_id_fk` FOREIGN KEY (`classId`) REFERENCES `training_classes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `materials` ADD CONSTRAINT `materials_uploadedBy_users_id_fk` FOREIGN KEY (`uploadedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `training_cases` ADD CONSTRAINT `training_cases_classId_training_classes_id_fk` FOREIGN KEY (`classId`) REFERENCES `training_classes`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `training_cases` ADD CONSTRAINT `training_cases_templateId_case_templates_id_fk` FOREIGN KEY (`templateId`) REFERENCES `case_templates`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `training_cases` ADD CONSTRAINT `training_cases_createdBy_users_id_fk` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `login_attempt_username_created` ON `login_attempts` (`username`,`createdAt`);--> statement-breakpoint
CREATE INDEX `login_attempt_ip_created` ON `login_attempts` (`ipHash`,`createdAt`);