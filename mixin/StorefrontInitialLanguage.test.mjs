import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const { outputText } = ts.transpileModule(read("./StorefrontMixin.ts"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

async function shopFetches(header, locale) {
  let fetches = 0;
  const window = {
    axios: { defaults: { headers: { common: header ? { "X-Localization": header } : {} } } },
    OverrideShopLanguagePacks: { [locale]: {} },
  };
  const exports = {};
  vm.runInNewContext(outputText, { exports, window, console: { log() {}, error() {} }, require(name) {
    if (name === "vue") return { defineComponent: (component) => component };
    if (name.endsWith("/Language")) return { Language: { en: { code: "en", locale: "en" }, fa: { code: "fa", locale: "fa" }, "zh-tw": { code: "zh-tw", locale: "zh" } } };
    if (name.includes("i18n_shop")) return { loadLanguageAsyncShop: async () => {}, i18n: { global: { getLocaleMessage: () => ({}), setLocaleMessage() {} } } };
    if (name.startsWith("lodash")) return Object.assign((...parts) => Object.assign(...parts), { merge: Object.assign });
    return {};
  } });
  await exports.default.methods.setCurrentLanguage.call({ fetchBasketAndShop: async () => { fetches++; } }, locale);
  return fetches;
}

test("the shop is fetched again only when its language really changes", async () => {
  assert.equal(await shopFetches("en", "en"), 0);
  assert.equal(await shopFetches("en", "fa"), 1);
  // Without the header the call cannot know the language of the data on screen.
  assert.equal(await shopFetches(null, "en"), 1);
  // Taiwanese Chinese has the locale `zh`. The server keeps translations under the code, so the code is what counts.
  assert.equal(await shopFetches("zh-tw", "zh-tw"), 0);
  assert.equal(await shopFetches("zh", "zh-tw"), 1);
});

test("the app sets the language header before its first language call", () => {
  const app = read("../StorefrontApp.vue");
  const header = app.indexOf('Language[initial_language]?.code');
  assert.ok(header > 0 && header < app.indexOf("this.setCurrentLanguage(initial_language)"));
});

test("the first request asks for the saved language only when the shop offers it", () => {
  const app = read("../StorefrontApp.vue");
  const start = app.indexOf("const saved_language =");
  const block = app.slice(start, app.indexOf("this.fetchBasketAndShop();", start)).replace(/}\s*$/, "");
  const languages = ["en", "zh-tw"];
  const headerFor = (saved, productLanguage = null) => {
    const window = {
      shop: {},
      axios: { defaults: { headers: { common: {} } } },
      $storefront: { database: { language: { getLanguage: () => (saved ? { code: saved } : null) } } },
    };
    new Function("window", "ShopOptionsHelper", "productLanguage", block).call(
      { shop: { language: "en" } }, window, { GetLanguages: () => languages }, productLanguage,
    );
    return window.axios.defaults.headers.common["X-Localization"];
  };
  assert.equal(headerFor("zh-tw"), "zh-tw");
  assert.equal(headerFor("zh-tw", "fa"), "fa");
  assert.equal(headerFor("uz"), "en");
  assert.equal(headerFor(null), "en");
});
