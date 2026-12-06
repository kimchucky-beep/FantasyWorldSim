// 불멸자의 개성과 인물 특징: 영역·성정·선악·관계·상처·사랑에서 결정적으로 엮어 낸 인물 소개
import { activeImmWounds, healedImmWounds } from './immwounds.js';
import { G, yearText } from './state.js';
import { DOMAIN } from './data.js';
import { hashStr } from './rng.js';
import { josa } from './lang.js';
import { MOTIVES } from './gods.js';

const pick = (im, salt, arr) => arr[hashStr(im.id + ':' + salt + ':' + (G.S?.seed || '')) % arr.length];

// 영역마다의 생김새·기운·좋아하는 것·싫어하는 것
const LOOK = {
  sea: { look: ['파도처럼 일렁이는 머리칼과 소금기 어린 푸른 눈', '물빛 비늘이 목덜미를 따라 돋은 키 큰 형상', '발밑에서 늘 물이 솟아 젖은 자국을 남기는 이'], aura: '가까이 서면 먼 바다의 냄새가 난다', love: ['밀물과 썰물', '깊은 곳의 고요', '난파한 배의 노래'], hate: ['바다를 길들이려는 자', '물을 더럽히는 자'] },
  fire: { look: ['불티가 머리칼 사이로 날리는 붉은 피부의 형상', '눈동자에 늘 작은 불꽃이 타는 이', '그림자마저 붉게 일렁이는 거구'], aura: '그가 지나간 자리의 돌은 한참 동안 뜨겁다', love: ['대장간의 소리', '처음 피운 불', '겁 없는 이'], hate: ['식어 버린 마음', '불을 두려워해 숨는 자'] },
  earth: { look: ['바위를 깎아 만든 듯한 단단한 몸', '어깨에 이끼와 수정이 자란 형상', '걸음마다 땅이 낮게 울리는 이'], aura: '그 앞에 서면 발밑이 단단해지는 것을 느낀다', love: ['오래 견디는 것', '광맥의 빛', '참을성 있는 장인'], hate: ['서두르는 자', '산을 함부로 허무는 자'] },
  sky: { look: ['깃털 같은 구름을 두른 가벼운 형상', '등 뒤로 바람이 날개처럼 펼쳐진 이', '하늘빛 눈에 번개가 스치는 이'], aura: '그가 웃으면 바람의 방향이 바뀐다', love: ['높은 곳', '자유롭게 떠도는 이', '폭풍 전의 고요'], hate: ['가두는 것', '날개를 꺾는 자'] },
  wild: { look: ['나무껍질 피부에 잎사귀 머리칼을 늘어뜨린 형상', '발을 디딘 곳마다 풀이 돋는 이', '사슴뿔 같은 가지가 머리에 자란 이'], aura: '그 곁에서는 꽃이 철을 잊고 핀다', love: ['태고의 숲', '자라나는 모든 것', '사냥감에게 감사하는 사냥꾼'], hate: ['숲을 함부로 베는 자', '탐욕'] },
  beast: { look: ['늑대의 눈과 짐승의 송곳니를 지닌 형상', '털가죽을 두르고 맨발로 걷는 사냥꾼', '수많은 짐승의 울음을 목소리에 품은 이'], aura: '그가 나타나면 숲의 짐승들이 고개를 숙인다', love: ['사냥', '무리의 의리', '본능을 믿는 이'], hate: ['약한 짐승을 괴롭히는 자', '무리를 배신하는 자'] },
  death: { look: ['뼈처럼 마른 회색 손가락과 고요한 눈', '얼굴을 가린 잿빛 두건의 형상', '발소리도 숨소리도 없는 이'], aura: '그 곁에서는 모든 소리가 낮아진다', love: ['끝을 받아들이는 이', '정성스러운 장례', '침묵'], hate: ['죽음을 속이려는 자', '죽은 이를 욕보이는 자'] },
  dream: { look: ['반쯤 투명해 뒤의 풍경이 비치는 형상', '눈을 감고도 모든 것을 보는 이', '안개처럼 가장자리가 흐린 이'], aura: '그를 만난 밤에는 누구나 같은 꿈을 꾼다', love: ['잠든 아이', '이루지 못한 소원', '수수께끼'], hate: ['꿈을 비웃는 자', '잠을 빼앗는 자'] },
  time: { look: ['느리게 숨 쉬는 이끼 낀 거인', '주름마다 세월이 새겨진 얼굴', '모래시계처럼 몸속에서 모래가 흐르는 이'], aura: '그와 마주한 이는 한나절이 한순간처럼 흘렀다고 말한다', love: ['기다림', '오래된 약속', '기록하는 이'], hate: ['약속을 저버리는 자', '서두름'] },
  star: { look: ['별빛처럼 빛나는 눈을 가진 키 큰 형상', '머리 위로 작은 별무리가 맴도는 이', '밤하늘을 옷처럼 두른 이'], aura: '그가 있는 곳의 밤은 유난히 맑다', love: ['길을 묻는 여행자', '하늘을 읽는 이', '먼 곳'], hate: ['빛을 가리는 자', '하늘을 모르는 오만'] },
  light: { look: ['금빛 피부에 눈부신 후광을 두른 형상', '그림자가 생기지 않는 이', '새벽빛처럼 따스한 눈의 이'], aura: '그 앞에서는 거짓말이 입에서 나오지 않는다', love: ['정직', '새벽', '어둠 속에서도 등불을 드는 이'], hate: ['거짓', '어둠에 숨는 자'] },
  dark: { look: ['어둠 속에서도 보이는 창백한 얼굴', '그림자가 제멋대로 움직이는 이', '빛을 빨아들이는 검은 옷의 형상'], aura: '그가 다가오면 등불이 하나씩 꺼진다', love: ['비밀', '밤', '누구도 모르는 길'], hate: ['드러내려는 자', '눈부신 것'] },
  war: { look: ['뿔이 난 근육질 형상에 흉터투성이 팔', '피 묻은 칼을 늘 쥐고 있는 이', '함성처럼 쩌렁한 목소리의 이'], aura: '그 곁에 서면 심장이 저절로 빨라진다', love: ['용기', '정면으로 맞서는 적', '전쟁의 노래'], hate: ['겁쟁이', '등 뒤에서 찌르는 자'] },
  wisdom: { look: ['커다란 눈과 긴 손가락을 지닌 작은 형상', '온몸에 글자가 새겨진 이', '늘 두루마리를 품고 다니는 이'], aura: '그와 말을 나누면 오래 잊었던 것이 떠오른다', love: ['물음', '배우려는 이', '오래된 글'], hate: ['무지를 자랑하는 자', '책을 불태우는 자'] },
  frost: { look: ['흰 털로 덮인 거인', '숨결마다 서리가 맺히는 창백한 형상', '얼음 왕관을 쓴 고요한 이'], aura: '그가 머문 땅은 한여름에도 서늘하다', love: ['고요', '견디는 이', '첫눈'], hate: ['성급한 열기', '소란'] },
  life: { look: ['털 없는 매끈한 피부에 어머니 같은 눈매', '손끝에서 새싹이 돋는 이', '심장 소리가 멀리서도 들리는 이'], aura: '그 곁에서는 상처가 빨리 아문다', love: ['갓 태어난 것', '돌보는 이', '봄'], hate: ['생명을 함부로 하는 자', '역병'] },
  fate: { look: ['여섯 손가락으로 실을 잣는 형상', '얼굴이 보는 이마다 다르게 보이는 이', '눈동자에 갈림길이 비치는 이'], aura: '그를 만난 이는 자신이 어디로 가는지 문득 알게 된다', love: ['맹세', '정해진 길을 걷는 용기', '종소리'], hate: ['맹세를 깨는 자', '운명을 비웃는 자'] },
  song: { look: ['목에 울림주머니가 있는 형상', '말할 때마다 화음이 겹쳐 들리는 이', '걸음마다 방울 소리가 나는 이'], aura: '그가 지나간 골짜기에는 메아리가 오래 남는다', love: ['노래', '이야기꾼', '축제'], hate: ['침묵을 강요하는 자', '노래를 금하는 자'] },
};
const TEMPER = {
  kind: { adj: '자비롭다', word: '자비로운', how: ['필멸자의 짧은 삶을 애틋하게 여긴다', '부탁받지 않아도 먼저 손을 내민다', '벌을 내릴 때조차 눈을 감는다'], talk: ['나직하고 따뜻하게 말한다', '이름을 불러 주는 것을 좋아한다'], flaw: '정이 깊어, 떠나보내는 일을 가장 힘들어한다' },
  stern: { adj: '엄격하다', word: '엄격한', how: ['규칙을 무엇보다 무겁게 여긴다', '공을 세운 이에게만 문을 연다', '약속한 것은 반드시 지키고, 남에게도 그것을 요구한다'], talk: ['짧고 단호하게 말한다', '같은 말을 두 번 하지 않는다'], flaw: '용서에 서툴러, 한 번 등을 돌리면 돌아보지 않는다' },
  fickle: { adj: '변덕스럽다', word: '변덕스러운', how: ['어제의 말을 오늘 뒤집는다', '재미있는 것에 끌려 큰일을 잊는다', '선물을 주고는 곧 거두어 간다'], talk: ['웃음을 섞어 수수께끼처럼 말한다', '질문에 질문으로 답한다'], flaw: '그 마음을 믿은 이들이 가장 크게 다친다' },
  cruel: { adj: '잔혹하다', word: '잔혹한', how: ['필멸자를 장난감처럼 다룬다', '자신에게 무릎 꿇지 않는 것을 견디지 못한다', '고통을 시험이라 부른다'], talk: ['낮고 차갑게, 거의 속삭이듯 말한다', '상대의 이름을 부르지 않는다'], flaw: '스스로의 오만이 언젠가 그를 꺾으리라는 예언이 따라다닌다' },
  calm: { adj: '고요하다', word: '고요한', how: ['서두르는 법이 없다', '대부분의 일을 지켜보기만 한다', '한 번 움직이면 오래 남을 일을 한다'], talk: ['말이 드물고, 침묵이 길다', '비유로만 답한다'], flaw: '너무 오래 지켜보기만 하다가, 늦게 움직인 적이 있다' },
};
const LINGER = { early: '세상을 빚는 일을 서둘러 마치고 일찍 물러났다', normal: '맡은 일을 마치자 미련 없이 물러났다', long: '다른 불멸자들이 떠난 뒤에도 오래 세상에 머물렀다', ages: '여러 시대를 거니는 드문 불멸자다' };

export function immCharacter(im) {
  const S = G.S, d = DOMAIN[im.domain], L = LOOK[im.domain] || LOOK.star, T = TEMPER[im.temper] || TEMPER.calm;
  const name = im.name, J = (w, t) => w + josa(w, t);
  const paras = [];
  // 생김새와 기운
  paras.push(`${J(name, '은')} ${d.name}의 ${im.tier ? '권속' : '불멸자'}${im.title ? `, 「${im.title}」${josa(im.title, '이라')} 불린다` : '이다'}. 필멸자들의 노래 속에서 그는 「${pick(im, 'look', L.look)}」의 모습으로 그려진다. ${L.aura}.`);
  // 성정
  const good = im.moral >= 0.3 ? '그 마음은 선한 쪽으로 기울어 있다' : im.moral <= -0.3 ? '그 마음에는 어두운 그늘이 짙다' : '그 마음은 선과 악 어느 쪽에도 쉽게 기울지 않는다';
  paras.push(`성정이 ${T.adj}. ${pick(im, 'how1', T.how)}. ${good}. ${pick(im, 'talk', T.talk)}. 그러나 ${T.flaw}.`);
  // 세상에 내려온 까닭
  if (im.motive && MOTIVES[im.motive]) paras.push(`그가 세상에서 업적을 쌓는 까닭은 「${MOTIVES[im.motive].name}」이다. ${MOTIVES[im.motive].why} 일을 벌이고, 그 뜻이 찰 때까지 손을 놓지 않는다.`);
  // 좋아하는 것·싫어하는 것
  const love = pick(im, 'love', L.love), love2 = pick(im, 'love2', L.love.filter(x => x !== love)) || love, hate = pick(im, 'hate', L.hate);
  paras.push(`그는 ${love}${josa(love, '과')} ${J(love2, '을')} 아끼고, ${J(hate, '을')} 가장 미워한다.`);
  // 머무는 성향과 지금
  const now = { waiting: '아직 세상에 내려오지 않았다', active: '지금도 세상을 거닐고 있다', withdrawn: `지금은 ${im.sanctum ? im.sanctum.kind + '에' : '닿을 수 없는 곳에'} 은거해 세상을 내려다볼 뿐이다`, sealed: '규칙을 어긴 끝에 세상을 지은 이의 손에 봉인되었다', fallen: '주인을 등지고 타락해, 세상에 재앙이 되었다', aiding: '은거를 깨고 한 종족의 곁에 잠시 서 있다' }[im.state];
  paras.push(`${im.linger ? LINGER[im.linger] + '. ' : ''}${J(name, '은')} ${now}.`);
  // 관계
  const bonds = Object.entries(im.bonds || {}).map(([o, b]) => [S.imms[o], b]).filter(([o]) => o);
  const by = k => bonds.filter(([, b]) => b === k).map(([o]) => o.name);
  const rel = [];
  if (im.lord != null) rel.push(`${S.imms[im.lord].name}의 권속으로 빚어졌다`);
  if (by('sibling').length) rel.push(`${by('sibling').join('·')}${josa(by('sibling').slice(-1)[0], '과')} 형제처럼 묶여 있다`);
  if (by('ally').length) rel.push(`${by('ally').join('·')}${josa(by('ally').slice(-1)[0], '과')} 뜻을 함께한다`);
  if (by('rival').length) rel.push(`${by('rival').join('·')}${josa(by('rival').slice(-1)[0], '과')} 서로를 못마땅히 여긴다`);
  if (by('enemy').length) rel.push(`${by('enemy').join('·')}${josa(by('enemy').slice(-1)[0], '과')}는 숙적이다`);
  const servants = S.imms.filter(x => x.lord === im.id).map(x => x.name);
  if (servants.length) rel.push(`${servants.join('·')}${josa(servants.slice(-1)[0], '을')} 권속으로 거느린다`);
  if (rel.length) paras.push(`불멸자들 사이에서 그는 ${rel.join('. 또한 ')}.`);
  // 상처와 사랑
  const w = activeImmWounds(im).map(x => x.what || x), healed = healedImmWounds(im);
  const lost = (im.lost || []).length, lover = im.lover;
  const sc = [];
  if (w.length) sc.push(`몸에는 아직 아물지 않은 상처가 ${w.length}개 있다 — ${w.slice(0, 3).join(', ')}${w.length > 3 ? ' 등' : ''}`);
  if (healed.length) sc.push(`오래 은거하는 동안 아문 옛 상처가 ${healed.length}개 있다`);
  if (lover) sc.push(`지금 ${lover.t === 'h' ? (S.heroes[lover.id]?.name || lover.name) : lover.name}${josa(lover.t === 'h' ? (S.heroes[lover.id]?.name || lover.name) : lover.name, '을')} 사랑하고 있다. 영원을 사는 이가 한 생을 사는 이를 사랑한 것이다`);
  if (lost) sc.push(`지금까지 필멸의 연인을 ${lost}번 떠나보냈다${lost >= 5 ? '. 그래서인지 사랑을 시작할 때마다 먼저 이별을 헤아린다고 한다' : ''}`);
  if (sc.length) paras.push(sc.join('. ') + '.');
  // 필멸자들이 그를 어떻게 기억하는가
  const fa = (S.faiths || []).filter(f => f.deity === im.id), worship = S.nations.filter(n => n.fallen == null && n.faith != null && S.faiths[n.faith].deity === im.id).length;
  const grudge = S.nations.filter(n => n.fallen == null && (n.memory?.['i:' + im.id] || 0) < -20).length, thanks = S.nations.filter(n => n.fallen == null && (n.memory?.['i:' + im.id] || 0) > 20).length;
  const mem = [];
  if (fa.length) mem.push(worship ? `${fa.map(f => f.name).join('·')}의 신으로 섬겨지며, 지금 ${worship}개 나라가 그를 믿는다` : `한때 ${fa.map(f => f.name).join('·')}의 신으로 섬겨졌으나, 지금은 그를 믿는 나라가 없다`);
  if (thanks) mem.push(`${thanks}개 나라가 그의 은혜를 잊지 않았다`);
  if (grudge) mem.push(`${grudge}개 나라가 그에게 원한을 품고 있다`);
  if (mem.length) paras.push(`필멸자들 사이에서 그는 ${mem.join(', ')}.`);
  // 그가 남긴 말
  paras.push(`그가 남겼다는 말: 「${pick(im, 'say', IMM_WORDS[im.temper] || IMM_WORDS.calm)}」`);
  return paras;
}
const IMM_WORDS = {
  kind: ['너희의 짧은 삶이 부럽구나. 매 순간이 처음이니.', '돌아가거라. 너의 사람들이 기다린다.', '울어도 된다. 나도 그랬다.'],
  stern: ['규칙은 나보다 오래되었다. 나도 그것을 따른다.', '네가 여기까지 온 것은 너의 힘이다. 나의 것이 아니다.', '약속은 칼보다 무겁다.'],
  fickle: ['재미있구나. 다음에는 무엇을 가지고 올 테냐?', '어제의 나였다면 너를 돌려보냈을 것이다.', '정답? 그런 것은 지루하다.'],
  cruel: ['감히.', '작은 것이 큰 길을 걸어왔구나.', '무릎을 꿇어라. 그것이 너희의 자리다.'],
  calm: ['…', '바람이 너를 데려왔구나. 바람이 너를 데려가리라.', '기다려라. 모든 것은 제때 온다.'],
};
