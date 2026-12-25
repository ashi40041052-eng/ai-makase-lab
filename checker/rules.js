/* PR 表記チェッカーの決まり。ai-affiliate/tools/check_post.py の check() のうち1投稿に関わる決まりを移した物。
   ブラウザでは window.PRChecker、node では require() で使える。入力はどこにも送らない。 */
(function (root) {
  "use strict";

  // 出典(公式のページ)。原文の抜き書きは ~/research/ai-affiliate/sources/ と extracts.json
  var SRC = {
    a8x: { title: "A8.net Xを使ったアフィリエイトガイド", url: "https://www.a8.net/as/x/" },
    a8threads: { title: "A8.net Threadsを使ったアフィリエイトガイド", url: "https://www.a8.net/as/threads/" },
    a8note: { title: "A8.net noteを使ったアフィリエイトガイド", url: "https://www.a8.net/as/note/" },
    a8insta: { title: "A8.net Instagramを使ったアフィリエイトガイド", url: "https://www.a8.net/as/Instagram/" },
    a8tiktok: { title: "A8.net TikTokを使ったアフィリエイトガイド", url: "https://www.a8.net/as/TikTok/" },
    a8yt: { title: "A8.net YouTubeを使ったアフィリエイトガイド", url: "https://www.a8.net/as/youtube/" },
    a8sns: { title: "A8.net SNSアフィリエイトガイドライン", url: "https://www.a8.net/as/sns/" },
    a8pr: { title: "A8.net PR等の表記と広告掲載URLのご提出について", url: "https://www.a8.net/compliance/prNotation-urlSubmission.php" },
    caa: { title: "消費者庁 ステルスマーケティングに関するQ&A", url: "https://www.caa.go.jp/policies/policy/representation/fair_labeling/faq/stealth_marketing/" },
    xpaid: { title: "X 有料パートナーシップに関するポリシー", url: "https://help.x.com/ja/rules-and-policies/paid-partnerships" },
    xspam: { title: "X 信頼性のポリシー(スパムとプラットフォームの操作)", url: "https://help.x.com/ja/rules-and-policies/platform-manipulation" },
    rakuten: { title: "楽天アフィリエイトガイドライン", url: "https://affiliate.rakuten.co.jp/guideline/rule/" },
    tiktok: { title: "TikTok 商用コンテンツ開示設定について", url: "https://ads.tiktok.com/help/article/how-to-turn-on-the-commercial-content-disclosure-setting-in-tiktok" },
    youtube: { title: "YouTube 有料プロダクト プレースメント、スポンサーシップ、おすすめ情報を追加する", url: "https://support.google.com/youtube/answer/154235" },
    pinterest: { title: "Pinterest 商用コンテンツおよびブランドコンテンツのガイドライン", url: "https://policy.pinterest.com/ja/commercial-and-branded-content-guidelines" }
  };

  // 媒体 → 決まり。limit=長さの上限(X は重み、ほかは字数。null は無し)。link=本文にリンクを置けるか。todo=投稿する時に画面でやること
  var MEDIA = {
    "X":         { limit: 280,  link: true,  todo: "出したあと投稿の URL を A8 に提出", src: ["a8x", "a8pr"] },
    "Threads":   { limit: 500,  link: true,  todo: "リンクは Threads 用を選ぶ。出したあと URL を A8 に提出", src: ["a8threads", "a8pr"] },
    "note":      { limit: null, link: true,  todo: "リンクは note 用を選ぶ。ハッシュタグだけの #PR は不可(書き出しに書く)", src: ["a8note"] },
    "ブログ":     { limit: null, link: true,  todo: "ページの冒頭に「アフィリエイト広告を利用しています」を表示", src: ["caa", "a8pr"] },
    "Instagram": { limit: 2200, link: false, todo: "リンクはストーリーズのリンクスタンプかプロフィールへ。タイアップ投稿ラベルを設定", src: ["a8insta"] },
    "TikTok":    { limit: 2200, link: false, todo: "商用コンテンツ開示設定をオンにする。リンクはプロフィールへ", src: ["tiktok", "a8tiktok"] },
    "YouTube":   { limit: 5000, link: true,  todo: "概要欄に「PR」と書いてリンクを置く。有料プロモーションに当たるなら申告にチェック", src: ["a8yt", "youtube"] },
    "Pinterest": { limit: 500,  link: true,  todo: "短縮 URL は一部使えない。同じアフィリエイトのピンを大量に作らない", src: ["pinterest"] }
  };

  var AFF_URL = /(a8\.net|px\.a8|af\.moshimo|amzn\.to|amazon\.co\.jp\/.*tag=|hb\.afl\.rakuten|r10\.to|a\.r10|ck\.jp\.ap\.valuecommerce|t\.afi-b\.com|h\.accesstrade)/i;
  var URL_RE = /https?:\/\/\S+/g;
  var PR_HEAD = /^\s*(#PR|#広告|【PR】|【広告】|PR[\s：:]|広告[\s：:]|.{0,12}(アフィリエイト広告を利用|プロモーションを含))/i;
  var TAG_RE = /[#＃][^\s#＃]+/g;
  var HOLE_RE = /【[^】]*(入れる|確かめる|数字)[^】]*】/;

  // 語 → 理由。A8 の X ガイド「断定的な表現や過度な表現」と景品表示法の誇大表示に当たりやすい語
  var NG = [
    ["絶対", "断定"], ["必ず稼げ", "断定"], ["確実に", "断定"], ["誰でも", "断定"], ["100%", "断定"], ["100％", "断定"],
    ["最安", "根拠の要る最上級"], ["日本一", "根拠の要る最上級"], ["No.1", "根拠の要る最上級"], ["業界最", "根拠の要る最上級"],
    ["治る", "効能の断定(薬機法)"], ["痩せる", "効能の断定(薬機法)"], ["不労所得", "誇大"], ["放置で", "誇大"], ["コピペで", "誇大"]
  ];

  // X の文字数で 2 と数える範囲(東アジアの幅 W・F・A)。build.py が Python の unicodedata から埋める
  var WIDE = [[161,161],[164,164],[167,168],[170,170],[173,174],[176,180],[182,186],[188,191],[198,198],[208,208],[215,216],[222,225],[230,230],[232,234],[236,237],[240,240],[242,243],[247,250],[252,252],[254,254],[257,257],[273,273],[275,275],[283,283],[294,295],[299,299],[305,307],[312,312],[319,322],[324,324],[328,331],[333,333],[338,339],[358,359],[363,363],[462,462],[464,464],[466,466],[468,468],[470,470],[472,472],[474,474],[476,476],[593,593],[609,609],[708,708],[711,711],[713,715],[717,717],[720,720],[728,731],[733,733],[735,735],[768,879],[913,929],[931,937],[945,961],[963,969],[1025,1025],[1040,1103],[1105,1105],[4352,4447],[8208,8208],[8211,8214],[8216,8217],[8220,8221],[8224,8226],[8228,8231],[8240,8240],[8242,8243],[8245,8245],[8251,8251],[8254,8254],[8308,8308],[8319,8319],[8321,8324],[8364,8364],[8451,8451],[8453,8453],[8457,8457],[8467,8467],[8470,8470],[8481,8482],[8486,8486],[8491,8491],[8531,8532],[8539,8542],[8544,8555],[8560,8569],[8585,8585],[8592,8601],[8632,8633],[8658,8658],[8660,8660],[8679,8679],[8704,8704],[8706,8707],[8711,8712],[8715,8715],[8719,8719],[8721,8721],[8725,8725],[8730,8730],[8733,8736],[8739,8739],[8741,8741],[8743,8748],[8750,8750],[8756,8759],[8764,8765],[8776,8776],[8780,8780],[8786,8786],[8800,8801],[8804,8807],[8810,8811],[8814,8815],[8834,8835],[8838,8839],[8853,8853],[8857,8857],[8869,8869],[8895,8895],[8978,8978],[8986,8987],[9001,9002],[9193,9196],[9200,9200],[9203,9203],[9312,9449],[9451,9547],[9552,9587],[9600,9615],[9618,9621],[9632,9633],[9635,9641],[9650,9651],[9654,9655],[9660,9661],[9664,9665],[9670,9672],[9675,9675],[9678,9681],[9698,9701],[9711,9711],[9725,9726],[9733,9734],[9737,9737],[9742,9743],[9748,9749],[9756,9756],[9758,9758],[9776,9783],[9792,9792],[9794,9794],[9800,9811],[9824,9825],[9827,9829],[9831,9834],[9836,9837],[9839,9839],[9855,9855],[9866,9871],[9875,9875],[9886,9887],[9889,9889],[9898,9899],[9917,9919],[9924,9953],[9955,9955],[9960,9983],[9989,9989],[9994,9995],[10024,10024],[10045,10045],[10060,10060],[10062,10062],[10067,10069],[10071,10071],[10102,10111],[10133,10135],[10160,10160],[10175,10175],[11035,11036],[11088,11088],[11093,11097],[11904,11929],[11931,12019],[12032,12245],[12272,12350],[12353,12438],[12441,12543],[12549,12591],[12593,12686],[12688,12773],[12783,12830],[12832,42124],[42128,42182],[43360,43388],[44032,55203],[57344,64255],[65024,65049],[65072,65106],[65108,65126],[65128,65131],[65281,65376],[65504,65510],[65533,65533],[94176,94180],[94192,94198],[94208,101589],[101631,101662],[101760,101874],[110576,110579],[110581,110587],[110589,110590],[110592,110882],[110898,110898],[110928,110930],[110933,110933],[110948,110951],[110960,111355],[119552,119638],[119648,119670],[126980,126980],[127183,127183],[127232,127242],[127248,127277],[127280,127337],[127344,127404],[127488,127490],[127504,127547],[127552,127560],[127568,127569],[127584,127589],[127744,127776],[127789,127797],[127799,127868],[127870,127891],[127904,127946],[127951,127955],[127968,127984],[127988,127988],[127992,128062],[128064,128064],[128066,128252],[128255,128317],[128331,128334],[128336,128359],[128378,128378],[128405,128406],[128420,128420],[128507,128591],[128640,128709],[128716,128716],[128720,128722],[128725,128728],[128732,128735],[128747,128748],[128756,128764],[128992,129003],[129008,129008],[129292,129338],[129340,129349],[129351,129535],[129648,129660],[129664,129674],[129678,129734],[129736,129736],[129741,129756],[129759,129770],[129775,129784],[131072,196605],[196608,262141],[917760,917999],[983040,1048573],[1048576,1114109]];

  function isWide(cp) {
    var lo = 0, hi = WIDE.length - 1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (cp < WIDE[mid][0]) hi = mid - 1;
      else if (cp > WIDE[mid][1]) lo = mid + 1;
      else return true;
    }
    return false;
  }

  // X の文字数の数え方(全角 2・半角 1、URL は 23)。無料アカウントの上限は 280
  function weight(s) {
    var urls = s.match(URL_RE) || [];
    var n = 0;
    for (var ch of s.replace(URL_RE, "")) n += isWide(ch.codePointAt(0)) ? 2 : 1;
    return n + 23 * urls.length;
  }

  function hit(cond, level, msg) { return cond ? [{ level: level, msg: msg }] : []; }

  // 決まりの表。hits(c) は当たった物を [{level, msg}] で返す。並びは check_post.py の check() と同じ
  var RULES = [
    { id: "pr-head", src: function (c) { return ["a8x", "a8pr", "caa"].concat(c.md.src); },
      hits: function (c) { return hit(c.ad && !PR_HEAD.test(c.body), "エラー", "広告なのに冒頭に #PR が無い(A8 の X ガイド: 投稿の冒頭に記載)"); } },
    { id: "aff-not-ad", src: ["a8pr", "xpaid"],
      hits: function (c) { return hit(!c.ad && c.urls.some(function (u) { return AFF_URL.test(u); }), "エラー", "アフィリエイトのリンクがあるのに「広告: いいえ」になっている"); } },
    { id: "ad-no-link", src: [],
      hits: function (c) { return hit(c.ad && c.body.indexOf("【リンク】") < 0 && c.urls.length === 0, "注意", "広告なのにリンクも【リンク】の印も無い"); } },
    { id: "reply", src: ["xspam", "rakuten", "caa"],
      hits: function (c) { return hit(c.body.charAt(0) === "@", "エラー", "他人への返信にリンクや宣伝を置かない(X: 関連のない返信での宣伝は禁止。楽天: 返信へのリンク掲載は禁止)"); } },
    { id: "hashtags", src: ["a8x"],
      hits: function (c) { return hit(c.tags.length > 2, "注意", "ハッシュタグが " + c.tags.length + " 個(多いと #PR が埋もれる。2個まで)"); } },
    { id: "ng-words", src: ["a8x"],
      hits: function (c) {
        return NG.filter(function (w) { return c.body.indexOf(w[0]) >= 0; })
          .map(function (w) { return { level: c.ad ? "エラー" : "注意", msg: "「" + w[0] + "」= " + w[1] + "。根拠を書くか言い換える" }; });
      } },
    { id: "length", src: function (c) { return c.md.src; },
      hits: function (c) { return hit(c.md.limit && c.size > c.md.limit, "注意", "長さ " + c.size + "(" + c.media + " の上限 " + c.md.limit + " を超える)"); } },
    { id: "no-link-media", src: function (c) { return c.md.src; },
      hits: function (c) { return hit(!c.md.link && c.urls.length > 0, "注意", c.media + " は本文のリンクが押せない。" + c.md.todo); } },
    { id: "todo", src: function (c) { return c.md.src; },
      hits: function (c) { return hit(c.ad, "やること", c.media + ": " + c.md.todo); } },
    { id: "empty", src: [],
      hits: function (c) { return hit(!c.body, "エラー", "本文が無い"); } },
    { id: "hole", src: [],
      hits: function (c) { return hit(c.body.indexOf("【") >= 0 && HOLE_RE.test(c.body), "注意", "【 】の穴が残っている(出す前に本人の実数・実体験で埋める)"); } }
  ];

  // body: 投稿文、opts: {media: "X", ad: true}。返り値: [{id, level, msg, sources: [{title, url}]}]
  function check(body, opts) {
    var b = String(body || "").trim();
    var media = (opts && opts.media) || "X";
    var md = MEDIA[media] || MEDIA["X"];
    var c = { body: b, media: media, md: md, ad: !!(opts && opts.ad),
              urls: b.match(URL_RE) || [], tags: b.match(TAG_RE) || [],
              size: media === "X" ? weight(b) : Array.from(b).length };
    var out = [];
    RULES.forEach(function (r) {
      var keys = typeof r.src === "function" ? r.src(c) : r.src;
      var sources = keys.filter(function (k, i) { return keys.indexOf(k) === i; }).map(function (k) { return SRC[k]; });
      r.hits(c).forEach(function (h) { out.push({ id: r.id, level: h.level, msg: h.msg, sources: sources }); });
    });
    return out;
  }

  var api = { check: check, weight: weight, MEDIA: MEDIA, RULES: RULES, SRC: SRC, NG: NG };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PRChecker = api;
})(this);
