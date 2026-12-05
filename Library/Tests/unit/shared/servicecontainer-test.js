require("../Tests/fixtures/assertions.js");

require("shared/core/ServiceContainer.js");

const test = new TestAssertions("ServiceContainer");

function countingFactory() {
  const factory = () => {
    factory.calls++;
    return {};
  };
  factory.calls = 0;
  return factory;
}

test.section("getInstance()");

const container = ServiceContainer.getInstance();
test.assert(ServiceContainer.getInstance() === container, "every caller shares one container");

test.section("Lazy singletons");

const lazy = countingFactory();
container.register("lazy", lazy);
test.assertEqual(lazy.calls, 0, "registering does not build the service");
test.assert(container.has("lazy"), "a registered service is known before it is built");

const first = container.get("lazy");
test.assertEqual(lazy.calls, 1, "the first get() builds the service");
test.assert(container.get("lazy") === first, "later calls return the cached instance");
test.assertEqual(lazy.calls, 1, "the factory runs only once");

test.section("Re-registering");

const oldService = { version: 1 };
const newService = { version: 2 };
container.register("swapped", () => oldService);
container.get("swapped");
container.register("swapped", () => newService);
test.assert(container.get("swapped") === newService, "re-registering replaces the cached instance");

test.section("Errors");

test.assert(!container.has("missing"), "has() is false for an unregistered service");
test.assertThrows(() => container.get("missing"), "get() throws for an unregistered service", "not registered");
test.assertThrows(
  () => container.register("broken", /** @type {any} */ ("not a function")),
  "register() refuses a factory that is not a function",
  "must be a function",
);

test.summary();
