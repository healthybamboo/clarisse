# Clarisse — データモデル設計

`design/` のモックと `REQUIREMENTS.md` から起こした Clarisse のデータモデル。
Clarisse のプロダクトの核は **（因果マップ）×（意見マップ）** をニュースに重ねること。
「注目の」ニュースについて、*なぜ起きたか*（原因）と*この先どうなるか*（未来）を
重み付きの因果グラフで示し、任意のノードについて *各媒体がどう報じているか* を
スタンス軸の上に配置する。

**コンテンツはバッチ処理で生成し、配信は Cloudflare D1 に置く。** このため本設計は
「重い生成を担うバッチ側」と「読み取り特化のエッジ配信側（D1）」の**二層**を前提に、
その境界（何を D1 に載せ / 何を載せないか、どう publish するか）を明示する（→ §1）。

---

## 0. 主要な設計判断（前提）

ここが屋台骨になる選択。各項目は上書き可能なものとして明示している（→ **§9 未解決の論点**）。

1. **二層ストア構成：バッチ DB（システム・オブ・レコード）↔ Cloudflare D1（配信）。**
   - **バッチ DB**（ローカル / 任意のサーバー、推奨 PostgreSQL）＝ 取り込み・LLM 抽出・
     人手レビュー・下書き・provenance を持つ「真実の源」。書き込みが重く、リッチな型
     （`jsonb` 等）を使う。
   - **Cloudflare D1**（SQLite / エッジ）＝ *公開済み*コンテンツだけを載せた読み取り特化の
     投影。バッチ側が publish（一方向）で流し込み、アプリはここだけを読む。**D1 は
     再生成可能なキャッシュ**として扱い、原則ここでデータは生まれない（唯一の例外は
     §1.4 のエンゲージメント）。詳細は §1。

2. **多言語は翻訳テーブルではなく多言語テキストで。** ユーザー向け文字列はすべて小さな
   マップ `{"en": "...", "ja": "..."}` とし、本書では擬似型 **`i18n`** と書く。バッチ DB
   では `jsonb`、D1 では `TEXT`(JSON) として持ち、`json_extract(col,'$.en')` で解決する。
   理由：EN ファースト＋日本語のみ（個人開発）で、`*_translations` テーブルより
   コンパクト。陣営・軸の*概念*は言語非依存で、そのラベルだけが `i18n`（REQUIREMENTS §3）。

3. **因果マップは親ポインタのツリーではなく DAG（エッジテーブル）。** モックはツリー
   描画だが、因果は本来グラフ ── ある要因は複数の親を持ち、複数の結果に波及しうる。
   ノード＋有向エッジで表せばこれを正直にモデル化でき、描画時はスパニング木を選んで
   ツリー表示できる。**ノードの confidence**（この要因は本当か？）と**エッジの
   weight**（このリンクはどれだけ強いか？）は*別の量*で、モックは両方を見せている
   （ノード `78%`、枝の太さ `--w`）。

4. **媒体ロスターと意見フレーミングは国別スコープ、因果の骨格はグローバル。**
   REQUIREMENTS §3 の通り、媒体の集合は*配信国ごと*に設定可能で、その仕組みは汎用で
   なければならない。したがって `issues`・`causal_nodes`・`causal_edges` はグローバル、
   `opinion_maps`・`opinion_camps`・`framings`・キュレーション・広告は **region**
   （`US`・`JP`・`INTL` …）でスコープする。D1 は世界中にレプリカされる単一 DB で、
   region はクエリ時のフィルタで切り替える（国ごとに DB を分けない）。

5. **コンテンツは取り込み＋抽出パイプライン＋人手レビューで生成する。** 因果の
   自動抽出はこのアプリ最大の難所であり（メモ `clarisse-competitive-landscape` 参照）、
   確率や陣営はどこかから*導出*されて監査可能である必要がある。そこで**バッチ DB 側**に
   **provenance レイヤー**（`source_documents`・`extraction_runs`）を持ち、生成された行は
   すべて `review_status` ＋ `extraction_run_id` を持つ。これらは D1 には**載せない**。

6. **フェーズ1は匿名（認証なし）。** REQUIREMENTS の通りアカウント・パーソナライズは
   後回し。`users` レイヤー（§8）はスケッチのみで、フェーズ1の出荷には不要。

---

## 1. 二層アーキテクチャ（バッチ DB ↔ Cloudflare D1）

### 1.1 役割分担

```
   ┌─────────────────────────── バッチ側（真実の源）────────────────────────┐
   │  取り込み        抽出/生成            レビュー           公開             │
   │  RSS/クロール →  LLM で因果・意見  →  人手で承認/修正  →  publish（一方向）│
   │  source_documents  extraction_runs     review_status                     │
   │  ＝ PostgreSQL（or ローカル）。下書き・履歴・生データを全部持つ           │
   └───────────────────────────────────────────────┬──────────────────────┘
                                                    │  差分 upsert（承認済のみ）
                                                    ▼
   ┌────────────────────── 配信側（Cloudflare D1 / SQLite・エッジ）──────────┐
   │  公開済みの投影だけ：issues / nodes / edges / opinion_* / framings /       │
   │  articles / curated_list_items / ads ＋ 参照マスタ（slim）                 │
   │  ＋ engagement（views/comments ＝ ここで生まれる唯一のデータ）             │
   │  Worker がここだけを読んでレンダリング                                     │
   └────────────────────────────────────────────────────────────────────────┘
```

### 1.2 publish（バッチ → D1）の流れ

- **一方向**。D1 へ書くのは publish ジョブだけ。アプリ（Worker）は D1 を読むのみ。
- 出力対象は `status = published` かつ `review_status ∈ {approved, edited}` の行に限る。
  下書き・レビュー中・却下・raw ソースは D1 に出さない。
- **冪等な upsert**。安定 ID（UUID を `TEXT` で保持）で突き合わせ、`updated_at` /
  コンテンツハッシュで**変更行だけ**を送る（D1 の書き込み量課金に配慮）。削除は
  tombstone か、issue 単位の全差し替えで扱う。
- **D1 は再生成可能**。バッチ DB から丸ごと再構築できる状態を保つ（唯一 engagement
  だけは D1 起点なので上書きしない → §1.4）。
- 手段：`wrangler d1 execute`／バッチで SQL を生成、または D1 HTTP API。issue 単位の
  トランザクションでまとめて流す。

### 1.3 何を D1 に載せ、何を載せないか（配置表）

| エンティティ | 置き場所（真実の源） | D1（配信）|
|---|---|---|
| `regions` / `categories` | バッチ（マスタ編集） | ✅ slim |
| `outlets` | バッチ（マスタ編集） | ✅ 表示用フィールドのみ |
| `region_outlets` | バッチ | △ 必要時のみ（framing 経由で足りるなら省略可）|
| `stance_polarities` / `node_kinds` | バッチ（語彙） | ⛔ 色/ラベルを非正規化して省略 |
| `assets` | バッチ（メタ）| ⛔ 実体は R2/CDN、D1 には URL 文字列のみ |
| `issues` | バッチ（下書き含む） | ✅ published のみ |
| `causal_nodes` / `causal_edges` | バッチ | ✅ published |
| `opinion_maps` / `opinion_camps` / `framings` | バッチ | ✅ published（レビュー済）|
| `articles` | バッチ | ✅ 本文＝要約/引用抜粋のみ |
| `curated_list_items` / `ads` | バッチ（生成・管理）| ✅ |
| `source_documents` | バッチのみ | ⛔ 生データは絶対に出さない |
| `extraction_runs`・`review_status`・下書き | バッチのみ | ⛔ |
| `engagement`（views/comments） | **D1 起点** | ✅ publish で上書きしない別テーブル |
| `users` 系（フェーズ2） | 別途 | 別ストア検討（§8）|

> D1 に出す行からは provenance 系カラム（`review_status`・`extraction_run_id`）を落とし、
> 語彙テーブル（polarity 色、node_kind ラベル）は**非正規化して埋め込む**（エッジで
> join を減らす）。§7 のスキーマ抜粋を参照。

### 1.4 例外：エンゲージメント（D1 起点で逆流する）

`view_count`・`comment_count`・「Most read now」ランキングは*配信時に生まれる*データで、
一方向 publish の例外になる。

- Worker が閲覧/コメントを **`engagement` テーブル**（または Durable Objects /
  Analytics Engine）に書く。publish ジョブはこのテーブルを**触らない**。
- 「Most read」等の順位は、Worker の cron が `engagement` から算出して D1 内の
  ランキング枠（`curated_list_items` の `most_read` / 別テーブル）へ書くか、読み取り時に
  order by で解決する。
- 必要なら engagement を定期的にバッチ DB へ吸い上げ、次サイクルの編集判断に使う。

### 1.5 D1（SQLite / エッジ）の制約と対応

- 型：`INTEGER` / `TEXT` / `REAL` / `BLOB` のみ。→ id=`TEXT`(UUID)、bool=`INTEGER`(0/1)、
  時刻=`TEXT`(ISO8601)、`i18n`=`TEXT`(JSON)、`jsonb` 相当は `TEXT`＋`json_extract`。
- サイズ・課金：D1 は読み取り最適。**公開済みの投影だけ**を載せ、生データ・履歴は
  持ち込まない。書き込みは publish 時のみ＝低頻度に保つ。画像 BLOB は D1 に入れず R2。
- 検索（list / 検索ページ）：必要なら publish 時に **FTS5** 仮想テーブルを D1 に構築、
  もしくは検索はバッチ側/外部に寄せる（§9）。

---

## 2. ドメイン地図（レイヤー）

以下 §3〜§8 の列定義は**バッチ DB 側の正準モデル**。D1 はこの部分集合＋非正規化（§7）。

```
 Reference        Content（グローバル）    Opinion（国別スコープ）     Reader / Surface
 ─────────        ────────────────        ───────────────────────     ────────────────
 regions          issues ────────┐        opinion_maps ──┐            articles
 categories         │            │          │            │            curated_list_items
 outlets            ├─ causal_nodes         ├─ opinion_camps           ads
 region_outlets     └─ causal_edges         └─ framings ───────────────┘
 stance_polarities
 node_kinds        Provenance（バッチのみ）:  source_documents · extraction_runs
 assets            後回し:                   users · saved_issues · muted_outlets · user_prefs
```

---

## 3. 参照 / カタログ系テーブル

### `regions` — 配信ターゲット（国別ロスターの起点）
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| code | text unique | `US`・`JP`・`INTL`・`GB` … |
| name | i18n | |
| default_locale | text | `en`・`ja` |
| is_default | bool | 1つだけ true（ターゲット層に沿い JP ではなく INTL/EN） |

### `outlets` — 媒体（ソース）
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| slug | text unique | `everyday-living`・`market-wire` |
| name | i18n | くらし新報 / "Everyday Living" |
| outlet_type | text | `national_daily`,`wire_service`,`think_tank`,`government`,`business_media`,`industry_media`,`local_media`,`nonprofit`,`trade_body`,`opinion`,`analysis_media` |
| type_label | i18n | 種別の表示形（"National daily"） |
| homepage_url | text | |
| domain | text | `everyday-living.example`（記事の `src-id` に表示） |
| logo_asset_id | uuid fk→assets | `src-*.jpg` |
| description | i18n | 任意 |

### `region_outlets` — どの outlet がどの region のカタログに入るか（多対多）
| カラム | 型 | 備考 |
|---|---|---|
| region_id | uuid fk→regions | |
| outlet_id | uuid fk→outlets | |
| is_active | bool | 削除せずにオン/オフ |
| — | | **pk (region_id, outlet_id)** |

> この多対多が REQUIREMENTS §3 の具体的な実装：JP と海外のロスターはほぼ重ならない。
> 意見パネル / スペクトラム / 「各媒体がどう報じているか」はすべて、アクティブな region
> のカタログ越しに outlet を読む。

### `categories` — セクション
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| slug | text unique | `business`,`world`,`tech`,`politics`,`life`,`climate`,`breaking` |
| name | i18n | |
| color_token | text | theme.css の `--cat-econ` などに対応 |
| sort_order | int | ナビ順 |

### `stance_polarities` — 陣営の色/並びを決めるグローバル語彙（バッチのみ）
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| code | text unique | `critical`,`cautious`,`neutral`,`positive` |
| color | text | `#B14A3C`,`#B26A30`,`#697670`,`#2A8893` |
| axis_order | int | スタンス軸の左→右の並び |

> 陣営の*名前*は記事ごとに変わる（Fix / Household-first / Cautious / Optimist …）が、
> どの陣営もこの少数の polarity のどれかに解決し、それが色と軸の左右を確定させる。
> D1 へは色/並びを `opinion_camps` に非正規化して持たせ、この表自体は載せない。

### `node_kinds` — 因果ノードのバッジ語彙（バッチのみ）
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| code | text unique | `fact`,`context`,`forecast`,`disputed` |
| label | i18n | "Fact","Context","Forecast","Disputed" |
| applies_to | text | `cause`,`future`,`both` |

### `assets` — 画像 / メディア（メタはバッチ、実体は R2/CDN）
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| kind | text | `hero`,`node_thumb`,`outlet_logo`,`article_lede`,`ad` |
| storage_path | text | R2 のキー／CDN URL |
| alt | i18n | |
| license | text | 「Stock image (free license)」キャプションの出所 |
| attribution | text | |

> D1 には `assets` 行は持たず、参照側（issue/node/article/outlet/ad）に URL 文字列を
> 非正規化して埋める。

---

## 4. コンテンツ層（グローバル — 因果マップ）

### `issues` — 「注目の」ニュース。1つの因果マップの根
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| slug | text unique | |
| category_id | uuid fk→categories | |
| title | i18n | "Yen breaks 160 to the dollar" |
| summary | i18n | 根ノードの `data-desc` の要約文 |
| hero_asset_id | uuid fk→assets | |
| status | text | `draft`,`published`,`archived`（publish 対象は published）|
| is_breaking | bool | Today の速報バナー |
| published_at | timestamptz | |
| updated_at | timestamptz | 差分 publish の判定にも使う |

> issue はちょうど1つの因果マップを持つ。**フォーカスノード**（role=`focus`）が見出し
> ノードで、原因はその上、未来は下にぶら下がる。engagement（閲覧/コメント数）は
> D1 の別テーブル（§1.4）で扱い、本テーブルには持たせない。

### `causal_nodes` — 因果グラフのノード
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| issue_id | uuid fk→issues | |
| role | text | `cause`,`focus`,`future`（issue ごとに `focus` は1つだけ） |
| kind_id | uuid fk→node_kinds | Fact/Context/Forecast/Disputed |
| title | i18n | "A wide U.S.–Japan rate gap" |
| description | i18n | `.desc` の一文 |
| confidence | smallint | 0–100。ノードの `%`（「この要因は本当か / ありうるか」） |
| is_contested | bool | 破線 /「Disputed」表示 |
| thumb_asset_id | uuid fk→assets | |
| sort_order | int | 枝内での兄弟順 |
| review_status | text | §6（D1 には出さない） |
| extraction_run_id | uuid fk→extraction_runs | provenance（D1 には出さない）|

### `causal_edges` — 有向の因果リンク（重み付き DAG）
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| issue_id | uuid fk→issues | クエリ局所性のため非正規化 |
| from_node_id | uuid fk→causal_nodes | 原因側 |
| to_node_id | uuid fk→causal_nodes | 結果側 |
| weight | numeric(4,2) | 因果の強さ → 枝の太さ（`--w`） |
| is_disputed | bool | 破線の枝 |
| — | | **unique (from_node_id, to_node_id)** |

> 規約：エッジは常に **原因 → 結果** に向く。issue ごとに1回のクエリで全ノード＋全エッジを
> 取得し、レイアウトはクライアントが行う。

---

## 5. 意見層（国別スコープ — 各ノードを媒体がどう報じるか）

各**ノード**が自分の意見マップを持てる（ノードを選ぶと右パネルが再描画される）。
issue レベルの意見ページは、単にフォーカスノードのマップ。意見が国別スコープなのは、
媒体ロスターが国別だから。

### `opinion_maps` — (node, region) ごとの1本のスタンス軸
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| node_id | uuid fk→causal_nodes | |
| region_id | uuid fk→regions | |
| axis_title | i18n | "How to judge the weak yen" |
| axis_left_label | i18n | "Damaging · fix it" |
| axis_right_label | i18n | "Tolerable · has upsides" |
| summary | i18n | 📝 の要約段落 |
| review_status | text | §6（D1 には出さない） |
| extraction_run_id | uuid fk→extraction_runs | provenance（D1 には出さない）|
| — | | **unique (node_id, region_id)** |

### `opinion_camps` — 1つの意見マップの凡例/内訳
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| opinion_map_id | uuid fk→opinion_maps | |
| code | text | マップ内で安定：`fix`,`accept`,`neutral` … |
| label | i18n | "Fix camp","Accept camp","Household-first" |
| polarity_id | uuid fk→stance_polarities | → 色 + 軸の左右（D1 では色を非正規化） |
| outlet_count | smallint | 「Fix 9 / Neutral 7 / Accept 8」 |
| sort_order | int | |

### `framings` — 1媒体の1ノードに対する見方（ソースカード）
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| opinion_map_id | uuid fk→opinion_maps | |
| outlet_id | uuid fk→outlets | region のカタログに含まれること |
| camp_id | uuid fk→opinion_camps | |
| headline | i18n | "Households near the limit as the yen slides" |
| quote | i18n | 引用文 |
| badge_label | i18n | "Concern","Upbeat","Neutral","Caution" |
| axis_position | smallint | 0–100。トラック上のドット位置（`pos`） |
| article_id | uuid fk→articles | 内部リーダービュー（あれば） |
| external_url | text | 元ソース（フェーズ1の暫定：Web 検索） |
| review_status | text | （D1 には出さない） |
| extraction_run_id | uuid fk→extraction_runs | （D1 には出さない） |

---

## 6. リーダー & サーフェス層

### `articles` — 媒体報道の内部リーダービュー
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| issue_id | uuid fk→issues | nullable |
| node_id | uuid fk→causal_nodes | nullable — どの論点を扱うか |
| outlet_id | uuid fk→outlets | |
| framing_id | uuid fk→framings | nullable の逆リンク |
| category_id | uuid fk→categories | |
| title | i18n | |
| body | i18n | 引用/要約の抜粋（jsonb リッチブロック）※生ソースは載せない |
| author | i18n | "Everyday Living Staff" |
| lede_asset_id | uuid fk→assets | |
| lede_caption | i18n | ライセンス注記 |
| stance_note | i18n | 「Clarisse's read on the stance」🧭 |
| camp_id | uuid fk→opinion_camps | nullable |
| badge_label | i18n | |
| original_url | text | 「Open the original ↗」 |
| is_external | bool | フェーズ1のソースは外部 |
| published_at | timestamptz | |
| read_minutes | smallint | 「4 min read」 |

> サイドバーの「Other stances on this issue」は*導出*：同じ issue で陣営の異なる他の
> `framings`。専用テーブルは不要。コメント数は D1 の `engagement`（§1.4）から取る。

### `curated_list_items` — Today の編集枠（国別スコープ）
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| region_id | uuid fk→regions | |
| list_key | text | `lead`,`most_read`,`worth_tracing`,`opinion_splits`,`category_column`,`breaking` |
| issue_id | uuid fk→issues | （記事のみの枠なら article_id） |
| rank | int | 枠内の順序 |
| pinned | bool | 指標駆動 vs 編集固定 |

> 1つの汎用テーブルで Today の全サーフェスをカバー：リード、Most read、Stories worth
> tracing、Where opinion splits ティッカー、速報バナー、カテゴリ列。`most_read` は
> engagement 由来なので Worker cron が更新（§1.4）、キュレーション枠はバッチ側で pin。

### `ads` — 広告枠（国別スコープ、軽量）
| カラム | 型 | 備考 |
|---|---|---|
| id | uuid pk | |
| region_id | uuid fk→regions | |
| advertiser | text | "Meridian Capital" |
| headline | i18n | |
| cta_label | i18n | |
| placement | text | `rail`,`board`,`in_article`,`rect` |
| image_asset_id | uuid fk→assets | nullable |
| target_url | text | |
| is_active | bool | |

---

## 7. D1 サービング・スキーマ（SQLite DDL 抜粋）

§3〜§6 の正準モデルを、エッジ読み取り用に非正規化した**公開投影**。provenance 系は落とし、
語彙（色・ラベル）は埋め込み、画像は URL 文字列にする。

```sql
-- 規約: id=TEXT(UUID) / bool=INTEGER(0|1) / 時刻=TEXT(ISO8601) / i18n=TEXT(JSON, json_extract で解決)

CREATE TABLE regions (
  code TEXT PRIMARY KEY, name TEXT NOT NULL, default_locale TEXT NOT NULL
);
CREATE TABLE categories (
  id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  color_token TEXT, sort_order INTEGER
);
CREATE TABLE outlets (
  id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  type_label TEXT, domain TEXT, logo_url TEXT      -- 画像は R2/CDN
);

CREATE TABLE issues (
  id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  title TEXT NOT NULL, summary TEXT, hero_url TEXT,
  is_breaking INTEGER DEFAULT 0, published_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX idx_issues_cat ON issues(category_id, published_at DESC);

CREATE TABLE causal_nodes (
  id TEXT PRIMARY KEY, issue_id TEXT NOT NULL REFERENCES issues(id),
  role TEXT NOT NULL,                    -- cause|focus|future
  kind_code TEXT, kind_label TEXT,       -- node_kinds から非正規化
  title TEXT NOT NULL, description TEXT,
  confidence INTEGER, is_contested INTEGER DEFAULT 0, thumb_url TEXT, sort_order INTEGER
);
CREATE INDEX idx_nodes_issue ON causal_nodes(issue_id);

CREATE TABLE causal_edges (
  id TEXT PRIMARY KEY, issue_id TEXT NOT NULL REFERENCES issues(id),
  from_node_id TEXT NOT NULL, to_node_id TEXT NOT NULL,
  weight REAL, is_disputed INTEGER DEFAULT 0
);
CREATE INDEX idx_edges_issue ON causal_edges(issue_id);

CREATE TABLE opinion_maps (
  id TEXT PRIMARY KEY,
  node_id TEXT NOT NULL REFERENCES causal_nodes(id),
  region_code TEXT NOT NULL REFERENCES regions(code),
  axis_title TEXT, axis_left_label TEXT, axis_right_label TEXT, summary TEXT,
  UNIQUE(node_id, region_code)
);
CREATE INDEX idx_opmap ON opinion_maps(node_id, region_code);

CREATE TABLE opinion_camps (
  id TEXT PRIMARY KEY, opinion_map_id TEXT NOT NULL REFERENCES opinion_maps(id),
  code TEXT, label TEXT,
  color TEXT, axis_side INTEGER,         -- stance_polarities から非正規化
  outlet_count INTEGER, sort_order INTEGER
);
CREATE INDEX idx_camps_map ON opinion_camps(opinion_map_id);

CREATE TABLE framings (
  id TEXT PRIMARY KEY, opinion_map_id TEXT NOT NULL REFERENCES opinion_maps(id),
  outlet_id TEXT NOT NULL REFERENCES outlets(id),
  camp_id TEXT REFERENCES opinion_camps(id),
  camp_color TEXT,                       -- 描画即用に非正規化
  headline TEXT, quote TEXT, badge_label TEXT, axis_position INTEGER,
  article_id TEXT, external_url TEXT
);
CREATE INDEX idx_framings_map ON framings(opinion_map_id);

CREATE TABLE articles (
  id TEXT PRIMARY KEY, slug TEXT UNIQUE,
  issue_id TEXT REFERENCES issues(id), node_id TEXT, outlet_id TEXT NOT NULL REFERENCES outlets(id),
  category_id TEXT, title TEXT NOT NULL, body TEXT,      -- 要約/引用抜粋のみ
  author TEXT, lede_url TEXT, lede_caption TEXT, stance_note TEXT,
  camp_label TEXT, badge_label TEXT, original_url TEXT, published_at TEXT, read_minutes INTEGER
);
CREATE INDEX idx_articles_issue ON articles(issue_id);

CREATE TABLE curated_list_items (
  id TEXT PRIMARY KEY, region_code TEXT NOT NULL REFERENCES regions(code),
  list_key TEXT NOT NULL, issue_id TEXT, article_id TEXT, rank INTEGER NOT NULL, pinned INTEGER DEFAULT 0
);
CREATE INDEX idx_curated ON curated_list_items(region_code, list_key, rank);

CREATE TABLE ads (
  id TEXT PRIMARY KEY, region_code TEXT REFERENCES regions(code),
  advertiser TEXT, headline TEXT, cta_label TEXT, placement TEXT,
  image_url TEXT, target_url TEXT, is_active INTEGER DEFAULT 1
);

-- ★ D1 起点：エンゲージメント（publish で上書きしない）
CREATE TABLE engagement (
  entity_type TEXT NOT NULL,             -- issue|article
  entity_id   TEXT NOT NULL,
  view_count INTEGER DEFAULT 0, comment_count INTEGER DEFAULT 0, updated_at TEXT,
  PRIMARY KEY (entity_type, entity_id)
);
```

> 検索を D1 で行うなら publish 時に `CREATE VIRTUAL TABLE articles_fts USING fts5(...)` を
> 併設する。行わないなら list/検索はバッチ側 or 外部（例：別インデックス）に寄せる。

---

## 8. 後回し：ユーザー / パーソナライズ層（フェーズ2以降）

フェーズ1（匿名）の出荷には不要。`settings.html` プレビュー（保存ソース、ミュート、
生成モード）との互換のためスケッチのみ。**書き込みが伴うため D1 単体では扱いづらい** ──
Cloudflare KV / Durable Objects / 別の書き込み可能 DB を検討（§9-6）。

- `users`（id, email, locale, region_id, created_at）
- `user_source_prefs`（user_id, outlet_id, state: `followed`|`muted`）
- `saved_issues`（user_id, issue_id, saved_at）
- `user_prefs`（user_id, generation_mode, viewpoint_toggles jsonb）── 設定モック

---

## 9. 未解決の論点（実装前に確認したい）

1. **編集モデル ── 自動抽出 / 人手 / ハイブリッド？** ハイブリッドを仮定（§0.5）。
   provenance 層をどれだけ使うか、`confidence`/`axis_position` がモデル出力か編集者判断かを
   最も左右する。
2. **確率はどう導出する？** `confidence`・`weight`・陣営件数の出所を定義（モデル logit？
   編集者見積り？ 媒体集計？）。カラムはあるが意味付けはこれから。
3. **バッチ DB は何にする？** 推奨 PostgreSQL（`jsonb`・リッチ型・重い書き込み向き）。
   規模が小さいうちはローカルの SQLite/Postgres でも可。D1 とはスキーマを分ける前提。
4. **publish の粒度と削除の扱い。** 差分 upsert のキー（`updated_at` かハッシュ）、
   非公開化/削除の伝播（tombstone or issue 単位全差し替え）を決める。
5. **検索。** D1 の FTS5 を使うか、検索はバッチ側/外部に置くか（§7 末尾）。
6. **エンゲージメントの置き場所。** `engagement` を D1 テーブルにするか、KV /
   Durable Objects / Analytics Engine にするか。フェーズ2 のユーザーデータの置き場所も
   同じ検討（D1 は読み取り前提のため）。
7. **未来ノードにも意見マップを付けるか、focus/cause のみか。** モックは全ノードに
   付けている ── 意図通りか確認。
```
