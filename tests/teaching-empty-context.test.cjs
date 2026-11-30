// Intersections missed by individual empty-state and reversal regressions.
const assert = require('assert'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { load, cast, text, visible } = require('./teaching-guide.test.cjs');
const { book } = require('./teaching-priority.test.cjs');
function section(html, n) { return text((html.match(/<section\b[\s\S]*?<\/section>/g) || [])[n] || ''); }
function cards(html) { return (html.match(/<li class="guide-card">[\s\S]*?<\/li>/g) || []).map(text).join(' / '); }
function run() {
  const records = [];
  function test(id, fn) { try { fn(); records.push({ id, pass: true }); } catch (e) { records.push({ id, pass: false, error: e.message }); } }
  for (const [dayGZ, focus] of [['甲子', '五爻官鬼戌土'], ['己亥', '三爻官鬼辰土']]) {
    function fixture() {
      const x = book(load(), { monthZhi: '寅', dayGZ, q: '我想離職', sel: '官鬼' });
      assert.equal(x.r.sections.decision.kind, 'quit');
      assert.equal(x.r.verdict, '吉');
      assert(visible(x.html).includes(focus));
      assert(visible(x.html).includes('真空（無生有剋，到底空）'));
      return x;
    }
    test(dayGZ + ': true-empty reversal teaching cannot call all empty states temporary', () => {
      const s = section(fixture().html, 1);
      assert(!/用神旬空，用神本身暫時落空/.test(s), 'true-empty called temporary');
      assert(/真空/.test(s) && /假空/.test(s) && /空而力弱/.test(s));
    });
    test(dayGZ + ': true-empty timing cannot promise that resolving emptiness restores the line', () => {
      const s = section(fixture().html, 4);
      assert(!/用神卡住的地方（空、破、合、墓、絕）解開之日，用神得以發揮/.test(s),
        'true-empty line is included in restoration claim');
      assert(s.includes('真空') && /無法發揮|無用|不會恢復|不能恢復/.test(s),
        'timing supplement must explain the true-empty exception');
    });
  }
  for (const [kind, input] of [
    ['birth', { state: 80, q: '我何時生產', sel: '子孫' }],
    ['pregnancy', { state: 849, q: '我是否懷孕', sel: '子孫' }]
  ]) test(kind + ': background child-spirit relationships do not imply the question outcome', () => {
    const x = cast(load(), input);
    assert.equal(x.r.sections.decision.kind, kind);
    assert(!/幫助這件事|妨礙這件事/.test(cards(x.html)), 'background relation implies outcome');
    assert(/生用神|剋用神/.test(cards(x.html)), 'keep relationship labels');
    assert(/背景|參考|不決定|不論吉凶/.test(section(x.html, 2)), 'explain why these relationships are background');
  });
  test('false-empty and ordinary reversal explanations remain distinct and keep timing limits', () => {
    const normal = book(load()), reversal = cast(load(), { state: 1, q: '我想離職', sel: '官鬼' });
    assert(visible(normal.html).includes('假空'));
    assert(text(normal.html).includes('不保證'));
    assert(visible(reversal.html).includes('支持這份工作'));
    assert(visible(reversal.html).includes('較容易離開'));
  });
  // 2026-11-15 第二輪補充：無用焦點在第⑤段正文不再沿用「解病之時即應期」，一般與反向題都依分類說明；
  // 非無用的旬空保留原本的時間線索限制；產期／懷孕的第③段與第⑤段開頭只當背景、不套用卡關解開取日；一般題原說明不變。
  function vsection(html, n) { return visible((html.match(/<section\b[\s\S]*?<\/section>/g) || [])[n] || ''); }
  function focusOf(rt, x) {
    const e = rt.env, roles = e.computeRoles(x.g), pick = e.pickYong(x.g, roles, x.A);
    if (pick) return x.A.lines[pick.idx];
    if (roles && roles.fuYong.length) return x.A.lines[roles.fuYong[0]].fuA;
    return x.A.lines[x.g.shi];
  }
  test('useless focus: visible timing explains the class once and keeps the analysis timing text, for ordinary and reversal questions', () => {
    for (const [o, keep] of [
      [{ monthZhi: '酉', dayGZ: '己酉', q: '孩子近況', sel: '子孫' }, '出空出破之時也難成事'],
      [{ monthZhi: '寅', dayGZ: '甲子', q: '我想離職', sel: '官鬼' }, '對離職而言較容易離開'],
      [{ monthZhi: '寅', dayGZ: '己亥', q: '我想離職', sel: '官鬼' }, '對離職而言較容易離開']]) {
      const x = book(load(), o), v = vsection(x.html, 4);
      assert(/已判為無用（真空（無生有剋，到底空）），卡住的地方解開之後也無法發揮/.test(v), o.dayGZ + ' ' + v);
      assert(!/解病之時即應期|旬空的「出空」只是時間線索|常被當作可能有變化的時候/.test(v), o.dayGZ + ' restoration claim kept in visible timing');
      assert(v.includes(keep), o.dayGZ + ' analysis timing text must stay');
      assert(/卦中之病：用神[^。]*旬空/.test(v), o.dayGZ + ' factual problem list must stay');
      assert(/真空到底空，出空之時這一爻也無法發揮/.test(section(x.html, 4)));
    }
  });
  test('non-useless empty focus keeps the original timing clue, its limit and the classical problem sentence', () => {
    for (const x of [cast(load()), book(load())]) {
      const v = vsection(x.html, 4);
      assert(v.includes('旬空的「出空」只是時間線索，不保證那一天一定實現'));
      assert(v.includes('常被當作可能有變化的時候') && v.includes('解病之時即應期'));
      assert(!/已判為無用/.test(v));
    }
  });
  test('reversal empty and timing rules keep the classification, the exception and the question direction', () => {
    const x = cast(load(), { state: 1, q: '我想離職', sel: '官鬼' }), s1 = section(x.html, 1), s4 = section(x.html, 4);
    assert(/用神旬空，用神本身落空[^。]*較容易離開；忌神旬空[^。]*較難離開。落空是暫時還是到底，要看分類：假空、空而力弱只是暫時落空；真空到底空/.test(s1), s1);
    assert(/用神只是暫時卡住（[^）]*假空[^）]*空而力弱[^）]*）時，解開之日用神得以發揮[^；]*較難離開；忌神最旺、用神被沖之日[^。]*較容易離開。用神已判為無用（真空/.test(s4), s4);
    const i = cast(load(), { state: 5, q: '我身體的病何時好', sel: '世' });
    assert(/用神只是暫時卡住[^；]*對病人不利；[^。]*對病人有利。用神已判為無用/.test(section(i.html, 4)));
  });
  test('birth and pregnancy: section ③ headings and timing lead treat the relations as background only', () => {
    const b = cast(load(), { state: 80, q: '我何時生產', sel: '子孫' }), p = cast(load(), { state: 849, q: '我是否懷孕', sel: '子孫' });
    for (const x of [b, p]) {
      const s = vsection(x.html, 2);
      assert(/生用神的力量（只當背景）|剋用神的力量（只當背景）/.test(s), s);
      assert(!/(?:^| )(?:幫助|阻礙)：/.test(s) && !/幫助這件事|妨礙這件事/.test(text(x.html)), 'outcome wording left in background case');
      assert(s.includes('不是比條數'));
      assert(!vsection(x.html, 4).includes('常被當作可能有變化的時候'), 'generic problem-resolution timing lead');
    }
    assert(/問產期另有取日的方法/.test(vsection(b.html, 4)) && vsection(b.html, 4).includes('醫院'));
    assert(/不推算日期/.test(vsection(p.html, 4)) && vsection(p.html, 4).includes('沒有推算受孕或生產日期'));
  });
  test('ordinary questions keep the original help/obstacle wording, headings and timing lead', () => {
    const x = cast(load(), { state: 1, q: '我的工作能升職嗎', sel: '官鬼' }), s = vsection(x.html, 2);
    assert(s.includes('幫助：') && s.includes('阻礙：') && s.includes('生用神、幫助這件事的力量'));
    assert(cards(x.html).includes('原神（生用神，幫助這件事）'));
    assert(!/只當背景|本例只作背景/.test(text(x.html)));
    assert(vsection(x.html, 4).includes('常被當作可能有變化的時候'));
  });
  test('sweep over four dates: useless focus never keeps a restoration claim, other empty focus keeps its limit, background cases never imply outcome', () => {
    const rt = load(); const n = { useless: 0, emptyOther: 0, background: 0, birthTrueEmpty: 0 };
    for (const date of ['2026-01-15T12:00:00+08:00', '2026-03-15T12:00:00+08:00', '2026-06-20T12:00:00+08:00', '2026-09-10T12:00:00+08:00'])
      for (const [q, sel] of [['我的工作能升職嗎', '官鬼'], ['我想離職', '官鬼'], ['求財', '妻財'], ['我何時生產', '子孫']])
        for (let s = 0; s < 4096; s += 41) {
          const x = cast(rt, { state: s, q, sel, date }), f = focusOf(rt, x), kind = (x.r.sections.decision || {}).kind;
          const id = date.slice(0, 10) + '/' + q + '/' + s, v5 = vsection(x.html, 4), all = text(x.html);
          const timingOnly = kind === 'birth' || kind === 'pregnancy';
          if (f.useless && !timingOnly) {
            n.useless++;
            assert(v5.includes('已判為無用') && !/解病之時即應期|旬空的「出空」只是時間線索/.test(v5), id);
          } else if (f.kongType && !timingOnly) {
            n.emptyOther++;
            assert(!v5.includes('已判為無用'), id);
            if (f.kongType.indexOf('真空') !== 0) assert(v5.includes('不保證'), id);
          }
          if (timingOnly) {
            n.background++;
            assert(!/幫助這件事|妨礙這件事/.test(all), id + ' background case implies outcome');
            if (f.kongType.indexOf('真空') === 0) { n.birthTrueEmpty++; assert(v5.includes('這一爻是真空') && !/旬空的「出空」只是時間線索/.test(v5), id); }
          }
          assert(!/用神本身暫時落空|用神卡住的地方（空、破、合、墓、絕）解開之日，用神得以發揮/.test(all), id);
        }
    assert(n.useless > 50 && n.emptyOther > 50 && n.background > 100 && n.birthTrueEmpty > 5, JSON.stringify(n));
  });
  const raw = fs.readFileSync(path.join(__dirname, '..', '3-2.html'));
  const failures = records.filter(x => !x.pass).length;
  console.log(JSON.stringify({ sourceHash: crypto.createHash('sha256').update(raw).digest('hex'), tested: records.length, failures, records }, null, 2));
  process.exitCode = failures ? 1 : 0;
}
if (require.main === module) run();
