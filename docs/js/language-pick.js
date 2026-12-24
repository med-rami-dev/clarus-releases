// The language menu on every page. js/i18n.js does the translating and remembers the choice.
(() => {
  const menus = document.querySelectorAll("[data-lang-pick]");
  for (const menu of menus) {
    for (const [code, name] of Object.entries(i18n.langs)) {
      const o = new Option(name, code);
      o.lang = code;
      menu.append(o);
    }
    menu.addEventListener("change", () => i18n.set(menu.value));
  }
  const show = () => {
    for (const menu of menus) menu.value = i18n.lang;
    // the policy and terms: a translation says that the English text is the one that counts
    for (const note of document.querySelectorAll(".translated-note")) note.hidden = i18n.lang === "en";
  };
  addEventListener("langchange", show);
  show();
})();
