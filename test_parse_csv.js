// Node test for the KTVID index.html pure section (parseFilename + rowsToCsv).
// Extracts the code between __PURE_START__ / __PURE_END__ and runs it.
var fs = require("fs");
var html = fs.readFileSync(__dirname + "/index.html", "utf8");
var start = html.indexOf("// __PURE_START__");
var end = html.indexOf("// __PURE_END__");
if (start < 0 || end < 0 || end <= start) { console.error("PURE markers not found"); process.exit(1); }
var pure = html.slice(start, end);
var api = new Function(pure + "\n;return { parseFilename: parseFilename, rowsToCsv: rowsToCsv, parseCsv: parseCsv, splitConcatenated: splitConcatenated, mergeRow: mergeRow, parseKtvId: parseKtvId };")();
var parseFilename = api.parseFilename, rowsToCsv = api.rowsToCsv, parseCsv = api.parseCsv, mergeRow = api.mergeRow, parseKtvId = api.parseKtvId;

var pass = 0, fail = 0;
function eq(actual, expected, label) {
  if (actual === expected) { pass++; }
  else { fail++; console.log("FAIL " + label + ": got " + JSON.stringify(actual) + ", want " + JSON.stringify(expected)); }
}
function row(fn, known) { return parseFilename(fn, known); }

// --- New: the 6 reported rows ---
var r = row("1931女子偶像組合盛夏星空.mkv");
eq(r.singer, "1931女子偶像組合", "1931 singer"); eq(r.title, "盛夏星空", "1931 title");
r = row("2023全國高中生大合唱See U.mkv");
eq(r.singer, "2023全國高中生大合唱", "2023 singer"); eq(r.title, "See U", "2023 title");
r = row("2024全國高中生大合唱晴天雨.mkv");
eq(r.singer, "2024全國高中生大合唱", "2024 singer"); eq(r.title, "晴天雨", "2024 title");
r = row("5566-世界最美的風景.mkv");
eq(r.singer, "5566", "5566 singer 1"); eq(r.title, "世界最美的風景", "5566 title 1");
r = row("5566-我難過.mkv");
eq(r.singer, "5566", "5566 singer 2"); eq(r.title, "我難過", "5566 title 2");
// 1976 needs a known singer first (one manual edit), then later files split.
r = row("1976努特.mpg");
eq(r.singer, "", "1976 singer unknown"); eq(r.title, "", "1976 title unknown");
r = row("1976努特.mpg", ["1976"]);
eq(r.singer, "1976", "1976 singer known"); eq(r.title, "努特", "1976 title known");
// Longest known-singer prefix wins.
r = row("王菲菲愛你.mkv", ["王菲", "王菲菲"]);
eq(r.singer, "王菲菲", "longest singer prefix"); eq(r.title, "愛你", "longest singer title");

// --- Language suffix rules (reported Dec 2, 2026, screenshot rows) ---
// Trailing -<language> moves to language instead of sticking to the title.
r = row("183 Club+七朵花-閉上眼默念3遍(MTV)-國語.mkv");
eq(r.title, "閉上眼默念3遍", "row4 title"); eq(r.language, "國語", "row4 language");
eq(r.singer, "183 Club", "row4 singer"); eq(r.singer2, "七朵花", "row4 singer2");
r = row("183 Club-完美情人(MTV)-國語.mkv");
eq(r.title, "完美情人", "row5 title"); eq(r.language, "國語", "row5 language");
// Title that is just a language, singer holding "-title" (dash2 guard).
r = row("1983組合-好孤單-國語.mkv");
eq(r.title, "好孤單", "row12 title"); eq(r.singer, "1983組合", "row12 singer"); eq(r.language, "國語", "row12 language");
r = row("24HERBS-熱血-粵語.mkv");
eq(r.title, "熱血", "row17 title"); eq(r.singer, "24HERBS", "row17 singer"); eq(r.language, "粵語", "row17 language");
r = row("24HERBS-激光中(攜野版)-粵語.mkv");
eq(r.title, "激光中", "row18 title"); eq(r.singer, "24HERBS", "row18 singer"); eq(r.language, "粵語", "row18 language"); eq(r.category2, "攜野版", "row18 category2");
// -<language>-<digits>: language + number note, title from singer.
r = row("24味-照做-粵語-538941.mkv");
eq(r.title, "照做", "row19 title"); eq(r.singer, "24味", "row19 singer"); eq(r.language, "粵語", "row19 language"); eq(r.category2, "538941", "row19 category2");
// Bare number + language: the number is the title.
r = row("60110000-國語.mkv");
eq(r.title, "60110000", "row84 title"); eq(r.singer, "", "row84 singer"); eq(r.language, "國語", "row84 language");
r = row("60110001-國語.mkv");
eq(r.title, "60110001", "row85 title"); eq(r.language, "國語", "row85 language");
// Aliases normalize: 臺語->台語, 日文->日語, 英文->英語, 韓文->韓語.
r = row("歌手-歌名-臺語.mkv");
eq(r.title, "歌名", "taiwanese alias title"); eq(r.language, "台語", "taiwanese alias language");
r = row("歌手-歌名-日文.mkv");
eq(r.language, "日語", "japanese alias language");
r = row("歌手-歌名-英文.mkv");
eq(r.language, "英語", "english alias language");
r = row("歌手-歌名-韓文.mkv");
eq(r.language, "韓語", "korean alias language");
// 客語 is a language keyword too.
r = row("歌手-歌名-客語-女歌星.mkv");
eq(r.language, "客語", "hakka language"); eq(r.category, "女歌星", "hakka category"); eq(r.title, "歌名", "hakka title");
// dash2 guard: a short CJK segment stays in the title.
r = row("歌手-好歌-新歌.mkv");
eq(r.singer, "歌手", "dash2 guard singer"); eq(r.title, "好歌-新歌", "dash2 guard title");

// --- Theme categories (added Dec 2, 2026; corrected to Category 2) ---
// A trailing -<language>-<theme> reads the theme into Category 2.
r = row("歌手-歌名-國語-電影歌曲.mkv");
eq(r.title, "歌名", "movie title"); eq(r.language, "國語", "movie language"); eq(r.category, "", "movie not category"); eq(r.category2, "電影歌曲", "movie category2");
r = row("歌手-歌名-台語-民謠.mkv");
eq(r.category2, "民謠", "folk category2");
r = row("歌手-歌名-國語-過新年.mkv");
eq(r.category2, "過新年", "newyear category2");
r = row("歌手-歌名-粵語-歌曲比賽.mkv");
eq(r.category2, "歌曲比賽", "contest category2");
r = row("歌手-歌名-英語-Christmas.mkv");
eq(r.category2, "Christmas", "christmas category2");
r = row("歌手-歌名-國語-兒歌.mkv");
eq(r.category2, "兒歌", "children category2");
r = row("歌手-歌名-國語-泳裝.mkv");
eq(r.category2, "泳裝", "swimsuit category2");
r = row("歌手-歌名-國語-MTV.mkv");
eq(r.category2, "MTV", "mtv tail category2");
r = row("歌手-歌名-國語-KTV.mkv");
eq(r.category2, "KTV", "ktv tail category2");
r = row("歌手-歌名-國語-DIY KTV.mkv");
eq(r.category2, "DIY KTV", "diy ktv tail category2");
// Parenthetical theme notes stay in Category 2 (as before).
r = row("183 Club-完美情人(MTV)-國語.mkv");
eq(r.category, "", "row5 mtv not category"); eq(r.category2, "MTV", "row5 mtv category2");
r = row("歌手-歌名(兒歌).mkv");
eq(r.category2, "兒歌", "paren children category2");
r = row("歌手-歌名(國語-電影歌曲).mkv");
eq(r.language, "國語", "paren movie language"); eq(r.category2, "電影歌曲", "paren movie category2");
// A stored combined category2 with a theme splits language out, theme stays.
var ex5 = { ktv_id: "", filename: "x.mkv", size_kb: "", extension: "", duration: "", title: "", singer: "", singer2: "", singer3: "", language: "", category: "", category2: "國語-電影歌曲", category3: "" };
mergeRow(ex5, {});
eq(ex5.language, "國語", "merge splits theme category2 language");
eq(ex5.category, "", "merge theme stays out of category");
eq(ex5.category2, "電影歌曲", "merge theme stays category2");

// --- Theme extras: theme-before-language, bare theme tail, lowercase christmas ---
r = row("歌手-歌名-電影歌曲-國語.mkv");
eq(r.language, "國語", "theme-lang language"); eq(r.category2, "電影歌曲", "theme-lang category2");
r = row("歌手-歌名-MTV.mkv");
eq(r.title, "歌名", "bare theme title"); eq(r.category2, "MTV", "bare theme category2");
r = row("歌手-民謠.mkv");
eq(r.title, "民謠", "theme as title kept"); eq(r.category2, "", "theme as title no category2");
r = row("歌手-歌名-英語-christmas.mkv");
eq(r.category2, "Christmas", "lowercase christmas tail");
r = row("歌手-歌名(christmas).mkv");
eq(r.category2, "Christmas", "lowercase christmas paren");
// Merge: a theme stored in Category demotes to Category 2.
var ex6 = { ktv_id: "", filename: "x.mkv", size_kb: "", extension: "", duration: "", title: "", singer: "", singer2: "", singer3: "", language: "", category: "MTV", category2: "", category3: "" };
mergeRow(ex6, {});
eq(ex6.category, "", "merge demotes theme category"); eq(ex6.category2, "MTV", "merge demotes theme to category2");
var ex7 = { ktv_id: "", filename: "x.mkv", size_kb: "", extension: "", duration: "", title: "", singer: "", singer2: "", singer3: "", language: "", category: "MTV", category2: "泳裝", category3: "" };
mergeRow(ex7, {});
eq(ex7.category2, "泳裝 MTV", "merge demotes theme appends to category2");
// Merge: a theme stuck on the title peels into Category 2.
var ex8 = { ktv_id: "", filename: "x.mkv", size_kb: "", extension: "", duration: "", title: "歌名-國語-電影歌曲", singer: "", singer2: "", singer3: "", language: "", category: "", category2: "", category3: "" };
mergeRow(ex8, {});
eq(ex8.title, "歌名", "merge peels theme title"); eq(ex8.language, "國語", "merge peels theme language"); eq(ex8.category2, "電影歌曲", "merge peels theme category2");
var ex9 = { ktv_id: "", filename: "x.mkv", size_kb: "", extension: "", duration: "", title: "歌名-MTV", singer: "", singer2: "", singer3: "", language: "", category: "", category2: "", category3: "" };
mergeRow(ex9, {});
eq(ex9.title, "歌名", "merge peels bare theme title"); eq(ex9.category2, "MTV", "merge peels bare theme category2");
var ex10 = { ktv_id: "", filename: "x.mkv", size_kb: "", extension: "", duration: "", title: "電影歌曲", singer: "", singer2: "", singer3: "", language: "", category: "", category2: "", category3: "" };
mergeRow(ex10, {});
eq(ex10.title, "電影歌曲", "merge leaves theme-only title");

// --- Bare-number files with a theme tail ---
r = row("60111270-民謠.mkv");
eq(r.title, "60111270", "number theme title"); eq(r.singer, "", "number theme no singer"); eq(r.category2, "民謠", "number theme category2");
r = row("60111270-MTV.mkv");
eq(r.title, "60111270", "number mtv title"); eq(r.category2, "MTV", "number mtv category2");
r = row("60114715-歌曲比賽.mkv");
eq(r.title, "60114715", "number contest title"); eq(r.singer, "", "number contest no singer"); eq(r.category2, "歌曲比賽", "number contest category2");
r = row("60114715-歌曲比賽(國語).mkv");
eq(r.title, "60114715", "number contest paren title"); eq(r.language, "國語", "number contest paren language"); eq(r.category2, "歌曲比賽", "number contest paren category2");
r = row("60111270-民謠(國語).mkv");
eq(r.title, "60111270", "number folk paren title"); eq(r.language, "國語", "number folk paren language"); eq(r.category2, "民謠", "number folk paren category2");
r = row("蔡琴-歌曲比賽.mkv");
eq(r.title, "歌曲比賽", "named singer contest title kept"); eq(r.singer, "蔡琴", "named singer contest singer"); eq(r.category2, "", "named singer contest no category2");
r = row("60111270-國語-民謠.mkv");
eq(r.title, "60111270", "number lang theme title"); eq(r.language, "國語", "number lang theme language"); eq(r.category2, "民謠", "number lang theme category2");
r = row("60111270-民謠-國語.mkv");
eq(r.title, "60111270", "number theme lang title"); eq(r.language, "國語", "number theme lang language"); eq(r.category2, "民謠", "number theme lang category2");

// --- Regressions (previously passing cases) ---
r = row("60110007.mkv");
eq(r.ktv_id, "60110007", "bare numeric id"); eq(r.title, "", "bare numeric title"); eq(r.singer, "", "bare numeric singer");
r = row("林強-愛情研究院.DAT");
eq(r.singer, "林強", "DAT singer"); eq(r.title, "愛情研究院", "DAT title");
r = row("Au-is-雨過之後(國語-男歌星).mpg");
eq(r.singer, "Au-is", "Au-is singer"); eq(r.title, "雨過之後", "Au-is title");
eq(r.language, "國語", "Au-is language"); eq(r.category, "男歌星", "Au-is category");
r = row("孫悅+邰正宵-好人好夢(迴音經典)-國語-合唱.mkv");
eq(r.singer, "孫悅", "duet singer"); eq(r.singer2, "邰正宵", "duet singer2");
eq(r.title, "好人好夢", "duet title"); eq(r.language, "國語", "duet language");
eq(r.category, "合唱", "duet category"); eq(r.category2, "迴音經典", "duet category2");
r = row("Bii-You-re Gone.mkv");
eq(r.singer, "Bii", "Bii singer"); eq(r.title, "You-re Gone", "Bii title keeps hyphen");
r = row("221小伙伴-遙遠的你(國語-男歌星).mp4");
eq(r.singer, "221小伙伴", "221 singer"); eq(r.title, "遙遠的你", "221 title");
eq(r.language, "國語", "221 language"); eq(r.category, "男歌星", "221 category");
r = row("Alphaville-Forever Young(唱唱練歌房)-英語-外國團體.mkv");
eq(r.singer, "Alphaville", "Alphaville singer"); eq(r.title, "Forever Young", "Alphaville title");
eq(r.language, "英語", "Alphaville language"); eq(r.category, "外國團體", "Alphaville category");
eq(r.category2, "唱唱練歌房", "Alphaville category2");
r = row("郁可唯-去有風的地方(左伴右唱)-國語-女歌星.mpg");
eq(r.singer, "郁可唯", "Yu singer"); eq(r.title, "去有風的地方", "Yu title");
eq(r.category2, "左伴右唱", "Yu category2");
r = row("晴天雨.mkv");
eq(r.singer, "", "bare title singer"); eq(r.title, "晴天雨", "bare title");

// --- CSV export + round-trip ---
var rows = [
  { ktv_id: "1931", filename: "1931女子偶像組合盛夏星空.mkv", size_kb: 54591, extension: ".mkv", duration: "03:16", title: "盛夏星空", singer: "1931女子偶像組合", singer2: "", singer3: "", language: "", category: "", category2: "", category3: "" },
  { ktv_id: "5566", filename: "5566-世界最美的風景.mkv", size_kb: 16260, extension: ".mkv", duration: "04:00", title: "世界最美的風景, \"live\"", singer: "5566", singer2: "", singer3: "", language: "國語", category: "團體", category2: "", category3: "" }
];
var csv = rowsToCsv(rows);
eq(csv.charCodeAt(0), 0xFEFF, "csv BOM");
var lines = csv.slice(1).split("\r\n");
eq(lines[0], '"ktv_id","filename","size_kb","extension","duration","title","singer","singer2","singer3","language","category","category2","category3"', "csv header");
eq(lines[1].indexOf('"1931女子偶像組合盛夏星空.mkv"') >= 0, true, "csv row1 filename quoted");
eq(lines[2].indexOf('"世界最美的風景, ""live"""') >= 0, true, "csv comma+quote escaped");
eq(lines[2].indexOf('"5566"') >= 0, true, "csv row2 singer quoted");
// Round-trip through the app's own CSV parser.
var back = parseCsv(csv);
eq(back.length, 2, "csv round-trip row count");
eq(back[0].title, "盛夏星空", "csv round-trip title 1");
eq(back[0].singer, "1931女子偶像組合", "csv round-trip singer 1");
eq(back[1].title, '世界最美的風景, "live"', "csv round-trip title 2");
eq(back[1].size_kb, "16260", "csv round-trip size");
eq(back[1].language, "國語", "csv round-trip language");
eq(rowsToCsv([]).slice(1).split("\r\n")[0].indexOf("ktv_id") >= 0, true, "csv empty list header only");

// --- mergeRow: re-drop fills blanks, never overwrites ---
var ex = { ktv_id: "1931", filename: "1931女子偶像組合盛夏星空.mkv", size_kb: 54591, extension: ".mkv", duration: "03:16", title: "", singer: "", singer2: "", singer3: "", language: "", category: "", category2: "", category3: "" };
var n = mergeRow(ex, { ktv_id: "1931", filename: "1931女子偶像組合盛夏星空.mkv", size_kb: 54591, extension: ".mkv", duration: "", title: "盛夏星空", singer: "1931女子偶像組合", singer2: "", singer3: "", language: "", category: "", category2: "", category3: "" });
eq(n, 2, "mergeRow fills 2 blanks");
eq(ex.title, "盛夏星空", "mergeRow title filled");
eq(ex.singer, "1931女子偶像組合", "mergeRow singer filled");
eq(ex.duration, "03:16", "mergeRow duration preserved");
n = mergeRow(ex, { title: "別的", singer: "別人", duration: "99:99" });
eq(n, 0, "mergeRow overwrites nothing");
eq(ex.title, "盛夏星空", "mergeRow title kept");
eq(ex.duration, "03:16", "mergeRow duration kept 2");
var ex2 = { ktv_id: "", filename: "x.mkv", size_kb: "", extension: "", duration: "", title: "", singer: "", singer2: "", singer3: "", language: "", category: "", category2: "國語-男歌星", category3: "" };
mergeRow(ex2, {});
eq(ex2.language, "國語", "mergeRow splits stored combined category2 language");
eq(ex2.category, "男歌星", "mergeRow splits stored combined category2 category");
eq(ex2.category2, "", "mergeRow splits stored combined category2 cleared");

// --- parseKtvId: the full stem, not just leading digits ---
eq(parseKtvId("60110007.mkv"), "60110007", "ktvid numeric file");
eq(parseKtvId("5566-世界最美的風景.mkv"), "5566-世界最美的風景", "ktvid 5566 full stem");
eq(parseKtvId("5566-我難過.mkv"), "5566-我難過", "ktvid 5566 second song full stem");
eq(parseKtvId("1931女子偶像組合盛夏星空.mkv"), "1931女子偶像組合盛夏星空", "ktvid 1931 full stem");
eq(parseKtvId("1976努特.mpg"), "1976努特", "ktvid 1976 full stem");
eq(parseKtvId("2023全國高中生大合唱See U.mkv"), "2023全國高中生大合唱See U", "ktvid 2023 full stem");
eq(parseKtvId("2024全國高中生大合唱晴天雨.mkv"), "2024全國高中生大合唱晴天雨", "ktvid 2024 full stem");
eq(parseKtvId("4 In Love-Fall In Love.mkv"), "4 In Love-Fall In Love", "ktvid 4 In Love full stem");
eq(parseFilename("5566-世界最美的風景.mkv").ktv_id, "5566-世界最美的風景", "parseFilename ktv_id 5566");
eq(parseFilename("60110007.mkv").ktv_id, "60110007", "parseFilename ktv_id numeric");

// --- mergeRow heals a stale digits-only ktv_id on re-drop/re-import ---
var ex3 = { ktv_id: "5566", filename: "5566-世界最美的風景.mkv", size_kb: 16260, extension: ".mkv", duration: "04:00", title: "世界最美的風景", singer: "5566", singer2: "", singer3: "", language: "", category: "", category2: "", category3: "" };
var n3 = mergeRow(ex3, parseFilename("5566-世界最美的風景.mkv"));
eq(n3, 1, "mergeRow heals ktv_id only");
eq(ex3.ktv_id, "5566-世界最美的風景", "mergeRow ktv_id healed to full stem");
eq(ex3.title, "世界最美的風景", "mergeRow keeps filled title while healing ktv_id");
eq(ex3.duration, "04:00", "mergeRow keeps filled duration while healing ktv_id");
var ex4 = { ktv_id: "1931", filename: "1931女子偶像組合盛夏星空.mkv", size_kb: 54591, extension: ".mkv", duration: "03:16", title: "盛夏星空", singer: "1931女子偶像組合", singer2: "", singer3: "", language: "", category: "", category2: "", category3: "" };
mergeRow(ex4, parseFilename("1931女子偶像組合盛夏星空.mkv"));
eq(ex4.ktv_id, "1931女子偶像組合盛夏星空", "mergeRow ktv_id healed 1931");

console.log("PASS " + pass + " / FAIL " + fail);
process.exit(fail ? 1 : 0);
