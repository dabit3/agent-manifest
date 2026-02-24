/**
 * Agent capability definition
 */
export interface Capability {
  /** Capability identifier (lowercase, hyphens allowed) */
  name: string;
  /** What this capability does */
  description: string;
  /** Input schema for this capability */
  input?: SchemaDefinition;
  /** Output schema for this capability */
  output?: SchemaDefinition;
  /** Example inputs and outputs */
  examples?: CapabilityExample[];
  /** Expected reliability score (0-1) */
  reliability?: number;
  /** Expected latency category */
  latency?: 'instant' | 'fast' | 'moderate' | 'slow';
  /** Expected cost category */
  cost?: 'free' | 'low' | 'moderate' | 'high';
}

export interface CapabilityExample {
  input?: unknown;
  output?: unknown;
  description?: string;
}

export interface SchemaDefinition {
  type?: string;
  properties?: Record<string, unknown>;
  required?: string[];
  items?: unknown;
  additionalProperties?: unknown;
}

/**
 * Runtime requirements for an agent
 */
export interface Requirements {
  /** Compatible LLM models */
  models?: string[];
  /** Required external tools or APIs */
  tools?: string[];
  /** Minimum memory requirement */
  memory?: string;
  /** Required permissions */
  permissions?: Permission[];
}

export type Permission =
  | 'filesystem:read'
  | 'filesystem:write'
  | 'network:outbound'
  | 'network:inbound'
  | 'shell:execute'
  | 'browser:control'
  | 'secrets:access'
  | 'human:approval';

/**
 * Behavioral characteristics of an agent
 */
export interface Behaviors {
  /** Level of autonomous operation */
  autonomy?: 'supervised' | 'semi-autonomous' | 'autonomous';
  /** How the agent handles errors */
  errorHandling?: 'fail-fast' | 'retry' | 'escalate' | 'fallback';
  /** Default timeout in seconds */
  timeout?: number;
  /** Maximum iterations for agentic loops */
  maxIterations?: number;
  /** Maximum concurrent operations */
  concurrency?: number;
}

/**
 * Communication interfaces for multi-agent scenarios
 */
export interface Communication {
  /** Supported communication protocols */
  protocols?: CommunicationProtocol[];
  /** Task types this agent can accept from others */
  accepts?: string[];
  /** Task types this agent may delegate to others */
  delegates?: string[];
}

export type CommunicationProtocol =
  | 'a2a'
  | 'mcp'
  | 'openai-functions'
  | 'langchain-tools'
  | 'custom';

/**
 * Complete agent manifest
 */
export interface AgentManifest {
  /** Unique identifier for the agent */
  name: string;
  /** Semantic version */
  version: string;
  /** Human-readable description */
  description?: string;
  /** Agent author or maintainer */
  author?: string;
  /** Documentation URL */
  homepage?: string;
  /** SPDX license identifier */
  license?: string;
  /** List of capabilities this agent provides */
  capabilities: Capability[];
  /** Runtime requirements */
  requirements?: Requirements;
  /** Behavioral characteristics */
  behaviors?: Behaviors;
  /** Communication interfaces */
  communication?: Communication;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  path: string;
  message: string;
  keyword?: string;
}

export interface ValidationWarning {
  path: string;
  message: string;
  suggestion?: string;
}

/**
 * Compatibility check result
 */
export interface CompatibilityResult {
  compatible: boolean;
  missingCapabilities: string[];
  missingPermissions: Permission[];
  unsupportedProtocols: string[];
  details: string[];
}
