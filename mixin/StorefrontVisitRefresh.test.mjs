import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("./StorefrontMixin.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

/** One page load. `answers` are the answers of the server in order; an Error is a failed request. */
function openPage(answers, { signedInByRedirect = false, android, storefront } = {}) {
  const asked = [];
  const headers = {};
  let shop = {};
  const window = {
    SelldoneUser: signedInByRedirect ? { access_token: "fixture" } : undefined,
    axios: { defaults: { headers: { common: headers } } },
    $storefront: {
      currency: { code: "USD" },
      database: { language: { getLanguage: () => null } },
      shop: { fetchStorefrontShop: storefront, fetchShop: async (refresh) => {
        asked.push(refresh);
        const answer = answers.shift();
        if (answer instanceof Error) throw answer;
        return { ...answer, shop: { currencies: ["USD"], ...answer.shop } };
      } },
    },
  };
  const storage = { getItem: () => (signedInByRedirect ? "/cart" : null), setItem() {} };
  const exports = {};
  vm.runInNewContext(outputText, { exports, window, Android: android, console, sessionStorage: storage, localStorage: storage, require(name) {
    if (name === "vue") return { defineComponent: (component) => component };
    if (name.includes("NotificationService")) return { __esModule: true, default: { showLaravelError() {} } };
    if (name.includes("HealthCheck")) return { StorefrontShopHealthCheck: { Check() {} } };
    if (name.includes("StorefrontSeo")) return { StorefrontSeo: { productLanguage: () => null } };
    if (name.includes("NativeAppInterface")) return { NativeInterfaceShop() {} };
    if (name.includes("StorefrontLocalStorages")) return { StorefrontLocalStorages: { GetSeenPopups: () => "seen-pops" } };
    return {};
  } });
  const page = {
    ...exports.default.methods,
    $store: { commit: (name, value) => { if (name === "setShop") shop = value; } },
    $localstorage_base_path: () => "",
    setBasket() {}, setClub() {}, setOrdersState() {},
  };
  return { asked, headers, load: () => page.fetchBasketAndShop(), shop: () => shop };
}

test("menu links are checked once per tree, including Page Builder links, while a new footer is checked on each visit", () => {
  const source = readFileSync(new URL("../helpers/StorefrontShopHealthCheck.ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const menus = [{ menu: [{ page: { content: { sections: [{ to: "/page" }] } } }] }];
  const window = { shop: { menus } };
  const exports = {};
  vm.runInNewContext(outputText, { exports, window, console: { error() {} } });
  const checked = [];
  const router = { resolve(to) { checked.push(to); return to === "/gone" ? {} : { name: "page" }; } };
  const check = exports.StorefrontShopHealthCheck.Check;
  check(router, window.shop);
  check(router, { menus, footer: { to: "/footer" } });
  const changed = { menus: [{ menu: [{ to: "/gone" }] }] };
  check(router, changed);
  assert.equal(changed.menus[0].menu[0].to, null);
  assert.deepEqual(checked, ["/page", "/footer", "/gone"]);
});

test("the browser opts in once and the Android bridge always receives a full shop", async () => {
  const asked = [];
  const storefront = async refresh => {
    asked.push(refresh);
    return { shop: { currencies: ["USD"] } };
  };
  const browser = openPage([], { storefront });
  await browser.load();
  assert.deepEqual(browser.asked, []);
  const native = openPage([{ shop: { title: "Full" } }], { android: {}, storefront });
  await native.load();
  assert.deepEqual(native.asked, [false]);
  assert.equal(native.shop().title, "Full");
  assert.deepEqual(asked, [false]);
});

test("only the first load of a page is a visit", async () => {
  const popup = { content: "first" };
  const page = openPage([{ shop: { popup }, seen_pops: { 1: "now" } }, { shop: {} }, { shop: { popup: { content: "for members" } } }]);

  await page.load();
  assert.equal(page.headers["S-Pops"], '{"1":"now"}', "The next request tells the server which popup was seen.");
  await page.load();
  assert.equal(page.shop().popup, popup, "A refresh keeps the popup on screen.");
  await page.load();
  assert.equal(page.shop().popup.content, "for members");
  assert.deepEqual(page.asked, [false, true, true]);
});

test("a failed first load is not a visit yet", async () => {
  const page = openPage([new Error("offline"), { shop: {} }]);
  await page.load();
  await page.load();
  assert.deepEqual(page.asked, [false, false]);
});

test("coming back from the sign-in page continues the visit", async () => {
  const page = openPage([{ shop: {} }], { signedInByRedirect: true });
  await page.load();
  assert.deepEqual(page.asked, [true]);
});
