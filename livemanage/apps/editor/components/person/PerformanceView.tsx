'use client';

// The Performance tab (livemanage/docs/specs/007-editor/screens.md "Performance"): the open review, or the entries that have none.
import { EmptyState } from '@liveworkspace/ui';
import { longDay } from '@/lib/person/dates';
import { performance } from '@/lib/person/reading';
import { newestReview } from '@/lib/person/review';
import { ViewButton, ViewPage } from './Banner';
import { Card, CardTitle, IconBox } from './bits';
import { firstName, useCan, usePersonPage } from './context';
import * as Icon from './icons';
import { discIcon, discTint } from './kinds';
import { ReviewEditor } from './ReviewEditor';
import { Sample, useSampled } from './Sample';

function NoReviews() {
  const { person, open } = usePersonPage();
  const entries = performance(person);
  const sampled = useSampled(true);
  return (
    <>
      <div className="flex w-full flex-col gap-5 empty:hidden">
        {sampled ? null : (
          <Card className="flex justify-center !py-10">
            <EmptyState
              icon={<Icon.Star size={26} />}
              title="No Reviews Yet"
              description="A review gathers everything from a period. Theirs show here."
            />
          </Card>
        )}
        {entries.length > 0 ? (
          <Card aria-label="Performance entries" className="flex flex-col">
            <CardTitle>Performance Entries</CardTitle>
            <ul className="mt-2">
              {entries.map(({ id, record }) => (
                <li key={id} className="border-t border-edge first:border-t-0">
                  <button
                    type="button"
                    onClick={() => open({ kind: 'record', record: 'performance', id })}
                    className="flex min-h-14 w-full cursor-pointer items-center gap-3 text-left hover:underline"
                  >
                    <IconBox tint={discTint(record)}>{discIcon(record, 16)}</IconBox>
                    <span className="min-w-0 flex-1 text-[15px] font-medium wrap-anywhere text-ink">
                      <span className="sr-only">{record.good ? 'Good: ' : 'Bad: '}</span>
                      {record.title}
                    </span>
                    <span className="text-sm text-muted">{longDay(record.date)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
      {sampled ? (
        <Sample until="It goes when you start a review.">
          <SampleReview />
        </Sample>
      ) : null}
    </>
  );
}

function SampleReview() {
  const [review] = usePersonPage().person.reviews;
  return review ? <ReviewEditor review={review} /> : null;
}

export function PerformanceView() {
  const { person, reviewId, open } = usePersonPage();
  const can = useCan();
  const review = person.reviews.find((r) => r.id === reviewId) ?? newestReview(person.reviews);
  return (
    <ViewPage
      title={`${firstName(person.name)}’s Performance`}
      actions={
        can('review') ? (
          <ViewButton
            icon={<Icon.Star />}
            name="Start a Review"
            word="Review"
            onClick={() => open({ kind: 'review' })}
          />
        ) : null
      }
    >
      {review ? <ReviewEditor key={review.id} review={review} /> : <NoReviews />}
    </ViewPage>
  );
}
