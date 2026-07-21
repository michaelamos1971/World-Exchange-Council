export const emptyCashPaperDraft = () => ({ userId: '', amount: '', instrument: '' });

export function isCashPaperDraftComplete(draft) {
  return Boolean(
    draft.userId
    && Number(draft.amount) > 0
    && (draft.instrument === 'cash' || draft.instrument === 'paper'),
  );
}
