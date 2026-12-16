import type { MarketplaceCreation } from "../../marketplace/domain/marketplace";

export type StudyFilter = "All" | "Ebooks" | "Stories" | "In progress" | "Completed";

export interface StudyProgress {
  id: string;
  user_id: string;
  creation_id: string;
  status: "in_progress" | "completed";
  progress_percent: number;
  last_opened_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export function filterStudyResources(
  resources: MarketplaceCreation[],
  progress: StudyProgress[],
  filter: StudyFilter,
  query: string,
): MarketplaceCreation[] {
  const progressByCreation = new Map(progress.map((item) => [item.creation_id, item]));
  const search = query.trim().toLocaleLowerCase();
  return resources.filter((resource) => {
    if (resource.category !== "Ebooks" && resource.category !== "Stories") return false;
    const learnerProgress = progressByCreation.get(resource.id);
    const matchesFilter =
      filter === "All" ||
      filter === "Ebooks" && resource.category === "Ebooks" ||
      filter === "Stories" && resource.category === "Stories" ||
      filter === "In progress" && learnerProgress?.status === "in_progress" ||
      filter === "Completed" && learnerProgress?.status === "completed";
    const matchesSearch = !search || [
      resource.title,
      resource.description,
      resource.creator.display_name,
      resource.creator.username ?? "",
    ].some((value) => value.toLocaleLowerCase().includes(search));
    return matchesFilter && matchesSearch;
  });
}

export function getStudySummary(progress: StudyProgress[]) {
  return {
    started: progress.length,
    completed: progress.filter((item) => item.status === "completed").length,
    inProgress: progress.filter((item) => item.status === "in_progress").length,
  };
}
