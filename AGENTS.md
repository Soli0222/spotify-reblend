# 開発ガイド

Express API と React SPA で構成される pnpm ワークスペースです。API はビルド済みの SPA も配信します。

## 検証

リポジトリルートで実行します。Node.js と pnpm のバージョンは `.github/workflows/test.yaml` を参照してください。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm format:check
pnpm knip
```

既存の Vitest と Node 標準テストを維持します。単体テストとビルドに Spotify の資格情報は不要です。API E2E は専用のローカル PostgreSQL を指定し、実運用の DB を使わないでください。 手順は [README](README.md#外部認証なしのローカル-qa) を参照してください。
