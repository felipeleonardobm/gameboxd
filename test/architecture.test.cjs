const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const sourceRoot = path.resolve(__dirname, '../src');
const modulesRoot = path.join(sourceRoot, 'modules');
const permittedLayers = {
  domain: ['domain'],
  application: ['application', 'domain'],
  public: ['public'],
};

function moduleLocation(filename) {
  const [context, layer] = path.relative(modulesRoot, filename).split(path.sep);
  return { context, layer };
}

function checkDependencies(filename, source) {
  const origin = moduleLocation(filename);
  const allowed = permittedLayers[origin.layer];
  const dependencies = ts.preProcessFile(source, true, true);
  const references = [
    ...dependencies.importedFiles,
    ...dependencies.referencedFiles,
    ...dependencies.typeReferenceDirectives,
  ];

  return references.flatMap(({ fileName: specifier }) => {
    const error = `${path.relative(sourceRoot, filename)} -> ${specifier}`;
    if (!specifier.startsWith('./') && !specifier.startsWith('../')) {
      return allowed ? [error] : [];
    }

    const target = moduleLocation(path.resolve(path.dirname(filename), specifier));
    if (target.context === '..') {
      return allowed ? [error] : [];
    }
    if (target.context !== origin.context) {
      return target.layer === 'public' && origin.layer !== 'domain' ? [] : [error];
    }

    return allowed && !allowed.includes(target.layer) ? [error] : [];
  });
}

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(filename);
    return /\.[cm]?tsx?$/.test(entry.name) ? [filename] : [];
  });
}

test('o código dos contextos respeita as fronteiras arquiteturais', () => {
  const violations = sourceFiles(modulesRoot).flatMap((filename) =>
    checkDependencies(filename, readFileSync(filename, 'utf8')),
  );
  expect(violations).toEqual([]);
});

test.each([
  ['application', "import type { Game } from '../domain/game'", true],
  ['application', "export type { GameSummary } from '../../game-catalog/public/game-summary'", true],
  ['domain', "import { Injectable } from '@nestjs/common'", false],
  ['domain', "import type { GameSummary } from '../../game-catalog/public/game-summary'", false],
  ['application', "import { PrismaClient } from '@prisma/client'", false],
  ['application', "import { Redis } from 'ioredis'", false],
  ['application', "import { request } from 'node:http'", false],
  ['application', "import { repository } from '../infrastructure/repository'", false],
  ['domain', "import { helper } from '../../../domain/helper'", false],
  ['infrastructure', "export { repository } from '../../game-catalog/infrastructure/repository'", false],
  ['public', "export type { GameEntry } from '../domain/game-entry'", false],
])('valida %s com a dependência %s', (layer, source, allowed) => {
  const filename = path.join(modulesRoot, 'game-journal', layer, 'example.ts');
  expect(checkDependencies(filename, source).length === 0).toBe(allowed);
});
