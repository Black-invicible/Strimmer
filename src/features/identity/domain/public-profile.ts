export interface AccountCategoryBadgeItem {
  user_id: string;
  display_label: string;
}

export interface PublicProfileSummary {
  id: string;
  username: string | null;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  created_at: string;
}

export interface PublicProfileCreation {
  id: string;
  title: string;
  category: string;
  description: string;
  price: number;
  created_at: string;
}

export interface PublicProfilePost {
  id: string;
  body: string;
  created_at: string;
  media_url: string | null;
  media_type: "image" | "video" | null;
}

export interface PublicProfileData {
  profile: PublicProfileSummary | null;
  creations: PublicProfileCreation[];
  posts: PublicProfilePost[];
  followers: number;
  following: number;
  badges: string[];
  isFollowing: boolean;
}
