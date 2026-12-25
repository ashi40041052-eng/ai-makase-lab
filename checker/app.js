/* チェッカーの画面。判定は rules.js の PRChecker.check()。通信はしない。 */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var form = $("checker");
  var LEVELS = [["エラー", "エラー(直してから出す)"], ["注意", "注意(見直す)"], ["やること", "投稿する時にやること"]];

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function render() {
    var body = $("body").value;
    var media = $("media").value;
    var ad = form.querySelector('input[name="ad"]:checked').value === "yes";
    var md = PRChecker.MEDIA[media];
    var trimmed = body.trim();
    var size = media === "X" ? PRChecker.weight(trimmed) : Array.from(trimmed).length;
    $("size").textContent = "長さ " + size + (md.limit ? " / 上限 " + md.limit : "") + (media === "X" ? "(X の数え方)" : "(字数)");

    var res = trimmed ? PRChecker.check(body, { media: media, ad: ad }) : [];
    var groups = $("groups");
    groups.textContent = "";
    if (!trimmed) { $("summary").textContent = "投稿文を貼ると、ここに結果が出ます。"; return; }
    var count = function (lv) { return res.filter(function (r) { return r.level === lv; }).length; };
    $("summary").textContent = "エラー " + count("エラー") + " 件、注意 " + count("注意") + " 件。" +
      (count("エラー") ? "" : "エラーはありません。");

    LEVELS.forEach(function (lv) {
      var items = res.filter(function (r) { return r.level === lv[0]; });
      if (!items.length) return;
      var box = el("div", "group level-" + lv[0]);
      box.dataset.level = lv[0];
      box.appendChild(el("h3", null, lv[1]));
      var ul = el("ul");
      items.forEach(function (r) {
        var li = el("li");
        li.dataset.rule = r.id;
        li.appendChild(el("p", "msg", r.msg));
        if (r.sources.length) {
          var src = el("p", "src", "出典: ");
          r.sources.forEach(function (s, i) {
            if (i) src.appendChild(document.createTextNode("、"));
            var a = el("a", null, s.title);
            a.href = s.url; a.target = "_blank"; a.rel = "noopener";
            src.appendChild(a);
          });
          li.appendChild(src);
        }
        ul.appendChild(li);
      });
      box.appendChild(ul);
      groups.appendChild(box);
    });
  }

  form.addEventListener("input", render);
  form.addEventListener("change", render);
  render();
})();
