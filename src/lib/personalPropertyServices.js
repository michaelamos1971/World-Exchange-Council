export const emptyPersonalPropertyServiceDraft = () => ({
  userId: '',
  value: '',
  resourceType: '',
  notes: '',
});

export function isPersonalPropertyServiceDraftComplete(draft) {
  return Boolean(
    draft.userId
    && Number(draft.value) > 0
    && ['personal_property', 'service'].includes(draft.resourceType),
  );
}
