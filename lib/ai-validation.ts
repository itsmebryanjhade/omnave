import type { Json } from "@/types/database";

// What the study-kit generator accepts from a model: strict checks on shape and quality. Kept free of server code so it can be tested.

export type Flashcard = { front: string; back: string };
export type QuizQuestion = {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: "easy" | "moderate" | "hard";
  topic: string;
  cognitiveLevel: "recall" | "understanding" | "application" | "analysis";
};
export type AssessmentBatch = { flashcards: Flashcard[]; quizzes: QuizQuestion[] };
export type Overview = { title: string; summary: string };

// Words that mean the model left a template in place. Explanations and questions may name answer choices ("Option B is
// incorrect because..."), so choice labels are only refused for the answer choices themselves.
const PLACEHOLDER_PATTERN = /placeholder|description not generated|correct answer explanation/i;
const OPTION_LABEL = /^\s*option\s+[a-d]\s*[.:)]?\s*$/i;

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function ensureUseful(value: string, label: string, minimum = 3): string {
  if (value.length < minimum || PLACEHOLDER_PATTERN.test(value)) {
    throw new Error(`QUALITY_INVALID_${label.toUpperCase()}`);
  }
  return value;
}

function ensureOption(value: string, label: string): string {
  ensureUseful(value, label);
  if (OPTION_LABEL.test(value)) throw new Error(`QUALITY_INVALID_${label.toUpperCase()}`);
  return value;
}

export function validateOverview(value: unknown): { value: Overview; quality: Record<string, Json> } {
  if (!value || typeof value !== "object") throw new Error("SCHEMA_INVALID_OVERVIEW");
  const data = value as Record<string, unknown>;
  const title = ensureUseful(clean(data.title), "title", 4);
  const summary = ensureUseful(clean(data.summary), "summary", 80);
  return { value: { title, summary }, quality: { valid: true, summaryCharacters: summary.length } };
}

export function validateAssessmentBatch(value: unknown): { value: AssessmentBatch; quality: Record<string, Json> } {
  if (!value || typeof value !== "object") throw new Error("SCHEMA_INVALID_ASSESSMENTS");
  const data = value as Record<string, unknown>;
  if (!Array.isArray(data.flashcards) || !Array.isArray(data.quizzes)) {
    throw new Error("SCHEMA_INVALID_ASSESSMENTS");
  }

  const seenCards = new Set<string>();
  const flashcards = data.flashcards.map((raw, index) => {
    if (!raw || typeof raw !== "object") throw new Error(`SCHEMA_INVALID_FLASHCARD_${index}`);
    const card = raw as Record<string, unknown>;
    const front = ensureUseful(clean(card.front), `flashcard_front_${index}`);
    const back = ensureUseful(clean(card.back), `flashcard_back_${index}`);
    const key = front.toLowerCase();
    if (seenCards.has(key)) throw new Error(`QUALITY_DUPLICATE_FLASHCARD_${index}`);
    seenCards.add(key);
    return { front, back };
  });

  const seenQuestions = new Set<string>();
  const quizzes = data.quizzes.map((raw, index) => {
    if (!raw || typeof raw !== "object") throw new Error(`SCHEMA_INVALID_QUIZ_${index}`);
    const quiz = raw as Record<string, unknown>;
    const question = ensureUseful(clean(quiz.question), `quiz_question_${index}`, 8);
    const key = question.toLowerCase();
    if (seenQuestions.has(key)) throw new Error(`QUALITY_DUPLICATE_QUIZ_${index}`);
    seenQuestions.add(key);
    if (!Array.isArray(quiz.options) || quiz.options.length !== 4) {
      throw new Error(`QUALITY_INVALID_OPTIONS_${index}`);
    }
    const options = quiz.options.map((option, optionIndex) =>
      ensureOption(clean(option), `quiz_${index}_option_${optionIndex}`),
    );
    if (new Set(options.map((option) => option.toLowerCase())).size !== 4) {
      throw new Error(`QUALITY_DUPLICATE_OPTIONS_${index}`);
    }
    const correctAnswer = ensureUseful(clean(quiz.correctAnswer), `quiz_answer_${index}`);
    if (!options.includes(correctAnswer)) throw new Error(`QUALITY_ANSWER_NOT_IN_OPTIONS_${index}`);
    const explanation = ensureUseful(clean(quiz.explanation), `quiz_explanation_${index}`, 8);
    const difficulty = clean(quiz.difficulty);
    const topic = ensureUseful(clean(quiz.topic), `quiz_topic_${index}`, 3);
    const cognitiveLevel = clean(quiz.cognitiveLevel);
    if (!["easy", "moderate", "hard"].includes(difficulty)) throw new Error(`QUALITY_INVALID_DIFFICULTY_${index}`);
    if (!["recall", "understanding", "application", "analysis"].includes(cognitiveLevel)) throw new Error(`QUALITY_INVALID_COGNITIVE_LEVEL_${index}`);
    return {
      question,
      options,
      correctAnswer,
      explanation,
      difficulty: difficulty as QuizQuestion["difficulty"],
      topic,
      cognitiveLevel: cognitiveLevel as QuizQuestion["cognitiveLevel"],
    };
  });

  if (flashcards.length === 0 || quizzes.length === 0) throw new Error("QUALITY_EMPTY_ASSESSMENTS");
  return {
    value: { flashcards, quizzes },
    quality: { valid: true, flashcardCount: flashcards.length, quizCount: quizzes.length },
  };
}
