import {
  LucideArrowLeft,
  LucideArrowUp,
  LucideChevronDown,
  LucideChevronUp,
  LucideEllipsis,
  LucideEraser,
  LucideFiles,
  LucideFileText,
  LucideLogOut,
  LucideMessageCircle,
  LucidePencil,
  LucidePlus,
  LucideRotateCw,
  LucideSearchX,
  LucideTextQuote,
  LucideTrash2,
  LucideTriangleAlert,
  LucideUserRound,
  LucideX,
  type LucideIcon,
} from "lucide-react";

/**
 * Jedes Icon der App. Wofür es steht und ob es ohne Text auskommt, regelt docs/design-system.md#icons.
 * Ein Test hält beide gleich. Für Screenreader sind sie unsichtbar, den Namen trägt das Bedienelement.
 */
function icon(Lucide: LucideIcon) {
  return function Icon({
    className = "size-icon",
  }: {
    /** Größe und Ausrichtung, wenn 20 px nicht passen. */
    className?: string;
  }) {
    return <Lucide aria-hidden className={`shrink-0 ${className}`} />;
  };
}

export const ArrowLeft = icon(LucideArrowLeft);
export const ArrowUp = icon(LucideArrowUp);
export const ChevronDown = icon(LucideChevronDown);
export const ChevronUp = icon(LucideChevronUp);
export const Ellipsis = icon(LucideEllipsis);
export const Eraser = icon(LucideEraser);
export const Files = icon(LucideFiles);
export const FileText = icon(LucideFileText);
export const LogOut = icon(LucideLogOut);
export const MessageCircle = icon(LucideMessageCircle);
export const Pencil = icon(LucidePencil);
export const Plus = icon(LucidePlus);
export const RotateCw = icon(LucideRotateCw);
export const SearchX = icon(LucideSearchX);
export const TextQuote = icon(LucideTextQuote);
export const Trash2 = icon(LucideTrash2);
export const TriangleAlert = icon(LucideTriangleAlert);
export const UserRound = icon(LucideUserRound);
export const X = icon(LucideX);
