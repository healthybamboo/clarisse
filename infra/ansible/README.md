# Clarisse infra — Ansible（自宅 k3s の準備＆デプロイ）

`infra/k3s` のマニフェストを、自宅 k3s ノードに対して自動で導入・デプロイする。

```
infra/ansible/
  ansible.cfg
  inventory.example.ini      → inventory.ini（gitignore 済み）
  group_vars/all.example.yml → group_vars/all.yml（実値・vault 推奨、gitignore 済み）
  site.yml                   k3s 導入 + admin デプロイ
  roles/
    k3s/                     k3s(server) を冪等に導入
    clarisse_admin/          イメージ build→import→manifests/secrets 適用→rollout
```

## 準備
```bash
cd infra/ansible
cp inventory.example.ini inventory.ini            # ノードの IP / user
cp group_vars/all.example.yml group_vars/all.yml  # パスワードや CF トークン
ansible-vault encrypt group_vars/all.yml          # 推奨
```
制御ノード（手元）に docker（buildx）が必要。ラズパイ向けに `clarisse_image_platform: linux/arm64`。

## 実行
```bash
ansible-playbook site.yml                 # k3s 導入 + デプロイ
ansible-playbook site.yml --tags deploy   # 再デプロイのみ（イメージ再ビルド→rollout）
ansible-playbook site.yml --ask-vault-pass # vault 使用時
```

## やること（roles/clarisse_admin）
1. `infra/k3s/Dockerfile.admin` を手元で buildx ビルド → tar 出力
2. tar をノードへ転送し `k3s ctr images import`
3. `infra/k3s/*` をノードへ配置、`secrets.yaml` を vars から生成
4. namespace → secrets → `kubectl apply -k` → `rollout restart`

前提: `apps/admin/wrangler.toml` の `database_id` を本番 D1 の ID で埋めてあること
（イメージに焼き込まれる）。詳細は `infra/k3s/README.md`。
