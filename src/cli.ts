#!/usr/bin/env node

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { validate, load } from './validator.js';
import { checkCompatibility, checkCommunication, compatibilityScore } from './compatibility.js';
import { generateTemplate } from './generator.js';
import type { AgentManifest, Permission, CommunicationProtocol } from './types.js';

const VERSION = '1.0.0';

function printUsage(): void {
  console.log(`agent-manifest v${VERSION}

Standard schema and CLI for declaring AI agent capabilities.

Usage:
  agent-manifest <command> [options]

Commands:
  validate <file>              Validate a manifest file
  init [name]                  Create a new manifest template
  inspect <file>               Show manifest details
  compare <file1> <file2>      Compare two manifests for compatibility
  check <file> [requirements]  Check if manifest meets requirements

Options:
  -h, --help     Show this help
  -v, --version  Show version
  -q, --quiet    Suppress warnings (validate only)
  -o, --output   Output file for init command

Examples:
  agent-manifest validate agent.manifest.json
  agent-manifest init my-agent
  agent-manifest inspect agent.manifest.json
  agent-manifest compare sender.json receiver.json
  agent-manifest check agent.json --cap search --cap summarize --perm network:outbound
`);
}

function printError(msg: string): void {
  console.error(`Error: ${msg}`);
  process.exit(1);
}

function printSuccess(msg: string): void {
  console.log(`✓ ${msg}`);
}

function printWarning(msg: string): void {
  console.log(`⚠ ${msg}`);
}

function printInfo(msg: string): void {
  console.log(`  ${msg}`);
}

function cmdValidate(args: string[]): void {
  const quiet = args.includes('-q') || args.includes('--quiet');
  const file = args.find(a => !a.startsWith('-'));
  
  if (!file) {
    printError('No manifest file specified');
  }
  
  const filePath = resolve(file!);
  if (!existsSync(filePath)) {
    printError(`File not found: ${filePath}`);
  }
  
  let content: unknown;
  try {
    content = JSON.parse(readFileSync(filePath, 'utf-8'));
  } catch (e) {
    printError(`Invalid JSON: ${(e as Error).message}`);
  }
  
  const result = validate(content);
  
  if (result.errors.length > 0) {
    console.log(`\n✗ Validation failed with ${result.errors.length} error(s):\n`);
    for (const err of result.errors) {
      console.log(`  ${err.path}: ${err.message}`);
    }
    process.exit(1);
  }
  
  printSuccess(`${basename(filePath)} is valid`);
  
  if (!quiet && result.warnings.length > 0) {
    console.log(`\nWarnings (${result.warnings.length}):\n`);
    for (const warn of result.warnings) {
      printWarning(`${warn.path}: ${warn.message}`);
      if (warn.suggestion) {
        printInfo(`Suggestion: ${warn.suggestion}`);
      }
    }
  }
}

function cmdInit(args: string[]): void {
  const outputIdx = args.indexOf('-o');
  const outputAltIdx = args.indexOf('--output');
  let outputFile: string | undefined;
  
  if (outputIdx !== -1 && args[outputIdx + 1]) {
    outputFile = args[outputIdx + 1];
  } else if (outputAltIdx !== -1 && args[outputAltIdx + 1]) {
    outputFile = args[outputAltIdx + 1];
  }
  
  const name = args.find(a => !a.startsWith('-') && a !== outputFile) || 'my-agent';
  const manifest = generateTemplate(name);
  const json = JSON.stringify(manifest, null, 2);
  
  const target = outputFile || `${name}.manifest.json`;
  
  if (existsSync(target)) {
    printError(`File already exists: ${target}`);
  }
  
  writeFileSync(target, json);
  printSuccess(`Created ${target}`);
  console.log('\nNext steps:');
  console.log('  1. Edit the manifest to describe your agent');
  console.log('  2. Run: agent-manifest validate ' + target);
}

function cmdInspect(args: string[]): void {
  const file = args.find(a => !a.startsWith('-'));
  
  if (!file) {
    printError('No manifest file specified');
  }
  
  const manifest = load(resolve(file!));
  
  console.log(`\n${manifest.name} v${manifest.version}`);
  console.log('─'.repeat(40));
  
  if (manifest.description) {
    console.log(`\n${manifest.description}`);
  }
  
  if (manifest.author) {
    console.log(`\nAuthor: ${manifest.author}`);
  }
  
  console.log(`\nCapabilities (${manifest.capabilities.length}):`);
  for (const cap of manifest.capabilities) {
    console.log(`  • ${cap.name}`);
    console.log(`    ${cap.description}`);
    if (cap.reliability !== undefined) {
      console.log(`    Reliability: ${(cap.reliability * 100).toFixed(0)}%`);
    }
    if (cap.latency) {
      console.log(`    Latency: ${cap.latency}`);
    }
  }
  
  if (manifest.requirements) {
    console.log('\nRequirements:');
    if (manifest.requirements.models?.length) {
      console.log(`  Models: ${manifest.requirements.models.join(', ')}`);
    }
    if (manifest.requirements.permissions?.length) {
      console.log(`  Permissions: ${manifest.requirements.permissions.join(', ')}`);
    }
    if (manifest.requirements.tools?.length) {
      console.log(`  Tools: ${manifest.requirements.tools.join(', ')}`);
    }
  }
  
  if (manifest.behaviors) {
    console.log('\nBehaviors:');
    if (manifest.behaviors.autonomy) {
      console.log(`  Autonomy: ${manifest.behaviors.autonomy}`);
    }
    if (manifest.behaviors.errorHandling) {
      console.log(`  Error handling: ${manifest.behaviors.errorHandling}`);
    }
    if (manifest.behaviors.timeout) {
      console.log(`  Timeout: ${manifest.behaviors.timeout}s`);
    }
    if (manifest.behaviors.maxIterations) {
      console.log(`  Max iterations: ${manifest.behaviors.maxIterations}`);
    }
  }
  
  if (manifest.communication) {
    console.log('\nCommunication:');
    if (manifest.communication.protocols?.length) {
      console.log(`  Protocols: ${manifest.communication.protocols.join(', ')}`);
    }
    if (manifest.communication.accepts?.length) {
      console.log(`  Accepts: ${manifest.communication.accepts.join(', ')}`);
    }
    if (manifest.communication.delegates?.length) {
      console.log(`  Delegates: ${manifest.communication.delegates.join(', ')}`);
    }
  }
  
  console.log('');
}

function cmdCompare(args: string[]): void {
  const files = args.filter(a => !a.startsWith('-'));
  
  if (files.length < 2) {
    printError('Two manifest files required for comparison');
  }
  
  const manifest1 = load(resolve(files[0]));
  const manifest2 = load(resolve(files[1]));
  
  console.log(`\nComparing: ${manifest1.name} ↔ ${manifest2.name}`);
  console.log('─'.repeat(50));
  
  // Check bidirectional communication
  const comm12 = checkCommunication(manifest1, manifest2);
  const comm21 = checkCommunication(manifest2, manifest1);
  
  console.log('\nCommunication:');
  
  if (comm12.sharedProtocols.length > 0) {
    printSuccess(`Shared protocols: ${comm12.sharedProtocols.join(', ')}`);
  } else {
    printWarning('No shared communication protocols');
  }
  
  console.log(`\n${manifest1.name} → ${manifest2.name}:`);
  if (comm12.canCommunicate) {
    printSuccess('Can communicate');
  } else {
    printWarning('Cannot communicate');
  }
  for (const issue of comm12.issues) {
    printInfo(issue);
  }
  
  console.log(`\n${manifest2.name} → ${manifest1.name}:`);
  if (comm21.canCommunicate) {
    printSuccess('Can communicate');
  } else {
    printWarning('Cannot communicate');
  }
  for (const issue of comm21.issues) {
    printInfo(issue);
  }
  
  // Compatibility scores
  const score12 = compatibilityScore(manifest1, manifest2);
  const score21 = compatibilityScore(manifest2, manifest1);
  
  console.log('\nCompatibility Scores:');
  console.log(`  ${manifest1.name} → ${manifest2.name}: ${(score12 * 100).toFixed(0)}%`);
  console.log(`  ${manifest2.name} → ${manifest1.name}: ${(score21 * 100).toFixed(0)}%`);
  
  // Shared capabilities
  const caps1 = new Set(manifest1.capabilities.map(c => c.name));
  const caps2 = new Set(manifest2.capabilities.map(c => c.name));
  const sharedCaps: string[] = [];
  
  for (const cap of caps1) {
    if (caps2.has(cap)) {
      sharedCaps.push(cap);
    }
  }
  
  if (sharedCaps.length > 0) {
    console.log(`\nShared capabilities: ${sharedCaps.join(', ')}`);
  }
  
  console.log('');
}

function cmdCheck(args: string[]): void {
  const file = args.find(a => !a.startsWith('-') && !a.startsWith('--'));
  
  if (!file) {
    printError('No manifest file specified');
  }
  
  const manifest = load(resolve(file!));
  
  // Parse requirements from args
  const caps: string[] = [];
  const perms: Permission[] = [];
  const protocols: CommunicationProtocol[] = [];
  
  for (let i = 0; i < args.length; i++) {
    if ((args[i] === '--cap' || args[i] === '-c') && args[i + 1]) {
      caps.push(args[++i]);
    } else if ((args[i] === '--perm' || args[i] === '-p') && args[i + 1]) {
      perms.push(args[++i] as Permission);
    } else if ((args[i] === '--protocol' || args[i] === '-r') && args[i + 1]) {
      protocols.push(args[++i] as CommunicationProtocol);
    }
  }
  
  if (caps.length === 0 && perms.length === 0 && protocols.length === 0) {
    console.log('No requirements specified. Use --cap, --perm, or --protocol flags.');
    console.log('\nExample: agent-manifest check agent.json --cap search --perm network:outbound');
    process.exit(0);
  }
  
  const result = checkCompatibility(manifest, {
    capabilities: caps.length > 0 ? caps : undefined,
    permissions: perms.length > 0 ? perms : undefined,
    protocols: protocols.length > 0 ? protocols : undefined,
  });
  
  console.log(`\nChecking ${manifest.name} against requirements:`);
  console.log('─'.repeat(50));
  
  if (result.compatible) {
    printSuccess('All requirements satisfied');
  } else {
    printWarning('Some requirements not met');
  }
  
  if (result.missingCapabilities.length > 0) {
    console.log(`\nMissing capabilities: ${result.missingCapabilities.join(', ')}`);
  }
  
  if (result.missingPermissions.length > 0) {
    console.log(`\nMissing permissions: ${result.missingPermissions.join(', ')}`);
  }
  
  if (result.unsupportedProtocols.length > 0) {
    console.log(`\nUnsupported protocols: ${result.unsupportedProtocols.join(', ')}`);
  }
  
  console.log('');
  process.exit(result.compatible ? 0 : 1);
}

// Main
const args = process.argv.slice(2);
const command = args[0];

if (!command || command === '-h' || command === '--help') {
  printUsage();
  process.exit(0);
}

if (command === '-v' || command === '--version') {
  console.log(VERSION);
  process.exit(0);
}

const commandArgs = args.slice(1);

switch (command) {
  case 'validate':
    cmdValidate(commandArgs);
    break;
  case 'init':
    cmdInit(commandArgs);
    break;
  case 'inspect':
    cmdInspect(commandArgs);
    break;
  case 'compare':
    cmdCompare(commandArgs);
    break;
  case 'check':
    cmdCheck(commandArgs);
    break;
  default:
    printError(`Unknown command: ${command}`);
}
