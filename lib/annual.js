/* 文王聖卦：流年曆法模組（純函式，不讀寫頁面狀態，也不改原占時）
   - 期間一律以 UTC+8 曆法計算，不受裝置時區影響；所有期間與流月片段都是左閉右開 [startMs, endMs)。
   - 交節時刻取自 lib/lunar.js 的天文計算（含秒）；顯示只到分鐘，官方資料（香港天文台）也只校核到分鐘。
   - lunar.js 一個農曆年的節氣表：本年各節用簡體鍵名（例如「惊蛰」「芒种」）；
     DA_XUE 是前一年的大雪，XIAO_HAN、LI_CHUN 是次年的小寒、立春，不能誤當成本年的節。
   - 立春年度：立春至次年立春，12 個節氣月；公曆年度：1 月 1 日至次年 1 月 1 日，13 段（頭尾子月截斷，立春前後年支不同）。 */
var AnnualGua = (function() {
  "use strict";

  var GAN = "甲乙丙丁戊己庚辛壬癸";
  var ZHI = "子丑寅卯辰巳午未申酉戌亥";
  var MIN_YEAR = 1901, MAX_YEAR = 2099;
  var TZ_MS = 8 * 3600000;
  var BASIS = {
    lichun: { label: "立春至次年立春", short: "立春年度" },
    calendar: { label: "公曆1月1日至12月31日", short: "公曆年度" }
  };
  // 依時間先後排列的十五個「節」：year 是相對目標年的公曆年份，用來核對 lunar.js 的表有沒有拿錯年
  var JIE = [
    { key: "DA_XUE", name: "大雪", zhi: "子", year: -1, month: 12 },
    { key: "小寒", name: "小寒", zhi: "丑", year: 0, month: 1 },
    { key: "立春", name: "立春", zhi: "寅", year: 0, month: 2 },
    { key: "惊蛰", name: "驚蟄", zhi: "卯", year: 0, month: 3 },
    { key: "清明", name: "清明", zhi: "辰", year: 0, month: 4 },
    { key: "立夏", name: "立夏", zhi: "巳", year: 0, month: 5 },
    { key: "芒种", name: "芒種", zhi: "午", year: 0, month: 6 },
    { key: "小暑", name: "小暑", zhi: "未", year: 0, month: 7 },
    { key: "立秋", name: "立秋", zhi: "申", year: 0, month: 8 },
    { key: "白露", name: "白露", zhi: "酉", year: 0, month: 9 },
    { key: "寒露", name: "寒露", zhi: "戌", year: 0, month: 10 },
    { key: "立冬", name: "立冬", zhi: "亥", year: 0, month: 11 },
    { key: "大雪", name: "大雪", zhi: "子", year: 0, month: 12 },
    { key: "XIAO_HAN", name: "小寒", zhi: "丑", year: 1, month: 1 },
    { key: "LI_CHUN", name: "立春", zhi: "寅", year: 1, month: 2 }
  ];
  var LI_CHUN_AT = 2, NEXT_LI_CHUN_AT = 14;

  // 年度只收 1901–2099 的整數，或剛好四位數字的字串；null、true、空字串、小數、陣列等一律拒絕，不回退成別的年份
  function parseYear(year) {
    var y = NaN;
    if (typeof year === "number") y = year;
    else if (typeof year === "string" && /^[0-9]{4}$/.test(year)) y = Number(year);
    if (typeof y !== "number" || !isFinite(y) || Math.floor(y) !== y || y < MIN_YEAR || y > MAX_YEAR) {
      throw new Error("目標年度要是 " + MIN_YEAR + " 到 " + MAX_YEAR + " 之間的西元整數年。");
    }
    return y;
  }

  function parseBasis(basis) {
    if (basis === "lichun" || basis === "calendar") return basis;
    throw new Error("問事期間只能選「" + BASIS.lichun.label + "」或「" + BASIS.calendar.label + "」。");
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  // lunar.js 的節氣時刻是 UTC+8 的牆上時間；直接換成 UTC 毫秒，不經過裝置時區
  function solarMs(s) {
    return Date.UTC(s.getYear(), s.getMonth() - 1, s.getDay(), s.getHour(), s.getMinute(), s.getSecond()) - TZ_MS;
  }

  function parts(ms) {
    var d = new Date(ms + TZ_MS);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() };
  }

  // UTC+8 的「YYYY-MM-DD HH:mm」（只到分鐘）
  function formatMs(ms) {
    var p = parts(ms);
    return p.y + "-" + pad(p.m) + "-" + pad(p.d) + " " + pad(p.h) + ":" + pad(p.mi);
  }

  function yearGanZhi(y) {
    var n = ((y - 4) % 60 + 60) % 60;
    return GAN.charAt(n % 10) + ZHI.charAt(n % 12);
  }

  // 五虎遁：甲己之年丙作首，寅月起；monthZhi 為節氣月地支
  function monthGanZhi(yearGZ, monthZhi) {
    var ys = GAN.indexOf(yearGZ.charAt(0)), mi = (ZHI.indexOf(monthZhi) - 2 + 12) % 12;
    var first = ((ys % 5) * 2 + 2) % 10;
    return GAN.charAt((first + mi) % 10) + monthZhi;
  }

  // 取目標年的十五個節；任何一個缺漏、年份或月份不對、時間不是遞增，都直接報錯，不猜不補
  function jieTable(y, Solar) {
    var table = Solar.fromYmd(y, 7, 1).getLunar().getJieQiTable();
    var list = JIE.map(function(j) {
      var s = table[j.key];
      if (!s || typeof s.getYear !== "function") throw new Error("曆法資料缺少 " + y + " 年附近的" + j.name + "，無法計算流月。");
      if (s.getYear() !== y + j.year || s.getMonth() !== j.month) throw new Error("曆法資料的" + j.name + "年份或月份不符（" + s.toYmd() + "），無法計算流月。");
      return { key: j.key, name: j.name, zhi: j.zhi, ms: solarMs(s) };
    });
    for (var k = 1; k < list.length; k++) {
      if (!(list[k].ms > list[k - 1].ms)) throw new Error("曆法資料的節氣順序異常，無法計算流月。");
    }
    return list;
  }

  /* 產生問事期間與流月片段。
     回傳 { year, basis, basisLabel, startMs, endMs, startText, endText, rangeText, yearGZ, yearSpans, segments, ... }
     segments 每段：{ index, startMs, endMs, monthZhi, monthGZ, yearGZ, yearZhi, startJie, endJie, startText, endText, clippedStart, clippedEnd } */
  function makePeriod(year, basis, SolarLib) {
    var y = parseYear(year), b = parseBasis(basis);
    var S = SolarLib || (typeof Solar !== "undefined" ? Solar : null);
    if (!S || typeof S.fromYmd !== "function") throw new Error("找不到曆法函式庫 lib/lunar.js，無法計算流年期間。");
    var jie = jieTable(y, S);
    var liChun = jie[LI_CHUN_AT].ms, nextLiChun = jie[NEXT_LI_CHUN_AT].ms;
    var startMs, endMs;
    if (b === "lichun") { startMs = liChun; endMs = nextLiChun; }
    else { startMs = Date.UTC(y, 0, 1) - TZ_MS; endMs = Date.UTC(y + 1, 0, 1) - TZ_MS; }

    var segments = [];
    for (var k = 0; k < jie.length - 1; k++) {
      var s0 = Math.max(jie[k].ms, startMs), s1 = Math.min(jie[k + 1].ms, endMs);
      if (s1 <= s0) continue;
      // 干支年以立春換歲：這個節氣月由哪個節開始，就屬那個節所在的干支年
      var gzYear = jie[k].ms < liChun ? y - 1 : jie[k].ms < nextLiChun ? y : y + 1;
      var gz = yearGanZhi(gzYear);
      segments.push({
        index: segments.length,
        startMs: s0,
        endMs: s1,
        monthZhi: jie[k].zhi,
        monthGZ: monthGanZhi(gz, jie[k].zhi),
        yearGZ: gz,
        yearZhi: gz.charAt(1),
        ganZhiYear: gzYear,
        startJie: s0 === jie[k].ms ? jie[k].name : "",
        endJie: s1 === jie[k + 1].ms ? jie[k + 1].name : "",
        startText: formatMs(s0),
        endText: formatMs(s1),
        clippedStart: s0 !== jie[k].ms,
        clippedEnd: s1 !== jie[k + 1].ms
      });
    }
    // 片段必須首尾相接、剛好蓋滿整段期間
    if (!segments.length || segments[0].startMs !== startMs || segments[segments.length - 1].endMs !== endMs) throw new Error("流月片段沒有蓋滿整段期間。");
    for (var i = 1; i < segments.length; i++) {
      if (segments[i - 1].endMs !== segments[i].startMs) throw new Error("流月片段不連續。");
    }

    // 期間內各干支年涵蓋的範圍（公曆年度會跨立春，分成兩段年支）
    var yearSpans = [];
    segments.forEach(function(sg) {
      var last = yearSpans[yearSpans.length - 1];
      if (last && last.yearGZ === sg.yearGZ) { last.endMs = sg.endMs; last.endText = sg.endText; }
      else yearSpans.push({ yearGZ: sg.yearGZ, yearZhi: sg.yearZhi, ganZhiYear: sg.ganZhiYear, startMs: sg.startMs, endMs: sg.endMs, startText: sg.startText, endText: sg.endText });
    });

    var targetGZ = yearGanZhi(y);
    return {
      year: y,
      basis: b,
      basisLabel: BASIS[b].label,
      basisShort: BASIS[b].short,
      tz: "UTC+8",
      startMs: startMs,
      endMs: endMs,
      startText: formatMs(startMs),
      endText: formatMs(endMs),
      rangeText: formatMs(startMs) + " 至 " + formatMs(endMs) + "（UTC+8，含起點、不含終點）",
      yearGZ: targetGZ,
      yearZhi: targetGZ.charAt(1),
      label: y + "年" + (b === "lichun" ? "（" + targetGZ + "年，" + BASIS[b].label + "）" : "（" + BASIS[b].label + "）"),
      liChunMs: liChun,
      liChunText: formatMs(liChun),
      nextLiChunMs: nextLiChun,
      nextLiChunText: formatMs(nextLiChun),
      yearSpans: yearSpans,
      segments: segments,
      source: "交節時刻依 lib/lunar.js 天文計算，顯示到分鐘（UTC+8）"
    };
  }

  // 找出某一時刻所在的流月片段（左閉右開）；不在期間內回傳 null
  function segmentAt(period, ms) {
    if (!period || !period.segments || typeof ms !== "number") return null;
    for (var i = 0; i < period.segments.length; i++) {
      var s = period.segments[i];
      if (ms >= s.startMs && ms < s.endMs) return s;
    }
    return null;
  }

  // 目前所在的公曆年（UTC+8），作為年度欄的預設值
  function currentYear(nowMs) {
    var ms = typeof nowMs === "number" ? nowMs : Date.now();
    return parts(ms).y;
  }

  var api = {
    MIN_YEAR: MIN_YEAR,
    MAX_YEAR: MAX_YEAR,
    BASIS: BASIS,
    parseYear: parseYear,
    parseBasis: parseBasis,
    makePeriod: makePeriod,
    segmentAt: segmentAt,
    formatMs: formatMs,
    yearGanZhi: yearGanZhi,
    monthGanZhi: monthGanZhi,
    currentYear: currentYear
  };
  return api;
})();

if (typeof module !== "undefined" && module.exports) module.exports = AnnualGua;
