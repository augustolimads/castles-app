"use client";

import { use } from "react";
import { BoardCanvas } from "@/modules/board/ui/board-canvas";

export default function BoardEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <BoardCanvas boardId={decodeURIComponent(id)} />;
}
