import { test, describe } from 'node:test';
import assert from 'node:assert';
import { validate, parse } from './validator.js';
import type { AgentManifest } from './types.js';

describe('validate', () => {
  test('accepts valid minimal manifest', () => {
    const manifest = {
      name: 'test-agent',
      version: '1.0.0',
      capabilities: [
        {
          name: 'test-capability',
          description: 'A test capability',
        },
      ],
    };
    
    const result = validate(manifest);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.errors.length, 0);
  });
  
  test('accepts valid complete manifest', () => {
    const manifest: AgentManifest = {
      name: 'complete-agent',
      version: '2.1.0',
      description: 'A fully featured agent',
      author: 'Test Author',
      homepage: 'https://example.com',
      license: 'MIT',
      capabilities: [
        {
          name: 'search',
          description: 'Search the web',
          input: {
            type: 'object',
            properties: { query: { type: 'string' } },
            required: ['query'],
          },
          output: {
            type: 'object',
            properties: { results: { type: 'array' } },
          },
          examples: [
            {
              input: { query: 'test' },
              output: { results: [] },
              description: 'Empty search',
            },
          ],
          reliability: 0.95,
          latency: 'fast',
          cost: 'low',
        },
      ],
      requirements: {
        models: ['gpt-4', 'claude-3'],
        tools: ['web-browser'],
        memory: '512MB',
        permissions: ['network:outbound'],
      },
      behaviors: {
        autonomy: 'semi-autonomous',
        errorHandling: 'retry',
        timeout: 60,
        maxIterations: 5,
        concurrency: 2,
      },
      communication: {
        protocols: ['a2a', 'mcp'],
        accepts: ['search-query'],
        delegates: ['summarization'],
      },
    };
    
    const result = validate(manifest);
    assert.strictEqual(result.valid, true);
    assert.strictEqual(result.errors.length, 0);
  });
  
  test('rejects manifest without name', () => {
    const manifest = {
      version: '1.0.0',
      capabilities: [{ name: 'test', description: 'test' }],
    };
    
    const result = validate(manifest);
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.message?.includes('name')));
  });
  
  test('rejects manifest without capabilities', () => {
    const manifest = {
      name: 'test-agent',
      version: '1.0.0',
    };
    
    const result = validate(manifest);
    assert.strictEqual(result.valid, false);
  });
  
  test('rejects invalid version format', () => {
    const manifest = {
      name: 'test-agent',
      version: 'not-semver',
      capabilities: [{ name: 'test', description: 'test' }],
    };
    
    const result = validate(manifest);
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.path.includes('version')));
  });
  
  test('rejects invalid name format', () => {
    const manifest = {
      name: 'Invalid Name!',
      version: '1.0.0',
      capabilities: [{ name: 'test', description: 'test' }],
    };
    
    const result = validate(manifest);
    assert.strictEqual(result.valid, false);
    assert.ok(result.errors.some(e => e.path.includes('name')));
  });
  
  test('warns about missing description', () => {
    const manifest = {
      name: 'test-agent',
      version: '1.0.0',
      capabilities: [{ name: 'test', description: 'test' }],
    };
    
    const result = validate(manifest);
    assert.ok(result.warnings.some(w => w.path.includes('description')));
  });
  
  test('warns about missing permissions', () => {
    const manifest = {
      name: 'test-agent',
      version: '1.0.0',
      capabilities: [{ name: 'test', description: 'test' }],
    };
    
    const result = validate(manifest);
    assert.ok(result.warnings.some(w => w.path.includes('permissions')));
  });
  
  test('warns about autonomous agent without maxIterations', () => {
    const manifest = {
      name: 'test-agent',
      version: '1.0.0',
      capabilities: [{ name: 'test', description: 'test' }],
      behaviors: {
        autonomy: 'autonomous',
      },
    };
    
    const result = validate(manifest);
    assert.ok(result.warnings.some(w => w.path.includes('maxIterations')));
  });
});

describe('parse', () => {
  test('parses valid JSON', () => {
    const json = JSON.stringify({
      name: 'test-agent',
      version: '1.0.0',
      capabilities: [{ name: 'test', description: 'test' }],
    });
    
    const manifest = parse(json);
    assert.strictEqual(manifest.name, 'test-agent');
  });
  
  test('throws on invalid JSON', () => {
    assert.throws(() => parse('not json'), SyntaxError);
  });
  
  test('throws on invalid manifest', () => {
    const json = JSON.stringify({ name: 'test' });
    assert.throws(() => parse(json), /Invalid manifest/);
  });
});
