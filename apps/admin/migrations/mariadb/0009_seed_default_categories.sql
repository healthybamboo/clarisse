-- 既定カテゴリの seed。国際・英語ファーストのニュースを想定した理想的な一覧を投入する。
-- name は i18n を packI18n した JSON 文字列（{"en":…,"ja":…}）、color_token は theme.css の
-- --cat-* 変数名（`--` 込み）。すべて PUBLISHED（公開クロージャで参照できるように）。
-- 冪等: slug は一意制約があるので、既に同じ slug がある行は INSERT IGNORE でスキップする。
INSERT IGNORE INTO `categories` (`id`, `slug`, `name`, `color_token`, `publish_status`) VALUES
('0cade001-0000-4000-8000-000000000001', 'breaking',   '{"en":"Breaking","ja":"速報"}',            '--cat-breaking', 'PUBLISHED'),
('0cade002-0000-4000-8000-000000000002', 'world',      '{"en":"World","ja":"国際"}',               '--cat-world',    'PUBLISHED'),
('0cade003-0000-4000-8000-000000000003', 'politics',   '{"en":"Politics","ja":"政治"}',            '--cat-politics', 'PUBLISHED'),
('0cade004-0000-4000-8000-000000000004', 'economy',    '{"en":"Economy","ja":"経済"}',             '--cat-econ',     'PUBLISHED'),
('0cade005-0000-4000-8000-000000000005', 'business',   '{"en":"Business","ja":"ビジネス"}',        '--cat-business', 'PUBLISHED'),
('0cade006-0000-4000-8000-000000000006', 'technology', '{"en":"Technology","ja":"テクノロジー"}',  '--cat-it',       'PUBLISHED'),
('0cade007-0000-4000-8000-000000000007', 'science',    '{"en":"Science","ja":"科学"}',             '--cat-science',  'PUBLISHED'),
('0cade008-0000-4000-8000-000000000008', 'health',     '{"en":"Health","ja":"健康"}',              '--cat-health',   'PUBLISHED'),
('0cade009-0000-4000-8000-000000000009', 'climate',    '{"en":"Climate & Environment","ja":"気候・環境"}', '--cat-climate', 'PUBLISHED'),
('0cade00a-0000-4000-8000-00000000000a', 'culture',    '{"en":"Culture","ja":"文化"}',             '--cat-culture',  'PUBLISHED'),
('0cade00b-0000-4000-8000-00000000000b', 'sports',     '{"en":"Sports","ja":"スポーツ"}',          '--cat-sports',   'PUBLISHED');
