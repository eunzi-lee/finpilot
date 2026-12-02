-- FinPilot | MySQL 8.0.46 초기 스키마
-- 실행 계정: root 또는 finpilot 스키마에 CREATE 권한을 가진 관리자.
-- 기존 finpilot 데이터베이스에 테이블이 없는 상태에서 최초 1회 실행.
-- DROP, TRUNCATE, 계정 비밀번호, 샘플 금융 데이터는 포함하지 않음.
-- DDL은 암묵적으로 커밋되므로 오류 발생 시 무작정 재실행하지 말 것.
-- 가입 시 users와 user_settings는 서비스의 동일 트랜잭션에서 생성.
-- budgets의 카테고리는 EXPENSE인지 서비스에서 검증. 카테고리 type 변경도 제한.
-- created_at/updated_at은 JPA Auditing으로 입력; 채팅방 updated_at은 메시지 추가 시 서비스에서 갱신.
-- 원화 금액 상한은 현재 React의 Number.isSafeInteger 정책과 일치 (합계 정밀도는 별도 검토).
-- 카테고리 초기 데이터는 기존 프론트엔드 목록 확인 후 별도 seed SQL로 관리.

USE `finpilot`;

CREATE TABLE `users` (
    `user_id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '자동 증가 기본키',
    `email` VARCHAR(255) NOT NULL COMMENT '로그인 이메일, 중복 불가',
    `password_hash` VARCHAR(255) NOT NULL COMMENT '비밀번호 해시 저장',
    `name` VARCHAR(50) NOT NULL COMMENT '회원 이름',
    `profile_image_url` VARCHAR(500) NULL COMMENT '프로필 이미지 경로',
    `created_at` DATETIME NOT NULL COMMENT 'JPA Auditing으로 관리',
    `updated_at` DATETIME NOT NULL COMMENT 'JPA Auditing으로 관리',
    PRIMARY KEY (`user_id`),
    CONSTRAINT `uq_users_email` UNIQUE (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `categories` (
    `category_id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '자동 증가 기본키',
    `name` VARCHAR(50) NOT NULL COMMENT '수입 및 지출 분류명',
    `type` VARCHAR(10) COLLATE utf8mb4_0900_as_cs NOT NULL COMMENT 'INCOME 또는 EXPENSE',
    PRIMARY KEY (`category_id`),
    CONSTRAINT `uq_categories_name_type` UNIQUE (`name`, `type`),
    CONSTRAINT `chk_categories_type` CHECK (`type` IN ('INCOME', 'EXPENSE'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `transactions` (
    `transaction_id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '자동 증가 기본키',
    `user_id` BIGINT NOT NULL COMMENT 'FK, 거래 등록 회원',
    `category_id` BIGINT NOT NULL COMMENT 'FK, 거래 분류',
    `amount` BIGINT NOT NULL COMMENT '원화 기준 1원 이상',
    `transaction_date` DATE NOT NULL COMMENT '실제 수입 및 지출 날짜',
    `memo` VARCHAR(100) NULL COMMENT '거래 관련 메모',
    `created_at` DATETIME NOT NULL COMMENT 'JPA Auditing으로 관리',
    `updated_at` DATETIME NOT NULL COMMENT 'JPA Auditing으로 관리',
    PRIMARY KEY (`transaction_id`),
    INDEX `idx_transactions_user_date` (`user_id`, `transaction_date`),
    INDEX `idx_transactions_user_category_date` (`user_id`, `category_id`, `transaction_date`),
    CONSTRAINT `chk_transactions_amount` CHECK (`amount` >= 1 AND `amount` <= 9007199254740991),
    CONSTRAINT `fk_transactions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT `fk_transactions_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`category_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `budgets` (
    `budget_id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '자동 증가 기본키',
    `user_id` BIGINT NOT NULL COMMENT 'FK, 예산 설정 회원',
    `category_id` BIGINT NOT NULL COMMENT 'FK, 예산 지출 카테고리',
    `budget_month` DATE NOT NULL COMMENT '해당 월의 1일로 저장',
    `amount` BIGINT NOT NULL COMMENT '월별 설정 예산, 1원 이상',
    `created_at` DATETIME NOT NULL COMMENT 'JPA Auditing으로 관리',
    `updated_at` DATETIME NOT NULL COMMENT 'JPA Auditing으로 관리',
    PRIMARY KEY (`budget_id`),
    CONSTRAINT `uq_budgets_user_month_category` UNIQUE (`user_id`, `budget_month`, `category_id`),
    CONSTRAINT `chk_budgets_amount` CHECK (`amount` >= 1 AND `amount` <= 9007199254740991),
    CONSTRAINT `chk_budgets_month` CHECK (DAYOFMONTH(`budget_month`) = 1),
    CONSTRAINT `fk_budgets_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT `fk_budgets_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`category_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `user_settings` (
    `user_id` BIGINT NOT NULL COMMENT 'PK 및 FK, 회원별 설정',
    `target_savings_rate` INT NOT NULL DEFAULT 20 COMMENT '목표 저축률 0 ~ 100%',
    `budget_warning_enabled` BOOLEAN NOT NULL DEFAULT TRUE COMMENT '예산 주의 알림 여부',
    `budget_exceeded_enabled` BOOLEAN NOT NULL DEFAULT TRUE COMMENT '예산 초과 알림 여부',
    `monthly_report_enabled` BOOLEAN NOT NULL DEFAULT FALSE COMMENT '월간 리포트 알림 여부',
    `created_at` DATETIME NOT NULL COMMENT 'JPA Auditing으로 관리',
    `updated_at` DATETIME NOT NULL COMMENT 'JPA Auditing으로 관리',
    PRIMARY KEY (`user_id`),
    CONSTRAINT `chk_settings_savings_rate` CHECK (`target_savings_rate` BETWEEN 0 AND 100),
    CONSTRAINT `chk_settings_budget_warning` CHECK (`budget_warning_enabled` IN (0, 1)),
    CONSTRAINT `chk_settings_budget_exceeded` CHECK (`budget_exceeded_enabled` IN (0, 1)),
    CONSTRAINT `chk_settings_monthly_report` CHECK (`monthly_report_enabled` IN (0, 1)),
    CONSTRAINT `fk_settings_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ai_chat_sessions` (
    `session_id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '자동 증가 기본키',
    `user_id` BIGINT NOT NULL COMMENT 'FK, 채팅방 소유 회원',
    `title` VARCHAR(100) NOT NULL COMMENT 'AI 대화 제목',
    `created_at` DATETIME NOT NULL COMMENT 'JPA Auditing으로 관리',
    `updated_at` DATETIME NOT NULL COMMENT '최근 채팅 활동 일시 관리',
    PRIMARY KEY (`session_id`),
    INDEX `idx_ai_sessions_user_updated` (`user_id`, `updated_at`),
    CONSTRAINT `fk_ai_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ai_chat_messages` (
    `message_id` BIGINT NOT NULL AUTO_INCREMENT COMMENT '자동 증가 기본키',
    `session_id` BIGINT NOT NULL COMMENT 'FK, 소속 채팅방',
    `role` VARCHAR(10) COLLATE utf8mb4_0900_as_cs NOT NULL COMMENT 'USER 또는 ASSISTANT',
    `content` TEXT NOT NULL COMMENT '사용자 질문 및 AI 답변',
    `analysis_month` DATE NULL COMMENT '금융 분석 대상 월의 1일',
    `created_at` DATETIME NOT NULL COMMENT '메시지 생성 일시',
    PRIMARY KEY (`message_id`),
    INDEX `idx_ai_messages_session_created` (`session_id`, `created_at`, `message_id`),
    CONSTRAINT `chk_ai_messages_role` CHECK (`role` IN ('USER', 'ASSISTANT')),
    CONSTRAINT `chk_ai_messages_month` CHECK (`analysis_month` IS NULL OR DAYOFMONTH(`analysis_month`) = 1),
    CONSTRAINT `fk_ai_messages_session` FOREIGN KEY (`session_id`) REFERENCES `ai_chat_sessions` (`session_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
