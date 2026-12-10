# pixel-games

AI로 하나씩 만들어가는 픽셀 게임 컬렉션 — GitHub Pages로 배포.

## 구조

```
index.html          # 메인 갤러리 (게임 카드 목록 + 메타데이터 상세 모달)
assets/
  style.css         # 갤러리 스타일
  main.js           # games.json을 읽어 카드/필터/상세 모달 렌더링
games/
  games.json        # ★ 레지스트리: 모든 게임의 목록과 메타데이터
  _template/       # 새 게임 시작용 템플릿 (복사해서 사용)
  <slug>/          # 게임별 폴더 (index.html + 에셋)
```

## 새 게임 추가 워크플로

1. `games/_template/`을 `games/<slug>/`로 복사
2. `<slug>/index.html` (+ `cover.png` 표지)에 게임 구현
3. `games/games.json`의 `games` 배열에 항목 추가:

```json
{
  "slug": "my-game",
  "title": "마이버게임",
  "description": "한 줄 소개",
  "cover": "games/my-game/cover.png",
  "url": "games/my-game/",
  "tags": ["아케이드", "퍼즐"],
  "createdAt": "2026-01-01",
  "production": {
    "model": "사용한 모델",
    "plugins": ["플러그인/스킬/라이브러리"],
    "timeSpent": "소요 시간",
    "notes": "제작 과정 메모 (선택)"
  }
}
```

4. `games/_template/meta.json`은 메타 필드 참고용 사본 (선택적으로 게임 폴더 안에 두기).

## 로컬 미리보기

```bash
python -m http.server 8000
# → http://localhost:8000
```

정적 파일만 쓰므로 별도 빌드 없이 GitHub Pages에 그대로 올라간다.