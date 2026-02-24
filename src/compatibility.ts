import type {
  AgentManifest,
  CompatibilityResult,
  Permission,
  CommunicationProtocol,
} from './types.js';

/**
 * Check if an agent can fulfill a set of required capabilities
 */
export function checkCapabilities(
  manifest: AgentManifest,
  required: string[]
): { satisfied: string[]; missing: string[] } {
  const available = new Set(manifest.capabilities.map(c => c.name));
  const satisfied: string[] = [];
  const missing: string[] = [];
  
  for (const cap of required) {
    if (available.has(cap)) {
      satisfied.push(cap);
    } else {
      missing.push(cap);
    }
  }
  
  return { satisfied, missing };
}

/**
 * Check if an agent has required permissions
 */
export function checkPermissions(
  manifest: AgentManifest,
  required: Permission[]
): { granted: Permission[]; missing: Permission[] } {
  const available = new Set(manifest.requirements?.permissions || []);
  const granted: Permission[] = [];
  const missing: Permission[] = [];
  
  for (const perm of required) {
    if (available.has(perm)) {
      granted.push(perm);
    } else {
      missing.push(perm);
    }
  }
  
  return { granted, missing };
}

/**
 * Check if two agents can communicate
 */
export function checkCommunication(
  sender: AgentManifest,
  receiver: AgentManifest
): { canCommunicate: boolean; sharedProtocols: string[]; issues: string[] } {
  const senderProtocols = new Set(sender.communication?.protocols || []);
  const receiverProtocols = new Set(receiver.communication?.protocols || []);
  
  const sharedProtocols: string[] = [];
  for (const protocol of senderProtocols) {
    if (receiverProtocols.has(protocol)) {
      sharedProtocols.push(protocol);
    }
  }
  
  const issues: string[] = [];
  
  if (sharedProtocols.length === 0 && senderProtocols.size > 0 && receiverProtocols.size > 0) {
    issues.push(
      `No shared communication protocols. Sender supports: ${[...senderProtocols].join(', ')}. ` +
      `Receiver supports: ${[...receiverProtocols].join(', ')}`
    );
  }
  
  // Check if sender can delegate to receiver
  const senderDelegates = new Set(sender.communication?.delegates || []);
  const receiverAccepts = new Set(receiver.communication?.accepts || []);
  
  if (senderDelegates.size > 0 && receiverAccepts.size > 0) {
    const matchingTasks: string[] = [];
    for (const task of senderDelegates) {
      if (receiverAccepts.has(task)) {
        matchingTasks.push(task);
      }
    }
    
    if (matchingTasks.length === 0) {
      issues.push(
        `Task type mismatch. Sender delegates: ${[...senderDelegates].join(', ')}. ` +
        `Receiver accepts: ${[...receiverAccepts].join(', ')}`
      );
    }
  }
  
  return {
    canCommunicate: sharedProtocols.length > 0 || (senderProtocols.size === 0 && receiverProtocols.size === 0),
    sharedProtocols,
    issues,
  };
}

/**
 * Full compatibility check for an agent against requirements
 */
export function checkCompatibility(
  manifest: AgentManifest,
  requirements: {
    capabilities?: string[];
    permissions?: Permission[];
    protocols?: CommunicationProtocol[];
    models?: string[];
  }
): CompatibilityResult {
  const details: string[] = [];
  
  // Check capabilities
  const capResult = requirements.capabilities
    ? checkCapabilities(manifest, requirements.capabilities)
    : { satisfied: [], missing: [] };
  
  if (capResult.missing.length > 0) {
    details.push(`Missing capabilities: ${capResult.missing.join(', ')}`);
  }
  
  // Check permissions
  const permResult = requirements.permissions
    ? checkPermissions(manifest, requirements.permissions)
    : { granted: [], missing: [] };
  
  if (permResult.missing.length > 0) {
    details.push(`Missing permissions: ${permResult.missing.join(', ')}`);
  }
  
  // Check protocols
  const agentProtocols = new Set(manifest.communication?.protocols || []);
  const unsupportedProtocols: string[] = [];
  
  if (requirements.protocols) {
    for (const protocol of requirements.protocols) {
      if (!agentProtocols.has(protocol)) {
        unsupportedProtocols.push(protocol);
      }
    }
    
    if (unsupportedProtocols.length > 0) {
      details.push(`Unsupported protocols: ${unsupportedProtocols.join(', ')}`);
    }
  }
  
  // Check models
  const agentModels = new Set(manifest.requirements?.models || []);
  
  if (requirements.models && requirements.models.length > 0) {
    const hasCompatibleModel = requirements.models.some(m => agentModels.has(m));
    if (!hasCompatibleModel && agentModels.size > 0) {
      details.push(
        `No compatible models. Required: ${requirements.models.join(', ')}. ` +
        `Agent supports: ${[...agentModels].join(', ')}`
      );
    }
  }
  
  return {
    compatible:
      capResult.missing.length === 0 &&
      permResult.missing.length === 0 &&
      unsupportedProtocols.length === 0,
    missingCapabilities: capResult.missing,
    missingPermissions: permResult.missing,
    unsupportedProtocols,
    details,
  };
}

/**
 * Find agents that can handle a specific capability
 */
export function findAgentsForCapability(
  manifests: AgentManifest[],
  capability: string
): AgentManifest[] {
  return manifests.filter(m =>
    m.capabilities.some(c => c.name === capability)
  );
}

/**
 * Compute a compatibility score between two agents (0-1)
 */
export function compatibilityScore(
  source: AgentManifest,
  target: AgentManifest
): number {
  let score = 0;
  let checks = 0;
  
  // Protocol compatibility
  const commResult = checkCommunication(source, target);
  checks++;
  if (commResult.canCommunicate) {
    score += 1;
    // Bonus for multiple shared protocols
    score += Math.min(commResult.sharedProtocols.length - 1, 2) * 0.1;
  }
  
  // Task delegation compatibility
  const sourceDelegates = source.communication?.delegates || [];
  const targetAccepts = new Set(target.communication?.accepts || []);
  
  if (sourceDelegates.length > 0) {
    checks++;
    const matchCount = sourceDelegates.filter(t => targetAccepts.has(t)).length;
    score += matchCount / sourceDelegates.length;
  }
  
  // Behavioral compatibility
  if (source.behaviors?.autonomy && target.behaviors?.autonomy) {
    checks++;
    // Supervised agents work better with other supervised agents
    // Autonomous agents can work with anyone
    if (source.behaviors.autonomy === target.behaviors.autonomy) {
      score += 1;
    } else if (source.behaviors.autonomy === 'autonomous' || target.behaviors.autonomy === 'autonomous') {
      score += 0.7;
    } else {
      score += 0.5;
    }
  }
  
  return checks > 0 ? Math.min(score / checks, 1) : 0.5;
}
