-- 既定の報道媒体(Outlet)の seed。意見マップ生成は AI の返す媒体名を「登録済み Outlet」に照合し、
-- 一致しない立場を捨てる（捏造媒体を防ぐ）ため、媒体マスタが空だと意見マップが常に空になる。
-- 国際・英語ファースト＋日本の主要媒体を投入する。name は packI18n の JSON、type は MediaType 値。
-- すべて PUBLISHED（公開クロージャで参照できるように）。冪等: slug 一意なので INSERT IGNORE。
INSERT IGNORE INTO `outlets` (`id`, `slug`, `name`, `type`, `publish_status`) VALUES
('0ac1e001-0000-4000-8000-000000000001', 'reuters',              '{"en":"Reuters","ja":"ロイター"}',                          'WIRE_SERVICE', 'PUBLISHED'),
('0ac1e002-0000-4000-8000-000000000002', 'associated-press',     '{"en":"Associated Press","ja":"AP通信"}',                   'WIRE_SERVICE', 'PUBLISHED'),
('0ac1e003-0000-4000-8000-000000000003', 'afp',                  '{"en":"Agence France-Presse","ja":"AFP通信"}',              'WIRE_SERVICE', 'PUBLISHED'),
('0ac1e004-0000-4000-8000-000000000004', 'bloomberg',            '{"en":"Bloomberg","ja":"ブルームバーグ"}',                  'WIRE_SERVICE', 'PUBLISHED'),
('0ac1e005-0000-4000-8000-000000000005', 'kyodo-news',           '{"en":"Kyodo News","ja":"共同通信"}',                       'WIRE_SERVICE', 'PUBLISHED'),
('0ac1e006-0000-4000-8000-000000000006', 'jiji-press',           '{"en":"Jiji Press","ja":"時事通信"}',                       'WIRE_SERVICE', 'PUBLISHED'),
('0ac1e007-0000-4000-8000-000000000007', 'new-york-times',       '{"en":"The New York Times","ja":"ニューヨーク・タイムズ"}',  'NEWSPAPER',    'PUBLISHED'),
('0ac1e008-0000-4000-8000-000000000008', 'the-guardian',         '{"en":"The Guardian","ja":"ガーディアン"}',                 'NEWSPAPER',    'PUBLISHED'),
('0ac1e009-0000-4000-8000-000000000009', 'financial-times',      '{"en":"Financial Times","ja":"フィナンシャル・タイムズ"}',  'NEWSPAPER',    'PUBLISHED'),
('0ac1e00a-0000-4000-8000-00000000000a', 'wall-street-journal',  '{"en":"The Wall Street Journal","ja":"ウォール・ストリート・ジャーナル"}', 'NEWSPAPER', 'PUBLISHED'),
('0ac1e00b-0000-4000-8000-00000000000b', 'washington-post',      '{"en":"The Washington Post","ja":"ワシントン・ポスト"}',     'NEWSPAPER',    'PUBLISHED'),
('0ac1e00c-0000-4000-8000-00000000000c', 'nikkei',               '{"en":"Nikkei","ja":"日本経済新聞"}',                       'NEWSPAPER',    'PUBLISHED'),
('0ac1e00d-0000-4000-8000-00000000000d', 'asahi-shimbun',        '{"en":"The Asahi Shimbun","ja":"朝日新聞"}',                'NEWSPAPER',    'PUBLISHED'),
('0ac1e00e-0000-4000-8000-00000000000e', 'yomiuri-shimbun',      '{"en":"The Yomiuri Shimbun","ja":"読売新聞"}',              'NEWSPAPER',    'PUBLISHED'),
('0ac1e00f-0000-4000-8000-00000000000f', 'mainichi-shimbun',     '{"en":"The Mainichi","ja":"毎日新聞"}',                     'NEWSPAPER',    'PUBLISHED'),
('0ac1e010-0000-4000-8000-000000000010', 'bbc',                  '{"en":"BBC","ja":"BBC"}',                                   'ORGANIZATION', 'PUBLISHED'),
('0ac1e011-0000-4000-8000-000000000011', 'cnn',                  '{"en":"CNN","ja":"CNN"}',                                   'ORGANIZATION', 'PUBLISHED'),
('0ac1e012-0000-4000-8000-000000000012', 'al-jazeera',           '{"en":"Al Jazeera","ja":"アルジャジーラ"}',                 'ORGANIZATION', 'PUBLISHED'),
('0ac1e013-0000-4000-8000-000000000013', 'nhk',                  '{"en":"NHK","ja":"NHK"}',                                   'ORGANIZATION', 'PUBLISHED');
