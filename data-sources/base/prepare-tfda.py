"""Prepare reviewable source catalogue and full OpenCC t2s conversion cache.
Run prepare-opencc.py first. The importer only needs the generated cache.
"""
import pathlib, json, sys, re, collections
p = pathlib.Path(__file__).parent
sys.path.insert(0, str(p/'conversion-vendor'))
from opencc import OpenCC
converter = OpenCC('t2s')
rows = json.loads((p/'tfda-energy-rows.json').read_text(encoding='utf-8'))
def simp(text):
    return converter.convert(text or '')
texts = sorted(set(r.get(k) or '' for r in rows for k in ['樣品名稱','俗名','內容物描述','食品分類']))
cache = {text:simp(text) for text in texts}
(p/'tfda-zh-hans.json').write_text(json.dumps(cache,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
lines = ['source_id\tcategory\tname\tkcal_per_100g\tdescription']
for r in sorted(rows,key=lambda r: (r['食品分類'],r['整合編號'])):
    lines.append('\t'.join([r['整合編號'],simp(r['食品分類']),simp(r['樣品名稱']),str(r['每100克含量']).strip(),simp(r['內容物描述']).replace('\n',' ')]))
(p/'tfda-food-review.tsv').write_text('\n'.join(lines)+'\n',encoding='utf-8')
print('prepared',len(rows),'foods',len(cache),'language conversions')
