import type { PublicCurriculumNode } from "../api/modules/public-learning.api";

/** Readable lessons in reading order (section headings without content are skipped). */
export function readableLessons(curriculum: readonly PublicCurriculumNode[]): PublicCurriculumNode[] {
  return curriculum.filter((node) => node.hasContent);
}

export function lessonNeighbors(curriculum: readonly PublicCurriculumNode[], lessonId: string) {
  const lessons = readableLessons(curriculum);
  const index = lessons.findIndex((node) => node.id === lessonId);
  return {
    index,
    total: lessons.length,
    previous: index > 0 ? lessons[index - 1] : undefined,
    next: index >= 0 ? lessons[index + 1] : undefined,
  };
}

/** Ancestor ids of a step, nearest first; used to expand the curriculum around it. */
export function ancestorIds(curriculum: readonly PublicCurriculumNode[], nodeId: string): string[] {
  const parents = new Map(curriculum.map((node) => [node.id, node.parentId]));
  const result: string[] = [];
  let id = parents.get(nodeId) ?? null;
  while (id && !result.includes(id)) {
    result.push(id);
    id = parents.get(id) ?? null;
  }
  return result;
}

export function childrenByParent(curriculum: readonly PublicCurriculumNode[]) {
  const grouped = new Map<string | null, PublicCurriculumNode[]>();
  for (const node of curriculum) {
    const siblings = grouped.get(node.parentId) ?? [];
    siblings.push(node);
    grouped.set(node.parentId, siblings);
  }
  return grouped;
}

/** The first readable lesson at or below a step, in reading order. */
export function firstLessonWithin(curriculum: readonly PublicCurriculumNode[], nodeId: string): PublicCurriculumNode | undefined {
  return readableLessons(curriculum).find((lesson) => lesson.id === nodeId || ancestorIds(curriculum, lesson.id).includes(nodeId));
}

/** How many readable lessons sit at or below a step. */
export function lessonCountWithin(curriculum: readonly PublicCurriculumNode[], nodeId: string): number {
  return readableLessons(curriculum).filter((lesson) => lesson.id === nodeId || ancestorIds(curriculum, lesson.id).includes(nodeId)).length;
}
