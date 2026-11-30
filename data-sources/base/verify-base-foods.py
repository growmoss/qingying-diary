"""Independent read-only checks against raw TFDA rows and app data.
Writes a human-readable test report only when --save-report is supplied.
"""
import json, zipfile, pathlib, collections, hashlib, sys
root=pathlib.Path(__file__).resolve().parents[2]
base=root/'data-sources/base'
with zipfile.ZipFile(base/'tfda-food-nutrients-2026-11-30.json.zip') as z:
    rows=json.loads(z.read('20_5.json').decode('utf-8-sig'))
source={r['整合編號'].lower():r for r in rows if r['分析項']=='熱量'}
foods=json.loads((root/'src/data/base-foods.json').read_text(encoding='utf-8'))
trace=json.loads((base/'provenance.json').read_text(encoding='utf-8'))
assert len(source)==len(foods)==len(trace)==2213
assert len({f['id'] for f in foods})==2213
for food in foods:
    r=source[food['id'].removeprefix('tfda-')]
    assert r['含量單位']=='kcal'
    assert food['kcalPer100g']==float(r['每100克含量'].strip())
    assert food['kcalPerServing']==food['kcalPer100g']
    assert food['servingGrams']==100
    assert len(food['name'])<=140
    assert r['樣品名稱'] in food['aliases']
    assert food['source']['url'].startswith('https://')
    assert food['source']['accessedAt']=='2026-11-30'
for t in trace:
    r=rows[t['sourceRowOneBased']-1]
    assert r['整合編號']==t['sourceId']
    assert r['分析項']=='熱量'
    assert r['每100克含量']==t['sourceValueVerbatim']
    assert r['含量單位']==t['sourceUnit']
queries=['鸡蛋','玉米','大米','稻米','米饭','土豆','红薯','牛奶','豆腐','牛肉','猪肉','虾仁','水饺','小笼包','馒头','葱油饼','广东粥','蚵仔煎','可乐','奶茶','西兰花','酸奶','苹果']
search={q:[f['id'] for f in foods if q in f['name'] or any(q in a for a in f['aliases'])] for q in queries}
assert all(search.values()), {q:ids for q,ids in search.items() if not ids}
examples=['tfda-a0550601','tfda-k0111101','tfda-r2400201','tfda-r2301101','tfda-r0100101','tfda-r0200201','tfda-r3000301','tfda-l01021']
report={
    'status':'passed','checkedFoods':len(foods),'checkedProvenanceRows':len(trace),
    'sourceUnits':dict(collections.Counter(r['含量單位'] for r in source.values())),
    'basis':'每100克含量','missingFilledWithZero':False,
    'legitimateSourceZeroKcalFoods':[f['id'] for f in foods if f['kcalPer100g']==0],
    'searchCoverage':{q:len(ids) for q,ids in search.items()},
    'examples':[{k:f[k] for k in ['id','name','category','kcalPer100g']} for i in examples for f in foods if f['id']==i],
    'outputSha256':hashlib.sha256((root/'src/data/base-foods.json').read_bytes()).hexdigest(),
}
text=json.dumps(report,ensure_ascii=False,indent=2)+'\n'
if '--save-report' in sys.argv:
    (base/'validation-report.json').write_text(text,encoding='utf-8')
print(text)
