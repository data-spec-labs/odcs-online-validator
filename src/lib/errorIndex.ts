import { pointerKey, sectionForPointer, type Pointer } from './pointer';
import type { ValidationError } from './validate';

/** Pointer of the value the error is about, including a missing or extra key. */
export function effectivePointer(error: ValidationError): Pointer {
  if (
    error.key != null &&
    (error.keyword === 'required' ||
      error.keyword === 'additionalProperties' ||
      error.keyword === 'unevaluatedProperties')
  ) {
    return [...error.pointer, error.key];
  }
  return error.pointer;
}

export type ErrorIndex = {
  errors: ValidationError[];
  errorsAt: (pointer: Pointer) => ValidationError[];
  countUnder: (pointer: Pointer) => number;
  errorsForSection: (section: string) => ValidationError[];
  countForSection: (section: string) => number;
};

function under(pointer: Pointer, target: Pointer): boolean {
  const key = pointerKey(pointer);
  const want = pointerKey(target);
  if (want === '') return true;
  return key === want || key.startsWith(`${want}/`);
}

export function buildErrorIndex(errors: ValidationError[]): ErrorIndex {
  return {
    errors,
    errorsAt(pointer) {
      const want = pointerKey(pointer);
      return errors.filter((error) => pointerKey(effectivePointer(error)) === want);
    },
    countUnder(pointer) {
      return errors.filter((error) => under(effectivePointer(error), pointer)).length;
    },
    errorsForSection(section) {
      return errors.filter((error) => sectionForPointer(effectivePointer(error)) === section);
    },
    countForSection(section) {
      return errors.filter((error) => sectionForPointer(effectivePointer(error)) === section).length;
    },
  };
}
