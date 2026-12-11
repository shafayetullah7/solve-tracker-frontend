import { APP_ROOT } from "../app/product-routes";

const GUIDE_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function learningLibraryPath(): string {
  return `${APP_ROOT}/learning`;
}

export function learningNewGuidePath(): string {
  return `${APP_ROOT}/learning/new`;
}

export function learningImportPath(): string {
  return `${APP_ROOT}/learning/import`;
}

export function learningGuidePath(guideId: string): string {
  if (!GUIDE_ID.test(guideId)) throw new Error("Invalid guide id.");
  return `${APP_ROOT}/learning/${guideId}`;
}

export function learningStudyPath(guideId: string, nodeId: string): string {
  if (!GUIDE_ID.test(nodeId)) throw new Error("Invalid node id.");
  return `${learningGuidePath(guideId)}/study/${nodeId}`;
}

export function learningEditPath(guideId: string, nodeId: string): string {
  if (!GUIDE_ID.test(nodeId)) throw new Error("Invalid node id.");
  return `${learningGuidePath(guideId)}/edit/${nodeId}`;
}

export function learningAssessmentPath(guideId: string, assessmentId: string): string {
  if (!GUIDE_ID.test(assessmentId)) throw new Error("Invalid assessment id.");
  return `${learningGuidePath(guideId)}/assessments/${assessmentId}`;
}

export function learningAssessmentLibraryPath(guideId: string): string {
  return `${learningGuidePath(guideId)}/assessments`;
}

export function learningAssessmentAuthorPath(guideId: string, assessmentId: string): string {
  return `${learningAssessmentPath(guideId, assessmentId)}/author`;
}

export function learningStructurePath(guideId: string, nodeId?: string): string {
  const base = `${learningGuidePath(guideId)}/structure`;
  if (!nodeId) return base;
  if (!GUIDE_ID.test(nodeId)) throw new Error("Invalid node id.");
  return `${base}?step=${nodeId}`;
}
export function learningOutlinePath(guideId: string): string {
  return `${learningGuidePath(guideId)}/public-outline`;
}

export function learningOutlineEditPath(guideId: string): string {
  return `${learningOutlinePath(guideId)}/edit`;
}

export function learningPublicationPath(guideId: string): string {
  return `${learningGuidePath(guideId)}/publication`;
}


export function learningSavedGuidesPath(): string {
  return `${learningLibraryPath()}/saved`;
}
