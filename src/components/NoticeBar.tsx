import { SubdivisionMediaThumbnail } from "./SubdivisionMediaPreview";
import type { SubdivisionMedia } from "../domain/types";

export function NoticeBar({
  media,
  mediaName,
  notice,
}: {
  media?: SubdivisionMedia;
  mediaName?: string;
  notice: string;
}) {
  return (
    <div className="notice" aria-live="polite">
      <SubdivisionMediaThumbnail media={media} name={mediaName || ""} />
      <span className="notice-text">{notice}</span>
    </div>
  );
}
