type ServiceRegistration = { factory: ServiceFactory<unknown>; singleton: boolean };

class ServiceContainer {
  static #instance: ServiceContainer | null = null;
  #singletons = new Map<string, unknown>();
  #factories = new Map<string, ServiceRegistration>();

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

  register<K extends ServiceName>(name: K, factory: ServiceFactory<ServiceMap[K]>, singleton?: boolean): void;
  register(name: string, factory: ServiceFactory<unknown>, singleton?: boolean): void;
  register(name: string, factory: ServiceFactory<unknown>, singleton = true) {
    if (typeof factory !== 'function') {
      throw new Error(`Factory for service '${name}' must be a function`);
    }

    this.#factories.set(name, { factory, singleton });

    if (this.#singletons.has(name)) {
      this.#singletons.delete(name);
    }
  }

  registerInstance<K extends ServiceName>(name: K, instance: ServiceMap[K]): void;
  registerInstance(name: string, instance: unknown): void;
  registerInstance(name: string, instance: unknown) {
    this.#singletons.set(name, instance);
    this.#factories.set(name, { factory: () => instance, singleton: true });
  }

  get<K extends ServiceName>(name: K): ServiceMap[K];
  get(name: string): unknown;
  get(name: string): unknown {
    if (this.#singletons.has(name)) {
      return this.#singletons.get(name);
    }

    const registration = this.#factories.get(name);
    if (registration == undefined) {
      throw new Error(`Service '${name}' is not registered`);
    }

    const { factory, singleton } = registration;
    const instance = factory(this);

    if (singleton) {
      this.#singletons.set(name, instance);
    }

    return instance;
  }

  has(name: string): boolean {
    return this.#factories.has(name);
  }

  unregister(name: string) {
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

  getRegisteredServices(): string[] {
    return Array.from(this.#factories.keys());
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ServiceContainer;
}
