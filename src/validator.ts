import Ajv, { type ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  AgentManifest,
  ValidationResult,
  ValidationError,
  ValidationWarning,
} from './types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

let schemaCache: object | null = null;

function loadSchema(): object {
  if (schemaCache) return schemaCache;
  
  // Try multiple paths for schema location
  const possiblePaths = [
    join(__dirname, '..', 'schema', 'agent-manifest.schema.json'),
    join(__dirname, '..', '..', 'schema', 'agent-manifest.schema.json'),
  ];
  
  for (const schemaPath of possiblePaths) {
    try {
      const content = readFileSync(schemaPath, 'utf-8');
      schemaCache = JSON.parse(content);
      return schemaCache!;
    } catch {
      continue;
    }
  }
  
  throw new Error('Could not load agent manifest schema');
}

function createAjvInstance(): { compile: (schema: object) => ValidateFunction } {
  // Handle ESM/CJS interop - ajv and ajv-formats export differently
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const AjvConstructor = (Ajv as any).default ?? Ajv;
  const ajv = new AjvConstructor({ allErrors: true, verbose: true });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const addFormatsFn = (addFormats as any).default ?? addFormats;
  addFormatsFn(ajv);
  return ajv;
}

/**
 * Validate an agent manifest against the schema
 */
export function validate(manifest: unknown): ValidationResult {
  const ajv = createAjvInstance();
  
  const schema = loadSchema();
  const validateFn = ajv.compile(schema);
  const valid = validateFn(manifest);
  
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];
  
  if (!valid && validateFn.errors) {
    for (const error of validateFn.errors) {
      errors.push({
        path: error.instancePath || '/',
        message: error.message || 'Unknown validation error',
        keyword: error.keyword,
      });
    }
  }
  
  // Additional semantic validation
  if (typeof manifest === 'object' && manifest !== null) {
    const m = manifest as Partial<AgentManifest>;
    
    // Check for recommended fields
    if (!m.description) {
      warnings.push({
        path: '/description',
        message: 'Missing description field',
        suggestion: 'Add a description to help others understand what your agent does',
      });
    }
    
    if (!m.author) {
      warnings.push({
        path: '/author',
        message: 'Missing author field',
        suggestion: 'Add an author for attribution',
      });
    }
    
    if (!m.requirements?.permissions || m.requirements.permissions.length === 0) {
      warnings.push({
        path: '/requirements/permissions',
        message: 'No permissions declared',
        suggestion: 'Explicitly declare required permissions for security transparency',
      });
    }
    
    // Check capabilities
    if (m.capabilities) {
      for (let i = 0; i < m.capabilities.length; i++) {
        const cap = m.capabilities[i];
        
        if (!cap.input) {
          warnings.push({
            path: `/capabilities/${i}/input`,
            message: `Capability "${cap.name}" has no input schema`,
            suggestion: 'Define input schema for better interoperability',
          });
        }
        
        if (!cap.output) {
          warnings.push({
            path: `/capabilities/${i}/output`,
            message: `Capability "${cap.name}" has no output schema`,
            suggestion: 'Define output schema for predictable results',
          });
        }
        
        if (!cap.examples || cap.examples.length === 0) {
          warnings.push({
            path: `/capabilities/${i}/examples`,
            message: `Capability "${cap.name}" has no examples`,
            suggestion: 'Add examples to improve discoverability and testing',
          });
        }
      }
    }
    
    // Check for behaviors in autonomous agents
    if (m.behaviors?.autonomy === 'autonomous' && !m.behaviors.maxIterations) {
      warnings.push({
        path: '/behaviors/maxIterations',
        message: 'Autonomous agent without maxIterations limit',
        suggestion: 'Set maxIterations to prevent runaway loops',
      });
    }
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Parse and validate a manifest from JSON string
 */
export function parse(json: string): AgentManifest {
  const manifest = JSON.parse(json);
  const result = validate(manifest);
  
  if (!result.valid) {
    const errorMessages = result.errors.map(e => `${e.path}: ${e.message}`).join('; ');
    throw new Error(`Invalid manifest: ${errorMessages}`);
  }
  
  return manifest as AgentManifest;
}

/**
 * Load and validate a manifest from a file path
 */
export function load(filePath: string): AgentManifest {
  const content = readFileSync(filePath, 'utf-8');
  return parse(content);
}
