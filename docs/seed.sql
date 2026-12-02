-- FinPilot: 기본 수입/지출 카테고리 초기 데이터
-- MySQL 8.0 / schema.sql 실행 후 사용
-- UNIQUE(name, type) 제약조건을 이용해 재실행 시 중복을 방지한다.
USE finpilot;

START TRANSACTION;

INSERT INTO categories (name, type) VALUES
    ('급여', 'INCOME'),
    ('용돈', 'INCOME'),
    ('부수입', 'INCOME'),
    ('상여금', 'INCOME'),
    ('이자', 'INCOME'),
    ('기타 수입', 'INCOME'),
    ('식비', 'EXPENSE'),
    ('교통', 'EXPENSE'),
    ('카페', 'EXPENSE'),
    ('쇼핑', 'EXPENSE'),
    ('생활', 'EXPENSE'),
    ('주거', 'EXPENSE'),
    ('통신', 'EXPENSE'),
    ('의료', 'EXPENSE'),
    ('문화', 'EXPENSE'),
    ('여행', 'EXPENSE'),
    ('기타 지출', 'EXPENSE')
ON DUPLICATE KEY UPDATE category_id = category_id;

COMMIT;

-- 초기 데이터 확인
SELECT category_id, name, type
FROM categories
ORDER BY category_id;

SELECT type, COUNT(*) AS category_count
FROM categories
GROUP BY type;
