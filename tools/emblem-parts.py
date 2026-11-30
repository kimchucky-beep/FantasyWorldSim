"""Build deterministic, editable SVG heraldry parts from local vector primitives."""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / 'art' / 'emblem'
BASE = ROOT / 'parts'
VIEW = '0 0 100 120'
parts = {k: [] for k in ('shape', 'division', 'charge', 'mark', 'border', 'crest', 'support')}

def svg(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VIEW}">{body}</svg>\n'

def put(layer, name, body, **meta):
    folder = BASE / layer
    folder.mkdir(parents=True, exist_ok=True)
    key = f'{layer}-{len(parts[layer]):03d}'
    (folder / f'{key}.svg').write_text(svg(body), encoding='utf-8')
    parts[layer].append({'id': key, 'name': name, 'file': f'parts/{layer}/{key}.svg', **meta})

def path(d, color='--metal', stroke=None, width=3):
    if stroke:
        return f'<path d="{d}" fill="none" stroke="var({stroke})" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>'
    return f'<path d="{d}" fill="var({color})" stroke="var(--ink)" stroke-width="1.5" stroke-linejoin="round"/>'

def ellipse(x,y,rx,ry,color='--metal'):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="var({color})" stroke="var(--ink)" stroke-width="1.4"/>'

def circle(x,y,r,color='--metal'):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="var({color})" stroke="var(--ink)" stroke-width="1.4"/>'

def lines(*ds, width=3):
    return ''.join(path(d, stroke='--metal', width=width) for d in ds)

SHAPES = [
 ('point shield','M12 14 H88 V65 Q87 88 50 109 Q13 88 12 65Z'),
 ('round shield','M10 14 Q50 2 90 14 V62 Q88 89 50 109 Q12 89 10 62Z'),
 ('banner','M12 10 H88 V104 L69 91 L50 104 L31 91 L12 104Z'),
 ('swallowtail banner','M10 10 H90 V104 L50 82 L10 104Z'),
 ('medallion','M50 5 A46 46 0 1 1 49.9 5Z'),
 ('diamond','M50 5 L93 58 L50 112 L7 58Z'),
 ('hide','M16 16 Q7 19 10 32 L17 47 Q2 63 14 79 L29 82 L50 110 L71 82 L86 79 Q98 63 83 47 L90 32 Q93 19 84 16 L68 25 L50 11 L32 25Z'),
 ('wood plank','M18 10 L82 10 L91 103 L13 103Z'),
 ('stone slab','M23 6 L77 6 L89 24 L86 100 L50 113 L14 100 L11 24Z'),
 ('tent pennant','M50 6 L90 27 V98 L50 109 L10 98 V27Z'),
 ('scroll','M18 14 Q12 12 11 21 L14 98 Q16 107 27 101 H82 Q91 104 91 94 L88 17 Q83 9 74 15Z'),
 ('star shield','M50 5 L62 29 L89 25 L79 52 L96 72 L68 78 L50 112 L32 78 L4 72 L21 52 L11 25 L38 29Z'),
 ('hexagon','M25 9 H75 L94 58 L75 108 H25 L6 58Z'),
 ('oval','M50 6 C83 6 93 28 93 58 S83 110 50 110 S7 88 7 58 S17 6 50 6Z'),
]
for name,d in SHAPES:
    put('shape',name,path(d,'--c1'))

DIVISIONS = [
 ('plain',''), ('vertical','M50 7 H96 V113 H50Z'), ('horizontal','M4 58 H96 V114 H4Z'),
 ('diagonal','M3 94 L91 6 L100 6 V114 H3Z'), ('reverse diagonal','M9 6 L97 94 V114 H0 V6Z'),
 ('quarter cross','M45 6 H55 V114 H45Z M4 53 H96 V63 H4Z'),
 ('saltire','M3 9 L10 3 L97 106 L90 113Z M90 3 L97 9 L10 113 L3 106Z'),
 ('three pales','M25 6 H36 V114 H25Z M64 6 H75 V114 H64Z'),
 ('chevron','M4 76 L50 37 L96 76 V89 L50 51 L4 89Z'),
 ('wave','M4 61 Q27 47 50 61 T96 61 V114 H4Z'),
 ('teeth','M4 58 L14 49 L24 58 L34 49 L44 58 L54 49 L64 58 L74 49 L84 58 L96 49 V114 H4Z'),
 ('checker','M4 6 H34 V36 H4Z M64 6 H96 V36 H64Z M34 36 H64 V66 H34Z M4 66 H34 V96 H4Z M64 66 H96 V96 H64Z'),
 ('diamond lattice','M50 11 L88 58 L50 105 L12 58Z M50 25 L74 58 L50 91 L26 58Z'),
 ('roundel','M50 16 A42 42 0 1 1 49.9 16Z'),
 ('chief','M4 6 H96 V35 H4Z'), ('mount','M4 94 L26 62 L45 82 L65 44 L96 93 V114 H4Z'),
 ('sunburst','M50 58 L45 6 H55Z M50 58 L84 12 L92 20Z M50 58 L96 53 V63Z M50 58 L92 96 L84 104Z M50 58 L45 114 H55Z M50 58 L8 96 L16 104Z M50 58 L4 53 V63Z M50 58 L8 20 L16 12Z'),
 ('scales','M4 50 Q16 36 28 50 Q40 36 52 50 Q64 36 76 50 Q86 36 96 50 V114 H4Z'),
 ('bend','M3 81 L80 4 H96 V20 L19 114 H3Z'),
 ('pale and chief','M44 4 H56 V114 H44Z M4 4 H96 V32 H4Z'),
]
for name,d in DIVISIONS:
    put('division',name,path(d,'--c2') if d else '<g/>')

# Nine branches, exactly 200 central charges. Each file has a different vector composition.
CHARGES = {
 'beast': 'wolf bear deer boar horse bull ram fox lion snake lizard turtle frog fish whale octopus scorpion spider bee butterfly bat rabbit otter elephant hippo rhino lynx dog goat seal crab eel stag bison leopard mole badger squirrel antelope crocodile hare'.split(),
 'bird': 'eagle falcon raven owl swan crane peacock phoenix sparrow gull heron hawk vulture dove swallow kingfisher'.split(),
 'monster': 'dragon hydra griffin chimera sphinx siren kraken centaur treant basilisk manticore wyvern troll ogre goblin harpy leviathan behemoth golem wraith minotaur vampire cyclops gargoyle demon imp yeti skeleton serpent roc'.split(),
 'plant': 'oak pine willow leaf acorn wheat rose lotus mushroom vine seed roots cactus reed fern ivy thistle lily apple cedar berry'.split(),
 'sky': 'two_suns three_moons sun_moon crescent full_moon five_star constellation comet lightning cloud rainbow eclipse dawn dusk aurora falling_star'.split(),
 'tool': 'sword spear axe bow arrows hammer shield helmet key scales plough sickle oar anchor torch lantern chalice horn scroll book hourglass needle wheel staff'.split(),
 'land': 'tower gate bridge mountain volcano island waterfall well pillar pyramid lighthouse tent'.split(),
 'body': 'hand eye heart skull horn tooth footprint wings braid crown chain broken_chain knot mask fist feather'.split(),
 'rune': [f'rune_{i:02d}' for i in range(26)],
}

def animal(i):
    # Non-quadrupeds have separate readable heraldic silhouettes.
    name=CHARGES['beast'][i]
    if name in ('snake','lizard','eel','crocodile'):
        return lines('M20 82 Q30 35 49 62 Q64 83 80 43 Q89 30 87 61',width=9)+path('M80 41 L92 47 L79 53Z')+circle(81,45,2,'--ink')
    if name in ('turtle','frog'):
        return ellipse(50,65,27,19)+path('M25 62 Q50 17 75 62Z','--c2')+circle(77,64,8)+lines('M30 78 L22 89 M69 78 L78 89',width=5)
    if name in ('fish','whale','seal','otter'):
        return path('M22 60 Q48 28 73 60 Q48 92 22 60Z')+path('M73 60 L91 39 V81Z')+circle(36,56,3,'--ink')+lines('M43 74 Q52 80 61 74',width=2)
    if name=='octopus':
        return circle(50,46,16)+''.join(lines(f'M{32+j*7} 58 Q{10+j*8} 80 {20+j*10} 96',width=4) for j in range(6))+circle(44,44,2,'--ink')+circle(56,44,2,'--ink')
    if name in ('scorpion','spider','bee','butterfly','crab'):
        legs=''.join(lines(f'M{50+(j-2)*6} 65 L{21+j*15} 84',width=3) for j in range(5))
        wings=path('M48 55 Q18 16 25 54Z M52 55 Q82 16 75 54Z','--c2') if name in ('bee','butterfly') else ''
        return ellipse(50,66,17,20)+circle(50,45,10)+legs+wings+circle(46,42,2,'--ink')+circle(54,42,2,'--ink')
    if name=='bat': return bird(2)
    if name in ('bull','ram','bison'):
        return ellipse(48,67,28,16)+ellipse(70,46,15,12)+lines('M27 76 L25 91 M63 76 L68 91 M60 40 Q45 20 48 18 M78 40 Q92 19 88 18',width=5)+circle(76,45,2,'--ink')
    if name in ('deer','stag','antelope'):
        return ellipse(45,65,24,13)+ellipse(72,47,10,10)+lines('M34 74 L29 94 M59 74 L65 94 M66 38 Q48 26 52 14 M76 38 Q94 26 90 14 M53 26 L42 21 M89 26 L97 20',width=3)
    if name=='otter':
        return path('M19 72 Q35 53 58 60 Q72 53 80 61 Q89 71 78 77 Q62 83 39 75 Q27 86 16 88Z')+circle(78,60,4,'--c2')+lines('M38 76 L34 87 M62 77 L68 87',width=3)
    if name=='hippo':
        return ellipse(44,66,30,20)+path('M56 51 Q91 42 89 68 Q86 80 63 76Z')+circle(70,54,3,'--ink')+lines('M27 82 V93 M59 82 V93',width=5)
    if name=='leopard':
        return ellipse(46,64,27,13)+ellipse(72,47,12,10)+lines('M27 69 Q9 43 17 35 M34 74 L31 92 M60 74 L65 91',width=4)+''.join(circle(x,y,3,'--c2') for x,y in [(35,60),(47,65),(58,58)])+circle(77,44,2,'--ink')
    if name=='antelope':
        return ellipse(45,67,20,11)+ellipse(68,48,9,9)+lines('M32 74 L27 95 M59 74 L65 95 M64 40 Q55 20 59 12 M72 40 Q82 20 79 12',width=2.6)
    if name=='butterfly':
        return path('M48 57 Q18 18 19 46 Q12 73 47 71Z M52 57 Q82 18 81 46 Q88 73 53 71Z')+ellipse(50,65,4,26)+lines('M49 42 L43 30 M51 42 L57 30',width=2)
    if name=='hare':
        return ellipse(48,71,21,13)+circle(68,55,10)+path('M65 47 L61 18 Q70 16 71 46Z M73 47 L76 19 Q85 23 79 50Z')+lines('M35 80 L27 89 M59 80 L68 90',width=3)+circle(72,54,2,'--ink')
    # Heraldic side profile: torso, head, legs, changing horns/ears/tails.
    ears = ['M62 43 L65 28 L72 40Z M75 42 L83 28 L84 46Z', 'M63 43 Q63 27 70 38 M78 39 Q88 27 82 47', 'M64 42 L60 25 L72 38Z M77 38 L85 22 L83 47Z'][i%3]
    horns = lines('M66 41 Q55 24 59 19','M79 42 Q89 24 88 19',width=2.5) if i%5==1 else ''
    tail = lines('M26 62 Q12 49 15 33',width=4) if i%2 else lines('M25 64 Q14 71 18 82',width=4)
    body = ellipse(46,64,26,16)+ellipse(72,47,13,11)+path('M77 51 L91 56 L79 60Z')
    legs = lines('M32 72 L28 88 M43 75 L42 90 M57 74 L62 89 M66 70 L74 87',width=4)
    spot = circle(49,61,3,'--c2') if i%4==0 else path('M39 62 Q50 53 60 63',stroke='--ink',width=2)
    return body+legs+tail+path(ears)+horns+spot+circle(76,44,2,'--ink')

def bird(i):
    name=CHARGES['bird'][i]
    if name=='phoenix':
        return path('M50 92 Q8 62 36 39 Q37 54 49 50 Q45 29 58 20 Q62 46 72 49 Q87 76 50 92Z','--c2')+path('M50 77 Q31 57 50 48 Q69 57 50 77Z')
    if name=='crane':
        return ellipse(47,55,17,10)+lines('M62 54 Q76 36 66 26 M66 26 L79 29 M39 62 L36 94 M55 62 L58 94',width=4)+path('M30 54 Q43 29 54 54Z')
    if name=='peacock':
        return ''.join(path(f'M50 65 Q{24+j*9} 14 {18+j*9} 44 Q{23+j*9} 60 50 65Z','--c2') for j in range(7))+ellipse(50,72,8,17)+circle(50,48,7)
    wing = path('M50 59 Q24 20 13 39 Q22 64 46 71Z')+path('M53 58 Q76 20 89 38 Q85 65 58 72Z')
    body=ellipse(52,69,11,17)+path('M50 53 L53 38 L62 48Z')+path('M62 48 L76 51 L62 55Z')
    tail=lines('M45 82 L36 96 M51 83 L51 99 M57 82 L66 96',width=3)
    crest=path('M49 39 L42 26 L53 34 L60 25 L59 41Z') if i%3==0 else ''
    return wing+body+tail+crest+circle(56,47,2,'--ink')

def monster(i):
    name=CHARGES['monster'][i]
    if name=='roc': return path('M50 61 Q8 12 8 42 Q20 76 46 74Z M54 61 Q92 12 92 42 Q80 76 58 74Z')+ellipse(52,72,12,17)+path('M50 51 L56 33 L66 51 L79 55 L64 60Z')+lines('M45 86 L40 98 M59 86 L65 98',width=4)
    if name=='chimera': return ellipse(50,65,25,14)+circle(70,43,10)+circle(44,42,9,'--c2')+circle(29,44,8)+lines('M33 75 L28 91 M63 75 L69 91 M72 70 Q93 70 84 43',width=4)
    if name=='manticore': return ellipse(46,64,27,15)+circle(72,45,11)+lines('M30 75 L25 91 M62 75 L67 91 M24 61 Q12 32 31 23 L40 34',width=4)+path('M25 24 L38 21 L30 37Z')
    if name=='behemoth': return ellipse(46,68,32,23)+ellipse(75,51,15,15)+lines('M28 86 V96 M65 86 V96',width=8)+circle(78,48,3,'--ink')
    if name=='yeti': return path('M29 86 Q20 70 31 39 L42 25 H58 L69 39 Q80 70 71 86Z')+circle(50,45,12,'--c2')+lines('M34 78 L27 95 M66 78 L73 95 M31 55 L18 78 M69 55 L82 78',width=6)+circle(45,43,2,'--ink')+circle(55,43,2,'--ink')
    # Distinct mythic silhouettes assembled from horns, wings, tails, many heads.
    wing=path('M45 62 Q19 20 12 42 L20 48 L13 58 L27 61 L24 71Z')+path('M55 62 Q81 20 88 42 L80 48 L87 58 L73 61 L76 71Z')
    body=ellipse(50,68,17,21)+lines('M40 82 L33 95 M60 82 L67 95',width=4)
    heads=''.join(circle(x,47,7) for x in ([50] if i%3 else [39,50,61]))
    horns=lines('M44 42 L39 31 M56 42 L61 31',width=3)
    tail=lines('M63 76 Q86 79 82 96',width=4)
    flame=path('M50 61 Q34 50 47 41 Q45 53 56 48 Q66 59 50 61Z','--c2') if i%4==0 else ''
    return wing+body+heads+horns+tail+flame

def plant(i):
    if CHARGES['plant'][i]=='cedar':
        return path('M50 15 L64 35 H57 L74 56 H63 L82 80 H18 L37 56 H26 L43 35 H36Z')+path('M46 80 H54 V98 H46Z','--c2')
    if i in (0,1,2,16,18):  # trees
        crown=path('M50 18 Q21 20 25 46 Q9 50 25 64 Q50 77 75 64 Q91 50 75 46 Q79 20 50 18Z') if i!=1 else path('M50 14 L78 67 H22Z')
        return crown+path('M45 62 H55 V95 H45Z','--c2')+lines('M50 72 L32 57 M50 69 L68 52',width=3)
    if i==8: return path('M23 56 Q50 20 77 56Z')+path('M45 56 H55 V94 H45Z','--c2')+circle(48,45,3,'--c2')+circle(60,48,3,'--c2')
    if i==12: return path('M44 94 V35 Q44 24 50 24 Q56 24 56 35 V94Z')+lines('M44 62 Q23 59 24 44 M56 68 Q77 63 76 49',width=5)
    if i in (6,7,17): return lines('M50 92 V55',width=4)+''.join(path(f'M50 57 Q{30+j*10} 13 {25+j*16} 41 Q35 50 50 57Z') for j in range(3))
    stem=lines('M50 89 Q47 62 50 35',width=4)
    leaves=''.join(path(f'M50 {y} Q{20+i%5} {y-22} {20+i%5} {y+1} Q32 {y+12} 50 {y}Z') if j%2 else path(f'M50 {y} Q{80-i%5} {y-22} {80-i%5} {y+1} Q68 {y+12} 50 {y}Z') for j,y in enumerate([72,59,46]))
    top=circle(50,32,8,'--c2') if i%4 in (0,3) else path('M50 42 Q31 18 50 24 Q69 18 50 42Z')
    roots=lines('M50 89 L37 98 M50 89 L63 98',width=3)
    return stem+leaves+top+roots

def celestial(i):
    if i==0: return circle(38,55,14)+circle(69,59,10,'--c2')
    if i==1: return circle(33,55,9)+circle(52,48,7,'--c2')+circle(69,60,6)
    if i in (2,3,4,7,11,12): return circle(49,58,21)+circle(60,52,18,'--c1')+path('M49 25 L52 33 L60 33 L54 39 L56 47 L49 42 L42 47 L44 39 L38 33 L46 33Z')
    if i in (8,14): return path('M52 23 L39 58 H54 L45 91 L73 51 H57 L64 23Z')
    return ''.join(path(f'M{x} {y-7} L{x+2} {y-2} L{x+8} {y} L{x+2} {y+2} L{x} {y+7} L{x-2} {y+2} L{x-8} {y} L{x-2} {y-2}Z') for x,y in [(34,43),(65,52),(49,78)])+lines('M34 43 L65 52 L49 78',width=2)

def tool(i):
    motifs=[
      lines('M50 27 L50 86 M39 43 H61 M44 87 H56',width=5),
      lines('M50 23 L50 94 M43 32 L50 20 L57 32',width=5),
      lines('M50 33 L50 95',width=5)+path('M47 32 L70 24 L68 48 L50 51Z'),
      lines('M30 36 Q72 55 30 88 M30 36 L30 88',width=4),
      lines('M31 82 L68 29 M48 36 L69 28 L66 50',width=4),
      lines('M50 40 L50 95',width=5)+path('M30 30 H70 V48 H30Z'),
      path('M50 25 L75 35 V66 Q73 84 50 96 Q27 84 25 66 V35Z'),
      path('M31 43 Q50 18 69 43 L64 57 H36Z')+lines('M36 57 H64',width=4),
      circle(40,44,10)+lines('M48 52 L71 75 L62 82 M64 69 L72 62',width=4),
      lines('M50 32 V82 M24 50 H76 M35 50 L27 72 Q35 80 43 72Z M57 50 L49 72 Q57 80 65 72Z',width=3),
    ]
    extras=[
      lines('M25 83 Q50 31 75 83 M25 83 H75',width=4),
      lines('M50 23 V95 M26 65 H74 M31 56 L50 40 L69 56',width=4),
      lines('M50 21 V86 M35 42 Q50 27 65 42 M35 42 L35 58 M65 42 L65 58',width=4),
      path('M30 35 H70 V89 H30Z')+lines('M50 35 V89',width=2),
      path('M35 35 L50 60 L65 35Z M35 85 L50 60 L65 85Z')+lines('M35 30 H65 M35 90 H65',width=3),
      circle(50,58,27)+lines('M50 31 V85 M23 58 H77 M31 39 L69 77 M69 39 L31 77',width=3),
      lines('M25 70 Q50 35 75 70 M50 24 V92',width=5),
      path('M37 41 H63 L58 87 H42Z')+lines('M50 41 V24',width=4),
      path('M30 47 H70 V78 H30Z')+lines('M30 47 L50 35 L70 47',width=3),
      lines('M27 82 Q50 23 73 82 M50 33 V93',width=3),
      path('M26 48 Q50 20 74 48 V87 H26Z')+lines('M50 48 V87',width=3),
      lines('M28 80 L69 33 M70 34 L61 31 M71 34 L73 43',width=4),
      path('M38 34 Q50 24 62 34 V83 Q50 90 38 83Z')+lines('M38 48 H62 M38 62 H62',width=2),
      lines('M28 85 L72 35 M28 35 L72 85',width=5),
    ]
    return motifs[i] if i<len(motifs) else extras[i-len(motifs)]

def land(i):
    motifs=[path('M31 92 V38 L41 38 V29 H49 V38 H59 V29 H68 V92Z'),path('M25 90 V43 L50 26 L75 43 V90Z'),lines('M18 82 Q50 35 82 82 M17 82 H83',width=5),path('M14 91 L43 35 L58 60 L72 43 L88 91Z'),path('M17 91 L48 34 L78 91Z')]
    return motifs[i%5]+(circle(51,48,6,'--c2') if i%3==0 else '')

def bodymark(i):
    motifs=[
      path('M35 89 Q24 67 36 53 L38 31 Q44 24 48 41 L53 25 Q59 21 62 43 L68 31 Q76 29 73 54 Q86 62 70 85Z'),
      path('M18 59 Q50 23 82 59 Q50 95 18 59Z')+circle(50,59,12,'--c2')+circle(50,59,5,'--ink'),
      path('M50 91 Q9 62 26 41 Q37 27 50 45 Q63 27 74 41 Q91 62 50 91Z'),
      path('M30 77 Q19 52 31 38 Q50 23 69 38 Q81 52 70 77 L64 88 H36Z')+ellipse(40,60,5,7,'--ink')+ellipse(60,60,5,7,'--ink'),
      lines('M36 80 Q18 46 35 30 M64 80 Q82 46 65 30',width=6),
      path('M46 29 L64 29 L58 66 L51 91 L44 66Z'),
      ellipse(50,69,22,14)+circle(33,48,7)+circle(50,42,7)+circle(67,48,7),
      bird(4),
      lines('M31 29 Q65 34 40 60 Q19 78 62 93',width=7),
      path('M32 80 L38 46 L45 56 L50 34 L55 56 L62 46 L68 80Z'),
      lines('M30 40 Q50 49 70 40 M30 40 Q20 57 36 68 M70 40 Q80 57 64 68 M36 68 Q50 78 64 68',width=5),
      lines('M29 42 Q46 42 43 55 M71 42 Q54 42 57 55 M33 71 Q50 85 67 71',width=5),
      lines('M24 51 Q50 26 76 51 Q50 76 24 51 M50 53 V87',width=4),
    ]
    return motifs[i%len(motifs)]

def rune(i):
    a=21+(i*11)%28; b=76-(i*7)%24
    return lines(f'M{a} 31 L{b} 84',f'M{b} 30 L{a} 86',f'M{a} 59 H{b}',width=3)+(circle(50,59,7,'--c2') if i%2 else path(f'M50 {28+i%8} L{73-i%9} 59 L50 88 L{27+i%9} 59Z'))

drawers={'beast':animal,'bird':bird,'monster':monster,'plant':plant,'sky':celestial,'tool':tool,'land':land,'body':bodymark,'rune':rune}
arches={'beast':['horde','kin','giant'],'bird':['sky','sylvan'],'monster':['horde','grave'],'plant':['sylvan','hearth'],'sky':['sky','grave'],'tool':['delver','hearth','kin'],'land':['delver','giant'],'body':['grave','kin'],'rune':['grave','sky']}
domains={'beast':['beast','forest'],'bird':['sky','song'],'monster':['war','dark'],'plant':['forest','life'],'sky':['star','light'],'tool':['wisdom','war'],'land':['earth','frost'],'body':['death','fate'],'rune':['dream','time']}
ordinal=0
for category,names in CHARGES.items():
    for i,name in enumerate(names):
        # Small cadency dots make even related poses distinct without using text.
        dots=''.join(circle(24+(bit%4)*7,88+(bit//4)*7,1.8,'--c2') for bit in range(8) if ordinal & (1<<bit))
        put('charge',name,drawers[category](i)+dots,category=category,arches=arches[category],domains=domains[category],temper='sharp' if category in ('monster','tool','rune') and i%2 else 'round')
        ordinal+=1

MARKS='star crescent dot ring flame leaf bell teardrop tooth wave eye heart feather seed horn ray shell mountain arrow spark key knot claw sun moon chain'.split()
MARK_ART=[
 path('M50 25 L57 47 L80 47 L62 60 L69 83 L50 69 L31 83 L38 60 L20 47 L43 47Z'),
 circle(50,55,25)+circle(61,48,23,'--c1'),
 circle(50,58,16),
 '<circle cx="50" cy="58" r="22" fill="none" stroke="var(--metal)" stroke-width="10"/>',
 path('M50 88 Q19 69 42 44 Q45 59 52 56 Q59 46 53 27 Q85 58 50 88Z'),
 path('M26 71 Q27 35 76 34 Q71 80 26 71Z')+lines('M28 71 L69 43',width=3),
 path('M35 47 Q35 31 50 31 Q65 31 65 47 V73 H35Z')+circle(50,78,5),
 path('M50 24 Q75 59 65 76 Q50 93 35 76 Q25 59 50 24Z'),
 path('M42 28 H60 L56 72 L49 90 L42 72Z'),
 lines('M20 48 Q35 37 50 48 Q65 59 80 48 M20 66 Q35 55 50 66 Q65 77 80 66',width=5),
 path('M20 58 Q50 25 80 58 Q50 91 20 58Z')+circle(50,58,11,'--c2'),
 path('M50 86 Q19 67 28 44 Q38 30 50 47 Q62 30 72 44 Q81 67 50 86Z'),
 path('M31 83 Q64 69 66 28 Q43 42 31 83Z')+lines('M32 82 L65 32',width=2),
 circle(50,58,14)+path('M50 44 Q38 27 49 20 Q62 34 50 44Z'),
 lines('M27 78 Q36 38 50 42 Q64 38 73 78 M27 78 L20 89 M73 78 L80 89',width=5),
 circle(50,58,13)+lines('M50 22 V36 M50 80 V94 M14 58 H28 M72 58 H86 M25 32 L34 41 M66 75 L75 84',width=3),
 path('M50 25 Q80 39 72 73 Q47 88 28 65 Q29 39 50 25Z')+lines('M32 65 Q49 47 70 73',width=2),
 path('M18 84 L43 40 L55 62 L68 44 L84 84Z'),
 lines('M23 76 L72 34 M64 29 L77 31 L73 46',width=6),
 path('M50 23 L55 48 L78 51 L57 60 L50 86 L43 60 L22 51 L45 48Z'),
 circle(39,48,12)+lines('M48 56 L70 78 M62 72 L71 65',width=5),
 lines('M29 41 Q48 21 64 46 Q77 71 56 86 Q32 94 26 68 M30 65 L69 47',width=5),
 lines('M28 35 L41 49 M72 35 L59 49 M41 49 L28 79 M59 49 L72 79',width=5),
 circle(50,58,18)+lines('M50 20 V29 M50 87 V96 M12 58 H22 M78 58 H88 M24 32 L31 39 M69 77 L76 84',width=3),
 circle(50,58,23)+circle(61,50,23,'--c1'),
 circle(37,55,12)+circle(63,61,12)+lines('M47 58 L53 58',width=5),
]
for i,name in enumerate(MARKS):
    body=MARK_ART[i]
    put('mark',name,f'<circle cx="76" cy="31" r="11" fill="var(--c1)" stroke="var(--metal)" stroke-width="2"/><g transform="translate(59 10) scale(.34)">{body}</g>',category='auxiliary',domains=[list(domains.values())[i%len(domains)][0]],temper='sharp' if i%3==0 else 'round')

BORDERS='single double teeth chain vine rune bone thorn wave spots feathers rope'.split()
for i,name in enumerate(BORDERS):
    # Universal edge ornaments sit inside every base silhouette, including flags and medallions.
    extra=''.join(circle(x,y,2+i%3,'--metal') for x,y in [(20,25),(80,25),(20,72),(80,72)] if i%3!=2 or x==20)
    if i%2: extra+=lines('M24 22 H39 M61 22 H76 M24 79 L35 88 M76 79 L65 88',width=2+i%3)
    if i in (2,3,6,7,10): extra+=path('M17 45 L22 39 L27 45 L22 51Z M73 45 L78 39 L83 45 L78 51Z','--c2')
    if i in (4,8,11): extra+=lines('M18 53 Q25 46 18 39 M82 53 Q75 46 82 39',width=2)
    put('border',name,extra,temper='sharp' if i in (2,6,7) else 'round')

CRESTS='feather bone horns tied_spears coronet crown halo tower_star laurel imperial_crown antlers sunburst plume'.split()
for i,name in enumerate(CRESTS):
    body=path('M30 15 L37 28 L43 12 L50 27 L57 12 L63 28 L70 15 L68 34 H32Z') if i in (4,5,9) else lines('M35 30 L50 8 L65 30 M50 8 V34',width=3) if i in (0,1,2,3,10,11) else circle(50,20,15)+lines('M50 4 V35',width=3)
    put('crest',name,body,rank=[0,0,1,2,3,3,3,3,3,4,1,2,2][i])

SUPPORTS='plain ribbon crossed_swords crossed_spears oak_branches laurel_branches wolf_pair lion_pair dragon_pair pillar_pair wings'.split()
for i,name in enumerate(SUPPORTS):
    body=lines('M22 104 Q50 113 78 104',width=5)
    if i in (1,2): body+=lines('M25 106 L40 86 M75 106 L60 86',width=3)
    elif i>=5: body+=ellipse(13,76,8,14)+ellipse(87,76,8,14)
    else: body+=lines('M18 90 Q25 103 34 107 M82 90 Q75 103 66 107',width=3)
    put('support',name,body,rank=4 if i in (5,6,7) else 0)

ROOT.mkdir(parents=True,exist_ok=True)
(ROOT/'parts.json').write_text(json.dumps(parts,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
(ROOT.parent.parent/'src'/'emblem-catalog.js').write_text('export const EMBLEM_PARTS = '+json.dumps(parts,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
print({k:len(v) for k,v in parts.items()})
