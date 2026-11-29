// 인물의 생김새·성격·대사: 성격과 선악 성향에 따라 말이 달라진다
import { G } from './state.js';
import { R, J } from './chron.js';
import { josa } from './lang.js';
import { hashStr } from './rng.js';

// 같은 인물에게는 늘 같은 것을 고른다
const pickBy = (h, key, arr) => arr[hashStr(h.id + ':' + key + ':' + (G.S.seed || '')) % arr.length];
const ms = m => (m.mercy + m.honesty + m.tolerance + m.honor) / 4;
function voice(h) {
  const t = h.traits || [], m = h.moral;
  if (t.includes('광기 어린')) return 'mad';
  if (t.includes('잔혹한') || m.mercy < -0.45) return 'cruel';
  if (t.includes('교활한') || m.honesty < -0.45) return 'sly';
  if (t.includes('고결한') || m.honor > 0.45) return 'noble';
  if (t.includes('자비로운') || t.includes('온화한') || m.mercy > 0.45) return 'kind';
  if (t.includes('야심 찬') || t.includes('탐욕스러운') || h.stats.amb >= 8) return 'proud';
  if (t.includes('호기심 많은')) return 'curious';
  return ms(m) < -0.2 ? 'cruel' : ms(m) > 0.2 ? 'kind' : 'plain';
}

const LOOKS = ['눈빛이 날카로웠다', '목소리가 낮고 느렸다', '왼쪽 뺨에 오래된 흉터가 있었다', '웃을 때 눈가가 먼저 접혔다', '말수가 적었다', '키가 무리 가운데 가장 컸다', '손이 크고 거칠었다', '늘 낡은 망토를 둘렀다', '머리칼이 일찍 세었다', '한쪽 다리를 조금 절었다', '노래를 잘 불렀다', '걸음이 소리 없이 가벼웠다'];
const CHILD = {
  cruel: ['어릴 적 친구의 개를 빼앗고도 울지 않았다', '어린 시절부터 싸움에서 진 적이 없었고, 진 아이를 끝까지 쫓아갔다'],
  sly: ['어릴 적 어른들의 다툼을 엿듣고 그 말을 이리저리 옮겨 이득을 보았다', '내기에서 한 번도 지지 않았는데, 그 까닭을 아는 이는 없었다'],
  noble: ['어릴 적 약한 아이를 감싸다 크게 다친 적이 있었다', '어린 나이에 한 약속을 열 해 동안 지켰다'],
  kind: ['어릴 적 다친 짐승을 데려와 몰래 돌보았다', '굶는 이웃에게 제 몫의 빵을 내주곤 했다'],
  proud: ['어릴 적 언덕 꼭대기에 올라 「저 너머가 모두 내 것이 되리라」 외쳤다고 한다', '누구에게도 고개를 숙이지 않는 아이였다'],
  curious: ['어릴 적 별을 세다 길을 잃어 사흘 만에 돌아왔다', '무엇이든 뜯어보고 다시 맞추어야 직성이 풀렸다'],
  mad: ['어릴 적부터 아무도 듣지 못하는 목소리와 이야기를 나누었다'],
  plain: ['어린 시절은 남들과 크게 다르지 않았다', '조용한 아이였고, 그것을 눈여겨본 이는 없었다'],
};
export function portrait(h) {
  const S = G.S, sp = S.species[h.sp], v = voice(h);
  const look = [pickBy(h, 'l1', LOOKS), pickBy(h, 'l2', LOOKS)].filter((x, i, a) => a.indexOf(x) === i);
  const st = h.stats;
  const strong = [st.str >= 8 && '힘이 장사였고', st.wis >= 8 && '누구보다 지혜로웠고', st.mag >= 8 && '마력이 깊었고', st.cha >= 8 && '사람을 끄는 힘이 있었고', st.amb >= 8 && '야망이 끝이 없었고'].filter(Boolean);
  return `${J(R.h(h), '은')} ${sp.form ? sp.form.replace(/인간형$/, '모습') + '의 ' : ''}${R.s(sp)}이었다. ${look.length > 1 ? look[0].replace(/다$/, '고') + ', ' + look[1] : look[0]}. ${strong.length ? strong.join(' ').replace(/고$/, '다') + '.' : ''} ${pickBy(h, 'child', CHILD[v])}.`.replace(/\s+/g, ' ');
}

const Q = {
  war: {
    cruel: ['저들의 도시를 불태워라. 울음소리가 우리의 노래가 되리라.', '살려 달라는 말은 듣지 마라. 그 말은 약한 자의 것이다.', '땅은 빼앗는 자의 것이다. 가서 가져와라.'],
    sly: ['우리가 먼저 치지 않으면 저들이 칠 것이다. 그렇게 말해 두어라.', '이 전쟁이 끝나면 모두가 내게 고마워할 것이다.', '저들의 왕은 겁쟁이다. 한 번만 세게 흔들면 된다.'],
    noble: ['우리는 빼앗으러 가는 것이 아니다. 지키러 가는 것이다.', '칼을 뽑되, 무기를 내려놓은 자는 베지 마라.', '이 싸움이 옳지 않다면, 그 죄는 모두 내가 지겠다.'],
    kind: ['내 백성이 피를 흘리지 않을 길이 있었다면 그 길로 갔을 것이다.', '돌아오는 이가 한 명이라도 더 많기를.', '나는 이 전쟁을 원하지 않았다. 그러나 피하지도 않겠다.'],
    proud: ['세상은 이제 우리의 이름을 기억하게 될 것이다.', '저 너머의 땅까지, 모두 우리의 깃발 아래 두겠다.', '왕관 하나로는 모자라다.'],
    curious: ['저들의 땅에는 우리가 모르는 것이 많다. 가서 보자.', '이 전쟁이 끝나면 저들의 책부터 가져와라.'],
    mad: ['들리는가? 산이 우리더러 진군하라 한다!', '피가 부족하다. 신들이 목말라한다.'],
    plain: ['때가 왔다. 진군하라.', '물러설 곳은 없다.'],
  },
  reply: {
    cruel: ['오라. 너희의 뼈로 우리 성벽을 높이 쌓아 주마.'], sly: ['그들이 오게 두어라. 길목마다 덫을 놓아라.'],
    noble: ['우리는 무릎 꿇지 않는다. 그러나 먼저 칼을 뽑지도 않았다.'], kind: ['아이들과 늙은이들을 먼저 산으로 보내라.'],
    proud: ['감히 우리에게? 그 오만을 땅에 묻어 주마.'], curious: ['저들이 왜 오는지부터 알아내라.'], mad: ['드디어! 드디어 오는구나!'], plain: ['성문을 닫아라. 버텨야 한다.'],
  },
  cry: {
    cruel: ['하나도 남기지 마라!'], sly: ['오른쪽 숲으로 돌아라. 정면은 미끼다.'], noble: ['내 뒤를 따르라! 내가 먼저 간다!'], kind: ['살아서 돌아가자. 모두 함께!'],
    proud: ['오늘의 이름은 내 것이다!'], curious: ['저 깃발을 가져와라. 무늬가 궁금하다.'], mad: ['하하, 피다! 피의 비가 내린다!'], plain: ['앞으로!'],
  },
  last: {
    cruel: ['나를 두려워했던 자들아… 이제 숨을 쉬어라.', '후회는… 없다.'], sly: ['이번만은… 계산이 틀렸군.', '내 비밀은 함께 묻어 다오.'],
    noble: ['내 칼을 아이에게 전해 다오. 그 칼로 아무도 해치지 말라고.', '약속은… 지켰다.'], kind: ['울지 마라. 나는 충분히 살았다.', '모두… 돌아갔느냐?'],
    proud: ['내 이름을… 잊지 마라.', '아직… 끝나지 않았는데.'], curious: ['저 너머에는… 무엇이 있을까.'], mad: ['목소리가… 이제야 조용하구나.'], plain: ['고향의 냄새가 나는구나.', '이제 쉬어도 되겠지.'],
  },
  triumph: {
    cruel: ['쓰러진 것들의 머리를 세어라.'], sly: ['이길 줄 알았지. 처음부터.'], noble: ['이긴 것은 내가 아니라, 나를 믿어 준 이들이다.'], kind: ['다친 이부터 돌보아라. 적이든 아군이든.'],
    proud: ['보았느냐? 이것이 나다.'], curious: ['생각보다 쉬웠군. 다음은 무엇이지?'], mad: ['더! 더 많은 적을 데려와라!'], plain: ['끝났다. 집으로 가자.'],
  },
  quest: {
    cruel: ['내가 원하는 것은 내가 가진다.'], sly: ['남들이 못 가는 길이니, 남들이 못 얻는 것이 있겠지.'], noble: ['누군가는 가야 한다. 그렇다면 내가 가겠다.'], kind: ['돌아오지 못하더라도, 누군가에게 도움이 된다면.'],
    proud: ['노래꾼들이 이 길을 노래하게 될 것이다.'], curious: ['궁금해서 견딜 수가 없다.'], mad: ['꿈에서 그곳을 보았다. 나를 부르고 있다.'], plain: ['다녀오겠다.'],
  },
};
export const say = (h, kind) => `「${pickBy(h, kind + (G.S.year % 7), Q[kind][voice(h)] || Q[kind].plain)}」`;
export const sayAny = (h, kind, salt) => `「${pickBy(h, kind + salt, Q[kind][voice(h)] || Q[kind].plain)}」`;

const IMM_SAY = {
  kind: ['너희의 짧은 삶이 부럽구나. 매 순간이 처음이니.', '돌아가거라. 너의 사람들이 기다린다.'],
  stern: ['규칙은 나보다 오래되었다. 나도 그것을 따른다.', '네가 여기까지 온 것은 너의 힘이다. 나의 것이 아니다.'],
  fickle: ['재미있구나. 다음에는 무엇을 가지고 올 테냐?', '어제의 나였다면 너를 돌려보냈을 것이다.'],
  cruel: ['감히.', '작은 것이 큰 길을 걸어왔구나.'],
  calm: ['…', '바람이 너를 데려왔구나. 바람이 너를 데려가리라.'],
};
export const immSay = (im, salt) => `「${IMM_SAY[im.temper][hashStr(im.id + ':' + salt) % IMM_SAY[im.temper].length]}」`;

// 사람들이 그를 어떻게 기억했는가
export function remembered(h) {
  const v = voice(h), s = ms(h.moral);
  if (s > 0.35) return `사람들은 ${J(R.h(h), '을')} 떠올릴 때면 지금도 아이들에게 그의 이야기를 들려준다.`;
  if (s < -0.35) return `${R.h(h)}의 이름은 오래도록 아이들을 겁주는 데 쓰였다.`;
  if (v === 'proud') return `그를 사랑한 이도, 미워한 이도 많았다. 다만 그를 잊은 이는 없었다.`;
  return `그의 이야기는 좋게도 나쁘게도 전해졌다. 진실은 그 사이 어딘가에 있을 것이다.`;
}
export { voice };
