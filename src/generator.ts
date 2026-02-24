import type { AgentManifest, Capability, Permission } from './types.js';

/**
 * Builder for creating agent manifests programmatically
 */
export class ManifestBuilder {
  private manifest: Partial<AgentManifest> = {};
  
  constructor(name: string, version: string) {
    this.manifest.name = name;
    this.manifest.version = version;
    this.manifest.capabilities = [];
  }
  
  description(desc: string): this {
    this.manifest.description = desc;
    return this;
  }
  
  author(author: string): this {
    this.manifest.author = author;
    return this;
  }
  
  homepage(url: string): this {
    this.manifest.homepage = url;
    return this;
  }
  
  license(license: string): this {
    this.manifest.license = license;
    return this;
  }
  
  capability(cap: Capability): this {
    this.manifest.capabilities!.push(cap);
    return this;
  }
  
  models(...models: string[]): this {
    this.manifest.requirements = this.manifest.requirements || {};
    this.manifest.requirements.models = models;
    return this;
  }
  
  tools(...tools: string[]): this {
    this.manifest.requirements = this.manifest.requirements || {};
    this.manifest.requirements.tools = tools;
    return this;
  }
  
  memory(mem: string): this {
    this.manifest.requirements = this.manifest.requirements || {};
    this.manifest.requirements.memory = mem;
    return this;
  }
  
  permissions(...perms: Permission[]): this {
    this.manifest.requirements = this.manifest.requirements || {};
    this.manifest.requirements.permissions = perms;
    return this;
  }
  
  autonomy(level: 'supervised' | 'semi-autonomous' | 'autonomous'): this {
    this.manifest.behaviors = this.manifest.behaviors || {};
    this.manifest.behaviors.autonomy = level;
    return this;
  }
  
  errorHandling(strategy: 'fail-fast' | 'retry' | 'escalate' | 'fallback'): this {
    this.manifest.behaviors = this.manifest.behaviors || {};
    this.manifest.behaviors.errorHandling = strategy;
    return this;
  }
  
  timeout(seconds: number): this {
    this.manifest.behaviors = this.manifest.behaviors || {};
    this.manifest.behaviors.timeout = seconds;
    return this;
  }
  
  maxIterations(max: number): this {
    this.manifest.behaviors = this.manifest.behaviors || {};
    this.manifest.behaviors.maxIterations = max;
    return this;
  }
  
  concurrency(max: number): this {
    this.manifest.behaviors = this.manifest.behaviors || {};
    this.manifest.behaviors.concurrency = max;
    return this;
  }
  
  protocols(...protocols: ('a2a' | 'mcp' | 'openai-functions' | 'langchain-tools' | 'custom')[]): this {
    this.manifest.communication = this.manifest.communication || {};
    this.manifest.communication.protocols = protocols;
    return this;
  }
  
  accepts(...taskTypes: string[]): this {
    this.manifest.communication = this.manifest.communication || {};
    this.manifest.communication.accepts = taskTypes;
    return this;
  }
  
  delegates(...taskTypes: string[]): this {
    this.manifest.communication = this.manifest.communication || {};
    this.manifest.communication.delegates = taskTypes;
    return this;
  }
  
  metadata(data: Record<string, unknown>): this {
    this.manifest.metadata = data;
    return this;
  }
  
  build(): AgentManifest {
    if (!this.manifest.name || !this.manifest.version || !this.manifest.capabilities?.length) {
      throw new Error('Manifest requires name, version, and at least one capability');
    }
    return this.manifest as AgentManifest;
  }
  
  toJSON(): string {
    return JSON.stringify(this.build(), null, 2);
  }
}

/**
 * Create a new manifest builder
 */
export function createManifest(name: string, version: string): ManifestBuilder {
  return new ManifestBuilder(name, version);
}

/**
 * Generate a minimal manifest template
 */
export function generateTemplate(name: string): AgentManifest {
  return {
    name,
    version: '1.0.0',
    description: 'Description of what this agent does',
    author: 'Your Name',
    license: 'MIT',
    capabilities: [
      {
        name: 'example-capability',
        description: 'What this capability does',
        input: {
          type: 'object',
          properties: {
            query: { type: 'string' },
          },
          required: ['query'],
        },
        output: {
          type: 'object',
          properties: {
            result: { type: 'string' },
          },
        },
        examples: [
          {
            input: { query: 'example input' },
            output: { result: 'example output' },
            description: 'Basic usage example',
          },
        ],
        reliability: 0.95,
        latency: 'fast',
        cost: 'low',
      },
    ],
    requirements: {
      models: ['gpt-4', 'claude-3'],
      permissions: ['network:outbound'],
    },
    behaviors: {
      autonomy: 'supervised',
      errorHandling: 'escalate',
      timeout: 300,
      maxIterations: 10,
    },
    communication: {
      protocols: ['a2a', 'mcp'],
      accepts: ['general-query'],
      delegates: [],
    },
  };
}
