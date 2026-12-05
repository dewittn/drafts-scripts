class ServiceContainer {
  static #instance: ServiceContainer | null = null;
  #singletons = new Map<string, unknown>();
  #factories = new Map<string, ServiceFactory<unknown>>();

  constructor() {
    if (ServiceContainer.#instance) {
      return ServiceContainer.#instance;
    }
    ServiceContainer.#instance = this;
  }

  static getInstance(): ServiceContainer {
    if (!ServiceContainer.#instance) {
      ServiceContainer.#instance = new ServiceContainer();
    }
    return ServiceContainer.#instance;
  }

  register<K extends ServiceName>(name: K, factory: ServiceFactory<ServiceMap[K]>): void;
  register(name: string, factory: ServiceFactory<unknown>): void;
  register(name: string, factory: ServiceFactory<unknown>) {
    if (typeof factory !== 'function') {
      throw new Error(`Factory for service '${name}' must be a function`);
    }

    this.#factories.set(name, factory);
    this.#singletons.delete(name);
  }

  get<K extends ServiceName>(name: K): ServiceMap[K];
  get(name: string): unknown;
  get(name: string): unknown {
    if (this.#singletons.has(name)) {
      return this.#singletons.get(name);
    }

    const factory = this.#factories.get(name);
    if (factory == undefined) {
      throw new Error(`Service '${name}' is not registered`);
    }

    const instance = factory(this);
    this.#singletons.set(name, instance);
    return instance;
  }

  has(name: string): boolean {
    return this.#factories.has(name);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ServiceContainer;
}
