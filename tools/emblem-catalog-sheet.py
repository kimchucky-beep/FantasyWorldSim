"""Visual QA sheet for every central charge, without external packages."""
import html
import json
from pathlib import Path

root=Path(__file__).resolve().parent.parent/'art'/'emblem'
data=json.loads((root/'parts.json').read_text(encoding='utf-8'))
cards=[]
for p in data['charge']:
    icon=(root/p['file']).read_text(encoding='utf-8').replace('<svg ', '<svg class="charge" ')
    cards.append(f'<article>{icon}<small>{html.escape(p["category"])} · {html.escape(p["name"])}</small></article>')
doc='''<!doctype html><html lang="ko"><meta charset="utf-8"><title>중심 상징 검수</title><style>
body{background:#151b24;color:#eee;font-family:system-ui;margin:20px}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}
article{background:#263143;border-radius:7px;text-align:center;padding:5px;--c1:#23404d;--c2:#8bc9ae;--metal:#f1d58a;--ink:#18232f}
svg{width:88px;height:106px}small{display:block;font-size:11px;color:#c5d5e3}
</style><h1>중심 상징 202종</h1><main>'''+''.join(cards)+'</main></html>'
out=root/'catalog.html';out.write_text(doc,encoding='utf-8');print(out)
