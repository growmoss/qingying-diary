// Public-page extraction used in ShardX browser_evaluate, without login or bypass.
// 1. https://www.mcdonalds.com.cn/nutrition_calculator
function extractMcdNutrition() {
  const script = [...document.scripts].find(s => s.textContent.includes('var raw_data = '));
  const match = script.textContent.match(/var raw_data = (.*);/);
  return { url: location.href, raw: JSON.parse(match[1]), visibleText: document.body.innerText };
}
// 2. https://dailydietitian.com.tw/肯德基熱量圖鑑/
// Table indices in the evidence JSON are one-based DOM order.
function extractTaiwanSecondaryTables() {
  return {
    url: location.href,
    title: document.title,
    text: document.querySelector('main')?.innerText || document.body.innerText,
    tables: [...document.querySelectorAll('table')].map((t, i) => ({
      sourceTableIndex: i + 1,
      text: t.innerText,
      rows: [...t.rows].map(row => [...row.cells].map(cell => cell.innerText)),
    })),
    sourceLinks: [...document.querySelectorAll('a[href]')]
      .filter(a => /kfc|pdf|官方/i.test(a.href + ' ' + a.textContent))
      .map(a => ({ text: a.textContent, href: a.href })),
  };
}
