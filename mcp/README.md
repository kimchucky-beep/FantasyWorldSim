# 판월드 MCP 서버

> 처음이라면 사람이 읽는 안내 [AI_연결_안내.md](../AI_연결_안내.md)부터 보세요. 게임 시작 창과 이야기책 탭의 「AI 안내」 버튼으로도 열립니다.

AI를 이 세계에 연결해 두 가지를 할 수 있게 하는 서버입니다. 바깥 패키지 없이 Node만 있으면 돌아갑니다.

- **읽고 각색하기**: 신비·불멸자·나라·생물·몬스터의 기록을 읽고, 이야기를 신화처럼 각색합니다.
- **다스리기**: 나라나 영웅을 맡아 직접 움직입니다.

AI는 Claude, ChatGPT, Gemini, Grok, DeepSeek 모두 쓸 수 있습니다(아래 「연결하기」).

## 흐름

1. 브라우저 시뮬레이터(`python tools/serve.py 8150`)에서 세계를 돌립니다.
2. 「이야기책」 탭의 **AI에게 보내기**를 누르면, 지금 세계가 `worlds/current.json`에 저장됩니다.
3. 연결된 AI에게 말합니다. 예:
   - "판월드 세계를 불러와서 가장 이름난 영웅의 이야기를 그리스 신화처럼 써 줘"
   - "불멸자들의 계보와 다툼을 신들의 이야기로 써 줘"
   - "호볼데 부족을 맡아서 100년 동안 다스려 봐. 이웃의 악한 나라를 조심하고"
4. 결과를 봅니다.
   - AI가 각색한 이야기: 이야기책 탭의 **AI가 각색한 이야기**에서 읽습니다. 파일은 `stories/<씨앗>/`에 남습니다.
   - AI가 다스린 세계: AI가 `world_save`로 저장하면 이야기책 탭의 **AI가 움직인 세계 열기**로 지도에서 봅니다. 파일은 `worlds/ai.json`입니다.

## 연결하기

연결 방식은 두 가지입니다.

| 방식 | 실행 | 쓰는 곳 |
|---|---|---|
| 표준 입출력(stdio) | AI 앱이 `node A:/뉴월드/mcp/server.js`를 직접 실행 | Claude Desktop·Claude Code·Gemini CLI·DeepSeek을 쓰는 MCP 앱 |
| HTTP | `node mcp/server.js --http 8765 --token 비밀말` → `http://localhost:8765/mcp` | ChatGPT 커넥터, Grok(xAI API) 등 원격 MCP |

### Claude (Desktop / Code)
- **Claude Code**: 프로젝트 폴더의 `.mcp.json`에 이미 등록되어 있습니다.
- **Claude Desktop**: 설정 → 개발자 → 설정 편집(`claude_desktop_config.json`)에 아래를 더하고 앱을 다시 켭니다.

```json
{ "mcpServers": { "newworld": { "command": "node", "args": ["A:/뉴월드/mcp/server.js"] } } }
```

### Gemini (Gemini CLI)
`%USERPROFILE%\.gemini\settings.json`에 위와 같은 `mcpServers` 항목을 넣습니다. 그러면 `gemini`를 실행했을 때 `/mcp` 목록에 `newworld`가 보입니다.

### DeepSeek
DeepSeek 웹·앱에는 MCP 연결 기능이 없습니다. 그래서 **MCP를 지원하는 대화 앱**에서 DeepSeek API 키로 모델을 고르고, MCP 서버를 추가해 씁니다.
- 앱 예: Cherry Studio, Chatbox, 5ire, LibreChat
- 추가 방법: 명령 `node`, 인자 `A:/뉴월드/mcp/server.js`(stdio)

### ChatGPT
ChatGPT는 인터넷에서 닿는 **HTTPS 주소**만 연결할 수 있습니다.
1. 서버를 HTTP로 띄웁니다. 토큰은 꼭 정하세요.

   ```powershell
   node mcp/server.js --http 8765 --token 길고-아무도-모를-말
   ```

2. 터널로 밖에서 닿는 주소를 만듭니다. 예: Cloudflare Tunnel `cloudflared tunnel --url http://localhost:8765`, 또는 ngrok.
3. ChatGPT 설정에서 개발자 모드를 켜고, 커넥터(앱)를 새로 만듭니다. 주소는 `https://<터널 주소>/mcp?token=길고-아무도-모를-말`로 넣습니다.

### Grok
- **xAI API**: 원격 MCP 도구 기능에 서버 주소를 넣습니다. 주소는 ChatGPT와 같은 터널 주소이고, 토큰은 `Authorization: Bearer` 머리글이나 `?token=`으로 보냅니다. 정확한 요청 형식은 xAI 문서의 Remote MCP 항목을 따르세요.
- **MCP 대화 앱**: DeepSeek처럼 MCP를 지원하는 대화 앱에서 Grok API 키를 넣고 stdio로 연결해도 됩니다.

### 안전
- HTTP 서버는 기본적으로 이 컴퓨터(127.0.0.1)에서만 받습니다. 바깥에 열 때는 터널을 쓰고 **반드시 `--token`**을 붙이세요.
- 서버가 쓰는 파일은 이 폴더 안의 `stories/`와 `worlds/`뿐입니다.

## 도구

### 읽고 각색하기
| 도구 | 하는 일 |
|---|---|
| `world_load` | 세계 불러오기 (기본: 브라우저가 보낸 세계 · `path`로 파일 · `seed`+`years`로 새로 시뮬레이션) |
| `world_overview` | 세계 한눈에: 하늘, 창조주와 다섯 규칙, 시대, 불멸자, 종족, 나라, 이름난 영웅 |
| `world_search` | 이름으로 찾기 |
| `entity_list` | 종류별 목록 (영웅·나라·불멸자·권속·종족·생물·괴수·몬스터 무리·보물·신비·저주·예언·신앙·시대·이야기책) |
| `entity_get` | 한 대상의 모든 기록과 관계, 연대기 (나라는 원한·은혜의 기억까지) |
| `chronicle` | 연대기 (지성력 연도·대상·중요도·분야로 거르기). 기록마다 `id`가 있고, 까닭이 적힌 일에는 `because`, 다른 일을 부른 일에는 `ledTo`가 붙는다. `event_id`에 그 id를 주면 그 일의 까닭(`causes`)과 이어진 일(`effects`)을 펼친다 ; `as_nation`을 주면 그 나라 기록자가 적었을 글(`written`)로 본다 |
| `story_material` | 각색용 재료: 처음·가운데·끝, 함께 나온 인물, 운명의 고비, 주제, 각색 지침 |
| `saga_get` | 시뮬레이터가 엮은 이야기 본문 |
| `retelling_save` / `retelling_list` | 각색한 이야기 저장·목록 |

### 다스리기
| 도구 | 하는 일 |
|---|---|
| `control_take` / `control_release` / `control_list` | 나라(`n:`)·영웅(`h:`)을 맡기·놓기·형편 보기. 맡은 나라는 스스로 전쟁을 걸지 않고, 맡은 영웅은 스스로 길을 떠나지 않습니다 |
| `nation_command` | 전쟁 선포 · 평화 제안 · 동맹 제안 · 동맹 끊기 · 군대 보내기 · 사절과 선물 · 방침(군비·학문·번영·평화·포교·균형) |
| `hero_command` | 괴수 사냥 · 불멸자 찾기 · 보물 찾기 · 마법 배우기 · 탐험 · 저주 풀기 · 나라 세우기 · 찬탈 · 새 마법 · 저주 · 축복 · 예언 · 은자 찾기 · 떠나기 |
| `world_advance` | 시간을 흘리고, 그동안 맡은 나라·영웅에게 일어난 일과 세상의 큰일을 돌려줌 |
| `world_save` | AI가 움직인 세계를 `worlds/ai.json`으로 저장 |

명령의 결과는 **세계의 규칙**이 정합니다. 상대가 평화나 동맹을 거절할 수 있고, 전쟁에서 질 수도 있습니다. 만난 적 없는 나라에는 전쟁을 걸 수 없고, 바다를 건너려면 배가 있어야 합니다.

프롬프트: `retell_myth`(한 대상의 신화), `world_mythology`(창세부터의 신화집), `pantheon`(신들의 이야기), `rule_nation`(한 나라를 맡아 다스리고 그 연대기를 남김).

대상은 `ref`로 가리킵니다: `h:` 영웅, `n:` 나라, `i:` 불멸자·권속, `s:` 종족·생물, `b:` 괴수, `w:` 몬스터 무리, `q:` 보물, `x:` 신비·성소, `c:` 축복·저주, `p:` 예언, `r:` 신앙, `t:` 도시, `o:0` 세상을 지은 이.
