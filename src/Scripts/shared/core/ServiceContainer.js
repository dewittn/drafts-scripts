class ServiceContainer {
  static #instance = null;
  #singletons = new Map();
  #factories = new Map();

  constructor() {
    if (ServiceContainer.#instance) {
      return ServiceContainer.#instance;
    }
    ServiceContainer.#instance = this;
  }

  static getInstance() {
    if (!ServiceContainer.#instance) {
      ServiceContainer.#instance = new ServiceContainer();
    }
    return ServiceContainer.#instance;
  }

  /**
   * @param {string} name
   * @param {Function} factory
   * @param {boolean} singleton
   */
  register(name, factory, singleton = true) {
    if (typeof factory !== 'function') {
      throw new Error(`Factory for service '${name}' must be a function`);
    }

    this.#factories.set(name, { factory, singleton });

    if (this.#singletons.has(name)) {
      this.#singletons.delete(name);
    }
  }

  /**
   * @param {string} name
   * @param {*} instance
   */
  registerInstance(name, instance) {
    this.#singletons.set(name, instance);
    this.#factories.set(name, { factory: () => instance, singleton: true });
  }

  /**
   * @param {string} name
   * @returns {*}
   */
  get(name) {
    if (this.#singletons.has(name)) {
      return this.#singletons.get(name);
    }

    if (!this.#factories.has(name)) {
      throw new Error(`Service '${name}' is not registered`);
    }

    const { factory, singleton } = this.#factories.get(name);
    const instance = factory(this);

    if (singleton) {
      this.#singletons.set(name, instance);
    }

    return instance;
  }

  /**
   * @param {string} name
   * @returns {boolean}
   */
  has(name) {
    return this.#factories.has(name);
  }

  /**
   * @param {string} name
   */
  unregister(name) {
    this.#factories.delete(name);
    this.#singletons.delete(name);
  }

  reset() {
    this.#singletons.clear();
    this.#factories.clear();
  }

  resetSingletons() {
    this.#singletons.clear();
  }

  /**
   * @returns {string[]}
   */
  getRegisteredServices() {
    return Array.from(this.#factories.keys());
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ServiceContainer;
}