import { ListTodo } from '../../icons';
import { defineBlock } from '../../registry';
import type { QuoinBlock } from '../../types';

export type QuizData = {
  question: string;
  options: string[];
  correct?: number;
};

export const quiz = defineBlock<QuizData>({
  type: 'QUIZ',
  label: 'Quiz',
  icon: ListTodo,
  regions: { question: {}, options: { repeat: true, min: 2, max: 4 } },
  editor: ({ data, onChange, onInsertBlock, Region }) => (
    <div>
      <Region name="question" placeholder="Question" />
      <ol>
        {data.options.map((_, index) => (
          <li key={index}>
            <Region name="options" index={index} placeholder={`Option ${index + 1}`} />
            <input
              type="radio"
              aria-label={`Option ${index + 1} is correct`}
              checked={data.correct === index}
              onChange={() => onChange({ ...data, correct: index })}
            />
          </li>
        ))}
      </ol>
      <button type="button" onClick={() => onInsertBlock?.('QUIZ')}>
        Add a quiz
      </button>
    </div>
  ),
  preview: ({ data, Region }) => (
    <figure>
      <Region name="question" />
      <ul aria-label="Options">
        {data.options.map((_, index) => (
          <li key={index}>
            <Region name="options" index={index} />
          </li>
        ))}
      </ul>
    </figure>
  ),
});

export const card = defineBlock({
  type: 'CARD',
  label: 'Card',
  icon: ListTodo,
  regions: { title: {}, body: {} },
});

export const quizBlock = (id: string, question: string, options: string[], correct?: number): QuoinBlock => ({
  id,
  type: 'QUIZ',
  data: correct === undefined ? { question, options } : { question, options, correct },
});
