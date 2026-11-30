"""Reproducibly import TFDA government nutrients; offline, Python stdlib only.

python scripts/import-base-foods.py          # rebuild authorized data/evidence
python scripts/import-base-foods.py --check  # zero writes; verify bytes + every row

Raw data is never changed. Conversions use a checked-in OpenCC t2s cache;
prepare-opencc.py + prepare-tfda.py can independently regenerate that cache.
"""
from __future__ import annotations
import argparse
from collections import Counter
from decimal import Decimal, InvalidOperation
import hashlib
import json
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'data-sources/base'
RAW = BASE / 'tfda-food-nutrients-2026-11-30.json.zip'
CACHE = BASE / 'tfda-zh-hans.json'
OUTPUT = ROOT / 'src/data/base-foods.json'
PROVENANCE = BASE / 'provenance.json'
MANIFEST = BASE / 'manifest.json'
ACCESSED = '2026-11-30'
URL = 'https://data.fda.gov.tw/data/opendata/export/20/json'
EXPECTED_RAW_SHA256 = '755d2f0e4a7c1fe80ac0636863117e376773c9342cfd68e7b05e67d81e3c6064'
CATEGORIES = ['主食', '肉蛋鱼', '奶豆类', '蔬菜', '水果', '零食饮品', '调味油脂', '常见菜肴']
CATEGORY_MAP = {
    '穀物類': '主食', '澱粉類': '主食', '肉類': '肉蛋鱼', '蛋類': '肉蛋鱼',
    '魚貝類': '肉蛋鱼', '乳品類': '奶豆类', '豆類': '奶豆类', '蔬菜類': '蔬菜',
    '菇類': '蔬菜', '藻類': '蔬菜', '水果類': '水果', '糕餅點心類': '零食饮品',
    '飲料類': '零食饮品', '堅果及種子類': '零食饮品', '油脂類': '调味油脂',
    '糖類': '调味油脂', '調味料及香辛料類': '调味油脂',
    '加工調理食品及其他類': '常见菜肴',
}
# Editorial UI taxonomy only, not an assertion that frozen products are cooked.
PROCESSED_CATEGORY = {
    'R13': '零食饮品', 'R15': '零食饮品', 'R17': '奶豆类',
    'R18': '主食', 'R19': '主食', 'R20': '主食', 'R24': '主食', 'R46': '主食',
    'R47': '奶豆类', 'R48': '奶豆类', 'R50': '奶豆类', 'R71': '零食饮品',
    'R81': '零食饮品', 'R99': '零食饮品',
}
# Explicit, reviewable SEARCH aliases only. No nutrient values are derived from these.
SEARCH_TERMS = {
    '马铃薯': ['土豆'], '甘薯': ['红薯', '地瓜'], '高丽菜': ['卷心菜', '包菜'],
    '青花菜': ['西兰花'], '花椰菜': ['菜花', '花菜'], '奇异果': ['猕猴桃'],
    '凤梨': ['菠萝'], '鲔鱼': ['金枪鱼'], '鲑鱼': ['三文鱼'],
    '稉米': ['粳米', '大米', '稻米'], '稉型': ['粳型'], '籼米': ['大米', '稻米'],
    '白饭': ['米饭', '白米饭'], '全脂鲜乳': ['全脂牛奶', '牛奶'],
    '低脂鲜乳': ['低脂牛奶'], '乳酪': ['奶酪', '干酪'],
    '浓稠发酵乳': ['酸奶'], '凝态发酵乳': ['酸奶'], '乌龙面': ['乌冬面'],
    '蕃茄': ['番茄', '西红柿'], '番茄': ['西红柿'], '红萝卜': ['胡萝卜'],
    '传统豆腐': ['老豆腐', '北豆腐'], '黄豆': ['大豆'], '冬粉': ['粉丝'],
}


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def encoded(value) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=2) + '\n').encode('utf-8')


def energy(row):
    value = row.get('每100克含量')
    if value is None or str(value).strip().lower() in ('', 'nr', 'na', 'n/a', '-', '--'):
        return None
    try:
        number = Decimal(str(value).strip())
    except InvalidOperation as exc:
        raise ValueError(f"Unrecognized energy at {row['整合編號']}: {value!r}") from exc
    assert number.is_finite() and number >= 0
    if row['含量單位'] == 'kJ':
        number /= Decimal('4.184')
    else:
        assert row['含量單位'] == 'kcal', row
    return int(number) if number == int(number) else float(number)


def state_label(name, description):
    match = re.search(r'样品状态:([^;；]*)', description)
    if match:
        # Keep the source's leading state, not any inferred recipe/cooking state.
        state = re.split(r'[（(]', match.group(1), maxsplit=1)[0].strip(' ,，')
        state = state if 0 < len(state) <= 24 else '源样品状态详见说明'
    elif re.search(r'水煮|蒸|煎|烤|熟|炒|油炸|卤', name):
        state = '烹调状态见品名'
    elif re.search(r'干|粉|脆片|冲泡包', name):
        state = '按品名原态，非冲调后'
    else:
        state = '源样品原态'
    parts = [state]
    # Only reflect explicit preparation. Do not silently apply a waste percentage.
    for word in ('去壳', '去皮', '含皮', '去骨', '去汤', '沥除水分', '取蛋白', '取蛋黄', '取玉米粒'):
        if word in description and word not in state:
            parts.append(word)
    parts.append('可食部')
    return '；'.join(dict.fromkeys(parts))


def build():
    raw = RAW.read_bytes()
    assert sha(raw) == EXPECTED_RAW_SHA256, 'Raw archive differs from acquired snapshot'
    cache_bytes = CACHE.read_bytes()
    cache = json.loads(cache_bytes)
    def simp(value):
        value = value or ''
        assert value in cache, f'Missing reviewed conversion: {value!r}'
        return cache[value]
    with zipfile.ZipFile(RAW) as archive:
        assert archive.namelist() == ['20_5.json']
        member_bytes = archive.read('20_5.json')
    rows = json.loads(member_bytes.decode('utf-8-sig'))
    foods, trace, skipped = [], [], []
    # Similar-looking alternative energy fields are deliberately not substituted.
    source_analysis_items = sorted({row['分析項'] for row in rows if row['含量單位'] == 'kcal'})
    energy_rows = [(index + 1, row) for index, row in enumerate(rows) if row['分析項'] == '熱量']
    assert len({row['整合編號'] for _, row in energy_rows}) == len(energy_rows)
    for row_number, row in energy_rows:
        kcal = energy(row)
        if kcal is None:
            skipped.append({'sourceId': row['整合編號'], 'sourceRow': row_number, 'reason': 'missing energy; never zero-filled'})
            continue
        source_id = row['整合編號']
        name = simp(row['樣品名稱'])
        description = simp(row['內容物描述'])
        label = state_label(name, description)
        display_name = f'{name}（{label}）'
        assert len(display_name) <= 140, display_name
        aliases = [row['樣品名稱'], name, source_id]
        for synonym in re.split(r'[,，、;；]', row.get('俗名') or ''):
            synonym = synonym.strip()
            if synonym:
                aliases.append(synonym)
        aliases.extend(s.strip() for s in re.split(r'[,，、;；]', simp(row['俗名'])) if s.strip())
        for term, additions in SEARCH_TERMS.items():
            if term in name:
                aliases.extend(additions)
                aliases.extend(name.replace(term, alternative) for alternative in additions)
        if source_id.startswith('K01'):
            aliases.append('鸡蛋')
        category = PROCESSED_CATEGORY.get(source_id[:3], CATEGORY_MAP[row['食品分類']])
        unit_note = '源热量单位kcal，未换算。' if row['含量單位'] == 'kcal' else '源热量单位kJ，除以4.184换算为kcal。'
        note = (
            f"台湾食品营养成分资料集；整合编号 {source_id}，原始JSON第{row_number}条（从1计数），分析项“熱量”，字段“每100克含量”。"
            + unit_note + '每100克按该样品前处理后的可食部分，不是每100毫升；未将废弃率再乘入数值。'
            '100克参考份为本应用统一编辑示例，不是官方单份或建议食用量。'
            f'原名：{row["樣品名稱"]}。原内容物描述：{row.get("內容物描述") or "未提供"}。'
            f'简体说明：{description or "未提供，勿推断生熟/干湿"}。'
            '品名与说明经OpenCC t2s繁简转换；通用搜索别名和应用类别为编辑整理，非官方等价认定。'
            '台湾采样参考值不等于所有地区、品牌或家庭配方。'
        )
        if source_id.startswith('R'):
            note += '加工/复合食品须按原样品状态使用，冷冻半成品不冒充煮熟成品；用油、含水量和配方可显著改变热量。'
        foods.append({
            'id': f'tfda-{source_id.lower()}', 'name': display_name, 'category': category,
            'kcalPer100g': kcal, 'servingGrams': 100, 'kcalPerServing': kcal,
            'servingLabel': '100克参考份', 'servingUnit': '份', 'region': '中国台湾',
            'aliases': list(dict.fromkeys(aliases)),
            'source': {'name': '台湾卫生福利部食品药物管理署｜食品营养成分资料集',
                       'url': URL, 'accessedAt': ACCESSED, 'kind': 'government'},
            'note': note,
        })
        trace.append({
            'id': f'tfda-{source_id.lower()}', 'sourceId': source_id,
            'archiveMember': '20_5.json', 'sourceRowOneBased': row_number,
            'sourceName': row['樣品名稱'], 'sourceCategory': row['食品分類'],
            'sourceDescription': row['內容物描述'], 'sourceNutrient': row['分析項'],
            'sourceUnit': row['含量單位'], 'sourceBasisField': '每100克含量',
            'sourceValueVerbatim': row['每100克含量'], 'outputKcalPer100g': kcal,
        })
    foods.sort(key=lambda f: (CATEGORIES.index(f['category']), f['id']))
    trace.sort(key=lambda r: r['id'])
    out_bytes, trace_bytes = encoded(foods), encoded(trace)
    # Strict independent row lookup check; no renamed or re-cooked substitutes.
    row_by_id = {row['整合編號'].lower(): row for _, row in energy_rows}
    assert len({f['id'] for f in foods}) == len(foods)
    for food in foods:
        original = row_by_id[food['id'].removeprefix('tfda-')]
        assert food['kcalPer100g'] == energy(original)
        assert food['kcalPerServing'] == food['kcalPer100g']
        assert food['servingGrams'] == 100
        assert food['category'] in CATEGORIES
        assert food['source']['url'].startswith('https://')
        assert food['source']['accessedAt'] == ACCESSED
        assert original['樣品名稱'] in food['aliases']
    manifest = {
        'sourceName': '衛生福利部食品藥物管理署：食品營養成分資料集',
        'datasetUrl': 'https://data.gov.tw/dataset/8543',
        'downloadUrl': URL,
        'legacyDownloadUrl': 'https://data.fda.gov.tw/opendata/exportDataList.do?method=ExportData&InfoId=20&logType=5',
        'accessedAt': ACCESSED,
        'licenseName': '政府資料開放授權條款-第1版',
        'licenseUrl': 'https://data.gov.tw/license',
        'metadataUpdatedAt': '2026-10-05 08:34',
        'metadataDateIsNotFoodSamplingDate': True,
        'input': {'path': str(RAW.relative_to(ROOT)).replace('\\','/'), 'bytes': len(raw), 'sha256': sha(raw),
                  'member': '20_5.json', 'memberBytes': len(member_bytes), 'memberSha256': sha(member_bytes),
                  'nutrientRows': len(rows), 'energyRows': len(energy_rows)},
        'conversion': {'method': 'OpenCC t2s / opencc-python-reimplemented 0.1.7',
                       'cachePath': str(CACHE.relative_to(ROOT)).replace('\\','/'), 'cacheSha256': sha(cache_bytes),
                       'cacheEntries': len(cache)},
        'output': {'path': str(OUTPUT.relative_to(ROOT)).replace('\\','/'), 'bytes': len(out_bytes),
                   'sha256': sha(out_bytes), 'foods': len(foods),
                   'categories': dict(Counter(f['category'] for f in foods)),
                   'maximumNameLength': max(len(f['name']) for f in foods),
                   'minKcalPer100g': min(f['kcalPer100g'] for f in foods),
                   'maxKcalPer100g': max(f['kcalPer100g'] for f in foods)},
        'sourceCategories': dict(Counter(r['食品分類'] for _, r in energy_rows)),
        'sourceEnergyUnits': dict(Counter(r['含量單位'] for _, r in energy_rows)),
        'sourceKcalAnalysisItems': source_analysis_items,
        'selectedAnalysisItem': '熱量',
        'evidenceFiles': [
            {'path': str(path.relative_to(ROOT)).replace('\\','/'),
             'bytes': path.stat().st_size, 'sha256': sha(path.read_bytes())}
            for path in [BASE/'tfda-dataset-8543.html', BASE/'tfda-open-data-license.html',
                         BASE/'opencc_python_reimplemented-0.1.7-py2.py3-none-any.whl']
        ],
        'skipped': skipped,
        'trace': {'path': str(PROVENANCE.relative_to(ROOT)).replace('\\','/'), 'sha256': sha(trace_bytes)},
        'validation': {'everyIdAndEnergyReconciled': True, 'reconciledRows': len(foods),
                       'uniqueIds': True, 'basis': '每100克含量', 'missingConvertedToZero': 0,
                       'kJConversions': sum(r['含量單位'] == 'kJ' for _, r in energy_rows),
                       'per100mlImportedAsPer100g': 0, 'sourcePortionsUsed': False,
                       'originalNamePreserved': True, 'httpsSourceUrls': True},
    }
    return {OUTPUT: out_bytes, PROVENANCE: trace_bytes, MANIFEST: encoded(manifest)}, manifest


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args=parser.parse_args()
    results, manifest=build()
    for path, data in results.items():
        if args.check:
            assert path.read_bytes() == data, f'Not reproducible: {path}'
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    print(json.dumps({'mode': 'check' if args.check else 'write', 'foods': manifest['output']['foods'],
                      'categories': manifest['output']['categories'],
                      'maximumNameLength': manifest['output']['maximumNameLength'],
                      'outputSha256': manifest['output']['sha256'],
                      'validation': manifest['validation']}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
