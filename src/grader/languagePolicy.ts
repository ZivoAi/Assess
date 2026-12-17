/** Only reviewed structured essay grading may accept explicit assessment language metadata. */
export function assertAssessmentLanguage(type: string, metadata: {language?: unknown; feedbackLanguage?: unknown; markingScheme?: unknown}): void {
  const languages = [metadata.language, metadata.feedbackLanguage];
  if (!languages.some(value => value !== undefined)) return;
  if (process.env.ZIVO_LANGUAGE_ENABLED !== 'true' ||
      languages.some(value => value !== undefined && !['en', 'sn', 'nd'].includes(value as string)) ||
      type !== 'essay' || metadata.markingScheme === undefined) {
    throw new Error('Assessment language unavailable; no mark confirmed. Teacher review is required.');
  }
}
