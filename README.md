# 얼마케어 (ulmacare.com) — Cloudflare Workers 웹사이트 배포팩

## 배포 방법 (클릭만으로 배포 — 터미널 불필요)
1. GitHub에 새 저장소 `ulmacare-web`을 만들고 이 폴더 안의 파일(`wrangler.toml`, `package.json`, `src/index.js`)을 업로드합니다.
2. Cloudflare 대시보드 → **컴퓨트(Workers & Pages)** → **생성** → **Git 리포지토리 연결** → `ulmacare-web` 선택 후 **배포**를 누릅니다.
3. 배포 완료 후 `ulmacare-web` 설정 → **바인딩(Bindings)**에서 `DB`가 `ulmacare-db`에 연결되어 있는지 확인합니다.
