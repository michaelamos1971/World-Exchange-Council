export const emptyHaveWantDraft = () => ({
  userId: '',
  description: '',
  entryType: '',
  notes: '',
});

export const isHaveWantDraftComplete = (draft) => Boolean(
  draft.userId
  && draft.description?.trim()
  && ['have', 'want'].includes(draft.entryType),
);
