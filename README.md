# Spotify ReBlend

友達と一緒に、お互いのトップ曲をブレンドした共有プレイリストを作成するWebアプリケーションです。

## 機能

- 🎵 **Spotifyログイン** - Spotifyアカウントで簡単ログイン
- 👥 **友達を招待** - プレイリストに友達を招待
- 🔀 **トップ曲をブレンド** - 各メンバーの過去1ヶ月のトップ曲を自動でシャッフル
- 💚 **Spotifyに保存** - 作成したプレイリストは全メンバーのSpotifyに自動保存

## アーキテクチャ

```
spotify-reblend/
├── Dockerfile              # 統合イメージ
├── docker-compose.yml      # サービス構成
├── package.json            # ワークスペース設定
└── packages/
    ├── backend/            # Express API (フロントエンドも配信)
    └── frontend/           # React SPA
```

単一のDockerイメージでフロントエンドとバックエンドの両方を提供します。
バックエンドがビルドされたフロントエンドの静的ファイルを配信する構造です。

## 必要な環境

- Docker
- Docker Compose
- Spotify Developer アカウント

## セットアップ

### 1. Spotify Developer Dashboard でアプリを作成

1. [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) にアクセス
2. 「Create app」をクリック
3. アプリ名と説明を入力
4. **Redirect URI** に `http://localhost:3000/callback` を追加
5. 「Web API」にチェックを入れる
6. 利用規約に同意して作成

### 2. 環境変数を設定

```bash
# .config/.env.example を .config/.env にコピー
cp .config/.env.example .config/.env

# .config/postgres.env.example を .config/postgres.env にコピー
cp .config/postgres.env.example .config/postgres.env
```

`.config/.env` ファイルなどを必要に応じて編集してください。
`.config/postgres.env` はデフォルトのままでも動作しますが、セキュリティ上、本番環境ではパスワードの変更を推奨します。

```
SPOTIFY_CLIENT_ID=あなたのClient ID
SPOTIFY_CLIENT_SECRET=あなたのClient Secret
```

ブレンド生成時には、既定で90秒未満のトップ曲を除外します。短尺の正規曲も残したい場合は、`MIN_TRACK_DURATION_MS` を調整してください。`0` に設定すると、この尺による除外を無効にできます。

### 3. アプリケーションを起動

```bash
docker-compose up -d
```

### 4. ブラウザでアクセス

http://127.0.0.1:3000 にアクセスしてください。

## 使い方

1. **ログイン** - 「Spotifyでログイン」ボタンをクリック
2. **プレイリスト作成** - ダッシュボードで「新規作成」をクリック
3. **友達を招待** - プレイリスト詳細画面でユーザーを検索して招待
4. **招待を承諾** - 招待された友達がログインして招待を承諾
5. **プレイリスト生成** - 全員が参加したら「プレイリストを生成」をクリック
6. **Spotifyで再生** - 生成されたプレイリストはSpotifyアプリで再生可能

## 技術スタック

| コンポーネント | 技術 |
|---------------|------|
| フロントエンド | React + Vite + TypeScript |
| バックエンド | Node.js + Express + TypeScript |
| データベース | PostgreSQL |
| コンテナ | Docker + Docker Compose |
| パッケージ管理 | pnpm |

## 開発

### 外部認証なしのローカル QA

リポジトリルートで、CI と同じ Node.js・pnpm を使います。依存取得後、単体テストとビルドには Spotify の資格情報や PostgreSQL は不要です。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

API E2E も実行する場合は専用のローカル PostgreSQL を起動し、`E2E_DATABASE_URL` にその接続 URL を指定して `pnpm test:e2e` を実行します。Spotify の資格情報はテスト用のダミー値が使われます。

任意で `lefthook install` を実行するとコミット前に整形を検証できます。手動では `lefthook run pre-commit` を実行します。

### ローカル開発

```bash
# 依存関係をインストール
pnpm install

# バックエンド開発サーバー
pnpm dev:backend

# フロントエンド開発サーバー（別ターミナル）
pnpm dev:frontend
```

### ビルド

```bash
# フロントエンドとバックエンドをビルド
pnpm build
```

### Docker コマンド

```bash
# ビルドして起動
docker-compose up -d --build

# ログ確認
docker-compose logs -f

# 停止
docker-compose down

# データベースも含めて完全にリセット
docker-compose down -v
```

## 監視と運用

### API レート制限

API のレート制限は、転送ヘッダーではなくアプリへの TCP 接続元 IP を使います。リバースプロキシ経由では同じプロキシからのリクエストが制限枠を共有します。クライアントごとの制限が必要な場合は、Ingress 側でも設定してください。

### メトリクス (Prometheus)

アプリケーションは `9464` ポートで Prometheus 形式のメトリクスを公開しています。

エンドポイント: `http://localhost:9464/metrics`

#### 主なメトリクス
- **Node.js**: `process_cpu_user_seconds_total`, `nodejs_heap_size_total_bytes` など
- **HTTP**: 
  - `reblend_http_requests_total`: リクエスト数 (method, route, status でラベル付け)
  - `http_request_duration_seconds`: レスポンスタイムのヒストグラム
- **アプリケーション**:
  - `reblend_playlist_created_total`: 作成されたプレイリスト総数
  - `reblend_blend_executed_total`: ブレンド実行回数
  - `reblend_active_users`: 現在の登録ユーザー数
  - `reblend_tracks_filtered_total`: ブレンドから除外された曲数（`reason` は `duration` または `name`）
  - `reblend_auto_update_runs_total`: 自動更新の結果別実行数（`success` / `partial` / `failed` / `skipped`）
  - `reblend_auto_update_duration_seconds`: 自動更新1件あたりの処理時間
  - `reblend_auto_update_last_success_timestamp`: 最後に完全成功した自動更新のUnix時刻

### 自動更新

生成済みプレイリストの所有者は自動更新を有効化できます。アプリケーション側のスケジューラは既定で無効です。運用環境で有効にするには、次を設定してください。

```dotenv
AUTO_UPDATE_ENABLED=true
AUTO_UPDATE_CRON="0 5 * * *"
AUTO_UPDATE_TZ=Asia/Tokyo
AUTO_UPDATE_CONCURRENCY=1
```

指定時刻に、Spotify プレイリストIDを持つオプトイン済みのプレイリストだけを更新します。複数レプリカでは PostgreSQL advisory lock により、同時に実行されるジョブは1つに制限されます。

#### Prometheus設定例 (`prometheus.yml`)

```yaml
scrape_configs:
  - job_name: 'spotify-reblend'
    static_configs:
      - targets: ['host.docker.internal:9464']
```

### トレース (OpenTelemetry)

OpenTelemetry の自動計装で HTTP、Express、PostgreSQL のトレースを OTLP/HTTP collector に送信できます。既定では無効なので、ローカル起動時に collector への接続エラーは発生しません。

有効にするには、以下を設定してください。

```dotenv
OTEL_SDK_DISABLED=false
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
OTEL_SERVICE_NAME=spotify-reblend-backend
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

`/health` と `/metrics` はトレースから除外されます。Helm では `otel.enabled=true` と `otel.endpoint` を設定します。

### Grafanaダッシュボード

`monitoring/grafana-dashboard.json` に Grafana 用のダッシュボード定義ファイルが含まれています。
Grafana の **Import Dashboard** 機能を使ってこのファイルをアップロードすることで、以下のメトリクスを可視化できます：

- アクティブユーザー数
- プレイリスト作成・ブレンド実行数
- HTTPリクエストレート・レイテンシ (ルート別)
- CPU・メモリ使用率

## ライセンス

MIT
