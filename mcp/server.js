#!/usr/bin/env node
// 판월드 MCP 서버: AI가 이 세계의 신비·불멸자·나라·생물·몬스터와 그 이야기를 읽고, 신화처럼 각색해 이야기책에 남기게 한다.
// 바깥 패키지 없이 표준 입출력 위의 JSON-RPC(MCP stdio)로 말한다. 실행: node mcp/server.js
import readline from 'readline';
import * as W from './world.js';

const PROTOCOL = '2025-06-18';
const out = msg => process.stdout.write(JSON.stringify(msg) + '\n');
// 시뮬레이터가 무심코 콘솔에 찍어도 MCP 통신이 깨지지 않게 표준 오류로 돌린다
console.log = (...a) => process.stderr.write(a.join(' ') + '\n');

const KIND_ENUM = ['hero', 'nation', 'immortal', 'servant', 'race', 'species', 'beast', 'dragon', 'horde', 'item', 'site', 'curse', 'prophecy', 'faith', 'age', 'saga'];
const TOOLS = [
  { name: 'world_load', description: '세계를 불러온다. 아무것도 주지 않으면 브라우저에서 「AI에게 보내기」로 보낸 최근 세계(worlds/current.json). path로 내보낸 세계 파일을, seed와 years로 새 세계를 시뮬레이션해 만들 수도 있다.',
    inputSchema: { type: 'object', properties: { path: { type: 'string', description: '세계 JSON 파일 경로' }, seed: { type: 'string', description: '새로 만들 세계의 씨앗' }, years: { type: 'number', description: '지성의 시대가 열린 뒤 돌릴 햇수 (seed와 함께)' } } } },
  { name: 'world_status', description: '지금 어느 세계를 보고 있는지 확인한다: AI가 들고 있는 사본, 브라우저가 마지막으로 보낸 세계, 지금 브라우저에서 돌고 있는 세계(씨앗·이름·지성력 해). 「지금 세계」를 물으면 이것부터 부른다. 해는 반드시 이 도구나 world_overview가 주는 「지성력 N년」을 쓴다(파일 속 year 숫자는 태초부터 센 값이라 그대로 쓰면 틀린다).', inputSchema: { type: 'object', properties: {} } },
  { name: 'adventure_seeds', description: '모험의 씨앗: 지금 세계에서 찾아갈 만한 것들(잃어버린 보물, 봉인된 불멸자, 은거처, 이루어지지 않은 예언, 저주, 괴수의 소굴, 잠든 괴수, 몬스터 세력, 폐허, 숨은 종족, 은자, 신비의 장소). near에 영웅(h:)을 주면 그 영웅에게 가까운 순. heroAction은 hero_command에 그대로 쓸 수 있다. 모험 이야기나 영웅 다스리기의 출발점으로 쓴다.', inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: ['treasure', 'dragon', 'sealed', 'sanctum', 'prophecy', 'curse', 'lair', 'sleeper', 'horde', 'ruin', 'hidden', 'hermit', 'mystery'] }, near: { type: 'string' }, limit: { type: 'number' } } } },
  { name: 'world_overview', description: '세계 한눈에 보기: 이름, 지금 해, 하늘, 세상을 지은 이와 다섯 규칙, 시대들, 불멸자, 종족, 나라, 이름난 영웅, 괴수·몬스터·보물·신비 수.', inputSchema: { type: 'object', properties: {} } },
  { name: 'world_search', description: '이름으로 대상을 찾는다 (영웅·나라·불멸자·권속·종족·괴수·몬스터 무리·보물·신비·신앙·저주).', inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  { name: 'entity_list', description: '한 종류의 대상 목록. hero 영웅, nation 나라, immortal 불멸자, servant 권속, race 지성 종족, species 생물, beast 괴수, dragon 드래곤(다른 세계에서 온 존재), horde 몬스터 무리, item 보물, site 신비·성소, curse 축복·저주, prophecy 예언, faith 신앙, age 시대, saga 시뮬레이터가 쓴 이야기책.',
    inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: KIND_ENUM }, alive_only: { type: 'boolean' }, query: { type: 'string', description: '이름에 들어간 말로 거르기' }, limit: { type: 'number' } }, required: ['kind'] } },
  { name: 'entity_get', description: '한 대상의 모든 기록: 성격·성향·관계·업적·소유물과 연대기에 남은 일들. ref 예: h:12 (영웅), i:3 (불멸자), n:5 (나라), d:1 (드래곤), w:7 (몬스터 무리), q:2 (보물).',
    inputSchema: { type: 'object', properties: { ref: { type: 'string' }, timeline: { type: 'number', description: '연대기 항목 최대 수 (기본 60)' } }, required: ['ref'] } },
  { name: 'chronicle', description: '연대기 읽기. 해는 「지성력 N년」의 N. ref를 주면 그 대상이 나온 기록만. importance 1~3 (3이 가장 큰 일). 기록마다 id가 있고, 까닭이 적힌 일에는 because가, 다른 일을 부른 일에는 ledTo가 있다. event_id에 그 id를 주면 그 일의 까닭과 이어진 일을 펼쳐 준다(전쟁이 무엇에서 시작되어 무엇을 바꿨는가).',
    inputSchema: { type: 'object', properties: { as_nation: { type: 'number', description: '나라 id: 그 나라의 기록자가 적었을 연대기(모르는 일은 빠지고, 제 나라 일은 비튼다)로 본다' }, event_id: { type: 'number', description: '기록의 id: 그 일의 까닭(causes)과 이어진 일(effects)을 돌려준다' }, from_year: { type: 'number' }, to_year: { type: 'number' }, ref: { type: 'string' }, min_importance: { type: 'number' }, category: { type: 'string', enum: ['nature', 'god', 'life', 'civ', 'war', 'magic', 'hero', 'myth', 'name'] }, limit: { type: 'number' } } } },
  { name: 'story_material', description: '이야기 재료: 한 대상(영웅·불멸자·나라·보물·괴수·몬스터 무리·종족)의 일생을 처음·가운데·끝으로 나누고, 함께 나온 인물들, 운명의 고비, 주제, 각색 지침을 엮어 준다. 신화풍 각색을 쓰기 전에 부른다.',
    inputSchema: { type: 'object', properties: { ref: { type: 'string' }, cast_size: { type: 'number' } }, required: ['ref'] } },
  { name: 'saga_get', description: '시뮬레이터가 스스로 엮은 이야기책 한 편의 본문 (entity_list kind=saga로 번호를 찾는다).', inputSchema: { type: 'object', properties: { id: { type: 'number' } }, required: ['id'] } },
  { name: 'retelling_save', description: '각색한 이야기를 저장한다. 브라우저 시뮬레이터의 「이야기책」 탭 「AI가 각색한 이야기」에 나타난다. text는 마크다운(# 제목, 문단).',
    inputSchema: { type: 'object', properties: { title: { type: 'string' }, subtitle: { type: 'string' }, ref: { type: 'string', description: '주인공 ref' }, kind: { type: 'string', enum: ['myth', 'epic', 'tragedy', 'chronicle', 'song', 'legend'] }, text: { type: 'string' } }, required: ['title', 'text'] } },
  { name: 'retelling_list', description: '이 세계에 저장된 각색 이야기 목록.', inputSchema: { type: 'object', properties: {} } },
  { name: 'world_advance', description: '불러온 세계의 시간을 더 흘린다 (AI 쪽 사본만 바뀐다). 그동안 다스리는 나라·영웅에게 일어난 일과 세상의 큰일을 돌려준다. 다스리기 놀이에서는 1~10년씩 흘리며 명령을 내리는 것이 좋다.', inputSchema: { type: 'object', properties: { years: { type: 'number' } }, required: ['years'] } },
  { name: 'control_take', description: '나라(n:)나 영웅(h:)을 다스리기 시작한다. 다스리는 나라는 스스로 전쟁을 걸지 않고, 다스리는 영웅은 스스로 길을 떠나지 않으며 명령을 기다린다. 결과(승패, 수락 여부)는 세계의 규칙이 정한다.', inputSchema: { type: 'object', properties: { ref: { type: 'string' } }, required: ['ref'] } },
  { name: 'control_release', description: '다스리던 나라나 영웅을 다시 세상의 흐름에 맡긴다.', inputSchema: { type: 'object', properties: { ref: { type: 'string' } }, required: ['ref'] } },
  { name: 'control_list', description: '지금 다스리는 나라·영웅과 그 형편.', inputSchema: { type: 'object', properties: {} } },
  { name: 'nation_command', description: '나라에 명령한다. action: declare_war(전쟁 선포), make_peace(평화 제안), propose_alliance(동맹 제안), break_alliance(동맹 끊기), send_army(전쟁 중인 나라로 군대), gift(사절과 선물), policy(방침: military·research·growth·peace·faith·balanced). target은 상대 나라 ref(n:5).',
    inputSchema: { type: 'object', properties: { ref: { type: 'string' }, action: { type: 'string', enum: ['declare_war', 'make_peace', 'propose_alliance', 'break_alliance', 'send_army', 'gift', 'policy'] }, target: { type: 'string' }, policy: { type: 'string', enum: ['military', 'research', 'growth', 'peace', 'faith', 'balanced'] }, reason: { type: 'string', description: '선전포고의 명분 (연대기에 남는다)' } }, required: ['ref', 'action'] } },
  { name: 'hero_command', description: '영웅에게 명령한다. action: hunt(괴수 사냥, target b:), pilgrim(불멸자를 찾아감, target i:), treasure(보물 찾기, target q:), learn(마법 배우기), explore(탐험), liftcurse(저주 풀기, target c:), found(새 나라 세우기), usurp(왕좌 찬탈), invent(새 마법), curse(적국에 저주), bless(축복), prophesy(예언), hermit(은자 찾기), seal(불멸자 봉인, target i: 또는 타락한 불멸자 h:), horde(몬스터 무리 치기, target w:), travel(정한 곳으로, target g:), withdraw(세상을 떠남). 영웅마다 목적(entity_get의 goal)이 있으니 그에 맞게 명하면 좋다. 길을 떠난 영웅은 world_advance로 시간이 흘러야 결과가 나온다.',
    inputSchema: { type: 'object', properties: { ref: { type: 'string' }, action: { type: 'string', enum: ['hunt', 'pilgrim', 'treasure', 'learn', 'explore', 'liftcurse', 'found', 'usurp', 'invent', 'curse', 'bless', 'prophesy', 'hermit', 'seal', 'horde', 'travel', 'withdraw'] }, target: { type: 'string' } }, required: ['ref', 'action'] } },
  { name: 'world_save', description: 'AI가 움직인 세계를 worlds/ai.json에 저장한다. 브라우저 「이야기책」 탭의 「AI가 움직인 세계 열기」로 화면에서 볼 수 있다.', inputSchema: { type: 'object', properties: {} } },
];

const PROMPTS = [
  { name: 'retell_myth', description: '한 대상의 이야기를 그리스 로마 신화나 실마릴리온처럼 각색한다.', arguments: [{ name: 'ref', description: '주인공 ref (예: h:12, i:3, n:5)', required: true }, { name: 'style', description: 'myth 신화 / epic 서사시 / tragedy 비극 / song 노래 / chronicle 연대기', required: false }, { name: 'length', description: '짧게 / 보통 / 길게', required: false }] },
  { name: 'world_mythology', description: '세계의 창세부터 지금까지를 한 권의 신화집 목차와 첫 장으로 엮는다.', arguments: [] },
  { name: 'rule_nation', description: '한 나라를 맡아 다스리며, 해마다의 결정과 그 결과를 이야기로 남긴다.', arguments: [{ name: 'ref', description: '다스릴 나라 ref (예: n:5)', required: true }, { name: 'years', description: '다스릴 햇수', required: false }] },
  { name: 'pantheon', description: '불멸자와 권속들의 계보와 관계, 다툼과 사랑을 신들의 이야기로 쓴다.', arguments: [] },
];
const STYLE = { myth: '신들과 영웅의 신화', epic: '장대한 서사시', tragedy: '비극', song: '노래꾼이 부르는 노래(운율 있는 시)', chronicle: '엄숙한 연대기', legend: '민간에 전하는 전설' };
function prompt(name, args = {}) {
  const guide = W.GUIDE.map(g => '- ' + g).join('\n');
  if (name === 'retell_myth') {
    const len = { 짧게: '원고지 10장 안팎', 길게: '원고지 60장 이상, 여러 장(章)으로', 보통: '원고지 25장 안팎' }[args.length] || '원고지 25장 안팎';
    return `판월드 세계의 ${args.ref}를 주인공으로 한 ${STYLE[args.style] || STYLE.myth}를 한국어로 써 주세요.

1. story_material(ref="${args.ref}")로 재료를 받고, 필요하면 cast의 인물을 entity_get으로 더 살펴보세요.
2. 장면을 골라 극적으로 구성하세요. 연대기를 나열하지 말고, 몇 개의 결정적 장면과 그 사이의 흐름으로 쓰세요.
3. 길이: ${len}.
4. 다 쓰면 retelling_save로 저장하세요(ref="${args.ref}", kind="${args.style || 'myth'}").

지침:
${guide}`;
  }
  if (name === 'rule_nation') return `판월드 세계의 나라 ${args.ref}를 맡아 ${args.years || 100}년 동안 다스려 주세요.
1. entity_get(ref="${args.ref}")로 나라의 형편(성향·이웃·전쟁·동맹·기억)을 살피고 control_take로 다스리기 시작하세요.
2. 나라의 성향과 기억(원한·은혜)에 어울리는 결정을 내리세요. nation_command로 방침·외교·전쟁을, 이 나라의 영웅들에게는 hero_command로 길을 정해 주세요.
3. world_advance로 5~10년씩 흘리며, 돌아온 사건을 보고 다음 결정을 하세요. 결과는 세계의 규칙이 정합니다. 질 수도 있습니다.
4. 끝나면 이 나라의 연대기를 한 편의 이야기로 써서 retelling_save로 남기고, world_save로 세계를 저장하세요.`;
  if (name === 'world_mythology') return `판월드 세계의 신화집을 만들어 주세요.
1. world_overview로 세계를 보고, entity_list로 불멸자·종족·나라·시대를 훑으세요.
2. 「세상을 지은 이」의 창세에서 시작해, 불멸자들의 강림과 은거, 종족들의 깨어남, 시대마다 큰 사건을 장(章)으로 나눈 목차를 만드세요.
3. 첫 장 「창세」를 실마릴리온의 첫머리처럼 장엄하게 쓰고 retelling_save로 저장하세요(kind="myth").

지침:
${guide}`;
  if (name === 'pantheon') return `판월드의 신들(불멸자와 권속)의 이야기를 써 주세요.
1. entity_list(kind="immortal")와 entity_list(kind="servant"), 각자의 entity_get으로 영역·성정·관계(맹우·숙적·주종)·상처·사랑·타락을 살피세요.
2. 계보와 관계를 먼저 정리하고, 가장 극적인 관계 서넛을 신화 장면으로 쓰세요.
3. retelling_save로 저장하세요(kind="myth").

지침:
${guide}`;
  throw new Error('모르는 프롬프트');
}

async function call(name, a = {}) {
  if (name === 'world_load') {
    if (a.seed) return W.loadSeed(a.seed, a.years ?? 500);
    return W.loadFile(a.path || W.CURRENT);
  }
  if (name === 'world_status') { try { await W.ensure(); } catch { } return W.status(); }
  await W.ensure();
  switch (name) {
    case 'world_overview': return W.overview();
    case 'adventure_seeds': return W.seeds(a);
    case 'world_search': return W.search(a.query || '');
    case 'entity_list': return W.list(a.kind, { alive: !!a.alive_only, limit: a.limit || 50, query: a.query || '' });
    case 'entity_get': return W.get(a.ref, { timeline: a.timeline ?? 60 });
    case 'chronicle': return W.chronicle({ from: a.from_year, to: a.to_year, ref: a.ref, minImportance: a.min_importance ?? 2, category: a.category, limit: a.limit || 80, eventId: a.event_id, as: a.as_nation });
    case 'story_material': return W.storyMaterial(a.ref, { castSize: a.cast_size || 12 });
    case 'saga_get': return W.saga(a.id);
    case 'retelling_save': return { saved: W.saveRetelling(a), note: '브라우저 이야기책 탭의 「AI가 각색한 이야기」에서 읽을 수 있습니다.' };
    case 'retelling_list': return W.listRetellings();
    case 'world_advance': return W.advance(Math.min(2000, Math.max(1, a.years | 0)));
    case 'control_take': return W.setControl(a.ref, true);
    case 'control_release': return W.setControl(a.ref, false);
    case 'control_list': return W.controlled();
    case 'nation_command': return W.nationCommand(a);
    case 'hero_command': return W.heroCommand(a);
    case 'world_save': return W.saveWorld();
  }
  throw new Error('모르는 도구: ' + name);
}

// 도구 가운데 세계를 나눠 읽고 쓰는 것이 있어, 요청은 온 차례대로 하나씩 처리한다(읽는 도중 다른 명령이 끼어들지 않게)
let line = Promise.resolve();
const handle = (m, send = out) => (line = line.then(() => handleOne(m, send)).catch(e => { process.stderr.write(String(e?.stack || e) + '\n'); }));
const isRequest = m => !!m && typeof m === 'object' && !Array.isArray(m);
async function handleOne(m, send) {
  if (!isRequest(m)) return send({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } });
  const { id, method } = m, params = m.params ?? {};
  const ok = result => id != null && send({ jsonrpc: '2.0', id, result });
  const fail = (code, message) => id != null && send({ jsonrpc: '2.0', id, error: { code, message } });
  try {
    switch (method) {
      case 'initialize': return ok({ protocolVersion: params.protocolVersion || PROTOCOL, capabilities: { tools: {}, prompts: {} }, serverInfo: { name: 'newworld', version: '1.0.0' },
        instructions: '판월드 판타지 세계 시뮬레이터의 기록을 읽는 서버입니다. 사용자가 브라우저에서 「AI에게 보내기」를 누르면 서버가 알아서 새 세계를 다시 읽습니다. 어느 세계인지·몇 년인지는 world_status로 확인하고, 해는 도구가 주는 「지성력 N년」만 쓰세요. 먼저 world_overview로 세계를 보고, story_material로 재료를 받아 신화처럼 각색한 뒤 retelling_save로 남기세요. 기록된 사실은 지키고, 대사와 묘사는 성격에 맞게 지어내도 됩니다.' });
      case 'ping': return ok({});
      case 'tools/list': return ok({ tools: TOOLS });
      case 'tools/call': {
        try { const r = await call(params.name, params.arguments || {}); return ok({ content: [{ type: 'text', text: typeof r === 'string' ? r : JSON.stringify(r) }] }); }
        catch (e) { return ok({ content: [{ type: 'text', text: '오류: ' + e.message }], isError: true }); }
      }
      case 'prompts/list': return ok({ prompts: PROMPTS });
      case 'prompts/get': return ok({ description: PROMPTS.find(p => p.name === params.name)?.description, messages: [{ role: 'user', content: { type: 'text', text: prompt(params.name, params.arguments || {}) } }] });
      case 'resources/list': return ok({ resources: [] });
      default: if (id != null) return fail(-32601, 'Method not found: ' + method);
    }
  } catch (e) { fail(-32603, e.message); }
}

// ── 두 가지 연결 방식 ──
// 1) 표준 입출력(stdio): Claude Desktop·Claude Code·Gemini CLI·DeepSeek을 쓰는 MCP 앱(Cherry Studio, Chatbox 등)
// 2) HTTP(Streamable HTTP, POST /mcp): ChatGPT 개발자 모드 커넥터, xAI Grok API의 원격 MCP 등
//    node mcp/server.js --http 8765 [--token 비밀말]   (바깥에 열 때는 반드시 --token)
const argv = process.argv.slice(2);
const httpAt = argv.indexOf('--http');
if (httpAt >= 0) {
  const port = +argv[httpAt + 1] || 8765;
  const tokAt = argv.indexOf('--token'), token = tokAt >= 0 ? argv[tokAt + 1] : process.env.NEWWORLD_MCP_TOKEN || null;
  const isPublic = argv.includes('--public'), host = isPublic ? '0.0.0.0' : '127.0.0.1';
  // 토큰은 빈 값·다른 옵션 이름이면 안 된다. 모든 네트워크에 여는 --public은 토큰 없이는 시작하지 않는다.
  const quit = msg => { process.stderr.write(msg + '\n'); process.exit(1); };
  if (tokAt >= 0 && (!token || token.startsWith('--'))) quit('--token 뒤에 비밀말을 적어 주세요.');
  if (isPublic && !token) quit('--public으로 열 때는 --token 비밀말(또는 NEWWORLD_MCP_TOKEN)이 꼭 있어야 합니다. 시작하지 않습니다.');
  if (isPublic && token.length < 16) quit('--public의 토큰은 16자 이상이어야 합니다.');
  if (!token) process.stderr.write('경고: 토큰 없이 이 컴퓨터(127.0.0.1)에서만 엽니다. 터널로 바깥에 열 때는 --token을 붙이세요.\n');
  const { timingSafeEqual } = await import('crypto');
  const same = (a, b) => { if (typeof a !== 'string') return false; const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
  const isLocal = u => { try { return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(u).hostname); } catch { return false; } };
  const http = await import('http');
  http.createServer((req, res) => {
    // 토큰이 없으면 이 컴퓨터의 프로그램만 받는다: 다른 웹사이트가 브라우저를 거쳐 보내거나(Origin), 이름을 속여 들어오는(Host) 요청을 막는다
    const origin = req.headers.origin;
    if (!token && (!isLocal('http://' + req.headers.host) || (origin != null && !isLocal(origin)))) { res.writeHead(403); return res.end(); }
    const cors = { 'Access-Control-Allow-Origin': token ? '*' : origin || 'null', 'Access-Control-Allow-Headers': 'content-type, authorization, mcp-session-id, mcp-protocol-version', 'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS', 'Access-Control-Expose-Headers': 'mcp-session-id' };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
    const path0 = req.url.split('?')[0];
    if (path0 !== '/mcp' && path0 !== '/') { res.writeHead(404, cors); return res.end(); }
    if (token) {
      const q = new URL(req.url, 'http://x').searchParams.get('token');
      if (!same(req.headers.authorization, 'Bearer ' + token) && !same(q, token)) { res.writeHead(401, { ...cors, 'Content-Type': 'application/json' }); return res.end('{"error":"unauthorized"}'); }
    }
    if (req.method === 'GET') { res.writeHead(405, { ...cors, Allow: 'POST' }); return res.end(); }
    if (req.method === 'DELETE') { res.writeHead(204, cors); return res.end(); }
    if (req.method !== 'POST') { res.writeHead(405, cors); return res.end(); }
    const parts = []; let size = 0;   // 한글이 조각의 경계에서 잘리지 않게, 다 모은 뒤에 글로 바꾼다
    req.on('data', d => { parts.push(d); size += d.length; if (size > 20e6) req.destroy(); });
    req.on('end', async () => {
      let m; try { m = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { res.writeHead(400, cors); return res.end(); }
      const replies = []; const send = r => replies.push(r);
      await Promise.all((Array.isArray(m) ? m : [m]).map(x => handle(x, send)));
      if (!Array.isArray(m) && !isRequest(m)) { res.writeHead(400, { ...cors, 'Content-Type': 'application/json' }); return res.end(JSON.stringify(replies[0])); }
      if (!replies.length) { res.writeHead(202, cors); return res.end(); }
      const sid = req.headers['mcp-session-id'] || (Array.isArray(m) ? m : [m]).some(x => x?.method === 'initialize') ? 'newworld-' + Date.now().toString(36) : null;
      res.writeHead(200, { ...cors, 'Content-Type': 'application/json', ...(sid ? { 'Mcp-Session-Id': req.headers['mcp-session-id'] || sid } : {}) });
      res.end(JSON.stringify(Array.isArray(m) ? replies : replies[0]));
    });
  }).listen(port, host, () => process.stderr.write(`판월드 MCP (HTTP) — http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/mcp${token ? ' (토큰 필요)' : ''}
`));
} else {
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', line => { if (!line.trim()) return; let m; try { m = JSON.parse(line); } catch { return; } if (Array.isArray(m)) m.forEach(x => handle(x)); else handle(m); });
}
