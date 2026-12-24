import React from 'react';
import { cellCount } from '../../domain/rules';
import type { BoardSize } from '../../domain/types';

export interface BoardPreviewProps {
  boardSize: BoardSize;
}

/** Visual grid preview reflecting the currently selected board dimensions. */
export function BoardPreview({ boardSize }: BoardPreviewProps): React.ReactElement {
  const total = cellCount(boardSize);
  return (
    <div
      className="preview-grid"
      style={{ gridTemplateColumns: `repeat(${boardSize}, 1fr)` }}
      aria-label={`${boardSize} by ${boardSize} board preview`}
    >
      {Array.from({ length: total }, (_, index) => (
        <div key={index} className="preview-cell" aria-hidden="true" />
      ))}
    </div>
  );
}
