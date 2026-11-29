# FantasyWorldSim — 뉴월드, 창조주의 연대기

두 태양과 세 달을 가진 행성이 태어나고, 불멸자들이 내려와 생명을 빚고, 지성 종족이 스스로 역사를 쓰는 것을 지켜보는 판타지 세계 시뮬레이터입니다. 같은 씨앗(seed)이면 같은 역사가 나옵니다.

*A deterministic fantasy world simulator (in Korean): a planet with two suns and three moons, immortals who shape life and then withdraw, races, nations, wars, faiths, heroes, monsters, treasures and mysteries — plus an MCP server so AI models can read the world, retell its history as myth, or rule a nation or hero.*

## 무엇이 일어나나

- **창세와 불멸자**: 「세상을 지은 이」가 행성을 빚고 다섯 규칙을 둡니다. 불멸자와 권속은 생명을 빚은 뒤 은거합니다. 이들은 서로 형제·맹우·숙적이 되고, 필멸자와 사랑에 빠지고, 타락하고, 상처 입지만 죽지 않습니다.
- **생명과 종족**: 생물이 진화하고, 지성 종족이 깨어나 저마다의 기질과 언어를 갖습니다. 이름은 라틴 소리를 한글로 옮긴 판타지풍입니다.
- **나라와 역사**:
  - 부족에서 제국까지 나라가 생겨납니다.
  - 대륙 통합과 분열, 침공에 맞선 연합, 반란과 독립이 일어납니다.
  - 나라마다 원한과 은혜를 기억하고, 선악 성향이 저절로 형성됩니다.
  - 마법과 섞인 기술은 「증기와 룬」의 시대까지 발전했다 퇴보하기도 합니다.
- **신앙과 교리**: 같은 신을 섬겨도 선한 신앙과 악한 신앙은 다른 계율을 가르칩니다.
- **영웅·괴수·몬스터**:
  - 괴수 70종과 몬스터 무리 37종이 있습니다. 몬스터 무리는 부락과 세력을 이루고, 불멸자나 괴수의 부하가 되기도 합니다.
  - 보물은 저마다 힘과 대가를 지닙니다.
  - 축복·저주·예언, 신비의 장소가 있습니다.
- **시대와 이야기책**: 역사가 「○○의 시대」로 나뉩니다. 큰 전쟁, 영웅의 일생, 나라의 흥망은 신화풍 이야기책으로 엮입니다.
- **게임 자료 내보내기**: 한 시대를 JSON과 설정집 HTML로 내보낼 수 있습니다.

## 실행

```
python tools/serve.py 8150
```

브라우저에서 http://localhost:8150 을 엽니다. ES 모듈을 쓰므로 파일을 직접 열면 동작하지 않습니다. 빌드와 설치는 필요 없습니다(Python, Node만).

## 조작

- **지도**: 휠로 확대, 끌어서 이동(동서로 이어져 있음), 누르면 살펴보기
- **Space**: 멈춤/흐름. **▶ 버튼**: 속도
- **위쪽 레이어**: 지형 · 정치 · 종족 · 신앙 · 선악 · 기온 · 강수 · 생물 · 신비 · 보물 · 문명 현황
- **오른쪽 패널**: 연대기 · 백과 · 살펴보기 · 이야기책
- **저장**: 브라우저에 90초마다 자동으로 저장되고, 「내보내기/가져오기」로 파일에 저장할 수 있습니다.

## AI와 함께하기 (MCP)

AI(Claude · ChatGPT/Codex · Gemini · Grok · DeepSeek)를 MCP로 연결하면 두 가지를 할 수 있습니다.

- **이야기 만들기**: AI가 이 세계의 기록을 읽고, 영웅·신·나라의 이야기를 신화처럼 각색해 이야기책에 남깁니다.
- **다스리기**: AI가 특정 나라나 영웅을 맡아 전쟁·동맹·방침과 모험을 정합니다.

사람용 안내는 [AI_연결_안내.md](AI_연결_안내.md)에 있고, 게임 시작 창의 「AI 안내」 버튼으로도 열립니다. 도구 설명은 [mcp/README.md](mcp/README.md)에 있습니다.

```
node mcp/server.js                         # stdio (Claude Desktop, Codex, Gemini CLI 등)
node mcp/server.js --http 8765 --token …   # HTTP (원격 연결)
```

## 시험 도구 (node)

```
node tools/run.js <씨앗> <년수> <최소중요도>   # 연대기를 글로 출력
node tools/stats.js <씨앗> <년수>              # 50년마다 통계
node tools/saveload.js                          # 저장/불러오기 일관성
node tools/continents.js <씨앗> 4000 500        # 대륙별 나라 수
node tools/goodevil.js <씨앗> 4000 500          # 선악 분포
node tools/alliance.js <씨앗> 2500              # 연합·배신·기억
```

설계는 [DESIGN.md](DESIGN.md)에, 그림 작업 지시문은 [CODEX_그림_지시문.md](CODEX_그림_지시문.md)에 있습니다.

## 라이선스

[MIT](LICENSE) — 누구나 자유롭게 쓰고, 고치고, 나누고, 게임에 쓸 수 있습니다. 저작권 표시만 남겨 주세요.
