import { SubdivisionMediaPreview } from "../../components/SubdivisionMediaPreview";
import type { SubdivisionMedia } from "../../domain/types";

export function FindPrompt({
  currentTargetMedia,
  findPromptDetail,
  findPromptTitle,
  hintText,
}: {
  currentTargetMedia: SubdivisionMedia | undefined;
  findPromptDetail: string;
  findPromptTitle: string;
  hintText?: string;
}) {
  const promptClassName = currentTargetMedia
    ? "find-prompt has-media"
    : "find-prompt is-text-only";

  return (
    <div className={promptClassName} aria-live="polite">
      {currentTargetMedia ? <SubdivisionMediaPreview media={currentTargetMedia} /> : null}
      <div>
        <strong>{findPromptTitle}</strong>
        <span>{findPromptDetail}</span>
        {hintText ? <span className="find-hint">{hintText}</span> : null}
      </div>
    </div>
  );
}
