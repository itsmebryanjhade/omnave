import type { ArtifactSource } from '../generation/artifactSource';

export type ManualQuizQuestionType = 'multiple-choice' | 'true-false' | 'short-answer';
export type ManualQuizDifficulty = 'easy' | 'moderate' | 'hard';

export interface ManualQuizQuestion {
  source?: ArtifactSource;
  sourceRefs?: import('../generation/sourceRevisions').SourceRevisionRef[];
  id: string;
  type: ManualQuizQuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: ManualQuizDifficulty;
}

export interface ManualQuiz {
  id: string;
  title: string;
  questions: ManualQuizQuestion[];
}

export interface SavedManualQuiz extends ManualQuiz {
  source?: ArtifactSource;
  workspaceId: string;
  version: number;
  updatedAt: string;
}

export interface ManualQuizResult {
  correct: number;
  total: number;
  autoScored: number;
  selfScored: number;
}

export function validateManualQuiz(quiz: ManualQuiz): string | null {
  if (!quiz.title.trim()) return 'Add a title for this quiz.';
  if (quiz.title.trim().length > 120) return 'Keep the quiz title under 120 characters.';
  if (quiz.questions.length === 0) return 'Add at least one question before saving.';

  for (const question of quiz.questions) {
    if (!question.prompt.trim()) return 'Finish every question before saving.';
    if (!['multiple-choice', 'true-false', 'short-answer'].includes(question.type)) {
      return 'Choose a valid question type.';
    }
    if (!['easy', 'moderate', 'hard'].includes(question.difficulty)) {
      return 'Choose a valid question difficulty.';
    }

    if (question.type === 'multiple-choice') {
      const options = question.options.map((option) => option.trim());
      if (options.length < 2 || options.some((option) => !option)) {
        return 'Multiple-choice questions need at least two complete options.';
      }
      if (!question.correctAnswer.trim() || !options.includes(question.correctAnswer.trim())) {
        return 'Choose one of the options as the correct answer.';
      }
    }

    if (question.type === 'true-false' && !['true', 'false'].includes(question.correctAnswer)) {
      return 'Choose True or False as the correct answer.';
    }

    if (question.type === 'short-answer' && !question.correctAnswer.trim()) {
      return 'Add the expected answer before saving.';
    }
  }

  return null;
}

export function moveManualQuizQuestion(
  questions: ManualQuizQuestion[],
  fromIndex: number,
  toIndex: number,
): ManualQuizQuestion[] {
  if (
    fromIndex < 0 || fromIndex >= questions.length ||
    toIndex < 0 || toIndex >= questions.length ||
    fromIndex === toIndex
  ) return questions;

  const next = [...questions];
  const [question] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, question);
  return next;
}

export function scoreManualQuiz(
  quiz: ManualQuiz,
  answers: Record<string, string>,
  selfGrades: Record<string, boolean>,
): ManualQuizResult {
  let correct = 0;
  let autoScored = 0;
  let selfScored = 0;

  for (const question of quiz.questions) {
    if (question.type === 'short-answer') {
      if (Object.hasOwn(selfGrades, question.id)) {
        selfScored += 1;
        if (selfGrades[question.id]) correct += 1;
      }
    } else {
      autoScored += 1;
      if (answers[question.id] === question.correctAnswer) correct += 1;
    }
  }

  return { correct, total: quiz.questions.length, autoScored, selfScored };
}
