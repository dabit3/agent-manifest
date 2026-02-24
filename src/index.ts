// Types
export type {
  AgentManifest,
  Capability,
  CapabilityExample,
  SchemaDefinition,
  Requirements,
  Permission,
  Behaviors,
  Communication,
  CommunicationProtocol,
  ValidationResult,
  ValidationError,
  ValidationWarning,
  CompatibilityResult,
} from './types.js';

// Validation
export { validate, parse, load } from './validator.js';

// Compatibility
export {
  checkCapabilities,
  checkPermissions,
  checkCommunication,
  checkCompatibility,
  findAgentsForCapability,
  compatibilityScore,
} from './compatibility.js';

// Generator
export {
  ManifestBuilder,
  createManifest,
  generateTemplate,
} from './generator.js';
