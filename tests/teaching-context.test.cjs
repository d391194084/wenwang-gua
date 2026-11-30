// Rendering regressions: a special question must not inherit the opposite outcome
// direction from the general-purpose teaching material. Corpus labels are untouched.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { load, cast, text, visible } = require('./teaching-guide.test.cjs');
const { book } = require('./teaching-priority.test.cjs');

function cards(html) {
  return (html.match(/<li class="guide-card">[\s\S]*?<\/li>/g) || []).map(text);
}
function section(html, idx) {
  return text((html.match(/<section\b[\s\S]*?<\/section>/g) || [])[idx] || '');
}

function run() {
  const records = [];
  function test(id, fn) {
    try { fn(); records.push({ id, pass: true }); }
    catch (e) { records.push({ id, pass: false, error: e.message }); }
  }
  const special = [
    ['quit', { state: 1, q: '我想離職', sel: '官鬼' }, /支持這份工作/],
    ['illness', { state: 5, q: '我身體的病何時好', sel: '世' }, /助長病情/]
  ];

  for (const [kind, input, direction] of special) {
    test(kind + ': line cards describe a relationship without implying generic benefit', () => {
      const x = cast(load(), input);
      assert.equal(x.r.sections.decision.kind, kind);
      const cs = cards(x.html);
      assert(cs.some(c => c.includes('原神')), 'fixture must expose an origin-spirit card');
      assert(!cs.some(c => /原神（幫助）|忌神（阻礙）|仇神（間接阻礙）/.test(c)),
        cs.join(' / '));
      assert(direction.test(visible(x.html)), 'actual question direction must remain explicit');
    });
    test(kind + ': expanded movement rules do not teach the opposite outcome direction', () => {
      const x = cast(load(), input), s = section(x.html, 2);
      assert(s.includes('回頭剋') && s.includes('暗動'), 'keep useful movement explanations');
      assert(!/原用二神遇之則凶，忌仇二神遇之則吉|接續相生，反而吉|生用神是貴人暗助|剋用神是有人暗害|忌神宜化退/.test(s),
        'general good/bad rule leaks into reversal question');
    });
    test(kind + ': expanded strength and conclusion rules respect reversal', () => {
      const x = cast(load(), input), strength = section(x.html, 1), conclusion = section(x.html, 3);
      assert(!/忌神絕處逢生反為大凶|卦最凶是用神空亡，最善是忌神旬空/.test(strength),
        'empty/extinction teaching assumes the ordinary outcome direction');
      assert(!/用神旺相、有原神生、忌神不動或受制為吉；用神休囚、忌神旺動、原神受傷為凶/.test(conclusion),
        'expanded conclusion contradicts the special decision');
      assert(conclusion.includes(x.r.verdict));
    });
    test(kind + ': timing supplement does not label the restraining spirit as automatic harm', () => {
      const x = cast(load(), input), s = section(x.html, 4);
      assert(s.includes('時間') && s.includes('線索'));
      assert(!/凶事看病發（忌神最旺、用神被沖）之日應凶/.test(s),
        'medical/resignation restraining spirit is treated as generic harm');
    });
  }
  test('true-empty book case is not described as universally temporary dormancy', () => {
    const x = book(load(), { monthZhi: '酉', dayGZ: '己酉', q: '孩子近況', sel: '子孫' });
    const s = section(x.html, 1);
    assert(visible(x.html).includes('真空（無生有剋，到底空）'));
    assert(!s.includes('空亡不必怕，它是短暫蟄伏、蓄積能量'),
      'blanket false-empty explanation contradicts the actual true-empty class');
    for (const word of ['真空', '假空', '空而力弱']) assert(s.includes(word), 'missing class ' + word);
  });
  test('ordinary job and wealth questions retain general learning content and their direction', () => {
    for (const input of [
      { state: 1, q: '我的工作能升職嗎', sel: '官鬼' },
      { state: 132, q: '求財', sel: '妻財' }
    ]) {
      const x = cast(load(), input);
      assert(!x.r.sections.decision, 'ordinary fixture accidentally triggers a special rule');
      assert(!/助長病情|支持這份工作的力量|離職題要反著/.test(visible(x.html)));
      assert(section(x.html, 2).includes('回頭剋') && section(x.html, 2).includes('暗動'));
      assert(section(x.html, 3).includes(x.r.verdict));
      assert.equal((x.html.match(/<section\b/g) || []).length, 5);
    }
  });
  test('false-empty and weak-empty explanations retain their distinct categories and timing limits', () => {
    const falseEmpty = book(load()), weakEmpty = cast(load());
    assert(visible(falseEmpty.html).includes('假空'));
    assert(visible(weakEmpty.html).includes('空而力弱'));
    assert(/不保證/.test(text(falseEmpty.html)) && /不保證/.test(text(weakEmpty.html)));
  });
  // 2026-11-15 補充：反向題寫明本題方向且順序正確、一般題目保留原教材、產期與懷孕只講關係、
  // 小卡與第③段同一方向用語、九步資料與導讀一致，並以多個卦象掃描通則，不只看固定例。
  test('reversal rules keep the relation content and state this question\'s direction in the right order', () => {
    const q = cast(load(), { state: 1, q: '我想離職', sel: '官鬼' }), qs = section(q.html, 2);
    for (const w of ['化進神', '貪生忘剋', '回頭剋', '暗動', '化廢', '作用方向唯一']) assert(qs.includes(w), 'quit lost ' + w);
    assert(/原神、用神遇之[^；]*較容易離開；忌神、仇神遇之[^。]*較難離開/.test(qs), 'quit return-clash direction');
    assert(/暗動生用神[^；]*較難離開；暗動剋用神[^。]*較容易離開/.test(qs), 'quit dark-movement direction');
    const i = cast(load(), { state: 5, q: '我身體的病何時好', sel: '世' }), is = section(i.html, 2);
    assert(/原神、用神遇之[^；]*對病人有利；忌神、仇神遇之[^。]*對病人不利/.test(is), 'illness return-clash direction');
    assert(/用神有力[^；]*對病人不利；[^。]*用神無力[^。]*對病人有利/.test(section(i.html, 3)), 'illness conclusion direction');
    assert(/忌神最旺、用神被沖之日[^。]*對病人有利/.test(section(i.html, 4)), 'illness timing direction');
    assert(/忌神絕處逢生[^。]*對病人有利/.test(section(i.html, 1)), 'illness extinction direction');
  });
  test('ordinary questions keep the classical expanded rules in both the guide and the nine-step data', () => {
    for (const input of [{ state: 1, q: '我的工作能升職嗎', sel: '官鬼' }, { state: 132, q: '求財', sel: '妻財' }]) {
      const rt = load(), x = cast(rt, input), st = rt.env.teachingSteps(x.g);
      assert(!x.r.sections.decision);
      assert(section(x.html, 2).includes('原用二神遇之則凶，忌仇二神遇之則吉'), input.q);
      assert(section(x.html, 2).includes('接續相生，反而吉'), input.q);
      assert(section(x.html, 1).includes('忌神絕處逢生反為大凶'), input.q);
      assert(section(x.html, 3).includes('用神旺相、有原神生、忌神不動或受制為吉'), input.q);
      assert(section(x.html, 4).includes('吉事解病之時應吉，凶事病發之時應凶'), input.q);
      assert(st[4].rule.join('').includes('吉神宜化進，忌神宜化退'), input.q);
      assert(!/在本題偏向|只看產期、不論吉凶：下面的生剋/.test(text(x.html) + JSON.stringify(st)), input.q);
    }
  });
  test('timing-only and pregnancy questions get relation-only expanded rules without good/bad wording', () => {
    for (const [input, head] of [[{ state: 80, q: '我何時生產', sel: '子孫' }, /只看產期、不論吉凶/], [{ state: 849, q: '我是否懷孕', sel: '子孫' }, /看胎爻定有沒有懷孕/]]) {
      const x = cast(load(), input), s2 = section(x.html, 2), s1 = section(x.html, 1);
      assert(head.test(s2), input.q + ' missing reason for giving no direction');
      assert(!/原用二神遇之則凶|接續相生，反而吉|貴人暗助|有人暗害|忌神宜化退|在本題偏向/.test(s2), input.q);
      assert(!/忌神絕處逢生反為大凶|卦最凶是用神空亡/.test(s1), input.q);
      assert(s2.includes('回頭剋') && s2.includes('貪生忘剋') && s2.includes('暗動'), input.q + ' relation content deleted');
    }
  });
  test('line cards keep the role name, the plain relation and the same direction words as section ③', () => {
    for (const [input, help] of [
      [{ state: 1, q: '我想離職', sel: '官鬼' }, '支持這份工作'],
      [{ state: 5, q: '我身體的病何時好', sel: '世' }, '助長病情'],
      [{ state: 1, q: '我的工作能升職嗎', sel: '官鬼' }, '幫助這件事']]) {
      const x = cast(load(), input), cs = cards(x.html), origin = cs.find(c => c.includes('原神（'));
      assert(origin && origin.includes('生用神') && origin.includes(help), cs.join(' / '));
      assert(section(x.html, 2).includes(help), input.q + ' section ③ uses a different direction word');
      for (const c of cs.filter(c => c.includes('仇神（'))) assert(c.includes('仇神（剋原神、生忌神）') && !/阻礙|不利|有利|幫助/.test(c), c);
    }
  });
  test('true-empty focus is named in the expanded classes and timing rules do not treat every empty line as recoverable', () => {
    const x = book(load(), { monthZhi: '酉', dayGZ: '己酉', q: '孩子近況', sel: '子孫' });
    assert(section(x.html, 1).includes('本例用神二爻子孫寅木判為「真空（無生有剋，到底空）」'));
    const t = section(x.html, 4);
    assert(/真空[^。]*無法發揮/.test(t) && /旬空而不是真空時，沖空只有一半力道/.test(t));
    assert(!/空亡不必怕/.test(text(x.html)));
  });
  test('sweep: recorded reversal decisions never carry ordinary-direction rules, ordinary cases always keep them', () => {
    const rt = load(); let rev = 0, ord = 0;
    const BAD = /原用二神遇之則凶，忌仇二神遇之則吉|接續相生，反而吉|生用神是貴人暗助|剋用神是有人暗害|忌神宜化退|忌神絕處逢生反為大凶|卦最凶是用神空亡，最善是忌神旬空|忌神不動或受制為吉|凶事看病發|凶事病發之時應凶|空亡不必怕|原神（幫助）|忌神（阻礙）|仇神（間接阻礙）/;
    for (const [q, sel] of [['我想離職', '官鬼'], ['我身體的病何時好', '世'], ['我的工作能升職嗎', '官鬼']]) for (let s = 0; s < 4096; s += 13) {
      const x = cast(rt, { state: s, q, sel }), all = text(x.html), st = JSON.stringify(rt.env.teachingSteps(x.g));
      const kind = x.r.sections.decision && x.r.sections.decision.kind;
      if (kind === 'quit' || kind === 'illness') {
        rev++;
        assert(!BAD.test(all), q + '/' + s + ' guide: ' + (all.match(BAD) || [])[0]);
        assert(!BAD.test(st), q + '/' + s + ' nine-step: ' + (st.match(BAD) || [])[0]);
        assert(/在本題偏向/.test(all) && all.includes(x.r.verdict), q + '/' + s);
      } else if (!kind) {
        ord++;
        assert(all.includes('原用二神遇之則凶') && all.includes('用神旺相、有原神生、忌神不動或受制為吉'), q + '/' + s);
        assert(!/空亡不必怕|在本題偏向/.test(all + st), q + '/' + s);
      }
    }
    assert(rev > 50 && ord > 50, JSON.stringify({ rev, ord }));
  });
  const raw = fs.readFileSync(path.join(__dirname, '..', '3-2.html'));
  const failures = records.filter(r => !r.pass).length;
  console.log(JSON.stringify({ sourceHash: crypto.createHash('sha256').update(raw).digest('hex'),
    tested: records.length, failures, records }, null, 2));
  process.exitCode = failures ? 1 : 0;
}
if (require.main === module) run();
