// Jest-only module mapper. Production uses the installed BullMQ package.
export class Queue {
  constructor(...args: unknown[]) { void args; }
  async add(...args: unknown[]) { void args; return {}; }
  async getJob(id: string) { void id; return undefined; }
}

export class Worker {
  constructor(...args: unknown[]) { void args; }
  on(...args: unknown[]) { void args; }
}

export class QueueScheduler {
  constructor(...args: unknown[]) { void args; }
}

export type Job = unknown;
