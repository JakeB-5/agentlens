import type { ScenarioSuite } from '../types';

export { basicSelectionSuite } from './basic-selection';
export { parameterExtractionSuite } from './parameter-extraction';
export { multiStepSuite } from './multi-step';
export { edgeCasesSuite } from './edge-cases';

import { basicSelectionSuite } from './basic-selection';
import { parameterExtractionSuite } from './parameter-extraction';
import { multiStepSuite } from './multi-step';
import { edgeCasesSuite } from './edge-cases';

/**
 * Returns all built-in scenario suites.
 */
export function getAllBuiltinScenarios(): ScenarioSuite[] {
  return [
    basicSelectionSuite,
    parameterExtractionSuite,
    multiStepSuite,
    edgeCasesSuite,
  ];
}
