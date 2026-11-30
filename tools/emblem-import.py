"""Replace generic charge sketches with credited, local Game-icons SVG silhouettes.

Run after emblem-parts.py. Runtime remains fully offline and package-free.
"""
import json
import os
import re
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
EM=ROOT/'art'/'emblem'
PARTS=EM/'parts.json'
TREE_URL='https://api.github.com/repos/game-icons/icons/git/trees/82d948812bfe3f269ef8f731dcdb07b08160edc4?recursive=1'
RAW='https://raw.githubusercontent.com/game-icons/icons/82d948812bfe3f269ef8f731dcdb07b08160edc4/'
ALIASES={
 'wolf':'wolf-head','bear':'bear-head','horse':'horse-head','lizard':'lizard-tongue','fish':'circling-fish','whale':'sperm-whale','spider':'spider-alt','rhino':'rhinoceros-horn','lynx':'lynx-head','dog':'jumping-dog','seal':'juggling-seal','stag':'stag-head','crocodile':'croc-jaws','hare':'rabbit',
 'eagle':'eagle-emblem','falcon':'hawk-emblem','peacock':'feather','gull':'seagull','hawk':'eagle-head','kingfisher':'bird-twitter','crane':'heron',
 'dragon':'dragon-head','griffin':'griffin-symbol','sphinx':'greek-sphinx','siren':'mermaid','kraken':'kraken-tentacle','treant':'tree-face','basilisk':'snake-tongue','leviathan':'sea-dragon','golem':'rock-golem','wraith':'ghost','vampire':'vampire-dracula','demon':'devil-mask','serpent':'sea-serpent',
 'pine':'pine-tree','willow':'willow-tree','vine':'vines','seed':'plant-seed','roots':'plant-roots','ivy':'vine-leaf','thistle':'thistle','lily':'trefoil-lily','apple':'shiny-apple','cedar':'pine-tree','berry':'berry-bush',
 'crescent':'concentric-crescents','full_moon':'moon','five_star':'star-formation','constellation':'constellation','comet':'comet-spark','lightning':'heavy-lightning','rainbow':'rainbow-star','dawn':'sunrise','dusk':'sunset','aurora':'aurora-borealis',
 'sword':'broadsword','spear':'spears','axe':'battle-axe','bow':'bow-arrow','arrows':'striking-arrows','hammer':'warhammer','plough':'plow','oar':'paddles','chalice':'jeweled-chalice','horn':'hunting-horn','scroll':'tied-scroll','book':'open-book','needle':'sewing-needle','wheel':'cartwheel','staff':'wizard-staff',
 'tower':'watchtower','pillar':'djed-pillar','pyramid':'great-pyramid','tent':'camping-tent',
 'wings':'angel-wings','braid':'braided','chain':'crossed-chains','broken_chain':'breaking-chain','mask':'carnival-mask',
}
# Keep the carefully composed two-sun/three-moon symbols and geometric runes.
KEEP={'two_suns','three_moons','sun_moon','hippo','otter','antelope','leopard','butterfly','hare','phoenix','crane','peacock','chimera','manticore','behemoth','yeti','roc','cedar','hand','horn'}

def read_url(url):
    req=urllib.request.Request(url,headers={'User-Agent':'NewWorld-art-builder'})
    with urllib.request.urlopen(req,timeout=30) as r:return r.read()

def source_tree():
    cache=EM/'game-icons-tree.json'
    if not cache.exists():cache.write_bytes(read_url(TREE_URL))
    return json.loads(cache.read_text(encoding='utf-8'))

def choose_source(name,paths):
    wanted=ALIASES.get(name,name.replace('_','-'))
    matches=[p for p in paths if Path(p).stem==wanted]
    return sorted(matches,key=lambda p:(0 if p.startswith('delapouite/') else 1,p))[0] if matches else None

def converted(source,raw):
    root=ET.fromstring(raw)
    out=[]
    for child in list(root):
        d=child.get('d','').replace(' ','').lower()
        if d in ('m00h512v512h0z','m00h512v512h-512z') or (d.startswith('m00h512v512') and not child.get('fill')):continue
        for el in child.iter():
            if el.tag.startswith('{'):el.tag=el.tag.split('}',1)[1]
            if 'fill' in el.attrib:el.set('fill','var(--metal)')
            if 'stroke' in el.attrib:el.set('stroke','var(--metal)')
            for key in list(el.attrib):
                if key.startswith('{'):del el.attrib[key]
        out.append(ET.tostring(child,encoding='unicode'))
    if not out:raise ValueError(f'empty icon {source}')
    body='<g transform="translate(14 22) scale(.14)">'+''.join(out)+'</g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120">{body}</svg>\n'

def main():
    data=json.loads(PARTS.read_text(encoding='utf-8'))
    paths=[x['path'] for x in source_tree()['tree'] if x['path'].endswith('.svg')]
    selected={p['id']:choose_source(p['name'],paths) for p in data['charge'] if p['category']!='rune' and p['name'] not in KEEP}
    selected={k:v for k,v in selected.items() if v}
    source_dir=EM/'source-icons'
    def fetch_one(pair):
        id,source=pair
        local=source_dir/source
        local.parent.mkdir(parents=True,exist_ok=True)
        if not local.exists():local.write_bytes(read_url(RAW+source))
        return id,source,local.read_bytes()
    results={}
    with ThreadPoolExecutor(max_workers=12) as pool:
        for future in as_completed([pool.submit(fetch_one,item) for item in selected.items()]):
            try:id,source,raw=future.result();results[id]=(source,raw)
            except Exception as e:print('fetch failed:',e)
    for p in data['charge']:
        if p['id'] not in results:continue
        source,raw=results[p['id']]
        try:
            (EM/p['file']).write_text(converted(source,raw),encoding='utf-8')
            p['source']={'project':'Game-icons.net','author':source.split('/')[0],'icon':Path(source).stem,'license':'CC BY 3.0','url':'https://game-icons.net'}
        except Exception as e:print('convert failed:',p['name'],e)
    PARTS.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (ROOT/'src'/'emblem-catalog.js').write_text('export const EMBLEM_PARTS = '+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
    credited=[p for p in data['charge'] if 'source' in p]
    lines=['# 문양 상징 출처','',f'{len(credited)}개 상징은 Game-icons.net의 SVG를 100×120 좌표계로 맞추고 색상을 바꾸어 사용했습니다. 라이선스는 CC BY 3.0입니다.','', 'Icons made by:']
    by_author={}
    for p in credited:by_author.setdefault(p['source']['author'],[]).append(p['source']['icon'])
    for author,names in sorted(by_author.items()):lines.append(f'- {author}: '+', '.join(sorted(set(names))))
    lines+=['','원본: https://github.com/game-icons/icons/tree/82d948812bfe3f269ef8f731dcdb07b08160edc4','라이선스: https://creativecommons.org/licenses/by/3.0/']
    (EM/'CREDITS.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
    print(json.dumps({'imported':len(credited),'manual':len(data['charge'])-len(credited),'missing_aliases':[p['name'] for p in data['charge'] if p['category']!='rune' and p['id'] not in results and p['name'] not in KEEP]}))

if __name__=='__main__':main()
