import { defineBlock } from 'quoin-editor';
import { ListTodo } from '../../src/icons';

type QuizData = { question: string; options: string[] };

const REGION = 'rounded-sm border border-border px-2 py-1';

export const quizDemo = defineBlock<QuizData>({
  type: 'QUIZ_DEMO',
  label: 'Quiz',
  icon: ListTodo,
  inSlashPalette: false,
  regions: { question: {}, options: { repeat: true, min: 2, max: 4 } },
  editor: ({ data, Region }) => (
    <div className="flex flex-col gap-2 py-1">
      <Region name="question" placeholder="Question" className={REGION} />
      {data.options.map((_, index) => (
        <Region key={index} name="options" index={index} placeholder={`Option ${index + 1}`} className={REGION} />
      ))}
    </div>
  ),
});
