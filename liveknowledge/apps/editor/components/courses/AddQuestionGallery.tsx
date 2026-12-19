'use client';

// Add a Question (docs/specs/030-knowledgebase/courses.md "Writing questions"): the pickers' shared gallery (the rule
// builder's Add an Action, the form builder's Add a Question), never a long list. A hero, a search, a rail of the five
// groups (chips on a phone) and a tile a style, each a small picture of the question, its name and one line.
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import {
  QUESTION_GROUPS,
  QUESTION_STYLE_LINES,
  QUESTION_STYLE_NAMES,
  type QuestionStyle,
} from '@liveknowledge/api-schema';
import {
  TilePicker,
  type PickerSection,
} from '@liveworkspace/automations-ui/tile-picker/TilePicker';
import { courseQuestionHeroArt } from './AddQuestionHeroArt';
import { STYLE_ICONS } from './course-icons';
import { StyleScene, toneOf } from './QuestionStyleScene';

const SECTIONS: readonly PickerSection<QuestionStyle>[] = QUESTION_GROUPS.map((group) => ({
  id: group.id,
  name: group.name,
  tiles: group.styles.map((style) => {
    const Icon = STYLE_ICONS[style];
    return {
      key: style,
      name: QUESTION_STYLE_NAMES[style],
      line: QUESTION_STYLE_LINES[style],
      icon: (
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${toneOf(style).soft}`}
        >
          <Icon />
        </span>
      ),
      scene: <StyleScene style={style} />,
    };
  }),
}));

export function AddQuestionGallery({
  pageTitle,
  onPick,
  onClose,
}: {
  pageTitle: string;
  onPick: (style: QuestionStyle) => void;
  onClose: () => void;
}) {
  return (
    <TilePicker<QuestionStyle>
      title="Add a Question"
      line={`How should people show they understood ${pageTitle}?`}
      art={courseQuestionHeroArt}
      noun="question style"
      emptyHint="Try another word, such as “order”, “true” or “sign”."
      sections={SECTIONS}
      onPick={onPick}
      help={<HelpArticleLink article="courseQuestionStyles" variant="header" />}
      onClose={onClose}
    />
  );
}
