import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  checkCapabilities,
  checkPermissions,
  checkCommunication,
  checkCompatibility,
  findAgentsForCapability,
  compatibilityScore,
} from './compatibility.js';
import type { AgentManifest } from './types.js';

const baseManifest: AgentManifest = {
  name: 'test-agent',
  version: '1.0.0',
  capabilities: [
    { name: 'search', description: 'Search capability' },
    { name: 'summarize', description: 'Summarize capability' },
  ],
  requirements: {
    permissions: ['network:outbound', 'filesystem:read'],
  },
  communication: {
    protocols: ['a2a', 'mcp'],
    accepts: ['search-query', 'summarize-request'],
    delegates: ['deep-analysis'],
  },
};

describe('checkCapabilities', () => {
  test('finds all satisfied capabilities', () => {
    const result = checkCapabilities(baseManifest, ['search', 'summarize']);
    assert.deepStrictEqual(result.satisfied, ['search', 'summarize']);
    assert.deepStrictEqual(result.missing, []);
  });
  
  test('identifies missing capabilities', () => {
    const result = checkCapabilities(baseManifest, ['search', 'translate']);
    assert.deepStrictEqual(result.satisfied, ['search']);
    assert.deepStrictEqual(result.missing, ['translate']);
  });
  
  test('handles empty requirements', () => {
    const result = checkCapabilities(baseManifest, []);
    assert.deepStrictEqual(result.satisfied, []);
    assert.deepStrictEqual(result.missing, []);
  });
});

describe('checkPermissions', () => {
  test('finds all granted permissions', () => {
    const result = checkPermissions(baseManifest, ['network:outbound']);
    assert.deepStrictEqual(result.granted, ['network:outbound']);
    assert.deepStrictEqual(result.missing, []);
  });
  
  test('identifies missing permissions', () => {
    const result = checkPermissions(baseManifest, ['network:outbound', 'shell:execute']);
    assert.deepStrictEqual(result.granted, ['network:outbound']);
    assert.deepStrictEqual(result.missing, ['shell:execute']);
  });
});

describe('checkCommunication', () => {
  test('finds shared protocols', () => {
    const receiver: AgentManifest = {
      ...baseManifest,
      name: 'receiver',
      communication: {
        protocols: ['mcp', 'openai-functions'],
        accepts: ['search-query'],
      },
    };
    
    const result = checkCommunication(baseManifest, receiver);
    assert.strictEqual(result.canCommunicate, true);
    assert.deepStrictEqual(result.sharedProtocols, ['mcp']);
  });
  
  test('detects no shared protocols', () => {
    const receiver: AgentManifest = {
      ...baseManifest,
      name: 'receiver',
      communication: {
        protocols: ['langchain-tools'],
        accepts: ['search-query'],
      },
    };
    
    const result = checkCommunication(baseManifest, receiver);
    assert.strictEqual(result.canCommunicate, false);
    assert.ok(result.issues.length > 0);
  });
  
  test('handles agents without protocols', () => {
    const noProtocol: AgentManifest = {
      ...baseManifest,
      name: 'no-protocol',
      communication: undefined,
    };
    
    const result = checkCommunication(noProtocol, noProtocol);
    assert.strictEqual(result.canCommunicate, true);
  });
});

describe('checkCompatibility', () => {
  test('returns compatible for matching requirements', () => {
    const result = checkCompatibility(baseManifest, {
      capabilities: ['search'],
      permissions: ['network:outbound'],
      protocols: ['mcp'],
    });
    
    assert.strictEqual(result.compatible, true);
    assert.deepStrictEqual(result.missingCapabilities, []);
    assert.deepStrictEqual(result.missingPermissions, []);
    assert.deepStrictEqual(result.unsupportedProtocols, []);
  });
  
  test('returns incompatible with details', () => {
    const result = checkCompatibility(baseManifest, {
      capabilities: ['search', 'translate'],
      permissions: ['shell:execute'],
      protocols: ['langchain-tools'],
    });
    
    assert.strictEqual(result.compatible, false);
    assert.deepStrictEqual(result.missingCapabilities, ['translate']);
    assert.deepStrictEqual(result.missingPermissions, ['shell:execute']);
    assert.deepStrictEqual(result.unsupportedProtocols, ['langchain-tools']);
    assert.ok(result.details.length > 0);
  });
});

describe('findAgentsForCapability', () => {
  test('finds agents with matching capability', () => {
    const agents: AgentManifest[] = [
      baseManifest,
      {
        name: 'other-agent',
        version: '1.0.0',
        capabilities: [{ name: 'translate', description: 'Translate text' }],
      },
    ];
    
    const found = findAgentsForCapability(agents, 'search');
    assert.strictEqual(found.length, 1);
    assert.strictEqual(found[0].name, 'test-agent');
  });
  
  test('returns empty for no matches', () => {
    const agents: AgentManifest[] = [baseManifest];
    const found = findAgentsForCapability(agents, 'nonexistent');
    assert.strictEqual(found.length, 0);
  });
});

describe('compatibilityScore', () => {
  test('returns high score for compatible agents', () => {
    const agent1: AgentManifest = {
      ...baseManifest,
      communication: {
        protocols: ['a2a', 'mcp'],
        delegates: ['search-query'],
      },
      behaviors: { autonomy: 'semi-autonomous' },
    };
    
    const agent2: AgentManifest = {
      ...baseManifest,
      name: 'agent2',
      communication: {
        protocols: ['a2a', 'mcp'],
        accepts: ['search-query'],
      },
      behaviors: { autonomy: 'semi-autonomous' },
    };
    
    const score = compatibilityScore(agent1, agent2);
    assert.ok(score > 0.7);
  });
  
  test('returns lower score for incompatible agents', () => {
    const agent1: AgentManifest = {
      ...baseManifest,
      communication: {
        protocols: ['a2a'],
        delegates: ['task-a'],
      },
    };
    
    const agent2: AgentManifest = {
      ...baseManifest,
      name: 'agent2',
      communication: {
        protocols: ['langchain-tools'],
        accepts: ['task-b'],
      },
    };
    
    const score = compatibilityScore(agent1, agent2);
    assert.ok(score < 0.5);
  });
});
