import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("./StorefrontMixin.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

for (const [label, failure, signedOut] of [
  ["revoked", null, true],
  ["expired", { response: { status: 401 } }, true],
  ["issued for a different shop", { error: true, code: 11000 }, true],
  ["access forbidden", { response: { status: 403 } }, false],
  ["another business rejection", { error: true, code: 11001 }, false],
  ["server unavailable", { response: { status: 503 } }, false],
  ["network failure", { code: "ERR_NETWORK" }, false],
]) {
  test(`logout when ${label}`, async () => {
    const calls = [];
    const window = {
      $storefront: {
        prefix_url: "/@fixture",
        auth: { logout: async () => { if (failure) throw failure; } },
        user: { setCurrentUser: (user) => calls.push(["sdk", user]) },
      },
      $cookies: { remove: (...args) => calls.push(["cookie", ...args]) },
      axios: { defaults: { headers: { common: { Authorization: "fixture" } } } },
    };
    const exports = {};
    vm.runInNewContext(outputText, { exports, window, require(name) {
      if (name === "vue") return { defineComponent: (component) => component };
      if (name.includes("NativeAppInterface")) return { NativeInterfaceUser: (user) => calls.push(["native", user]) };
      if (name.includes("NotificationService")) return { __esModule: true, default: { showLaravelError: (error) => calls.push(["error", error]) } };
      return {};
    } });
    const context = {
      ...exports.default.methods,
      $store: { commit: (field, value) => calls.push([field, value]) },
      $route: { matched: [] },
      fetchBasketAndShop: () => calls.push(["reload"]),
    };
    await context.Logout((state) => calls.push(["result", state]));

    assert.equal(window.axios.defaults.headers.common.Authorization, signedOut ? undefined : "fixture");
    if (signedOut) {
      assert.deepEqual(calls[0], ["cookie", "access_token", "/@fixture", null]);
      for (const field of ["sdk", "native", "setAuthUser", "setBasketPhysical", "setBasketFile", "setBasketVirtual", "setBasketService", "setBasketSubscription"]) {
        assert.deepEqual(calls.find(([name]) => name === field), [field, null]);
      }
      assert.deepEqual(calls.slice(-2), [["reload"], ["result", "success"]]);
    } else {
      assert.deepEqual(calls, [["error", failure], ["result", "failed"]]);
    }
  });
}
